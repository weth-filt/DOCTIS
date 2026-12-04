const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  fingerprint: { type: String, required: true },
  result: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });
module.exports = mongoose.model("RoutingCommand", schema);
