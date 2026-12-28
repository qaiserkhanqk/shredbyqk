// Plan acceptance and quick start, pure parts (owner's brief §1C and quick_start, 17 Dec 2026).
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/plan-acceptance.test.mjs
import * as D from '../js/signup-draft.js';
import * as QS from '../js/quickstart.js';
import { quickStart, meaningfulDays, milestone, QUICK_KINDS } from '../js/usage.js';
import { validRecord, dayEvidence, keyOf } from '../js/evidence.js';
import { plan as goalsPlan } from '../js/goals.js';
import { keep } from '../js/lifelog.js';
let n = 0, fails = 0;
const ok = (c, m, d = '') => { if (c) n++; else { fails++; console.log('FAIL', m, d ? JSON.stringify(d) : ''); } };
const T = Date.parse('2026-12-17T10:00:00+04:00');

/* ---------- Commit: every refusal is a refusal, and says which ---------- */
const route = (id, answers = {}) => { let d = D.chooseRoute(D.blankDraft('dev-a', T), id, { now: T }); for (const [k, v] of Object.entries(answers)) d = D.setAnswer(d, 'plan', k, v, { now: T }); return d; };
const full = { physical: { goal: 'recomp' }, sport: { sport: 'padel', role: 'left' }, hybrid: { activeDays: 5 }, rehab: { injuryArea: 'Knee' }, wellbeing: {} };
for (const id of ['physical', 'sport', 'hybrid', 'rehab', 'wellbeing']) {
  const d = route(id, full[id]), c = D.commit(d, { rev: d.rev, route: id }, { owner: 'dev-a', now: T });
  ok(c.ok && !c.already && c.accepted.route === id, `${id}: a complete route commits once`, c);
}
ok(D.missingForPreview(route('wellbeing')).length === 0, 'wellbeing: the priority is optional (the review has its own first step)');
for (const [id, screen] of [['physical', 'obGoal'], ['sport', 'obSport'], ['hybrid', 'obHybridQ'], ['rehab', 'obInjury']]) {
  const d = route(id), c = D.commit(d, { rev: d.rev, route: id }, { owner: 'dev-a' });
  ok(!c.ok && c.reason === 'incomplete' && c.missing.length === 1 && D.firstMissingScreen(d) === screen, `${id}: incomplete goes back to its first missing answer (${screen})`, c);
}
const none = D.blankDraft('dev-a', T);
ok(D.commit(none, { rev: none.rev, route: null }, { owner: 'dev-a' }).reason === 'incomplete' && D.firstMissingScreen(none) === 'obRoute', 'no route chosen: back to the route question');
const phys = route('physical', full.physical);
ok(D.commit(phys, { rev: phys.rev, route: 'physical' }, { owner: null }).reason === 'owner', 'no current owner is never a match');
ok(D.commit(phys, { rev: phys.rev, route: 'physical' }, { owner: 'dev-b' }).reason === 'owner', 'a different owner cannot accept');
ok(D.commit(phys, { rev: phys.rev, route: 'sport' }, { owner: 'dev-a' }).reason === 'stale', 'a preview built for another route is stale');
ok(D.commit(phys, undefined, { owner: 'dev-a' }).reason === 'stale', 'no preview at all is stale, never accepted');
ok(D.commit(phys, { rev: phys.rev, route: 'physical' }, { owner: 'dev-a', liveWorkout: true }).reason === 'live-workout', 'a live workout blocks acceptance');
// Changing route after the preview: the old preview cannot be accepted, and the new route's missing answer is named.
const changed = D.chooseRoute(phys, 'sport', { now: T + 1 });
const cr = D.commit(changed, { rev: phys.rev, route: 'physical' }, { owner: 'dev-a' });
ok(cr.reason === 'stale' && D.firstMissingScreen(changed) === 'obSport', 'route changed after the preview: stale, and sport is the missing answer', cr);
// Double tap / restart after acceptance: the same acceptance, never a second plan.
const c1 = D.commit(phys, { rev: phys.rev, route: 'physical' }, { owner: 'dev-a', now: T + 5 });
const c2 = D.commit(c1.draft, { rev: phys.rev, route: 'physical' }, { owner: 'dev-a', now: T + 9 });
ok(c2.ok && c2.already && c2.accepted.at === T + 5, 'a second tap returns the first acceptance');
ok(D.loadDraft(JSON.stringify(c1.draft), 'dev-a').accepted.rev === phys.rev, 'the accepted draft survives a restart for the same owner');
ok(D.loadDraft(JSON.stringify(c1.draft), 'dev-b') === null, '…and is never shown to another owner');

/* ---------- Decide later never creates a plan ---------- */
const later = D.defer(phys, { now: T + 3 });
ok(later.deferred === T + 3 && later.accepted === null && later.rev === phys.rev, 'Decide later keeps the draft, unaccepted, same answers');
ok(D.defer(c1.draft, { now: T + 7 }) === c1.draft, 'Decide later after acceptance changes nothing');
ok(D.defer(null) === null, 'Decide later with no draft is a no-op');
const resumed = D.commit(later, { rev: later.rev, route: 'physical' }, { owner: 'dev-a', now: T + 8 });
ok(resumed.ok && !resumed.already, 'a deferred draft can still be accepted later, once');

