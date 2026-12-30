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
//                be worked out by subtracting from a total (secondary suppression). Since 23 Dec 2026 that covers every
//                measure's numerator, its remainder and its rate, the weekly rates, the median and a filtered report.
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

/** 28 Dec 2026 (audit, part 1). [J] judgement, no study: a sign-up with no new step for 7 days is reported as unfinished.
 *  Until then it is pending: the draft has no end date (js/signup-draft.js) and opens where it was left. */
export const SIGNUP_WINDOW_DAYS = 7;
/** Rows from before that date carry no sign-up time: a finish or a sign-up step means they began one. */
const began = m => (m.signUpAt !== undefined ? m.signUpAt != null : !!m.onboarded || m.droppedAt != null);
const quickFirst = m => (m.quickStartAt !== undefined ? m.quickStartAt != null && !(m.signUpAt < m.quickStartAt && m.signUpAt != null) : m.signUpAt === undefined && m.route === 'quick');
/** Where one member's sign-up stands: 'none' | 'completed' | 'deferred' | 'pending' | 'syncMissing' | 'step:<last step>'. */
export function signUpState(m, { now, today }) {
  if (!began(m)) return 'none';
  if (m.onboarded) return 'completed';
  if (m.droppedAt === 'deferred') return 'deferred'; // "Decide later": a choice, not a drop-off
  const last = Number.isFinite(m.lastStepAt) ? m.lastStepAt : m.startAt;
  if (Number.isFinite(last) ? now - last <= SIGNUP_WINDOW_DAYS * 864e5 : dayNo(m.start, today) <= SIGNUP_WINDOW_DAYS) return 'pending';
  return m.state === 'sync-missing' ? 'syncMissing' : `step:${m.droppedAt || 'no step recorded'}`;
}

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
 * 23 Dec 2026 (Codex regression follow-up): one measure of the report as words, for any screen, export or tool that
 * prints it. A withheld, unfinished or unavailable figure has num and rate null, so a reader that prints the fields
 * itself would show "null" or "NaN". Readers print this instead.
 */
export function measureText(m) {
  if (!m || typeof m !== 'object') return 'not available';
  const n = v => Number.isFinite(v);
  if (m.status === 'final' && n(m.num) && n(m.den) && m.den > 0) return `${m.num} of ${m.den} (${n(m.rate) ? m.rate : Math.round(m.num / m.den * 1000) / 10}%)`;
  if (m.status === 'suppressed') return n(m.den) ? `withheld to protect a small group (of ${m.den})` : 'withheld to protect a small group';
  if (m.status === 'pending') return 'not finished yet';
  return 'not available';
}

