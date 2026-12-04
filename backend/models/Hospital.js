const mongoose = require("mongoose");
const { point, hospitalPolicy } = require("./routingSchemas");
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 200 },
  address: { type: String, required: true, trim: true, maxlength: 500 },
  wardId: { type: mongoose.Schema.Types.ObjectId, ref: "Ward", default: null, required: function () { return this.verified; } },
  city: { type: String, enum: ["Đà Nẵng"], default: "Đà Nẵng" },
  phone: { type: String, default: "", required: function () { return this.verified; }, trim: true, maxlength: 100 },
  acceptingPatients: { type: Boolean, default: false },
  sourceUrl: { type: String, required: true, maxlength: 1000 },
  verified: { type: Boolean, default: false },
  verifiedAt: { type: Date, default: null },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  active: { type: Boolean, default: true },
  location: { type: point, default: undefined },
  locationVerifiedAt: { type: Date, default: null },
  locationSource: { type: String, default: "", maxlength: 500 },
  routingPolicy: { type: hospitalPolicy, default: () => ({}) },
  diabetesCare: {
    eligible: { type: Boolean, default: false },
    selectionId: { type: String, default: "" },
    group: { type: String, default: "" },
    groupLabel: { type: String, default: "" },
    focus: { type: String, default: "" },
    summary: { type: String, default: "" },
    population: { type: String, default: "general" },
    website: { type: String, default: "" },
    sourceWorkbook: { type: String, default: "" },
    sheet: { type: String, default: "" },
    range: { type: String, default: "" },
  },
  revision: { type: Number, default: 0 },
}, { timestamps: true });
schema.index({ active: 1, verified: 1, acceptingPatients: 1, wardId: 1 });
schema.index({ location: "2dsphere" }, { name: "verified_routing_location" });
module.exports = mongoose.model("Hospital", schema);
