const { clock, currentShift } = require("./time");
const { same } = require("./hospitalRankingService");
function rankDoctors(intake, hospital, candidates, now = new Date()) {
  const all = candidates.map(({ doctor, profile, dayCapacity, shiftCapacity, panel }) => {
    const reasons = [], shift = currentShift(profile?.shifts, now), units = intake.workUnits || 1;
    if (intake.excludedDoctorIds?.some(id => same(id, doctor?._id))) reasons.push("DOCTOR_DECLINED");
    if (intake.changeRequest?.reviewedAt && intake.changeRequest?.preferredDoctorId && !same(intake.changeRequest.preferredDoctorId, doctor?._id)) reasons.push("APPROVED_DOCTOR_CHOICE");
    if (doctor?.role !== "doctor" || !same(doctor.hospitalId, hospital._id) || !same(profile?.hospitalId, hospital._id)) reasons.push("DOCTOR_HOSPITAL_MISMATCH");
    if (!profile?.active || !profile.acceptingPatients) reasons.push("DOCTOR_UNAVAILABLE");
    if (!profile?.credentialVerified || !profile.verifiedBy || !profile.verifiedAt || !profile.credentialReference || !profile.specialtyCodes?.length || !profile.serviceCodes?.includes(intake.serviceCode)) reasons.push("DOCTOR_CAPABILITY_UNVERIFIED");
    if (!shift || profile?.leaveDates?.includes(clock(now).date)) reasons.push("DOCTOR_OFF_SHIFT");
    const work = (shiftCapacity?.pendingWorkUnits || 0) + (shiftCapacity?.reservedWorkUnits || 0);
    if (!(profile?.shiftWorkUnits > 0) || work + units > profile.shiftWorkUnits) reasons.push("DOCTOR_WORK_FULL");
    if (!(profile?.dailyNewLimit > 0) || (dayCapacity?.assignedToday || 0) + (dayCapacity?.reserved || 0) >= profile.dailyNewLimit) reasons.push("DOCTOR_DAILY_FULL");
    if (!(profile?.maxActivePanel > 0) || (panel?.active || 0) + (panel?.reserved || 0) >= profile.maxActivePanel) reasons.push("DOCTOR_PANEL_FULL");
    return { doctor, profile, shift, entityId: doctor?._id, eligible: !reasons.length, reasons, loadRatio: profile?.shiftWorkUnits > 0 ? work / profile.shiftWorkUnits : null, lastAssignedAt: profile?.lastAssignedAt ? new Date(profile.lastAssignedAt).getTime() : 0 };
  });
  const eligible = all.filter(row => row.eligible).sort((a, b) => a.loadRatio - b.loadRatio || a.lastAssignedAt - b.lastAssignedAt || String(a.entityId).localeCompare(String(b.entityId)));
  return { all, eligible };
}
module.exports = { rankDoctors };
