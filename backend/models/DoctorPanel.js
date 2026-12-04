const mongoose = require("mongoose");
const { id, nonnegative } = require("./routingSchemas");
const schema = new mongoose.Schema({
  doctorId: id("User", { required: true, unique: true }),
  active: nonnegative(), reserved: nonnegative(), limit: nonnegative(), version: nonnegative(),
  reconciledAt: { type: Date, default: null },
}, { timestamps: true });
module.exports = mongoose.model("DoctorPanel", schema);
