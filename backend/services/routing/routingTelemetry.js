const mongoose = require("mongoose");
const Metric = require("../../models/RoutingMetric");
const bounds = [50, 100, 250, 500, 1000, 2000, 5000, 10000, 30000, 60000, 300000];
const pending = new Map(); let timer;
function record(category, ms = 0, error = false) {
  if (!(process.env.DOCTIS_V2_ISOLATED === "true" || require("../../config/routing").enabled())) return;
  const minute = new Date(Math.floor(Date.now() / 60000) * 60000), key = `${minute.toISOString()}:${category}`;
  const row = pending.get(key) || { minute, category, count: 0, errors: 0, totalMs: 0, buckets: {} };
  const bucket = String(bounds.find(b => ms <= b) || "over"); row.count++; row.errors += Number(Boolean(error)); row.totalMs += ms; row.buckets[bucket] = (row.buckets[bucket] || 0) + 1; pending.set(key, row);
  if (!timer) { timer = setTimeout(() => { timer = null; flush().catch(() => {}); }, 5000); timer.unref(); }
}
async function flush() {
  if (mongoose.connection.readyState !== 1 || !pending.size) return;
  const batch = [...pending.entries()]; pending.clear();
  try { await Metric.bulkWrite(batch.map(([key, row]) => ({ updateOne: { filter: { _id: key }, update: { $setOnInsert: { minute: row.minute, category: row.category, expiresAt: new Date(row.minute.getTime() + 14 * 86400000) }, $inc: { count: row.count, errorCount: row.errors, totalMs: row.totalMs, ...Object.fromEntries(Object.entries(row.buckets).map(([k, v]) => [`buckets.${k}`, v])) } }, upsert: true } }))); }
  catch { /* Telemetry cannot change the result of a committed clinical operation. */ }
}
function middleware(req, res, next) {
  const path = req.path;
  const category = path === "/api/auth/register" ? "registration" : path === "/api/auth/login" ? "login" : path.startsWith("/api/notifications") ? "notification" : path.startsWith("/api/v2/routing") ? "routing_api" : null;
  if (category) { const start = performance.now(); res.once("finish", () => record(category, performance.now() - start, res.statusCode >= 400)); }
  next();
}
async function summary() {
  const rows = await Metric.find({ minute: { $gte: new Date(Date.now() - 3600000) } }).lean();
  const groups = {};
  for (const row of rows) { const g = groups[row.category] ||= { count: 0, errors: 0, buckets: {} }; g.count += row.count; g.errors += row.errorCount || 0; for (const [k, v] of Object.entries(row.buckets || {})) g.buckets[k] = (g.buckets[k] || 0) + v; }
  return Object.entries(groups).map(([category, g]) => { let count = 0, p95UpperBoundMs = null; for (const b of bounds) { count += g.buckets[String(b)] || 0; if (count >= g.count * .95) { p95UpperBoundMs = b; break; } } return { category, count: g.count, errors: g.errors, p95UpperBoundMs }; });
}
module.exports = { record, flush, middleware, summary };
