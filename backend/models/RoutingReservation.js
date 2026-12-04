const mongoose = require("mongoose");
const { id, nonnegative } = require("./routingSchemas");
const schema = new mongoose.Schema({
  intakeId: id("SupportRequest", { required: true }), routingVersion: nonnegative(),
  hospitalId: id("Hospital", { required: true }), doctorId: id("User"),
  stage: { type: String, enum: ["hospital", "doctor"], required: true },
  status: { type: String, enum: ["reserved", "consumed", "released"], default: "reserved" },
  token: { type: String, required: true }, expiresAt: { type: Date, required: true },
  policyVersion: nonnegative(), doctorRevision: nonnegative(),
  capacityRefs: [{ model: { type: String, enum: ["HospitalCapacity", "DoctorCapacity", "DoctorPanel"], required: true }, capacityId: { type: mongoose.Schema.Types.ObjectId, required: true }, scope: { type: String, enum: ["new", "work", "panel"], required: true }, units: { type: Number, required: true, min: 1 } }],
  consumedAt: Date, releasedAt: Date, workReleasedAt: Date, panelReleasedAt: Date,
  releaseReason: { type: String, maxlength: 160, default: "" },
}, { timestamps: true });
schema.index({ intakeId: 1, stage: 1 }, { unique: true, partialFilterExpression: { status: "reserved" }, name: "one_active_reservation_per_stage" });
schema.index({ status: 1, expiresAt: 1 });
// No TTL on live reservations: only the sweeper may release their counters.
module.exports = mongoose.model("RoutingReservation", schema);
