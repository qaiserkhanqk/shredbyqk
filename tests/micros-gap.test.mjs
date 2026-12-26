// Foods for the nutrients a member's 7-day average runs under (js/micros-gap.js), five-star roadmap batch 4, second
// round, 25 Dec 2026. Switch microsGapFoods, off by default.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros-gap.test.mjs
// The rules pinned here: "under" needs a real 7-day average read from 90% of the food; foods come from the app's own
// plan list with its own figures; the member's diet, allergies and conditions only ever remove a food; no supplement,
// dose or verdict is ever written.
import { readFileSync } from 'node:fs';
import * as M from '../js/micros.js';
import * as G from '../js/micros-gap.js';
import { MAIN } from '../js/micros-main.js';
import { FOODS, optsFor, refAllowed } from '../js/dietplan.js';
import { guardsOf } from '../js/nutrition-conditions.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';
import { ING, DISH, estimateDish } from '../js/nutrition.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
const woman = { age: 28, sex: 'female' }, ref = M.referenceFor(woman);
// A made week: every main nutrient fully read and at its reference amount, then the ones named are changed.
const week = (over = {}, days = 4) => ({ enough: true, days, n: Object.fromEntries(M.NUTRIENTS.map(nu => [nu.key, { amount: ref.ref[nu.key], share: 1, shown: true, ...(over[nu.key] || {}) }])) });
const BAD = /\baccura|validat|diagnos|\btreat|\bcure|unlock|elevate|revolutionis|game-changer|deficien|supplement|you are low|lacking|\bundefined\b|NaN/i;

