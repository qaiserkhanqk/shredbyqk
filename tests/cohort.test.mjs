// Retention measurement (UX & retention brief, P0 "Make retention measurable", 17 Dec 2026). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/cohort.test.mjs (and TZ=Asia/Karachi).
import * as U from '../js/usage.js';
import * as C from '../js/cohort.js';
let n = 0, f = 0; const ok = (m, c, d = '') => { n++; if (!c) { f++; console.log('FAIL', m, d === '' ? '' : JSON.stringify(d)); } else console.log('ok  ', m); };
// 22 Dec 2026: at() is on the machine's own clock by default (was +04:00). js/usage.js dates visits, counts and
// milestones on the phone's own day when no tz is passed, and the checks below name those days, so the times must be
// on the same clock (Los Angeles: 09:00 and 13:00 Dubai on the 10th fell on two phone days, so 2d, 4a and 6l failed).
// Where a check passes tz: 'Asia/Dubai' to the app (sections 1 and 8), the times stay at +04:00 (atD).
const at = (k, h = 10, tz = '') => new Date(`${k}T${String(h).padStart(2, '0')}:00:00${tz}`).getTime();
const atD = (k, h = 10) => at(k, h, '+04:00');

/* ---- 1. What counts as a meaningful action ---- */
{
  const S = {
    profile: { startedAt: atD('2026-12-01', 9) },
    sessions: [{ at: atD('2026-12-01', 18), ex: 'squat', reps: 5, kg: 60 }, { at: atD('2026-12-02', 18), ex: 'squat', reps: 5, demo: true }],
    food: { log: [{ at: atD('2026-12-03', 13), kcal: 500, ref: { t: 'bc', id: 'x' } }, { at: atD('2026-12-04', 13), kcal: 500, demo: true }] },
    calm: [{ at: atD('2026-12-05', 21), min: 5 }, { at: atD('2026-12-06', 21), min: 5, aborted: true }],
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
  ok('2b a background render does not count', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 9) + 60e3, visible: false }) === 1);
  ok('2c a refresh within 5 minutes is the same visit', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 9) + 120e3, visible: true }) === 1);
  ok('2d coming back later is a new visit', U.homeVisit && U.homeVisit(S, { now: at('2026-12-10', 13), visible: true }) === 2);
}

