const mongoose = require("mongoose");
const schema = new mongoose.Schema({ _id: String, minute: Date, category: String, count: { type: Number, default: 0 }, errorCount: { type: Number, default: 0 }, totalMs: { type: Number, default: 0 }, buckets: { type: Map, of: Number, default: {} }, expiresAt: Date }, { versionKey: false });
schema.index({ minute: -1, category: 1 }); schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model("RoutingMetric", schema);