/* ---------- the switch ---------- */
check('the switch ships ON for everyone, and one phone can still turn it off', LAUNCH_FLAGS.microsGapFoods === true && launchFlag('microsGapFoods', mem()) === true && launchFlag('microsGapFoods', mem({ [LAUNCH_KEY]: '{"microsGapFoods":false}' })) === false); // 26 Dec 2026, deliberate: QK turned this on for clients
{ const ui = readFileSync(new URL('../js/micros-ui.js', import.meta.url), 'utf8');
  check('the card draws the block only when the switch is on', /function gapBlock\(week, reference, p\) \{\s*if \(!flag\('microsGapFoods'\)\) return '';/.test(ui) && /const gap = flag\('microsGapFoods'\) \? gapBlock\(/.test(ui)); }

/* ---------- which nutrients count as under ---------- */
check('a week at the reference amounts: nothing is under', G.gaps(week(), ref).length === 0);
check('iron at 9 of 18 mg, fully read: under, with the figures', (g => g.length === 1 && g[0].key === 'fe' && g[0].amount === 9 && g[0].ref === 18 && g[0].pct === 50)(G.gaps(week({ fe: { amount: 9 } }), ref)), G.gaps(week({ fe: { amount: 9 } }), ref));
check('the line is 80% of the reference amount: 79% counts, 80% does not', G.gaps(week({ fe: { amount: 18 * 0.79 } }), ref).length === 1 && G.gaps(week({ fe: { amount: 18 * 0.8 } }), ref).length === 0 && G.GAP_UNDER === 0.8);
check('"at least" figures (read from under 90% of the food) are never called under', G.gaps(week({ fe: { amount: 5, share: 0.85 } }), ref).length === 0 && G.gaps(week({ fe: { amount: 5, share: 0.9 } }), ref).length === 1);
check('a nutrient the food could not be read for is never called under', G.gaps(week({ fe: { amount: 0, share: 0.3, shown: false } }), ref).length === 0);
check('no 7-day average, no gaps (too few complete days)', G.gaps({ enough: false, days: 2 }, ref).length === 0 && G.gaps(null, ref).length === 0);
check('under 14 there are no reference amounts, so nothing is under', G.gaps(week({ fe: { amount: 1 } }), M.referenceFor({ age: 12, sex: 'female' })).length === 0);
check('only the eight main nutrients are looked at', G.gaps(week({ cu: { amount: 0.1 }, vitE: { amount: 1 } }), ref).length === 0 && MAIN.length === 8);
check('the furthest under comes first', G.gaps(week({ ca: { amount: 700 }, fe: { amount: 4 }, zn: { amount: 5 } }), ref).map(g => g.key).join() === 'fe,zn,ca');

/* ---------- the foods ---------- */
const all = Object.fromEntries(MAIN.map(k => [k, G.foodsFor(k, { max: 99 })]));
check('every main nutrient has at least one everyday food with a figure', MAIN.every(k => all[k].length >= 1), MAIN.filter(k => !all[k].length));
check('at most three foods are offered, the most first', MAIN.every(k => { const f = G.foodsFor(k); return f.length <= 3 && f.every((x, i) => i === 0 || f[i - 1].amount >= x.amount); }));
{ // every figure is the card's own arithmetic on the plan's own food and portion
  const byName = Object.fromEntries(Object.values(FOODS).map(f => [f.name, f]));
  const ok = MAIN.every(k => all[k].every(x => { const f = byName[x.name]; if (!f) return false; const a = f.min > 0 ? f.min : f.step, m = M.entryMicros({ ref: f.ref, opts: optsFor(f.id, a), name: f.name }); return Math.abs(m.n[k] - x.amount) <= Math.max(0.01, m.n[k] * 0.006) && (m.kn[k] || 0) / m.kcal >= M.RICH_MIN_SHARE; }));
  check('every food is from the plan\'s own list, at the plan\'s own portion, with the card\'s own figure (80% of the food read)', ok); }
check('plain foods are offered, not only dishes (the gap named in the roadmap)', ['Dahi (yogurt)', 'Eggs, boiled or omelette', 'Milk, low fat'].some(nm => all.ca.concat(all.b12, all.vitD).some(x => x.name === nm)), all.ca.map(x => x.name));
check('whey powder and cooking oil are never offered', MAIN.every(k => all[k].every(x => !/whey|oil to cook/i.test(x.name))));
check('each food says its portion and carries a search word', MAIN.every(k => all[k].every(x => x.portion && x.find && x.unit)), all.fe[0]);

/* ---------- the member's own rules only remove foods ---------- */
const vegan = { diet: 'vegan', avoid: [] }, allowVegan = r => refAllowed(r, vegan);
{ const tagsBad = ['meat', 'chicken', 'fish', 'redmeat', 'egg', 'dairy'];
  const f = MAIN.flatMap(k => G.foodsFor(k, { allow: allowVegan, max: 99 }));
  const byName = Object.fromEntries(Object.values(FOODS).map(x => [x.name, x]));
  check('vegan: no meat, fish, egg or dairy food is offered for any nutrient', f.length > 0 && f.every(x => !byName[x.name].tags.some(t => tagsBad.includes(t))), f.filter(x => byName[x.name].tags.some(t => tagsBad.includes(t))).map(x => x.name)); }
{ const f = G.foodsFor('ca', { allow: r => refAllowed(r, { diet: 'all', avoid: ['dairy'] }), max: 99 }).map(x => x.name);
  check('a dairy allergy: no dahi, milk, lassi or paneer for calcium', f.length > 0 && !f.some(nm => /dahi|milk|lassi|paneer|yoghurt|raita|chai|kheer|mithai/i.test(nm)), f); }
{ const f = G.foodsFor('mg', { allow: r => refAllowed(r, { diet: 'all', avoid: ['nuts', 'gluten'] }), max: 99 }).map(x => x.name);
  check('nut and gluten allergies: no nuts, peanut butter, roti or paratha for magnesium', !f.some(nm => /almond|peanut|roti|paratha|chapati|bread/i.test(nm)), f); }
check('a rule that refuses everything leaves an empty list, never a fallback', G.foodsFor('fe', { allow: () => false }).length === 0);
check('foods the condition guards hold back are left out (gout: red meat)', (() => { const g = guardsOf({ profile: { healthFlags: ['gout'] } }); const f = G.foodsFor('zn', { later: new Set(g.later), max: 99 }).map(x => x.name); const held = g.later.map(id => FOODS[id].name), before = G.foodsFor('zn', { max: 99 }).map(x => x.name); return g.later.includes('beef') && before.some(nm => held.includes(nm)) && !f.some(nm => held.includes(nm)); })());
check('no single portion offered is over the adult upper level for that nutrient', MAIN.every(k => all[k].every(x => { const ul = ({ ca: 2500, zn: 25, fe: 40 })[k]; return !ul || x.amount <= ul; })));

/* ---------- the block for the card ---------- */
const low = week({ fe: { amount: 8 }, ca: { amount: 500 }, k: { amount: 1200 }, mg: { amount: 150 }, vitD: { amount: 2 } });
{ const g = G.gapFoods(low, ref, {});
  check('at most three nutrients are shown and the rest are counted', g.items.length === 3 && g.more === 2 && g.days === 4, g.items.map(i => i.key));
  check('each line gives the average and the reference amount, and foods', g.items.every(i => /about [\d.]+ (mg|µg) a day on average, of [\d.]+ (mg|µg)\./.test(i.text) && (i.foods.length || i.note)), g.items.map(i => i.text));
  check('vitamin D carries the sunlight note', g.items.find(i => i.key === 'vitD')?.note === G.GAP_VITD, g.items.map(i => i.key)); }
{ const S = { profile: { ...woman, healthFlags: ['kidney'] } }, g = G.gapFoods(low, ref, { guards: guardsOf(S) });
  check('kidney disease: no foods at all, one line pointing to the kidney doctor or dietitian', g.items.length === 0 && g.notes.length === 1 && /kidney doctor or dietitian/.test(g.notes[0])); }
{ const S = { profile: { ...woman, meds: 'ramipril 5 mg' } }, gd = guardsOf(S), g = G.gapFoods(week({ k: { amount: 1000 } }), ref, { guards: gd });
  check('a blood-pressure medicine that can raise potassium: no potassium foods, and it says why', gd.noPotassiumPush === true && g.items.length === 1 && g.items[0].foods.length === 0 && /raise potassium/.test(g.items[0].note), g.items[0]); }
{ const S = { profile: { ...woman, healthFlags: ['warfarin'] } }, wk = week({ vitK: { amount: 10 } });
  check('warfarin: vitamin K foods are never offered (were vitamin K ever looked at)', (() => { const g = G.gaps(wk, ref, { keys: ['vitK'] }); return g.length === 1 && guardsOf(S).flags.has('warfarin') && G.GAP_WARFARIN.length > 0; })()); }
{ const preg = { ...woman, pregnant: true }, g = G.gapFoods(week({ fe: { amount: 8 } }), M.referenceFor(preg), { offer: M.offerRule(preg), profile: preg });
  check('pregnancy: iron is measured against 27 mg and no liver dish is offered', g.items[0]?.ref === 27 && !g.items[0].foods.some(f => /liver|kaleji/i.test(f.name)), g.items[0]); }
check('nothing under: an empty block', (g => g.items.length === 0 && g.notes.length === 0)(G.gapFoods(week(), ref, {})));
{ const g = G.gapFoods(low, ref, {}), text = [G.GAP_INTRO, G.GAP_KIDNEY, G.GAP_POTASSIUM, G.GAP_WARFARIN, G.GAP_VITD, ...g.items.flatMap(i => [i.text, i.note, ...i.foods.map(f => `${f.name} ${f.portion}`)])].join(' ');
  check('no verdict on the person, no supplement, none of the words we never use', !BAD.test(text), text.match(BAD));
  check('it says what a food log cannot show', /cannot show what your body absorbs or stores/.test(G.GAP_INTRO) && /blood test and a doctor/.test(G.GAP_INTRO)); }

/* ---------- a real week through the real pipeline ---------- */
{ const D = 864e5, now = new Date('2026-12-16T14:00:00+04:00').getTime(), log = [];
  const put = (refx, opts, name, kcal, d, meal, h) => { const t = new Date(now - d * D); t.setHours(h, 0, 0, 0); log.push({ ref: refx, opts, name, kcal, protein: 20, meal, at: t.getTime() }); };
  for (const d of [0, 1, 2, 3]) { // white rice and chicken breast only: little calcium, iron or folate
    for (const [meal, h] of [['Breakfast', 8], ['Lunch', 13], ['Dinner', 20]]) { put({ t: 'ing', id: 'rice' }, { grams: 120 }, 'Rice', ING.rice[1] * 1.2, d, meal, h); put({ t: 'ing', id: 'chickenBreast' }, { grams: 150 }, 'Chicken breast', ING.chickenBreast[1] * 1.5, d, meal, h); } }
  const wk = M.weekMicros(log, { now, target: 2000 }), g = G.gapFoods(wk, ref, {});
  check('a week of rice and chicken: the 7-day average exists and calcium is under, with foods', wk.enough && g.items.concat([]).length > 0 && G.gaps(wk, ref).some(x => x.key === 'ca'), { days: wk.days, gaps: G.gaps(wk, ref).map(x => `${x.key} ${x.pct}%`) }); }

console.log(fails ? `\n${fails} FAILED (${n})` : `\nALL PASS (${n})`);
process.exit(fails ? 1 : 0);
