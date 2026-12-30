// 26 Dec 2026, launch fixes, Team C (audit M04 U03 A06 M06 T20). Synthetic data only.
//   M04: one impact list, asked last, over every rehab phase, range version, class and test.
//   U03: Studio Training's card comes from one decision. A06: no plan page suggests activity under a hold.
//   M06: "no added sets" beats "it felt easy". T20: a decision that cannot be read stops a start.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as RE from '../js/rehab.js';
import * as RR from '../js/rehab-range.js';
import * as SCAN from '../js/rehab-scan-rules.js';
import { CLASS_LEVEL_DOSE } from '../js/rheum.js';
import { LIB } from '../js/library.js';
import { trainCard, sameTrainCard } from '../js/studio-home-model.js';
import { activityGate } from '../js/activity-gate.js';
import * as SC from '../js/scalp.js';
import * as LP from '../js/longevity-plan.js';
import { heartPlan } from '../js/heartplan.js';
import { gutPlan } from '../js/gut.js';
import { skinPlan } from '../js/skincare.js';
import * as MF from '../js/musclefeel.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const slice = (from, to) => { const i = app.indexOf(from); assert.ok(i >= 0, from); return app.slice(i, app.indexOf(to, i)); };
let n = 0; const t = (name, fn) => { fn(); n++; };
const NOW = new Date(2026, 11, 26, 10).getTime(), conds = Object.values(RE.COND);

/* ---------- M04 ---------- */
t('no impact limit: no phase, range version, flare day or class keeps an impact exercise; without it nothing changes', () => {
  let phases = 0, held = 0;
  for (const c of conds) c.phases.forEach((ph, i) => {
    phases++;
    for (const flare of [false, true]) for (const tests of [[], (c.tests || []).map(test => ({ test, value: 1, L: 1, R: 1, at: NOW, method: 'tape' }))]) {
      const list = RE.phaseExercises(c, i, { noImpact: true, phase: i, tests }, { flare }), last = RE.withoutImpact(RR.adaptExercises(list, RR.rangeProfile(c, tests, {})).list, true);
      assert.deepEqual([...list, ...last].filter(([id]) => RE.isImpact(id)).map(x => x[0]), [], `${c.id} ${i + 1}`);
    }
    const had = ph.exercises.some(([id]) => RE.isImpact(id)); if (had) { held++; assert.equal(RE.runHeld(c, i, { noImpact: true }), true, `${c.id} ${i + 1} says why`); }
    const pl = { runAllowed: true, phase: i }; if (!RE.classState?.(c, pl)) assert.equal(RE.phaseExercises(c, i, pl).filter(([id]) => RE.isImpact(id)).length, RE.phaseExercises(c, i, { ...pl, noImpact: false }).filter(([id]) => RE.isImpact(id)).length);
  });
  assert.ok(phases > 150 && held > 20, `${phases} ${held}`); assert.ok(CLASS_LEVEL_DOSE);
});
t('patellar tendon phases 3 and 4: the jump squat goes under the limit and is there without it', () => {
  for (const i of [2, 3]) { const ids = p => RE.phaseExercises(RE.COND.patellarTendon, i, { phase: i, ...p }).map(x => x[0]); assert.ok(ids({}).includes('jumpSquat')); assert.ok(!ids({ noImpact: true }).includes('jumpSquat')); assert.ok(ids({ noImpact: true }).includes('squat') || ids({ noImpact: true }).length); }
});
t('one list: every running and jumping group id counts, and a swap that lands on impact is caught last', () => {
  for (const id of [...SCAN.GROUPS.running, ...SCAN.GROUPS.jumping]) { assert.ok(RE.isImpact(id), id); assert.ok(LIB[id], id); }
  assert.deepEqual(RE.withoutImpact([['calfRaise', '3×10'], ['pogoJumps', '3×10']], true), [['calfRaise', '3×10']]);
  assert.match(slice('function rehabRows(', '\n}'), /rng\.list = pregRows\(withoutImpact\(lim\.rows, noImpactNow\(\)\)\)/ /* 29 Dec 2026: the pregnancy limits come after it and only take rows away */);
});
t('hop and landing checks close in every phase under the limit; other checks stay', () => {
  for (const c of conds) for (let phase = 0; phase < c.phases.length; phase++) for (const id of ['hop', 'hopTriple', 'sideHop', 'landingFPPA']) assert.equal(RE.testGate(c, id, { phase, noImpact: true, startedAt: 0 }).ok, false);
  assert.equal(RE.testGate(RE.COND.ankleSprain, 'hop', { phase: 2, startedAt: 0 }).ok, true);
  assert.equal(RE.testGate(RE.COND.ankleSprain, 'ankleDorsiflexion', { phase: 2, noImpact: true, startedAt: 0 }).ok, true);
  assert.equal(Function('condNow', 'console', slice('const noImpactNow =', '\n') + ';return noImpactNow()')(() => { throw Error('x'); }, { warn() {} }), true); // not readable = left out
});

