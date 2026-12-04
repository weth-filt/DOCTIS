const { hospitalAvailability } = require("../hospitalAvailability");
const { currentShift } = require("./time");
const same = (a, b) => Boolean(a && b) && String(a?._id || a) === String(b?._id || b);
function validPoint(point) { return point?.type === "Point" && Array.isArray(point.coordinates) && point.coordinates.length === 2 && point.coordinates.every(Number.isFinite) && Math.abs(point.coordinates[0]) <= 180 && Math.abs(point.coordinates[1]) <= 90; }
function distanceKm(first, second) {
  if (!validPoint(first) || !validPoint(second)) return null;
  const rad = value => value * Math.PI / 180;
  const [lon1, lat1] = first.coordinates.map(rad), [lon2, lat2] = second.coordinates.map(rad);
  const a = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}
function rankHospitals(intake, candidates, { now = new Date(), pilotIds = [], availability = hospitalAvailability } = {}) {
  const all = candidates.map(({ hospital, ward, dayCapacity, shiftCapacity }) => {
    const p = hospital.routingPolicy || {}, reasons = availability(hospital, ward).coordinationIssues.map(i => i.code);
    const shift = currentShift(p.shifts, now);
    if (!p.enabled || !pilotIds.some(id => same(id, hospital._id))) reasons.push("HOSPITAL_NOT_IN_PILOT");
    if (!p.serviceCodes?.includes(intake.serviceCode)) reasons.push("SERVICE_UNSUPPORTED");
    if (!p.populations?.includes(intake.consent?.population || "adult")) reasons.push("POPULATION_UNSUPPORTED");
    if (!shift) reasons.push("HOSPITAL_OFF_SHIFT");
    if (!(p.dailyNewLimit > 0) || !(p.shiftWorkUnits > 0)) reasons.push("CAPACITY_NOT_CONFIGURED");
    if (intake.excludedHospitalIds?.some(id => same(id, hospital._id))) reasons.push("HOSPITAL_DECLINED");
    const preferred = same(intake.consent?.preferredHospitalId, hospital._id);
    if (intake.consent?.preferredHospitalId && !preferred && !intake.consent.allowAlternate) reasons.push("PATIENT_CHOICE_REQUIRED");
    const patientPoint = intake.locationVerifiedAt && intake.locationSource ? intake.patientLocation : null;
    const hospitalPoint = hospital.locationVerifiedAt && hospital.locationSource ? hospital.location : null;
    const distance = distanceKm(patientPoint, hospitalPoint);
    const maximum = Math.min(p.maxDistanceKm || 30, intake.consent?.maxDistanceKm || 30);
    if (distance === null && !(p.allowUnknownDistance && intake.consent?.allowUnknownDistance)) reasons.push("DISTANCE_CONFIRMATION_REQUIRED");
    if (distance !== null && distance > maximum) reasons.push("DISTANCE_EXCEEDS_CONSENT");
    const used = (shiftCapacity?.pendingWorkUnits || 0) + (shiftCapacity?.reservedWorkUnits || 0);
    const load = p.shiftWorkUnits > 0 ? used / p.shiftWorkUnits : null;
    if ((dayCapacity?.assignedToday || 0) + (dayCapacity?.reserved || 0) >= p.dailyNewLimit || used + (intake.workUnits || 1) > p.shiftWorkUnits) reasons.push("HOSPITAL_FULL");
    const weights = p.weights || { distance: .45, load: .35, wait: .20 };
    const terms = [[distance === null ? null : distance / maximum, weights.distance], [load, weights.load], [Number.isFinite(p.estimatedWaitMinutes) ? Math.min(p.estimatedWaitMinutes / 120, 1) : null, weights.wait]].filter(([value, weight]) => Number.isFinite(value) && Number.isFinite(weight) && weight > 0);
    const weightSum = terms.reduce((sum, [, weight]) => sum + weight, 0);
    const score = weightSum ? terms.reduce((sum, [value, weight]) => sum + value * weight, 0) / weightSum : null;
    if (score === null) reasons.push("RANKING_INPUTS_MISSING");
    return { hospital, shift, entityId: hospital._id, eligible: !reasons.length, reasons, preferred, score, loadRatio: load, distanceKm: distance === null ? null : Math.round(distance * 10) / 10, distanceSource: distance === null ? "not_available" : intake.locationSource === "ward_centroid" ? "ward_centroid_estimate" : "straight_line_estimate" };
  });
  const eligible = all.filter(row => row.eligible).sort((a, b) => Number(b.preferred) - Number(a.preferred) || a.score - b.score || String(a.entityId).localeCompare(String(b.entityId)));
  return { all, eligible };
}
module.exports = { validPoint, distanceKm, rankHospitals, same };
