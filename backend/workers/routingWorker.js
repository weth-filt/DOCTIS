const { settings, prepareRoutingIndexes } = require("../config/routing");
const queue = require("../services/routing/routingQueue");
const engine = require("../services/routing/autoRoutingService");
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function runOnce(config = settings()) {
  const job = await queue.claim({ config });
  if (!job) return false;
  try { await engine.processJob(job, { config }); }
  catch (error) { await queue.retry(job, error.code, { config }); }
  return true;
}
async function start({ signal, config = settings() } = {}) {
  await prepareRoutingIndexes();
  const loops = Array.from({ length: config.concurrency }, async (_, index) => {
    let lastSweep = 0, lastReconciliation = 0;
    while (!signal?.aborted) {
      try {
        // Expiry continues while paused/disabled; no new assignment is created by it.
        if (index === 0 && Date.now() - lastSweep > 10000) { await engine.expireReservations(); await queue.expireExhausted(config); lastSweep = Date.now(); }
        if (index === 0 && Date.now() - lastReconciliation > 60000) {
          lastReconciliation = Date.now();
          try { await require("../services/routing/reconciliationService").monitor(); }
          catch { console.error("ROUTING_RECONCILIATION_FAILED"); }
        }
        if (!await runOnce(config)) await delay(500);
      } catch { console.error("ROUTING_WORKER_TICK_FAILED"); await delay(1000); }
    }
  });
  await Promise.all(loops);
}
if (require.main === module) {
  const controller = new AbortController();
  process.on("SIGINT", () => controller.abort()); process.on("SIGTERM", () => controller.abort());
  // This entry point intentionally cannot load backend/.env or connect to Atlas.
  require("../config/v2Environment").connectVerifiedMongoose().then(async mongoose => {
    try { console.log("DOCTIS v2 worker connected to verified synthetic database."); await start({ signal: controller.signal }); }
    finally { await require("../services/routing/routingTelemetry").flush(); await mongoose.disconnect(); }
  }).catch(() => { console.error("ROUTING_WORKER_START_FAILED"); process.exitCode = 1; });
}
module.exports = { start, runOnce };
