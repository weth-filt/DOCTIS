const mongoose = require("mongoose");
const id = (ref, extra = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref, default: null, ...extra });
const nonnegative = (value = 0) => ({ type: Number, default: value, min: 0, validate: Number.isFinite });
const point = new mongoose.Schema({
  type: { type: String, enum: ["Point"], default: "Point" },
  coordinates: { type: [Number], required: true, validate: value => value.length === 2 && value.every(Number.isFinite) && Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 90 },
}, { _id: false });
const shift = new mongoose.Schema({
  code: { type: String, required: true, match: /^[a-zA-Z0-9_-]{1,32}$/ },
  start: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  end: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  weekdays: { type: [Number], required: true, validate: values => values.length > 0 && values.every(v => Number.isInteger(v) && v >= 0 && v <= 6) },
}, { _id: false });
const hospitalPolicy = new mongoose.Schema({
  enabled: { type: Boolean, default: false },
  version: nonnegative(1),
  serviceCodes: { type: [String], default: [] },
  populations: { type: [String], default: ["adult"] },
  admissionMode: { type: String, enum: ["manual", "authorized_auto"], default: "manual" },
  authorization: { reference: { type: String, maxlength: 500, default: "" }, verifiedBy: id("User"), verifiedAt: { type: Date, default: null } },
  shifts: { type: [shift], default: [] },
  dailyNewLimit: nonnegative(),
  shiftWorkUnits: nonnegative(),
  reservationMinutes: { type: Number, default: 30, min: 1, max: 1440 },
  maxDistanceKm: { type: Number, default: 30, min: 1, max: 500 },
  allowUnknownDistance: { type: Boolean, default: false },
  estimatedWaitMinutes: { type: Number, default: null, min: 0, max: 10080 },
  weights: { distance: nonnegative(.45), load: nonnegative(.35), wait: nonnegative(.20) },
  emergencyProtocol: { approved: { type: Boolean, default: false }, reference: { type: String, default: "", maxlength: 500 } },
}, { _id: false });
module.exports = { id, nonnegative, point, shift, hospitalPolicy };
