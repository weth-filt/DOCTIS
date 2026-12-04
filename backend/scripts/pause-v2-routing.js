const { connectVerifiedMongoose } = require("../config/v2Environment");
async function pause() {
  const mongoose = await connectVerifiedMongoose();
  try {
    const Control = require("../models/RoutingControl");
    await Control.updateOne({ _id: "routing" }, { $set: { paused: true, reason: "Local operator rollback: preserve all valid assignments" }, $inc: { revision: 1 } }, { upsert: true });
    return { paused: true, database: mongoose.connection.name, assignmentsChanged: 0, reservations: "Released by expiry sweeper, never deleted by rollback." };
  } finally { await mongoose.disconnect(); }
}
if (require.main === module) pause().then(value => console.log(JSON.stringify(value))).catch(() => { console.error("V2_PAUSE_FAILED"); process.exitCode = 1; });
module.exports = { pause };
