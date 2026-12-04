const test = require("node:test");
const assert = require("node:assert/strict");
const { clock, currentShift } = require("../services/routing/time");
const { distanceKm, rankHospitals } = require("../services/routing/hospitalRankingService");
const { rankDoctors } = require("../services/routing/doctorLoadBalancer");
const now = new Date("2026-12-05T03:00:00Z");
const shifts = [{ code: "day", start: "00:00", end: "00:00", weekdays: [0, 1, 2, 3, 4, 5, 6] }];
const hospital = { _id: "hospital", routingPolicy: { enabled: true, serviceCodes: ["diabetes_t2"], populations: ["adult"], dailyNewLimit: 100, shiftWorkUnits: 100, shifts, allowUnknownDistance: true, maxDistanceKm: 30, weights: { distance: .45, load: .35, wait: .2 } } };
const intake = { serviceCode: "diabetes_t2", workUnits: 1, consent: { allowUnknownDistance: true, population: "adult" } };
function doctor(id, limit) { return { doctor: { _id: id, role: "doctor", hospitalId: "hospital" }, profile: { hospitalId: "hospital", active: true, acceptingPatients: true, credentialVerified: true, credentialReference: "synthetic", verifiedBy: "admin", verifiedAt: now, specialtyCodes: ["endocrinology"], serviceCodes: ["diabetes_t2"], shifts, dailyNewLimit: limit, shiftWorkUnits: limit, maxActivePanel: 100 }, dayCapacity: { assignedToday: 0 }, shiftCapacity: { pendingWorkUnits: 0 }, panel: { active: 0 } }; }
function allocate(candidates, count) { const result = {}; for (let n = 0; n < count; n++) { const chosen = rankDoctors(intake, hospital, candidates, now).eligible[0]; if (!chosen) break; const c = candidates.find(row => row.doctor._id === chosen.entityId); c.dayCapacity.assignedToday++; c.shiftCapacity.pendingWorkUnits++; c.panel.active++; c.profile.lastAssignedAt = new Date(now.getTime() + n + 1); result[c.doctor._id] = (result[c.doctor._id] || 0) + 1; } return result; }
test("100 equal units distribute 10 each and reject 101; unequal capacity 20/10 excludes leave", () => {
  const ten = "ABCDEFGHIJ".split("").map(id => doctor(id, 10));
  assert.deepEqual(Object.values(allocate(ten, 101)), Array(10).fill(10));
  assert.equal(rankDoctors(intake, hospital, ten, now).eligible.length, 0);
  const uneven = [doctor("A", 20), doctor("B", 10), doctor("C", 10)]; uneven[2].profile.leaveDates = [clock(now).date];
  assert.deepEqual(allocate(uneven, 30), { A: 20, B: 10 });
});
test("work weighting, panel, specialty, zero capacity and pending reservations are hard constraints", () => {
  const candidate = doctor("A", 10); candidate.shiftCapacity.reservedWorkUnits = 9;
  assert.equal(rankDoctors({ ...intake, workUnits: 2 }, hospital, [candidate], now).eligible.length, 0);
  candidate.shiftCapacity.reservedWorkUnits = 0; candidate.profile.specialtyCodes = [];
  assert.equal(rankDoctors(intake, hospital, [candidate], now).eligible.length, 0);
  candidate.profile.specialtyCodes = ["endocrinology"]; candidate.panel.active = 100;
  assert.equal(rankDoctors(intake, hospital, [candidate], now).eligible.length, 0);
});
test("distance is a labelled straight-line estimate; missing values never rank as zero", () => {
  assert.equal(distanceKm(null, { type: "Point", coordinates: [0, 0] }), null);
  assert.equal(distanceKm({ type: "Point", coordinates: [0, 0] }, { type: "Point", coordinates: [0, 0] }), 0);
  assert.ok(Math.abs(distanceKm({ type: "Point", coordinates: [0, 0] }, { type: "Point", coordinates: [1, 0] }) - 111.195) < .01);
  const options = { now, pilotIds: ["hospital"], availability: () => ({ coordinationIssues: [] }) };
  const ranked = rankHospitals(intake, [{ hospital }], options);
  assert.equal(ranked.eligible[0].distanceKm, null); assert.equal(ranked.eligible[0].distanceSource, "not_available");
  assert.equal(rankHospitals({ ...intake, consent: {} }, [{ hospital }], options).eligible.length, 0);
  assert.equal(rankHospitals(intake, [{ hospital }], { ...options, availability: () => ({ coordinationIssues: [{ code: "UNVERIFIED" }] }) }).eligible.length, 0);
  assert.equal(rankHospitals({ ...intake, consent: { ...intake.consent, preferredHospitalId: "another" } }, [{ hospital }], options).eligible.length, 0);
});
test("Vietnam dates and overnight shifts preserve shift date without resetting active panel", () => {
  assert.equal(clock(new Date("2026-12-04T18:00:00Z")).date, "2026-12-05");
  const shift = currentShift([{ code: "night", start: "22:00", end: "06:00", weekdays: [5] }], new Date("2026-12-04T18:00:00Z"));
  assert.deepEqual(shift, { code: "night", date: "2026-12-04", day: "2026-12-05" });
  assert.equal(currentShift([{ code: "day", start: "08:00", end: "09:00", weekdays: [6] }], now), null);
});
