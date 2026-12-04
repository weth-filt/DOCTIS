const { MongoClient } = require("mongodb");
const env = require("../config/v2Environment");
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function verify({ bootstrap = false } = {}) {
  env.assertDevUri(env.URI);
  if (bootstrap) {
    const direct = new MongoClient(`mongodb://127.0.0.1:${env.PORT}/${env.DATABASE}?directConnection=true`, { serverSelectionTimeoutMS: 5000 });
    try {
      await direct.connect();
      await env.assertLocalServer(direct, { initialized: false });
      try { await direct.db("admin").command({ replSetGetStatus: 1 }); }
      catch (error) {
        if (error.code !== 94) throw error;
        await direct.db("admin").command({ replSetInitiate: { _id: env.REPLICA_SET, members: [{ _id: 0, host: `127.0.0.1:${env.PORT}` }] } });
      }
    } finally { await direct.close(); }
  }
  let client;
  for (let attempt = 0; attempt < 10; attempt++) {
    try { client = await env.connectVerifiedDev({ requireMarker: !bootstrap }); break; }
    catch (error) { if (!bootstrap || attempt === 9) throw error; await delay(500); }
  }
  try {
    const db = client.db(env.DATABASE);
    let marker = await db.collection("v2_environment").findOne({ _id: "isolated-development" });
    if (!marker && bootstrap) {
      const collections = await db.listCollections({}, { nameOnly: true }).toArray();
      if (collections.length) throw new Error("V2_NONEMPTY_UNVERIFIED_DATABASE");
      await db.collection("v2_environment").insertOne({ _id: "isolated-development", syntheticOnly: true, createdAt: new Date(), replicaSet: env.REPLICA_SET });
      marker = { syntheticOnly: true };
    }
    if (!marker?.syntheticOnly) throw new Error("V2_ENVIRONMENT_MARKER_REQUIRED");
    return { ...(await env.assertLocalServer(client)), syntheticOnly: true, transactionTopology: "replica-set" };
  } finally { await client.close(); }
}
if (require.main === module) verify({ bootstrap: process.argv.includes("--bootstrap") }).then(result => console.log(JSON.stringify(result))).catch(error => { console.error(/^[A-Z0-9_]+$/.test(error.message) ? error.message : "V2_DATABASE_VERIFICATION_FAILED"); process.exitCode = 1; });
module.exports = { verify };
