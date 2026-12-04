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
