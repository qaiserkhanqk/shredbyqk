// Learned changes are small, explained, reversible, and never above a hold or a declared condition
// (js/learn-guard.js), 23 Dec 2026. Synthetic data only. Run: TZ=Asia/Dubai node tests/learn-guard.test.mjs
import * as LG from '../js/learn-guard.js';
import * as HI from '../js/health-intake.js';
import * as XS from '../js/exercise-safety.js';
import { adjust } from '../js/learn.js';
import { combine } from '../js/personal.js';
import { activityGate } from '../js/activity-gate.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const NOW = Date.parse('2026-12-23T10:00:00+04:00'), DAY = 864e5;
const fresh = () => ({ profile: { age: 30 }, food: { supp: { flags: [] } }, plan: { days: [1, 3, 5], time: '18:00' }, prefs: {} });
// What js/learn.js returns for a person it would push, and one it would ease (its own shapes, from its own rules).
const L = (o = {}) => ({ stage: { id: 'personal' }, recovery: { level: 'good' }, strength: { trend: 4 }, effort: { rir: 3, sets: 8, slowdown: 10 }, rhythm: { kept: 0.95 }, ...o });
const PUSH = adjust(L()), EASE = adjust(L({ recovery: { level: 'low', sleepH: 5.4 }, strength: { trend: -4 } }));
ok('fixture: learn.js pushes with one set', PUSH?.setDelta === 1 && PUSH.load === 1 && /QK has learned/.test(PUSH.note), PUSH);
ok('fixture: learn.js eases by 10% and one set', EASE?.load === 0.9 && EASE.setDelta === -1, EASE);
ok('the sizes are small: never more than 10% or one set', [PUSH, EASE, adjust(L({ stage: { id: 'learning' }, recovery: { level: 'low' } }))].every(a => a.load >= 0.9 && Math.abs(a.setDelta) <= 1));
ok('each change carries its one-line reason', [PUSH, EASE].every(a => a.note.length > 20 && a.note.length < 220));

/* No condition, no hold, switch on: unchanged. */
{ const S = fresh();
  ok('nothing declared: the learned push is used as before', LG.guard(PUSH, S) === PUSH && LG.guard(EASE, S) === EASE && LG.guard(null, S) === null); }

/* A declared condition: no added set by the app itself; an ease stays. */
for (const id of HI.CAUTIOUS.filter(x => x !== 'meds')) {
  const S = fresh(); if (id === 'heart') S.food.supp.flags = ['heart']; /* the older Food-screen tick; not a sign-up chip */ else HI.applyAnswer(S, { ids: [id] }, NOW);
  ok(`${id}: a learned push is dropped, a learned ease stays`, LG.guard(PUSH, S) === null && LG.guard(EASE, S) === EASE);
}
{ const S = fresh(); HI.applyAnswer(S, { meds: 'metformin' }, NOW);
  ok('a regular medicine: the same', LG.guard(PUSH, S) === null && LG.guard(EASE, S) === EASE);
  const J = fresh(); HI.applyAnswer(J, { ids: ['joint'] }, NOW);
  ok('a joint problem alone is handled per exercise, so the push is kept', LG.guard(PUSH, J) === PUSH);
  const N = fresh(); HI.applyAnswer(N, { none: true }, NOW);
  ok('"None": the push is kept', LG.guard(PUSH, N) === PUSH);
  const K = fresh(); HI.skip(K, NOW);
  ok('not answered: the push is kept (the stricter supplement rule covers the unknown)', LG.guard(PUSH, K) === PUSH); }

/* A hold from the one gate: no push. */
{ const S = fresh(); XS.answerSafety(S, ['doctorNo'], NOW, '2026-12-23');
  const held = activityGate(S, { now: NOW, tz: 'Asia/Dubai' }).restricted;
  ok('doctor hold: the gate is restricted and the push is dropped', held === true && LG.guard(PUSH, S, { held }) === null && LG.guard(EASE, S, { held }) === EASE);
  ok('with the push dropped, the day cannot read "one more set"', (combine(LG.guard(PUSH, S, { held })) || { setDelta: 0 }).setDelta === 0); }

/* The member's own switch. */
{ const S = fresh(); S.prefs.learnAdjust = false;
  ok('switch off: no learned push and no learned ease', LG.guard(PUSH, S) === null && LG.guard(EASE, S) === null && !LG.learnOn(S));
  HI.applyAnswer(S, { ids: ['cardiac'] }, NOW);
  ok('switch off but a condition declared: the ease stays (the switch never removes caution)', LG.guard(EASE, S) === EASE && LG.guard(PUSH, S) === null);
  const H = fresh(); H.prefs.learnAdjust = false;
  ok('switch off during a hold: the ease stays', LG.guard(EASE, H, { held: true }) === EASE);
  S.prefs.learnAdjust = true; ok('switch on again: back as before', LG.learnOn(S)); }

