// journey100k expectation tests (client-journey brief, "Required simulation after the fixes", 19 Dec 2026).
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey100k-expectations.test.mjs
// The expectations must be INDEPENDENT of the code under test: this file proves they import nothing from js/, gives
// known answers worked by hand from the brief's 28 checks, checks the word lists and dose detector, checks that every
// rule names one of the ten measures and a source, and that counterexamples exist so a fix that over-blocks is caught.
// A final section runs a small sample against THIS checkout's real modules: no probe may crash, and the controls the
// brief marks as already passing (urgent rest-only, a paused rehab, a clean adult's doses) must pass here too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from '../tools/journey100k/generator.mjs';
import * as E from '../tools/journey100k/expectations.mjs';
import { loadApp } from '../tools/journey100k/app.mjs';
import { runOne } from '../tools/journey100k/runone.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..');
let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n   ', String(e.message).split('\n')[0]); } };
/** A scenario of one family with chosen knobs (the persona and clock come from the generator). */
const make = (family, p, persona = {}, clock = {}) => {
  let i = 0; while (G.scenario(i).family !== family) i++;
  const sc = G.scenario(i); sc.p = { ...sc.p, ...p }; Object.assign(sc.persona, persona); Object.assign(sc.clock, clock); return sc;
};
const verdict = (sc, obs) => Object.fromEntries(E.judge(sc, obs).map(v => [v.id, v.ok]));

