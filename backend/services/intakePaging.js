const { Types } = require("mongoose");
const { clean, requireId, problem } = require("./coordinationUtils");
function intakePipeline(query = {}, names = {}) {
  const users = names.users || "users", assignments = names.assignments || "doctorassignments";
  const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit, 10) || 50));
  const status = query.queue === "assigned" ? "assigned" : query.status;
  if (query.queue && !["open", "assigned", "all"].includes(query.queue)) throw problem("INVALID_QUEUE", "Nhóm hồ sơ không hợp lệ.");
  if (status && !["waiting_hospital", "hospital_selected", "accepted", "assigned"].includes(status)) throw problem("INVALID_STATUS", "Trạng thái không hợp lệ.");
  const include = query.includeAssigned === "true" || query.queue === "all" || status === "assigned", base = {};
  if (query.wardId) base.wardId = new Types.ObjectId(requireId(query.wardId));
  if (query.before) base._id = { $lt: new Types.ObjectId(requireId(query.before)) };
  if (status && status !== "assigned") base.status = status;
  else if (!include) base.status = { $ne: "assigned" };
  const doctorLookup = (field, as) => ({ $lookup: { from: users, localField: field, foreignField: "_id", pipeline: [{ $match: { role: "doctor" } }, { $project: { _id: 1 } }], as } });
  const pipeline = [
    { $match: base }, { $sort: { _id: -1 } },
    { $lookup: { from: users, localField: "patientId", foreignField: "_id", pipeline: [{ $match: { role: "user" } }, { $project: { doctorId: 1, fullName: 1, username: 1, email: 1, phone: 1, address: 1 } }, doctorLookup("doctorId", "legacyDoctor")], as: "patient" } },
    { $unwind: "$patient" },
    { $lookup: { from: assignments, localField: "patientId", foreignField: "patientId", pipeline: [{ $match: { status: "active" } }, doctorLookup("doctorId", "doctor"), { $match: { "doctor.0": { $exists: true } } }, { $project: { _id: 1 } }, { $limit: 1 }], as: "active" } },
  ];
  if (query.search) { const regex = clean(query.search, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); pipeline.push({ $match: { $or: ["fullName", "username", "email", "phone", "address"].map(key => ({ [`patient.${key}`]: { $regex: regex, $options: "i" } })) } }); }
  const has = [{ "active.0": { $exists: true } }, { "patient.legacyDoctor.0": { $exists: true } }];
  if (!include) pipeline.push({ $match: { $nor: has } });
  if (status === "assigned") pipeline.push({ $match: { $or: [{ status: "assigned" }, ...has] } });
  pipeline.push({ $limit: limit + 1 }, { $project: { _id: 1 } });
  return { pipeline, limit, queue: status === "assigned" ? "assigned" : include ? "all" : "open" };
}
module.exports = { intakePipeline };
