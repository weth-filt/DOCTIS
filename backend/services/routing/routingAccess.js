const { routingError } = require("./transaction");
const { same } = require("./hospitalRankingService");
function managedHospitals(actor) { return (actor?.hospitalMemberships || []).filter(m => m.active && m.role === "hospital_admin").map(m => String(m.hospitalId)); }
function manages(actor, hospitalId) { return actor?.role === "admin" || managedHospitals(actor).some(id => same(id, hospitalId)); }
function staff(actor, hospitalId) { if (!manages(actor, hospitalId)) throw routingError("HOSPITAL_SCOPE_REQUIRED", 403); }
function admin(actor) { if (actor?.role !== "admin") throw routingError("ADMIN_REQUIRED", 403); }
function owner(actor, intake) { if (actor?.role !== "user" || !same(actor.id, intake.patientId)) throw routingError("PATIENT_SCOPE_REQUIRED", 403); }
module.exports = { managedHospitals, manages, staff, admin, owner };
