const mongoose = require("mongoose");
const { point } = require("./routingSchemas");
const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  location: { type: point, required: true, select: false },
  source: { type: String, enum: ["geocoder", "ward_centroid"], required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model("GeocodingCache", schema);
