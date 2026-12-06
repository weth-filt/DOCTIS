const MODEL_NAMES = ["DoctorProfile", "DoctorPanel", "HospitalCapacity", "DoctorCapacity", "RoutingJob", "RoutingReservation", "RoutingDecision", "RoutingControl", "RoutingCommand", "GeocodingCache", "GeocodingQuota", "RoutingHealth", "RoutingMetric"];
function enabled() { return process.env.AUTO_ROUTING_ENABLED === "true"; }
function pilotIds() { return (process.env.AUTO_ROUTING_HOSPITAL_IDS || "").split(",").map(s => s.trim()).filter(s => /^[a-f\d]{24}$/i.test(s)); }
function integer(value, fallback, min, max) { const n = Number(value); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; }
function settings() { return { enabled: enabled(), hospitalIds: pilotIds(), leaseMs: integer(process.env.ROUTING_LEASE_MS, 30000, 1000, 300000), maxAttempts: integer(process.env.ROUTING_MAX_ATTEMPTS, 6, 1, 20), concurrency: integer(process.env.ROUTING_WORKER_CONCURRENCY, 2, 1, 16) }; }
let preparation;
async function prepareRoutingIndexes() {
  if (!preparation) preparation = Promise.all([...MODEL_NAMES, "User", "Hospital", "Ward", "SupportRequest", "DoctorAssignment", "Notification"].map(name => require(`../models/${name}`).createIndexes())).catch(error => { preparation = null; throw error; });
  await preparation;
}
module.exports = { MODEL_NAMES, enabled, pilotIds, settings, prepareRoutingIndexes };
