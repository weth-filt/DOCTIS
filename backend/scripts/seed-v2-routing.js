const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const { connectVerifiedMongoose, LOCAL_DIRECTORY } = require("../config/v2Environment");
const { prepareRoutingIndexes } = require("../config/routing");
const fixtureId = value => crypto.createHash("sha256").update(`doctis-v2-synthetic:${value}`).digest("hex").slice(0, 24);
async function seed() {
  const mongoose = await connectVerifiedMongoose();
  try {
    await prepareRoutingIndexes();
    const User = require("../models/User"), Ward = require("../models/Ward"), Hospital = require("../models/Hospital"), Profile = require("../models/DoctorProfile");
    const catalog = require("../data/danang-hospitals.source.json");
    const { idFor } = require("../services/diabetesHospitalCatalog");
    const hospitalId = idFor(catalog.facilities[0]), wardId = fixtureId("ward"), adminId = fixtureId("admin");
    const passwordFile = path.join(LOCAL_DIRECTORY, "synthetic-accounts.json");
    let credentials;
    if (fs.existsSync(passwordFile)) credentials = JSON.parse(fs.readFileSync(passwordFile, "utf8"));
    else {
      credentials = { syntheticOnly: true, password: crypto.randomBytes(18).toString("base64url"), accounts: ["admin@doctis-v2.test", "hospital@doctis-v2.test", "patient@doctis-v2.test", ..."ABCDEFGHIJ".split("").map(letter => `doctor-${letter.toLowerCase()}@doctis-v2.test`)] };
      fs.writeFileSync(passwordFile, JSON.stringify(credentials, null, 2), { flag: "wx", mode: 0o600 });
    }
    const password = await bcrypt.hash(credentials.password, 10);
    const shifts = [{ code: "all_day", start: "00:00", end: "00:00", weekdays: [0, 1, 2, 3, 4, 5, 6] }];
    const account = async (key, role, extras = {}) => User.updateOne({ _id: fixtureId(key) }, { $setOnInsert: { username: `v2-fixture-${key}`, cccd: `SYNTHETIC-${key}`, email: `${key}@doctis-v2.test`, fullName: `GIẢ LẬP ${key}`, password, role, ...extras } }, { upsert: true });
    await account("admin", "admin");
    await Ward.updateOne({ _id: wardId }, { $setOnInsert: { code: "V2-SYNTHETIC-WARD", name: "PHƯỜNG GIẢ LẬP — không dùng thật", city: "Đà Nẵng", sourceUrl: "https://example.test/synthetic", verified: true, active: true, verifiedBy: adminId, verifiedAt: new Date() } }, { upsert: true });
    // A catalog ID exercises the real allowlist; every displayed field is explicitly synthetic.
    await Hospital.updateOne({ _id: hospitalId }, { $setOnInsert: { name: "BỆNH VIỆN GIẢ LẬP DOCTIS V2", address: "Địa chỉ kiểm thử, không phải cơ sở khám", wardId, city: "Đà Nẵng", phone: "TEST_ONLY", sourceUrl: "https://example.test/synthetic-hospital", verified: true, active: true, acceptingPatients: true, verifiedBy: adminId, verifiedAt: new Date(), routingPolicy: { enabled: true, version: 1, serviceCodes: ["diabetes_t2"], populations: ["adult"], admissionMode: "manual", shifts, dailyNewLimit: 100, shiftWorkUnits: 100, maxDistanceKm: 30, allowUnknownDistance: true, reservationMinutes: 30 } } }, { upsert: true });
    await account("hospital", "user", { hospitalMemberships: [{ hospitalId, role: "hospital_admin", active: true, grantedBy: adminId }] });
    await account("patient", "user", { wardId, ward: "PHƯỜNG GIẢ LẬP", city: "Đà Nẵng", address: "Địa chỉ bệnh nhân giả lập" });
    for (const letter of "ABCDEFGHIJ") {
      const key = `doctor-${letter.toLowerCase()}`;
      await account(key, "doctor", { hospitalId });
      await Profile.updateOne({ userId: fixtureId(key) }, { $setOnInsert: { hospitalId, specialtyCodes: ["endocrinology"], serviceCodes: ["diabetes_t2"], credentialVerified: true, credentialReference: "SYNTHETIC-TEST-ONLY", verifiedBy: adminId, verifiedAt: new Date(), active: true, acceptingPatients: true, shifts, dailyNewLimit: 10, shiftWorkUnits: 10, maxActivePanel: 100 } }, { upsert: true });
    }
    return { database: mongoose.connection.name, syntheticOnly: true, hospitalId, accountsFile: passwordFile, existingRecordsOverwritten: false };
  } finally { await mongoose.disconnect(); }
}
if (require.main === module) seed().then(value => console.log(JSON.stringify(value))).catch(() => { console.error("V2_SEED_FAILED"); process.exitCode = 1; });
module.exports = { seed, fixtureId };
