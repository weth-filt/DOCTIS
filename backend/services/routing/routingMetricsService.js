const Assignment = require("../../models/DoctorAssignment");
const Intake = require("../../models/SupportRequest");
const Health = require("../../models/RoutingHealth");
const telemetry = require("./routingTelemetry");

// Assignment timestamps are immutable business events. Intake.updatedAt also
// changes on completion/review, so it must never be used as assignment time.
async function assignmentLatency() {
  const rows = await Assignment.aggregate([
    { $match: { assignmentSource: { $in: ["auto", "manual"] }, reservationId: { $ne: null }, supportRequestId: { $ne: null } } },
    { $group: { _id: "$supportRequestId", assignedAt: { $min: "$assignedAt" } } },
    { $sort: { assignedAt: -1 } }, { $limit: 10001 },
    { $lookup: { from: Intake.collection.name, localField: "_id", foreignField: "_id", as: "intake" } },
    { $unwind: "$intake" },
    { $project: { ms: { $subtract: ["$assignedAt", "$intake.createdAt"] } } },
  ]).option({ maxTimeMS: 10000 });
  const values = rows.slice(0, 10000).map(row => row.ms).filter(ms => Number.isFinite(ms) && ms >= 0).sort((a, b) => a - b);
  const percentile = p => values.length ? values[Math.ceil(values.length * p) - 1] : null;
  return { p50Ms: percentile(.5), p95Ms: percentile(.95), samples: values.length, truncated: rows.length > 10000, includesExternalConfirmation: true, origin: "intake_created_to_first_assignment" };
}

async function operations() {
  const reconciliation = await Health.findById("latest").lean();
  return { reconciliation, reconciliationStale: !reconciliation?.checkedAt || Date.now() - new Date(reconciliation.checkedAt).getTime() > 180000, requests: await telemetry.summary() };
}
module.exports = { assignmentLatency, operations };
