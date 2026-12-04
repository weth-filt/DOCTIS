const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  _id: { type: String, default: "routing" }, paused: { type: Boolean, default: false },
  revision: { type: Number, default: 0 }, reason: { type: String, maxlength: 1000, default: "" },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });
module.exports = mongoose.model("RoutingControl", schema);
