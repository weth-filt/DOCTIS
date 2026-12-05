const Hospital = require("../../models/Hospital");
const Profile = require("../../models/DoctorProfile");
const User = require("../../models/User");
const Panel = require("../../models/DoctorPanel");
const Control = require("../../models/RoutingControl");
const { requireId, requireRevision, clean } = require("../coordinationUtils");
const { command } = require("./routingCommandService");
const { routingError } = require("./transaction");
const access = require("./routingAccess");
const engine = require("./autoRoutingService");
function pick(input, names) { return Object.fromEntries(names.filter(key => input[key] !== undefined).map(key => [key, input[key]])); }
async function synchronize(Model, filter, policy, version, session) {
  const { clock, datePlus } = require("./time");
  const rows = await Model.find({ ...filter, date: { $gte: datePlus(clock().date, -1) } }).session(session).lean();
  for (const row of rows) {
    const day = row.shiftKey === "day", newCaseLimit = day ? policy.dailyNewLimit : 0, capacityUnits = day ? 0 : policy.shiftWorkUnits;
    if (day && row.assignedToday + row.reserved > newCaseLimit || !day && row.pendingWorkUnits + row.reservedWorkUnits > capacityUnits) throw routingError("LIMIT_BELOW_ALLOCATED");
    await Model.updateOne({ _id: row._id, version: row.version }, { $set: { newCaseLimit, capacityUnits, policyVersion: version }, $inc: { version: 1 } }, { session });
  }
}
async function hospitalPolicy(actor, id, body) {
  requireId(id); requireRevision(body.revision);
  return command(actor, body.requestId, { type: "policy", id, body }, async (session, current) => {
    access.staff(current, id);
    const hospital = await Hospital.findById(id).session(session);
    if (!hospital || hospital.routingPolicy.version !== body.revision) throw routingError("STALE_POLICY");
    const fields = pick(body.policy || {}, ["enabled", "serviceCodes", "populations", "admissionMode", "shifts", "dailyNewLimit", "shiftWorkUnits", "reservationMinutes", "maxDistanceKm", "allowUnknownDistance", "estimatedWaitMinutes", "weights"]);
    if (fields.admissionMode === "authorized_auto" && (hospital.routingPolicy.admissionMode !== "authorized_auto" || body.authorizationReference)) {
      access.admin(current);
      const reference = clean(body.authorizationReference, 500);
      if (!reference) throw routingError("ADMISSION_AUTHORIZATION_REQUIRED", 400);
      fields.authorization = { reference, verifiedBy: current.id, verifiedAt: new Date() };
    }
    Object.assign(hospital.routingPolicy, fields, { version: body.revision + 1 });
    await hospital.validate();
    await synchronize(require("../../models/HospitalCapacity"), { hospitalId: id }, hospital.routingPolicy, hospital.routingPolicy.version, session);
    await hospital.save({ session });
    await engine.audit(null, "hospital_policy", "updated", { actorId: current.id, hospitalId: id, reason: `version:${hospital.routingPolicy.version}`, session });
    return { id, revision: hospital.routingPolicy.version };
  });
}
async function doctorProfile(actor, id, body) {
  requireId(id); requireRevision(body.revision);
  return command(actor, body.requestId, { type: "profile", id, body }, async (session, current) => {
    const doctor = await User.findOne({ _id: id, role: "doctor" }).session(session).lean();
    if (!doctor?.hospitalId) throw routingError("DOCTOR_HOSPITAL_REQUIRED", 400);
    const manager = access.manages(current, doctor.hospitalId);
    if (!manager && String(current.id) !== id) throw routingError("DOCTOR_SCOPE_REQUIRED", 403);
    let profile = await Profile.findOne({ userId: id }).session(session);
    if (!profile) { if (!manager) throw routingError("PROFILE_VERIFICATION_REQUIRED"); profile = new Profile({ userId: id, hospitalId: doctor.hospitalId }); }
    if (profile.revision !== body.revision) throw routingError("STALE_PROFILE");
    const allowed = manager ? ["active", "acceptingPatients", "specialtyCodes", "serviceCodes", "dailyNewLimit", "shiftWorkUnits", "maxActivePanel", "expectedMinutes", "requiresConfirmation", "shifts", "leaveDates"] : ["acceptingPatients", "requiresConfirmation", "leaveDates"];
    Object.assign(profile, pick(body.profile || {}, allowed), { revision: body.revision + 1, hospitalId: doctor.hospitalId });
    if (body.verifyCredential === true) {
      if (!manager || !clean(body.credentialReference, 500)) throw routingError("CREDENTIAL_EVIDENCE_REQUIRED", 403);
      Object.assign(profile, { credentialVerified: true, credentialReference: clean(body.credentialReference, 500), verifiedBy: current.id, verifiedAt: new Date() });
    }
    await profile.validate();
    const panel = await Panel.findOne({ doctorId: id }).session(session).lean();
    if (panel && panel.active + panel.reserved > profile.maxActivePanel) throw routingError("LIMIT_BELOW_ALLOCATED");
    if (panel) await Panel.updateOne({ _id: panel._id }, { $set: { limit: profile.maxActivePanel }, $inc: { version: 1 } }, { session });
    await synchronize(require("../../models/DoctorCapacity"), { doctorId: id }, profile, profile.revision, session);
    await User.updateOne({ _id: id }, { $inc: { __v: 1 } }, { session });
    await profile.save({ session });
    await engine.audit(null, "doctor_profile", "updated", { actorId: current.id, doctorId: id, hospitalId: doctor.hospitalId, reason: `revision:${profile.revision}`, session });
    return { id, revision: profile.revision };
  });
}
async function control(actor, body) {
  requireRevision(body.revision);
  return command(actor, body.requestId, { type: "control", body }, async (session, current) => {
    access.admin(current);
    if (typeof body.paused !== "boolean" || !clean(body.reason, 500)) throw routingError("PAUSE_REASON_REQUIRED", 400);
    const value = await Control.findById("routing").session(session).lean();
    if ((value?.revision || 0) !== body.revision) throw routingError("STALE_CONTROL");
    const row = await Control.findOneAndUpdate({ _id: "routing", ...(value ? { revision: body.revision } : {}) }, { $set: { paused: body.paused, reason: clean(body.reason, 500), updatedBy: current.id }, $inc: { revision: 1 } }, { upsert: !value, returnDocument: "after", session }).lean();
    await engine.audit(null, "routing_control", body.paused ? "paused" : "resumed", { actorId: current.id, reason: body.reason, session });
    return row;
  });
}
async function membership(actor, id, body) {
  requireId(id); requireId(body.hospitalId);
  return command(actor, body.requestId, { type: "membership", id, body }, async (session, current) => {
    access.admin(current);
    if (typeof body.active !== "boolean" || !await Hospital.exists({ _id: body.hospitalId }).session(session)) throw routingError("INVALID_MEMBERSHIP", 400);
    const user = await User.findById(id).session(session);
    if (!user) throw routingError("ACCOUNT_NOT_FOUND", 404);
    const member = user.hospitalMemberships.find(m => String(m.hospitalId) === body.hospitalId);
    const grant = { hospitalId: body.hospitalId, role: "hospital_admin", active: body.active, grantedBy: current.id, grantedAt: new Date() };
    if (member) Object.assign(member, grant); else user.hospitalMemberships.push(grant);
    await user.save({ session });
    await engine.audit(null, "hospital_membership", body.active ? "granted" : "revoked", { actorId: current.id, hospitalId: body.hospitalId, reason: `account:${id}`, session });
    return { id, hospitalId: body.hospitalId, active: body.active };
  });
}
module.exports = { hospitalPolicy, doctorProfile, control, membership };