/* ---------- U03 ---------- */
const HARD = ['unchecked', 'doctor', 'safety-stop', 'medical', 'warning', 'ill'], card = (kind, may = { ok: true }) => trainCard({ step: { kind, title: 'T', sub: 'S', eyebrow: 'E' }, may, hard: HARD });
t('a training day shows sets; a rest or held day never does, and the label is what opens', () => {
  for (const k of ['workout', 'continue', 'rehab', 'reviewDay']) assert.equal(card(k).kind, 'sets', k);
  assert.deepEqual([card('restTrain').kind, card('restTrain').label, card('restTrain').act, card('restTrain').alt], ['rest', 'Train anyway', 'train', null]); // 28 Dec 2026, deliberate: no calm session on Training
  assert.deepEqual([card('hold').kind, card('hold').label, card('hold').act], ['held', '', ''] /* 28 Dec 2026, deliberate (QK: training is just for training): a held day offers no calm session here, and still no way into training */);
  for (const reason of HARD) for (const k of ['workout', 'continue', 'restTrain', 'rehab', 'reviewDay']) { const c = card(k, { ok: false, reason, text: 'why' }); assert.equal(c.kind, 'held', reason + k); assert.notEqual(c.act, 'train'); }
  for (const c of [trainCard(), trainCard({}), card('workout', null), card('workout', { ok: false, reason: 'unknown' })]) { assert.equal(c.kind, 'held'); assert.equal(c.act, ''); }
  assert.equal(card('workout', { ok: false, reason: 'recover' }).kind, 'sets'); // a poor check-in is an offer, not a hold
});
t('a card that no longer fits is not the same card', () => {
  assert.ok(sameTrainCard(card('workout'), card('continue'))); assert.ok(!sameTrainCard(card('workout'), card('hold'))); assert.ok(!sameTrainCard(card('restTrain'), card('hold'))); assert.ok(!sameTrainCard(card('workout'), null));
});
t('Studio starts training itself, never through a button that may say "Calm now"', () => {
  const line = app.split('\n').find(l => /^\s+startTraining: /.test(l)); assert.ok(!/hwStart/.test(line)); assert.match(line, /resumeWorkout\(\) : openOverview\(\)/);
  const home = readFileSync(new URL('../js/studio-home.js', import.meta.url), 'utf8'); assert.match(home, /if \(!M\.sameTrainCard\(card, now\)\)/);
});

/* ---------- A06 ---------- */
const hold = { profile: { age: 30, exSafety: { exertional: true } }, lg: { exertionalSymptom: true } }, free = { profile: { age: 30 } }, g = S => activityGate(S, { now: NOW });
const ACT = /brisk|30-minute walk|normal training|10-minute walk|moderate activity|harder intervals|Strength training twice|Exercise most days|training light today/i;
t('scalp plan: no walk or training card under a hold or with no answer; massage and breathing stay; it returns when the hold ends', () => {
  const plan = gate => SC.scalpPlan({ ratings: {} }, { concerns: ['shedding'] }, { minor: false, gate });
  for (const gate of [undefined, null, {}, g(hold), { exercise: false, text: 'Rest today.' }]) { const p = plan(gate), h = LP.planHTML(p, { id: 'sp' }); assert.ok(!ACT.test(h)); assert.ok(p.moves.some(x => x.id === 'massage') && p.moves.some(x => x.id === 'breath')); }
  assert.ok(LP.planHTML(plan(g(hold))).includes(g(hold).text.slice(0, 30)));
  assert.match(LP.planHTML(plan(g(free))), /brisk 30-minute walk/);
});
t('the heart, gut and skin plans follow the same answer', () => {
  for (const p of [heartPlan({}), heartPlan({ hrvStatus: 'low' }), heartPlan({}, { minor: true }), gutPlan({}), skinPlan()]) {
    assert.ok(!ACT.test(LP.planHTML(LP.holdActivity(p, g(hold))))); assert.ok(!ACT.test(LP.planHTML(LP.holdActivity(p, null)))); assert.equal(LP.holdActivity(p, g(free)), p);
    assert.deepEqual(LP.holdActivity(p, null).doctor, p.doctor);
  }
  for (const f of ['scalp-ui', 'vitals', 'gut-ui', 'skincheck-ui']) assert.match(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), /\.gate\?\.\(\) \?\? null/, f);
});

