// Sign-up reporting (audit brief of 28 Dec 2026, part 1). Reproduced before the fix: ten finished guest quick starts plus
// ten finished sign-ups read "started 20, completed 10, drop-off 10", and ten drafts begun seconds ago were ten drop-offs.
// Synthetic members only. Run: TZ=Asia/Dubai node tests/audit28-signup-report.test.mjs   (also Asia/Karachi)
import { milestone, quickStart, cohortMember } from '../js/usage.js';
import { cohortReport, SIGNUP_WINDOW_DAYS } from '../js/cohort.js';
let n = 0, bad = 0; const ok = (m, c, x = '') => { n++; if (!c) { bad++; console.log('FAIL', m, JSON.stringify(x)); } };
const tz = 'Asia/Dubai', NOW = Date.parse('2026-12-28T12:00:00+04:00'), D = 864e5, H = 3600e3, many = (k, f) => Array.from({ length: k }, (_, i) => f(i));
const meal = at => ({ at, kcal: 400, ref: { t: 'bc', id: 'x' } }), report = (ms, o = {}) => cohortReport(ms, { now: NOW, tz, minCohort: 5, minCell: 5, ...o });
/** A member through the app's own milestones. steps: [name, hours after the start]. */
function member({ at = NOW - 20 * D, guest = false, steps = [], act = null, state } = {}) {
  const S = { food: { log: act == null ? [] : [meal(at + act * H)] } }; if (guest) quickStart(S, 'meal', at);
  for (const [k, h] of steps) milestone(S, k, at + h * H); const m = cohortMember(S, { now: NOW, tz }); if (state) m.state = state; return m;
}
const guest = o => member({ guest: true, act: 0.2, ...o }), done = o => member({ steps: [['signup', 0], ['route_selected', 0.1], ['draft_saved', 0.1], ['onboarding_done', 0.2], ['plan_accepted', 0.2]], act: 1, ...o });
const draft = o => member({ steps: [['signup', 0], ['draft_saved', 0.001]], ...o });

{ const r = report([...many(10, () => guest()), ...many(10, () => done())]), o = r.onboarding;
  ok('ten guests and ten sign-ups: ten of ten sign-ups, no drop-off', o.signUp.started === 10 && o.signUp.completed === 10 && !Object.keys(o.dropOff).length && o.dropOffOther === null, o);
  ok('all twenty starts stay in the activation cohort', o.started === 20 && r.members === 20 && r.activation24h.den === 20 && r.activation24h.num === 20, r.activation24h);
  ok('quick starts have their own figure', o.quickStart.started === 10 && o.quickStart.activation24h.num === 10 && o.quickStart.activation24h.den === 10, o.quickStart); }
{ const o = report(many(10, () => draft({ at: NOW - 10e3 }))).onboarding; ok('ten drafts seconds old are pending, not drop-offs', o.signUp.pending === 10 && o.signUp.started === 10 && o.signUp.completed === 0 && !Object.keys(o.dropOff).length, o); }
{ const at = SIGNUP_WINDOW_DAYS * D, edge = report(many(10, () => draft({ at: NOW - at - 0.001 * H }))).onboarding, past = report(many(10, () => draft({ at: NOW - at - 0.001 * H - 1 }))).onboarding;
  ok('the window is 7 days from the last step, inclusive', SIGNUP_WINDOW_DAYS === 7 && edge.signUp.pending === 10 && past.signUp.pending === 0 && past.dropOff.draft_saved === 10, [edge, past]);
  const late = report(many(10, () => member({ at: NOW - 9 * D, steps: [['signup', 0], ['draft_saved', 0], ['preview_shown', 72]] }))).onboarding; ok('a later step moves the window', late.signUp.pending === 10, late); }
{ const o = report([...many(10, () => done()), ...many(6, () => member({ guest: true, act: 0.2, steps: [['signup', 30], ['draft_saved', 30.1]] }))]).onboarding;
  ok('a guest who really begins sign-up joins it', o.signUp.started === 16 && o.signUp.completed === 10 && o.dropOff.draft_saved === 6 && o.quickStart.started === 6, o); }
{ const o = report([...many(10, () => done()), ...many(6, () => member({ guest: true, act: 1, steps: [['plan_accepted', 2]] }))]).onboarding; ok('a guest who keeps a plan has not signed up', o.signUp.started === 10 && o.signUp.completed === 10, o); }
{ const o = report([...many(10, () => done()), ...many(6, () => member({ steps: [['signup', 0], ['deferred', 1]] })), ...many(7, () => draft({ state: 'sync-missing' })), ...many(8, () => draft())]).onboarding;
  ok('"decide later" and missing data are shown as themselves', o.signUp.deferred === 6 && o.signUp.syncMissing === 7 && o.dropOff.draft_saved === 8 && !('deferred' in o.dropOff), o); }
