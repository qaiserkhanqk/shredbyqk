// Six-month Twin brief, section 5 and cases 01 and 09 (27 Dec 2026): the six-month plan. Synthetic data only.
import assert from 'node:assert/strict';
import * as P from '../js/lg-six.js';
import * as UI from '../js/lg-six-ui.js';
import { setUrgent } from '../js/exercise-safety.js';
import { lgModel } from '../js/lg-model.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const tz = process.env.TZ || 'Asia/Dubai', DAY = 864e5, at = (k, h = 12) => new Date(`${k}T${String(h).padStart(2, '0')}:00:00`).getTime(), c = (k, z = tz) => ({ now: at(k), tz: z });
const pick = { goal: 'energy', rating: 2 };
const begin = (k, p = pick, S = {}) => { assert.equal(P.start(S, p, c(k)).ok, true); return S; };

t('01: a member with no labs, devices or history can start, and gets one small thing to do', () => {
  const S = begin('2026-01-15'), st = P.status(S, c('2026-01-15')); assert.deepEqual([st.month, st.due, st.nextDue, st.theme], [1, null, '2026-02-15', 'Start a routine']); assert.deepEqual(st.marks, ['now', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']);
  assert.equal(S.lg.six.baseline.value, 2); assert.deepEqual(Object.keys(S), ['lg']); assert.deepEqual(Object.keys(S.lg), ['six']); // no other record is written
  const T = begin('2026-01-15', { goal: 'move' }); assert.equal(T.lg.six.baseline.value, null); assert.equal(P.compare(T, c('2026-02-15')).why, 'start'); assert.equal(P.missing(T, c('2026-02-15'))[0].need, 16);
});
t('a goal is needed, an own goal needs words, and a second start changes nothing', () => {
  assert.equal(P.start({}, { goal: 'x' }, c('2026-01-15')).reason, 'goal'); assert.equal(P.start({}, { goal: 'own', behaviour: 'read' }, c('2026-01-15')).reason, 'own'); assert.equal(P.start({}, { goal: 'own', own: 'Play with my kids' }, c('2026-01-15')).reason, 'behaviour');
  const S = begin('2026-01-15'), was = JSON.stringify(S); assert.equal(P.start(S, { goal: 'move' }, c('2026-03-15')).reason, 'running'); assert.equal(JSON.stringify(S), was);
});
t('09: month ends and leap years', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(i => P.addMonths('2026-08-31', i)), ['2026-09-30', '2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28']);
  assert.equal(P.addMonths('2027-08-31', 6), '2028-02-29'); assert.equal(P.addMonths('2024-02-29', 12), '2025-02-28'); assert.equal(P.addMonths('2026-12-15', 1), '2027-01-15');
  const S = begin('2026-01-31'); assert.equal(P.status(S, c('2026-02-27')).due, null); assert.equal(P.status(S, c('2026-02-28')).due, 1);
});
t('09: a review is asked once, saved once, and reading never writes', () => {
  const S = begin('2026-01-15'), was = JSON.stringify(S); for (let i = 0; i < 5; i++) P.status(S, c('2026-02-15')), P.compare(S, c('2026-02-15')); assert.equal(JSON.stringify(S), was);
  assert.equal(P.review(S, 2, { next: 'keep' }, c('2026-02-15')).reason, 'not-due'); assert.equal(P.review(S, 1, { next: 'fly' }, c('2026-02-15')).reason, 'next'); assert.equal(P.review(S, 1, { next: 'keep', helped: 'time', rating: 3 }, c('2026-02-15')).ok, true);
  const once = JSON.stringify(S); assert.equal(P.review(S, 1, { next: 'pause' }, c('2026-02-16')).already, true); assert.equal(JSON.stringify(S), once); assert.equal(P.status(S, c('2026-02-16')).due, null);
});
t('09: months nobody reviewed are marked, never queued; the first figure stays', () => {
  const S = begin('2026-01-15'), base = JSON.stringify(S.lg.six.baseline), st = P.status(S, c('2026-05-20')); assert.equal(st.due, 4); assert.deepEqual(st.marks, ['missed', 'missed', 'missed', 'now', 'ahead', 'ahead']);
  assert.ok(P.review(S, 4, { next: 'keep' }, c('2026-05-20')).ok); assert.equal(P.status(S, c('2026-05-21')).due, null); assert.equal(JSON.stringify(S.lg.six.baseline), base); assert.equal(S.lg.six.start, '2026-01-15');
});
t('09: a break moves the dates on by its length; nothing is asked during it', () => {
  const S = begin('2026-01-15'); assert.ok(P.pause(S, c('2026-02-01')).ok); assert.equal(P.pause(S, c('2026-02-02')).reason, 'already'); for (const d of ['2026-02-20', '2026-04-01', '2026-12-01']) assert.equal(P.status(S, c(d)).due, null);
  assert.ok(P.resume(S, c('2026-03-03')).ok); assert.equal(P.resume(S, c('2026-03-04')).reason, 'already'); assert.equal(P.status(S, c('2026-03-03')).nextDue, '2026-03-17'); assert.equal(P.status(S, c('2026-03-17')).due, 1); // 30 days later
});
t('09: a changed goal keeps the start, first figure and reviews, and is never compared across measures', () => {
  const S = begin('2026-01-15'); P.review(S, 1, { next: 'keep' }, c('2026-02-15')); const was = JSON.stringify([S.lg.six.start, S.lg.six.baseline, S.lg.six.reviews]); assert.ok(P.changeGoal(S, { goal: 'move' }, c('2026-02-20')).ok);
  assert.equal(JSON.stringify([S.lg.six.start, S.lg.six.baseline, S.lg.six.reviews]), was); assert.equal(P.status(S, c('2026-02-20')).goal.goal, 'move'); assert.equal(P.compare(S, c('2026-03-15')).before.measure, 'steps');
});
t('09: travel: another time zone never repeats a review or ends a break before it began', () => {
  const S = begin('2026-01-15'), now = Date.parse('2026-02-14T22:30:00Z'); assert.equal(P.status(S, { now, tz: 'Asia/Dubai' }).due, 1); assert.equal(P.status(S, { now, tz: 'America/New_York' }).due, null);
  P.review(S, 1, { next: 'keep' }, { now, tz: 'Asia/Dubai' }); assert.equal(P.status(S, { now: now + DAY, tz: 'America/New_York' }).due, null);
  P.pause(S, { now, tz: 'Asia/Dubai' }); P.resume(S, { now: now + 6e4, tz: 'America/New_York' }); const b = S.lg.six.breaks[0]; assert.ok(b.to >= b.from);
});
t('real figures: two windows that do not overlap are compared; too few days are not', () => {
  const S = { food: { steps: {} } }; for (let i = 0; i < 28; i++) S.food.steps[P.addDays('2026-01-15', -i)] = 4000; P.start(S, { goal: 'move' }, c('2026-01-15')); for (let i = 0; i < 20; i++) S.food.steps[P.addDays('2026-02-15', -i)] = 5000;
  const x = P.compare(S, c('2026-02-15')); assert.deepEqual([x.before.value, x.now.value, x.change], [4000, 5000, 1000]); assert.equal(P.compare(S, c('2026-01-30')).change, null);
  const h = UI.seenHTML(x); assert.match(h, /4000/); assert.match(h, /5000/); assert.ok(!/because|caused|improved|thanks to|%/i.test(h));
});
t('six reviews end the plan; a new goal keeps the earlier plan; delete removes all of it and nothing else', () => {
  const S = begin('2026-01-15', pick, { sessions: [{ at: 1 }], lg: { fitLog: [1] } }); for (let i = 1; i <= 6; i++) assert.ok(P.review(S, i, { next: i === 6 ? 'new' : 'keep' }, c(P.addMonths('2026-01-15', i))).ok); assert.equal(S.lg.six.state, 'done'); assert.equal(P.status(S, c('2027-01-01')).due, null);
  assert.ok(P.start(S, { goal: 'strong' }, c('2026-07-20')).ok); assert.equal(S.lg.six.past.length, 1); assert.equal(S.lg.six.past[0].baseline.value, 2); assert.equal(P.remove(S), true); assert.deepEqual(S, { sessions: [{ at: 1 }], lg: { fitLog: [1] } });
});
t('the screen: urgent first, training off waits and never asks for more, no paid or retest prompt', () => {
  UI.reset(); const now = at('2026-02-15'), S = begin('2026-01-15', { goal: 'strong' }, { profile: { age: 40 } }), o = { now, tz, m: lgModel(S, { now, tz }) }, h = UI.html(S, o); assert.match(h, /Month 1/); assert.match(h, /value="more"/); assert.ok(!/buy|price|retest|test again|%/i.test(h));
  const urgent = UI.html(S, { ...o, m: { next: { suppressReassurance: true, why: 'See your result' } } }); assert.match(urgent, /See your result/); assert.ok(!/data-six/.test(urgent));
  setUrgent(S, 'bp', { now }); const off = UI.html(S, { now, tz }); assert.match(off, /Training is off for now/); assert.ok(!/value="more"/.test(off)); assert.ok(!/pressure/i.test(off));
  assert.ok(!/<img/.test(UI.html(begin('2026-01-15', { goal: 'own', own: '<img src=x>', behaviour: '<img src=y>' }), c('2026-01-20'))));
});
t('14: switched off, the plan asks nothing and can still be deleted', () => {
  const S = {}; P.start(S, { goal: 'move' }, { now: Date.parse('2026-12-20T08:00:00Z'), tz: 'Asia/Dubai' }); const off = UI.html(S, { now: Date.parse('2026-12-21T08:00:00Z'), tz: 'Asia/Dubai', on: false });
  assert.match(off, /switched off/); assert.match(off, /data-six="delete"/); assert.ok(!/data-six="(goal|start|review|pause|change)"/.test(off)); assert.ok(!/data-six=/.test(UI.html({}, { now: 0, tz: 'Asia/Dubai', on: false })));
});
console.log(`tw6-six: all ${n} pass`);
