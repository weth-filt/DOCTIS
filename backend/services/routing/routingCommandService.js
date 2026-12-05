const crypto = require("node:crypto");
const Intake = require("../../models/SupportRequest");
const User = require("../../models/User");
const Assignment = require("../../models/DoctorAssignment");
const Reservation = require("../../models/RoutingReservation");
const Command = require("../../models/RoutingCommand");
const Job = require("../../models/RoutingJob");
const { requireId, requireRevision, clean } = require("../coordinationUtils");
const { settings } = require("../../config/routing");
const { transaction, routingError } = require("./transaction");
const { routingInput } = require("./routingInput");
const access = require("./routingAccess");
const engine = require("./autoRoutingService");
const capacity = require("./capacityService");
const queue = require("./routingQueue");
const { same } = require("./hospitalRankingService");
function commandKey(actor, key) {
  if (typeof key !== "string" || !/^[\w-]{8,100}$/.test(key)) throw routingError("IDEMPOTENCY_KEY_REQUIRED", 400);
  return `${actor.id}:${key}`;
}
async function command(actor, key, payload, work) {
  const id = commandKey(actor, key), fingerprint = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  return transaction(async session => {
    // Reload grants inside the same transaction as the mutation.
    const account = await User.findById(actor.id).select("role hospitalId hospitalMemberships").session(session).lean();
    if (!account) throw routingError("ACCOUNT_UNAVAILABLE", 401);
    const current = { ...account, id: String(account._id) };
    await User.updateOne({ _id: account._id }, { $inc: { __v: 1 } }, { session });
    const prior = await Command.findOne({ key: id }).session(session).lean();
    if (prior) { if (prior.fingerprint !== fingerprint) throw routingError("IDEMPOTENCY_CONFLICT"); return prior.result; }
    const result = await work(session, current);
    await Command.create([{ key: id, fingerprint, result }], { session });
    return result;
  });
}
async function releaseHolds(intake, session, reason) {
  const holds = await Reservation.find({ intakeId: intake._id, status: "reserved" }).session(session).lean();
  for (const hold of holds) await capacity.transition(hold, "released", new Date(), session, reason);
  await Job.updateMany({ intakeId: intake._id, status: { $in: ["queued", "running", "dead"] } }, { $set: { status: "cancelled", leaseToken: null, leaseUntil: null } }, { session });
}
async function endAssignment(intake, actor, reason, session, endHospital = false) {
  const old = await Assignment.findOne({ patientId: intake.patientId, status: "active" }).session(session).lean();
  if (old) {
    if (!old.reservationId) throw routingError("LEGACY_ASSIGNMENT_REVIEW_REQUIRED");
    const reservation = await Reservation.findById(old.reservationId).session(session).lean();
    if (!reservation) throw routingError("CAPACITY_RECONCILIATION_REQUIRED");
    await capacity.releaseConsumed(reservation, { work: true, panel: true, session });
    await Assignment.updateOne({ _id: old._id, status: "active" }, { $set: { status: "ended", endedAt: new Date(), endedBy: actor.id, endReason: reason, workStatus: "released" } }, { session });
  }
  if (endHospital) {
    const rows = await Reservation.find({ intakeId: intake._id, stage: "hospital", status: "consumed", workReleasedAt: null }).session(session).lean();
    for (const row of rows) await capacity.releaseConsumed(row, { work: true, session });
  }
  await User.updateOne({ _id: intake.patientId }, { $set: { doctorId: null, ...(endHospital ? { hospitalId: null } : {}) }, $inc: { __v: 1 } }, { session });
  return old;
}
async function request(actor, body) {
  if (!settings().enabled) throw routingError("AUTO_ROUTING_DISABLED", 503);
  const patch = routingInput(body);
  return command(actor, body.requestId, { action: "request", body }, async (session, current) => {
    if (current.role !== "user") throw routingError("PATIENT_SCOPE_REQUIRED", 403);
    let intake = await Intake.findOne({ patientId: current.id }).session(session).lean();
    if (!intake) throw routingError("ADDRESS_REQUIRED", 409);
    requireRevision(body.revision); if (intake.revision !== body.revision) throw routingError("STALE_INTAKE");
    if (await Assignment.exists({ patientId: current.id, status: "active" }).session(session) || intake.assignedDoctorId) throw routingError("USE_CHANGE_REQUEST");
    // A new request may not silently undo confirmed admission.
    if (intake.acceptedAt) throw routingError("ADMISSION_ALREADY_CONFIRMED");
    await releaseHolds(intake, session, "PATIENT_UPDATED_REQUEST");
    intake = await engine.change(intake, { ...patch, status: "waiting_hospital", hospitalId: null, reservationId: null, routingVersion: intake.routingVersion + 1, excludedHospitalIds: [], excludedDoctorIds: [] }, "patient_routing_request", { session, actorId: current.id });
    await User.updateOne({ _id: current.id }, { $set: { hospitalId: null } }, { session });
    if (engine.readyConsent(intake)) await queue.enqueue(intake, "hospital", session);
    await engine.audit(intake, "patient_request", intake.routingStatus, { actorId: current.id, session });
    return { id: String(intake._id), revision: intake.revision, routingStatus: intake.routingStatus };
  });
}
async function act(actor, id, action, body) {
  requireId(id); requireRevision(body.revision);
  return command(actor, body.requestId, { id, action, body }, async (session, current) => {
    let intake = await Intake.findById(id).session(session).lean();
    if (!intake) throw routingError("INTAKE_NOT_FOUND", 404);
    if (intake.revision !== body.revision) throw routingError("STALE_INTAKE");
    if (!intake.routingVersion) throw routingError("LEGACY_WORKFLOW_REQUIRED");
    const reason = clean(body.reason, 1000), options = { session, actorId: current.id, reason, now: new Date() };
    if (action === "change-request") {
      access.owner(current, intake);
      if (intake.status !== "assigned" || !reason) throw routingError("CHANGE_REASON_REQUIRED", 400);
      intake = await engine.change(intake, { routingStatus: "change_requested", changeRequest: { reason, requestedAt: new Date(), preferredDoctorId: body.doctorId ? requireId(body.doctorId) : null } }, action, options);
    } else if (action === "doctor-confirm" || action === "doctor-decline") {
      const reservation = await Reservation.findOne({ _id: intake.reservationId, stage: "doctor", status: "reserved" }).session(session).lean();
      if (current.role !== "doctor" || !reservation || !same(reservation.doctorId, current.id) || !same(current.hospitalId, intake.hospitalId)) throw routingError("DOCTOR_SCOPE_REQUIRED", 403);
      if (action === "doctor-confirm") intake = (await engine.finalizeDoctor(intake, await engine.validHospital(intake, session), reservation, options)).intake;
      else {
        if (!reason) throw routingError("REASON_REQUIRED", 400);
        await capacity.transition(reservation, "released", new Date(), session, "DOCTOR_DECLINED");
        intake = await engine.change(intake, { reservationId: null, routingVersion: intake.routingVersion + 1, routingStatus: "queued", routingReason: "DOCTOR_DECLINED", excludedDoctorIds: [...(intake.excludedDoctorIds || []), current.id] }, action, options);
        await queue.enqueue(intake, "doctor", session);
      }
    } else if (action === "complete-work") {
      const assignment = await Assignment.findOne({ patientId: intake.patientId, status: "active" }).session(session).lean();
      if (!assignment || !(access.manages(current, intake.hospitalId) || current.role === "doctor" && same(assignment.doctorId, current.id) && same(current.hospitalId, intake.hospitalId))) throw routingError("DOCTOR_SCOPE_REQUIRED", 403);
      const reservation = await Reservation.findById(assignment.reservationId).session(session).lean();
      if (!reservation) throw routingError("LEGACY_ASSIGNMENT_REVIEW_REQUIRED");
      await capacity.releaseConsumed(reservation, { work: true, session });
      const hospitalReservations = await Reservation.find({ intakeId: intake._id, stage: "hospital", status: "consumed", workReleasedAt: null }).session(session).lean();
      for (const row of hospitalReservations) await capacity.releaseConsumed(row, { work: true, session });
      await Assignment.updateOne({ _id: assignment._id }, { $set: { workStatus: "completed", workCompletedAt: new Date() } }, { session });
      intake = await engine.change(intake, { routingReason: "WORK_COMPLETED_CONTINUITY_RETAINED" }, action, options);
    } else {
      access.staff(current, intake.hospitalId);
      if (action === "accept") intake = await engine.acceptHospital(intake, await engine.validHospital(intake, session), options);
      else if (action === "assign") {
        if (!reason) throw routingError("REASON_REQUIRED", 400);
        requireId(body.doctorId);
        const hospital = await engine.validHospital(intake, session);
        if (intake.reservationId) {
          const held = await Reservation.findOne({ _id: intake.reservationId, stage: "doctor", status: "reserved" }).session(session).lean();
          if (held) await capacity.transition(held, "released", new Date(), session, "MANUAL_ASSIGNMENT");
        }
        const ranked = await engine.doctorCandidates(intake, hospital, session, new Date());
        const selected = ranked.eligible.find(row => same(row.entityId, body.doctorId));
        if (!selected) throw routingError("DOCTOR_NOT_ELIGIBLE");
        if (selected.profile.requiresConfirmation) throw routingError("DOCTOR_CONFIRMATION_REQUIRED");
        const held = await capacity.reserve({ intake, hospital, doctor: selected.doctor, profile: selected.profile, shift: selected.shift, session });
        intake = (await engine.finalizeDoctor(intake, hospital, held, { ...options, source: "manual" })).intake;
      } else if (["retry", "decline", "end-care", "approve-change", "reject-change", "urgent-review", "priority"].includes(action)) {
        if (!reason) throw routingError("REASON_REQUIRED", 400);
        if (action === "reject-change") {
          if (intake.routingStatus !== "change_requested") throw routingError("CHANGE_REQUEST_REQUIRED");
          intake = await engine.change(intake, { routingStatus: "assigned", "changeRequest.reviewedAt": new Date(), "changeRequest.reviewedBy": current.id }, action, options);
        } else if (action === "priority") {
          if (current.role !== "doctor" && current.role !== "admin") throw routingError("CLINICAL_AUTHORIZATION_REQUIRED", 403);
          if (!Number.isInteger(body.priority) || body.priority < 0 || body.priority > 10) throw routingError("INVALID_PRIORITY", 400);
          intake = await engine.change(intake, { priority: body.priority, priorityAuthorizedBy: current.id }, action, options);
          await Job.updateMany({ intakeId: intake._id, status: "queued" }, { $set: { priority: body.priority } }, { session });
        } else if (action === "urgent-review") {
          await releaseHolds(intake, session, "URGENT_MANUAL_REVIEW");
          intake = await engine.change(intake, { routingStatus: "urgent_review", routingReason: "CLINICAL_MANUAL_REVIEW", reservationId: null }, action, options);
        } else {
          if (action === "decline" && intake.status !== "hospital_selected") throw routingError("ADMISSION_STATE_INVALID");
          if (action === "approve-change" && intake.routingStatus !== "change_requested") throw routingError("CHANGE_REQUEST_REQUIRED");
          if (action === "retry" && intake.status === "assigned") throw routingError("CONTINUITY_PRESERVED");
          await releaseHolds(intake, session, action.toUpperCase());
          const previous = ["end-care", "approve-change"].includes(action) ? await endAssignment(intake, current, reason, session, action === "end-care") : null;
          const approvedDoctorId = body.doctorId ? requireId(body.doctorId) : intake.changeRequest?.preferredDoctorId;
          if (action === "approve-change" && previous && same(previous.doctorId, approvedDoctorId)) throw routingError("DIFFERENT_DOCTOR_REQUIRED", 400);
          const resetHospital = ["decline", "end-care"].includes(action) || !intake.acceptedAt;
          const route = action === "end-care" ? "disabled" : "queued";
          intake = await engine.change(intake, { status: resetHospital ? "waiting_hospital" : "accepted", assignedDoctorId: null, reservationId: null, routingStatus: route, routingReason: action.toUpperCase().replaceAll("-", "_"), routingVersion: intake.routingVersion + 1, ...(resetHospital ? { hospitalId: null, acceptedAt: null, admissionEvidence: null } : {}), ...(action === "decline" ? { excludedHospitalIds: [...(intake.excludedHospitalIds || []), intake.hospitalId] } : {}), ...(action === "approve-change" ? { "changeRequest.reviewedAt": new Date(), "changeRequest.reviewedBy": current.id } : {}) }, action, options);
          if (action === "approve-change") intake = await engine.change(intake, { excludedDoctorIds: [...(intake.excludedDoctorIds || []), ...(previous ? [previous.doctorId] : [])], "changeRequest.preferredDoctorId": approvedDoctorId || null }, "approved_handover_choice", options);
          if (resetHospital) await User.updateOne({ _id: intake.patientId }, { $set: { hospitalId: null } }, { session });
          if (route === "queued") await queue.enqueue(intake, resetHospital ? "hospital" : "doctor", session);
        }
      } else throw routingError("UNKNOWN_ACTION", 400);
    }
    await engine.audit(intake, action, intake.routingStatus, options);
    await engine.notify(intake, action, "Trạng thái điều phối đã được cập nhật. Mở mục Điều phối chăm sóc để xem chi tiết.", session);
    return { id: String(intake._id), revision: intake.revision, routingStatus: intake.routingStatus };
  });
}
module.exports = { command, request, act, releaseHolds, endAssignment };