/* The training-time offer from their own saved words. */
const rec = (wording, o = {}) => ({ type: 'preference', status: 'active', scope: 'remember', sensitivity: 'everyday', createdAt: NOW - DAY, wording, ...o });
ok('"mornings only" → morning', LG.statedSlot([rec('I can train mornings only')])?.slot === 'am');
ok('"only in the evenings" / "after work" → evening', LG.statedSlot([rec('only in the evenings')])?.slot === 'pm' && LG.statedSlot([rec('I go after work', { type: 'barrier' })])?.slot === 'pm');
ok('a sentence that names both, or neither, changes nothing', LG.statedSlot([rec('mornings only on weekdays, evenings only at weekends')]) === null && LG.statedSlot([rec('I like dumbbells')]) === null);
ok('"just now" items, sensitive items, goals and forgotten items are never read', LG.statedSlot([rec('mornings only', { scope: 'now' }), rec('mornings only', { sensitivity: 'sensitive' }), rec('mornings only', { type: 'goal' }), rec('mornings only', { status: 'forgotten' })]) === null);
{ const S = fresh(), records = [rec('Mornings only, I start work at 9')];
  const o = LG.offer(S, NOW, { records });
  ok('evening plan + "mornings only": one offer, in their words, that changes nothing yet', o?.id === 'time-am' && o.time === '07:00' && /You told QK: "Mornings only/.test(o.why) && /Nothing changes unless you accept/.test(o.why) && S.plan.time === '18:00', o);
  ok('never during a hold', LG.offer(S, NOW, { records, held: true }) === null);
  ok('not when the switch is off', LG.offer({ ...S, prefs: { learnAdjust: false } }, NOW, { records }) === null);
  ok('not when the plan is already in the morning', LG.offer({ ...fresh(), plan: { time: '06:30' } }, NOW, { records }) === null);
  LG.later(S, o, NOW);
  ok('"Not now": quiet for a week', LG.offer(S, NOW + 2 * DAY, { records }) === null && LG.offer(S, NOW + 7 * DAY, { records })?.id === 'time-am');
  LG.later(S, o, NOW + 7 * DAY);
  ok('"Not now" twice: never again', LG.offer(S, NOW + 60 * DAY, { records }) === null);
  const T = fresh(), o2 = LG.offer(T, NOW, { records });
  ok('Accept sets the time and keeps the old one', LG.accept(T, o2, NOW) === '07:00' && T.plan.time === '07:00' && T.prefs.learnOffers['time-am'].prev === '18:00');
  ok('…and it is not offered again', LG.offer(T, NOW + DAY, { records }) === null);
  ok('Undo the same day puts the old time back', LG.undoable(T, NOW + 3600e3)?.time === '07:00' && LG.undo(T, NOW + 3600e3) === true && T.plan.time === '18:00');
  ok('…and the offer stays away after an undo', LG.offer(T, NOW + 30 * DAY, { records }) === null && LG.undoable(T, NOW + 3600e3) === null);
  const U = fresh(); delete U.plan.time; LG.accept(U, LG.offer(U, NOW, { records }), NOW); LG.undo(U, NOW + 1);
  ok('Undo with no earlier time removes the time again', !('time' in U.plan)); }
{ const S = fresh(), modelOffer = { kind: 'time', slot: 'am', time: '07:00', text: 'Your morning sessions get done more often than later ones. Move your usual training time to the morning?', evidence: 'Last 8 weeks: 9 of 10 morning sessions done, 4 of 9 later in the day.' };
  const o = LG.offer(S, NOW, { modelOffer });
  ok('the personal model\'s offer (from their own logs) reaches Home, with its evidence', o?.source === 'logs' && /Last 8 weeks/.test(o.why) && /Nothing changes unless you accept/.test(o.why));
  ok('their own words come before the logs', LG.offer(S, NOW, { modelOffer, records: [rec('evenings only')] }) === null || LG.offer({ ...fresh(), plan: { time: '07:00' } }, NOW, { modelOffer, records: [rec('evenings only')] }).source === 'words');
  ok('logs offer: never during a hold', LG.offer(S, NOW, { modelOffer, held: true }) === null); }

/* Wiring. */
{ const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('every use of learn.adjust in the app goes through the guard', (app.match(/learnMod\.adjust\(/g) || []).length === (app.match(/LGUARD\.guard\(learnMod\.adjust\(learnedNow\(\)\), S, \{ held:/g) || []).length && (app.match(/learnMod\.adjust\(/g) || []).length === 2);
  ok('Home draws the offer', /renderLearnOffer\(\)/.test(app) && /id="learnOffer"/.test(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'))); }
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
ok('no banned words', !BANNED.test(LG.GUARD_NOTE + fs.readFileSync(new URL('../js/learn-offer-ui.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')));
console.log(fail ? `learn-guard: ${fail} of ${pass + fail} FAILED` : `learn-guard: all ${pass} pass`);
process.exit(fail ? 1 : 0);