/* ---- 3. Milestones are recorded once, with their own timestamps ---- */
{
  const S = {};
  U.milestone && U.milestone(S, 'signup', at('2026-12-01', 9)); U.milestone && U.milestone(S, 'signup', at('2026-12-02', 9));
  U.milestone && U.milestone(S, 'plan_accepted', at('2026-12-01', 9) + 600e3);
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
  // 17 Dec 2026 (owner's brief §5B, small cells): a route of one person (rehab, 7 + 1) is no longer published, and
  // neither is the other route, since the total minus it would give the one away. Completion and drop-off are shown
  // only as cells of at least minCell. Was: physical.completed === 7, rehab.completed === 0, rehab.dropOff.ob4 === 1.
  ok('5b onboarding by route: a one-person route and its complement are not published', !!r && !Object.keys(r.onboarding.byRoute).length && r.onboarding.otherRoutes === 8 && r.onboarding.started === 8 && r.onboarding.completed === null && r.onboarding.dropOffOther === 8 && !JSON.stringify(r.onboarding).includes('ob4'), r?.onboarding);
  // 17 Dec 2026 (owner's brief §5B): these members have dates only, so the elapsed 24-hour measure is unavailable and the
  // same 5 of 8 is reported as "on day 0 or day 1". Was: r.activation24h.num === 5 && den === 8.
  // 23 Dec 2026 (Codex regression brief, Phase 6), deliberate change: a measure's numerator is now a protected cell
  // (1 to minCell−1 people, or that many left over, is withheld with its rate and the median). The arithmetic below
  // is unchanged and is read from a report with the protection switched off on purpose (minCell: 1); the new check
  // after it asserts that the default report withholds the same small figures.
  const raw = C.cohortReport ? C.cohortReport(members, { now: at('2026-12-17'), minCohort: 5, minCell: 1 }) : null;
  ok('5c dates only: activation "on day 0 or day 1", elapsed 24 h marked unavailable', !!raw && raw.activationDay01.num === 5 && raw.activationDay01.den === 8 && raw.activation24h.status === 'unavailable' && raw.activation24h.num == null && r.activation24h.status === 'unavailable', { a: raw?.activation24h, d: raw?.activationDay01 });
  ok('5d exact D1 / D7 / D30 (action on that exact day)', !!raw && raw.D1.num === 2 && raw.D7.num === 2 && raw.D30.num === 2, { D1: raw?.D1, D7: raw?.D7, D30: raw?.D30 });
  ok('5d2 protected report: 2 of 8, 3 of 8 and 5 of 8 (3 left over) are withheld with their rates', !!r && [r.D1, r.D7, r.D30, r.week2, r.month1, r.activationDay01].every(x => x.status === 'suppressed' && x.num == null && x.rate == null && x.den === 8) && r.medianDaysToFirst === 0, { D1: r?.D1, d01: r?.activationDay01, med: r?.medianDaysToFirst });
  ok('5e D90 is pending (immature cohort), never 0 or failed', !!r && r.D90.status === 'pending' && r.D90.num == null, r?.D90);
  ok('5f week-two return (days 7-13) and rolling month (days 28-34) are separate', !!raw && raw.week2.num === 3 && raw.month1.num === 3, { w2: raw?.week2, m1: raw?.month1 });
  ok('5g median time to first action, in days', !!raw && raw.medianDaysToFirst === 0, raw?.medianDaysToFirst);
  const small = C.cohortReport ? C.cohortReport(members.slice(0, 3), { now: at('2026-12-17'), minCohort: 5 }) : null;
  ok('5h small cohorts are suppressed, not shown', !!small && small.suppressed === true && small.D7 == null, small);
  ok('5i no targets are mixed in with results', !!r && !JSON.stringify(r).includes('target'));
}

/* ---- 6. Presentation gate: Home visits and celebrations count only once seen (17 Dec 2026, owner's brief §5B) ---- */
{
  // A fake screen: visible(), shown() and a manual clock for later().
  const mk = () => { const env = { vis: true, on: true, q: [], visible: () => env.vis, shown: () => env.on, later: (fn, ms) => { const h = { fn, ms }; env.q.push(h); return h; }, cancel: h => { env.q = env.q.filter(x => x !== h); }, tick: () => { const q = env.q; env.q = []; q.forEach(h => h.fn()); } }; return env; };
  let e = mk(), g = U.presenceGate(e), seen = 0;
  e.vis = false; g.offer('win:a', () => seen++); e.tick();
  ok('6a hidden: rendering a win while the app is in the background marks nothing', seen === 0 && g.pending === 'win:a');
  e.vis = true; g.nudge(); e.tick();
  ok('6b hidden → visible: marked once the app is in front with Home showing', seen === 1 && g.pending === null);
  e = mk(); g = U.presenceGate(e); seen = 0;
  g.offer('win:b', () => seen++); g.offer('win:b', () => seen++); g.offer('win:b', () => seen++); e.tick(); e.tick();
  ok('6c duplicate renders of the same win mark it once', seen === 1);
  e = mk(); g = U.presenceGate(e); seen = 0;
  g.offer('win:c', () => seen++); e.on = false; g.nudge(); e.tick();
  ok('6d immediate screen switch (Progress opened before the dwell ends): not marked', seen === 0 && g.pending === 'win:c');
  e.on = true; g.nudge(); e.tick();
  ok('6e back on Home: marked then', seen === 1);
  e = mk(); g = U.presenceGate(e); seen = 0;
  g.offer('win:d', () => seen++); e.on = false; e.tick();
  ok('6f a timer that fires after the screen changed does not mark', seen === 0);
  e = mk(); g = U.presenceGate(e); seen = 0;
  g.offer('win:e', () => seen++); g.drop(); e.tick();
  ok('6g celebrations turned off (offer dropped): nothing marked or counted', seen === 0 && g.pending === null);
  e = mk(); g = U.presenceGate(e); seen = 0;
  e.vis = false; g.offer('2026-12-16:win:f', () => seen++); g.drop('2026-12-16:win:f'); e.vis = true; g.offer('2026-12-17:win:g', () => seen += 10); e.tick();
  ok('6h day rollover: yesterday\'s unseen win is dropped, today\'s is the one marked', seen === 10);
  e = mk(); g = U.presenceGate(e); seen = 0;
  g.offer('win:h', () => seen++); g.announced('win:h');
  ok('6i announced from a visible live region counts as seen without waiting', seen === 1 && !e.q.length);
  e.vis = false; g.offer('win:i', () => seen++); g.announced('win:i');
  ok('6j an announcement while the app is hidden does not count', seen === 1);
  // Home visits through the gate: a render never calls homeVisit; one presentation is one visit.
  const S = {}; e = mk(); g = U.presenceGate(e);
  const t0 = at('2026-12-10', 9);
  e.vis = false; g.offer('visit:1', () => U.homeVisit(S, { now: t0 })); e.tick();
  ok('6k background render of Home: no visit', !S.measure?.days?.['2026-12-10']?.home_visit);
  e.vis = true; g.nudge(); e.tick();
  ok('6l the app comes to the front on Home: one visit', S.measure.days['2026-12-10'].home_visit === 1);
}