/* ---------- quick_start: one shared record, choosing is not doing ---------- */
ok(QUICK_KINDS.join() === 'strength,move,quiet,meal', 'quick start kinds: strength, easy movement, quiet break, meal shortcut');
{
  const S = { sessions: [], calm: [], food: { log: [] }, program: { id: 'fullBody', start: T - 30 * 864e5 } }; // already has a programme
  ok(quickStart(S, 'strength', T) === true && S.measure.milestones.quick_start === T, 'someone with a programme: quick_start is recorded');
  ok(quickStart(S, 'strength', T + 1) === false && S.measure.milestones.quick_start === T, 'the same kind again is not counted twice');
  for (const k of ['move', 'quiet', 'meal']) ok(quickStart(S, k, T + 2) === true, `${k}: its first use is kept`);
  ok(S.measure.milestones.quick_start === T && Object.keys(S.measure.quickStart).length === 4, 'the milestone stays at the first quick start');
  ok(quickStart(S, 'dance', T) === false, 'unknown kinds are refused');
  ok(meaningfulDays(S, { now: T + 10 }).length === 0 && !S.measure.milestones.first_action && !S.sessions.length && !S.calm.length, 'a quick-start choice is not a session, an active day or a first action');
  ok(milestone(S, 'quick_start', T + 99) === false, 'the strength callback cannot record a second quick_start');
}

/* ---------- Quiet break: the chosen length is this session's ---------- */
ok(QS.card({ intent: 'quiet', mins: 5 }).minutes === 5, 'quiet break, 5 minutes: the breathing runs 5 minutes');
ok(QS.card({ intent: 'quiet', mins: 20 }).minutes === 10, 'quiet break, 20 minutes: breathing is capped at 10 minutes');
ok(QS.card({ intent: 'quiet' }).minutes === 5, 'quiet break with no time: 5 minutes');
ok(QS.card({ intent: 'move', mins: 20 }).minutes === 20 && QS.card({ intent: 'move', mins: 20 }).start === 'walk', 'easy movement carries its minutes to the activity');

/* ---------- Easy movement: duration, restrictions, sensors, and no win for a cancelled timer ---------- */
const m = QS.moveSession({ intent: 'move', mins: 20 }, { limitation: 'Knee', pain: ['Lower back'], sensors: 'declined' });
ok(m.minutes === 20 && m.seconds === 1200, 'the chosen 20 minutes reach the timer', m);
ok(m.limits.join() === 'knee,lower back' && /Go easy on your knee and lower back/.test(m.notes.join(' ')), 'the limitation and sore area travel with it', m.notes);
ok(m.counting === 'timer' && /Step counting is off, so the timer counts your minutes/.test(m.sensorLine), 'sensors declined: the manual timer is the way to do it', m.sensorLine);
ok(QS.moveSession({ intent: 'move' }, { sensors: 'granted' }).counting === 'steps', 'sensors allowed: steps are counted too');
ok(QS.moveSession({ intent: 'move' }, { sensors: 'ask' }).sensorLine.includes('or just use the timer'), 'sensors not asked yet: both offered');
ok(/health hold/.test(QS.moveSession({ intent: 'move', mins: 10 }, { hold: true }).notes.join(' ')), 'a health hold says keep it gentle');
ok(QS.moveSession(null).minutes === 10 && QS.moveSession(null).notes.length === 0, 'no choice: 10 minutes, nothing invented about limits');
ok(QS.moveRecord(m, { startedAt: T, endedAt: T + 60e3 }) === null, 'stopped after a minute of 20: nothing recorded');
ok(QS.moveRecord(m, { startedAt: T, endedAt: T + 1199e3 })?.minutes === 20, 'run to the end (within a second): recorded with its minutes');
ok(QS.moveRecord(m, { startedAt: T, endedAt: T + 1200e3 }).limits.join() === 'knee,lower back', '…and its restrictions');
ok(QS.moveRecord(null, { startedAt: T, endedAt: T + 1e9 }) === null && QS.moveRecord(m, {}) === null, 'no session or no times: nothing');

/* ---------- A stopped calm timer earns no win ---------- */
{
  const S = { calm: [{ at: T, goal: 'stress', minutes: 0.4, planned: 5, early: true, aborted: true }], sessions: [], food: { log: [] }, profile: { also: ['mind'], goal: 'muscle' } };
  ok(!validRecord(S.calm[0], T + 60e3), 'a stopped calm session is not a valid record');
  ok(dayEvidence(S, keyOf(T), { now: T + 60e3 }).mind.met === false, '…so the Mind win is not met');
  ok(meaningfulDays(S, { now: T + 60e3 }).length === 0, '…and it is not an active day');
  ok(goalsPlan(S.profile, S, T + 60e3).today.find(t => t.id === 'mind')?.done === false, '…and the extra Mind goal is not ticked');
  const added = keep(S, { now: T + 60e3 });
  ok(!added.some(w => /calm/i.test(w.id || '')), '…and no "First calm session" win', added);
  S.calm.push({ at: T + 600e3, goal: 'stress', minutes: 5.2, planned: 5, early: false });
  ok(dayEvidence(S, keyOf(T), { now: T + 700e3 }).mind.met === true && goalsPlan(S.profile, S, T + 700e3).today.find(t => t.id === 'mind').done === true, 'a finished 5 minutes does count');
}
// House words.
const words = [JSON.stringify(QS.moveSession({ intent: 'move', mins: 10 }, { limitation: 'Knee', hold: true, sensors: 'declined' })), JSON.stringify(D.MISSING_SCREEN)].join(' ').toLowerCase();
for (const w of ['accurate', 'validated', 'diagnos', 'treat', 'cure', 'unlock', 'elevate']) ok(!words.includes(w), `wording: no "${w}"`);

console.log(fails ? `plan-acceptance: ${fails} failed, ${n} passed` : `plan-acceptance: all ${n} pass`);
process.exit(fails ? 1 : 0);
