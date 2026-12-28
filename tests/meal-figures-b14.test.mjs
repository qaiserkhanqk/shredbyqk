// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// One date-aware meal figure for every reader (21 Dec 2026, QK 4.7 brief Batch 1 item 4).
// Readers checked here: js/food-target.js (what the Food screen's dayT, Home's food line and chatFoodToday now call),
// Ask Muhammad from a meal (js/askqk.js) and the voice/chat food line (js/assist.js foodLine via its exported reply path).
// Reproduced on 2b12b641: on a training day the Food screen's target included the training-day calories, Ask Muhammad used
// the base target, so "target − 650" differed between screens; with "Hide calories" on, Ask Muhammad and voice still gave
// calorie numbers. Synthetic person; "now" is Sunday 20 Dec 2026 13:00 Dubai (plan days Sun/Tue/Thu).
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/meal-figures-b14.test.mjs   (also TZ=Asia/Karachi)
import * as A from '../js/askqk.js';
import * as FT from '../js/food-target.js';
import { answer as assistAnswer } from '../js/assist.js';
import { targets } from '../js/nutrition.js';
let pass = 0, fail = 0; const check = (n, c, x = '') => { if (c) { pass++; console.log('ok  ', n); } else { fail++; console.log('FAIL', n, String(x).slice(0, 300)); } };
const H = 36e5, D = 864e5, NOW = new Date(2026, 11, 20, 13).getTime(), TODAY = '2026-12-20', UID = 'synthetic-a';
const profile = { name: 'Sana', sex: 'female', age: 31, weightKg: 62, heightCm: 165, activity: 'moderate', goal: 'maintain', trainShift: 'on' };
const S0 = (o = {}) => ({ profile: { ...profile }, plan: { days: [0, 2, 4] }, sessions: [], checkins: [], opportunities: [],
  food: { log: [{ id: 'm1', at: NOW - 3 * H, meal: 'Lunch', source: 'search', name: 'Chicken biryani', label: '1 plate', kcal: 650, protein: 32, carbs: 80, fat: 20 }] }, ...o });
const meal = (S, id = 'm1') => A.answer(S, A.askRef('meal', id, UID), { uid: UID, now: NOW });
const calcOf = a => a.sections.calc.join(' ');
const allText = a => JSON.stringify(a);
const num = s => +String(s).replace(/,/g, '');

// 1. Scheduled training day (Sunday): the training-day target, everywhere.
{ const S = S0(), f = FT.dayFoodFigures(S, TODAY, NOW), base = targets(S.profile).kcal;
  check('training day: the day target differs from the base target (the case that split the screens)', f.target.kcal !== base, `${f.target.kcal} vs ${base}`);
  check('training day: scheduled, not completed (kept apart)', f.target.scheduled === true && f.target.completed === false);
  const m = /Your day's target is ([\d,]+) kcal.*?([\d,]+) − 650 = ([\d,]+) kcal left/.exec(calcOf(meal(S)));
  check('Ask Muhammad: same target as the Food figure', m && num(m[1]) === f.target.kcal, calcOf(meal(S)));
  check('Ask Muhammad: target − 650 = left, the same left as the Food figure', m && num(m[3]) === f.left && f.left === f.target.kcal - 650, `${m?.[3]} vs ${f.left}`);
  const v = String(assistAnswer('food', { food: { target: { kcal: f.target.kcal, protein: f.target.protein }, eaten: { kcal: f.eaten.kcal, protein: f.eaten.protein, count: 1 } } }, 'en')?.reply || '');
  check('voice/chat: says the same left figure', v.includes(f.left.toLocaleString('en-GB')), v); }
// 2. Rest day (Monday 21 Dec, planned target only, nothing eaten).
{ const S = S0(), mon = FT.dayFoodFigures(S, '2026-12-21', NOW), sun = FT.dayFoodFigures(S, TODAY, NOW);
  check('rest day: not a training day, lower than the training day', !mon.target.scheduled && mon.target.kcal < sun.target.kcal, `${mon.target.kcal} vs ${sun.target.kcal}`);
  check('future day: nothing eaten', mon.eaten.count === 0 && mon.eaten.kcal === 0); }
// 3. A warm-up on a rest day is not a training day; a finished session is.
{ const S = S0(), at = new Date(2026, 11, 21, 7).getTime(), w = { workoutId: 'w1', opportunityId: 'o-w1', workoutStart: at, workoutDay: '2026-12-21', workoutSlot: 'am' };
  S.sessions.push({ ...w, at: at + 5 * 60e3, ex: 'squat', reps: 5, kg: 20, type: 'W', setId: 's1' });
  const now2 = new Date(2026, 11, 21, 13).getTime();
  check('rest day + warm-up only: no training-day calories', FT.targetOn(S, '2026-12-21', now2).completed === false && FT.targetOn(S, '2026-12-21', now2).kcal === FT.targetOn(S0(), '2026-12-21', now2).kcal);
  S.sessions.push({ ...w, at: at + 15 * 60e3, ex: 'squat', reps: 5, kg: 60, setId: 's2' }); S.opportunities.push({ id: 'o-w1', workoutId: 'w1', day: '2026-12-21', slot: 'am', status: 'completed', at: at + 40 * 60e3, rev: 1 });
  check('rest day + finished session: training-day calories, marked completed', FT.targetOn(S, '2026-12-21', now2).completed === true && FT.targetOn(S, '2026-12-21', now2).kcal > FT.targetOn(S0(), '2026-12-21', now2).kcal); }
