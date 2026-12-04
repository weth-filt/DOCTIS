const crypto = require("node:crypto");
const HospitalCapacity = require("../../models/HospitalCapacity");
const DoctorCapacity = require("../../models/DoctorCapacity");
const DoctorPanel = require("../../models/DoctorPanel");
const Reservation = require("../../models/RoutingReservation");
const Assignment = require("../../models/DoctorAssignment");
const { routingError } = require("./transaction");
const models = { HospitalCapacity, DoctorCapacity, DoctorPanel };
async function bucket(Model, owner, hospitalId, serviceCode, date, shiftKey, limits, session) {
  const key = { ...owner, serviceCode, date, shiftKey };
  const row = await Model.findOneAndUpdate(key, { $setOnInsert: { ...key, hospitalId, ...limits } }, { upsert: true, returnDocument: "after", session }).lean();
  // Policy updates synchronize existing buckets before changing the policy.
  if (row.policyVersion !== limits.policyVersion || row.newCaseLimit !== limits.newCaseLimit || row.capacityUnits !== limits.capacityUnits) throw routingError("CAPACITY_POLICY_STALE");
  return row;
}
async function reserveRef(Model, row, scope, units, session) {
  const expression = scope === "new" ? { $lte: [{ $add: ["$assignedToday", "$reserved", units] }, "$newCaseLimit"] }
    : scope === "work" ? { $lte: [{ $add: ["$pendingWorkUnits", "$reservedWorkUnits", units] }, "$capacityUnits"] }
    : { $lte: [{ $add: ["$active", "$reserved", units] }, "$limit"] };
  const field = scope === "work" ? "reservedWorkUnits" : "reserved";
  const changed = await Model.updateOne({ _id: row._id, version: row.version, $expr: expression }, { $inc: { [field]: units, version: 1 } }, { session });
  if (!changed.modifiedCount) throw routingError("CAPACITY_EXHAUSTED");
  return { model: Model.modelName, capacityId: row._id, scope, units };
}
async function reserve({ intake, hospital, doctor = null, profile = null, shift, now = new Date(), session }) {
  const Model = doctor ? DoctorCapacity : HospitalCapacity;
  const owner = doctor ? { doctorId: doctor._id } : { hospitalId: hospital._id };
  const policy = profile || hospital.routingPolicy;
  const version = profile ? profile.revision : policy.version;
  const day = await bucket(Model, owner, hospital._id, "*", shift.day, "day", { newCaseLimit: policy.dailyNewLimit, capacityUnits: 0, policyVersion: version }, session);
  const work = await bucket(Model, owner, hospital._id, doctor ? "*" : intake.serviceCode, shift.date, shift.code, { newCaseLimit: 0, capacityUnits: policy.shiftWorkUnits, policyVersion: version }, session);
  const refs = [await reserveRef(Model, day, "new", 1, session), await reserveRef(Model, work, "work", intake.workUnits || 1, session)];
  if (doctor) {
    const active = await Assignment.countDocuments({ doctorId: doctor._id, status: "active" }).session(session);
    const panel = await DoctorPanel.findOneAndUpdate({ doctorId: doctor._id }, { $setOnInsert: { active, reserved: 0, limit: profile.maxActivePanel, reconciledAt: now } }, { upsert: true, returnDocument: "after", session }).lean();
    if (panel.active !== active || panel.limit !== profile.maxActivePanel) throw routingError("PANEL_RECONCILIATION_REQUIRED");
    refs.push(await reserveRef(DoctorPanel, panel, "panel", 1, session));
  }
  const [reservation] = await Reservation.create([{ intakeId: intake._id, routingVersion: intake.routingVersion, hospitalId: hospital._id, doctorId: doctor?._id || null, stage: doctor ? "doctor" : "hospital", token: crypto.randomUUID(), expiresAt: new Date(now.getTime() + hospital.routingPolicy.reservationMinutes * 60000), policyVersion: hospital.routingPolicy.version, doctorRevision: profile?.revision || 0, capacityRefs: refs }], { session });
  return reservation.toObject();
}
async function transition(reservation, status, now, session, reason = "") {
  const changed = await Reservation.updateOne({ _id: reservation._id, token: reservation.token, status: "reserved", ...(status === "consumed" ? { expiresAt: { $gt: now } } : {}) }, { $set: { status, [status === "consumed" ? "consumedAt" : "releasedAt"]: now, releaseReason: reason } }, { session });
  if (!changed.modifiedCount) return false;
  for (const ref of reservation.capacityRefs) {
    const reserved = ref.scope === "work" ? "reservedWorkUnits" : "reserved";
    const allocated = ref.scope === "work" ? "pendingWorkUnits" : ref.scope === "new" ? "assignedToday" : "active";
    const increments = { [reserved]: -ref.units, version: 1, ...(status === "consumed" ? { [allocated]: ref.units } : {}) };
    const updated = await models[ref.model].updateOne({ _id: ref.capacityId, [reserved]: { $gte: ref.units } }, { $inc: increments }, { session });
    if (!updated.modifiedCount) throw routingError("CAPACITY_RECONCILIATION_REQUIRED");
  }
  return true;
}
async function releaseConsumed(reservation, { work = false, panel = false, now = new Date(), session }) {
  for (const scope of [...(work ? ["work"] : []), ...(panel ? ["panel"] : [])]) {
    const field = scope === "work" ? "workReleasedAt" : "panelReleasedAt";
    if (!(await Reservation.updateOne({ _id: reservation._id, status: "consumed", [field]: null }, { $set: { [field]: now } }, { session })).modifiedCount) continue;
    for (const ref of reservation.capacityRefs.filter(r => r.scope === scope)) {
      const counter = scope === "work" ? "pendingWorkUnits" : "active";
      if (!(await models[ref.model].updateOne({ _id: ref.capacityId, [counter]: { $gte: ref.units } }, { $inc: { [counter]: -ref.units, version: 1 } }, { session })).modifiedCount) throw routingError("CAPACITY_RECONCILIATION_REQUIRED");
    }
  }
  // assignedToday is intentionally never decremented by work completion or transfer.
}
async function snapshots(hospitals, profiles, serviceCode, now, session) {
  const { clock } = require("./time");
  const { datePlus } = require("./time");
  const date = clock(now).date, dates = [date, datePlus(date, -1)];
  const [hospital, doctor, panels, active] = await Promise.all([
    HospitalCapacity.find({ hospitalId: { $in: hospitals.map(h => h._id) }, serviceCode: { $in: ["*", serviceCode] }, date: { $in: dates } }).session(session).lean(),
    DoctorCapacity.find({ doctorId: { $in: profiles.map(p => p.userId) }, serviceCode: "*", date: { $in: dates } }).session(session).lean(),
    DoctorPanel.find({ doctorId: { $in: profiles.map(p => p.userId) } }).session(session).lean(),
    Assignment.aggregate([{ $match: { doctorId: { $in: profiles.map(p => p.userId) }, status: "active" } }, { $group: { _id: "$doctorId", active: { $sum: 1 } } }]).session(session),
  ]);
  return { hospital, doctor, panels, active };
}
module.exports = { reserve, transition, releaseConsumed, snapshots, models };
