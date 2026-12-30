// Hungry days around a period: food waits at the everyday level, then the usual plan comes back (29 Dec 2026). Made-up data.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { estimateNext } from '../js/cycle/predict.js';
import { foodHold, HOLD } from '../js/cycle/foodhold.js';
import * as NT from '../js/nutrition-targets.js';
import * as N from '../js/nutrition.js';
import { contributions } from '../js/twin-adapters.js';
import { collect } from '../js/twin-coord.js';
import { readSignals } from '../js/signals.js';
import { note } from '../js/diet-phase.js';
import { addDays, today as todayOf } from '../js/cycle/dates.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const T = todayOf(), ago = k => addDays(T, -k);
const woman = (starts, logs = {}) => { const s = M.blankState('t'); M.giveConsent(s, `${ago(400)}T00:00:00.000Z`); for (const c of ['cravings', 'appetite']) M.setCategory(s, c, true); for (const d of [...starts].sort()) M.logPeriodStart(s, d, { today: T }); for (const [d, v] of Object.entries(logs)) M.logDay(s, d, v, { today: T }); return s; };
const hold = (s, o = {}) => foodHold(s, T, { est: estimateNext(s, T), ...o }), HUNGRY = { cravings: 'strong' };

// Before a period: 28-day cycles, day 25 today.
const pre = [ago(108), ago(80), ago(52), ago(24)];
{ const h = hold(woman(pre, { [T]: HUNGRY })); eq(h.from, T); ok(h.until > T && h.days <= HOLD.MAX_DAYS, 'held through the coming period, two weeks at most'); }
eq(hold(woman(pre)), null, 'dates alone never change her food'); eq(hold(woman(pre, { [T]: { cravings: 'some' } })), null, 'mild cravings do not either');
ok(hold(woman(pre, { [T]: { appetite: 'more' } })), 'hungrier than usual counts'); ok(hold(woman(pre), { also: [T] }), 'so does the mood check-in'); ok(hold(woman(pre, { [ago(1)]: HUNGRY })), 'still held the day after');
// 14 days in one cycle at most: hungry every day, the period five days late.
{ let held = 0; const st = ago(33), all = Object.fromEntries(Array.from({ length: 40 }, (_, k) => [addDays(st, k), HUNGRY]));
  for (let k = 0; k < 34; k++) { const day = addDays(st, k), s = M.blankState('t'); M.giveConsent(s, `${ago(400)}T00:00:00.000Z`); M.setCategory(s, 'cravings', true);
    for (const x of [addDays(st, -84), addDays(st, -56), addDays(st, -28), st]) M.logPeriodStart(s, x, { today: day }); for (const d of Object.keys(all)) if (d <= day && d > addDays(st, 7)) M.logDay(s, d, HUNGRY, { today: day });
    if (k > 7 && foodHold(s, day, { est: estimateNext(s, day) })) held++; } ok(held > 0 && held <= 7, `before a period: ${held} days`); }
eq(hold(woman(pre, { [T]: HUNGRY }), { est: null }), null, 'no estimate shown for her: only during a period');
// Mid-cycle: the usual kind line, no change to calories.
eq(hold(woman([ago(96), ago(68), ago(40), ago(12)], { [T]: HUNGRY })), null);
// During a period, and after it.
{ const s = woman([ago(86), ago(58), ago(30), ago(2)], { [T]: HUNGRY }); eq(hold(s).until, addDays(ago(2), 6)); M.logPeriodEnd(s, s.periods.at(-1).id, T, { today: T }); eq(hold(s).until, T, 'her logged end is the last day'); }
eq(hold(woman([ago(92), ago(64), ago(36), ago(8)], { [ago(6)]: HUNGRY })), null, 'over: her usual plan is back');
ok(hold(woman([ago(86), ago(58), ago(30), ago(2)], { [ago(5)]: HUNGRY })), 'hungry before it, still held in it');
for (const k of ['pregnant', 'postpartum']) { const s = woman(pre, { [T]: HUNGRY }); M.setSituation(s, k, true); eq(hold(s), null, k); } eq(hold(woman(pre, { [T]: HUNGRY }), { paused: true }), null);