/* ---------- M06 ---------- */
t('no added sets: "easy" adds nothing and says so; "too much" still takes sets off', () => {
  const items = [['bench', 4, '6-8'], ['row', 3, '10']], lib = { bench: { muscles: ['Chest'] }, row: { muscles: ['Back'] } };
  assert.deepEqual(MF.applyAdjust(items, { Chest: 2, Back: -1 }, lib, { noAdd: true }).items.map(x => x[1]), [4, 2]);
  assert.deepEqual(MF.applyAdjust(items, { Chest: 2, Back: -1 }, lib).items.map(x => x[1]), [6, 2]);
  assert.match(MF.feelLine('Chest', 2, { noAdd: true }), /No sets are added/); assert.match(MF.feelLine('Chest', 2), /\+2 sets/); assert.match(MF.feelLine('Back', -1, { noAdd: true }), /1 set fewer/);
  const f = (cond, rehab) => Function('condNow', 'TG', 'S', 'rehabLightNow', 'openWarning', 'console', slice('const noAddNow =', '\n') + ';return noAddNow()')(cond, { rehabAdjust: rehab }, {}, () => null, () => null, { warn() {} });
  assert.equal(f(() => ({ noAdd: true }), () => null), true); assert.equal(f(() => ({}), () => ({ noAdd: true })), true); assert.equal(f(() => ({}), () => null), false); assert.equal(f(() => { throw Error('x'); }, () => null), true);
  assert.match(slice('function dayItemsRaw()', '\n}'), /LIB, \{ noAdd \}\)/);
});

/* ---------- T20 ---------- */
t('an answer that is missing, malformed or failed stops the start; a chosen rest does not', () => {
  const src = slice('function hardStopGuard(', 'function openOverview()'), run = may => { const said = []; return [Function('DEC', 'toast', src + ';return hardStopGuard();')({ mayDo: () => may }, x => said.push(x)), said[0]]; };
  for (const bad of [null, undefined, {}, { ok: false }, { ok: 'yes' }, { ok: false, reason: 'unknown' }, { ok: false, reason: 7 }]) { const [s, said] = run(bad); assert.equal(s, true, JSON.stringify(bad)); assert.match(said, /could not be read/); }
  for (const reason of HARD) assert.equal(run({ ok: false, reason, text: 'x' })[0], true);
  for (const reason of ['rest', 'recover', 'pause', 'finished']) assert.equal(run({ ok: false, reason })[0], false, reason);
  assert.equal(run({ ok: true })[0], false);
});
t('the full guard (workout, camera, voice-guided set, resume) stops when the activity gate itself fails', () => {
  const src = slice('function holdGuard()', 'function openOverview()'), run = (gate, may) => Function('todayAdjust', 'gateNow', 'DEC', 'toast', 'renderNext', 'painCheckGuard', src + ';return holdGuard();')(() => null, gate, { mayDo: () => may }, () => {}, () => {}, () => false); // 27 Dec 2026: nobody in these cases has open pain questions (those: tests/pain-check.test.mjs)
  assert.equal(run(() => null, { ok: true }), true); assert.equal(run(() => { throw Error('x'); }, { ok: true }), true); assert.equal(run(() => ({}), { ok: true }), true);
  assert.equal(run(() => ({ reasons: [] }), { ok: false, reason: 'unknown' }), true); assert.equal(run(() => ({ reasons: ['doctor'], reason: 'doctor', text: 'x' }), { ok: true }), true);
  assert.equal(run(() => ({ reasons: ['rest'], reason: 'rest' }), { ok: false, reason: 'rest' }), false); assert.equal(run(() => ({ reasons: [] }), { ok: true }), false);
});
console.log(`lf-training-safety: ${n} checks passed`);
