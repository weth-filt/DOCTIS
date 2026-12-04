const mongoose = require("mongoose");
const { id, nonnegative } = require("./routingSchemas");
const schema = new mongoose.Schema({
  jobKey: { type: String, required: true, unique: true, maxlength: 180 },
  intakeId: id("SupportRequest", { required: true }), routingVersion: nonnegative(),
  stage: { type: String, enum: ["hospital", "doctor"], required: true },
  status: { type: String, enum: ["queued", "running", "completed", "dead", "cancelled"], default: "queued" },
  attempts: nonnegative(), priority: nonnegative(),
  nextAttemptAt: { type: Date, default: Date.now },
  leaseUntil: { type: Date, default: null }, leaseToken: { type: String, default: null },
  lastErrorCode: { type: String, default: "", maxlength: 100 },
  completedAt: { type: Date, default: null },
}, { timestamps: true });
schema.index({ status: 1, nextAttemptAt: 1, priority: -1, createdAt: 1, _id: 1 });
schema.index({ status: 1, leaseUntil: 1 });
module.exports = mongoose.model("RoutingJob", schema);
