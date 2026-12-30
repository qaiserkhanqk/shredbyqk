// Ended, cancelled, paused, finished and returning members (audit brief of 28 Dec 2026, part 2). Synthetic records only.
// Reproduced before the fix: an ended membership with a meal today read "active coaching"; a finish with no goal
// evidence read "graduated"; someone who left and signed in again still read "left the service".
import { readFileSync } from 'node:fs';
import * as U from '../js/usage.js';
import * as M from '../js/motivate.js';
import * as FA from '../js/firstaction.js';
import * as OPP from '../js/opportunity.js';
import * as MB from '../js/membership.js';
import * as GR from '../js/goalrecord.js';
import { clientCard, careSummary, outreachHeld } from '../js/dash.js';
import { cohortReport } from '../js/cohort.js';
let n = 0, fails = 0;
const ok = (name, c, x) => { n++; if (!c) { fails++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };
const TZ = process.env.TZ || 'Asia/Dubai', D = 864e5, H = 36e5, NOW = Date.parse('2026-12-28T10:00:00Z');
const meal = at => ({ at, ref: 'egg', kcal: 80, qty: 1 }), base = (x = {}) => ({ profile: {}, sessions: [], food: { log: [] }, measure: { milestones: {}, days: {}, sent: {} }, cloud: {}, ...x });
const st = (S, now = NOW) => U.memberState(S, { now, tz: TZ }).state, facts = (S, now = NOW) => U.memberFacts(S, { now, tz: TZ });
const bill = status => ({ source: 'billing', name: 'Plan', status });
const goal = (S, at, target = 90) => GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 80, target, reps: 5, repMax: 8, units: 'kg', direction: 'up', start: OPP.todayKey(at), deadline: '2027-03-31', tz: TZ, source: 'client' }, at);
const squat = (at, kg) => ({ ex: 'squat', at, kg, reps: 5 });

