// QK, 1 Jan 2027 (food allergies: enter once, used everywhere). Every place that names a food follows the one answer, and
// "not answered", "Not sure" or "Yes" with nothing ticked is never read as "no allergies". ROOT: run it on another copy.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const load = f => import(pathToFileURL(resolve(process.env.ROOT || '.', 'js', f)).href);
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', typeof d === 'string' ? d : JSON.stringify(d)); } };
const [WK, SC, RP, CF, GG, GUT, PM, FAM, BT, SU, W, BP, BR] = await Promise.all(['weekly.js', 'scores.js', 'ramadan-plan.js', 'cycle-food.js', 'gutguide.js', 'gut.js', 'plan-micros.js', 'family.js', 'brain-today.js', 'supplements.js', 'weekplan.js', 'bloodsplan.js', 'brain-rules.js'].map(load));
const DAY = 864e5, NOW = new Date(2026, 10, 22, 21, 0).getTime();
// Full days, low in protein, with enough fruit: the protein tip and the "eat enough" tip are the ones on show.
const days = kcal => Array.from({ length: 7 }, (_, d) => [['Lunch', 8], ['Dinner', 2]].map(([meal, h]) => ({ at: NOW - d * DAY - h * 36e5, name: 'Rice', meal, ref: { t: 'dish', id: 'plain_rice' }, grams: 300, kcal, protein: 10, carbs: 90, fat: 1 }))
  .concat({ at: NOW - d * DAY - 5 * 36e5, name: 'Apple', meal: 'Snack', ref: { t: 'dish', id: 'apple' }, grams: 450, kcal: 230, protein: 1, carbs: 60, fat: 0 })).flat();
const log = days(450);
const profile = { weightKg: 80, heightCm: 178, age: 30, sex: 'male', goal: 'muscle', activity: 'mid' };
const member = food => ({ profile: { ...profile }, food: { log, prefs: {}, ...food } });
const said = avoid => ({ allergyState: avoid.length ? 'known' : 'none', allergyAt: 1, restrict: { avoid, noTags: [] } });
const ALL = ['dairy', 'egg', 'fish', 'nuts', 'peanut', 'gluten'];
const WORD = { dairy: /\b(dahi|milk|lassi|raita|doodh|paneer|yoghurt|dairy)\b/i, egg: /\beggs?\b/i, fish: /\b(fish|salmon|sardines?)\b/i, nuts: /\b(nuts|almonds?|walnuts?)\b/i, peanut: /\bpeanut/i, gluten: /\b(roti|atta|naan|bread|oats)\b/i };
const texts = {
  'weekly report': S => WK.weekReport({ food: S.food, log, profile, now: NOW }).focus.map(f => `${f.title} ${f.tip}`).join(' '),
  'score tip': S => JSON.stringify(SC.nutritionScore({ ...S, food: { ...S.food, log: days(1300) } }, NOW)),
  'sehri line': S => (RP.ramadanDay(S, {}).meals || []).map(m => m.line).join(' '),
  'family tips': S => FAM.emphasis({ ...S, family: { status: 'reported', kept: true, usePlan: true, rows: [{ k: 'bone', who: 'mother' }, { k: 'bp', who: 'mother' }, { k: 'diabetes', type: 'type2', who: 'mother' }] } }).map(x => x.text).join(' '),
  'blood result foods': S => SU.fromBloods([{ id: 'ferritin', name: 'Ferritin', value: 9, date: '2026-11-20', band: 'outside', side: 'below' }], SU.contextOf(S)).flatMap(x => x.food).join(' '),
};
const open = { 'not answered': {}, 'not sure': { allergyState: 'unknown', allergyAt: 1 }, 'yes, nothing ticked': { allergyState: 'known', allergyAt: 1, restrict: { avoid: [] } } };
for (const [place, get] of Object.entries(texts)) {
  const none = get(member(said([])));
  ok(`${place}: names foods for someone who said None`, ALL.some(a => WORD[a].test(none)), none.slice(0, 200));
  for (const a of ALL) { const t = get(member(said([a]))); ok(`${place}: ${a} kept out when told`, !WORD[a].test(t), t.slice(0, 260)); }
  for (const [k, f] of Object.entries(open)) { const t = get(member(f)), hit = ALL.filter(a => WORD[a].test(t)); ok(`${place}: ${k} is not "no allergies"`, !hit.length, `${hit} in ${t.slice(0, 220)}`); }
}
for (const [k, f] of Object.entries(open)) {
  ok(`gut ideas: ${k}`, !GG.suggestable(member(f), 'almond') && !GG.suggestable(member(f), 'dahi'));
  ok(`gut plan: ${k}`, !GUT.gutPlan(member(f)).food.some(x => x.id === 'fermented'));
  ok(`week plan: ${k}`, ALL.every(a => W.constraints(member(f)).rules.avoid.includes(a)));
  ok(`an agreed week is not touched: ${k}`, W.constraints(member(f), { own: true }).rules.avoid.length === 0);
}
ok('week plan: None opens it', !W.constraints(member(said([]))).rules.avoid.length);
ok('week plan: a told allergy also holds an agreed week', W.constraints(member(said(['egg'])), { own: true }).rules.avoid.includes('egg'));
ok('the meal plan\'s own answer counts as an answer', W.constraints(member({ planAnswers: { avoid: [] } })).rules.avoid.length === 0);
ok('"Not sure" is never told "what you avoid"', /pn\.ideas\.length \|\| !simpleLook\(\) \|\| !allergyOpen\(F\(\)\)/.test((await import('node:fs')).readFileSync(resolve(process.env.ROOT || '.', 'js/food.js'), 'utf8')));
// Supplement suggestions: whey and fish oil are never simply offered before there is an answer.
{ const R = food => { const S = member(food); return SU.guide({ ...SU.contextOf(S), age: 30, confirmedNone: true, goal: 'muscle', proteinTarget: 150, proteinAvg: 60, loggedDays: 10, fishDays: 0 }); };
  const names = x => JSON.stringify((Array.isArray(x) ? x : x.items || []).map(i => [i.name, i.why]));
  ok('supplements: None gives the plain names', /Whey protein/.test(names(R(said([])))) && /"Fish oil/.test(names(R(said([])))), names(R(said([]))));
  for (const [k, f] of Object.entries(open)) { const t = names(R(f)); ok(`supplements: ${k}`, !/"Whey|"Fish oil/.test(t) && !/Food first: [^.]*(egg|fish|yoghurt)/.test(t), t); }
  ok('supplements: a dairy allergy gives no whey', !/whey/i.test(names(R(said(['dairy']))))); }
// Blood plan: the sentence follows an allergy told after the result was read.
{ const S = member(said([])); S.longevity = { bloods: [{ id: 'b12', value: 100, unit: 'pmol/L', si: 100, at: NOW - DAY, lo: 148, hi: 664 }] }; BP.update(S, NOW);
  const t = () => Object.values(S.bloodPlan?.changes || {}).filter(c => c.action === 'b12Foods').map(c => c.text).join(); const before = t();
  S.food.restrict.avoid = ['egg', 'dairy']; S.food.allergyState = 'known'; BP.update(S, NOW + 1000);
  ok('blood plan: the B12 line is there and follows', /eggs/.test(before) && t() && !WORD.egg.test(t()) && !WORD.dairy.test(t()), [before, t()]); }
console.log(bad ? `food-names: ${bad} of ${n} FAILED` : `food-names: all ${n} pass`); process.exit(bad ? 1 : 0);
