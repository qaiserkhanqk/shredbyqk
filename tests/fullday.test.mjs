// One rule for a full day of food (29 Dec 2026): the burn estimate, the weekly check-in and the week grid read the same
// days (js/fooddays.js), and the burn never jumps on the day the rule changes. Made-up people only.
import * as E from '../js/energy.js';
import * as B from '../js/foodboard.js';
import { evaluate } from '../js/adapt.js';
import { weekMadeOf } from '../js/foodweek.js';
import { reasonLine } from '../js/adapt-reason.js';
import { readFileSync } from 'node:fs';
let bad = 0; const check = (n, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  ${typeof d === 'string' ? d : JSON.stringify(d) ?? ''}`}`); };
const D = 864e5, now = Date.parse('2026-12-16T15:00'), at = (d, h) => new Date(new Date(now).setDate(new Date(now).getDate() - d)).setHours(h, 0, 0, 0);
const meal = (d, h, m, kcal) => ({ id: `${d}-${h}`, at: at(d, h), meal: m, name: m, kcal, protein: 30, carbs: 50, fat: 15 });
/** Eats 2,350, loses 0.44 kg a week. half(d): only breakfast (400 kcal) reached the log, and nobody marked the day. */
const person = half => { const log = [], weights = []; for (let d = 56; d >= 1; d--) { log.push(meal(d, 8, 'Breakfast', 400)); if (!half(d)) log.push(meal(d, 13, 'Lunch', 950), meal(d, 20, 'Dinner', 1000)); if (d % 2) weights.push({ at: at(d, 7), kg: 88 + d / 7 * 0.44 }); } return { log, weights, formulaTdee: 2834, now, targetFor: () => 2350 }; };
const half = d => d % 6 === 4, p = person(half), clean = E.estimateExpenditure(person(() => false));

const e = E.estimateExpenditure(p);
check('a breakfast-only day nobody marked is not a full day for the burn', E.completeDays(p.log, {}, at(7, 0), at(0, 0), { targetFor: p.targetFor }).length === 6);
check('so the burn is the same as with every day logged', Math.abs(e.kcal - clean.kcal) <= 40, { half: e.kcal, clean: clean.kcal });
check('without the rule it read far too low', clean.kcal - E.estimateExpenditure({ ...p, fullDayFrom: now }).kcal > 150);
{ const S = { profile: { sex: 'male', age: 34, heightCm: 178, weightKg: 88, dietGoal: 'lose', goal: 'lose' }, food: { log: p.log, weights: p.weights, incomplete: {} }, plan: { days: [] }, sessions: [], prefs: {} };
  const grid = B.weekGrid(S, { now }).rows.find(r => r.id === 'kcal').cells.filter(c => c.state === 'full').map(c => c.key), burn = E.completeDays(p.log, {}, at(6, 0), at(0, 0), { targetFor: p.targetFor }).map(d => d.key);
  check('the week grid and the burn count the very same days', grid.length === 5 && grid.join() === burn.join(), { grid, burn }); }
{ const low = person(() => false); low.log = low.log.filter(x => !(half(Math.round((now - x.at) / D)) && x.meal === 'Dinner')).map(x => (half(Math.round((now - x.at) / D)) ? { ...x, kcal: 350 } : x)); const days = E.completeDays(low.log, {}, at(7, 0), at(0, 0), { targetFor: low.targetFor });
  check('a real low day over two meals still counts', days.length === 7, days.length); }

/* ---------- the day it ships ---------- */
const later = (n, from) => E.estimateExpenditure({ ...p, fullDayFrom: from ?? now - n * D }), old = later(0), done = E.estimateExpenditure(p), steps = Array.from({ length: 29 }, (_, i) => later(i).kcal);
{ const was = E.estimateExpenditure({ ...p, everyDay: true });
  check('on the first day the burn is exactly what it was', old.kcal === was.kcal && old.band.join() === was.band.join(), { old: old.kcal, was: was.kcal }); }
check('then it moves a little each day, never a jump', steps.every((v, i) => !i || (v >= steps[i - 1] && v - steps[i - 1] <= (done.kcal - old.kcal) / 28 + 11)), steps);
check('and after four weeks it is the full-day figure', steps[28] === done.kcal, { s: steps[28], done: done.kcal });
{ const few = person(d => d % 7 > 0); few.fullDayFrom = now; const x = E.estimateExpenditure(few), y = E.estimateExpenditure({ ...few, fullDayFrom: now - 27 * D }), z = E.estimateExpenditure({ ...few, fullDayFrom: null });
  check('too few full days: it eases back to the formula, then says it does not know', x.known && y.known && Math.abs(y.kcal - 2834) < 60 && z.known === false, { x: x.kcal, y: y.kcal, z }); }
check('nobody with every day logged sees any change', E.estimateExpenditure({ ...person(() => false), fullDayFrom: now - 5 * D }).kcal === clean.kcal);

/* ---------- advice ---------- */
const stalled = (full, energy) => evaluate({ now, goal: 'lose', target: { kcal: 2350, floor: 1500, tdee: 2834, adjust: 0 }, adapt: {}, weights: p.weights.map(w => ({ ...w, kg: 88 })), signals: { engagement: { foodDays14: 14, fullDays14: full } }, energy });
const less = d => d.choices.filter(c => c.delta < 0);
check('14 days with food but only 4 full ones: eating less is not offered, and it says why', !less(stalled(4, { known: false })).length && /fully logged food on 4 of the last 14 days/.test(stalled(4, { known: false }).message), stalled(4, { known: false }));
check('enough full days: the step is still there', less(stalled(12, { known: false })).length === 1);
{ const k = { known: true, kcal: 2600, band: [2400, 2800], days: 40, weighIns: 20, intake: 2350 }, a = less(stalled(12, k))[0], b = less(stalled(12, { ...k, settled: 2760 }))[0];
  check('while the burn is still rising, a cut is never sized from the lower figure', a?.delta < -200 && (!b || b.delta > a.delta), { a, b }); }

/* ---------- the words ---------- */
{ const w = weekMadeOf({ log: p.log, now, fullDays: 5 }); check('the week\'s foods say how many days were full', w.days === 5, w.days); }
check('the reason line says fully logged', /12 of 14 days fully logged/.test(reasonLine({ kind: 'progress', change: { kg: -0.9 } }, { loggedDays: 12 })));
const FOOD = readFileSync('js/food.js', 'utf8'), BUI = readFileSync('js/foodboard-ui.js', 'utf8');
check('wired in: one burn, the grid\'s own targets, the kept start day', /estimateExpenditure\(\{[^\n]*targetFor[^\n]*fullDayFrom/.test(FOOD));

/* ---------- the short check-in is the normal one ---------- */
check('short by default; full for someone who chose it', B.quickCheckin({ prefs: {} }, { kind: 'progress' }) && B.quickCheckin({}, { kind: 'progress' }) && !B.quickCheckin({ prefs: { quickCheckin: false } }, { kind: 'progress' }));
check('no setting left for it', !/quickCi/.test(BUI));
{ const ms = performance.now(); for (let i = 0; i < 10; i++) E.estimateExpenditure(p); check('quick to work out', performance.now() - ms < 400); }
console.log(bad ? `\n${bad} FAILED` : '\nfullday: all pass'); process.exit(bad ? 1 : 0);
