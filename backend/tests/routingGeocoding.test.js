const test = require("node:test");
const assert = require("node:assert/strict");
const { createGeocoder } = require("../services/routing/geocodingService");
test("geocoding requires consent and sends only address fields; missing/failed data stays absent", async () => {
  const requests = [], writes = [];
  const geocode = createGeocoder({
    CacheModel: { findOne: () => ({ select() { return this; }, async lean() { return null; } }), async updateOne(filter, value) { writes.push({ filter, value }); } },
    QuotaModel: { async findOneAndUpdate() { return { count: 1 }; } },
    config: () => ({ endpoint: "https://example.test/geocode", limit: 2 }),
    fetchImpl: async (url, options) => { requests.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ longitude: 108, latitude: 16, precision: "ward_centroid" }) }; },
  });
  const intake = { address: "Synthetic address", wardId: "ward", city: "Đà Nẵng", fullName: "Do not send", cccd: "Do not send", diagnosis: "Do not send", consent: { sharing: true, geocoding: false } };
  assert.equal(await geocode(intake), null); assert.equal(requests.length, 0);
  intake.consent.geocoding = true;
  const result = await geocode(intake); assert.equal(result.source, "ward_centroid");
  assert.deepEqual(Object.keys(requests[0]), ["address", "wardId", "city"]); assert.equal(writes.length, 1);
  assert.equal(JSON.stringify(writes).includes("Synthetic address"), false);
});
