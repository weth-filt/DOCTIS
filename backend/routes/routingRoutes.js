const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const Intake = require("../models/SupportRequest");
const Hospital = require("../models/Hospital");
const Profile = require("../models/DoctorProfile");
const Reservation = require("../models/RoutingReservation");
const Job = require("../models/RoutingJob");
const Control = require("../models/RoutingControl");
const Decision = require("../models/RoutingDecision");
const { settings } = require("../config/routing");
const { requireId, sendProblem } = require("../services/coordinationUtils");
const { routingError } = require("../services/routing/transaction");
const access = require("../services/routing/routingAccess");
const commands = require("../services/routing/routingCommandService");
const management = require("../services/routing/routingManagementService");
const engine = require("../services/routing/autoRoutingService");
const fields = "patientId hospitalId assignedDoctorId status routingStatus routingReason revision routingVersion acceptedAt priority nextAttemptAt createdAt updatedAt reservationId changeRequest consent";
const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (error) { if (error.name === "ValidationError") return res.status(400).json({ code: "INVALID_ROUTING_INPUT", msg: "Cấu hình điều phối không hợp lệ. Kiểm tra ca trực, giới hạn và kiểu dữ liệu." }); return sendProblem(res, error); } };
router.get("/config", wrap(async (req, res) => {
  const config = settings();
  res.json({ enabled: config.enabled, hospitals: config.enabled ? await Hospital.find({ _id: { $in: config.hospitalIds }, active: true, verified: true }).select("name address").limit(200).lean() : [] });
}));
router.use(require("../middlewares/auth"));
router.get("/me", wrap(async (req, res) => {
  const config = settings(), ids = access.managedHospitals(req.user);
  const hospitals = await Hospital.find({ _id: { $in: config.hospitalIds }, active: true, verified: true }).select("name address routingPolicy.enabled").lean();
  const intake = req.user.role === "user" ? await Intake.findOne({ patientId: req.user.id }).select(fields).lean() : null;
  const profile = req.user.role === "doctor" ? await Profile.findOne({ userId: req.user.id }).lean() : null;
  res.json({ role: req.user.role, userId: req.user.id, managedHospitalIds: ids, enabled: config.enabled, paused: await require("../services/routing/routingQueue").paused(), hospitals, intake, profile });
}));
router.post("/request", wrap(async (req, res) => res.json(await commands.request(req.user, req.body || {}))));
router.post("/intakes/:id/:action", wrap(async (req, res) => res.json(await commands.act(req.user, req.params.id, req.params.action, req.body || {}))));
router.get("/queue", wrap(async (req, res) => {
  const filter = {}, ids = access.managedHospitals(req.user), limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  if (req.user.role !== "admin") {
    if (ids.length) filter.hospitalId = { $in: ids };
    else if (req.user.role === "doctor") {
      const holds = await Reservation.find({ doctorId: req.user.id, hospitalId: req.user.hospitalId, stage: "doctor", status: "reserved", expiresAt: { $gt: new Date() } }).select("intakeId").limit(100).lean();
      filter.hospitalId = req.user.hospitalId;
      filter.$or = [{ assignedDoctorId: req.user.id }, { _id: { $in: holds.map(h => h.intakeId) } }];
    } else throw routingError("STAFF_REQUIRED", 403);
  }
  if (req.query.hospitalId) { access.staff(req.user, requireId(req.query.hospitalId)); filter.hospitalId = req.query.hospitalId; }
  if (req.query.status) {
    if (!Intake.schema.path("routingStatus").enumValues.includes(req.query.status)) throw routingError("INVALID_STATUS", 400);
    filter.routingStatus = req.query.status;
  }
  if (req.query.before) filter._id = { ...(filter._id || {}), $lt: requireId(req.query.before) };
  const values = await Intake.find(filter).select(fields).populate("patientId", "fullName username").sort({ _id: -1 }).limit(limit + 1).lean();
  // Pending doctor holds expose workflow metadata only, never clinical records or patient identity.
  const rows = values.slice(0, limit).map(row => req.user.role === "doctor" && !access.manages(req.user, row.hospitalId) && String(row.assignedDoctorId) !== req.user.id ? { _id: row._id, revision: row.revision, routingStatus: row.routingStatus, createdAt: row.createdAt } : row);
  res.json({ rows, nextCursor: values.length > limit ? String(rows.at(-1)._id) : null });
}));
router.get("/hospitals", wrap(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { _id: { $in: access.managedHospitals(req.user) } };
  res.json({ hospitals: await Hospital.find(filter).select("name routingPolicy revision").sort({ _id: 1 }).limit(200).lean() });
}));
router.get("/hospitals/:id/doctors", wrap(async (req, res) => {
  access.staff(req.user, requireId(req.params.id));
  const filter = { role: "doctor", hospitalId: req.params.id };
  if (req.query.after) filter._id = { $gt: requireId(req.query.after) };
  const doctors = await require("../models/User").find(filter).select("fullName username hospitalId").sort({ _id: 1 }).limit(51).lean();
  const page = doctors.slice(0, 50), profiles = await Profile.find({ userId: { $in: page.map(d => d._id) } }).lean();
  res.json({ doctors: page.map(d => ({ ...d, profile: profiles.find(p => String(p.userId) === String(d._id)) || null })), nextCursor: doctors.length > 50 ? String(page.at(-1)._id) : null });
}));
router.put("/hospitals/:id/policy", wrap(async (req, res) => res.json(await management.hospitalPolicy(req.user, req.params.id, req.body || {}))));
router.put("/doctors/:id/profile", wrap(async (req, res) => res.json(await management.doctorProfile(req.user, req.params.id, req.body || {}))));
router.put("/memberships/:id", wrap(async (req, res) => res.json(await management.membership(req.user, req.params.id, req.body || {}))));
router.put("/control", wrap(async (req, res) => res.json(await management.control(req.user, req.body || {}))));
router.get("/intakes/:id/decisions", wrap(async (req, res) => {
  const intake = await Intake.findById(requireId(req.params.id)).select("hospitalId").lean();
  if (!intake) throw routingError("INTAKE_NOT_FOUND", 404);
  access.staff(req.user, intake.hospitalId);
  res.json({ decisions: await Decision.find({ intakeId: intake._id }).sort({ _id: -1 }).limit(50).lean() });
}));
router.get("/intakes/:id/dry-run", wrap(async (req, res) => { access.admin(req.user); res.json(await engine.dryRun(requireId(req.params.id))); }));
router.get("/metrics", wrap(async (req, res) => {
  access.admin(req.user);
  const control = await Control.findById("routing").lean();
  const statuses = await Intake.aggregate([{ $group: { _id: "$routingStatus", count: { $sum: 1 } } }]);
  const jobs = await Job.aggregate([{ $group: { _id: "$status", count: { $sum: 1 }, attempts: { $sum: "$attempts" }, oldest: { $min: "$createdAt" } } }]);
  const durations = await Intake.aggregate([{ $match: { routingStatus: "assigned", routingVersion: { $gt: 0 } } }, { $project: { ms: { $subtract: ["$updatedAt", "$createdAt"] } } }, { $sort: { ms: 1 } }, { $limit: 10000 }]);
  const percentile = p => durations.length ? durations[Math.min(durations.length - 1, Math.floor((durations.length - 1) * p))].ms : null;
  const date = require("../services/routing/time").clock().date;
  const capacities = await require("../models/DoctorCapacity").find({ date }).select("doctorId date shiftKey capacityUnits newCaseLimit pendingWorkUnits reservedWorkUnits assignedToday reserved").limit(500).lean();
  res.json({ control: control || { paused: false, revision: 0 }, statuses, jobs, capacities, assignmentLatency: { p50Ms: percentile(.5), p95Ms: percentile(.95), samples: durations.length, includesExternalConfirmation: true }, database: process.env.DOCTIS_V2_ISOLATED === "true" ? mongoose.connection.name : undefined });
}));
module.exports = router;
