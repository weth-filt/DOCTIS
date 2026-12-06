// Synthetic local benchmark only. No dotenv, configurable URI or remote target.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { setTimeout: sleep } = require("node:timers/promises");
const mongoose = require("mongoose");
const { connectVerifiedMongoose, LOCAL_DIRECTORY } = require("../config/v2Environment");
const User = require("../models/User"), Ward = require("../models/Ward"), Hospital = require("../models/Hospital");
const Intake = require("../models/SupportRequest"), Assignment = require("../models/DoctorAssignment"), Job = require("../models/RoutingJob");
let runId = `load-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
let password = crypto.randomBytes(24).toString("hex");
const users = [], hospitals = [], wards = [];
const percentiles = values => { const sorted = [...values].sort((a, b) => a - b); return Object.fromEntries([50, 95, 99].map(p => [`p${p}Ms`, sorted.length ? Math.round(sorted[Math.ceil(sorted.length * p / 100) - 1]) : null])); };
let server, worker, controller, fixture, serial = 0, token, etag, origin;
let registrationsInFlight = 0;
const output = path.join(LOCAL_DIRECTORY, `${runId}.json`);

async function setup() {
  await connectVerifiedMongoose();
  // Refuse to claim jobs whose provenance belongs to another test/session.
  if (await Job.exists({ status: { $in: ["queued", "running"] } })) throw new Error("EXISTING_JOBS_REQUIRE_REVIEW");
  if (await require("../services/routing/routingQueue").paused()) throw new Error("ROUTING_PAUSED_REQUIRES_REVIEW");
  await require("../config/routing").prepareRoutingIndexes();
  const hash = await require("bcryptjs").hash(password, 10);
  async function account(role, extra = {}) {
    const key = `${runId}-${++serial}`;
    const row = await User.create({ username: key, cccd: key, email: `${key}@example.test`, fullName: "SYNTHETIC LOAD ONLY", password: hash, role, ...extra }); users.push(row._id); return row;
  }
  const admin = await account("admin");
  const ward = await Ward.create({ code: runId, name: "SYNTHETIC LOAD WARD", active: true, verified: true, sourceUrl: "https://example.test/synthetic-only" }); wards.push(ward._id);
  let hospitalId;
  for (const source of require("../data/danang-hospitals.source.json").facilities) {
    const id = require("../services/diabetesHospitalCatalog").idFor(source);
    if (!await Hospital.exists({ _id: id })) { hospitalId = id; break; }
  }
  if (!hospitalId) throw new Error("NO_FREE_SYNTHETIC_CATALOG_IDENTITY");
  const shifts = [{ code: "load", start: "00:00", end: "00:00", weekdays: [0, 1, 2, 3, 4, 5, 6] }];
  const hospital = await Hospital.create({ _id: hospitalId, name: `SYNTHETIC ${runId}`, wardId: ward._id, address: "SYNTHETIC ADDRESS", phone: "TEST_ONLY", active: true, verified: true, acceptingPatients: true, sourceUrl: "https://example.test", routingPolicy: { enabled: true, version: 1, serviceCodes: ["diabetes_t2"], populations: ["adult"], admissionMode: "authorized_auto", authorization: { reference: "SYNTHETIC BENCHMARK ONLY", verifiedBy: admin._id, verifiedAt: new Date() }, shifts, dailyNewLimit: 10000, shiftWorkUnits: 10000, allowUnknownDistance: true } }); hospitals.push(hospital._id);
  const doctors = [];
  for (let i = 0; i < 10; i++) {
    const doctor = await account("doctor", { hospitalId }); doctors.push(doctor);
    await require("../models/DoctorProfile").create({ userId: doctor._id, hospitalId, active: true, acceptingPatients: true, credentialVerified: true, credentialReference: "SYNTHETIC", verifiedBy: admin._id, verifiedAt: new Date(), specialtyCodes: ["endocrinology"], serviceCodes: ["diabetes_t2"], shifts, dailyNewLimit: 1000, shiftWorkUnits: 1000, maxActivePanel: 1000 });
  }
  const patient = await account("user");
  process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
  process.env.DOCTIS_V2_ISOLATED = "true"; process.env.AUTO_ROUTING_ENABLED = "true"; process.env.AUTO_ROUTING_HOSPITAL_IDS = String(hospitalId);
  token = require("jsonwebtoken").sign({ id: String(patient._id) }, process.env.JWT_SECRET);
  // An aborted response can close before its transaction has finished. Track
  // the handler itself so reporting/cleanup cannot race a late commit.
  const auth = require("../controllers/authController"), register = auth.register;
  auth.register = async (...args) => {
    registrationsInFlight++;
    try { return await register(...args); }
    finally { registrationsInFlight--; }
  };
  server = require("../app").listen(0, "127.0.0.1"); await new Promise(resolve => server.once("listening", resolve));
  origin = `http://127.0.0.1:${server.address().port}/api`;
  fixture = { patient, hospital, ward, doctors };
  await startWorker();
}
async function startWorker() {
  const child = require("node:child_process").fork(__filename, ["--worker"], { stdio: ["ignore", "inherit", "inherit", "ipc"], windowsHide: true, env: { ...process.env, JWT_SECRET: "" } });
  controller = { abort: () => { if (child.connected) child.send({ type: "stop" }); } };
  worker = new Promise((resolve, reject) => { child.once("error", reject); child.once("exit", code => code === 0 ? resolve() : reject(new Error("LOAD_WORKER_FAILED"))); });
  // A later failure is propagated when the benchmark awaits worker shutdown.
  worker.catch(() => {});
  await new Promise((resolve, reject) => {
    child.once("message", message => message.type === "ready" ? resolve() : reject(new Error("LOAD_WORKER_NOT_READY")));
    child.once("error", reject); child.once("exit", () => reject(new Error("LOAD_WORKER_EXITED_EARLY")));
  });
}
async function request(index) {
  const category = index % 100 === 0 ? "registration" : index % 10 === 1 ? "login" : "notification";
  let url = "/notifications?limit=30", options = { headers: { Authorization: `Bearer ${token}`, ...(etag ? { "If-None-Match": etag } : {}) } };
  if (category !== "notification") {
    let body;
    if (category === "login") body = { email: fixture.patient.email, password };
    else {
      const key = `${runId}-p${index}`;
      body = { username: key, cccd: key, email: `${key}@example.test`, fullName: "SYNTHETIC LOAD PATIENT", password, confirmPassword: password, requestId: key, address: "SYNTHETIC ADDRESS", city: "Đà Nẵng", wardId: String(fixture.ward._id), routing: { consent: { sharing: true, careNeedConfirmed: true, allowUnknownDistance: true, preferredHospitalId: String(fixture.hospital._id) } } };
    }
    url = `/auth/${category === "login" ? "login" : "register"}`;
    options = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  }
  const start = performance.now();
  try {
    const response = await fetch(origin + url, { ...options, signal: AbortSignal.timeout(20000) });
    await response.arrayBuffer(); // Measure full response, never persist credentials/tokens.
    if (category === "notification" && response.headers.get("etag")) etag = response.headers.get("etag");
    return { category, status: response.status, ms: performance.now() - start };
  } catch { return { category, status: "transport_error", ms: performance.now() - start }; }
}
async function stage(rps, seconds, offset) {
  const start = performance.now(), inFlight = new Set(), results = []; let dropped = 0, schedulerDropped = 0, sent = 0;
  for (let i = 0; i < rps * seconds; i++) {
    const wait = start + i * 1000 / rps - performance.now();
    if (wait > 0) await sleep(wait);
    // Catch up timer jitter within the window; never extend a nominal 60s burst.
    if (performance.now() - start >= seconds * 1000) { schedulerDropped += rps * seconds - i; break; }
    if (inFlight.size >= 64) { dropped++; continue; }
    const task = request(offset + sent++).then(row => results.push(row)).finally(() => inFlight.delete(task)); inFlight.add(task);
  }
  const launchWindowSeconds = (performance.now() - start) / 1000;
  await Promise.all(inFlight);
  const elapsedSeconds = (performance.now() - start) / 1000;
  const groups = Object.fromEntries(["registration", "login", "notification"].map(category => { const rows = results.filter(r => r.category === category); return [category, { count: rows.length, ...percentiles(rows.map(r => r.ms)), statuses: rows.reduce((counts, r) => { counts[r.status] = (counts[r.status] || 0) + 1; return counts; }, {}) }]; }));
  const report = { offeredRps: rps, offeredSeconds: seconds, offered: rps * seconds, sent: results.length, droppedByClientLimit: dropped, droppedByScheduler: schedulerDropped, launchWindowSeconds, elapsedSeconds, measuredRps: results.length / elapsedSeconds, categories: groups };
  console.log(JSON.stringify({ stage: rps, sent: results.length, dropped, elapsedSeconds }));
  return report;
}
async function traffic() {
  const child = require("node:child_process").fork(__filename, ["--client"], { stdio: ["ignore", "inherit", "inherit", "ipc"], windowsHide: true, env: { ...process.env, JWT_SECRET: "" } });
  return new Promise((resolve, reject) => {
    let done = false;
    child.once("error", reject);
    child.on("message", message => { if (message.type === "done") { done = true; resolve(message.stages); } });
    child.once("exit", () => { if (!done) reject(new Error("LOAD_CLIENT_FAILED")); });
    child.send({ origin, token, password, runId, fixture: { patient: { email: fixture.patient.email }, hospital: { _id: String(fixture.hospital._id) }, ward: { _id: String(fixture.ward._id) } } });
  });
}
async function cleanup() {
  // Only identities belonging to this cryptographically unique run are removed.
  const accounts = await User.find({ username: { $regex: `^${runId}-` } }).select("_id").lean();
  const ids = [...users, ...accounts.map(row => row._id)], intakes = await Intake.find({ patientId: { $in: ids } }).select("_id").lean(), intakeIds = intakes.map(row => row._id);
  for (const name of ["RoutingJob", "RoutingReservation", "RoutingDecision"]) await require(`../models/${name}`).deleteMany({ intakeId: { $in: intakeIds } });
  await require("../models/Notification").deleteMany({ $or: [{ recipientId: { $in: ids } }, { entityId: { $in: intakeIds } }] });
  await Assignment.deleteMany({ patientId: { $in: ids } }); await Intake.deleteMany({ _id: { $in: intakeIds } });
  for (const name of ["HospitalCapacity", "DoctorCapacity"]) await require(`../models/${name}`).deleteMany({ hospitalId: { $in: hospitals } });
  await require("../models/DoctorPanel").deleteMany({ doctorId: { $in: ids } }); await require("../models/DoctorProfile").deleteMany({ userId: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } }); await Hospital.deleteMany({ _id: { $in: hospitals } }); await Ward.deleteMany({ _id: { $in: wards } });
}
async function main() {
  let report;
  try {
    await setup();
    const mongo = mongoose.connection.db.admin();
    const before = await mongo.command({ serverStatus: 1 });
    report = { runId, database: mongoose.connection.name, startedAt: new Date(), hardware: { platform: os.platform(), release: os.release(), cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, ramBytes: os.totalmem(), node: process.version, mongo: before.version }, workers: 2, placement: "Separate HTTP client, API and worker processes; worker concurrency 2; Mongo on same host", maxInFlight: 64, requestTimeoutMs: 20000, synthetic: true, mix: { registration: "1%", login: "10%", notification: "89%" }, stages: [] };
    report.stages = await traffic();
    // A client timeout does not roll back registration. Let accepted HTTP work
    // settle before counting intakes or stopping the outbox consumer.
    const settleStart = Date.now();
    await new Promise(resolve => server.close(resolve)); server = null;
    while (registrationsInFlight) await sleep(100);
    report.httpSettleAfterTrafficMs = Date.now() - settleStart;
    const drainStart = Date.now();
    const intakeIds = (await Intake.find({ wardId: fixture.ward._id }).select("_id").lean()).map(row => row._id);
    while (await Job.exists({ intakeId: { $in: intakeIds }, status: { $in: ["queued", "running"] } }) && Date.now() - drainStart < 180000) await sleep(500);
    controller.abort(); await worker;
    report.drainAfterTrafficMs = Date.now() - drainStart;
    report.jobs = await Job.aggregate([{ $match: { intakeId: { $in: intakeIds } } }, { $group: { _id: "$status", count: { $sum: 1 }, attempts: { $sum: "$attempts" } } }]);
    const assignments = await Assignment.find({ hospitalId: fixture.hospital._id }).select("patientId doctorId assignedAt").lean();
    const intakes = await Intake.find({ _id: { $in: intakeIds } }).select("patientId createdAt").lean(), created = new Map(intakes.map(row => [String(row.patientId), row.createdAt]));
    report.assignmentLatency = { ...percentiles(assignments.map(row => row.assignedAt - created.get(String(row.patientId)))), samples: assignments.length, automaticAdmissionOnly: true };
    report.registeredIntakes = intakes.length; report.assignments = assignments.length;
    report.duplicateAssignments = assignments.length - new Set(assignments.map(row => String(row.patientId))).size;
    report.distribution = fixture.doctors.map((doctor, index) => ({ doctor: index + 1, assigned: assignments.filter(row => String(row.doctorId) === String(doctor._id)).length }));
    const counters = [...await require("../models/DoctorCapacity").find({ hospitalId: fixture.hospital._id }).lean(), ...await require("../models/HospitalCapacity").find({ hospitalId: fixture.hospital._id }).lean()];
    report.capacityViolations = counters.filter(c => c.assignedToday + c.reserved > c.newCaseLimit || c.pendingWorkUnits + c.reservedWorkUnits > c.capacityUnits || [c.assignedToday, c.reserved, c.pendingWorkUnits, c.reservedWorkUnits].some(n => n < 0)).length;
    report.reconciliation = await require("../services/routing/reconciliationService").inspect();
    const after = await mongo.command({ serverStatus: 1 }); report.mongoWriteConflicts = before.metrics?.operation?.writeConflicts == null ? null : after.metrics.operation.writeConflicts - before.metrics.operation.writeConflicts;
    await require("../services/routing/routingTelemetry").flush(); report.telemetry = await require("../services/routing/routingTelemetry").summary(); report.telemetryWindow = "Database-wide last 60 minutes; may include previous runs";
    const explain = await Intake.aggregate(require("../services/intakePaging").intakePipeline({ queue: "assigned", wardId: String(fixture.ward._id), limit: 30 }).pipeline).explain("executionStats");
    // Explain has only synthetic IDs; store query planning evidence with report.
    report.intakeExplain = explain;
    report.indexes = Object.fromEntries(await Promise.all([Intake, Job, Assignment, require("../models/DoctorCapacity")].map(async Model => [Model.modelName, (await Model.collection.indexes()).map(index => ({ name: index.name, key: index.key, unique: Boolean(index.unique) }))])));
    report.completedAt = new Date(); fs.writeFileSync(output, JSON.stringify(report, null, 2), { flag: "wx" });
    console.log(JSON.stringify({ report: output, assignments: report.assignments, capacityViolations: report.capacityViolations, duplicateAssignments: report.duplicateAssignments }));
  } finally {
    controller?.abort(); if (worker) await worker.catch(() => {});
    if (server) await new Promise(resolve => server.close(resolve));
    while (registrationsInFlight) await sleep(100);
    if (mongoose.connection.readyState === 1) { if (users.length || wards.length || hospitals.length) await cleanup(); await require("../services/routing/routingTelemetry").flush(); await mongoose.disconnect(); }
  }
}
if (process.argv.includes("--worker")) {
  if (!process.send) throw new Error("LOAD_WORKER_REQUIRES_PARENT_IPC");
  const stop = new AbortController();
  process.on("message", message => { if (message.type === "stop") stop.abort(); });
  process.once("disconnect", () => stop.abort());
  connectVerifiedMongoose().then(async () => {
    try {
      process.send({ type: "ready" });
      await require("../workers/routingWorker").start({ signal: stop.signal, config: { ...require("../config/routing").settings(), concurrency: 2, leaseMs: 120000 } });
    } finally { await require("../services/routing/routingTelemetry").flush(); await mongoose.disconnect(); if (process.connected) process.disconnect(); }
  }).catch(() => { console.error("LOAD_WORKER_FAILED"); process.exitCode = 1; if (process.connected) process.disconnect(); });
} else if (process.argv.includes("--client")) {
  if (!process.send) throw new Error("LOAD_CLIENT_REQUIRES_PARENT_IPC");
  process.once("message", async input => {
    try {
      const target = new URL(input.origin);
      if (target.protocol !== "http:" || target.hostname !== "127.0.0.1" || !target.port || target.pathname !== "/api" || !/^load-[a-z0-9]+-[a-f0-9]{6}$/.test(input.runId)) throw new Error("UNSAFE_LOAD_TARGET");
      origin = input.origin; token = input.token; password = input.password; fixture = input.fixture; runId = input.runId;
      const stages = []; let offset = 0;
      for (const [rps, seconds] of [[10, 10], [50, 10], [100, 10], [200, 60]]) { stages.push(await stage(rps, seconds, offset)); offset += rps * seconds; }
      process.send({ type: "done", stages }, () => process.disconnect());
    } catch { console.error("LOAD_CLIENT_FAILED"); process.exitCode = 1; process.disconnect(); }
  });
} else main().catch(error => { console.error(error.code || error.message || "V2_LOAD_FAILED"); process.exitCode = 1; });