/**
 * members: [{ start: 'YYYY-MM-DD', startAt?: ms, firstActionAt?: ms|null, days: [day keys with a meaningful action],
 *             route, onboarded, droppedAt?, quickStartAt?, signUpAt?, lastStepAt?, state? }]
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
    signUp: `People who began sign-up, guests who later did included. A quick start on its own is not a sign-up. Unfinished sign-ups are pending for ${SIGNUP_WINDOW_DAYS} days after their last step (our judgement, not a studied figure), then reported by that step. "Decide later" and data not arriving are shown as themselves.`,
    quickStart: 'People whose first start was a quick start, with their own 24-hour activation. Some of them sign up later and are in both groups.',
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
  const small = n => n > 0 && n < k, unsafe = (num, den) => small(num) || small(den - num);
  const rest = ms === all ? [] : all.filter(m => !ms.includes(m)); // a filtered report: everyone it leaves out
  const today = todayKey(now, tz), rel = m => (m.days || []).filter(d => DAY_RE.test(d)).map(d => dayNo(m.start, d)).filter(n => n >= 0);

  // Enrolment cohorts (start weeks).
  const byWeek = new Map(); for (const m of ms) { const w = weekOf(m.start); if (!byWeek.has(w)) byWeek.set(w, []); byWeek.get(w).push(m); }
  const weeks = [...byWeek.keys()].sort();
  const sizeHidden = protectCells(weeks.map(w => ({ key: w, n: byWeek.get(w).length })), k);

  // One measure, pooled over the cohorts that have finished it; cohort rows only where no cell gives another away.
  const pooled = (matured, hit, who = null) => {
    const final = weeks.filter(w => byWeek.get(w).every(matured)), pend = weeks.filter(w => !final.includes(w));
    if (!final.length) return { status: 'pending', num: null, den: null, cohorts: [], pendingCohorts: pend.length };
    const everyone = final.flatMap(w => byWeek.get(w)), pool = who ? everyone.filter(who) : everyone;
    if (pool.length < k) return { status: 'suppressed', num: null, den: null, cohorts: [], pendingCohorts: pend.length };
    const num = pool.filter(hit).length;
    // 23 Dec 2026 (Codex regression brief, Phase 6): the numerator is a cell like any other. With the group size
    // shown, "1 of 20", "5%" and "19 of 20" all point at one person, so a numerator or a remainder of 1 to k−1 is
    // withheld together with its rate. In a filtered report the people left out are checked the same way, because
    // the whole report minus this one would give their figure away. Zero and "everyone" name nobody and are shown.
    const out = rest.filter(m => matured(m) && (!who || who(m))), outNum = out.filter(hit).length;
    const other = who ? everyone.filter(m => !who(m)) : [], otherNum = other.filter(hit).length; // a part of the cohort: the rest of it must not be derivable either
    if (unsafe(num, pool.length) || unsafe(outNum, out.length) || small(other.length) || unsafe(otherNum, other.length)) return { status: 'suppressed', num: null, den: pool.length, rate: null, cohorts: final, pendingCohorts: pend.length, why: 'a group of fewer than ' + k + ' people could be worked out' };
    return { status: 'final', num, den: pool.length, rate: Math.round(num / pool.length * 1000) / 10, cohorts: final, pendingCohorts: pend.length };
  };
  const measure = (lo, hi) => pooled(m => dayNo(m.start, today) > hi, m => rel(m).some(n => n >= lo && n <= hi));
  const elapsedOk = ms.every(m => Number.isFinite(m.startAt) && (m.firstActionAt == null || Number.isFinite(m.firstActionAt)));
  const activation24h = elapsedOk
    ? pooled(m => now > m.startAt + H24, m => activatedWithin24h(m) === true)
    : { status: 'unavailable', num: null, den: null, why: 'Only dates are available for some members, so an elapsed 24-hour window cannot be measured. Read activationDay01 ("on day 0 or day 1") instead.' };

  // 23 Dec 2026 (Codex regression brief, Phase 6): the pooled measures are worked out first, so the weekly rows can
  // follow them. One window inside another (day 7 inside week two, day 30 inside the rolling month, day 1 and the
  // elapsed 24 hours inside "day 0 or 1"): when the two differ by 1 to k−1 people, publishing both would give that
  // small group away, so the narrower one is withheld and the wider one stays.
  const P = { activation24h, activationDay01: measure(0, 1), D1: measure(1, 1), D7: measure(7, 7), D30: measure(30, 30), D90: measure(90, 90), week2: measure(7, 13), month1: measure(28, 34) };
  const NESTED = [['D7', 'week2'], ['D30', 'month1'], ['D1', 'activationDay01'], ['activation24h', 'activationDay01']];
  for (const [narrow, wide] of NESTED) {
    const a = P[narrow], b = P[wide];
    if (a.status === 'final' && b.status === 'final' && a.den === b.den && small(b.num - a.num)) P[narrow] = { status: 'suppressed', num: null, den: a.den, rate: null, cohorts: a.cohorts, pendingCohorts: a.pendingCohorts, why: 'it could be subtracted from a wider published figure' };
  }
  const WIN = { activationDay01: [0, 1], D7: [7, 7], week2: [7, 13], D30: [30, 30], month1: [28, 34] }, WIDER = { D7: 'week2', D30: 'month1' };
  const hits = (g, key) => g.filter(m => rel(m).some(n => n >= WIN[key][0] && n <= WIN[key][1])).length;
  const finished = (g, key) => g.every(m => dayNo(m.start, today) > WIN[key][1]);
  // A measure's weekly rates are shown only when its pooled figure is, and when no finished cohort has a small cell
  // in it (its own count, its remainder, or its gap to the wider window): one withheld row could otherwise be had by
  // taking the shown rows away from the pooled figure.
  const rowsOk = Object.fromEntries(Object.keys(WIN).map(key => [key, P[key].status === 'final' && weeks.every(w => { const g = byWeek.get(w); if (!finished(g, key)) return true; const h = hits(g, key); return !unsafe(h, g.length) && !(WIDER[key] && finished(g, WIDER[key]) && small(hits(g, WIDER[key]) - h)); })]));

  // Cohort rows: size, and each measure's status for that cohort (rates only where the cohort itself is shown).
  const cohorts = weeks.map(w => {
    const g = byWeek.get(w), shown = !sizeHidden.has(w);
    const st = hi => (g.every(m => dayNo(m.start, today) > hi) ? 'final' : 'pending');
    // A shown cohort's rate is withheld when the hidden cohorts that are also finished add up to 1 to k−1 people,
    // because the pooled figure minus the shown rows would give theirs away.
    const leak = hi => { const n = weeks.filter(x => sizeHidden.has(x) && byWeek.get(x).every(m => dayNo(m.start, today) > hi)).reduce((a, x) => a + byWeek.get(x).length, 0); return n > 0 && n < k; };
    const rate = key => { const hi = WIN[key][1]; return shown && st(hi) === 'final' && !leak(hi) && rowsOk[key] ? Math.round(hits(g, key) / g.length * 1000) / 10 : null; };
    return { week: w, members: shown ? g.length : null, suppressed: !shown, activationDay01: { status: st(1), rate: rate('activationDay01') }, D7: { status: st(7), rate: rate('D7') }, week2: { status: st(13), rate: rate('week2') }, D30: { status: st(30), rate: rate('D30') }, month1: { status: st(34), rate: rate('month1') } };
  });

  // Sign-up (28 Dec 2026, audit part 1): one partition of everyone who started, each cell protected. started: every
  // eligible start, the activation cohort. signUp: only those who began sign-up. dropOff: unfinished past the window.
  const stand = m => signUpState(m, { now, today }), count = list => { const c = { none: 0, completed: 0, deferred: 0, pending: 0, syncMissing: 0 }; for (const m of list) { const x = stand(m); c[x] = (c[x] || 0) + 1; } return c; };
  const cells = c => Object.entries(c).map(([key, n]) => ({ key, n })), at = count(ms), hidden = protectCells(cells(at), k);
  if (rest.length) for (const x of protectCells(cells(count(rest)), k)) if (at[x]) hidden.add(x); // the whole report minus this one
  while (hidden.size && small([...hidden].reduce((a, x) => a + at[x], 0))) { const next = cells(at).filter(c => c.n && !hidden.has(c.key)).sort((x, y) => x.n - y.n)[0]; if (!next) break; hidden.add(next.key); }
  const cell = key => (hidden.has(key) ? null : at[key] || 0), startedSignUp = hidden.has('none') ? null : ms.length - at.none;
  const onboarding = { byRoute: {}, otherRoutes: null, started: ms.length, completed: cell('completed') };
  onboarding.signUp = { started: startedSignUp, completed: cell('completed'), pending: cell('pending'), deferred: cell('deferred'), syncMissing: cell('syncMissing'), windowDays: SIGNUP_WINDOW_DAYS };
  onboarding.dropOff = Object.fromEntries(Object.entries(at).filter(([key, n]) => key.startsWith('step:') && n && !hidden.has(key)).map(([key, n]) => [key.slice(5), n]));
  onboarding.dropOffOther = [...hidden].reduce((a, x) => a + at[x], 0) || null; // every hidden cell together, whatever it is (never fewer than minCell, or all of them)
  // Quick starts have their own denominator. Someone who did both is in both, so neither overlap nor remainder may be small.
  const quick = ms.filter(quickFirst), both = quick.filter(began).length, quickSafe = [quick.length, both, quick.length - both, ms.length - quick.length].every(n => !small(n)) && !unsafe(rest.filter(quickFirst).length, rest.length);
  onboarding.quickStart = { started: quickSafe ? quick.length : null, activation24h: !quickSafe ? { status: 'suppressed', num: null, den: null, rate: null } : !quick.length ? { status: 'unavailable', num: null, den: null }
    : quick.every(m => activatedWithin24h(m) !== null) ? pooled(m => now > m.startAt + H24, m => activatedWithin24h(m) === true, quickFirst) : { status: 'unavailable', num: null, den: null, why: 'Only dates are available for some quick starts.' } };
  // Routes (small ones merged into "other routes"). completed is withheld with the total's, which it would add up to.
  const routes = {};
  for (const m of ms) { const r = (routes[m.route || 'unknown'] ||= { started: 0, completed: 0, none: 0 }); r.started++; const x = stand(m); if (x === 'completed' || x === 'none') r[x]++; }
  const routeHidden = protectCells(Object.entries(routes).map(([key, r]) => ({ key, n: r.started })), k);
  const lost = [...routeHidden].reduce((a, key) => ({ n: a.n + routes[key].started, none: a.none + routes[key].none }), { n: 0, none: 0 }), signUpsOk = startedSignUp != null && !unsafe(lost.none, lost.n);
  for (const [key, r] of Object.entries(routes)) {
    if (routeHidden.has(key)) { onboarding.otherRoutes = (onboarding.otherRoutes || 0) + r.started; continue; }
    const safe = !protectCells([{ key: 'c', n: r.completed }, { key: 'n', n: r.started - r.completed }], k).size && onboarding.completed != null, split = safe && signUpsOk && !small(r.none) && !small(r.started - r.none - r.completed);
    onboarding.byRoute[key] = { started: r.started, signUps: split ? r.started - r.none : null, completed: safe ? r.completed : null, sensitive: SENSITIVE_ROUTES.includes(key) };
  }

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
    activation24h: P.activation24h, activationDay01: P.activationDay01, D1: P.D1, D7: P.D7, D30: P.D30, D90: P.D90,
    week2: P.week2, month1: P.month1,
    medianDaysToFirst: firsts.length < k ? null : median, // 23 Dec 2026: a median of fewer than k people is theirs, not the group's
    states,
    neverActed: protectCells([{ key: 'a', n: firsts.length }, { key: 'n', n: never }], k).size ? null : never,
  };
}
