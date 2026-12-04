const test = require("node:test");
const assert = require("node:assert/strict");
const { connectVerifiedMongoose } = require("../config/v2Environment");
const { prepareRoutingIndexes } = require("../config/routing");
test("verified v2 replica rolls back outbox and intake together; indexes preserve active uniqueness", { skip: process.env.DOCTIS_V2_DB_TEST !== "1" }, async () => {
  const mongoose = await connectVerifiedMongoose();
  try {
    await prepareRoutingIndexes();
    const Intake = require("../models/SupportRequest"), Job = require("../models/RoutingJob"), Assignment = require("../models/DoctorAssignment");
    const patientId = new mongoose.Types.ObjectId(), wardId = new mongoose.Types.ObjectId();
    const session = await mongoose.startSession();
    try {
      await assert.rejects(session.withTransaction(async () => {
        const [row] = await Intake.create([{ patientId, wardId, address: "Synthetic transaction only" }], { session });
        await Job.create([{ jobKey: `synthetic-abort:${patientId}`, intakeId: row._id, stage: "hospital" }], { session });
        throw new Error("EXPECTED_SYNTHETIC_ABORT");
      }), /EXPECTED_SYNTHETIC_ABORT/);
    } finally { await session.endSession(); }
    assert.equal(await Intake.countDocuments({ patientId }), 0);
    assert.equal(await Job.countDocuments({ jobKey: `synthetic-abort:${patientId}` }), 0);
    const indexes = await Assignment.collection.indexes();
    assert.ok(indexes.some(index => index.unique && index.key.patientId && index.partialFilterExpression?.status === "active"));
    assert.equal(mongoose.connection.name, "doctis_v2_dev");
  } finally { await mongoose.disconnect(); }
});
