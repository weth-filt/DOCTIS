const crypto = require("node:crypto");
const Job = require("../../models/RoutingJob");
const Control = require("../../models/RoutingControl");
const Intake = require("../../models/SupportRequest");
const { settings } = require("../../config/routing");
const { transaction, routingError } = require("./transaction");
async function enqueue(intake, stage, session, at = new Date()) {
  const jobKey = `${intake._id}:${intake.routingVersion}:${stage}`;
  return Job.findOneAndUpdate({ jobKey }, { $setOnInsert: { jobKey, intakeId: intake._id, routingVersion: intake.routingVersion, stage, status: "queued", priority: intake.priority || 0, nextAttemptAt: at } }, { upsert: true, returnDocument: "after", session }).lean();
}
async function paused(session) { return Boolean((await Control.findById("routing").session(session).lean())?.paused); }
function leaseFilter(job, now) { return { _id: job._id, status: "running", leaseToken: job.leaseToken, leaseUntil: { $gt: now } }; }
async function claim({ now = new Date(), config = settings() } = {}) {
  if (!config.enabled || !config.hospitalIds.length || await paused()) return null;
  const filter = { attempts: { $lt: config.maxAttempts }, $or: [{ status: "queued", nextAttemptAt: { $lte: now } }, { status: "running", leaseUntil: { $lte: now } }] };
  const update = { $set: { status: "running", leaseToken: crypto.randomUUID(), leaseUntil: new Date(now.getTime() + config.leaseMs) }, $inc: { attempts: 1 } };
  // Age promotion prevents low-priority requests waiting indefinitely.
  const overdue = await Job.findOneAndUpdate({ ...filter, createdAt: { $lte: new Date(now.getTime() - 30 * 60000) } }, update, { sort: { createdAt: 1, _id: 1 }, returnDocument: "after" }).lean();
  return overdue || Job.findOneAndUpdate(filter, update, { sort: { priority: -1, createdAt: 1, _id: 1 }, returnDocument: "after" }).lean();
}
async function fence(job, session, now = new Date(), complete = false) {
  const result = await Job.updateOne(leaseFilter(job, now), complete ? { $set: { status: "completed", completedAt: now, leaseToken: null, leaseUntil: null, lastErrorCode: "" } } : { $set: { updatedAt: now } }, { session });
  if (!result.matchedCount) throw routingError("ROUTING_LEASE_LOST");
}
async function retry(job, code, { now = new Date(), config = settings(), random = Math.random } = {}) {
  if (code === "ROUTING_LEASE_LOST") return false;
  if (code === "ROUTING_PAUSED") {
    const result = await Job.updateOne({ _id: job._id, status: "running", leaseToken: job.leaseToken }, { $set: { status: "queued", leaseToken: null, leaseUntil: null, nextAttemptAt: now }, $inc: { attempts: -1 } });
    return Boolean(result.modifiedCount);
  }
  const safeCode = /^[A-Z][A-Z0-9_]{0,99}$/.test(String(code)) ? code : "ROUTING_INTERNAL_ERROR";
  const dead = job.attempts >= config.maxAttempts;
  const delay = Math.min(300000, 1000 * 2 ** Math.min(job.attempts, 8)) * (.75 + random() * .5);
  return transaction(async session => {
    const updated = await Job.updateOne({ _id: job._id, status: "running", leaseToken: job.leaseToken }, { $set: { status: dead ? "dead" : "queued", leaseToken: null, leaseUntil: null, nextAttemptAt: new Date(now.getTime() + delay), lastErrorCode: safeCode } }, { session });
    if (!updated.modifiedCount) return false;
    await Intake.updateOne({ _id: job.intakeId, routingVersion: job.routingVersion, status: { $ne: "assigned" } }, { $set: { routingStatus: dead ? "exception" : "waiting_capacity", routingReason: safeCode, nextAttemptAt: dead ? null : new Date(now.getTime() + delay) }, $inc: { revision: 1 } }, { session });
    return true;
  });
}
async function expireExhausted(config = settings(), now = new Date()) {
  const rows = await Job.find({ status: "running", attempts: { $gte: config.maxAttempts }, leaseUntil: { $lte: now } }).limit(100).lean();
  for (const row of rows) await retry(row, "WORKER_ATTEMPTS_EXHAUSTED", { now, config });
  return rows.length;
}
module.exports = { enqueue, paused, claim, fence, retry, expireExhausted, leaseFilter };