/* ---- 7. Lifecycle events, each separate and deduplicated (17 Dec 2026) ---- */
{
  const S = { profile: {} }, t = h => at('2026-12-01', 9) + h * 60e3;
  U.milestone(S, 'signup', t(0)); U.milestone(S, 'route_selected', t(1)); U.milestone(S, 'draft_saved', t(2)); U.milestone(S, 'draft_saved', t(5));
  U.milestone(S, 'preview_shown', t(6)); U.milestone(S, 'deferred', t(7));
  const L = U.lifecycle(S, { now: at('2026-12-02') });
  ok('7a sign-up begun is the first eligible start, and each step has its own time', L.first_start === t(0) && L.route_selected === t(1) && L.draft_saved === t(2) && L.preview_shown === t(6) && L.deferred === t(7) && L.onboarding_done === null, L);
  const mem = U.cohortMember(S, { now: at('2026-12-02') });
  ok('7b someone who deferred is not onboarded, and their last step is the drop-off point', mem.onboarded === false && mem.droppedAt === 'deferred', mem);
  const Q = {}; U.milestone(Q, 'quick_start', t(0)); U.milestone(Q, 'signup', t(30));
  ok('7c a quick start before sign-up is day 0 (temporary start kept separately)', Q.measure.milestones.first_start === t(0) && Q.measure.milestones.quick_start === t(0));
  // First completed action from the records; a second eligible opportunity on a later day; retries do not move them.
  Q.sessions = [{ at: t(-60), ex: 'squat', reps: 5, kg: 40 }, { at: t(45), ex: 'squat', reps: 5, kg: 40 }, { at: t(46), ex: 'squat', reps: 5, kg: 40 }];
  ok('7d first completed action: the earliest valid record at or after the start (not one before it)', U.lifecycle(Q, { now: at('2026-12-02') }).first_action === t(45));
  U.homeVisit(Q, { now: t(50) });
  ok('7e a Home visit on day 0 is not the second opportunity', U.lifecycle(Q, { now: at('2026-12-02') }).second_opportunity === null);
  U.homeVisit(Q, { now: at('2026-12-02', 8) }); U.homeVisit(Q, { now: at('2026-12-03', 8) });
  ok('7f the first visible visit on a later day is the second opportunity, recorded once', U.lifecycle(Q, { now: at('2026-12-04') }).second_opportunity === at('2026-12-02', 8));
  U.milestone(Q, 'plan_accepted', t(60)); U.milestone(Q, 'plan_accepted', t(90)); U.milestone(Q, 'exit', at('2026-12-20'));
  ok('7g acceptance and voluntary exit are separate events, first time kept', Q.measure.milestones.plan_accepted === t(60) && Q.measure.milestones.exit === at('2026-12-20'));
  ok('7h maintenance is pending until its window (days 28–55) has ended', U.lifecycle(Q, { now: at('2026-12-20') }).maintenance === null);
  Q.sessions.push(...[29, 36, 50].map(d => ({ at: at(C.addDaysKey('2026-12-01', d), 18), ex: 'squat', reps: 5, kg: 40 })));
  ok('7i maintenance: meaningful actions in 3 of the 4 weeks from day 28', U.lifecycle(Q, { now: at('2027-02-01') }).maintenance === true);
  // Upload rows: one per event with a stable id, so a retry or a second phone upserts the same row.
  U.setSharing(Q, true, at('2026-11-30'));
  const rows = U.milestoneRows(Q, { uid: 'u' });
  ok('7j lifecycle rows have stable ids (member:m:event) and no health values', rows.length >= 5 && rows.every(r => r.id === `u:m:${r.kind}` && Object.keys(r).sort().join() === 'at,client_id,id,kind,v'), rows);
  U.markMilestonesUploaded(Q, rows); U.milestone(Q, 'signup', at('2026-12-25'));
  ok('7k sent once; a retried event sends nothing new', U.milestoneRows(Q, { uid: 'u' }).length === 0);
}

