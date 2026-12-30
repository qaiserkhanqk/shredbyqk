// Logging a workout on an earlier day (QK, 2026-12-05): from the training calendar's day panel, "Log a workout for
// this day" or "Add a set". Pure; tested by tests/pastlog.test.mjs. The sheet itself is in js/app.js.
//
// Rules:
//  • Only days before today. Today uses the normal work log; a future day can never be logged.
//  • Sets are saved in the same shape as any other set ({ at, ex, name, kg, reps, manual }) plus past: true, with that
//    day's date, and are put into the set list in time order. Progression reads days in list order
//    (progression.js sessionsOf), so appending an old day at the end would make it look like the newest.
//  • A weight set by hand or by the app (S.prog.override) only gives way to working sets dated after it
//    (worklog.js overrideHolds), so a back-dated set older than the override changes nothing about today.
//  • Nothing that plans a weight from earlier days counts a set logged late, after a newer day of the same lift (late, below).
//  • The programme rotation (S.program.log) is not touched: logging last Friday does not move today's session.
const pad = n => String(n).padStart(2, '0');
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const startOf = key => new Date(key + 'T00:00:00').getTime();

/** True only for a valid yyyy-mm-dd before today. */
export function canLog(key, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key || '') || !Number.isFinite(startOf(key))) return false;
  return key < dayKey(now);
}

/**
 * Times for n new sets on `key`: one minute apart from 18:00, or from a minute after that day's last set when it
 * already has some. Always inside that day and before now; null if the day can't be logged.
 */
export function setTimes(sessions, key, n, now = Date.now()) {
  if (!canLog(key, now) || !(n > 0)) return null;
  const t0 = startOf(key), end = new Date(t0); end.setDate(end.getDate() + 1);
  const last = Math.max(-Infinity, ...(sessions || []).filter(s => s.at >= t0 && s.at < end.getTime()).map(s => s.at));
  let start = Number.isFinite(last) ? last + 60e3 : new Date(key + 'T18:00:00').getTime();
  start = Math.min(start, end.getTime() - 1 - (n - 1) * 1e3); // never spill into the next day
  const step = Math.min(60e3, Math.max(1e3, Math.floor((end.getTime() - 1 - start) / Math.max(1, n))));
  return Array.from({ length: n }, (_, i) => Math.min(start + i * step, now - 1));
}

// 29 Dec 2026: late = a later day of this lift was already logged. The weekly build-up (js/loadplan.js) reads every day in
// order, and the planned % weeks read earlier days too, so without this an old day moved today's weight (85 to 110 kg, or 100 to
// 32.5 kg). History and graphs still count it.
// Someone who trains without the phone and enters Monday and Wednesday on Thursday: neither is late, whichever goes in first. Only for
// the last 7 days [J], so an older heavy day added in the same sitting still never raises today's weight.
const later = (sessions, set, key, now) => { const catchUp = now - startOf(key) < 8 * 864e5;
  return (sessions || []).some(x => x && x.ex === set.ex && x.kg > 0 && x.reps && !x.demo && !x.guided && x.type !== 'W' && dayKey(x.at) > key && !(catchUp && x.past && x.loggedAt && dayKey(x.loggedAt) === dayKey(now))); };

/**
 * Sets to save from the sheet's rows: [{ ex, kg, reps }] → [{ at, ex, name, kg?, reps, manual, past, planDay? }].
 * Rows without reps are skipped; a weight of 0 or blank is saved without kg (bodyweight).
 */
export function buildSets(rows, key, lib, { sessions = [], now = Date.now(), planDay = null } = {}) {
  const ok = (rows || []).filter(r => r && lib[r.ex] && Math.round(+r.reps) > 0 && Math.round(+r.reps) <= 200 && !(+r.kg < 0) && !(+r.kg > 1000));
  const times = setTimes(sessions, key, ok.length, now); if (!times) return [];
  return ok.map((r, i) => {
    const s = { at: times[i], ex: r.ex, name: lib[r.ex].name, reps: Math.round(+r.reps), manual: true, past: true };
    if (+r.kg > 0) s.kg = Math.round(+r.kg * 100) / 100;
    if (planDay != null) s.planDay = planDay;
    s.late = later(sessions, s, key, now); s.loggedAt = now; // false is saved too: without it nobody can tell (progression.js onTime)
    return s;
  });
}

/** Put new sets into the list in time order (in place) and return it. */
export function insertSorted(sessions, sets) {
  for (const s of sets || []) {
    let i = sessions.length; while (i > 0 && sessions[i - 1].at > s.at) i--;
    sessions.splice(i, 0, s);
  }
  return sessions;
}

/** Last working weight × reps for an exercise before a day (to fill the rows in), or null. */
export function lastBefore(sessions, ex, key) {
  const t0 = startOf(key);
  for (let i = (sessions || []).length - 1; i >= 0; i--) { const s = sessions[i]; if (s.ex === ex && !s.demo && s.type !== 'W' && s.reps && s.at < t0) return { kg: s.kg || null, reps: s.reps }; }
  return null;
}
