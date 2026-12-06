const mongoose = require("mongoose");
const { prepareRoutingIndexes } = require("../../config/routing");
function routingError(code, status = 409) { return Object.assign(new Error(code), { code, status }); }
async function transaction(work) {
  await prepareRoutingIndexes();
  for (let attempt = 0; attempt < 5; attempt++) {
    const session = await mongoose.startSession();
    try {
      let result;
      let executions = 0;
      await session.withTransaction(async () => { if (executions++) require("./routingTelemetry").record("transaction_retry"); result = await work(session); }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, maxCommitTimeMS: 10000 });
      return result;
    } catch (error) {
      if (error.code === 20 || error.codeName === "IllegalOperation") throw routingError("TRANSACTIONS_REQUIRED", 503);
      if (error.code !== 11000 || attempt === 4) throw error;
      // Concurrent first creation of a unique counter/outbox: re-read in a new txn.
    } finally { await session.endSession(); }
  }
}
module.exports = { transaction, routingError };