// Her permission: named, asked once, withdrawable.
{ const s = woman(pre); eq(M.linkUse(s), 'new'); M.setPlanPermission(s, true); eq(M.linkUse(s), 'new', 'the older yes does not cover it'); M.setLinkUse(s, true); eq(M.linkUse(s), 'yes'); M.setLinkUse(s, false); eq(M.linkUse(s), 'no'); }

// Food: maintenance on these days, then exactly the same plan as before.
const p = { sex: 'female', age: 32, weightKg: 74, heightCm: 165, activity: 'moderate', goal: 'lose', dietGoal: 'lose', trainingDays: 3 };
const before = N.targets(p); NT.setHungerHold(addDays(T, 3)); const during = N.targets(p);
eq(N.deficitHeld(p), 'hunger'); ok(during.kcal > before.kcal && Math.abs(during.kcal - during.tdee) <= 25, `${before.kcal} to ${during.kcal}, everyday ${during.tdee}`); eq(during.held, 'hunger'); ok(/comes back by itself/.test(during.heldWhy));
eq(N.deficitHeld({ ...p, sex: 'male' }), null); eq(N.deficitHeld({ ...p, dietGoal: 'maintain', goal: 'maintain' }) === null || N.targets({ ...p, dietGoal: 'maintain', goal: 'maintain' }).kcal >= before.kcal, true);
{ const A = { goalSeen: 'lose', dietFrom: 1, cutStart: 1 }; note({ profile: p, adapt: A, now: Date.now() }); eq(A.cutHeld, undefined, 'the diet weeks keep counting'); }
{ const S = { profile: p, food: { cycleOn: true, periods: [Date.now() - 6 * 864e5], log: [], weights: [] }, sessions: [], readiness: [] }; eq(readSignals(S).cycle.inWindow, true, 'the weekly check-in does not cut in these days'); NT.setHungerHold(null); eq(readSignals(S).cycle.inWindow, false); }
// Faults found by the independent check, 29 Dec 2026: it only ever adds food.
for (const q of [{ dietGoal: 'gain', goal: 'gain', ownTargets: { kcal: 2700, protein: 130 } }, { dietGoal: 'maintain', goal: 'maintain', ownTargets: { kcal: 2600 } }, { dietGoal: 'gain', goal: 'gain', gainPace: 'steady' }, { ownTargets: { kcal: 2600 } }, { ownTargets: { kcal: 1700, protein: 140 } }, { kcalAdjust: -200 }, { kcalAdjust: 300 }, {}]) {
  const x = { ...p, ...q }; NT.setHungerHold(null); const a = N.targets(x); NT.setHungerHold(addDays(T, 3)); const b = N.targets(x);
  ok(b.kcal >= a.kcal && b.protein >= a.protein, `${JSON.stringify(q)}: ${a.kcal}/${a.protein} to ${b.kcal}/${b.protein}`); if (x.dietGoal !== 'lose') eq(b, a, 'not cutting: nothing changes');
  NT.setHungerHold(null); eq(N.targets(x), a, 'and the same numbers afterwards');
}
{ let hers = true; NT.setHungerHold(addDays(T, 3), () => hers); eq(N.deficitHeld(p), 'hunger'); hers = false; eq(N.deficitHeld(p), null, 'never passes to another account'); }
NT.setHungerHold(ago(1)); eq(N.deficitHeld(p), null, 'it ends by itself'); eq(N.targets(p).kcal, before.kcal, 'the same plan again: nothing made up for'); NT.setHungerHold('x'); eq(NT.hungerUntilNow(), null);

