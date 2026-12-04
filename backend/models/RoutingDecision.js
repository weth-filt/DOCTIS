const mongoose = require("mongoose");
const { id } = require("./routingSchemas");
const schema = new mongoose.Schema({
  intakeId: id("SupportRequest"), routingVersion: Number,
  actorType: { type: String, enum: ["user", "system"], required: true }, actorId: id("User"),
  action: { type: String, required: true, maxlength: 80 },
  reason: { type: String, maxlength: 1000, default: "" },
  hospitalId: id("Hospital"), doctorId: id("User"), policyVersion: Number,
  candidates: [{ entityId: { type: mongoose.Schema.Types.ObjectId }, eligible: Boolean, reasons: [String], score: Number, distanceKm: Number, distanceSource: String, loadRatio: Number }],
  outcome: { type: String, maxlength: 100 },
}, { timestamps: { createdAt: true, updatedAt: false } });
schema.index({ intakeId: 1, createdAt: -1 });
schema.index({ hospitalId: 1, createdAt: -1 });
for (const operation of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne"]) schema.pre(operation, function () { throw new Error("ROUTING_AUDIT_IMMUTABLE"); });
module.exports = mongoose.model("RoutingDecision", schema);
