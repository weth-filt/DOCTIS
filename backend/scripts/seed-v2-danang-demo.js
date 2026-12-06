// Local-only, no dotenv. Dry-run by default. Does not reset assignments/counters.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const { connectVerifiedMongoose, LOCAL_DIRECTORY } = require("../config/v2Environment");
const wards = require("../data/danang-wards.verified.json");
const catalog = require("../data/danang-hospitals.source.json");
const { idFor } = require("../services/diabetesHospitalCatalog");
const { fixtureId } = require("./seed-v2-routing");
const DEMO_SOURCE = "https://example.test/doctis-v2/danang-demo/";
const facilities = [
  { key: "benh-vien-c", wardCode: "DN-HAI-CHAU", manager: "hospital", doctors: [] },
  { key: "gia-dinh-da-nang", wardCode: "DN-HOA-CUONG", manager: "hospital-family", doctors: ["doctor-family-a", "doctor-family-b"] },
  { key: "hoan-my-da-nang", wardCode: "DN-THANH-KHE", manager: "hospital-hoanmy", doctors: ["doctor-hoanmy-a", "doctor-hoanmy-b"] },
];
const demoId = key => crypto.createHash("sha256").update(`doctis-v2-danang-demo:${key}`).digest("hex").slice(0,24);
const demoHospital = row => facilities.some(f => f.key === row.sourceKey);
async function seed({ apply = false } = {}) {
  const mongoose = await connectVerifiedMongoose();
  try {
    const Ward = require("../models/Ward"), Hospital = require("../models/Hospital"), User = require("../models/User"), Profile = require("../models/DoctorProfile");
    const existing = await Hospital.find({ _id: {$in: catalog.facilities.map(idFor)} }).lean();
    // Known fixture may be given a useful display name, but no unknown record is changed.
    for (const row of existing.filter(h => facilities.some(f => idFor(catalog.facilities.find(c => c.sourceKey === f.key)) === String(h._id)))) {
      if (row.sourceUrl !== "https://example.test/synthetic-hospital" && !row.sourceUrl.startsWith(DEMO_SOURCE)) throw new Error("EXISTING_HOSPITAL_NOT_DEMO");
    }
    const plan = { database: mongoose.connection.name, syntheticOnly: true, dryRun: !apply, wardCount: wards.wards.length, catalogCount: catalog.facilities.length, demoHospitalCount: facilities.length, existingAssignmentsPreserved: true, hospitalIds: facilities.map(f => idFor(catalog.facilities.find(row => row.sourceKey === f.key))) };
    if (!apply) return plan;
    const credential = JSON.parse(fs.readFileSync(path.join(LOCAL_DIRECTORY, "synthetic-accounts.json"), "utf8"));
    if (credential.syntheticOnly !== true || !credential.password) throw new Error("SYNTHETIC_CREDENTIALS_REQUIRED");
    const password = await bcrypt.hash(credential.password, 10);
    const shifts = [{ code:"all_day",start:"00:00",end:"00:00",weekdays:[0,1,2,3,4,5,6] }];
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const ward of wards.wards) await Ward.updateOne({code:ward.code}, {$setOnInsert:{...ward,city:wards.city,sourceUrl:wards.sourceUrl,verified:true,active:true,verifiedAt:new Date(wards.checkedAt)}}, {upsert:true,session,runValidators:true});
        const wardRows = await Ward.find({code:{$in:wards.wards.map(w=>w.code)}}).session(session).lean();
        for (const row of catalog.facilities) {
          const spec = facilities.find(f=>f.key===row.sourceKey), ward = wardRows.find(w=>w.code===(spec?.wardCode || row.wardCode));
          const base = {name:row.name,address:row.address,phone:row.phone,sourceUrl:row.sourceUrl,city:wards.city,diabetesCare:row.diabetesCare,active:true,verified:false,acceptingPatients:false};
          const values = spec ? {...base,name:`MÔ PHỎNG · ${row.name}`,address:`Điểm chăm sóc giả lập, phường ${ward.name}, Đà Nẵng (không phải địa chỉ khám)`,phone:"TEST_ONLY",sourceUrl:`${DEMO_SOURCE}${row.sourceKey}`,wardId:ward._id,verified:true,verifiedAt:new Date(),verifiedBy:fixtureId("admin"),acceptingPatients:true,routingPolicy:{enabled:true,version:1,serviceCodes:["diabetes_t2"],populations:["adult"],admissionMode:"manual",shifts,dailyNewLimit:100,shiftWorkUnits:100,maxDistanceKm:30,allowUnknownDistance:true,reservationMinutes:30}} : base;
          const prior = await Hospital.findById(idFor(row)).session(session).lean();
          if (spec && prior && prior.sourceUrl !== "https://example.test/synthetic-hospital" && !prior.sourceUrl.startsWith(DEMO_SOURCE)) throw new Error("EXISTING_HOSPITAL_NOT_DEMO");
          if (!prior) await Hospital.updateOne({_id:idFor(row)},{$setOnInsert:values},{upsert:true,session,runValidators:true});
          else if (spec) await Hospital.updateOne({_id:prior._id,sourceUrl:prior.sourceUrl},{$set:{name:values.name,address:values.address,wardId:ward._id,sourceUrl:values.sourceUrl,diabetesCare:row.diabetesCare},$inc:{__v:1}},{session,runValidators:true});
          if (!spec) continue;
          const hospitalId=idFor(row);
          for (const key of [spec.manager,...spec.doctors]) {
            const role=key.startsWith("doctor-") ? "doctor" : "user", userId=fixtureId(key), email=`${key}@doctis-v2.test`;
            const owner=await User.findOne({$or:[{_id:userId},{email}]}).session(session);
            if (owner && (String(owner._id)!==userId || owner.email!==email || owner.role!==role)) throw new Error("DEMO_ACCOUNT_COLLISION");
            if (!owner) await User.create([{_id:userId,username:`v2-fixture-${key}`,cccd:`SYNTHETIC-${key}`,email,password,role,fullName:`GIẢ LẬP ${key}`,...(role==="doctor" ? {hospitalId} : {hospitalMemberships:[{hospitalId,role:"hospital_admin",active:true,grantedBy:fixtureId("admin")}]})}],{session});
            if (role==="doctor") await Profile.updateOne({userId},{$setOnInsert:{userId,hospitalId,specialtyCodes:["endocrinology"],serviceCodes:["diabetes_t2"],credentialVerified:true,credentialReference:"SYNTHETIC-TEST-ONLY",verifiedBy:fixtureId("admin"),verifiedAt:new Date(),active:true,acceptingPatients:true,shifts,dailyNewLimit:10,shiftWorkUnits:10,maxActivePanel:100}},{upsert:true,session,runValidators:true});
          }
        }
      });
    } finally { await session.endSession(); }
    // All existing seed accounts remain unchanged. Addressed patient demos use
    // normal registration/consent APIs, never direct assignment/counter writes.
    return {...plan,dryRun:false,accounts:facilities.flatMap(f=>[f.manager,...f.doctors]).map(key=>`${key}@doctis-v2.test`),demoId:demoId("catalog")};
  } finally { await mongoose.disconnect(); }
}
if(require.main===module) seed({apply:process.argv.includes("--apply")}).then(result=>console.log(JSON.stringify(result,null,2))).catch(error=>{console.error(error.code || error.message);process.exitCode=1;});
module.exports={seed,facilities,demoHospital};
