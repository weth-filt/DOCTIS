// Creates explicit synthetic scenarios through the existing registration and
// routing APIs. No direct assignment, consent backfill or counter manipulation.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { connectVerifiedMongoose, LOCAL_DIRECTORY } = require("../config/v2Environment");
const catalog = require("../data/danang-wards.verified.json");
const { facilities } = require("./seed-v2-danang-demo");
const hospitals = require("../data/danang-hospitals.source.json");
const { idFor } = require("../services/diabetesHospitalCatalog");
const BASE = "http://127.0.0.1:5002/api";
async function main() {
  const mongoose = await connectVerifiedMongoose();
  try {
    const Ward = require("../models/Ward"), User = require("../models/User");
    const wards = await Ward.find({code:{$in:catalog.wards.map(w=>w.code)},verified:true,active:true}).lean();
    if(wards.length!==23) throw new Error("VERIFIED_WARDS_REQUIRED");
    const plans=catalog.wards.map((w,index)=>({index,email:`demo-${w.code.toLowerCase()}@doctis-v2.test`,username:`demo-${w.code.toLowerCase()}`,ward:wards.find(row=>row.code===w.code),hospital:facilities[index%3]}));
    if(!process.argv.includes("--apply")) {console.log(JSON.stringify({database:mongoose.connection.name,dryRun:true,syntheticOnly:true,patients:plans.map(p=>({email:p.email,ward:p.ward.name,scenario:p.index<6?"accept_then_worker_assign":p.index===6?"awaiting_hospital":"needs_information"}))},null,2));return;}
    const credential=JSON.parse(fs.readFileSync(path.join(LOCAL_DIRECTORY,"synthetic-accounts.json"),"utf8"));
    if(credential.syntheticOnly!==true) throw new Error("SYNTHETIC_CREDENTIALS_REQUIRED");
    async function api(route,{token,method="GET",body}={}) {
      const response=await fetch(`${BASE}${route}`,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
      const value=await response.json();
      if(!response.ok) throw new Error(`${route}:${value.code||response.status}`);
      return value;
    }
    const login=async email=>(await api("/auth/login",{method:"POST",body:{email,password:credential.password}})).token;
    const config=await api("/v2/routing/config");
    const allowed=facilities.map(f=>idFor(hospitals.facilities.find(h=>h.sourceKey===f.key)));
    if(!config.enabled || !allowed.every(id=>config.hospitals.some(h=>h._id===id))) throw new Error("DEMO_PILOT_CONFIG_REQUIRED");
    const report=[];
    for(const plan of plans) {
      const hospitalId=idFor(hospitals.facilities.find(h=>h.sourceKey===plan.hospital.key));
      const owner=await User.findOne({email:plan.email}).select("username cccd").lean();
      if(owner && (owner.username!==plan.username || owner.cccd!==`SYNTHETIC-${plan.ward.code}`)) throw new Error("EXISTING_PATIENT_NOT_DEMO");
      if(!owner) await api("/auth/register",{method:"POST",body:{requestId:`danang-demo-registration-${plan.ward.code}`,username:plan.username,cccd:`SYNTHETIC-${plan.ward.code}`,email:plan.email,password:credential.password,confirmPassword:credential.password,fullName:`GIẢ LẬP · ${plan.ward.name}`,city:catalog.city,wardId:plan.ward._id,address:`Nhà mẫu ${String(plan.index+1).padStart(2,"0")}, đường kiểm thử, phường ${plan.ward.name} (địa chỉ giả lập)`,routing:{consent:{sharing:plan.index<7,careNeedConfirmed:plan.index<7,geocoding:false,allowAlternate:false,allowUnknownDistance:plan.index<7,preferredHospitalId:hospitalId,maxDistanceKm:30,population:"adult"}}}});
      const token=await login(plan.email);
      if(!owner && plan.index<6) {
        let intake;
        const waitFor=async predicate=>{for(let n=0;n<40;n++){intake=(await api("/v2/routing/me",{token})).intake;if(predicate(intake))return;await new Promise(resolve=>setTimeout(resolve,500));}throw new Error("DEMO_WORKER_TIMEOUT");};
        await waitFor(row=>row?.routingStatus==="awaiting_hospital");
        const managerToken=await login(`${plan.hospital.manager}@doctis-v2.test`);
        await api(`/v2/routing/intakes/${intake._id}/accept`,{method:"POST",token:managerToken,body:{requestId:crypto.randomUUID(),revision:intake.revision,reason:"Tiếp nhận kịch bản GIẢ LẬP để kiểm tra cân bằng tải."}});
        await waitFor(row=>row?.routingStatus==="assigned");
      }
      const me=await api("/v2/routing/me",{token});
      report.push({email:plan.email,ward:plan.ward.name,hospitalId,status:me.intake?.routingStatus,doctorId:me.intake?.assignedDoctorId});
    }
    // Only the two known synthetic accounts from previous local tests.
    for(const [email,code] of [["patient@doctis-v2.test","DN-HAI-CHAU"],["ui-v2-mxbuobzk@doctis-v2.test","DN-THANH-KHE"]]) {
      const token=await login(email), ward=wards.find(w=>w.code===code);
      const care=await api("/care-team",{token});
      if(String(care.address?.wardId)!==String(ward._id)) await api("/care-team/address",{method:"PATCH",token,body:{city:catalog.city,wardId:ward._id,address:`Nhà mẫu thử nghiệm, phường ${ward.name} (địa chỉ giả lập)`}});
    }
    const result={database:mongoose.connection.name,syntheticOnly:true,existingAssignmentsPreserved:true,accounts:report};
    fs.writeFileSync(path.join(LOCAL_DIRECTORY,"danang-demo-scenarios.json"),JSON.stringify(result,null,2));
    console.log(JSON.stringify(result,null,2));
  } finally {await mongoose.disconnect();}
}
if(require.main===module)main().catch(error=>{console.error(error.code||error.message);process.exitCode=1;});
