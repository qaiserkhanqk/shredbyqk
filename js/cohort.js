// Cohort report for retention (UX & retention brief, P0 "Make retention measurable", 17 Dec 2026). Pure; runs on
// aggregate rows (coach dashboard or an offline export), never on free text or health values. tests/cohort.test.mjs.
// Members come from js/usage.js cohortMember (the phone's own records). Formulas, missing-data rules and the
// small-cell rules: docs/launch/analytics-dictionary.md.
//
// Definitions (also returned as r.definitions so every report carries them):
//   day 0        the member's first eligible start (sign-up begun or a quick start), as a day key in the community clock.
//   meaningful   an eligible action (js/firstaction.js eligibleActions, via js/usage.js meaningfulDays).
//   Dn           exact: a meaningful action on day n itself. Week two: any on days 7–13. Rolling month: days 28–34.
//   activation24h  elapsed: the first meaningful action at most 24 h 00 min after the start (exactly 24 h 00 min counts).
//                Needs start and action timestamps for every member; with dates only it is "unavailable" and
//                activationDay01 ("on day 0 or day 1", calendar days) is the measure to read.
//   enrolment cohort  members whose day 0 falls in the same week (Monday to Sunday, community clock) [J].
//   pending      a cohort whose window has not finished for every one of its members. Pooled figures use finished
//                cohorts only, so a newcomer never turns a finished cohort's figures back into "pending".
//   suppressed   any group or cell of 1 to minCell−1 people is not shown, and neither is any other cell that would let it
//                be worked out by subtracting from a total (secondary suppression).
// Results only: the pilot ambitions in the brief are hypotheses and are kept out of this report on purpose.
import { REPORT_STATES, CHURN_STATES } from './usage.js';
const pad = n => String(n).padStart(2, '0');
export function addDaysKey(key, n) { const [y, m, d] = key.split('-').map(Number); const u = new Date(Date.UTC(y, m - 1, d + n)); return `${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}`; }
const utc = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const dayNo = (start, key) => Math.round((utc(key) - utc(start)) / 864e5);
const todayKey = (now, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
const weekOf = k => addDaysKey(k, -((new Date(utc(k)).getUTCDay() + 6) % 7));
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const H24 = 24 * 3600e3;
/** Routes whose very name says something about health (an injury, mental wellbeing, a cycle). Same floor, flagged. */
export const SENSITIVE_ROUTES = Object.freeze(['rehab', 'mental', 'wellbeing', 'cycle']);

/** Elapsed activation for one member: true / false, or null when the timestamps are missing. Inclusive at 24 h 00 min. */
export function activatedWithin24h(m) {
  if (!Number.isFinite(m?.startAt)) return null;
  if (m.firstActionAt == null) return false;
  if (!Number.isFinite(m.firstActionAt)) return null;
  const e = m.firstActionAt - m.startAt; return e >= 0 && e <= H24;
}

/**
 * Small-cell protection for one partition (cells that add up to a published total). Hides every cell of 1 to k−1,
 * then, while the hidden cells add up to less than k (so total minus the rest would give them away), also hides the
 * smallest shown cell. Zero is shown: it names nobody. Returns the set of hidden keys.
 */
export function protectCells(cells, k) {
  const hidden = new Set(cells.filter(c => c.n > 0 && c.n < k).map(c => c.key));
  const sum = () => cells.reduce((a, c) => a + (hidden.has(c.key) ? c.n : 0), 0);
  while (hidden.size && sum() < k) {
    const next = cells.filter(c => !hidden.has(c.key) && c.n > 0).sort((a, b) => a.n - b.n)[0];
    if (!next) break; hidden.add(next.key);
  }
  return hidden;
}

/**
 * members: [{ start: 'YYYY-MM-DD', startAt?: ms, firstActionAt?: ms|null, days: [day keys with a meaningful action],
 *             route, onboarded, droppedAt? }]
 * opts: { now, tz, minCohort (whole report), minCell (every group and cell; defaults to minCohort),
 *         filter: { route?, onboarded?, week? } (a subgroup; refused when it or what is left out is a small cell) }
 */
export function cohortReport(members = [], { now = Date.now(), tz = 'Asia/Dubai', minCohort = 10, minCell = minCohort, filter = null } = {}) {
  const k = Math.max(minCell, 1);
  const definitions = {
    day0: 'Day 0 is the first eligible start (sign-up begun or a quick start).',
    timezone: `${tz} calendar days`,
    meaningful: 'An eligible action (js/firstaction.js): a valid completed session, a finished class or easy-movement timer, a genuine meal log, a finished calm break or a completed rehab session. Views, route choices, notifications and wearable imports do not count.',
    numerator: 'members with a meaningful action in the window', denominator: 'members of finished enrolment cohorts',
    activation24h: 'First meaningful action at most 24 h 00 min after the start (inclusive), from timestamps; unavailable when any member has dates only.',
    activationDay01: 'A meaningful action on day 0 or day 1 (calendar days in the community clock).',
    cohorts: 'Enrolment cohorts are start weeks (Monday to Sunday). Figures pool finished cohorts only.',
    cells: `Groups and cells of 1 to ${k - 1} people are suppressed, with secondary suppression so no total gives one away.`,
    exclusions: 'demo, preview, aborted, invalid and deleted records; members without a valid start day',
    states: 'Where each member is now (js/usage.js reportState). Cancelled comes only from a billing record and left only from the member\'s own action; nothing recorded is "inactive, reason unknown" and data not arriving is "sync missing or late", never a cancellation.',
    churn: 'Churn = membership cancelled + left the service. Graduated (goal reached, finished by choice) is reported separately and is not churn.',
  };
  const all = members.filter(m => m && DAY_RE.test(m.start || ''));
  let ms = all;
  if (filter && Object.keys(filter).length) {
    const keys = ['route', 'onboarded', 'week'].filter(x => filter[x] != null);
    const matchOn = ks => m => ks.every(x => (x === 'route' ? (m.route || 'unknown') === filter.route : x === 'onboarded' ? !!m.onboarded === !!filter.onboarded : weekOf(m.start) === filter.week));
    ms = all.filter(matchOn(keys));
    const rest = all.length - ms.length;
    // 18 Dec 2026 (brief §5, complementary disclosure): a combination is also compared with each coarser group that
    // could be published on its own (the same filter with one condition dropped, e.g. the route's total). If the two
    // differ by 1 to k−1 people, subtracting one report from the other would give that small group away.
    const parentGap = keys.length > 1 && keys.some(drop => { const d = all.filter(matchOn(keys.filter(x => x !== drop))).length - ms.length; return d > 0 && d < k; });
    if (ms.length < Math.max(k, minCohort) || (rest > 0 && rest < k) || parentGap) return { definitions, suppressed: true, reason: ms.length < Math.max(k, minCohort) ? 'small group' : parentGap ? 'a coarser published total would give a small group away' : 'what is left out would be a small group', members: null, onboarding: null };
  }
  if (ms.length < minCohort) return { definitions, suppressed: true, reason: 'small cohort', members: null, onboarding: null };
  const today = todayKey(now, tz), rel = m => (m.days || []).filter(d => DAY_RE.test(d)).map(d => dayNo(m.start, d)).filter(n => n >= 0);

  // Enrolment cohorts (start weeks).
  const byWeek = new Map(); for (const m of ms) { const w = weekOf(m.start); if (!byWeek.has(w)) byWeek.set(w, []); byWeek.get(w).push(m); }
  const weeks = [...byWeek.keys()].sort();
  const sizeHidden = protectCells(weeks.map(w => ({ key: w, n: byWeek.get(w).length })), k);

  // One measure, pooled over the cohorts that have finished it; cohort rows only where no cell gives another away.
  const pooled = (matured, hit) => {
    const final = weeks.filter(w => byWeek.get(w).every(matured)), pend = weeks.filter(w => !final.includes(w));
    if (!final.length) return { status: 'pending', num: null, den: null, cohorts: [], pendingCohorts: pend.length };
    const pool = final.flatMap(w => byWeek.get(w));
    if (pool.length < k) return { status: 'suppressed', num: null, den: null, cohorts: [], pendingCohorts: pend.length };
    const num = pool.filter(hit).length;
    return { status: 'final', num, den: pool.length, rate: Math.round(num / pool.length * 1000) / 10, cohorts: final, pendingCohorts: pend.length };
  };
  const measure = (lo, hi) => pooled(m => dayNo(m.start, today) > hi, m => rel(m).some(n => n >= lo && n <= hi));
  const elapsedOk = ms.every(m => Number.isFinite(m.startAt) && (m.firstActionAt == null || Number.isFinite(m.firstActionAt)));
  const activation24h = elapsedOk
    ? pooled(m => now > m.startAt + H24, m => activatedWithin24h(m) === true)
    : { status: 'unavailable', num: null, den: null, why: 'Only dates are available for some members, so an elapsed 24-hour window cannot be measured. Read activationDay01 ("on day 0 or day 1") instead.' };

  // Cohort rows: size, and each measure's status for that cohort (rates only where the cohort itself is shown).
  const cohorts = weeks.map(w => {
    const g = byWeek.get(w), shown = !sizeHidden.has(w);
    const st = hi => (g.every(m => dayNo(m.start, today) > hi) ? 'final' : 'pending');
    // A shown cohort's rate is withheld when the hidden cohorts that are also finished add up to 1 to k−1 people,
    // because the pooled figure minus the shown rows would give theirs away.
    const leak = hi => { const n = weeks.filter(x => sizeHidden.has(x) && byWeek.get(x).every(m => dayNo(m.start, today) > hi)).reduce((a, x) => a + byWeek.get(x).length, 0); return n > 0 && n < k; };
    const rate = (lo, hi) => (shown && st(hi) === 'final' && !leak(hi) ? Math.round(g.filter(m => rel(m).some(n => n >= lo && n <= hi)).length / g.length * 1000) / 10 : null);
    return { week: w, members: shown ? g.length : null, suppressed: !shown, activationDay01: { status: st(1), rate: rate(0, 1) }, D7: { status: st(7), rate: rate(7, 7) }, week2: { status: st(13), rate: rate(7, 13) }, D30: { status: st(30), rate: rate(30, 30) }, month1: { status: st(34), rate: rate(28, 34) } };
  });

  // Onboarding: routes (small routes merged into "other routes"), completion and drop-off with small-cell protection.
  const routes = {};
  for (const m of ms) { const r = (routes[m.route || 'unknown'] ||= { started: 0, completed: 0 }); r.started++; if (m.onboarded) r.completed++; }
  const routeHidden = protectCells(Object.entries(routes).map(([key, r]) => ({ key, n: r.started })), k);
  const onboarding = { byRoute: {}, otherRoutes: null };
  for (const [key, r] of Object.entries(routes)) {
    if (routeHidden.has(key)) { onboarding.otherRoutes = (onboarding.otherRoutes || 0) + r.started; continue; }
    const comp = protectCells([{ key: 'c', n: r.completed }, { key: 'n', n: r.started - r.completed }], k);
    onboarding.byRoute[key] = { started: r.started, completed: comp.size ? null : r.completed, sensitive: SENSITIVE_ROUTES.includes(key) };
  }
  const done = ms.filter(m => m.onboarded).length, drop = {};
  for (const m of ms) if (!m.onboarded) { const s = m.droppedAt || 'no step recorded'; drop[s] = (drop[s] || 0) + 1; }
  const dropCells = [{ key: '__completed', n: done }, ...Object.entries(drop).map(([key, n]) => ({ key, n }))], dropHidden = protectCells(dropCells, k);
  onboarding.started = ms.length;
  onboarding.completed = dropHidden.has('__completed') ? null : done;
  onboarding.dropOff = Object.fromEntries(Object.entries(drop).filter(([s]) => !dropHidden.has(s)));
  const merged = dropCells.filter(c => dropHidden.has(c.key)).reduce((a, c) => a + c.n, 0);
  onboarding.dropOffOther = merged ? merged : null; // the hidden cells together (never fewer than minCell, or all of them)

  // Reporting states (18 Dec 2026, audit brief Phase 4): one partition, small cells protected like the rest.
  const stateN = {}; for (const m of ms) { const st = REPORT_STATES.includes(m.state) ? m.state : 'not recorded'; stateN[st] = (stateN[st] || 0) + 1; }
  const stateCells = [...REPORT_STATES, 'not recorded'].map(key => ({ key, n: stateN[key] || 0 })), stateHidden = protectCells(stateCells, k);
  const stateOf = key => (stateHidden.has(key) ? null : stateN[key] || 0);
  const states = {
    byState: Object.fromEntries(stateCells.map(c => [c.key, stateOf(c.key)])),
    otherStates: stateHidden.size ? stateCells.filter(c => stateHidden.has(c.key)).reduce((a, c) => a + c.n, 0) : null,
    churn: CHURN_STATES.some(x => stateHidden.has(x)) ? null : CHURN_STATES.reduce((a, x) => a + (stateN[x] || 0), 0),
    graduated: stateOf('graduated'),
    // 20 Dec 2026 (QK decision A): reported apart from graduation, never as churn or failure.
    reactivated: stateOf('reactivated'), newGoal: stateOf('new-goal'),
  };
  const firsts = ms.map(m => Math.min(...rel(m))).filter(Number.isFinite).sort((a, b) => a - b);
  const median = !firsts.length ? null : firsts.length % 2 ? firsts[(firsts.length - 1) / 2] : (firsts[firsts.length / 2 - 1] + firsts[firsts.length / 2]) / 2;
  const never = ms.length - firsts.length;
  return {
    definitions, suppressed: false, members: ms.length, onboarding, cohorts,
    activation24h, activationDay01: measure(0, 1), D1: measure(1, 1), D7: measure(7, 7), D30: measure(30, 30), D90: measure(90, 90),
    week2: measure(7, 13), month1: measure(28, 34), medianDaysToFirst: median,
    states,
    neverActed: protectCells([{ key: 'a', n: firsts.length }, { key: 'n', n: never }], k).size ? null : never,
  };
}