/* ---- 8. activation24h: elapsed time, inclusive at exactly 24 h 00 min ---- */
{
  const H = 3600e3, M = 60e3, s0 = atD('2026-12-01', 23) + 55 * M; // a 23:55 start
  const mem = (delta, extra = {}) => ({ start: '2026-12-01', startAt: s0, firstActionAt: delta == null ? null : s0 + delta, days: delta == null ? [] : [new Date(s0 + delta + 4 * H).toISOString().slice(0, 10)], route: 'physical', onboarded: true, ...extra });
  const A = C.activatedWithin24h;
  ok('8a 00:05 after a 23:55 start (10 minutes, the next calendar day) counts', A(mem(10 * M)) === true);
  ok('8b 23 h 59 min counts', A(mem(23 * H + 59 * M)) === true);
  ok('8c exactly 24 h 00 min counts (inclusive)', A(mem(24 * H)) === true);
  ok('8d 24 h 01 min does not', A(mem(24 * H + M)) === false);
  ok('8e 47 h 58 min does not, though it is still "day 1 or 2" by the calendar', A(mem(47 * H + 58 * M)) === false);
  ok('8f no action is "not activated"; a missing start time is unknown, not a fail', A(mem(null)) === false && A({ start: '2026-12-01' }) === null);
  const ten = [10 * M, 23 * H + 59 * M, 24 * H, 24 * H + M, 47 * H + 58 * M, null, 2 * H, 3 * H, 30 * H, 5 * M].map(d => mem(d));
  // 23 Dec 2026 (Codex regression brief, Phase 6), deliberate change: 6 of 10 leaves a remainder of 4, a small group
  // at minCell 10, so the default report withholds it (8g2). The count itself is checked with the protection off.
  const r = C.cohortReport(ten, { now: s0 + 3 * 864e5, minCohort: 10, minCell: 1 });
  { const p = C.cohortReport(ten, { now: s0 + 3 * 864e5, minCohort: 10 }).activation24h; ok('8g2 protected report: 6 of 10 is withheld (4 people are left over)', p.status === 'suppressed' && p.num == null && p.rate == null && p.den === 10, p); }
  ok('8g cohort: elapsed activation from timestamps (6 of 10)', r.activation24h.status === 'final' && r.activation24h.num === 6 && r.activation24h.den === 10, r.activation24h);
  const early = C.cohortReport(ten, { now: s0 + 20 * H, minCohort: 10 });
  ok('8h incomplete follow-up (under 24 h for the cohort): pending, never a low rate', early.activation24h.status === 'pending' && early.activation24h.num == null, early.activation24h);
  // DST: Europe/London leaves summer time on 25 Oct 2026; 24 elapsed hours from 23:55 on the 24th end at 22:55 on the 25th.
  const d0 = Date.parse('2026-10-24T22:55:00Z'); // 23:55 BST
  const dst = m => A({ startAt: d0, firstActionAt: d0 + m });
  ok('8i DST: 24 h elapsed across the clock change counts, 24 h 01 min does not (by elapsed time, not wall clock)', dst(24 * H) === true && dst(24 * H + M) === false);
  const mixed = ten.slice(0, 9).concat([{ start: '2026-12-01', days: ['2026-12-01'], route: 'physical', onboarded: true }]);
  const rm = C.cohortReport(mixed, { now: s0 + 3 * 864e5, minCohort: 10, minCell: 1 }); // 23 Dec 2026 (Codex P6): small-cell protection off, this check is about which measure is available
  ok('8j one member with dates only: elapsed activation unavailable, day 0 or 1 still reported', rm.activation24h.status === 'unavailable' && rm.activationDay01.status === 'final', { a: rm.activation24h, d: rm.activationDay01 });
  // 18 Dec 2026 (brief §5): the other clock change. Europe/London starts summer time on 29 Mar 2026, so 24 elapsed
  // hours from 23:55 GMT on the 28th end at 00:55 BST on the 30th (25 h by the wall clock).
  const sp = Date.parse('2026-03-28T23:55:00Z');
  ok('8k DST (spring forward): 24 h elapsed counts though the wall clock shows 25 h; 24 h 01 min does not', A({ startAt: sp, firstActionAt: sp + 24 * H }) === true && A({ startAt: sp, firstActionAt: sp + 24 * H + M }) === false && new Date(sp + 24 * H).toLocaleString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', day: '2-digit' }).startsWith('30'));
  // From the phone's own records (js/usage.js cohortMember), not hand-built members: a quick start at 23:55 and a
  // real set at 00:05, or exactly 24 h 00 min later, or 24 h 01 min later.
  const rec = delta => { const S = { profile: {} }; U.milestone(S, 'quick_start', s0); S.sessions = [{ at: s0 + delta, ex: 'squat', reps: 5, kg: 40 }]; return U.cohortMember(S, { now: s0 + 3 * 864e5, tz: 'Asia/Dubai' }); }; // the community clock, whatever the machine's
  const r5 = rec(10 * M), r24 = rec(24 * H), r2401 = rec(24 * H + M);
  ok('8l from real records: 00:05 after a 23:55 start is the next calendar day and counts', r5.startAt === s0 && r5.firstActionAt === s0 + 10 * M && r5.start === '2026-12-01' && r5.days[0] === '2026-12-02' && A(r5) === true, r5);
  ok('8m from real records: exactly 24 h 00 min counts, 24 h 01 min does not', A(r24) === true && A(r2401) === false);
}

/* ---- 9. Enrolment cohorts: finished cohorts stay visible when someone new joins ---- */
{
  const M = (start, rel) => ({ start, days: rel.map(r => C.addDaysKey(start, r)), route: 'physical', onboarded: true });
  const old = Array.from({ length: 10 }, (_, i) => M('2026-11-02', i < 4 ? [0, 7] : [3]));
  const now = at('2026-12-17');
  const before = C.cohortReport(old, { now, minCohort: 10 });
  const after = C.cohortReport(old.concat([M('2026-12-16', [0])]), { now, minCohort: 10 });
  // 23 Dec 2026 (Codex regression brief, Phase 6), deliberate change: 4 of 10 is a small cell at minCell 10, so the
  // protected report says "suppressed" (never "pending") before and after the newcomer; the count is read with the
  // protection off.
  const beforeRaw = C.cohortReport(old, { now, minCohort: 10, minCell: 1 }), afterRaw = C.cohortReport(old.concat([M('2026-12-16', [0])]), { now, minCohort: 10, minCell: 1 });
  ok('9a a newcomer does not turn a finished cohort\'s D7 back into pending', beforeRaw.D7.status === 'final' && afterRaw.D7.status === 'final' && afterRaw.D7.num === 4 && afterRaw.D7.den === 10 && afterRaw.D7.pendingCohorts === 1, afterRaw.D7);
  ok('9a2 protected report: the finished cohort stays finished (suppressed, not pending) and its count is withheld', before.D7.status === 'suppressed' && after.D7.status === 'suppressed' && after.D7.num == null && after.D7.den === 10 && after.D7.pendingCohorts === 1, after.D7);
  ok('9b immature and mature windows are never pooled (the newcomer is not in the denominator)', after.D7.den === 10 && after.D7.cohorts.join() === '2026-11-02');
  ok('9c the newcomer\'s one-person cohort row is suppressed, the finished one is shown', after.cohorts.find(c => c.week === '2026-12-14')?.suppressed === true && after.cohorts.find(c => c.week === '2026-11-02')?.members === null, after.cohorts);
}

/* ---- 10. Minimum cell sizes ---- */
{
  const now = at('2026-12-17');
  const P = (route, onboarded = true, droppedAt) => ({ start: '2026-11-02', days: ['2026-11-02'], route, onboarded, droppedAt });
  const nine1 = [...Array(9)].map(() => P('physical')).concat([P('rehab')]);
  const r91 = C.cohortReport(nine1, { now, minCohort: 10 });
  ok('10a 9 + 1: neither route is published (the 1, and the 9 that would give it away)', !Object.keys(r91.onboarding.byRoute).length && r91.onboarding.otherRoutes === 10, r91.onboarding);
  const r1010 = C.cohortReport([...Array(10)].map(() => P('physical')).concat([...Array(10)].map(() => P('rehab'))), { now, minCohort: 10 });
  ok('10b 10 + 10: both routes published, rehab flagged as health-sensitive', r1010.onboarding.byRoute.physical?.started === 10 && r1010.onboarding.byRoute.rehab?.started === 10 && r1010.onboarding.byRoute.rehab.sensitive === true, r1010.onboarding);
  const rare = [...Array(12)].map(() => P('physical')).concat([P('physical', false, 'route_selected'), ...[...Array(10)].map(() => P('physical', false, 'preview_shown'))]);
  const rr = C.cohortReport(rare, { now, minCohort: 10 });
  ok('10c a rare drop-off cell (1 at route choice) is merged, and the next smallest with it so the total cannot give it away', !('route_selected' in rr.onboarding.dropOff) && rr.onboarding.dropOffOther >= 10 && rr.onboarding.started === 23, rr.onboarding);
  const comp = C.cohortReport([...Array(19)].map(() => P('physical')).concat([P('physical', false, 'deferred')]), { now, minCohort: 10 });
  ok('10d completion 19 of 20: the "1 not finished" cell is not derivable (completed withheld)', comp.onboarding.byRoute.physical.completed === null && comp.onboarding.completed === null && comp.onboarding.started === 20, comp.onboarding);
  const twenty = [...Array(19)].map(() => P('physical')).concat([P('rehab')]);
  const f1 = C.cohortReport(twenty, { now, minCohort: 10, filter: { route: 'physical' } });
  ok('10e filter: 19 of 20 refused, since the total minus it would show the 1 left out', f1.suppressed === true && f1.members === null, f1);
  const f2 = C.cohortReport(twenty, { now, minCohort: 10, filter: { route: 'rehab' } });
  ok('10f filter: a one-person subgroup is refused', f2.suppressed === true && f2.members === null);
  const forty = [...Array(20)].map(() => P('physical')).concat([...Array(10)].map(() => P('rehab')), [...Array(10)].map(() => P('rehab', false, 'deferred')));
  const f3 = C.cohortReport(forty, { now, minCohort: 10, filter: { route: 'rehab', onboarded: false } });
  ok('10g filter combinations: route + not onboarded (10 of 40, 30 left out) is allowed', f3.suppressed === false && f3.members === 10, f3);
  const f4 = C.cohortReport(forty.concat([P('rehab', false, 'deferred')]).slice(0, 41), { now, minCohort: 10, filter: { route: 'physical', onboarded: false } });
  ok('10h filter combinations: an empty or tiny combination is refused', f4.suppressed === true);
  const small = C.cohortReport(nine1.slice(0, 5), { now, minCohort: 10 });
  ok('10i a suppressed report does not publish its own small member count', small.suppressed === true && small.members === null);
  // Cohort rows: a small finished cohort next to a big one never shows through the pooled figure.
  const W = (start, n) => [...Array(n)].map(() => ({ start, days: [C.addDaysKey(start, 7)], route: 'physical', onboarded: true }));
  const rows = C.cohortReport(W('2026-11-02', 12).concat(W('2026-11-09', 3)), { now, minCohort: 10 });
  const big = rows.cohorts.find(c => c.week === '2026-11-02'), little = rows.cohorts.find(c => c.week === '2026-11-09');
  ok('10j cohort rows: the 3-person cohort is hidden, and the 12-person row too (15 − 12 would give the 3 away)', little.suppressed && big.suppressed && big.D7.rate === null && rows.D7.den === 15, rows.cohorts);
  // 18 Dec 2026 (brief §5): complementary disclosure through totals across reports. Rehab has 20 starters, 9 finished
  // sign-up and 11 did not. The rehab report withholds "completed" (9 is a small cell), so a filtered report of the 11
  // who did not finish must be refused too: 20 (published rehab total) − 11 would give the 9 away.
  const lk = [...Array(20)].map(() => P('physical')).concat([...Array(9)].map(() => P('rehab')), [...Array(11)].map(() => P('rehab', false, 'deferred')));
  const lAll = C.cohortReport(lk, { now, minCohort: 10 }), lRoute = C.cohortReport(lk, { now, minCohort: 10, filter: { route: 'rehab' } });
  const lBoth = C.cohortReport(lk, { now, minCohort: 10, filter: { route: 'rehab', onboarded: false } });
  ok('10k complementary totals: route + not onboarded (11) is refused when the route total (20) is published and 20 − 11 = 9 is a small cell', lAll.onboarding.byRoute.rehab.started === 20 && lAll.onboarding.byRoute.rehab.completed === null && lRoute.members === 20 && lBoth.suppressed === true && lBoth.members === null, { lBoth });
  // The same check against the other parent: everyone not onboarded (11 rehab + 9 physical = 20) minus rehab's 11 = 9.
  const lk2 = [...Array(11)].map(() => P('physical')).concat([...Array(9)].map(() => P('physical', false, 'deferred')), [...Array(9)].map(() => P('rehab')), [...Array(11)].map(() => P('rehab', false, 'deferred')));
  const nb = C.cohortReport(lk2, { now, minCohort: 10, filter: { onboarded: false } });
  ok('10l complementary totals: the other parent (all not onboarded, 20) also guards the combination', nb.members === 20 && C.cohortReport(lk2, { now, minCohort: 10, filter: { route: 'rehab', onboarded: false } }).suppressed === true);
  // And a combination whose every parent differs by 0 or at least 10 is still published (no over-suppression).
  const ok40 = C.cohortReport(lk2.concat([...Array(10)].map(() => P('rehab'))), { now, minCohort: 10, filter: { route: 'rehab', onboarded: true } });
  ok('10m a combination that differs from each parent by 10 or more is published', ok40.suppressed === false && ok40.members === 19, ok40);
}
console.log(f ? `cohort: ${f} FAILED of ${n}` : `cohort: all ${n} pass`); if (f) process.exit(1);