// The Twin: two plain facts, no date, no symptom.
const now = Date.now(), ask = cycle => { const c = contributions({ now, member: 'm', cycle }); return collect(c, { subject: 'm', now, permission: { on: false, cats: {} } }).accepted.filter(x => x.dept === 'cycle'); };
{ const [c] = ask({ held: true, hard: true }); eq(c.value, 'food-held'); ok(/everyday level/.test(c.label) && !/period|crav|pain|bleed|\d/i.test(c.label), c.label); } eq(ask(null).length, 0); eq(ask({ held: false, hard: false }).length, 0);
// The glue: withdrawal while a read is in flight, another account, and "Keep my usual target".
{ const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)), removeItem: k => void mem.delete(k) };
  const CCU = await import('../js/cycle-care-ui.js'), S = { ownerUid: 'a', profile: p, moodLog: [], sessions: [], runs: [], readiness: [], food: { log: [], weights: [] } }; let let_ = null;
  const care = () => ({ today: T, link: true, hold: { until: addDays(T, 3) }, gapUse: false, day: { cravings: 'strong' }, energy: null, done: false, situation: {}, recent: {}, doctorChecks: 0, noPeriodDays: null, tryable: [], tried: [], pending: [] });
  const mod = { careToday: () => new Promise(r => { let_ = () => r(care()); }), careAccess: async () => 'on' };
  CCU.initCycleCare({ S: () => S, cycle: async () => mod, flags: () => ({ cycleTracking: true }), deficit: () => true, dayKey: () => T, changed: () => {} });
  const read = async mid => { const q = CCU.today(); while (!let_) await new Promise(r => setTimeout(r, 1)); mid?.(); let_(); let_ = null; await q; };
  await read(); eq(N.deficitHeld(p), 'hunger'); eq(CCU.twinSays().held, true); ok(!/crav|period/.test(mem.get(CCU.HOLD_KEY)), 'a date and whose it is');
  CCU.linkSaid(false); eq([N.deficitHeld(p), CCU.twinSays(), mem.has(CCU.HOLD_KEY)], [null, null, false], 'withdrawn: gone at once');
  await read(() => CCU.linkSaid(false)); eq([N.deficitHeld(p), CCU.twinSays(), mem.has(CCU.HOLD_KEY)], [null, null, false], 'withdrawn during a read: stays off');
  await read(); S.ownerUid = 'b'; eq([N.deficitHeld(p), CCU.twinSays()], [null, null], 'another account'); S.ownerUid = 'a';
  await read(() => { S.ownerUid = 'b'; }); ok(!(mem.get(CCU.HOLD_KEY) || '').includes('"b"'), 'a late read is not saved for the next account'); S.ownerUid = 'a';
  await read(); S.profile = { ...p, dietGoal: 'gain', goal: 'gain' }; eq(CCU.twinSays().held, false, 'the Twin only says what is true'); S.profile = p;
  CCU.keepUsual(); eq(N.deficitHeld(p), null); await read(); eq(N.deficitHeld(p), null, 'her choice stands on the next read'); CCU.linkSaid(false); await read(); eq(N.deficitHeld(p), 'hunger', 'off and on again starts fresh'); NT.setHungerHold(null); }
{ const src = (await import('node:fs')).readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), l = src.match(/onExtras: [^\n]+/)[0]; ok(l.indexOf('cycleCareUI.today()') > 0 && l.indexOf('cycleCareUI.today()') < l.indexOf('dayBrainUI.refresh'), 'cravings ticked in the mood check-in reach food at once, before the day is decided'); }
// The weekly check-in offers nothing while food is held, also when she is losing.
{ const { evaluate } = await import('../js/adapt.js'), D = 864e5, w = Array.from({ length: 22 }, (_, k) => ({ at: Date.now() - (21 - k) * D, kg: 74 - k * 0.07 })), base = { weights: w, goal: 'maintain', target: N.targets(p), adapt: { startedAt: Date.now() - 40 * D }, avgSteps: 7000, female: true };
  const off = evaluate({ ...base, signals: {} }), on = evaluate({ ...base, signals: { cycle: { inWindow: true, held: true } } }); eq([on.kind, on.choices?.map(c => c.id)], ['cycle', ['keep']], `without it: ${off.kind}`); ok(!/period|hung/i.test(on.title + on.message)); }
console.log(`cycle-foodhold: ${n} passed`);
