const mongoose = require("mongoose");
const { id, shift, nonnegative } = require("./routingSchemas");
const schema = new mongoose.Schema({
  userId: id("User", { required: true, unique: true }),
  hospitalId: id("Hospital", { required: true, index: true }),
  specialtyCodes: { type: [String], default: [] },
  serviceCodes: { type: [String], default: [] },
  credentialVerified: { type: Boolean, default: false },
  credentialReference: { type: String, default: "", maxlength: 500 },
  verifiedBy: id("User"), verifiedAt: { type: Date, default: null },
  active: { type: Boolean, default: false }, acceptingPatients: { type: Boolean, default: false },
  shifts: { type: [shift], default: [] },
  leaveDates: { type: [String], default: [], validate: dates => dates.every(date => /^\d{4}-\d{2}-\d{2}$/.test(date)) },
  dailyNewLimit: nonnegative(), shiftWorkUnits: nonnegative(), maxActivePanel: nonnegative(),
  expectedMinutes: { type: Number, default: 30, min: 1, max: 1440 },
  requiresConfirmation: { type: Boolean, default: false },
  lastAssignedAt: { type: Date, default: null },
  revision: nonnegative(),
}, { timestamps: true });
schema.index({ hospitalId: 1, active: 1, acceptingPatients: 1, serviceCodes: 1 });
module.exports = mongoose.model("DoctorProfile", schema);
