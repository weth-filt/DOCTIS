require("../config/v2Environment").connectVerifiedMongoose().then(async mongoose => {
  try { const report = await require("../services/routing/reconciliationService").inspect(); console.log(JSON.stringify({ ...report, writes: 0 })); }
  finally { await mongoose.disconnect(); }
}).catch(() => { console.error("V2_RECONCILIATION_FAILED"); process.exitCode = 1; });
