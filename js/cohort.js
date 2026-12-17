// Cohort report for retention (UX & retention brief, P0 "Make retention measurable", 17 Dec 2026). Pure; runs on
// aggregate rows (coach dashboard or an offline export), never on free text or health values. tests/cohort.test.mjs.
//
// Definitions (also returned as r.definitions so every report carries them):
//   day 0       the member's first eligible start (sign-up or quick start), as a day key in the community clock.
//   meaningful  a valid completed session, a genuine meal log or a finished calm break (js/usage.js meaningfulDays).
//   Dn          exact: a meaningful action on day n itself. Week two: any on days 7–13. Rolling month: days 28–34.
//   activation  a meaningful action on day 0 or day 1 (within 24 hours of a day-0 start, counted by day).
//   pending     a measure whose window has not finished for every member yet is "pending", never 0 or failed.
//   suppressed  cohorts smaller than minCohort show no rates (small groups could identify people).
// Results only: the pilot ambitions in the brief are hypotheses and are kept out of this report on purpose.
const pad = n => String(n).padStart(2, '0');
export function addDaysKey(key, n) { const [y, m, d] = key.split('-').map(Number); const u = new Date(Date.UTC(y, m - 1, d + n)); return `${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}`; }
const dayNo = (start, key) => Math.round((Date.UTC(...key.split('-').map((v, i) => +v - (i === 1 ? 1 : 0))) - Date.UTC(...start.split('-').map((v, i) => +v - (i === 1 ? 1 : 0)))) / 864e5);
const todayKey = (now, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));

/** members: [{ start: 'YYYY-MM-DD', days: [day keys with a meaningful action], route, onboarded, droppedAt? }] */
export function cohortReport(members = [], { now = Date.now(), tz = 'Asia/Dubai', minCohort = 10 } = {}) {
  const definitions = {
    day0: 'Day 0 is the first eligible start (sign-up or quick start).',
    timezone: `${tz} calendar days`,
    meaningful: 'A valid completed session, a genuine meal log or a finished calm break. Views, notifications and wearable imports do not count.',
    numerator: 'members with a meaningful action in the window', denominator: 'members whose window has finished',
    exclusions: 'demo, preview, aborted, invalid and deleted records; members without a start day',
  };
  const ms = members.filter(m => m && m.start);
  const onboarding = {};
  for (const m of ms) {
    const o = (onboarding[m.route || 'unknown'] ||= { started: 0, completed: 0, dropOff: {} });
    o.started++; if (m.onboarded) o.completed++; else if (m.droppedAt) o.dropOff[m.droppedAt] = (o.dropOff[m.droppedAt] || 0) + 1;
  }
  if (ms.length < minCohort) return { definitions, suppressed: true, members: ms.length, onboarding: null };
  const today = todayKey(now, tz), rel = m => (m.days || []).map(d => dayNo(m.start, d)).filter(n => n >= 0);
  const measure = (lo, hi) => {
    const mature = ms.filter(m => dayNo(m.start, today) > hi);
    if (mature.length < ms.length) return { status: 'pending', num: null, den: null, matured: mature.length, of: ms.length };
    const num = mature.filter(m => rel(m).some(n => n >= lo && n <= hi)).length;
    return { status: 'final', num, den: mature.length, rate: mature.length ? Math.round(num / mature.length * 1000) / 10 : null };
  };
  const firsts = ms.map(m => Math.min(...rel(m))).filter(Number.isFinite).sort((a, b) => a - b);
  const median = !firsts.length ? null : firsts.length % 2 ? firsts[(firsts.length - 1) / 2] : (firsts[firsts.length / 2 - 1] + firsts[firsts.length / 2]) / 2;
  return {
    definitions, suppressed: false, members: ms.length, onboarding,
    activation24h: measure(0, 1), D1: measure(1, 1), D7: measure(7, 7), D30: measure(30, 30), D90: measure(90, 90),
    week2: measure(7, 13), month1: measure(28, 34), medianDaysToFirst: median, neverActed: ms.length - firsts.length,
  };
}
