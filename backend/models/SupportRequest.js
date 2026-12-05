const mongoose = require("mongoose");
const { point, id, nonnegative } = require("./routingSchemas");
const historySchema = new mongoose.Schema({
  action: { type: String, required: true },
  fromStatus: String, toStatus: String,
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  previousDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  actorType: { type: String, enum: ["user", "system"], default: "user" },
  reason: { type: String, default: "", maxlength: 1000 },
  at: { type: Date, default: Date.now },
  revision: Number,
}, { _id: false });
const schema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  wardId: { type: mongoose.Schema.Types.ObjectId, ref: "Ward", required: true },
  address: { type: String, required: true, maxlength: 500 },
  city: { type: String, enum: ["Đà Nẵng"], default: "Đà Nẵng" },
  status: { type: String, enum: ["waiting_hospital", "hospital_selected", "accepted", "assigned"], default: "waiting_hospital" },
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },
  assignedDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  acceptedAt: { type: Date, default: null },
  revision: { type: Number, default: 0 },
  routingStatus: { type: String, enum: ["disabled", "needs_information", "queued", "waiting_capacity", "awaiting_hospital", "awaiting_doctor", "assigned", "exception", "urgent_review", "change_requested", "reconciliation"], default: "disabled" },
  routingReason: { type: String, default: "", maxlength: 160 },
  routingVersion: nonnegative(),
  priority: { type: Number, default: 0, min: 0, max: 10 },
  priorityAuthorizedBy: id("User"),
  serviceCode: { type: String, default: "diabetes_t2", maxlength: 64 },
  workUnits: { type: Number, default: 1, min: 1, max: 100 },
  policyVersion: nonnegative(),
  nextAttemptAt: { type: Date, default: null },
  reservationId: id("RoutingReservation"),
  decisionId: id("RoutingDecision"),
  excludedHospitalIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Hospital" }],
  excludedDoctorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  consent: {
    sharing: { type: Boolean, default: false },
    geocoding: { type: Boolean, default: false },
    careNeedConfirmed: { type: Boolean, default: false },
    allowAlternate: { type: Boolean, default: false },
    allowUnknownDistance: { type: Boolean, default: false },
    preferredHospitalId: id("Hospital"),
    maxDistanceKm: { type: Number, default: 30, min: 1, max: 500 },
    population: { type: String, enum: ["adult", "child"], default: "adult" },
    at: { type: Date, default: null },
    version: { type: String, default: "routing-consent-v1" },
  },
  patientLocation: { type: point, default: undefined, select: false },
  locationSource: { type: String, enum: ["", "patient_confirmed", "geocoder", "ward_centroid"], default: "" },
  locationVerifiedAt: { type: Date, default: null },
  admissionEvidence: {
    mode: { type: String, enum: ["manual", "authorized_auto"] },
    actorId: id("User"),
    policyVersion: Number,
    reference: { type: String, maxlength: 500 },
    at: Date,
  },
  changeRequest: { reason: { type: String, maxlength: 1000 }, requestedAt: Date, preferredDoctorId: id("User"), reviewedAt: Date, reviewedBy: id("User") },
  history: { type: [historySchema], default: [] },
  registrationKey: { type: String, default: undefined },
  registrationFingerprint: { type: String, default: undefined, select: false },
}, { timestamps: true });
schema.index({ registrationKey: 1 }, { unique: true, sparse: true });
schema.index({ status: 1, wardId: 1, createdAt: -1 });
schema.index({ hospitalId: 1, routingStatus: 1, priority: -1, createdAt: 1, _id: 1 });
schema.index({ routingStatus: 1, nextAttemptAt: 1, _id: 1 });
schema.index({ status: 1, _id: -1 });
schema.index({ hospitalId: 1, _id: -1 });
schema.index({ assignedDoctorId: 1, hospitalId: 1, _id: -1 });
module.exports = mongoose.model("SupportRequest", schema);
