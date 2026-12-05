const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { connectVerifiedMongoose } = require("../config/v2Environment");
const { prepareRoutingIndexes } = require("../config/routing");
const queue = require("../services/routing/routingQueue");
const engine = require("../services/routing/autoRoutingService");
const capacity = require("../services/routing/capacityService");
const { transaction } = require("../services/routing/transaction");
const User = require("../models/User"), Hospital = require("../models/Hospital"), Ward = require("../models/Ward"), Intake = require("../models/SupportRequest"), Profile = require("../models/DoctorProfile"), Assignment = require("../models/DoctorAssignment"), Job = require("../models/RoutingJob"), Reservation = require("../models/RoutingReservation"), Panel = require("../models/DoctorPanel");
const enabled = process.env.DOCTIS_V2_DB_TEST === "1";
const prefix = `v2-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
const hospitalIds = [], userIds = [], wardIds = [], intakeIds = [];
const commandKeys = [];
const requestKey = actor => { const key = require("node:crypto").randomUUID(); commandKeys.push(`${actor.id}:${key}`); return key; };
let serial = 0;
const shifts = [{ code: "full", start: "00:00", end: "00:00", weekdays: [0, 1, 2, 3, 4, 5, 6] }];
const config = { enabled: true, hospitalIds, maxAttempts: 6, leaseMs: 120000, concurrency: 4 };
before(async () => { if (enabled) { await connectVerifiedMongoose(); await prepareRoutingIndexes(); } });
after(async () => {
  if (!enabled || mongoose.connection.readyState !== 1) return;
  try {
    for (const name of ["RoutingJob", "RoutingDecision", "RoutingReservation"]) await require(`../models/${name}`).deleteMany({ intakeId: { $in: intakeIds } });
    await require("../models/Notification").deleteMany({ $or: [{ recipientId: { $in: userIds } }, { entityId: { $in: intakeIds } }] });
    await Assignment.deleteMany({ patientId: { $in: userIds } });
    await Intake.deleteMany({ _id: { $in: intakeIds } });
    await Profile.deleteMany({ userId: { $in: userIds } });
    await require("../models/RoutingCommand").deleteMany({ key: { $in: commandKeys } });
    await Panel.deleteMany({ doctorId: { $in: userIds } });
    for (const name of ["HospitalCapacity", "DoctorCapacity"]) await require(`../models/${name}`).deleteMany({ hospitalId: { $in: hospitalIds } });
    await User.deleteMany({ _id: { $in: userIds } }); await Hospital.deleteMany({ _id: { $in: hospitalIds } }); await Ward.deleteMany({ _id: { $in: wardIds } });
  } finally { await mongoose.disconnect(); }
});
async function user(role, extras = {}) {
  const key = `${prefix}-${++serial}`;
  const value = await User.create({ username: key, cccd: key, email: `${key}@example.test`, fullName: "SYNTHETIC ONLY", password: "not-a-login-hash", role, ...extras }); userIds.push(value._id); return value;
}
async function fixture(limits, { hospitalLimit = limits.reduce((s, n) => s + n, 0), manual = false, confirmation = false } = {}) {
  const admin = await user("admin");
  const ward = await Ward.create({ code: `${prefix}-${++serial}`, name: "PHƯỜNG GIẢ LẬP", sourceUrl: "https://example.test", active: true, verified: true }); wardIds.push(ward._id);
  const { idFor } = require("../services/diabetesHospitalCatalog");
  const catalog = require("../data/danang-hospitals.source.json");
  let id;
  for (const row of catalog.facilities) { const candidate = idFor(row); if (!await Hospital.exists({ _id: candidate })) { id = candidate; break; } }
  assert.ok(id, "Need a free synthetic catalog identity in the isolated database");
  const hospital = await Hospital.create({ _id: id, name: `CƠ SỞ GIẢ LẬP ${prefix}`, address: "Synthetic address", phone: "TEST_ONLY", wardId: ward._id, active: true, verified: true, acceptingPatients: true, sourceUrl: "https://example.test", routingPolicy: { enabled: true, version: 1, serviceCodes: ["diabetes_t2"], populations: ["adult"], admissionMode: manual ? "manual" : "authorized_auto", authorization: { reference: "SYNTHETIC POLICY", verifiedBy: admin._id, verifiedAt: new Date() }, shifts, dailyNewLimit: hospitalLimit, shiftWorkUnits: hospitalLimit, allowUnknownDistance: true, reservationMinutes: 30 } }); hospitalIds.push(hospital._id);
  const doctors = [];
  for (const limit of limits) { const doctor = await user("doctor", { hospitalId: hospital._id }); doctors.push(doctor); await Profile.create({ userId: doctor._id, hospitalId: hospital._id, active: true, acceptingPatients: true, credentialVerified: true, credentialReference: "SYNTHETIC", verifiedBy: admin._id, verifiedAt: new Date(), specialtyCodes: ["endocrinology"], serviceCodes: ["diabetes_t2"], shifts, dailyNewLimit: limit, shiftWorkUnits: limit, maxActivePanel: 1000, requiresConfirmation: confirmation }); }
  return { hospital, ward, doctors, admin };
}
async function patients(f, count) {
  const rows = [];
  for (let n = 0; n < count; n++) {
    const patient = await user("user");
    const intake = await Intake.create({ patientId: patient._id, wardId: f.ward._id, address: "Synthetic patient address", routingVersion: 1, routingStatus: "queued", consent: { sharing: true, careNeedConfirmed: true, allowUnknownDistance: true, preferredHospitalId: f.hospital._id, at: new Date() } }); intakeIds.push(intake._id); rows.push(intake);
    await queue.enqueue(intake, "hospital");
  }
  return rows;
}
async function drain(max = 1000) {
  for (let n = 0; n < max; n++) {
    const job = await queue.claim({ config }); if (!job) return;
    try { await engine.processJob(job, { config }); }
    catch (error) { await queue.retry(job, error.code, { config }); throw error; }
  }
  throw new Error("Unexpected non-draining queue");
}
test("real replica: 100 patients/10 doctors gives 10 each; 101 waits, assignment/counters are unique", { skip: !enabled, timeout: 180000 }, async () => {
  const f = await fixture(Array(10).fill(10)); const rows = await patients(f, 101);
  await drain();
  const counts = await Assignment.aggregate([{ $match: { hospitalId: f.hospital._id, status: "active" } }, { $group: { _id: "$doctorId", count: { $sum: 1 } } }]);
  assert.equal(counts.length, 10); assert.ok(counts.every(c => c.count === 10));
  assert.equal(await Assignment.countDocuments({ patientId: rows[100].patientId, status: "active" }), 0);
  assert.equal((await Intake.findById(rows[100]._id)).routingStatus, "waiting_capacity");
  assert.equal(await Assignment.countDocuments({ hospitalId: f.hospital._id, assignedBy: null, actorType: "system", assignmentSource: "auto" }), 100);
  const panels = await Panel.find({ doctorId: { $in: f.doctors.map(d => d._id) } }).lean(); assert.ok(panels.every(p => p.active === 10 && p.reserved === 0));
  // Prevent this waiting fixture competing with subsequent scenarios.
  await Job.updateMany({ intakeId: rows[100]._id }, { $set: { status: "cancelled" } });
});
test("real replica: 20+10 capacity distributes exactly 20+10, doctor on leave receives zero", { skip: !enabled, timeout: 120000 }, async () => {
  const f = await fixture([20, 10, 10], { hospitalLimit: 30 });
  await Profile.updateOne({ userId: f.doctors[2]._id }, { $set: { leaveDates: [require("../services/routing/time").clock().date] } });
  await patients(f, 30); await drain();
  assert.deepEqual(await Promise.all(f.doctors.map(d => Assignment.countDocuments({ doctorId: d._id, status: "active" }))), [20, 10, 0]);
});
test("manual admission and doctor confirmation never grant access early; expired holds release once", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([2], { manual: true, confirmation: true }); const [row] = await patients(f, 1); await drain();
  let intake = await Intake.findById(row._id).lean(); assert.equal(intake.status, "hospital_selected"); assert.equal(intake.acceptedAt, null); assert.equal(await Assignment.countDocuments({ patientId: row.patientId }), 0);
  await transaction(session => engine.acceptHospital(intake, f.hospital.toObject(), { actorId: f.admin._id, session })); await drain();
  intake = await Intake.findById(row._id).lean(); assert.equal(intake.routingStatus, "awaiting_doctor"); assert.equal(await Assignment.countDocuments({ patientId: row.patientId }), 0);
  await Reservation.updateOne({ _id: intake.reservationId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal(await engine.expireReservations(), 1); assert.equal(await engine.expireReservations(), 0);
  const panel = await Panel.findOne({ doctorId: f.doctors[0]._id }).lean(); assert.equal(panel.reserved, 0); assert.equal(panel.active, 0);
  await Job.updateMany({ intakeId: row._id }, { $set: { status: "cancelled" } });
});
test("many workers claim a job once; expired lease cannot commit; replay creates no duplicate", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([1]); const [row] = await patients(f, 1);
  const claims = (await Promise.all(Array.from({ length: 20 }, () => queue.claim({ config })))).filter(Boolean); assert.equal(claims.length, 1);
  const old = claims[0]; await Job.updateOne({ _id: old._id }, { $set: { leaseUntil: new Date(Date.now() - 1000) } });
  const fresh = await queue.claim({ config }); assert.notEqual(fresh.leaseToken, old.leaseToken);
  await assert.rejects(engine.processJob(old, { config }), error => error.code === "ROUTING_LEASE_LOST");
  await engine.processJob(fresh, { config }); await drain();
  assert.equal(await Assignment.countDocuments({ patientId: row.patientId, status: "active" }), 1);
  await assert.rejects(engine.processJob(fresh, { config }), error => error.code === "ROUTING_LEASE_LOST");
});
test("100 concurrent reservations for the last slot never overbook or produce negative counters", { skip: !enabled, timeout: 180000 }, async () => {
  const f = await fixture([1]); const [row] = await patients(f, 1); await Job.updateMany({ intakeId: row._id }, { $set: { status: "cancelled" } });
  const shift = require("../services/routing/time").currentShift(shifts);
  const attempts = await Promise.allSettled(Array.from({ length: 100 }, () => transaction(session => capacity.reserve({ intake: row.toObject(), hospital: f.hospital.toObject(), shift, session }))));
  assert.equal(attempts.filter(a => a.status === "fulfilled").length, 1);
  const daily = await require("../models/HospitalCapacity").findOne({ hospitalId: f.hospital._id, shiftKey: "day" }).lean(); assert.equal(daily.reserved, 1); assert.equal(daily.assignedToday, 0);
});

test("admin and worker race shares capacity; stale revision and replay cannot create another assignment", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([1]); const [row] = await patients(f, 1);
  await engine.processJob(await queue.claim({ config }), { config });
  const intake = await Intake.findById(row._id).lean(), job = await queue.claim({ config });
  const actor = { id: String(f.admin._id), role: "admin" }, body = { revision: intake.revision, doctorId: String(f.doctors[0]._id), reason: "SYNTHETIC override", requestId: requestKey(actor) };
  const commands = require("../services/routing/routingCommandService");
  const results = await Promise.allSettled([commands.act(actor, String(row._id), "assign", body), engine.processJob(job, { config })]);
  assert.ok(results.some(r => r.status === "fulfilled"));
  assert.equal(await Assignment.countDocuments({ patientId: row.patientId, status: "active" }), 1);
  const panel = await Panel.findOne({ doctorId: f.doctors[0]._id }).lean(); assert.equal(panel.active, 1); assert.equal(panel.reserved, 0);
  if (results[0].status === "fulfilled") assert.deepEqual(await commands.act(actor, String(row._id), "assign", body), results[0].value);
  await assert.rejects(commands.act(actor, String(row._id), "assign", { ...body, requestId: requestKey(actor) }), e => e.code === "STALE_INTAKE");
});

test("work completion releases workload once, preserves panel and daily count; end care releases panel", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([1]); const [row] = await patients(f, 1); await drain();
  const commands = require("../services/routing/routingCommandService"), doctor = { id: String(f.doctors[0]._id), role: "doctor" };
  let intake = await Intake.findById(row._id).lean();
  const body = { revision: intake.revision, requestId: requestKey(doctor) };
  await commands.act(doctor, String(row._id), "complete-work", body); await commands.act(doctor, String(row._id), "complete-work", body);
  const buckets = await require("../models/DoctorCapacity").find({ doctorId: doctor.id }).lean();
  assert.equal(buckets.find(b => b.shiftKey === "day").assignedToday, 1); assert.equal(buckets.find(b => b.shiftKey !== "day").pendingWorkUnits, 0);
  assert.equal((await Panel.findOne({ doctorId: doctor.id })).active, 1);
  intake = await Intake.findById(row._id).lean(); const admin = { id: String(f.admin._id), role: "admin" };
  await commands.act(admin, String(row._id), "end-care", { revision: intake.revision, requestId: requestKey(admin), reason: "SYNTHETIC care ended" });
  assert.equal((await Panel.findOne({ doctorId: doctor.id })).active, 0); assert.equal(await Assignment.countDocuments({ patientId: row.patientId, status: "active" }), 0);
  assert.equal(await Assignment.countDocuments({ patientId: row.patientId, status: "ended" }), 1);
});

test("failure after assignment before notification rolls back every grant and replays without loss", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([1]); const [row] = await patients(f, 1); await engine.processJob(await queue.claim({ config }), { config });
  const job = await queue.claim({ config }), Notification = require("../models/Notification"), original = Notification.findOneAndUpdate;
  try { Notification.findOneAndUpdate = () => { throw Object.assign(new Error("synthetic fault"), { code: "SYNTHETIC_NOTIFY_FAULT" }); }; await assert.rejects(engine.processJob(job, { config }), e => e.code === "SYNTHETIC_NOTIFY_FAULT"); }
  finally { Notification.findOneAndUpdate = original; }
  assert.equal(await Assignment.countDocuments({ patientId: row.patientId }), 0);
  assert.equal((await Intake.findById(row._id)).status, "accepted"); assert.equal((await Job.findById(job._id)).status, "running");
  await engine.processJob(job, { config }); assert.equal(await Assignment.countDocuments({ patientId: row.patientId }), 1);
});

test("HTTP scope denies cross-hospital, forged role and patient admin calls; doctor hold hides identity", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([2], { manual: true, confirmation: true }); const [row] = await patients(f, 1); await drain();
  const manager = await user("user", { hospitalMemberships: [{ hospitalId: f.hospital._id, active: true, role: "hospital_admin", grantedBy: f.admin._id }] });
  const outsider = await user("user", { hospitalMemberships: [{ hospitalId: new mongoose.Types.ObjectId(), active: true, role: "hospital_admin", grantedBy: f.admin._id }] });
  const express = require("express"), jwt = require("jsonwebtoken"), app = express(), priorSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = require("node:crypto").randomBytes(32).toString("hex");
  app.use(express.json()); app.use("/routing", require("../routes/routingRoutes"));
  const server = app.listen(0, "127.0.0.1"); await new Promise(resolve => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/routing`;
  const call = (account, path, method = "GET", body) => fetch(url + path, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt.sign({ id: String(account._id), role: "admin" }, process.env.JWT_SECRET)}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    assert.equal((await call(outsider, `/hospitals/${f.hospital._id}/doctors`)).status, 403);
    assert.equal((await call(manager, "/metrics")).status, 403);
    assert.equal((await (await call(outsider, "/queue")).json()).rows.length, 0);
    let intake = await Intake.findById(row._id).lean(); const actor = { id: String(manager._id) };
    assert.equal((await call(manager, `/intakes/${row._id}/accept`, "POST", { revision: intake.revision, requestId: requestKey(actor) })).status, 200);
    await drain();
    const response = await (await call(f.doctors[0], "/queue")).json();
    assert.equal(response.rows.length, 1); assert.equal(response.rows[0].patientId, undefined); assert.equal(response.rows[0].consent, undefined);
    intake = await Intake.findById(row._id).lean(); const d = { id: String(f.doctors[0]._id) };
    assert.equal((await call(f.doctors[0], `/intakes/${row._id}/doctor-confirm`, "POST", { revision: intake.revision, requestId: requestKey(d) })).status, 200);
    assert.equal(await Assignment.countDocuments({ patientId: row.patientId, status: "active" }), 1);
  } finally { await new Promise(resolve => server.close(resolve)); if (priorSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = priorSecret; }
});