/* small groups */
{ const o = report([...many(20, () => done()), ...many(2, () => guest())]).onboarding, s = JSON.stringify(o); ok('two guests cannot be worked out', o.started === 22 && o.signUp.started === null && o.signUp.completed === null && o.quickStart.started === null && !/:(2|20)\b/.test(s), o); }
{ const o = report([...many(20, () => done()), ...many(3, () => draft({ at: NOW - 10e3 }))]).onboarding; ok('three pending drafts cannot be worked out', o.signUp.pending === null && o.signUp.completed === null, o); }
{ const o = report([...many(12, () => done()), ...many(10, () => guest()), ...many(2, () => member({ guest: true, act: 0.2, steps: [['signup', 1], ['onboarding_done', 2]] }))]).onboarding; ok('nor the two who did both', o.quickStart.started === null || o.signUp.started === null, o); }
{ const o = report([...many(20, () => guest()), ...many(2, () => guest({ act: 30 }))]).onboarding; ok('two guests who acted late cannot be worked out', o.quickStart.activation24h.status === 'suppressed', o.quickStart); }
/* maturity and older rows */
{ const o = report(many(10, () => guest({ at: NOW - H }))).onboarding; ok('guests from an hour ago are still pending', o.quickStart.started === 10 && o.quickStart.activation24h.status === 'pending', o.quickStart); }
{ const at = [24, 24 + 1 / 60].map(h => report(many(10, () => guest({ act: h }))).onboarding.quickStart.activation24h.num); ok('the 24-hour edge is unchanged: 24 h 00 counts, 24 h 01 does not', at.join() === '10,0', at); }
{ const old = (o = {}) => ({ start: '2026-11-02', days: [], route: 'physical', onboarded: false, ...o }), o = report([...many(10, () => old({ onboarded: true })), ...many(6, () => old({ droppedAt: 'preview_shown' })), ...many(7, () => old({ droppedAt: 'deferred' }))]).onboarding;
  ok('rows with dates only still read', o.signUp.started === 23 && o.signUp.completed === 10 && o.dropOff.preview_shown === 6 && o.signUp.deferred === 7, o); }
{ const o = report(many(10, () => ({ start: '2026-12-26', days: [], route: 'physical', onboarded: false, droppedAt: 'draft_saved' }))).onboarding; ok('a dated draft two days old is pending', o.signUp.pending === 10, o); }
{ const S = { food: { log: [] }, measure: { milestones: { onboarding_done: NOW - 20 * D, signup: NOW - 20 * D } } }, o = report(many(10, () => cohortMember(S, { now: NOW, tz }))).onboarding; ok('older phones that wrote both at the end count as completed', o.signUp.completed === 10, o); }
{ const r = report(many(10, () => done())); ok('the report says what its window is, as a judgement', /7 days/.test(r.definitions.signUp) && /judgement/i.test(r.definitions.signUp), r.definitions.signUp); }
console.log(bad ? `audit28-signup-report: ${bad} of ${n} FAILED` : `audit28-signup-report: ${n} checks passed`); process.exit(bad ? 1 : 0);
