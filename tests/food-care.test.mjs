// Food for a hard cycle day, ideas that learn, and the Ramadan day (23 Dec 2026, audit 03 finding 4 and ranked list).
import * as CY from '../js/cycle-food.js';
import * as L from '../js/food-learn.js';
import * as R from '../js/ramadan-plan.js';
import * as C from '../js/nutrition-conditions.js';
import { refAllowed } from '../js/dietplan.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const NOW = Date.parse('2026-12-23T15:00:00'), DAY = 864e5, today = '2026-12-23';
const S = (x = {}, extra = {}) => ({ profile: { sex: 'female', weightKg: 60, heightCm: 165, age: 30, ...extra }, food: { log: [] }, moodLog: [{ day: today, mood: 3, x }] });
const all = c => [c.title, ...c.lines, c.blood || '', c.why, ...c.foods.map(f => f.name)].join(' ');
const BAD = /\b(cheat|slip|guilt|sin|earn|burn (it )?off|be good|naughty|blow it|be careful|restrict|avoid|cut (out|back|down)|too much|overeat|weight|calorie|kcal|diet|clean|bad food|good food|should not|shouldn't|phase|luteal|follicular)\b/i;

/* ---------- cycle and cravings ---------- */
check('an ordinary day → no card', CY.card(S({}), { now: NOW }) === null && CY.homeLine(S({}), { now: NOW }) === null);
const cr = CY.card(S({ cravings: 2 }), { now: NOW });
check('cravings in the mood check-in → a card that says eating more is normal', cr && /Appetite often rises before a period/.test(cr.lines[0]) && /normal portion/.test(cr.lines[1]));
check('cravings: the day is never flagged as over target', cr.noOverFlag === true && CY.noOverFlag(S({ cravings: 2 }), NOW) === true && CY.noOverFlag(S({}), NOW) === false);
const pain = CY.card(S({ cramps: 3 }), { now: NOW });
check('cramps → warm, easy food; no dose, no supplement', pain && /Warm, easy food/.test(pain.lines[0]) && !/\b(mg|tablet|ibuprofen|supplement|magnesium)\b/i.test(all(pain)));
const hk = { kinds: ['heavy', 'lowEnergy'], noRedFlag: false, holdDeficit: false, askBloodCount: true };
const heavy = CY.card(S({}), { now: NOW, hook: hk });
check('heavy bleeding with low energy from the Cycle log → iron-rich food and the blood-count line', heavy && /iron-rich/i.test(all(heavy)) && /blood count and a ferritin test/.test(heavy.blood) && /never suggests an iron dose/.test(heavy.blood));
check('…with iron-rich dishes one tap away', heavy.foods.some(f => /qeema|cholay|daal|palak/i.test(f.name)), heavy.foods.map(f => f.name).join());
check('bleeding today (a period start she tapped) → iron-rich choices even with nothing else logged', /iron-rich/.test(all(CY.card(S({}), { now: NOW, bleeding: true }))));
for (const [n, c] of [['cravings', cr], ['pain', pain], ['heavy', heavy], ['low energy', CY.card(S({}), { now: NOW, hook: { kinds: ['lowEnergy'] } })]])
  check(`${n}: kind wording only (no restriction, weight, calorie or phase talk)`, !BAD.test(all(c)), (all(c).match(BAD) || [])[0]);
const safe = CY.card(S({ cravings: 3 }), { now: NOW, safe: true });
check('calorie-free mode or an eating problem: no portions, no dishes, the hand-over to QK', safe.foods.length === 0 && !/portion/.test(all(safe)) && /tell QK in Chat/.test(all(safe)) && !BAD.test(all(safe)));
check('food ideas respect her rules: vegetarian gets no qeema', !CY.card(S({}), { now: NOW, hook: hk, rules: { diet: 'veg' } }).foods.some(f => /qeema|gosht/i.test(f.name)));
check('…and condition guards: with gout, no organ meat is ever offered', CY.card(S({}), { now: NOW, hook: hk, rules: C.applyToRules({ diet: 'all' }, { profile: { healthFlags: ['gout'] } }) }).foods.every(f => refAllowed({ t: 'dish', id: f.id }, C.applyToRules({ diet: 'all' }, { profile: { healthFlags: ['gout'] } }))));
check('the hook\'s 3-month signal is passed on for the calorie hold', CY.signals(S({}), NOW, { kinds: [], holdDeficit: true }).holdDeficit === true && CY.signals(S({}), NOW, null).holdDeficit === false);
check('Home gets one short line', CY.homeLine(S({ cravings: 2 }), { now: NOW }).text === cr.lines[0]);
check('a man who logs cravings gets the same kind line', CY.card(S({ cravings: 2 }, { sex: 'male' }), { now: NOW }) !== null);

/* ---------- learning ---------- */
const ideas = [{ id: 'shake', label: 'Protein shake', ref: { t: 'dish', id: 'protein_shake' } }, { id: 'eggs', label: '2 boiled eggs', ref: { t: 'dish', id: 'boiled_egg' } }, { id: 'daal', label: '1 katori daal', ref: { t: 'dish', id: 'daal_masoor' } }];
const LS = () => ({ profile: {}, food: { log: [] } });
let s = LS();
check('nothing logged, nothing shown → ideas unchanged, no notes', JSON.stringify(L.adjust(s, ideas, { now: NOW }).ideas) === JSON.stringify(ideas) && L.adjust(s, ideas, { now: NOW }).notes.length === 0);
s.food.log = [1, 3, 6, 9].map(d => ({ ref: { t: 'dish', id: 'daal_masoor' }, at: NOW - d * DAY, kcal: 150 }));
let a = L.adjust(s, ideas, { now: NOW });
check('a food logged on 4 of the last 28 days comes first, with the reason', a.ideas[0].id === 'daal' && /comes first because you logged it on 4 of the last 28 days/.test(a.notes[0].text));
check('two days is not a habit yet', L.adjust({ profile: {}, food: { log: s.food.log.slice(0, 2) } }, ideas, { now: NOW }).ideas[0].id === 'shake');
L.undo(s, a.notes[0].id);
check('Undo puts the order back', L.adjust(s, ideas, { now: NOW }).ideas[0].id === 'shake');
s = LS(); for (let d = 0; d < 5; d++) L.noteShown(s, ideas.slice(0, 1), NOW - d * DAY);
a = L.adjust(s, ideas, { now: NOW });
check('an idea shown on 5 days and never picked is dropped, with the reason', !a.ideas.some(i => i.id === 'shake') && /never picked/.test(a.notes[0].text));
check('showing it twice on one day counts once', (x => (L.noteShown(x, ideas, NOW), L.noteShown(x, ideas, NOW + 3600e3), x.food.learn.seen['dish:protein_shake'].days.length === 1))(LS()));
const s2 = LS(); for (let d = 0; d < 5; d++) L.noteShown(s2, ideas.slice(0, 1), NOW - d * DAY); L.noteTapped(s2, ideas[0]);
check('one tap and it is not "skipped"', L.adjust(s2, ideas, { now: NOW }).ideas.some(i => i.id === 'shake'));
L.undo(s, a.notes[0].id);
check('Undo brings a dropped idea back', L.adjust(s, ideas, { now: NOW }).ideas.some(i => i.id === 'shake'));
const s3 = LS(); for (let d = 0; d < 5; d++) L.noteShown(s3, ideas, NOW - d * DAY);
check('the list is never emptied by learning', L.adjust(s3, ideas, { now: NOW, min: 1 }).ideas.length >= 1);
s = LS(); s.food.log = [1, 3, 6, 9].map(d => ({ ref: { t: 'dish', id: 'daal_masoor' }, at: NOW - d * DAY }));
check('learning never brings back a food a rule or guard keeps out', !L.adjust(s, ideas, { now: NOW, allow: ref => ref.id !== 'daal_masoor' }).ideas.some(i => i.id === 'daal'));
L.setOn(s, false);
check('switched off → nothing is re-ordered or dropped', L.adjust(s, ideas, { now: NOW }).ideas[0].id === 'shake' && L.isOn(s) === false);
L.setOn(s, true); L.forget(s);
check('forget clears what was learned', Object.keys(s.food.learn.seen).length === 0 && L.isOn(s));
check('every learned change is one sentence', [...L.adjust((x => (x.food.log = [1, 3, 6].map(d => ({ ref: ideas[2].ref, at: NOW - d * DAY })), x))(LS()), ideas, { now: NOW }).notes].every(n => n.text.split('. ').length <= 2 && n.id));

/* ---------- Ramadan day ---------- */
const T = { kcal: 2200, protein: 140 }, plan = { meals: [{ name: 'Breakfast' }, { name: 'Lunch' }, { name: 'Snack' }, { name: 'Dinner' }] };
const day = R.ramadanDay({ profile: { weightKg: 75, sex: 'male' } }, { t: T, plan, trainDay: true });
check('three sittings: sehri, iftar and a later meal, adding up to the day', day.meals.map(m => m.name).join() === 'Sehri,Iftar,Late' && Math.abs(day.meals.reduce((x, m) => x + m.kcal, 0) - 2200) <= 20 && Math.abs(day.meals.reduce((x, m) => x + m.protein, 0) - 140) <= 10);
check('the member\'s own plan meals are placed in the fasting day', day.meals[0].from.includes('Breakfast') && day.meals[1].from.includes('Lunch') && day.meals[2].from.includes('Dinner'));
check('fluids are spread between iftar and sehri, with the day\'s own water goal', /between iftar and sehri/.test(day.fluids[0]) && /\d L/.test(day.fluids[0]));
check('training: before iftar for easy work, about 3 hours after for hard work, 10–30% off the hardest', /1–2 hours before iftar/.test(day.training[0]) && /3 hours after iftar/.test(day.training[1]) && /10–30%/.test(day.training[2]));
check('calorie-free mode: no calorie figure in the Ramadan day', R.ramadanDay({ profile: { weightKg: 75 } }, { t: T, plan, showKcal: false }).meals.every(m => m.kcal === undefined && m.protein > 0));
for (const f of ['diabetes', 'insulin', 'kidney', 'pregnant', 'breastfeeding'])
  check(`${f}: the app does not plan the fast; it says to plan it with the doctor`, (d => d.doctorFirst === true && /plan your fast with your doctor/.test(d.text) && !d.meals)(R.ramadanDay({ profile: { weightKg: 75, healthFlags: [f] } }, { t: T, plan })));
check('a fluid limit (heart condition) replaces the litres with the doctor line', /fluid amount your doctor gave you/.test(R.ramadanDay({ profile: { weightKg: 75, healthFlags: ['heart'] } }, { t: T, plan }).fluids[0]));
const rtxt = JSON.stringify(day);
check('no banned or moralising words in the Ramadan day', !/\b(accurate|validated|diagnos\w*|treats?|cures?|unlock|elevate|cheat|guilt)\b/i.test(rtxt));

console.log(fails ? `\n${fails} failed` : '\nfood-care: all pass');
process.exit(fails ? 1 : 0);
