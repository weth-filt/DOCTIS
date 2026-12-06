const mongoose = require("mongoose");
module.exports = mongoose.model("RoutingHealth", new mongoose.Schema({ _id: String, checkedAt: Date, truncated: Boolean, scanned: Number, issueCount: Number, issues: [{ model: String, entityId: mongoose.Schema.Types.ObjectId, field: String, actual: Number, expected: Number }] }, { versionKey: false }));
