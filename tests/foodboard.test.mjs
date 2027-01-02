// The simple food numbers (js/foodboard.js, 29 Dec 2026). Made-up people only.
// Run: TZ=Asia/Dubai node tests/foodboard.test.mjs (and TZ=Asia/Karachi)
import * as B from '../js/foodboard.js';
import * as N from '../js/nutrition.js';
import { targetOn } from '../js/food-target.js';
import { dayKey } from '../js/foodplus.js';
let n = 0, bad = 0; const check = (m, c, x) => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c || x === undefined ? '' : '  — ' + JSON.stringify(x)?.slice(0, 400)}`); };
const D = 864e5, now = new Date('2026-12-16T14:00:00').getTime(), at = (d, h = 13) => new Date(2026, 11, 16 - d, h).getTime(), key = d => { const x = new Date(2026, 11, 16 - d, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const base = { sex: 'male', age: 32, heightCm: 178, weightKg: 88, job: 'desk', trainDays: 4, dietGoal: 'lose', pace: 'steady' };
let id = 0; const meal = (d, h, kcal, x = {}) => ({ id: `e${++id}`, at: at(d, h), meal: h < 12 ? 'Breakfast' : 'Dinner', name: 'Test food', kcal, protein: kcal / 20, carbs: kcal / 10, fat: kcal / 30, fibre: 5, ...x });
const S = (p = {}, f = {}, prefs = {}) => ({ profile: { ...base, ...p }, prefs, food: { log: [], weights: [{ at: at(8, 8), kg: p.weightKg || 88 }, { at: at(1, 8), kg: p.weightKg || 88 }], adapt: { dietFrom: now - 14 * D, cutStart: now - 14 * D, goalSeen: p.dietGoal || 'lose' }, ...f } });
const view = (s, d, o = {}) => B.goalView(s, d, { now, ...o });

/* the goal */
{ const s = S({ goalKg: 80, goalKgFor: 'lose' }), v = view(s);
  check('untouched, the calories are the ones the app uses', v.kcal === N.targets(s.profile).kcal && v.pace === 'steady', v);
  const all = N.PACES.map(p => view(s, { pace: p.id }));
  check('a faster pace: fewer calories, more a week, an earlier date', all[0].kcal > all[1].kcal && all[1].kcal > all[2].kcal && all[0].perWeekKg < all[2].perWeekKg && all[0].dates.to > all[2].dates.to, all.map(v => [v.kcal, v.perWeekKg]));
  check('never faster than the app allows', all.every(v => v.perWeekKg <= 88 * 0.007 + 1e-6) && v.paces.length === N.PACES.length);
  check('the date is a range, the slow end later', all.every(v => v.dates.to > v.dates.from && v.dates.from > now));
  check('a nearer goal weight comes sooner', view(s, { goalKg: 85 }).dates.from < v.dates.from);
  const before = JSON.stringify(s); view(s, { pace: 'faster', goalKg: 78 }); check('looking changes nothing', JSON.stringify(s) === before);
  check('saving gives the same calories as the preview', (() => { const k = view(s, { pace: 'relaxed', goalKg: 82 }).kcal; return B.applyGoal(s, { pace: 'relaxed', goalKg: 82 }, { now }) && N.targets(s.profile).kcal === k && s.profile.goalKg === 82 && s.profile.goalKgFor === 'lose' && s.profile.dietGoal === 'lose'; })());
  check('a made-up pace or a goal weight out of bounds is refused', !B.applyGoal(s, { pace: 'extreme' }, { now }) && !B.applyGoal(s, { goalKg: 45 }, { now }) && !B.applyGoal(s, { goalKg: 120 }, { now })); }
{ const s = S(), v = view(s), low = v.bounds.min; check('goal weight never under the healthy range for the height', low >= 18.5 * 1.78 * 1.78 && B.stepGoalKg({ ...v, goalKg: low }, -0.5) === low && B.stepGoalKg(v, 0, 30) === low, v.bounds);
  check('no goal weight yet: no date, first tap gives a modest one', v.noDate === 'goal' && Math.abs(B.stepGoalKg(v, -0.5) - 83.5) < 0.6); }
{ const s = S({ ownTargets: { kcal: 1700, protein: 160 } }); B.applyGoal(s, { pace: 'relaxed' }, { now }); check('a new pace replaces the member\'s own calories, not their protein', s.profile.ownTargets?.protein === 160 && !s.profile.ownTargets.kcal); }
{ const s = S({ pace: undefined, goalPlan: { deficit: 700, targetKg: 80, perWeekKg: 0.64, days: 90 } }), v = view(s);
  check('a dated goal shows as it is', v.goalKg === 80 && v.kcal === N.targets(s.profile).kcal); const m = view(s, { goalKg: 82 });
  check('moving its goal weight never speeds it up', m.goalKg === 82 && m.perWeekKg <= v.perWeekKg + 0.02, [v.perWeekKg, m.perWeekKg]); }
{ const small = S({ sex: 'female', weightKg: 56, heightCm: 158, age: 45, trainDays: 0, goalKg: 52, goalKgFor: 'lose', pace: 'faster' }, { weights: [{ at: at(1, 8), kg: 56 }] }), v = view(small), t = N.targets(small.profile);
  check('at the floor the week and date follow the food, not the pace asked', v.kcal === t.floor && v.perWeekKg < 56 * 0.007, v); check('a burn at the floor gives no date', view(small, null, { burn: t.floor }).noDate === 'slow'); }
{ const g = S({ dietGoal: 'gain', gainPace: 'slow', goalKg: 91, goalKgFor: 'gain' }), v = view(g); check('building: goal above now, at most 10% up, two paces', v.dates && v.bounds.min > 88 && v.bounds.max <= 97 && v.paces.length === 2, v.bounds); }
check('holding: no controls, the app decides the phase', (v => v.paces.length === 0 && !v.dates && v.phase === 'Holding')(view(S({ dietGoal: 'maintain' }))));
check('long cuts have the app\'s hold in the date', B.withHolds(10, 2, 16, 11) === 10 && B.withHolds(20, 0, 16, 11) === 31 && B.withHolds(5, 16, 16, 11) === 16);
/* found by the independent check, 29 Dec 2026 */
{ const mk = (x = {}) => S({ pace: undefined, goalPlan: { deficit: 500, targetKg: 80, perWeekKg: 0.45, days: 120, by: now + 120 * D }, ...x });
  const s = mk(), v = view(s, { pace: 'relaxed' }); B.applyGoal(s, { pace: 'relaxed' }, { now }); check('a new pace keeps a dated goal\'s weight, as previewed', v.goalKg === 80 && s.profile.goalKg === 80 && !s.profile.goalPlan && view(s).goalKg === 80);
  const slow = mk({ goalPlan: { deficit: 80, targetKg: 80, perWeekKg: 0.07, days: 800 } }), a = view(slow), b = view(slow, { goalKg: 82 }); check('moving only the weight never changes the food', a.kcal === b.kcal && B.applyGoal(slow, { goalKg: 82 }, { now }) && slow.profile.goalPlan.targetKg === 82 && N.targets(slow.profile).kcal === a.kcal, [a.kcal, b.kcal]);
  const own = S({ ownTargets: { kcal: 2300 }, pace: 'faster' }); check('own calories: weight moves, own calories stay, the pace named is the real one', view(own, { goalKg: 82 }).kcal === view(own).kcal && view(own).pace !== 'faster' && B.applyGoal(own, { goalKg: 82 }, { now }) && own.profile.ownTargets.kcal === 2300); }
for (const x of [{ goalKg: 49, goalKgFor: 'lose' }, { goalPlan: { deficit: 200, targetKg: 49, perWeekKg: 0.2, days: 100 } }]) { const s = S({ sex: 'female', heightCm: 165, weightKg: 58, ...x }), v = view(s); check('an old goal under the healthy range is never shown, dated or kept', v.goalKg === null && !v.dates && B.applyGoal(s, { pace: 'relaxed' }, { now }) && !s.profile.goalKg && !s.profile.goalPlan, v); }
for (const adapt of [{ goalSeen: 'lose', dietFrom: '2026-12-01' }, { goalSeen: 'lose', dietFrom: NaN }]) { const v = view(S({ goalKg: 80, goalKgFor: 'lose' }, { adapt })); check('a damaged start date: no wrong date', !v.dates || Number.isFinite(v.dates.to + v.dates.from), v.dates); }
{ const s = S({ goalKg: 80, goalKgFor: 'lose' }, { weights: [null, { at: at(5, 8), kg: '88' }, { at: at(1, 8), kg: '87' }, { at: now + 30 * D, kg: 60 }], adapt: { history: [null, { at: now - D, tdeeEst: 2500 }] } }, { mutedTopics: {} }); const v = view(s); check('damaged and future weigh-ins: a sane weight, nothing thrown', v.kg > 86 && v.kg < 89 && B.series(s, 'burn', '3m', { now, burn: 2400 }).pts.length === 2 && B.series(s, 'weight', '3m', { now }).value < 89 && B.habits(s, now).length === 2, v.kg); }
check('a range past two years has no date', view(S({ goalKg: 74, goalKgFor: 'lose', pace: 'relaxed' })).noDate === 'far');
check('typed pounds come back the same', [150, 171, 183].every(l => { const k = B.stepGoalKg({ dir: 'lose', kg: 95, goalKg: 90, bounds: { min: 50, max: 94 } }, 0, l / 2.20462); return Math.round(k * 2.20462 * 10) / 10 === l; }));
check('pregnancy told only to the supplement guide still locks', !!view(S({ sex: 'female' }, { supp: { flags: ['pregnant'] } }), { pace: 'faster' }).lock);
{ const s = S({}, { log: [meal(1, 9, 2500), meal(1, 20, 2500)] }), x = B.series(s, 'kcal', '1w', { now, noOver: () => true }); check('a protected day is never drawn above the line on its page either', x.pts.every(p => !(p.v > x.target)) && x.avg === 5000); }
/* a past day keeps its own target (29 Dec 2026) */
{ const F = await import('../js/food-target.js'), A = await import('../js/adapt.js'), s = S({}, { log: [meal(3, 9, 900), meal(3, 20, 900)] }), y = dayKey(now - 3 * D), usual = F.targetOn(s, y, now).kcal;
  const hi = structuredClone(s); hi.profile.kcalAdjust = 300; F.keepDayTarget(hi, now - 3 * D); s.food.dayTargets = hi.food.dayTargets; const kept = s.food.dayTargets[y];
  check('kept: numbers only', Object.keys(kept).join() === 'kcal,protein,carbs,fat' && kept.kcal > usual, [kept, usual]);
  check('kept: the past day uses it, today and other days do not', F.targetOn(s, y, now).kcal === kept.kcal && F.targetOn(s, y, now).estimated === false && F.targetOn(s, dayKey(now), now).kcal === usual && F.targetOn(s, dayKey(now - 2 * D), now).kcal === usual);
  check('kept: the week grid follows', B.weekGrid(s, { now }).rows[0].cells[3].target === kept.kcal);
  check('kept: written once, then unchanged', F.keepDayTarget(s, now) === true && F.keepDayTarget(s, now) === false);
  for (let i = 0; i < 100; i++) F.keepDayTarget(s, now + i * D); check('kept: 60 days at most', Object.keys(s.food.dayTargets).length <= 60, Object.keys(s.food.dayTargets).length);
  const low = S({ healthFlags: ['pregnant'], sex: 'female' }); const before = F.targetOn(low, y, now)?.kcal; low.food.dayTargets = { [y]: { kcal: 900, protein: 50, carbs: 50, fat: 20 } }; check('kept: a health hold wins over an old lower number', F.targetOn(low, y, now)?.kcal === before);
  const fl = S({}); fl.food.dayTargets = { [y]: { kcal: 300 } }; check('kept: never under the floor', F.targetOn(fl, y, now).kcal >= N.targets(fl.profile).floor);
  for (const bad of [null, [], 'x', { [y]: null }, { [y]: { kcal: 'x' } }]) { const b = S({}); b.food.dayTargets = bad; check('kept: damaged record is ignored', F.targetOn(b, y, now).kcal === usual && F.keepDayTarget(b, now)); }
  const w = S({}), t = N.targets(w.profile); w.food.dayTargets = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [dayKey(now - (i + 1) * D), { kcal: t.kcal + 400, protein: 150, carbs: 200, fat: 60 }])); const shift = F.pastTargetShift(w, now); check('shift: seven higher days of fourteen', Math.abs(shift - 200) <= 5, shift);
  const o = { weights: Array.from({ length: 14 }, (_, i) => ({ at: now - (26 - 2 * i) * D, kg: 90 })), goal: 'lose', target: t, adapt: { goalSeen: 'lose', dietFrom: now - 40 * D }, now }, plain = A.evaluate(o), held = A.evaluate({ ...o, pastShift: shift });
  check('check-in: higher target days are not a failed week', held.kind === 'settle' && !held.choices.some(c => c.delta) && plain.kind !== 'settle', [plain.kind, held.kind]);
  const W = await import('../js/weekly.js'), Y = await import('../js/foodsync.js'); w.food.log = Array.from({ length: 6 }, (_, i) => [9, 20].map(h => meal(i + 1, h, t.kcal / 2 + 200, { ref: { t: 'ing', id: 'rice' } }))).flat(); const wk = x => W.weekReport({ log: w.food.log, weights: [], profile: w.profile, now, ...x }), on = r => r.wins.some(x => /within 10% of your target/.test(x)) && !r.focus.some(f => f.id === 'kcal-high');
  check('weekly report: higher target days are not called above plan', !on(wk({})) && on(wk({ pastShift: F.pastTargetShift(w, now, 7) })), wk({}).wins);
  check('the coach never gets the kept targets', !/dayTargets/.test(JSON.stringify([Y.foodDayRows('u', w, now)])));
  check('check-in: says nothing about why', !/period|cycle|hung/i.test(held.title + held.message)); }
/* every hold wins */
const HELD = { under18: { age: 16 }, underweight: { weightKg: 55 }, pregnant: { sex: 'female', healthFlags: ['pregnant'] }, breastfeeding: { sex: 'female', healthFlags: ['breastfeeding'] }, recovery: { sex: 'female', lifeStageFrom: { skin: { postpartum: true } } }, stagePause: { stageCut: { paused: true } }, kidney: { healthFlags: ['kidney'] }, break: { dietBreak: { start: now - D, end: now + 9 * D, kcal: 2500 } }, sixtyfive: { age: 67 }, glp1: { meds: 'Ozempic' } };
for (const [k, p] of Object.entries(HELD)) for (const dietGoal of ['lose', 'gain']) { if (dietGoal === 'gain' && ['stagePause', 'sixtyfive', 'glp1', 'break'].includes(k)) continue;
  const s = S({ ...p, dietGoal, goalKg: 60, goalKgFor: dietGoal }), v = view(s, { pace: 'faster', goalKg: 70 }), was = JSON.stringify(s.profile);
  check(`${k} (${dietGoal}): locked, says why, no pace, no date, nothing saved`, v.lock?.text?.length > 10 && !v.paces.length && !v.dates && v.goalKg == null && !B.applyGoal(s, { pace: 'faster' }, { now }) && JSON.stringify(s.profile) === was, v); }
for (const o of [{ rehab: true }, { ramadan: true }]) check(`${Object.keys(o)[0]}: locked`, !!view(S(), { pace: 'faster' }, o).lock);
check('pregnancy: no calorie figure at all', view(S({ sex: 'female', healthFlags: ['pregnant'] })).kcal === null);
{ const e = S({ healthFlags: ['eating'] }); check('eating problem declared: no goal, weight, calorie row or squares', view(e).hidden && !B.habits(e, now).length && !B.weekGrid(e, { now }).rows.some(r => r.id === 'kcal') && !B.applyGoal(e, { pace: 'faster' }, { now }) && !B.shown(e, 'weight') && B.series(e, 'weight', '1m', { now }) === null && !B.habits(e, now).some(r => r.id === 'weigh')); }
{ const m = S({ goalKg: 80, goalKgFor: 'lose' }, {}, { mutedTopics: ['weight'] }), v = view(m); check('no weight talk: no goal weight, rate or date', v.goalKg == null && v.perWeekKg == null && !v.dates && !B.shown(m, 'weight')); }
check('squares: no weigh-ins under 18', !B.habits(S({ age: 16 }), now).some(r => r.id === 'weigh'));
/* the week */
{ const log = [meal(0, 9, 500)]; for (let d = 1; d <= 6; d++) { if (d === 5) continue; log.push(meal(d, 9, 900), meal(d, 20, 1100)); }
  log.push(meal(5, 9, 300)); const s = S({}, { log, incomplete: { [key(3)]: true } }), g = B.weekGrid(s, { now }), k = g.rows[0], by = d => k.cells[6 - d];
  check('four rows, seven days, today last', g.rows.map(r => r.id).join() === 'kcal,protein,fat,carbs' && g.keys[6] === key(0) && k.cells.length === 7);
  check('a full day has its figure and that day\'s target', by(1).state === 'full' && by(1).v === 2000 && by(1).target === targetOn(s, key(1), now).kcal);
  check('a day marked not fully logged has no figure', by(3).state === 'part' && by(3).v === null); check('a very small day is not a low day', by(5).state === 'part' && by(5).v === null);
  check('today is so far', by(0).state === 'today' && by(0).v === 500);
  const u = S({}, { log: [meal(1, 9, 900), meal(1, 20, 1100, { protein: null })] }), ur = B.weekGrid(u, { now }).rows; check('a missing protein figure: protein unknown, calories known', ur[0].cells[5].v === 2000 && ur[1].cells[5].v === null);
  check('never above on a protected day, and the figure stays true', B.weekGrid(S({}, { log: [meal(1, 9, 2500), meal(1, 20, 2500)] }), { now, noOver: () => true }).rows[0].cells[5].capped);
  for (const [nm, x] of [['Hide calories', S({}, { log }, { noCalories: true })], ['pregnancy', S({ sex: 'female', healthFlags: ['pregnant'] }, { log })]]) check(`${nm}: no calorie row, series, foods or goal figure`, !B.weekGrid(x, { now }).rows.some(r => r.id === 'kcal') && !B.series(x, 'kcal', '1w', { now }) && !B.series(x, 'burn', '1m', { now, burn: 2500 }) && !B.topFoods(x, 'kcal', '1w', { now }).length && view(x).kcal === null);
  check('kidney: no protein or carbs target', B.weekGrid(S({ healthFlags: ['kidney'] }, { log }), { now }).rows.filter(r => ['protein', 'carbs'].includes(r.id)).every(r => r.target === null));
  const w = B.series(s, 'kcal', '1w', { now }); check('the average is full days only', w.avg === 2000 && w.days === 4 && w.pts.length === 7, w);
  for (const r of ['1m', '3m', '6m', '1y']) { const x = B.series(s, 'protein', r, { now }); check(`${r}: average unchanged, gaps are gaps`, x.avg === 100 && x.pts.some(p => p.v === null) && x.pts.every(p => p.v !== 0), x.pts.length); }
  const h = B.habits(s, now), f = h.find(r => r.id === 'food'); check('squares: 30, blank before they began, a plain count', f.cells.length === 30 && f.cells[0].state === 'pre' && f.count === 7 && f.cells[26].state === 'part', f.count);
  check('squares: weigh-ins on their days', h[0].cells[28].state === 'full' && h[0].cells[21].state === 'full' && h[0].count === 2);
  check('a missed day is only empty', B.habits(S({}, { log: [meal(4, 9, 900), meal(4, 20, 900)] }), now).find(r => r.id === 'food').cells[27].state === 'none'); }
/* foods, water, hidden numbers, short check-in */
{ const log = [meal(1, 9, 600, { name: 'Eggs', protein: 60 }), meal(1, 20, 900, { name: 'Rice', protein: 20 }), meal(2, 9, 600, { name: 'Eggs', protein: 20 }), meal(40, 9, 600, { name: 'Old', protein: 500 }), meal(1, 21, 100, { name: 'Gone', protein: 90, deleted: true })];
  const t = B.topFoods(S({}, { log }), 'protein', '1m', { now }); check('top foods: from the log, in range, biggest first, deleted left out', t.map(x => `${x.name}:${x.pct}`).join() === 'Eggs:80,Rice:20', t);
  check('an older range includes older food', B.topFoods(S({}, { log }), 'protein', '3m', { now })[0].name === 'Old'); }
{ const s = S({}, { water: { [key(1)]: 8, [key(2)]: 4 } }), w = B.series(s, 'water', '1w', { now }); check('water in litres; a day with none is not zero', w.avg === 1.5 && w.days === 2); }
{ const s = S(); B.setShown(s, 'fat', false); check('a hidden number leaves the grid and its page', !B.weekGrid(s, { now }).rows.some(r => r.id === 'fat') && B.series(s, 'fat', '1m', { now }) === null); B.setShown(s, 'fat', true); check('and comes back', B.shown(s, 'fat')); B.setShown(s, 'kcal', false); check('hiding calories is the app\'s own switch', s.prefs.noCalories === true && !B.shown(s, 'burn')); }
{ const q = S(); check('short check-in: the usual one, everyday answers only; the full one for someone who chose it', B.quickCheckin(q, { kind: 'progress' }) && !B.quickCheckin(S({}, {}, { quickCheckin: false }), { kind: 'progress' }) && !B.quickCheckin(q, { kind: 'progress' }, true));
  check('short check-in: a cut held back for unchecked meals or few logs keeps the full card', B.quickCheckin(q, { kind: 'stalled', message: 'x', choices: [{ delta: -150 }] }) && !B.quickCheckin(q, { kind: 'stalled', message: 'x', choices: [{ id: 'keep' }] }) && !B.quickCheckin(q, { kind: 'progress', message: 'The app suggests eating less only once about half the days are in the log' }));
  for (const kind of ['strength-drop', 'rough-week', 'cycle', 'ramadan', 'unusual', 'check', 'fast', 'phase', 'on-break', 'break', 'under-target', 'over-target', 'gaining', 'goal-reached', 'drift-down']) check(`short check-in: ${kind} keeps the full card`, !B.quickCheckin(q, { kind })); }
check('all ranges, and All only with over a year of weight', B.rangesFor(S(), 'weight', now).map(r => r.label).join() === '1W,1M,3M,6M,1Y' && B.rangesFor(S({}, { weights: [{ at: now - 500 * D, kg: 90 }] }), 'weight', now).length === 6);
check('dates in words', /–/.test(B.dateRange({ from: now + 90 * D, to: now + 200 * D }, now)));
{ const e = { profile: {}, food: {} }; check('an empty member breaks nothing', view(e).lock.id === 'details' && !B.weekGrid(e, { now }).any && B.habits(e, now).every(r => r.count === 0) && B.topFoods(e, 'kcal', '1m', { now }).length === 0 && B.series(e, 'kcal', '1m', { now }).days === 0); }
// 1 Jan 2027: the burn graph said "Nothing to show yet" until several check-ins were kept. Past weeks are worked out from the same records.
{ const s0 = S({}, { log: [] }), at = t => (t < now - 40 * 864e5 ? null : 2800 + Math.round((now - t) / 864e5)), x = B.series(s0, 'burn', '3m', { now, burn: 2800, burnAt: at });
  check('burn: one point a week, as far back as it can be worked out', x.pts.length === 6 && x.pts.at(-1).v === 2800 && x.pts.at(-1).at === now, JSON.stringify(x.pts.map(p => p.v)));
  check('burn: a shorter range shows its own weeks', B.series(s0, 'burn', '1m', { now, burn: 2800, burnAt: at }).pts.length === 5);
  check('burn: unknown now, nothing is drawn', B.series(s0, 'burn', '3m', { now, burn: null, burnAt: at }).pts.length === 0);
  check('burn: kept check-ins are used where there are enough', B.series(S({}, { log: [], adapt: { history: [1, 2, 3].map(w => ({ at: now - w * 7 * 864e5, tdeeEst: 2700 })) } }), 'burn', '3m', { now, burn: 2800, burnAt: at }).pts.filter(p => p.v === 2700).length === 3); }
{ const log = []; for (let d = 0; d < 365; d++) log.push(meal(d, 9, 900), meal(d, 20, 1100)); const s = S({}, { log }), a = performance.now(); B.weekGrid(s, { now }); B.habits(s, now); B.series(s, 'fibre', '1m', { now }); B.series(s, 'kcal', '1y', { now }); const ms = performance.now() - a; check('a year of food draws quickly', ms < 400, Math.round(ms)); console.log(`     ${Math.round(ms)} ms`); }
// 29 Dec 2026: the goal page said "-0.1 kg a week" while the check-in measured the same person against 0.44, and offered less food.
{ const A = await import('../js/adapt.js'), wk = 7 * D, bad = [], base = S({ goalKg: 84, goalKgFor: 'lose' });
  const rise = (kg, perWeek) => Array.from({ length: 15 }, (_, i) => ({ at: now - (28 - i * 2) * D, kg: +(kg - perWeek * (28 - i * 2) / 7).toFixed(3) }));
  for (const pace of ['relaxed', 'steady', 'faster', undefined]) for (const burn of [0, 2300, 2560, 2950, 3300]) for (const adjust of [0, -300, 200]) {
    const s = JSON.parse(JSON.stringify(base)); s.profile.pace = pace; s.profile.kcalAdjust = adjust; const t = N.targets(s.profile), v = view(s, null, { burn: burn || null }), aim = A.weekAim(s.profile, { burn, target: t }), tag = `${pace} burn ${burn} adjust ${adjust}`;
    if (!aim || Math.abs(aim.kg - v.perWeekKg) > 1e-9) bad.push(`${tag}: goal page ${v.perWeekKg}, check-in ${aim?.kg}`);
    if (v.dates && Math.abs((v.dates.from - now) / wk - (v.kg - v.goalKg) / v.perWeekKg) > 1) bad.push(`${tag}: early end ${(v.dates.from - now) / wk} weeks, plain sum ${(v.kg - v.goalKg) / v.perWeekKg}`);
    for (const x of [1, 1.3, 2, 3]) { const lose = aim ? aim.kg * x : 0.3; if (!(lose > 0.15) || lose / 88 > 0.0099) continue; // on her pace, or ahead of it
      for (const energy of [null, { known: true, kcal: burn || 2700, intake: t.kcal, band: [2000, 3000], days: 20, weighIns: 14 }]) { const d = A.evaluate({ ...A.aimFor(s.profile, { burn, target: t }), weights: rise(88, -lose), goal: 'lose', target: t, adapt: {}, avgSteps: 6000, now, energy, signals: { engagement: { foodDays14: 14 } } });
        if (d.choices.some(c => c.delta < 0 || c.steps) || /slower/i.test(d.message)) bad.push(`${tag}, losing ${lose.toFixed(2)}: ${d.title} ${d.choices.map(c => c.label)}`); } } }
  check('one pace: the goal page and the check-in use the same weekly figure, the early date is the plain sum, and someone on or ahead of her pace is never told to eat less or walk more', !bad.length, bad.slice(0, 6).join(' | ') + ` (${bad.length})`);
  const slow = A.evaluate({ ...A.aimFor(base.profile, {}), weights: rise(88, -0.2), goal: 'lose', target: N.targets(base.profile), adapt: {}, avgSteps: 6000, now, signals: { engagement: { foodDays14: 14 } } }); check('someone behind her pace is still offered a step', /slowly/.test(slow.title) && slow.choices.some(c => c.delta < 0), slow);
  const src = (await import('node:fs')).readFileSync(new URL('../js/food.js', import.meta.url), 'utf8'); check('the Food screen asks the same function', /\.\.\.aimFor\(p, \{ burn: burnKcal\(\) \}\)/.test(src)); }
console.log(bad ? `\nfoodboard: ${bad} of ${n} FAILED` : `\nfoodboard: all ${n} pass`); process.exit(bad ? 1 : 0);
