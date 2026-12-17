// Retention measurement (UX & retention brief, P0 "Make retention measurable", 17 Dec 2026). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/cohort.test.mjs (and TZ=Asia/Karachi).
import * as U from '../js/usage.js';
import * as C from '../js/cohort.js';
let n = 0, f = 0; const ok = (m, c, d = '') => { n++; if (!c) { f++; console.log('FAIL', m, d === '' ? '' : JSON.stringify(d)); } else console.log('ok  ', m); };
const at = (k, h = 10, tz = '+04:00') => new Date(`${k}T${String(h).padStart(2, '0')}:00:00${tz}`).getTime();

/* ---- 1. What counts as a meaningful action ---- */
{
  const S = {
    profile: { startedAt: at('2026-12-01', 9) },
    sessions: [{ at: at('2026-12-01', 18), ex: 'squat', reps: 5, kg: 60 }, { at: at('2026-12-02', 18), ex: 'squat', reps: 5, demo: true }],
    food: { log: [{ at: at('2026-12-03', 13), kcal: 500, ref: { t: 'bc', id: 'x' } }, { at: at('2026-12-04', 13), kcal: 500, demo: true }] },
    calm: [{ at: at('2026-12-05', 21), min: 5 }, { at: at('2026-12-06', 21), min: 5, aborted: true }],
    health: { steps: { '2026-12-07': 9000 } }, // a wearable import alone never counts
    measure: { days: { '2026-12-08': { home_visit: 3, board_open: 2 } } }, // views alone never count
  };
  const days = U.meaningfulDays ? U.meaningfulDays(S, { tz: 'Asia/Dubai' }) : [];
  ok('1a a completed session, a genuine meal and a finished calm break count', days.join() === '2026-12-01,2026-12-03,2026-12-05', days);
  ok('1b demo, aborted, wearable imports, page and leaderboard views do not', !days.includes('2026-12-02') && !days.includes('2026-12-06') && !days.includes('2026-12-07') && !days.includes('2026-12-08'));
}

/* ---- 2. Home visits are separate from background renders ---- */
{
  const S = {};
  ok('2a a visible Home visit counts once', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 9), visible: true }) === 1);
  ok('2b a background render does not count', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 9, '+04:00') + 60e3, visible: false }) === 1);
  ok('2c a refresh within 5 minutes is the same visit', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 9) + 120e3, visible: true }) === 1);
  ok('2d coming back later is a new visit', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 13), visible: true }) === 2);
}

/* ---- 3. Milestones are recorded once, with their own timestamps ---- */
{
  const S = {};
  U.milestone && U.milestone(S, 'signup', at('2026-12-01', 9)); U.milestone && U.milestone(S, 'signup', at('2026-12-02', 9));
  U.milestone && U.milestone(S, 'plan_accepted', at('2026-12-01', 9, '+04:00') + 600e3);
  ok('3a first time wins (retries and second devices do not move it)', S.measure?.milestones?.signup === at('2026-12-01', 9));
  ok('3b signup and plan acceptance are separate', S.measure?.milestones?.plan_accepted === at('2026-12-01', 9) + 600e3);
  ok('3c unknown milestones are refused', U.milestone ? U.milestone(S, 'weight_kg', 1) === false : false);
}

/* ---- 4. Sharing: off by default, never earlier history, stops on withdrawal ---- */
{
  const S = { prefs: {} };
  U.track(S, 'home_visit', { now: at('2026-12-01') });
  U.setSharing && U.setSharing(S, true, at('2026-12-05', 12));
  U.track(S, 'home_visit', { now: at('2026-12-06') });
  const rows = U.uploadRows(S, { uid: 'u', now: at('2026-12-07') });
  ok('4a opting in does not upload earlier local history', rows.length === 1 && rows[0].day === '2026-12-06', rows);
  U.setSharing && U.setSharing(S, false, at('2026-12-07', 12));
  ok('4b withdrawal stops queued uploads', U.uploadRows(S, { uid: 'u', now: at('2026-12-08') }).length === 0);
}

/* ---- 5. Cohort report ---- */
{
  // Eight synthetic members starting between 1 and 3 Nov 2026 (day 0 = first eligible start).
  const M = (start, rel, extra = {}) => ({ start, days: rel.map(r => C.addDaysKey(start, r)), route: 'physical', onboarded: true, ...extra });
  const members = [
    M('2026-11-01', [0, 1, 7, 30]), M('2026-11-01', [0, 7, 8]), M('2026-11-02', [1]), M('2026-11-02', []),
    M('2026-11-03', [0, 30, 90]), M('2026-11-03', [0, 28]), M('2026-11-03', [], { onboarded: false, route: 'rehab', droppedAt: 'ob4' }), M('2026-11-03', [2, 12]),
  ];
  const r = C.cohortReport ? C.cohortReport(members, { now: at('2026-12-17'), minCohort: 5 }) : null;
  ok('5a report exists with documented definitions', !!r && /day 0/i.test(r.definitions.day0) && /Asia\/Dubai/.test(r.definitions.timezone), r?.definitions);
  ok('5b onboarding completion by route', !!r && r.onboarding.physical.completed === 7 && r.onboarding.rehab.completed === 0 && r.onboarding.rehab.dropOff.ob4 === 1, r?.onboarding);
  ok('5c activation within 24 hours: day 0 or day 1 action', !!r && r.activation24h.num === 5 && r.activation24h.den === 8, r?.activation24h);
  ok('5d exact D1 / D7 / D30 (action on that exact day)', !!r && r.D1.num === 2 && r.D7.num === 2 && r.D30.num === 2, { D1: r?.D1, D7: r?.D7, D30: r?.D30 });
  ok('5e D90 is pending (immature cohort), never 0 or failed', !!r && r.D90.status === 'pending' && r.D90.num == null, r?.D90);
  ok('5f week-two return (days 7-13) and rolling month (days 28-34) are separate', !!r && r.week2.num === 3 && r.month1.num === 3, { w2: r?.week2, m1: r?.month1 });
  ok('5g median time to first action, in days', !!r && r.medianDaysToFirst === 0, r?.medianDaysToFirst);
  const small = C.cohortReport ? C.cohortReport(members.slice(0, 3), { now: at('2026-12-17'), minCohort: 5 }) : null;
  ok('5h small cohorts are suppressed, not shown', !!small && small.suppressed === true && small.D7 == null, small);
  ok('5i no targets are mixed in with results', !!r && !JSON.stringify(r).includes('target'));
}

console.log(f ? `cohort: ${f} FAILED of ${n}` : `cohort: all ${n} pass`); if (f) process.exit(1);
