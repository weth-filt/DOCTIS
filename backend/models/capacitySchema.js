const mongoose = require("mongoose");
const { id, nonnegative } = require("./routingSchemas");
module.exports = function capacitySchema(ownerName, ref) {
  const schema = new mongoose.Schema({
    [ownerName]: id(ref, { required: true }),
    hospitalId: id("Hospital", { required: true }),
    serviceCode: { type: String, required: true, maxlength: 64 },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    shiftKey: { type: String, required: true, maxlength: 32 },
    capacityUnits: nonnegative(), newCaseLimit: nonnegative(),
    reserved: nonnegative(), assignedToday: nonnegative(),
    pendingWorkUnits: nonnegative(), reservedWorkUnits: nonnegative(),
    version: nonnegative(), policyVersion: nonnegative(),
  }, { timestamps: true });
  schema.index({ [ownerName]: 1, serviceCode: 1, date: 1, shiftKey: 1 }, { unique: true });
  schema.index({ hospitalId: 1, date: 1, serviceCode: 1 });
  return schema;
};