/* billing */
{
  const S = base({ membership: bill('ended'), food: { log: [meal(NOW - H)] } });
  ok('ended + a meal today: ended', st(S) === 'membership-ended', st(S));
  ok('ended is not churn (the reason is not recorded) and says so', !U.CHURN_STATES.includes('membership-ended') && /not recorded/.test(U.memberState(S, { now: NOW, tz: TZ }).basis));
  ok('ended has its own label', U.REPORT_STATES.includes('membership-ended') && U.REPORT_LABELS['membership-ended'] === 'Membership ended');
  ok('no invitation back after it ended', M.outreachHold(S, NOW) === 'exit');
  ok('cancelled stays cancelled with activity', st({ ...S, membership: bill('cancelled') }) === 'membership-cancelled');
  ok('active membership with a meal: active', st({ ...S, membership: bill('active') }) === 'active-coaching');
  ok('a status with no billing source is not a billing fact', st({ ...S, membership: { status: 'ended' } }) === 'active-coaching');
  for (const late of [null, NOW - 9 * D]) ok('ended stays ended when data is late', st(base({ membership: bill('ended'), cloud: { session: { user: { id: 'u1' } }, lastSyncAt: late } })) === 'membership-ended');
  ok('ended during a chosen break: ended', (() => { const X = base({ membership: bill('ended') }); MB.takeBreak(X, NOW - D); return st(X) === 'membership-ended'; })());
}
/* exit and return */
{
  const left = NOW - 20 * D, S = base({ serviceExit: { at: left }, food: { log: [meal(NOW - 40 * D)] } });
  ok('left: left the service', st(S) === 'service-exit');
  ok('a meal alone does not confirm a return', st({ ...S, food: { log: [meal(NOW - H)] } }) === 'service-exit');
  const back = { ...S, ownerUid: 'u1', cloud: { session: { user: { id: 'u1' } }, lastSyncAt: NOW }, food: { log: [meal(NOW - 40 * D), meal(NOW - H)] } }, before = JSON.stringify(back);
  ok('signed in again and active: the current state', st(back) === 'returning', st(back));
  ok('the exit stays in the history', facts(back).serviceExitAt === left && facts(back).returnedAfterExit === true && back.serviceExit.at === left);
  ok('reading it changes nothing (billing, consent, history)', JSON.stringify(back) === before);
  ok('report and messages agree on the return', M.outreachHold(back, NOW) === null);
  const other = { ...back, cloud: { session: { user: { id: 'u2' } } } };
  ok('another account on the phone is not a return', st(other) === 'service-exit' && M.outreachHold(other, NOW) === 'exit', [st(other), M.outreachHold(other, NOW)]);
  ok('a return does not revive an ended membership', st({ ...back, membership: bill('ended') }) === 'membership-ended' && st({ ...back, membership: bill('cancelled') }) === 'membership-cancelled');
  const g = base({ serviceExit: { at: left }, food: { log: [meal(NOW - H)] } }); goal(g, NOW - 2 * D);
  ok('a newer goal is a return', st(g) !== 'service-exit' && facts(g).returnedAfterExit === true, st(g));
  const old = base({ serviceExit: { at: left } }); goal(old, NOW - 30 * D);
  ok('an older goal is not', st(old) === 'service-exit');
  const soon = base({ serviceExit: { at: left } }); goal(soon, NOW + D);
  ok('a goal dated in the future is not a return', st(soon) === 'service-exit' && M.outreachHold(soon, NOW) === 'exit');
  // Independent review, 29 Dec 2026: signing in used to wipe the exit, even for a refused stranger; signing out afterwards must not undo a real return.
  const stamped = base({ serviceExit: { at: left, returnedAt: NOW - 5 * D } });
  ok('back, then signed out: still back, and the exit is still on record', st(stamped) !== 'service-exit' && facts(stamped).serviceExitAt === left && M.outreachHold(stamped, NOW) === null);
  ok('left again after coming back: left', st(base({ serviceExit: { at: NOW - D } })) === 'service-exit');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('the app never wipes an exit, and only an accepted sign-in marks a return', !/delete S\.serviceExit/.test(app) && /else \{ OPP\.noteReturn\(S, Date\.now\(\)\);/.test(app));
  { const X = base({ serviceExit: { at: left } }); OPP.noteReturn?.(X, NOW); ok('marking a return keeps the exit time', X.serviceExit.at === left && X.serviceExit.returnedAt === NOW); const Y = base(); OPP.noteReturn?.(Y, NOW); ok('nothing to mark without an exit', !Y.serviceExit); }
  ok('no exit: returnedAfterExit is false', facts(base()).returnedAfterExit === false);
  ok('an unknown exit time is not guessed as an exit', st(base({ serviceExit: { at: null }, food: { log: [meal(NOW - H)] } })) === 'active-coaching');
  ok('a stopped programme with no reason recorded is "stopped", never "left"', st(base({ measure: { milestones: { exit: NOW - 3 * D }, days: {}, sent: {} } })) === 'programme-stopped');
}
/* finish and graduation */
{
  const S = base(); goal(S, NOW - 30 * D, 200); S.sessions.push(squat(NOW - 20 * D, 85));
  const r = MB.finishPlan(S, NOW - 5 * D, { goalText: 'Squat 200' });
  ok('finishing keeps a take-home plan', !!r.summary && S.goalNext.summary === r.summary);
  ok('finished without reaching the goal: not graduated', st(S) === 'programme-stopped' && /no goal evidence/.test(U.memberState(S, { now: NOW, tz: TZ }).basis), U.memberState(S, { now: NOW, tz: TZ }));
  ok('finished with no goal at all: not graduated', (() => { const X = base(); MB.finishPlan(X, NOW - 5 * D); return st(X) === 'programme-stopped'; })());
  const G = base(), g = goal(G, NOW - 30 * D); G.sessions.push(squat(NOW - 10 * D, 95));
  MB.finishPlan(G, NOW - 5 * D, { goalId: g.id });
  ok('goal reached, then finished: graduated', st(G) === 'graduated', facts(G));
  const G2 = structuredClone(G); G2.sessions[0].deleted = true;
  ok('the set that reached it was deleted: no longer graduated', st(G2) === 'programme-stopped', st(G2));
  const two = base(), a = goal(two, NOW - 60 * D); two.sessions.push(squat(NOW - 50 * D, 95));
  const b = goal(two, NOW - 30 * D, 200); MB.finishPlan(two, NOW - 5 * D, { goalId: b.id });
  ok('finishing on an unreached goal does not borrow an older one', st(two) === 'programme-stopped', [a.id, b.id, st(two)]);
  const noId = structuredClone(two); noId.goalNext = { choice: 'finish', at: NOW - 5 * D };
  ok('nor when the finish names no goal: the newest one is judged', st(noId) === 'programme-stopped', st(noId));
  const one = structuredClone(G); one.goalNext = { choice: 'finish', at: NOW - 5 * D }; for (const r of one.goalRecords) delete r.next;
  ok('a finish that names no goal, newest goal reached: graduated', st(one) === 'graduated', st(one));
  const ng = structuredClone(G); goal(ng, NOW - 2 * D, 120);
  ok('a new goal after finishing: new goal', st(ng) === 'new-goal', st(ng));
  // The coach's side only knows what the phone sends.
  const card = X => { const care = careSummary(X, NOW); return clientCard({ id: 'c', name: 'A', care, last_seen: new Date(NOW - H).toISOString() }, [], [], [], { now: NOW }); };
  let cg, cs; try { cg = card(G).lifecycle.state; cs = card(S).lifecycle.state; } catch (e) { cg = cs = String(e); }
  ok('coach side: graduated with evidence, stopped without', cg === 'graduated' && cs === 'programme-stopped', [cg, cs]);
}
/* pauses and safety */
{
  const S = base({ food: { log: [meal(NOW - 5 * D)] } }); MB.takeBreak(S, NOW - 2 * D);
  ok('a chosen break: paused', st(S) === 'approved-pause');
  ok('a paused membership: paused, and billing is a separate fact', st(base({ membership: bill('paused') })) === 'approved-pause' && facts(base({ membership: bill('paused') })).pause === null);
  ok('a safety stop is not an exit, a finish or an action', st(base({ opps: {}, sessions: [{ ...squat(NOW - H, 60), workoutId: 'w1' }], opportunities: [{ id: 'o1', at: NOW - H, day: OPP.todayKey(NOW), slot: 'am', status: 'safety-stop', rev: 1, workoutId: 'w1' }] })) === 'inactive-unknown');
  ok('a legacy record with nothing in it: reason unknown', st({}) === 'inactive-unknown');
}
/* coach list and cohort */
{
  const c = s => ({ id: s, lifecycle: { state: s } }), held = outreachHeld([c('membership-ended'), c('membership-cancelled'), c('service-exit'), c('active-coaching')], { now: NOW });
  ok('no inactivity message to someone whose membership ended', held.has('membership-ended') && held.has('membership-cancelled') && held.has('service-exit') && !held.has('active-coaching'));
  const mem = (state, i) => ({ start: '2026-11-02', startAt: Date.UTC(2026, 10, 2, 6) + i, firstActionAt: null, days: [], route: 'physical', onboarded: true, state });
  const rep = cohortReport(Array.from({ length: 12 }, (_, i) => [mem('membership-ended', i), mem('membership-cancelled', i)]).flat(), { now: NOW, minCohort: 10 });
  ok('cohort: ended counted apart from churn', rep.states.byState['membership-ended'] === 12 && rep.states.churn === 12, rep.states);
}
/* a verified run with no linked session */
{
  const at = NOW - 5 * H, run = x => ({ id: 'r1', at, source: 'gps', distM: 5000, movingSec: 1800, elapsedSec: 1850, ...x }), acts = S => FA.eligibleActions(base(S), { now: NOW, tz: TZ });
  const link = x => ({ at, ex: 'run', kind: 'run', guided: true, reps: 0, secs: 1800, km: 5, workoutId: 'r1', setId: 'r1', runId: 'r1', ...x });
  ok('a recorded run with no session counts once', acts({ runs: [run()] }).length === 1 && acts({ runs: [run()] })[0].kind === 'workout', acts({ runs: [run()] }));
  ok('with its session: still once, same key', acts({ runs: [run()], sessions: [link()] }).length === 1 && FA.actionKey(acts({ runs: [run()], sessions: [link()] })[0]) === FA.actionKey(acts({ runs: [run()] })[0]));
  ok('an older session with no run id: once', acts({ runs: [run()], sessions: [link({ runId: undefined, workoutId: undefined, setId: undefined })] }).length === 1);
  ok('ticked in the running plan soon after: once', acts({ runs: [run()], sessions: [link({ at: at + 1850e3 + 10 * 6e4, runId: undefined, workoutId: 'plan:1', setId: 'plan:1' })] }).length === 1);
  ok('the same run arriving twice: once', acts({ runs: [run(), run()] }).length === 1 && acts({ runs: [run(), run({ id: 'r2', at: at + 6e4 })] }).length === 1);
  ok('two separate runs: two', acts({ runs: [run(), run({ id: 'r2', at: at + 3 * H })] }).length === 2);
  ok('its session was deleted: none', acts({ runs: [run()], sessions: [link({ deleted: true })] }).length === 0);
  ok('its workout was deleted or stopped for safety: none', ['deleted', 'safety-stop'].every(status => acts({ runs: [run()], opportunities: [{ id: 'o1', at: at + H, day: OPP.todayKey(at), slot: 'am', status, rev: 1, workoutId: 'r1' }] }).length === 0));
  ok('deleted on two phones at once: still deleted', acts({ runs: [run()], opportunities: [1, 2].map(k => ({ id: 'o1', at: at + k * H, day: OPP.todayKey(at), slot: 'am', status: 'deleted', rev: 1, workoutId: 'r1' })) }).length === 0);
  for (const [k, x] of Object.entries({ 'Apple Health import': { source: 'health' }, 'typed in': { source: 'manual' }, 'no source': { source: undefined }, demo: { demo: true }, deleted: { deleted: true }, 'deleted at': { deletedAt: NOW }, invalid: { invalid: true }, draft: { draft: true }, future: { at: NOW + D }, 'no distance': { distM: 0 }, 'no time': { movingSec: 0 }, 'not a number': { distM: 'x' }, internal: { internal: true } })) ok(`${k}: never counts`, acts({ runs: [run(x)] }).length === 0, acts({ runs: [run(x)] }));
  ok('rubbish in the list is ignored', acts({ runs: [null, 3, {}, run()] }).length === 1);
}
console.log(fails ? `audit28-lifecycle: ${fails} of ${n} failed` : `audit28-lifecycle: ${n} checks passed`); process.exit(fails ? 1 : 0);
