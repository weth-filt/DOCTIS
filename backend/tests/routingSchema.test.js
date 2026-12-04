const test = require("node:test");
const assert = require("node:assert/strict");
const { URI, assertDevUri } = require("../config/v2Environment");
const Hospital = require("../models/Hospital");
const Intake = require("../models/SupportRequest");
const Assignment = require("../models/DoctorAssignment");
const Reservation = require("../models/RoutingReservation");
const Profile = require("../models/DoctorProfile");
test("v2 dev target rejects production, alternate DB, port and URI parameters", () => {
  assert.equal(assertDevUri(URI), URI);
  for (const uri of ["mongodb://127.0.0.1:27017/health_ai", URI.replace("doctis_v2_dev", "health_ai"), URI.replace("127.0.0.1", "localhost"), URI + "&authSource=admin", "mongodb+srv://example.test/doctis_v2_dev"]) assert.throws(() => assertDevUri(uri));
});
test("routing extensions preserve legacy states, default disabled/manual and active uniqueness", () => {
  assert.deepEqual(Intake.schema.path("status").enumValues, ["waiting_hospital", "hospital_selected", "accepted", "assigned"]);
  const row = new Intake(); assert.equal(row.routingStatus, "disabled"); assert.equal(row.consent.sharing, false);
  const hospital = new Hospital(); assert.equal(hospital.routingPolicy.enabled, false); assert.equal(hospital.routingPolicy.admissionMode, "manual"); assert.equal(hospital.location, undefined);
  assert.ok(Assignment.schema.indexes().some(([keys, options]) => keys.patientId && options.unique && options.partialFilterExpression?.status === "active"));
  assert.ok(Reservation.schema.indexes().some(([, options]) => options.unique && options.partialFilterExpression?.status === "reserved"));
  assert.ok(Reservation.schema.indexes().every(([, options]) => options.expireAfterSeconds === undefined));
});
test("unknown doctor capability cannot receive cases and invalid GeoJSON is rejected", async () => {
  const doctor = new Profile(); assert.equal(doctor.active, false); assert.equal(doctor.credentialVerified, false); assert.equal(doctor.dailyNewLimit, 0);
  const hospital = new Hospital({ name: "Synthetic", address: "Test", sourceUrl: "https://example.test", location: { type: "Point", coordinates: [181, 0] } });
  await assert.rejects(hospital.validate(), /coordinates/);
});