test("registration commits outbox once; repeated login is read-only; revoking membership takes immediate effect", { skip: !enabled, timeout: 60000 }, async () => {
  const f = await fixture([1]); const key = `${prefix}-${++serial}`, previous = process.env.AUTO_ROUTING_ENABLED; process.env.AUTO_ROUTING_ENABLED = "true";
  try {
    const body = { cccd: key, username: key, email: `${key}@example.test`, fullName: "SYNTHETIC REGISTRATION", password: "synthetic-test-only", confirmPassword: "synthetic-test-only", requestId: key, address: "Synthetic street", wardId: String(f.ward._id), city: "Đà Nẵng", routing: { consent: { sharing: true, careNeedConfirmed: true, allowUnknownDistance: true, preferredHospitalId: String(f.hospital._id) } } };
    const register = require("../services/registrationService").registerPatient;
    const first = await register(body); userIds.push(first.user._id); intakeIds.push(first.intakeId);
    assert.equal((await register(body)).replayed, true); assert.equal(await Job.countDocuments({ intakeId: first.intakeId }), 1);
    // Exercise the real login route; the token is not printed or persisted.
    const express = require("express"), app = express(), priorSecret = process.env.JWT_SECRET; process.env.JWT_SECRET = "synthetic-secret-for-login-test-only";
    app.use(express.json()); app.use("/auth", require("../routes/authRoutes"));
    const server = app.listen(0, "127.0.0.1"); await new Promise(resolve => server.once("listening", resolve));
    try { for (let n = 0; n < 3; n++) assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: body.email, password: body.password }) })).status, 200); }
    finally { await new Promise(resolve => server.close(resolve)); if (priorSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = priorSecret; }
    assert.equal(await Job.countDocuments({ intakeId: first.intakeId }), 1);
    const manager = await user("user", { hospitalMemberships: [{ hospitalId: f.hospital._id, active: false, role: "hospital_admin", grantedBy: f.admin._id }] });
    const actor = { id: String(manager._id), role: "admin", hospitalMemberships: [{ hospitalId: f.hospital._id, active: true, role: "hospital_admin" }] };
    await assert.rejects(require("../services/routing/routingManagementService").hospitalPolicy(actor, String(f.hospital._id), { revision: 1, requestId: requestKey(actor), policy: { enabled: false } }), e => e.code === "HOSPITAL_SCOPE_REQUIRED");
    await Job.updateMany({ intakeId: first.intakeId }, { $set: { status: "cancelled" } });
  } finally { if (previous === undefined) delete process.env.AUTO_ROUTING_ENABLED; else process.env.AUTO_ROUTING_ENABLED = previous; }
});
