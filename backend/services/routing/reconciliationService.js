const mongoose = require("mongoose");
const Reservation = require("../../models/RoutingReservation");
const Assignment = require("../../models/DoctorAssignment");
const Health = require("../../models/RoutingHealth");
async function inspect({ limit = 10000 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000) throw new RangeError("Invalid reconciliation limit");
  const session = await mongoose.startSession(); let result;
  try { await session.withTransaction(async () => {
    const expected = await Reservation.aggregate([
      { $match: { status: { $in: ["reserved", "consumed"] } } }, { $unwind: "$capacityRefs" },
      { $project: { ref: "$capacityRefs", reserved: { $eq: ["$status", "reserved"] }, allocated: { $and: [{ $eq: ["$status", "consumed"] }, { $or: [{ $eq: ["$capacityRefs.scope", "new"] }, { $and: [{ $eq: ["$capacityRefs.scope", "work"] }, { $eq: [{ $ifNull: ["$workReleasedAt", null] }, null] }] }, { $and: [{ $eq: ["$capacityRefs.scope", "panel"] }, { $eq: [{ $ifNull: ["$panelReleasedAt", null] }, null] }] }] }] } } },
      { $group: { _id: { model: "$ref.model", id: "$ref.capacityId", scope: "$ref.scope" }, reserved: { $sum: { $cond: ["$reserved", "$ref.units", 0] } }, allocated: { $sum: { $cond: ["$allocated", "$ref.units", 0] } } } },
    ]).session(session);
    const active = await Assignment.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$doctorId", count: { $sum: 1 } } }]).session(session);
    const map = new Map(expected.map(row => [`${row._id.model}:${row._id.id}:${row._id.scope}`, row]));
    const panels = new Map(active.map(row => [String(row._id), row.count]));
    const issues = []; let scanned = 0, truncated = false, issueCount = 0;
    const report = issue => { issueCount++; if (issues.length < 200) issues.push(issue); else truncated = true; };
    for (const name of ["HospitalCapacity", "DoctorCapacity", "DoctorPanel"]) {
      const rows = await require(`../../models/${name}`).find({}).sort({ _id: 1 }).limit(limit + 1).session(session).lean();
      truncated ||= rows.length > limit;
      const seen = new Set();
      for (const row of rows.slice(0, limit)) {
        scanned++;
        seen.add(String(row._id));
        const check = (field, value) => { if (row[field] !== value) report({ model: name, entityId: row._id, field, actual: row[field], expected: value }); };
        if (name === "DoctorPanel") { check("active", panels.get(String(row.doctorId)) || 0); check("reserved", map.get(`${name}:${row._id}:panel`)?.reserved || 0); }
        else for (const scope of ["new", "work"]) { const count = map.get(`${name}:${row._id}:${scope}`); check(scope === "new" ? "reserved" : "reservedWorkUnits", count?.reserved || 0); check(scope === "new" ? "assignedToday" : "pendingWorkUnits", count?.allocated || 0); }
      }
      // An incomplete scan cannot prove that a referenced bucket is missing.
      if (rows.length <= limit) for (const ref of expected.filter(row => row._id.model === name)) {
        if (!seen.has(String(ref._id.id))) report({ model: name, entityId: ref._id.id, field: `missing_bucket:${ref._id.scope}`, actual: 0, expected: 1 });
      }
    }
    result = { checkedAt: new Date(), scanned, truncated, issueCount, issues };
  }, { readConcern: { level: "snapshot" } }); return result; }
  finally { await session.endSession(); }
}
async function monitor() {
  const report = await inspect();
  await Health.updateOne({ _id: "latest" }, { $set: report }, { upsert: true });
  if (report.issues.length || report.truncated) await require("../notificationService").createNotification({ recipientRole: "admin", eventKey: `routing-reconciliation:${new Date().toISOString().slice(0, 10)}`, type: "routing_reconciliation", title: "Cần đối soát công suất điều phối", message: "Có sai lệch hoặc đối soát chưa đầy đủ. Kiểm tra bảng giám sát; hệ thống không tự sửa dữ liệu chưa rõ nguồn." });
  return report;
}
module.exports = { inspect, monitor };
