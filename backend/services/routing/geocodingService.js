const crypto = require("node:crypto");
const Cache = require("../../models/GeocodingCache");
const Quota = require("../../models/GeocodingQuota");
const { clock } = require("./time");
const { validPoint } = require("./hospitalRankingService");
function configuration() {
  const raw = process.env.ROUTING_GEOCODER_URL;
  if (!raw) return null;
  try { const endpoint = new URL(raw); if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) return null; return { endpoint: endpoint.href, token: process.env.ROUTING_GEOCODER_TOKEN || "", limit: Math.max(1, Math.min(10000, Number(process.env.ROUTING_GEOCODER_DAILY_LIMIT) || 100)) }; }
  catch { return null; }
}
function createGeocoder({ CacheModel = Cache, QuotaModel = Quota, fetchImpl = (...args) => fetch(...args), config = configuration, now = () => new Date() } = {}) {
  return async intake => {
    const options = config();
    if (!options || !intake.consent?.sharing || !intake.consent?.geocoding || !intake.address || !intake.wardId) return null;
    const at = now();
    const request = { address: intake.address, wardId: String(intake.wardId), city: intake.city };
    const key = crypto.createHash("sha256").update(JSON.stringify({ ...request, provider: options.endpoint })).digest("hex");
    const cached = await CacheModel.findOne({ key, expiresAt: { $gt: at } }).select("+location").lean();
    if (cached) return { location: cached.location, source: cached.source, verifiedAt: cached.createdAt, cached: true };
    try {
      const slot = await QuotaModel.findOneAndUpdate({ _id: `geocoder:${clock(at).date}`, count: { $lt: options.limit } }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(at.getTime() + 3 * 86400000) } }, { upsert: true, returnDocument: "after" });
      if (!slot) return null;
    } catch (error) { if (error.code === 11000) return null; throw error; }
    try {
      // Adapter contract intentionally excludes patient identifiers, diagnoses and AI context.
      const response = await fetchImpl(options.endpoint, { method: "POST", headers: { "Content-Type": "application/json", ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}) }, body: JSON.stringify(request), signal: AbortSignal.timeout(3000), redirect: "error" });
      if (!response.ok) return null;
      const body = await response.json();
      const location = { type: "Point", coordinates: [body.longitude, body.latitude] };
      if (!validPoint(location) || !["address", "ward_centroid"].includes(body.precision)) return null;
      const source = body.precision === "ward_centroid" ? "ward_centroid" : "geocoder";
      await CacheModel.updateOne({ key }, { $set: { location, source, expiresAt: new Date(at.getTime() + 7 * 86400000) } }, { upsert: true });
      return { location, source, verifiedAt: at, cached: false };
    } catch { return null; }
  };
}
module.exports = { createGeocoder, geocode: createGeocoder(), configuration };
