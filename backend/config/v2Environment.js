const path = require("node:path");
const { MongoClient } = require("mongodb");

const DATABASE = "doctis_v2_dev";
const REPLICA_SET = "doctis-v2-dev";
const PORT = 27029;
const LOCAL_DIRECTORY = path.resolve(__dirname, "../../.local-doctis-v2");
const DB_PATH = path.join(LOCAL_DIRECTORY, "mongo");
const URI = `mongodb://127.0.0.1:${PORT}/${DATABASE}?replicaSet=${REPLICA_SET}`;

function assertDevUri(uri) {
  // Deliberately exact: no SRV, alternate host, credentials, implicit DB or override.
  if (uri !== URI) throw new Error("V2_UNSAFE_DATABASE_TARGET");
  if (process.env.VERCEL || process.env.NODE_ENV === "production") throw new Error("V2_PRODUCTION_FORBIDDEN");
  return uri;
}
function normalized(value) { return path.resolve(String(value || "")).toLowerCase(); }
async function assertLocalServer(client, { initialized = true } = {}) {
  const admin = client.db("admin");
  const options = (await admin.command({ getCmdLineOpts: 1 })).parsed;
  if (options?.net?.port !== PORT || options?.net?.bindIp !== "127.0.0.1"
      || (options?.replication?.replSetName || options?.replication?.replSet) !== REPLICA_SET
      || normalized(options?.storage?.dbPath) !== normalized(DB_PATH)) throw new Error("V2_SERVER_IDENTITY_MISMATCH");
  if (initialized) {
    const hello = await admin.command({ hello: 1 });
    if (hello.setName !== REPLICA_SET || !hello.isWritablePrimary
        || hello.hosts?.length !== 1 || hello.hosts[0] !== `127.0.0.1:${PORT}`) throw new Error("V2_REPLICA_NOT_READY");
  }
  return { database: DATABASE, port: PORT, replicaSet: REPLICA_SET, isolated: true };
}
async function connectVerifiedDev({ uri = URI, requireMarker = true } = {}) {
  assertDevUri(uri);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, appName: "doctis-v2-local-only" });
  try {
    await client.connect(); await assertLocalServer(client);
    if (requireMarker && !(await client.db(DATABASE).collection("v2_environment").findOne({ _id: "isolated-development", syntheticOnly: true }))) throw new Error("V2_ENVIRONMENT_MARKER_REQUIRED");
    return client;
  }
  catch (error) { await client.close(); throw error; }
}
async function connectVerifiedMongoose() {
  const mongoose = require("mongoose");
  const verifier = await connectVerifiedDev();
  await verifier.close();
  // Never auto-create an index before environment verification. Scripts explicitly init.
  await mongoose.connect(URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
  await assertLocalServer(mongoose.connection.getClient());
  if (mongoose.connection.name !== DATABASE) throw new Error("V2_DATABASE_MISMATCH");
  return mongoose;
}
module.exports = { DATABASE, REPLICA_SET, PORT, LOCAL_DIRECTORY, DB_PATH, URI, assertDevUri, assertLocalServer, connectVerifiedDev, connectVerifiedMongoose };