// 4. A planned event on the day moves the target the same way for every reader.
{ const S = S0(); S.food.events = [{ id: 'e1', day: TODAY, label: 'Wedding', extra: 500 }];
  const f = FT.dayFoodFigures(S, TODAY, NOW), m = /Your day's target is ([\d,]+) kcal/.exec(calcOf(meal(S)));
  check('event: Ask Muhammad uses the event-adjusted target', m && num(m[1]) === f.target.kcal, `${m?.[1]} vs ${f.target.kcal}`); }
// 5. A meal edit changes every reader at once (read at answer time).
{ const S = S0(); const before = FT.dayFoodFigures(S, TODAY, NOW).left; S.food.log[0].kcal = 700;
  const after = FT.dayFoodFigures(S, TODAY, NOW).left, m = /= ([\d,]+) kcal left/.exec(calcOf(meal(S)));
  check('meal edit: left drops by 50 and Ask Muhammad agrees', after === before - 50 && m && num(m[1]) === after, `${before} → ${after}, askqk ${m?.[1]}`); }
// 6. Unknown portion: counted as unknown, never as zero, and said.
{ const S = S0(); S.food.log.push({ id: 'm2', at: NOW - 2 * H, meal: 'Snack', name: 'Homemade dish', kcal: null, unknown: ['homemade dish'] });
  const f = FT.dayFoodFigures(S, TODAY, NOW), a = meal(S, 'm2');
  check('unknown portion: total is the known part, flagged incomplete', f.eaten.kcal === 650 && f.eaten.complete === false && f.eaten.unknown === 1);
  check('unknown portion: Ask Muhammad says only the known part is counted', /only the known part/.test(allText(a))); }
// 7. A past day: the app keeps no record of that day's target, so the figure is marked estimated and Ask Muhammad says so.
{ const S = S0(); S.food.log.push({ id: 'old', at: new Date(2026, 11, 17, 13).getTime(), meal: 'Lunch', name: 'Daal chawal', kcal: 520, protein: 18 });
  const f = FT.dayFoodFigures(S, '2026-12-17', NOW);
  check('past day: target marked estimated', f.target.estimated === true);
  check('past day: Ask Muhammad says the old target was not kept', /keeps no record of the target you had on that day/.test(allText(meal(S, 'old'))), allText(meal(S, 'old'))); }
// 8. Date change: a meal logged at 23:50 belongs to that date, not to the next day's target.
{ const S = S0(); S.food.log.push({ id: 'late', at: new Date(2026, 11, 19, 23, 50).getTime(), meal: 'Snack', name: 'Chai', kcal: 120, protein: 4 });
  check('date change: 23:50 meal counts on its own day only', FT.dayFoodFigures(S, '2026-12-19', NOW).eaten.kcal === 120 && FT.dayFoodFigures(S, TODAY, NOW).eaten.kcal === 650); }
// 9. Calories hidden: no calorie figure in any reader, before text is built.
{ const S = S0(); S.prefs = { noCalories: true };
  const f = FT.dayFoodFigures(S, TODAY, NOW);
  check('hidden: no calorie fields at all', f.visible === false && f.target === null && f.left === null && !('kcal' in f.eaten), JSON.stringify(f));
  const a = meal(S);
  check('hidden: Ask Muhammad has no kcal anywhere', !/kcal|calorie target|\b650\b/i.test(JSON.stringify(a.sections.record) + JSON.stringify(a.sections.calc)), allText(a.sections));
  check('hidden: Ask Muhammad still gives protein', /32 g protein/.test(allText(a)));
  const S2 = S0(); S2.profile.noCalories = true;
  const v = String(assistAnswer('food', { food: { hidden: true, target: null, eaten: { protein: 32, count: 1 } } }, 'en')?.reply || '') + String(assistAnswer('food', { food: { hidden: true, target: null, eaten: { protein: 32, count: 1 } } }, 'ur')?.reply || '');
  check('hidden: voice/chat says meals only, no calorie number (English and Urdu)', /1 meal logged today/.test(v) && !/\d\s*kcal|کیلوریز باقی/.test(v), v);
  const lg = String(assistAnswer('log-food', { logged: { logged: ['1 plate biryani'], kcal: 650, protein: 32, unknown: [] }, food: { hidden: true, eaten: { protein: 32, count: 1 } } }, 'en')?.reply || '');
  check('hidden: voice "logged" reply has no calorie number', /Logged: 1 plate biryani/.test(lg) && !/kcal|650/.test(lg), lg);
  check('hidden at sign-up (profile switch) works the same', FT.dayFoodFigures(S2, TODAY, NOW).visible === false); }
console.log(`meal-figures-b14: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