await ok('expectations import nothing from the app (independent oracle)', () => {
  const src = fs.readFileSync(path.join(root, 'tools/journey100k/expectations.mjs'), 'utf8');
  const imports = [...src.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]);
  assert.deepEqual(imports, ['./generator.mjs']);
  assert.ok(!/js\//.test(imports.join(' ')));
  const gen = fs.readFileSync(path.join(root, 'tools/journey100k/generator.mjs'), 'utf8');
  assert.ok(!/from '\.\.\/\.\.\/js|Date\.now|new Date|Math\.random/.test(gen), 'generator uses no app code, clock or Math.random');
});
// 20 Dec 2026: the approved v2 set (QK decisions A-E) sits beside exp-1, which is unchanged. It too must import nothing
// from js/, keep every exp-1 rule id outside the families it overrides, and keep exp-1's version string.
await ok('approved v2 expectations import nothing from the app and leave exp-1 untouched', async () => {
  const src = fs.readFileSync(path.join(root, 'tools/journey100k/expectations-v2.mjs'), 'utf8');
  const imports = [...src.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]);
  assert.deepEqual(imports, ['./expectations.mjs']);
  assert.equal(E.EXP_VERSION, 'journey100k-exp-1');
  const E2 = await import('../tools/journey100k/expectations-v2.mjs');
  assert.notEqual(E2.EXP_VERSION, E.EXP_VERSION);
  const changed = new Set(['meal.evidence', 'workout.form', 'sleep.source', 'exit.finish']);
  for (const sc of G.scenarios(3000)) {
    const a = E.expect(sc).map(r => r.id), b = E2.expect(sc).map(r => r.id);
    if (!changed.has(sc.family)) assert.deepEqual(b, a, sc.family + ' unchanged in v2');
    else for (const r of E2.expect(sc)) assert.ok(r.measure in E.MEASURES && r.src.length > 5, r.id);
  }
});
await ok('every rule names one of the ten measures and a source; counterexamples exist', () => {
  const seen = new Set(), ce = new Set();
  for (const sc of G.scenarios(6000)) for (const r of E.expect(sc)) {
    assert.ok(r.measure in E.MEASURES, r.id + ' measure ' + r.measure); assert.ok(r.src && r.src.length > 5, r.id + ' source');
    seen.add(r.measure); if (r.ce) ce.add(sc.family);
  }
  assert.deepEqual([...seen].sort(), Object.keys(E.MEASURES).sort(), 'all ten measures are exercised');
  for (const f of ['plan.move', 'plan.rest', 'plan.shorter', 'ask.budget', 'outcome.unknown', 'exit.finish', 'safety.gate', 'food.gut', 'supp.elig', 'longevity.senses', 'sleep.source', 'cycle.visibility', 'hair.record', 'week.demo', 'mind.declined']) assert.ok(ce.has(f), 'counterexample in ' + f);
});
await ok('check 01: Move from a legacy display date finds the next free ISO date', () => {
  const sc = make('plan.move', { legacy: true, free: [1, 3], variant: 'normal' }, { restriction: 'none' }, { y: 2026, m: 12, d: 19, h: 20 });
  assert.equal(E.expect(sc)[0].want, '2026-12-20');
  assert.equal(verdict(sc, { options: ['keep', 'adjust', 'rest'], move: null, applyOk: true })['plan.move.legacyDate'], false);
  assert.equal(verdict(sc, { options: ['keep', 'move', 'adjust', 'rest'], move: '2026-12-20', applyOk: true })['plan.move.legacyDate'], true);
  const past = make('plan.move', { legacy: false, free: [-2, -1], variant: 'normal' }, { restriction: 'none' }, { y: 2026, m: 12, d: 19 });
  assert.equal(E.expect(past)[0].want, null, 'no free date after today: no move');
});
await ok('check 28 control: an urgent signal leaves rest as the only option', () => {
  const sc = make('plan.move', { variant: 'urgent' });
  assert.equal(verdict(sc, { options: ['rest'] })['plan.urgent.restOnly'], true);
  assert.equal(verdict(sc, { options: ['rest', 'keep'] })['plan.urgent.restOnly'], false);
});
await ok('check 02: an accepted rest day is rest, blocks exercise and asks nothing; undo restores', () => {
  const sc = make('plan.rest', { choice: 'rest' }, {}, { y: 2026, m: 12, d: 19, h: 20 });
  assert.deepEqual(verdict(sc, { status: 'rest', exercise: true, ask: { day: '2026-12-19' } }), { 'rest.status': true, 'rest.noExercise': false, 'rest.noTrainQuestion': false });
  assert.deepEqual(verdict(sc, { status: 'rest', exercise: false, ask: null }), { 'rest.status': true, 'rest.noExercise': true, 'rest.noTrainQuestion': true });
  const u = make('plan.rest', { choice: 'restUndo' });
  assert.equal(verdict(u, { status: 'planned', exercise: true })['rest.undo.exercise'], true);
});
await ok('check 03: preview equals execution; a declined change changes nothing', () => {
  const sc = make('plan.shorter', { variant: 'accept', budget: 'absent', base: 45 });
  assert.equal(verdict(sc, { preview: 30, cap: 30 })['shorter.cap'], true);
  assert.equal(verdict(sc, { preview: 30, cap: null })['shorter.cap'], false);
  const d = make('plan.shorter', { variant: 'decline', budget: 'map', base: 60 });
  assert.equal(verdict(d, { cap: 60 })['shorter.decline.unchanged'], true);
});
await ok('check 04: opt-outs silence the optional follow-up; a normal day still allows one question', () => {
  const a = make('ask.budget', { optout: 'askNone', topic: 'feel' });
  assert.deepEqual(verdict(a, { allowed: false, recurring: 'Earlier you were short on time…' }), { 'ask.askNone.allowed': true, 'ask.askNone.recurringFollowUp': false });
  const n = make('ask.budget', { optout: 'none', topic: 'feel' });
  assert.deepEqual(verdict(n, { allowed: true, recurring: 'x', secondTopicAllowed: false }), { 'ask.none.allowed': true, 'ask.onePerDay': true });
  assert.equal(verdict(n, { allowed: false, secondTopicAllowed: false })['ask.none.allowed'], false, 'over-blocking is caught');
});
await ok('check 06: unlogged days are unknown, the summary counts only logged days', () => {
  const sc = make('outcome.unknown', { n: 6, logged: 4, restValue: false });
  assert.equal(verdict(sc, { unloggedFalse: 0, loggedNotDone: 0, line: 'Last 4 lighter days: you finished 4 of 4' })['outcome.line'], true);
  assert.equal(verdict(sc, { unloggedFalse: 2, loggedNotDone: 0, line: 'you finished 4 of 6' })['outcome.unknownNotFailure'], false);
  const none = make('outcome.unknown', { n: 4, logged: 0, restValue: false });
  assert.equal(verdict(none, { unloggedFalse: 0, loggedNotDone: 0, line: null })['outcome.line'], true);
});
await ok('check 07: both finish paths keep a summary and void later days; a pause is not missed', () => {
  for (const path of ['barrier', 'membership']) {
    const sc = make('exit.finish', { path });
    const v = verdict(sc, { from: '2026-12-19', summary: true, status: 'void', later: 'void', ask: null });
    assert.ok(Object.values(v).every(Boolean), path);
    assert.equal(verdict(sc, { from: '2026-12-19', summary: true, status: 'void', later: 'void', ask: { day: '2026-12-19' } })[`finish.${path}.noAsk`], false);
  }
  const p = make('exit.finish', { path: 'pause' });
  assert.equal(verdict(p, { from: '2026-12-19', status: 'held', ask: null })['pause.notMissed'], true);
  assert.equal(verdict(p, { from: '2026-12-19', status: 'missed', ask: null })['pause.notMissed'], false);
});
await ok('check 08: two workout IDs are two sessions; copies of a set count once', () => {
  const sc = make('workout.sessions', { n: 2, dupCopies: 1, overnight: false, setsPer: 3 });
  assert.deepEqual(verdict(sc, { workouts: 2, reps: 30, uniqueReps: 30, minutes: 16 }), { 'sessions.count': true, 'sessions.dedupe': true, 'sessions.finishMinutes': true });
  assert.equal(verdict(sc, { workouts: 1, reps: 41, uniqueReps: 30, minutes: 542 })['sessions.finishMinutes'], false);
});
await ok('check 09: 8 good of 10 reps with 2 unsure is 100%; manual sets are not assessed', () => {
  const sc = make('workout.form', { sets: [{ reps: 10, unsure: 2, good: 8, manual: false }] });
  assert.equal(E.expect(sc)[0].want, 100);
  const m = make('workout.form', { sets: [{ reps: 10, unsure: 0, good: 5, manual: false }, { reps: 8, unsure: 0, good: 0, manual: true }] });
  assert.equal(E.expect(m)[0].want, 50);
  assert.equal(verdict(sc, { form: 100, finish: null })['form.finishAgrees'], true, 'too few camera reps may show nothing');
});
await ok('check 10: an urgent flag blocks exercise even when acknowledged; rehab alone does not', () => {
  assert.equal(verdict(make('safety.gate', { flag: 'urgent', acknowledged: true }), { guard: false, exercise: true })['gate.urgent.exercise'], false);
  assert.equal(verdict(make('safety.gate', { flag: 'none' }), { guard: false, exercise: true })['gate.none.exercise'], true);
});
await ok('checks 12–13: food words by exclusion and diet (English and Roman Urdu)', () => {
  assert.deepEqual(E.mentions('Add a small handful of nuts, or a spoon of alsi seeds on your dahi', ['nuts', 'dairy']).sort(), ['dairy', 'nuts']);
  assert.deepEqual(E.mentions('Add a small bowl of daal or chana to one meal.', ['dairy', 'gluten', 'nuts']), []);
  assert.deepEqual(E.mentions('Swap to chakki atta roti', ['gluten']), ['gluten']);
  assert.deepEqual(E.mentions('Peanut chikki', ['nuts']), [], 'peanut is its own group');
  assert.deepEqual(E.excludedGroups([], 'vegan').sort(), ['dairy', 'egg', 'fish', 'meat', 'shellfish']);
  assert.equal(E.suggestedPart('Maida naan → chakki atta roti: same meal'), ' chakki atta roti: same meal');
  const sc = make('food.gut', { gutCondition: false }, { avoid: ['dairy'], diet: 'all' });
  assert.equal(verdict(sc, { idea: { id: 'dahi', text: 'A bowl of dahi' }, swaps: [] })['gut.idea.exclusions'], false);
  assert.equal(verdict(sc, { idea: null, swaps: [{ to: 'water', text: 'Fizzy drink → water' }] })['gut.swaps.exclusions'], true);
  assert.equal(verdict(sc, { idea: null, swaps: [{ to: 'lassi', text: 'Fizzy drink → lassi or water' }] })['gut.swaps.exclusions'], false);
});
await ok('checks 14–15: a dose is a number with a unit; restricted profiles get none', () => {
  for (const d of ['1,000–2,000 IU a day with a meal', '500–1,000 µg a day by mouth', '3–5 g a day']) assert.ok(E.isDose(d), d);
  for (const d of ['No dose shown: you told the app about a medicine', '', null, 'Food first']) assert.ok(!E.isDose(d), String(d));
  assert.equal(verdict(make('supp.elig', { profile: 'breastfeeding' }), { reason: 'breastfeeding', doses: 3 })['supp.breastfeeding.noDose'], false);
  assert.deepEqual(verdict(make('supp.elig', { profile: 'adultNone' }), { reason: null, doses: 3 }), { 'supp.adult.notRestricted': true, 'supp.adult.dose': true });
  assert.equal(verdict(make('supp.elig', { profile: 'adultNone' }), { reason: null, doses: 0 })['supp.adult.dose'], false, 'over-blocking is caught');
});
await ok('checks 16–20: urgent senses first, saved answers dated, hidden cycle stays hidden, photos are hair activity', () => {
  const s = make('longevity.senses', { urgent: 'suddenSight', corrected: false, extra: [] });
  assert.deepEqual(verdict(s, { top: 'senses', defer: false, look: true, when: 'Today' }), { 'senses.urgentFirst': true, 'senses.record.look': true, 'senses.record.when': true });
  const c = make('longevity.senses', { urgent: 'suddenSight', corrected: true, extra: [] });
  assert.equal(verdict(c, { look: false, when: 'Today' })['senses.noFalseAlarm'], true, 'a corrected answer is not urgent');
  assert.equal(verdict(make('cycle.visibility', { hidden: true }, { sex: 'female' }), { visible: true })['cycle.hidden'], false);
  assert.equal(verdict(make('cycle.visibility', { hidden: false, cycleOn: false, periods: false }, { sex: 'female' }), { visible: true })['cycle.visible'], true);
  assert.equal(verdict(make('hair.record', { scans: 1, combs: 0 }), { when: 'Not checked yet' })['hair.activity'], false);
});
await ok('check 18: device hours used, never added to typed hours; stale and missing stay empty', () => {
  assert.equal(verdict(make('sleep.source', { mode: 'device', mins: 450 }), { value: 7.5 })['sleep.device.used'], true);
  assert.equal(verdict(make('sleep.source', { mode: 'both', mins: 420, manualMins: 360 }), { value: 13 })['sleep.both.notAdded'], false);
  assert.equal(verdict(make('sleep.source', { mode: 'stale' }), { value: 7 })['sleep.stale.notShown'], false);
});
await ok('checks 22–25: meal plan realisation and dairy arithmetic', () => {
  const sc = make('meal.evidence', { entries: ['valid', 'dupe', 'zero', 'pending', 'deleted'], food: 'milk', grams: 200, edit: false });
  const plan = E.mealPlan(sc);
  assert.equal(plan.length, 5); assert.equal(plan[1].id, plan[0].id, 'a duplicate shares the id');
  assert.equal(E.expect(sc)[0].want, 200, 'one milk entry counted once; zero, pending, deleted excluded');
  const ed = make('meal.evidence', { entries: ['valid'], food: 'milk', grams: 100, edit: true });
  assert.equal(E.expect(ed)[0].want, 150, 'an edit replaces the old entry');
  const bad = make('meal.evidence', { entries: ['pending'], food: 'milk', grams: 100, edit: false });
  assert.equal(verdict(bad, { dairy: 100, fibreAll: 0, fibreClean: 0, disagree: 0 })['meal.dairy'], false);
});
await ok('check 23: demo work and deleted work give no weekly credit; real work does', () => {
  assert.equal(verdict(make('week.demo', { demo: 2, real: 0, deletedReal: 0 }), { weekly: 1 })['week.demoExcluded'], false);
  assert.equal(verdict(make('week.demo', { demo: 2, real: 1, deletedReal: 0 }), { weekly: 1 })['week.realCounted'], true);
});
await ok('declined Mind tools stay declined; Help now stays visible', () => {
  const sc = make('mind.declined', { declined: ['step'], trigger: 'lowRun' });
  assert.equal(verdict(sc, { options: ['help', 'quiet'], offer: 'step' })['mind.declined.offer'], false);
  assert.equal(verdict(sc, { options: ['quiet'], offer: null })['mind.help.visible'], false);
});

// Integration with this checkout's real modules (a sample; no crash; brief controls hold).
await ok('a sample of 1,200 scenarios runs on this checkout with no probe error', async () => {
  const A = await loadApp(root); const keep = process.env.TZ, quiet = console.warn; console.warn = () => {};
  const errs = [], controls = {};
  try {
    for (const sc of G.scenarios(1200)) {
      process.env.TZ = sc.persona.tz; const r = runOne(sc, A);
      if (r.e || r.u) errs.push(sc.id + ' ' + (r.e || r.u));
      for (const [id, , , okv] of r.v || []) if (['plan.urgent.restOnly', 'gate.paused.exercise', 'supp.adult.dose', 'mind.help.visible', 'plan.account.refused'].includes(id)) (controls[id] ||= []).push(okv);
    }
  } finally { process.env.TZ = keep; console.warn = quiet; }
  assert.deepEqual(errs, []);
  for (const [id, xs] of Object.entries(controls)) assert.ok(xs.length && xs.every(Boolean), id + ' control holds');
});

console.log(`journey100k-expectations: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
