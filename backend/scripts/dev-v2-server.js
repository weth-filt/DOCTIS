// Deliberately does not load backend/.env or any production credentials.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { connectVerifiedMongoose } = require("../config/v2Environment");
async function main() {
  await connectVerifiedMongoose();
  await require("../config/routing").prepareRoutingIndexes();
  const secretPath = path.resolve(__dirname, "../../.local-doctis-v2/jwt-secret");
  try { fs.writeFileSync(secretPath, crypto.randomBytes(48).toString("hex"), { flag: "wx" }); } catch (error) { if (error.code !== "EEXIST") throw error; }
  process.env.JWT_SECRET = fs.readFileSync(secretPath, "utf8");
  process.env.DOCTIS_V2_ISOLATED = "true";
  delete process.env.SMTP_USER; delete process.env.SMTP_PASS; delete process.env.EMAIL_USER; delete process.env.EMAIL_PASS;
  const server = require("../app").listen(5002, "127.0.0.1", () => console.log("DOCTIS v2 synthetic API: http://127.0.0.1:5002/api"));
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(() => require("mongoose").disconnect()));
}
main().catch(error => { console.error(error.code || "V2_DEV_START_FAILED"); process.exitCode = 1; });
