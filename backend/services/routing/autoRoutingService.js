const Hospital = require("../../models/Hospital");
const Ward = require("../../models/Ward");
const User = require("../../models/User");
const Intake = require("../../models/SupportRequest");
const Profile = require("../../models/DoctorProfile");
const Assignment = require("../../models/DoctorAssignment");
const Reservation = require("../../models/RoutingReservation");
const Decision = require("../../models/RoutingDecision");
const Job = require("../../models/RoutingJob");
const { settings } = require("../../config/routing");
const { createNotification } = require("../notificationService");
const { hospitalAvailability } = require("../hospitalAvailability");
const { rankHospitals, same } = require("./hospitalRankingService");
const { rankDoctors } = require("./doctorLoadBalancer");
const { currentShift } = require("./time");
const { transaction, routingError } = require("./transaction");
const capacity = require("./capacityService");
const queue = require("./routingQueue");

const safeCandidate = row => ({ entityId: row.entityId, eligible: row.eligible, reasons: row.reasons, score: row.score, distanceKm: row.distanceKm, distanceSource: row.distanceSource, loadRatio: row.loadRatio });
function readyConsent(intake) { return Boolean(intake.consent?.sharing && intake.consent?.careNeedConfirmed && intake.consent?.at); }
async function audit(intake, action, outcome, { actorId = null, reason = "", hospitalId = null, doctorId = null, candidates = [], session } = {}) {
  const [row] = await Decision.create([{ intakeId: intake?._id, routingVersion: intake?.routingVersion, actorType: actorId ? "user" : "system", actorId, action, outcome, reason, hospitalId, doctorId, policyVersion: intake?.policyVersion, candidates: candidates.slice(0, 100).map(safeCandidate) }], { session });
  return row;
}
async function change(intake, patch, action, { actorId = null, reason = "", session, now = new Date() } = {}) {
  const result = await Intake.findOneAndUpdate({ _id: intake._id, revision: intake.revision, routingVersion: intake.routingVersion }, { $set: patch, $inc: { revision: 1 }, $push: { history: { action, fromStatus: intake.status, toStatus: patch.status || intake.status, hospitalId: patch.hospitalId || intake.hospitalId, doctorId: patch.assignedDoctorId || intake.assignedDoctorId, actorId, actorType: actorId ? "user" : "system", reason, at: now, revision: intake.revision + 1 } } }, { session, returnDocument: "after" }).lean();
  if (!result) throw routingError("STALE_INTAKE");
  return result;
}
async function notify(intake, type, message, session, doctorId) {
  await createNotification({ recipientId: intake.patientId, recipientRole: "user", eventKey: `routing:${intake._id}:${intake.routingVersion}:${intake.revision}:${type}`, type, title: "Cập nhật điều phối chăm sóc", message, entityType: "care-team", entityId: intake._id }, { session });
  if (doctorId) await createNotification({ recipientId: doctorId, recipientRole: "doctor", eventKey: `routing:${intake._id}:${intake.routingVersion}:${intake.revision}:doctor`, type, title: "Hồ sơ chăm sóc được cập nhật", message: "Mở hàng việc để xem trạng thái. Quyền hồ sơ chỉ có sau tiếp nhận và phân công hợp lệ.", entityType: "patient", entityId: intake.patientId }, { session });
}
async function hospitalCandidates(intake, session, config, now) {
  const hospitals = await Hospital.find({ _id: { $in: config.hospitalIds }, active: true, verified: true }).session(session).lean();
  const wards = await Ward.find({ _id: { $in: hospitals.map(h => h.wardId) } }).session(session).lean();
  const state = await capacity.snapshots(hospitals, [], intake.serviceCode, now, session);
  return rankHospitals(intake, hospitals.map(hospital => {
    const shift = currentShift(hospital.routingPolicy?.shifts, now);
    return { hospital, ward: wards.find(w => same(w._id, hospital.wardId)), dayCapacity: state.hospital.find(c => same(c.hospitalId, hospital._id) && c.shiftKey === "day" && c.date === shift?.day), shiftCapacity: state.hospital.find(c => same(c.hospitalId, hospital._id) && c.shiftKey === shift?.code && c.date === shift?.date) };
  }), { now, pilotIds: config.hospitalIds });
}
async function doctorCandidates(intake, hospital, session, now) {
  const profiles = await Profile.find({ hospitalId: hospital._id, serviceCodes: intake.serviceCode }).session(session).lean();
  const doctors = await User.find({ _id: { $in: profiles.map(p => p.userId) }, role: "doctor", hospitalId: hospital._id }).select("_id role hospitalId").session(session).lean();
  const state = await capacity.snapshots([], profiles, intake.serviceCode, now, session);
  return rankDoctors(intake, hospital, profiles.map(profile => {
    const shift = currentShift(profile.shifts, now);
    return { doctor: doctors.find(d => same(d._id, profile.userId)), profile, dayCapacity: state.doctor.find(c => same(c.doctorId, profile.userId) && c.shiftKey === "day" && c.date === shift?.day), shiftCapacity: state.doctor.find(c => same(c.doctorId, profile.userId) && c.shiftKey === shift?.code && c.date === shift?.date), panel: state.panels.find(p => same(p.doctorId, profile.userId)) || state.active.find(p => same(p._id, profile.userId)) };
  }), now);
}
async function validHospital(intake, session) {
  const hospital = await Hospital.findById(intake.hospitalId).session(session).lean();
  const ward = hospital && await Ward.findById(hospital.wardId).session(session).lean();
  if (!hospital || !hospitalAvailability(hospital, ward).coordinationEligible || !hospital.routingPolicy?.enabled || hospital.routingPolicy.version !== intake.policyVersion) throw routingError("HOSPITAL_POLICY_CHANGED");
  if (!currentShift(hospital.routingPolicy.shifts)) throw routingError("HOSPITAL_OFF_SHIFT");
  // Catalog changes and admission grants must not commit against different snapshots.
  await Hospital.updateOne({ _id: hospital._id }, { $inc: { __v: 1 } }, { session });
  await Ward.updateOne({ _id: hospital.wardId }, { $inc: { __v: 1 } }, { session });
  return hospital;
}
async function preserveCurrent(intake, session) {
  const current = await Assignment.findOne({ patientId: intake.patientId, status: "active" }).session(session).lean();
  if (current) {
    // Never replace any existing long-term relationship during automatic routing.
    const valid = intake.status === "assigned" && intake.acceptedAt && same(current.supportRequestId, intake._id) && same(current.doctorId, intake.assignedDoctorId) && same(current.hospitalId, intake.hospitalId);
    await change(intake, { routingStatus: valid ? "assigned" : "reconciliation", routingReason: valid ? "CONTINUITY_PRESERVED" : "EXISTING_ASSIGNMENT_REVIEW" }, "preserve_current_assignment", { session });
    return true;
  }
  const patient = await User.findById(intake.patientId).select("doctorId role").session(session).lean();
  if (!patient || patient.role !== "user") throw routingError("PATIENT_NOT_FOUND");
  if (patient.doctorId) { await change(intake, { routingStatus: "reconciliation", routingReason: "LEGACY_DOCTOR_REFERENCE" }, "legacy_review", { session }); return true; }
  return false;
}
async function selectHospital(intake, candidate, { session, now, actorId = null, reason = "" }) {
  const hospital = candidate.hospital;
  await validHospital({ hospitalId: hospital._id, policyVersion: hospital.routingPolicy.version }, session);
  const reservation = await capacity.reserve({ intake, hospital, shift: candidate.shift, now, session });
  const decision = await audit(intake, "select_hospital", "reserved", { actorId, reason, hospitalId: hospital._id, candidates: [candidate], session });
  let updated = await change(intake, { status: "hospital_selected", hospitalId: hospital._id, acceptedAt: null, assignedDoctorId: null, policyVersion: hospital.routingPolicy.version, reservationId: reservation._id, decisionId: decision._id, routingStatus: "awaiting_hospital", routingReason: candidate.distanceSource === "not_available" ? "SELECTED_WITH_UNKNOWN_DISTANCE_CONSENT" : "RANKED_ELIGIBLE_HOSPITAL" }, "routing_select_hospital", { session, now, actorId, reason });
  await User.updateOne({ _id: intake.patientId, role: "user" }, { $set: { hospitalId: hospital._id, doctorId: null }, $inc: { __v: 1 } }, { session });
  await notify(updated, "routing_hospital_selected", "Đã đề xuất cơ sở và giữ chỗ có thời hạn. Đang chờ xác nhận tiếp nhận hồ sơ; đây chưa phải lịch khám.", session);
  const authorization = hospital.routingPolicy.authorization;
  if (hospital.routingPolicy.admissionMode === "authorized_auto" && authorization?.reference && authorization.verifiedBy && authorization.verifiedAt) updated = await acceptHospital(updated, hospital, { session, now, automatic: true });
  return updated;
}
async function acceptHospital(intake, hospital, { session, now = new Date(), actorId = null, automatic = false, reason = "" }) {
  if (intake.status !== "hospital_selected" || intake.routingStatus !== "awaiting_hospital") throw routingError("ADMISSION_STATE_INVALID");
  if (automatic && (hospital.routingPolicy.admissionMode !== "authorized_auto" || !hospital.routingPolicy.authorization?.reference || !hospital.routingPolicy.authorization?.verifiedBy || !hospital.routingPolicy.authorization?.verifiedAt)) throw routingError("ADMISSION_AUTHORIZATION_REQUIRED");
  if (!automatic && !actorId) throw routingError("ADMISSION_ACTOR_REQUIRED", 403);
  const reservation = await Reservation.findOne({ _id: intake.reservationId, intakeId: intake._id, stage: "hospital", status: "reserved" }).session(session).lean();
  if (!reservation || reservation.policyVersion !== hospital.routingPolicy.version || !await capacity.transition(reservation, "consumed", now, session)) throw routingError("HOSPITAL_RESERVATION_EXPIRED");
  const updated = await change(intake, { status: "accepted", acceptedAt: now, routingStatus: "queued", routingReason: "ADMISSION_CONFIRMED", admissionEvidence: { mode: automatic ? "authorized_auto" : "manual", actorId, policyVersion: hospital.routingPolicy.version, reference: automatic ? hospital.routingPolicy.authorization.reference : reason || "Hospital staff confirmed admission", at: now } }, "routing_accept", { session, now, actorId, reason });
  await audit(updated, "admission", automatic ? "authorized_auto" : "manual", { hospitalId: hospital._id, actorId, reason, session });
  await queue.enqueue(updated, "doctor", session, now);
  await notify(updated, "routing_admitted", "Cơ sở đã xác nhận tiếp nhận hồ sơ. Hệ thống đang tìm bác sĩ đủ điều kiện; chưa tạo lịch khám.", session);
  return updated;
}
async function finalizeDoctor(intake, hospital, reservation, { session, now = new Date(), actorId = null, reason = "", source = "auto" }) {
  if (!intake.acceptedAt || !["accepted", "assigned"].includes(intake.status) || !intake.admissionEvidence?.at) throw routingError("ADMISSION_REQUIRED");
  if (await Assignment.exists({ patientId: intake.patientId, status: "active" }).session(session)) throw routingError("ACTIVE_ASSIGNMENT_EXISTS");
  const profile = await Profile.findOne({ userId: reservation.doctorId }).session(session).lean();
  const doctor = await User.findOne({ _id: reservation.doctorId, role: "doctor", hospitalId: hospital._id }).select("_id role hospitalId").session(session).lean();
  if (!profile || !doctor || profile.revision !== reservation.doctorRevision || !profile.active || !profile.acceptingPatients || !profile.credentialVerified || !profile.serviceCodes.includes(intake.serviceCode) || !currentShift(profile.shifts, now) || profile.leaveDates.includes(require("./time").clock(now).date)) throw routingError("DOCTOR_ELIGIBILITY_CHANGED");
  if (hospital.routingPolicy.version !== reservation.policyVersion) throw routingError("HOSPITAL_POLICY_CHANGED");
  // Serialize role/membership revocation against the final grant, scoped to this doctor.
  if (!(await User.updateOne({ _id: doctor._id, role: "doctor", hospitalId: hospital._id }, { $inc: { __v: 1 } }, { session })).matchedCount) throw routingError("DOCTOR_ELIGIBILITY_CHANGED");
  if (!await capacity.transition(reservation, "consumed", now, session)) throw routingError("DOCTOR_RESERVATION_EXPIRED");
  const decision = await audit(intake, "assign_doctor", "assigned", { actorId, reason, hospitalId: hospital._id, doctorId: doctor._id, session });
  const [assignment] = await Assignment.create([{ patientId: intake.patientId, doctorId: doctor._id, hospitalId: hospital._id, supportRequestId: intake._id, status: "active", assignedBy: actorId, actorType: actorId ? "user" : "system", assignmentSource: source, policyVersion: hospital.routingPolicy.version, decisionId: decision._id, reservationId: reservation._id, workStatus: "pending", reason: reason || "Capacity-aware weighted least load", assignedAt: now }], { session });
  const updated = await change(intake, { status: "assigned", assignedDoctorId: doctor._id, routingStatus: "assigned", routingReason: "CAPACITY_AWARE_ASSIGNMENT", reservationId: null, decisionId: decision._id, nextAttemptAt: null }, "routing_assign", { session, now, actorId, reason });
  await User.updateOne({ _id: intake.patientId, role: "user" }, { $set: { doctorId: doctor._id, hospitalId: hospital._id }, $inc: { __v: 1 } }, { session });
  await Profile.updateOne({ _id: profile._id, revision: profile.revision }, { $set: { lastAssignedAt: now } }, { session });
  await notify(updated, "routing_assigned", "Đã phân công bác sĩ phụ trách theo dõi. Phân công này không thay thế lịch hẹn khám.", session, doctor._id);
  return { intake: updated, assignment: assignment.toObject() };
}
async function processJob(job, { config = settings(), now = () => new Date() } = {}) {
  if (job.stage === "hospital" && config.enabled && await Job.exists(queue.leaseFilter(job, now()))) {
    const source = await Intake.findOne({ _id: job.intakeId, routingVersion: job.routingVersion, "consent.geocoding": true, "consent.sharing": true, locationVerifiedAt: null }).select("address wardId city consent revision routingVersion").lean();
    if (source) {
      const result = await require("./geocodingService").geocode(source);
      if (result) await transaction(async session => {
        await queue.fence(job, session, now());
        await Intake.updateOne({ _id: source._id, revision: source.revision, routingVersion: source.routingVersion, "consent.geocoding": true, "consent.sharing": true }, { $set: { patientLocation: result.location, locationSource: result.source, locationVerifiedAt: result.verifiedAt }, $inc: { revision: 1 } }, { session });
      });
    }
  }
  return transaction(async session => {
    await queue.fence(job, session, now());
    if (!config.enabled || await queue.paused(session)) throw routingError("ROUTING_PAUSED");
    let intake = await Intake.findById(job.intakeId).select("+patientLocation").session(session).lean();
    if (!intake || intake.routingVersion !== job.routingVersion) { await queue.fence(job, session, now(), true); return { outcome: "superseded" }; }
    if (await preserveCurrent(intake, session)) { await queue.fence(job, session, now(), true); return { outcome: "continuity" }; }
    if (!readyConsent(intake) || ["urgent_review", "change_requested", "reconciliation"].includes(intake.routingStatus)) {
      if (!readyConsent(intake)) await change(intake, { routingStatus: "needs_information", routingReason: "CONSENT_AND_CARE_NEED_REQUIRED" }, "routing_needs_information", { session });
      await queue.fence(job, session, now(), true); return { outcome: "manual_review" };
    }
    if (job.stage === "hospital") {
      if (intake.status !== "waiting_hospital") { await queue.fence(job, session, now(), true); return { outcome: "state_already_advanced" }; }
      const ranked = await hospitalCandidates(intake, session, config, now());
      if (!ranked.eligible.length) return waitForCapacity(intake, job, ranked.all, "NO_ELIGIBLE_HOSPITAL", session, now(), config);
      await audit(intake, "hospital_ranking", "eligible", { candidates: ranked.all, session });
      intake = await selectHospital(intake, ranked.eligible[0], { session, now: now() });
    } else {
      if (intake.status !== "accepted" || !intake.acceptedAt) throw routingError("ADMISSION_REQUIRED");
      if (intake.routingStatus === "awaiting_doctor") { await queue.fence(job, session, now(), true); return { outcome: "awaiting_doctor" }; }
      const hospital = await validHospital(intake, session);
      if (!config.hospitalIds.some(id => same(id, hospital._id))) throw routingError("HOSPITAL_NOT_IN_PILOT");
      const ranked = await doctorCandidates(intake, hospital, session, now());
      if (!ranked.eligible.length) return waitForCapacity(intake, job, ranked.all, "NO_ELIGIBLE_DOCTOR", session, now(), config);
      const candidate = ranked.eligible[0];
      await audit(intake, "doctor_ranking", "eligible", { candidates: ranked.all, hospitalId: hospital._id, session });
      const reservation = await capacity.reserve({ intake, hospital, doctor: candidate.doctor, profile: candidate.profile, shift: candidate.shift, session, now: now() });
      if (candidate.profile.requiresConfirmation) {
        intake = await change(intake, { routingStatus: "awaiting_doctor", routingReason: "DOCTOR_CONFIRMATION_REQUIRED", reservationId: reservation._id }, "routing_reserve_doctor", { session, now: now() });
        await notify(intake, "routing_doctor_confirmation", "Đã giữ chỗ bác sĩ; đang chờ phản hồi. Chưa có phân công theo dõi mới.", session, candidate.doctor._id);
      } else intake = (await finalizeDoctor(intake, hospital, reservation, { session, now: now() })).intake;
    }
    await queue.fence(job, session, now(), true);
    return { outcome: intake.routingStatus, intakeId: intake._id };
  });
}
async function waitForCapacity(intake, job, candidates, code, session, now, config) {
  const dead = job.attempts >= config.maxAttempts;
  const next = new Date(now.getTime() + Math.min(300000, 15000 * 2 ** Math.min(job.attempts, 5)) * (.75 + Math.random() * .5));
  await audit(intake, `${job.stage}_ranking`, dead ? "exception" : "waiting_capacity", { reason: code, candidates, session });
  await change(intake, { routingStatus: dead ? "exception" : "waiting_capacity", routingReason: code, nextAttemptAt: dead ? null : next }, "routing_wait", { session, now });
  await queue.fence(job, session, now);
  await Job.updateOne({ _id: job._id, leaseToken: job.leaseToken }, { $set: { status: dead ? "dead" : "queued", leaseToken: null, leaseUntil: null, nextAttemptAt: next, lastErrorCode: code } }, { session });
  return { outcome: dead ? "exception" : "waiting_capacity" };
}
async function expireReservations({ now = new Date(), limit = 100 } = {}) {
  const expired = await Reservation.find({ status: "reserved", expiresAt: { $lte: now } }).sort({ expiresAt: 1 }).limit(limit).lean();
  let released = 0;
  for (const reservation of expired) await transaction(async session => {
    if (!await capacity.transition(reservation, "released", now, session, "RESERVATION_EXPIRED")) return;
    released++;
    const intake = await Intake.findOne({ _id: reservation.intakeId, routingVersion: reservation.routingVersion, reservationId: reservation._id }).session(session).lean();
    if (!intake || intake.status === "assigned") return;
    const patch = { reservationId: null, routingStatus: "queued", routingReason: "RESERVATION_EXPIRED", routingVersion: intake.routingVersion + 1 };
    if (reservation.stage === "hospital") Object.assign(patch, { status: "waiting_hospital", hospitalId: null, acceptedAt: null });
    const updated = await change(intake, patch, "routing_reservation_expired", { session, now });
    if (reservation.stage === "hospital") await User.updateOne({ _id: intake.patientId }, { $set: { hospitalId: null } }, { session });
    await queue.enqueue(updated, reservation.stage, session, now);
    await notify(updated, "routing_reservation_expired", "Chỗ giữ đã hết hạn. Hồ sơ đã trở lại hàng chờ; lịch sử vẫn được giữ.", session);
  });
  return released;
}
async function dryRun(intakeId, config = settings()) {
  const intake = await Intake.findById(intakeId).select("+patientLocation").lean();
  if (!intake) throw routingError("INTAKE_NOT_FOUND", 404);
  const ranked = await hospitalCandidates(intake, null, config, new Date());
  return { dryRun: true, writes: 0, candidates: ranked.all.map(safeCandidate), selectedHospitalId: ranked.eligible[0]?.entityId || null };
}
module.exports = { processJob, expireReservations, dryRun, readyConsent, audit, change, notify, hospitalCandidates, doctorCandidates, validHospital, selectHospital, acceptHospital, finalizeDoctor, preserveCurrent };
