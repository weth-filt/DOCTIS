const TIME_ZONE = "Asia/Ho_Chi_Minh";
function datePlus(date, days) { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
function clock(at = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map(p => [p.type, p.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, minute: Number(parts.hour) * 60 + Number(parts.minute), weekday: new Date(`${date}T12:00:00Z`).getUTCDay() };
}
const minutes = value => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value || "")) return NaN; const [h, m] = value.split(":").map(Number); return h * 60 + m; };
function currentShift(shifts, at = new Date()) {
  const today = clock(at);
  for (const shift of shifts || []) {
    const start = minutes(shift.start), end = minutes(shift.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    const overnight = end < start;
    const within = end === start || (overnight ? today.minute >= start || today.minute < end : today.minute >= start && today.minute < end);
    if (!within) continue;
    const date = overnight && today.minute < end ? datePlus(today.date, -1) : today.date;
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (shift.weekdays?.includes(weekday)) return { code: shift.code, date, day: today.date };
  }
  return null;
}
module.exports = { TIME_ZONE, clock, currentShift, datePlus, minutes };
