// Codex regression brief, 23 Dec 2026, Phase 7: acquisition and retention analytics.
//   A. "Is sync expected?" reads the canonical signed-in account (S.cloud.session.user.id, what js/sync.js Cloud.uid
//      returns). It read S.cloud.uid, which the app never writes, so "sync missing or late" could never appear and a
//      technical fault read as "inactive, reason unknown".
//   B. Nothing recorded before first_start counts toward activation, including earlier on the same calendar day.
//   C. The route a member arrived by is kept apart from the department they are in now.
//   D. Maintenance weeks use the workout's intended day, so a session that runs past midnight stays in its own week.
//   E. The reporting states stay separate, and graduation is never churn.
// Production functions only (js/usage.js, js/cohort.js). Synthetic members only.
// Run: node tests/codex-p7-analytics.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import * as U from '../js/usage.js';
import * as C from '../js/cohort.js';

let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && detail !== undefined ? '  — ' + JSON.stringify(detail)?.slice(0, 500) : ''}`); };
const TZ = 'Asia/Dubai', DAY = 864e5, H = 3600e3;
const at = (key, h = 12, min = 0) => Date.parse(`${key}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:00+04:00`);
const meal = (t, x = {}) => ({ id: 'm' + t, at: t, meal: 'Lunch', source: 'search', ref: { t: 'dish', i: 4 }, kcal: 520, ...x });
const signedIn = (uid = 'user-1') => ({ session: { user: { id: uid }, access_token: 'synthetic' } });

/* ---------- A. sync expected ---------- */
{
  const NOW = at('2026-12-20'), quiet = { food: { log: [meal(NOW - 10 * DAY)] } };
  const st = S => U.memberState(S, { now: NOW, tz: TZ }), facts = S => U.memberFacts(S, { now: NOW, tz: TZ });
  ok('P7-A01 signed in (S.cloud.session.user.id): sync is expected', facts({ ...quiet, cloud: signedIn() }).sync.expected === true, facts({ ...quiet, cloud: signedIn() }).sync);
  ok('P7-A02 signed in, last sync 5 days ago, nothing recent: "sync missing or late", not inactive', st({ ...quiet, cloud: { ...signedIn(), lastSyncAt: NOW - 5 * DAY } }).state === 'sync-missing', st({ ...quiet, cloud: { ...signedIn(), lastSyncAt: NOW - 5 * DAY } }));
  ok('P7-A03 signed in, never synced (incomplete first sync): sync missing, "no data received yet"', st({ ...quiet, cloud: signedIn() }).state === 'sync-missing' && /yet/.test(st({ ...quiet, cloud: signedIn() }).basis), st({ ...quiet, cloud: signedIn() }));
  ok('P7-A04 signed in, a sync timestamp that is not a number: treated as none, never as fresh', st({ ...quiet, cloud: { ...signedIn(), lastSyncAt: 'soon' } }).state === 'sync-missing');
  ok('P7-A05 signed in and synced today: quiet for 10 days is a real quiet spell (active or inactive by the usual rule)', ['active-coaching', 'inactive-unknown'].includes(st({ ...quiet, cloud: { ...signedIn(), lastSyncAt: NOW - H } }).state) && st({ ...quiet, cloud: { ...signedIn(), lastSyncAt: NOW - H } }).state !== 'sync-missing');
  ok('P7-A06 local-only member (no account): never "sync missing"', facts(quiet).sync.expected === false && st({ food: { log: [meal(NOW - 20 * DAY)] } }).state === 'inactive-unknown');
  ok('P7-A07 signed out or session revoked (S.cloud = {}): sync is not expected', facts({ ...quiet, cloud: {} }).sync.expected === false && facts({ ...quiet, cloud: { session: null, lastSyncAt: NOW - 9 * DAY } }).sync.expected === false);
  ok('P7-A08 a session with no user in it is not a signed-in account', facts({ ...quiet, cloud: { session: { access_token: 'x' } } }).sync.expected === false);
  ok('P7-A09 switched account: the session belongs to someone other than the phone\'s owner, so this phone\'s records are not expected to sync', facts({ ...quiet, ownerUid: 'user-1', cloud: { ...signedIn('user-2'), lastSyncAt: NOW - 9 * DAY } }).sync.expected === false);
  ok('P7-A10 the owner signed in again: expected', facts({ ...quiet, ownerUid: 'user-1', cloud: signedIn('user-1') }).sync.expected === true);
  ok('P7-A11 signed in and active today: active coaching, whatever the sync (activity is not a sync fault)', st({ food: { log: [meal(NOW - H)] }, cloud: signedIn() }).state === 'active-coaching');
}

/* ---------- B. nothing before first_start counts ---------- */
{
  const start = at('2026-11-02', 14), NOW = at('2026-12-17');
  const person = () => ({ measure: { milestones: { first_start: start, signup: start } }, food: { log: [meal(start - H)] }, profile: { area: 'physical' } });
  const members = Array.from({ length: 20 }, () => U.cohortMember(person(), { now: NOW, tz: TZ }));
  ok('P7-B01 the fixture is read: 20 members who started on 2 Nov', members.length === 20 && members.every(m => m && m.start === '2026-11-02'), members[0]);
  ok('P7-B02 a meal one hour before sign-up is not a first action', members.every(m => m.firstActionAt == null), members[0]);
  ok('P7-B03 and it is not a meaningful day after the start, though it is the same calendar day', members.every(m => m.days.length === 0), members[0]?.days);
  const r = C.cohortReport(members, { now: NOW, tz: TZ, minCohort: 10 });
  ok('P7-B04 20 people with only a pre-sign-up meal: zero activations "on day 0 or day 1"', r.activationDay01.status === 'final' && r.activationDay01.num === 0, r.activationDay01);
  ok('P7-B05 zero elapsed 24-hour activations too', r.activation24h.status === 'final' && r.activation24h.num === 0, r.activation24h);
  ok('P7-B06 nobody has acted: no median, 20 never acted', r.medianDaysToFirst == null && r.neverActed === 20, { med: r.medianDaysToFirst, never: r.neverActed });
  const later = U.cohortMember({ ...person(), food: { log: [meal(start - H), meal(start + 2 * H)] } }, { now: NOW, tz: TZ });
  ok('P7-B07 a meal two hours after sign-up does count, on day 0', later.firstActionAt === start + 2 * H && later.days.join() === '2026-11-02', later);
}

/* ---------- C. acquisition route ---------- */
{
  const start = at('2026-11-02', 14), NOW = at('2026-12-17');
  const S = { measure: { milestones: { first_start: start } }, profile: { area: 'physical' } };
  ok('P7-C01 the route chosen at the start is recorded once', typeof U.noteRoute === 'function' && U.noteRoute(S, 'physical') === 'physical' && S.measure.route === 'physical', S.measure);
  S.profile.area = 'mental'; U.noteRoute?.(S, 'mental');
  ok('P7-C02 moving department later does not rewrite the route they arrived by', U.cohortMember(S, { now: NOW, tz: TZ }).route === 'physical', U.cohortMember(S, { now: NOW, tz: TZ }));
  ok('P7-C03 a member from before this record keeps their current department as the route (nothing is invented)', U.cohortMember({ measure: { milestones: { first_start: start } }, profile: { area: 'rehab' } }, { now: NOW, tz: TZ }).route === 'rehab');
  ok('P7-C04 an empty or unknown value is not recorded', U.noteRoute?.({ measure: {} }, '') === null && U.noteRoute?.({ measure: {} }, undefined) === null);
}

/* ---------- D. maintenance weeks by intended day ---------- */
{
  // Start Monday 5 Oct 2026. The maintenance window [J] is days 28 to 55: Monday 2 Nov to Sunday 29 Nov, 3 of 4 weeks.
  const start = at('2026-10-05', 10), NOW = at('2026-12-01');
  const set = (wid, day, t, i) => ({ workoutId: wid, workoutDay: day, workoutStart: t - 30 * 60e3, workoutZone: TZ, at: t + i * 60e3, ex: 'squat', reps: 8, kg: 40, setId: `${wid}-${i}` });
  const session = (wid, day, t) => [0, 1, 2].map(i => set(wid, day, t, i));
  const base = { measure: { milestones: { first_start: start } }, profile: { area: 'physical' } };
  const crossing = session('w-nov1', '2026-11-01', at('2026-11-02', 0, 20)); // intended for Sunday 1 Nov, finished 00:20 on Monday 2 Nov
  const S = { ...base, sessions: [...crossing, ...session('w-nov9', '2026-11-09', at('2026-11-09', 18)), ...session('w-nov16', '2026-11-16', at('2026-11-16', 18))] };
  const days = U.meaningfulDays(S, { now: NOW, tz: TZ });
  ok('P7-D01 the session that ran past midnight is dated to its intended day, 1 Nov', days.join() === '2026-11-01,2026-11-09,2026-11-16', days);
  ok('P7-D02 so only two weeks of the window have a session (9 and 16 Nov): not maintenance', U.lifecycle(S, { now: NOW, tz: TZ }).maintenance === false, U.lifecycle(S, { now: NOW, tz: TZ }).maintenance);
  const three = { ...base, sessions: [...S.sessions, ...session('w-nov23', '2026-11-23', at('2026-11-23', 18))] };
  ok('P7-D03 with a third week (23 Nov) it is maintenance: 3 of 4 weeks', U.lifecycle(three, { now: NOW, tz: TZ }).maintenance === true);
  const inside = { ...base, sessions: [...session('w-nov8', '2026-11-08', at('2026-11-09', 0, 20)), ...session('w-nov16', '2026-11-16', at('2026-11-16', 18)), ...session('w-nov23', '2026-11-23', at('2026-11-23', 18))] };
  ok('P7-D04 a session intended for Sunday 8 Nov that ends on the 9th counts for the week of 2 Nov (3 weeks: maintenance)', U.lifecycle(inside, { now: NOW, tz: TZ }).maintenance === true, U.lifecycle(inside, { now: NOW, tz: TZ }).maintenance);
  ok('P7-D05 before the window has ended the answer is "not known yet", never false', U.lifecycle(S, { now: at('2026-11-20'), tz: TZ }).maintenance === null);
  const m = U.cohortMember(S, { now: NOW, tz: TZ });
  ok('P7-D06 the cohort report reads the same intended days', m.days.join() === '2026-11-01,2026-11-09,2026-11-16', m.days);
}

/* ---------- E. separate reporting; graduation is never churn ---------- */
{
  const L = U.lifecycle({ measure: { milestones: { first_start: 1, signup: 2, plan_accepted: 3, second_opportunity: 4 } } }, { now: at('2026-12-01'), tz: TZ });
  ok('P7-E01 sign-up, plan acceptance, first action and second opportunity are separate lifecycle fields', ['signup', 'plan_accepted', 'first_action', 'second_opportunity', 'maintenance', 'goal_complete', 'exit'].every(k => k in L), Object.keys(L));
  const need = ['active-coaching', 'approved-pause', 'returning', 'goal-achieved', 'maintenance', 'graduated', 'service-exit', 'membership-cancelled', 'inactive-unknown', 'sync-missing'];
  ok('P7-E02 the reporting states the brief lists all exist, each with its own label', need.every(s => U.REPORT_STATES.includes(s) && U.REPORT_LABELS[s]) && new Set(need.map(s => U.REPORT_LABELS[s])).size === need.length);
  ok('P7-E03 churn is a cancellation or an explicit exit only', U.CHURN_STATES.join() === 'membership-cancelled,service-exit');
  const grad = U.reportState({ now: at('2026-12-01'), pause: { kind: 'finished' }, goalAchieved: true, goalChoice: 'finish', lastActiveDays: 40 });
  ok('P7-E04 goal reached and finished by choice, then silent for 40 days: graduated, not churn and not inactive', grad.state === 'graduated' && !U.CHURN_STATES.includes(grad.state), grad);
  const members = Array.from({ length: 20 }, (_, i) => ({ start: '2026-11-02', days: ['2026-11-02'], route: 'physical', onboarded: true, state: i < 10 ? 'graduated' : 'active-coaching' }));
  const r = C.cohortReport(members, { now: at('2026-12-17'), tz: TZ, minCohort: 10 });
  ok('P7-E05 cohort report: 10 graduates are reported as graduated and churn is 0', r.states.graduated === 10 && r.states.churn === 0, r.states);
  const silent = U.reportState({ now: at('2026-12-01'), lastActiveDays: 30, sync: { expected: false } });
  ok('P7-E06 silence alone is "inactive, reason unknown", never an exit or a cancellation', silent.state === 'inactive-unknown', silent);
}

console.log(`\ncodex-p7-analytics: ${n - fails} PASS, ${fails} FAIL`);
if (fails) process.exit(1);
