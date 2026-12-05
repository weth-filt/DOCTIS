const { requireId, problem } = require("../coordinationUtils");
const { validPoint } = require("./hospitalRankingService");
function routingInput(body = {}, now = new Date()) {
  const consent = body.consent || {};
  const value = {};
  for (const key of ["sharing", "careNeedConfirmed", "geocoding", "allowAlternate", "allowUnknownDistance"]) {
    if (consent[key] !== undefined && typeof consent[key] !== "boolean") throw problem("INVALID_CONSENT", "Đồng ý chia sẻ phải là lựa chọn rõ ràng.");
    value[key] = consent[key] === true;
  }
  const distance = consent.maxDistanceKm ?? 30;
  if (!Number.isFinite(distance) || distance < 1 || distance > 500) throw problem("INVALID_DISTANCE", "Khoảng cách cần từ 1 đến 500 km.");
  const population = consent.population || "adult";
  if (!["adult", "child"].includes(population)) throw problem("INVALID_POPULATION", "Nhóm chăm sóc không hợp lệ.");
  Object.assign(value, { maxDistanceKm: distance, population, preferredHospitalId: consent.preferredHospitalId ? requireId(consent.preferredHospitalId) : null, at: now, version: "routing-consent-v1" });
  const patch = { consent: value, serviceCode: "diabetes_t2", workUnits: 1, routingStatus: value.sharing && value.careNeedConfirmed ? "queued" : "needs_information", routingReason: value.sharing && value.careNeedConfirmed ? "PATIENT_REQUESTED" : "CONSENT_AND_CARE_NEED_REQUIRED" };
  if (body.location !== undefined && body.location !== null) {
    if (!value.sharing || !validPoint(body.location) || body.locationConfirmed !== true) throw problem("LOCATION_CONFIRMATION_REQUIRED", "Tọa độ cần hợp lệ và được bạn xác nhận.");
    Object.assign(patch, { patientLocation: body.location, locationSource: "patient_confirmed", locationVerifiedAt: now });
  }
  return patch;
}
module.exports = { routingInput };
