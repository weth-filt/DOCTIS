const { connectVerifiedMongoose, DATABASE } = require("../config/v2Environment");
const { prepareRoutingIndexes } = require("../config/routing");
async function inspect(db) {
  const [usersMissingWard, hospitalsMissingLocation, doctorsMissingProfile, legacyAssignments, active, duplicateActive] = await Promise.all([
    db.collection("users").countDocuments({ role: "user", wardId: null }),
    db.collection("hospitals").countDocuments({ location: { $exists: false } }),
    db.collection("users").aggregate([{ $match: { role: "doctor" } }, { $lookup: { from: "doctorprofiles", localField: "_id", foreignField: "userId", as: "profile" } }, { $match: { "profile.0": { $exists: false } } }, { $count: "count" }]).toArray(),
    db.collection("doctorassignments").countDocuments({ status: "active", $or: [{ hospitalId: null }, { supportRequestId: null }] }),
    db.collection("doctorassignments").aggregate([{ $match: { status: "active" } }, { $group: { _id: "$doctorId", active: { $sum: 1 } } }]).toArray(),
    db.collection("doctorassignments").aggregate([{ $match: { status: "active" } }, { $group: { _id: "$patientId", count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }, { $count: "count" }]).toArray(),
  ]);
  return { database: DATABASE, usersMissingWard, hospitalsMissingLocation, doctorsMissingProfile: doctorsMissingProfile[0]?.count || 0, legacyAssignments, duplicateActive: duplicateActive[0]?.count || 0, doctorPanelsToInspect: active.length, active };
}
async function migrate({ apply = false } = {}) {
  const mongoose = await connectVerifiedMongoose();
  try {
    const db = mongoose.connection.db;
    const report = await inspect(db);
    const locations = await db.collection("hospitals").find({ location: { $exists: true } }, { projection: { location: 1 } }).toArray();
    report.invalidLocations = locations.filter(({ location: p }) => p?.type !== "Point" || !Array.isArray(p.coordinates) || p.coordinates.length !== 2 || !p.coordinates.every(Number.isFinite) || Math.abs(p.coordinates[0]) > 180 || Math.abs(p.coordinates[1]) > 90).length;
    if (apply) {
      if (report.duplicateActive || report.invalidLocations) throw new Error("V2_MIGRATION_REQUIRES_RECONCILIATION");
      await prepareRoutingIndexes();
      const Panel = require("../models/DoctorPanel");
      const Intake = require("../models/SupportRequest");
      // Only initialize absent panels. Existing counters/reservations are never reset.
      for (const value of report.active) await Panel.updateOne({ doctorId: value._id }, { $setOnInsert: { active: value.active, reserved: 0, limit: 0, reconciledAt: new Date() } }, { upsert: true });
      await Intake.updateMany({ routingStatus: { $exists: false } }, { $set: { routingStatus: "reconciliation", routingReason: "LEGACY_REVIEW_REQUIRED", routingVersion: 0 } });
    }
    const { active, ...safe } = report;
    return { ...safe, mode: apply ? "applied" : "dry-run", assignmentsChanged: 0, clinicalRecordsChanged: 0, dailyCountersBackfilled: false, note: "Daily/work counters require verified workload; missing legacy data is not guessed." };
  } finally { await mongoose.disconnect(); }
}
if (require.main === module) migrate({ apply: process.argv.includes("--apply") }).then(value => console.log(JSON.stringify(value))).catch(error => { console.error(/^V2_[A-Z_]+$/.test(error.message) ? error.message : "V2_MIGRATION_FAILED"); process.exitCode = 1; });
module.exports = { migrate, inspect };
