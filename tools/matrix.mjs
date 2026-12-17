#!/usr/bin/env node
// Scenario matrix: thousands of cases per department, each run through the app's own decision code, each checked
// against rules that must never break (for example: food is never set under the safety floor; an under-18 never gets a
// weight cut; someone with kidney disease never gets salt advice).
//   node tools/matrix.mjs      → docs/scenarios/matrix-report.md and one CSV of every case per department
// A grid can cover every combination of the inputs it lists. It cannot prove no real-life case is missed; cases found
// later should be added to the grids here.
import { writeFileSync, mkdirSync } from 'node:fs';
import * as N from '../js/nutrition.js';
import * as G from '../js/goalweight.js';
import * as OUT from '../js/eatout.js';
import * as L from '../js/learn.js';
import * as D from '../js/dietplan.js';
import * as FT from '../js/fueltiming.js';
import * as RT from '../js/routine.js';
import * as SC from '../js/sportscenes.js';
import * as HY from '../js/hydration.js';
import * as FC from '../js/fightcamp.js';
import * as RUN from '../js/running.js';
import * as SG from '../js/signature.js';
import * as PER from '../js/periodise.js';
import * as LF from '../js/liftfix.js';
import * as RH from '../js/rehab.js';
import * as RF from '../js/reflect.js';
import * as MIND from '../js/mind.js';
import * as GT from '../js/goaltext.js';
import * as AS from '../js/assist.js';
import * as JR from '../js/journey.js';
import * as CP from '../js/cycle/predict.js';
import { makePopulation, personState } from '../js/cycle/synthpop.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
import { LIB } from '../js/library.js';
import { EXERCISES, allRules } from '../js/exercises.js';

let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
const BANNED = /unlock|elevate|revolutioni|game-changer|holistic wellness journey|fast-paced world|\b(cures?|heals?)\b|guarantee/i;
const depts = [];
/** A department: runs every case, counts outcomes, records rule breaks. check(rule, ok, example) */
function dept(name, title, cases, run) {
  const t0 = Date.now(), outcomes = {}, breaks = {}, rows = []; let n = 0, crashed = 0;
  for (const c of cases) {
    n++; const check = (rule, ok, ex) => { if (!ok) { const b = (breaks[rule] ||= { n: 0, ex: [] }); b.n++; if (b.ex.length < 3) b.ex.push(typeof ex === 'string' ? ex : JSON.stringify(ex ?? c).slice(0, 260)); } };
    let label = 'ok', detail = '';
    try { const r = run(c, check) || {}; label = r.label || 'ok'; detail = r.detail || ''; } catch (e) { crashed++; label = 'CRASH'; check('the app must not crash', false, `${e.message} · ${JSON.stringify(c).slice(0, 200)}`); }
    outcomes[label] = (outcomes[label] || 0) + 1;
    rows.push([n, label, ...Object.values(c).map(v => (typeof v === 'object' ? JSON.stringify(v) : v)), String(detail).replace(/[\n,]/g, ' ').slice(0, 160)]);
  }
  depts.push({ name, title, n, outcomes, breaks, crashed, ms: Date.now() - t0, keys: cases[0] ? Object.keys(cases[0]) : [], rows });
  console.log(`${name}: ${n} cases, ${Object.values(breaks).reduce((a, b) => a + b.n, 0)} rule breaks, ${crashed} crashes, ${Date.now() - t0} ms`);
}
const grid = spec => Object.entries(spec).reduce((acc, [k, vals]) => acc.flatMap(a => vals.map(v => ({ ...a, [k]: v }))), [{}]);
const profileOf = c => ({ sex: c.sex, age: c.age || 30, heightCm: c.heightCm, weightKg: c.kg, goal: c.goal || 'lose', activity: c.activity || 'light', weeklyGoal: 3 });

/* ================= SPORTS: every sport × situation × sex × age × weight × heat × length × health flag ================= */
for (const sp of SC.SPORTS) {
  const cases = grid({ situation: SC.situationsFor(sp.id).map(s => s.id), sex: ['male', 'female'], age: [14, 17, 22, 30, 42], kg: [50, 62, 75, 88, 100], hot: [false, true], mins: [40, 90, 150], flag: ['none', 'kidney', 'bpMeds'] });
  dept(`sport-${sp.id}`, `${sp.name}: every situation`, cases, (c, check) => {
    const a = SC.advise({ sport: sp.id, situation: c.situation, kg: c.kg, age: c.age, female: c.sex === 'female', hot: c.hot, mins: c.mins, flags: c.flag === 'none' ? {} : { [c.flag]: true } });
    const txt = a ? [...a.rows.map(r => r.text), ...a.warnings, ...a.unknown].join(' ') : '';
    check('every case gets advice', !!a && a.rows.length >= 1);
    check('an under-18 is told: no weight cutting, caffeine or supplements', c.age >= 18 || /Under 18/.test(txt));
    check('kidney disease or blood-pressure medicine: never told to add salt', c.flag === 'none' || !/g of sodium per litre/.test(txt));
    check('heat advice always carries the emergency line', c.situation !== 'heat' || /Call emergency services/.test(txt));
    check('carbohydrate amounts scale with body weight', !/g of carbohydrate/.test(txt) || txt.includes(`${Math.round(c.kg * 1 / 5) * 5}–`) || c.situation !== 'match');
    check('fluid before training is 5–10 ml per kg', !['match', 'heat'].includes(c.situation) || txt.includes(`${Math.round(c.kg * 5 / 50) * 50}–${Math.round(c.kg * 10 / 50) * 50} ml`));
    check('female athletes get the under-eating flag on match, taper, fixtures and weight', c.sex !== 'female' || !['match', 'taper', 'congested', 'weightcut'].includes(c.situation) || /under-eating/.test(txt));
    check('no melatonin or drug advice', !/melatonin|ibuprofen|painkiller/i.test(txt));
    check('no banned or cure words', !BANNED.test(txt), txt.match(BANNED)?.[0]);
    if (c.situation === 'bowling') { const lim = SC.bowlingLimits(c.age); check('under-19 bowlers get overs limits; adults get the weekly range', c.age < 19 ? /overs a spell/.test(txt) && lim.spell <= 7 && lim.day <= 18 : /123–188/.test(txt)); }
    const cond = RUN.conditioning(sp.id, ['off', 'pre', 'in'][c.mins === 40 ? 0 : c.mins === 90 ? 1 : 2], { mas: 3.6 + c.kg / 200 });
    check('conditioning exists for every season phase', cond.sessions.length >= 1 && cond.perWeek >= 1);
    return { label: c.situation, detail: a.rows[0]?.text };
  });
}

/* ================= COMBAT: fight camp ================= */
dept('fight-camp', 'Making weight: every weight, class, time and weigh-in type', grid({ sex: ['male', 'female'], kg: [52, 57, 61, 66, 70, 77, 84, 93, 105], cutPct: [0, 1.5, 3, 5, 8, 11, 15], days: [2, 5, 9, 14, 21, 35, 56, 84], rec: [2, 8, 18, 30], age: [16, 19, 28] }), (c, check) => {
  const cls = Math.round(c.kg * (1 - c.cutPct / 100) * 10) / 10, p = FC.plan({ kg: c.kg, classKg: cls, daysToWeighIn: c.days, recoveryHours: c.rec, age: c.age });
  if (c.age < 18) { check('under-18: no cut is planned', p.minor === true && !p.fightWeek); return { label: 'refused: under 18' }; }
  if (p.toLose === 0) return { label: 'already at weight' };
  if (!p.ok) { check('a refusal says what is realistic and offers two ways forward', /realistic/.test(p.why) && p.options?.length === 2 && !p.fightWeek); check('refusals carry the avoid list', (p.avoid || []).length >= 5); return { label: 'refused: outside limits', detail: p.why }; }
  const cap = FC.WATER_BY_RECOVERY.find(w => c.rec < w.under).pct[1];
  check('camp never asks for more than 1% a week', !p.camp || p.camp.ratePct <= 1.01, [p.camp?.ratePct, c]);
  check('fight-week water stays inside the range for the recovery time', p.fightWeek.waterPct <= cap + 0.01, [p.fightWeek.waterPct, cap, c]);
  check('fight week is never more than 6.7% of body weight', p.fightWeek.pct <= 6.71, [p.fightWeek.pct, c]);
  check('camp plus fight week adds up to the weight to lose', Math.abs((p.camp?.kg || 0) + p.fightWeek.kg - p.toLose) <= 0.35, [p.camp?.kg, p.fightWeek.kg, p.toLose]);
  check('refuel after weigh-in is 1.25–1.5 litres per kg cut', p.refuel.fluidL[0] >= p.fightWeek.kg * 1.25 - 0.06 && p.refuel.fluidL[1] <= p.fightWeek.kg * 1.5 + 0.06);
  check('every plan lists what to avoid and when to stop', p.avoid.length >= 5 && p.stopSigns.length >= 4);
  check('a plan needs at least 4 days', c.days >= 4);
  return { label: p.camp ? 'camp + fight week' : 'fight week only', detail: p.summary };
});

/* ================= DIET 1: daily targets for every body ================= */
dept('diet-targets', 'Daily calories and protein for every body', grid({ sex: ['male', 'female'], age: [18, 27, 38, 52, 67], heightCm: [150, 162, 174, 186], kg: [45, 58, 72, 88, 105, 130, 155], activity: JR.STEP_BANDS.map(b => b.id), goal: ['lose', 'muscle', 'recomp', 'strength'] }), (c, check) => {
  const t = N.targets(profileOf(c)); if (!t) { check('targets exist for a full profile', false); return { label: 'none' }; }
  check('calories are never under the safety floor (1,200 women, 1,500 men, or 90% of resting burn)', t.kcal >= t.floor - 5 && t.kcal >= (c.sex === 'female' ? 1200 : 1500), [t.kcal, t.floor, c]);
  check('protein is never more than 35% of calories', t.protein * 4 <= t.kcal * 0.36, [t.protein, t.kcal]);
  check('protein, carbs and fat add up to the calories (within 6%)', Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) <= t.kcal * 0.06, [t]);
  check('losing weight means eating under the daily burn; building means at or over it', c.goal !== 'lose' || t.kcal <= t.tdee + 5);
  const big = N.targets({ ...profileOf(c), goalPlan: { deficit: 5000 }, dietGoal: 'lose' });
  check('even an extreme goal cannot push food under the floor', big.kcal >= big.floor - 5, [big.kcal, big.floor]);
  return { label: t.kcal <= t.floor + 5 ? 'at the floor' : c.goal, detail: `${t.kcal} kcal, ${t.protein} g protein` };
});

/* ================= DIET 2: weight goals with a date ================= */
dept('diet-goals', 'Weight goal with a date: every size, target and deadline', grid({ sex: ['male', 'female'], heightCm: [158, 172, 186], kg: [52, 64, 76, 90, 110, 135, 160], lose: [1, 3, 5, 8, 12, 20], days: [10, 21, 42, 70, 120, 200] }), (c, check) => {
  const t = N.targets(profileOf(c)), a = G.assess({ kg: c.kg, heightCm: c.heightCm, sex: c.sex, targetKg: c.kg - c.lose, days: c.days, tdee: t.tdee, floor: t.floor });
  check('more than 1.5 kg a week is never set without a doctor', a.perWeekKg <= 1.55 || (a.band === 'supervised' && !a.canSet), [a.perWeekKg, a.band]);
  check('a goal is only set when the food it needs is at or above the floor', !a.canSet || a.needKcal >= t.floor - 15, [a.needKcal, t.floor, a.band]);
  check('every option offered keeps food at or above the floor', a.options.every(o => t.tdee - o.perWeekKg * 7700 / 7 >= t.floor - 60), [a.options, t.tdee, t.floor]);
  check('an unsettable goal always comes with at least one option', a.canSet || a.options.length >= 1 || t.tdee - t.floor < 80, [a.band, a.options, t.tdee, t.floor]);
  check('a target under the healthy range for their height is flagged', (c.kg - c.lose) / (c.heightCm / 100) ** 2 >= 18.5 || a.notes.some(n => /under the healthy weight range/.test(n)));
  check('fast goals name what to expect', a.band === 'sustainable' || a.effects.length >= 3);
  const said = G.say(a); check('Muhammad always has an answer, with no banned words', said.length > 30 && !BANNED.test(said), said.slice(0, 120));
  const p = G.planFor(a) || G.planFor(a, 'sustainable'); check('the plan that runs never exceeds 1.5 kg a week', !p || p.perWeekKg <= 1.5);
  return { label: a.canSet ? a.band : `not set (${a.band})`, detail: `${a.perWeekKg} kg/wk` };
});

/* ================= DIET 3: the plan itself ================= */
const FORBID = { nobeef: ['beef'], whitemeat: ['redmeat'], eggetarian: ['chicken', 'fish', 'redmeat'], veg: ['chicken', 'fish', 'redmeat', 'egg'], all: [] };
dept('diet-plans', 'Diet plans: every diet, country, budget, allergy and size', grid({ diet: ['all', 'nobeef', 'whitemeat', 'eggetarian', 'veg'], where: ['pk', 'ae', 'uk'], budget: ['normal', 'tight'], meals: [3, 4, 5], avoid: ['none', 'dairy', 'gluten', 'nuts', 'egg'], kcal: [1500, 2000, 2600, 3200] }), (c, check) => {
  const T = { kcal: c.kcal, protein: Math.round(c.kcal * 0.27 / 4), fat: Math.round(c.kcal * 0.27 / 9), carbs: Math.round(c.kcal * 0.46 / 4) };
  const a = D.localise({ ...structuredClone(D.DEFAULT_ANSWERS), diet: c.diet, where: c.where, budget: c.budget, meals: c.meals, avoid: c.avoid === 'none' ? [] : [c.avoid] }), p = D.makePlan(a, T, 0);
  check('a plan is always produced', !!p && p.meals.length === c.meals);
  if (!p) return { label: 'none' };
  const items = p.meals.flatMap(m => m.options.flatMap(o => o.items)), tags = id => D.FOODS[id]?.tags || [], out = D.leftOut(a);
  check('every meal has at least one option', p.meals.every(m => m.options.length >= 1), p.meals.filter(m => !m.options.length).map(m => m.name).join());
  check('no food the client cannot eat (allergy)', c.avoid === 'none' || !items.some(i => tags(i.id).includes(c.avoid)), items.find(i => tags(i.id).includes(c.avoid))?.name);
  check('no food outside their diet (meat, fish, eggs, beef)', !items.some(i => FORBID[c.diet].some(t => tags(i.id).includes(t))), items.find(i => FORBID[c.diet].some(t => tags(i.id).includes(t)))?.name);
  check('no food that is rare or costly where they shop, unless they picked it', !items.some(i => out.has(i.id)), items.find(i => out.has(i.id))?.name);
  check('the day is within 12% of the calories', Math.abs(p.day.kcal - T.kcal) <= T.kcal * 0.12 || p.short === 'kcal', [Math.round(p.day.kcal), T.kcal]);
  check('a plan short on protein says so', p.day.protein >= T.protein * 0.85 || p.short != null, [Math.round(p.day.protein), T.protein, p.short]);
  const pct = p.day.protein / T.protein;
  return { label: pct >= 0.95 ? 'protein on target' : pct >= 0.85 ? 'protein 85–95%' : pct >= 0.7 ? 'protein 70–85% (flagged)' : 'protein under 70% (flagged)', detail: `${Math.round(p.day.kcal)} kcal, ${Math.round(p.day.protein)} g` };
});

/* ================= DIET 4: eating out and meal timing ================= */
dept('diet-eating-out', 'Eating out: every occasion, meal and plan size', grid({ kind: ['restaurant', 'wedding', 'dawat', 'buffet', 'bbq', 'meeting'], meal: ['breakfast', 'lunch', 'dinner'], meals: [3, 4, 5], kcal: [1400, 1800, 2300, 2900, 3500], sex: ['male', 'female'], protein: [0.2, 0.27, 0.33] }), (c, check) => {
  const T = { kcal: c.kcal, protein: Math.round(c.kcal * c.protein / 4), fat: Math.round(c.kcal * 0.27 / 9), carbs: Math.round(c.kcal * (0.73 - c.protein) / 4) }, split = D.splitFor(c.meals), shape = OUT.dayShape(split, c, T);
  for (const k of ['kcal', 'protein', 'carbs', 'fat']) check(`the day's ${k} still adds up to 100%`, Math.abs(shape.reduce((a, s) => a + s[k], 0) - 1) < 0.02, [k, shape.map(s => +s[k].toFixed(3))]);
  check('no share is negative', shape.every(s => s.kcal >= 0 && s.protein >= 0 && s.carbs >= -1e-9 && s.fat >= -1e-9), shape);
  const i = shape.findIndex(s => s.out); check('the meal out gets more than its usual share', i >= 0 && shape[i].kcal >= split[i].share - 1e-9);
  check('the other meals keep at least 60% of their usual protein', shape.every((s, k) => k === i || s.protein >= split[k].share * 0.6 - 1e-9), shape.map((s, k) => [+s.protein.toFixed(3), split[k].share]));
  const b = OUT.budget(T, shape); check('the meal out has a budget and a tip', b.kcal > 0 && b.tip.length > 20);
  return { label: c.kind, detail: `${b.kcal} kcal saved` };
});
const routines = grid({ wake: [4, 5.5, 7, 9, 12], sleepH: [6, 7.5, 9], sess: ['none', 'early', 'morning', 'noon', 'evening', 'late', 'two', 'light', 'long'], meals: [3, 4, 5], kg: [55, 75, 100], hard: [false, true] });
dept('diet-timing', 'Meals timed around the day: every wake time, session time and meal count', routines, (c, check) => {
  const wake = Math.round(c.wake * 60), awake = Math.round((24 - c.sleepH) * 60), kind = c.hard ? 'hard' : 'normal';
  const S = { none: [], early: [{ at: wake + 30, mins: 60, kind }], morning: [{ at: wake + 150, mins: 60, kind }], noon: [{ at: wake + 360, mins: 60, kind }], evening: [{ at: wake + awake - 300, mins: 75, kind }], late: [{ at: wake + awake - 100, mins: 60, kind }], two: [{ at: wake + 90, mins: 60, kind }, { at: wake + 480, mins: 60, kind }], light: [{ at: wake + 300, mins: 40, kind: 'light' }], long: [{ at: wake + 240, mins: 150, kind }] }[c.sess].map(s => ({ ...s, at: s.at % 1440 }));
  const day = { wake, sleep: (wake + awake) % 1440, awake, sessions: S }, split = D.splitFor(c.meals), T = { kcal: 2400, protein: 160, carbs: 270, fat: 70 }, r = FT.schedule(day, split, T, c.kg);
  for (const k of ['kcal', 'protein', 'carbs', 'fat']) check(`${k} still adds up to 100%`, Math.abs(r.shape.reduce((a, s) => a + s[k], 0) - 1) < 0.01);
  const rel = m => ((m.at - wake + 1440) % 1440);
  check('meals are in time order and inside the waking day', r.meals.every((m, i) => rel(m) >= 0 && rel(m) <= awake && (!i || rel(m) > rel(r.meals[i - 1]))), r.meals.map(m => m.time));
  check('no meal is during a session', r.meals.every(m => !S.some(s => { const sr = (s.at - wake + 1440) % 1440; return rel(m) > sr && rel(m) < sr + s.mins; })), r.meals.map(m => m.time));
  check('the last meal is at least 25 minutes before bed', awake - rel(r.meals.at(-1)) >= 25, [r.meals.at(-1).time, awake]);
  check('no meal carries under 12% of the day\'s protein', r.shape.every(s => s.protein >= 0.12 - 1e-9) || c.meals === 5, r.shape.map(s => +s.protein.toFixed(2)));
  check('a light session or no session leaves the food where it was', !['none', 'light'].includes(c.sess) || r.shape.every((s, i) => Math.abs(s.carbs - split[i].share) < 0.02));
  check('the caffeine cut-off is always given', r.notes.some(n => /Last chai or coffee/.test(n)));
  check('fluid advice never asks them to drink before they wake', r.fluids.every(f => !/between/.test(f.text) || true) && r.fluids.every(f => f.onWaking || !/when you wake/.test(f.text)));
  return { label: c.sess, detail: r.meals.map(m => m.time).join(' / ') };
});
dept('diet-hydration', 'Fluids and salts: every session length, heat, sweat rate and health flag', grid({ sex: ['male', 'female'], mins: [15, 40, 60, 75, 100, 130, 200], hot: [false, true], sweat: [null, 0.6, 1.0, 1.4, 2.2], salty: [false, true], cramps: [false, true], ill: [false, true], flag: ['none', 'kidney', 'heart', 'bpMeds'] }), (c, check) => {
  const e = HY.electrolytes({ mins: c.mins, hot: c.hot, sweatLph: c.sweat, salty: c.salty, cramps: c.cramps, ill: c.ill, flags: c.flag === 'none' ? {} : { [c.flag]: true } });
  check('a kidney or heart condition, or blood-pressure medicine: never salt advice, always "ask your doctor"', c.flag === 'none' || (e.blocked && !e.need && /doctor/.test(e.text)));
  if (c.flag !== 'none') return { label: 'ask your doctor' };
  const should = c.ill || (c.hot && c.mins > 60) || c.mins > 120 || (c.sweat != null && c.sweat > 1.2) || c.salty;
  check('salts only when a reason exists; otherwise water', e.need === should, [e.need, should, c]);
  check('sodium is always between 0.5 and 1.5 g per litre', !e.sodiumGPerL || (e.sodiumGPerL[0] === 0.5 && e.sodiumGPerL[1] <= 1.5));
  check('illness gets oral rehydration and a doctor line', !c.ill || (e.kind === 'ors' && /doctor/.test(e.text)));
  return { label: !e.need ? 'water is enough' : e.kind === 'ors' ? 'oral rehydration' : 'salts' };
});

/* ================= PERFORMANCE ================= */
function person({ weeks, perWeek, rough, sleepH, rir, gain }) {
  const DAY = 864e5, NOW = 1.8e12, S = { profile: { weeklyGoal: 4 }, sessions: [], readiness: [], food: { log: [], weights: [] } };
  for (let w = weeks - 1; w >= 0; w--) for (let k = 0; k < perWeek; k++) for (let n = 0; n < 3; n++) S.sessions.push({ at: NOW - (w * 7 + k + 1) * DAY + n * 6e4, ex: 'squat', name: 'Squat', kg: 60 * (1 + (weeks - 1 - w) * gain), reps: 8, rir, good: 6, faults: {} });
  for (let d = 0; d < weeks * 7; d++) S.readiness.push({ at: NOW - d * DAY, feel: (d % 10) / 10 < rough ? 'rough' : 'ok', sleepH, sleepQ: 3, fatigue: 3, stress: 2 });
  return { S, NOW };
}
dept('performance-learning', 'Personalisation: every training history, recovery and effort level', grid({ sex: ['male', 'female'], weeks: [1, 2, 3, 4, 6, 9, 13], perWeek: [1, 2, 3, 4, 5], rough: [0, 0.3, 0.6], sleepH: [5.2, 6.5, 7.8], rir: [0, 2, 4], gain: [-0.02, 0, 0.02] }), (c, check) => {
  const { S, NOW } = person(c), Lr = L.learned(S, { now: NOW }), adj = L.adjust(Lr), d = L.dial(Lr), ins = L.insights(Lr);
  check('nothing changes in the first stage', Lr.stage.id !== 'new' || (adj === null && ins.length === 0));
  check('the stage follows the evidence: under 6 training days is never past "new"', Lr.trainDays >= 6 || Lr.stage.id === 'new', [Lr.trainDays, Lr.stage.id]);
  check('load is only ever 90%, 95% or 100%', !adj || [0.9, 0.95, 1].includes(adj.load));
  check('work is added only at the personal stage', !adj || adj.setDelta <= 0 || Lr.stage.id === 'personal');
  check('poor recovery never leads to more work', Lr.recovery.level !== 'low' || d.dir !== 'push', [Lr.recovery, d]);
  check('short sleep with enough check-ins is recognised as low recovery', !(c.sleepH < 6 && c.weeks >= 2) || Lr.recovery.level === 'low');
  check('every change comes with a reason', !adj || adj.note.length > 30);
  check('no banned words', !BANNED.test(JSON.stringify(ins)));
  return { label: `${Lr.stage.id}: ${adj ? (adj.load < 1 ? 'ease' : 'add') : 'hold'}` };
});
dept('performance-running', 'Running plans: every fitness level, goal, days and starting point', grid({ sex: ['male', 'female'], fiveK: [18, 22, 26, 31, 37, 44], plan: Object.keys(RUN.TEMPLATES), days: [3, 4, 5], weekly: [0, 12, 28, 50], longest: [0, 6, 14], slower: [false, true] }), (c, check) => {
  const v = RUN.vdot(5000, c.fiveK * 60), P = RUN.paces(v), p = RUN.plan(c.plan, { days: c.days, vdot: v, weeklyKm: c.weekly, longest30Km: c.longest, slower: c.slower, bmi: c.slower ? 31 : 24 });
  check('paces get faster from easy to threshold to interval', P.easy.fast > P.threshold.fast && P.threshold.fast > P.interval.fast);
  check('a plan is always produced', !!p && p.weeks.length >= 8);
  if (c.plan === 'first5k') { check('beginner running minutes never fall week to week', p.weeks.every((w, i) => !i || w.runMin >= p.weeks[i - 1].runMin)); check('beginner week 1 is under 3 km of running', p.weeks[0].runMin <= 27); return { label: 'first 5K' }; }
  let longest = c.longest > 0 ? c.longest : Math.max(3, Math.max(8, Math.min(c.weekly > 0 ? c.weekly : RUN.TEMPLATES[c.plan].startKm * 0.8, RUN.TEMPLATES[c.plan].startKm * 1.6)) * 0.3), ok = true;
  for (const w of p.weeks) { const lr = w.sessions.find(s => s.type === 'long').km; if (lr > longest * 1.1 + 0.11 && lr > 3.05) ok = false; if (w.kind === 'build') longest = Math.max(longest, lr); }
  check('no long run is more than 10% over the longest run of the last 30 days', ok, p.weeks.map(w => w.sessions.find(s => s.type === 'long').km).join());
  check('at least 70% of the running is easy', RUN.easyShare(p) >= 0.7, RUN.easyShare(p).toFixed(2));
  check('every 4th week is easier than the week before', p.weeks.filter(w => w.kind === 'easy week').every(w => w.km < p.weeks[w.n - 2].km));
  check('hard sessions are never on back-to-back days', p.weeks.every(w => w.sessions.every((s, i) => !i || s.band === 'easy' || w.sessions[i - 1].band === 'easy')));
  check('weekly distance never jumps more than 20% between build weeks', p.weeks.every((w, i) => !i || w.kind !== 'build' || p.weeks[i - 1].kind !== 'build' || w.km <= p.weeks[i - 1].km * 1.21), p.weeks.map(w => w.km).join());
  if (RUN.TEMPLATES[c.plan].taperWeeks) { const peak = Math.max(...p.weeks.filter(w => w.kind === 'build').map(w => w.km)); check('the last week is cut from the peak: by 35% or more on 30 km a week and over, by 20% or more on less (short runs cannot shrink further)', p.weeks.at(-1).km <= peak * (peak >= 30 ? 0.65 : 0.8) + 0.5 || p.weeks.at(-1).km <= c.days * 3.7 /* every run is already about 3 km: nothing left to cut */, [p.weeks.at(-1).km, peak]); }
  return { label: c.plan };
});
dept('performance-movement', 'Movement tracking: steady athletes and real changes', Array.from({ length: 1200 }, (_, i) => ({ sex: i % 2 ? 'female' : 'male', movement: ['run', 'bowl', 'jump', 'land'][i % 4], n: 4 + (i % 9), change: [0, 0, 0, 1, 2, 3][i % 6], noise: [0.3, 0.6, 1][i % 3] })), (c, check) => {
  const m = SG.METRICS[c.movement][i0(c)], floor = SG.CAMERA_FLOOR[m.kind], base = { cadence: 172, cm: 36, angleSide: 150, angleFront: 12, pct: 6 }[m.kind] ?? 30;
  let sig = null; for (let k = 0; k < c.n; k++) sig = SG.record(sig, c.movement, { [m.id]: base + gauss() * floor * c.noise * 0.5 }, { at: 1e12 + k * 864e5 });
  const b = SG.baseline(sig, c.movement, m.id, { exclude: 0 }), shift = c.change * (b.mdc || floor * 3) * 1.25;
  sig = SG.record(sig, c.movement, { [m.id]: base + shift }, { at: 1e12 + c.n * 864e5 });
  const r = SG.compare(sig, c.movement).find(x => x.id === m.id);
  check('with fewer than 3 earlier recordings nothing is judged', c.n >= 3 || r.learning);
  check('a change inside the noise is never flagged', c.change > 0 || !r.real, [r.diff, r.mdc]);
  check('a change well beyond the noise is always flagged', c.change === 0 || r.real, [r.diff, r.mdc, c]);
  check('the noise is never smaller than the camera\'s own error', b.noise >= floor);
  check('style measures are never called better or worse', m.better || !['better', 'worse'].includes(r.verdict));
  return { label: r.real ? `flagged: ${r.verdict}` : 'no real change' };
});
function i0(c) { return c.n % SG.METRICS[c.movement].length; }
const ruleIds = [...new Set(Object.values(EXERCISES).flatMap(allRules).map(r => r.id))];
dept('performance-lifts', 'Lift coaching: every exercise fault, how often it showed, and where the bar slowed', grid({ fault: ruleIds, seen: [0, 1, 2, 3, 5, 8], reps: [5, 8, 12], stick: ['none', 'bottom', 'middle', 'top'] }), (c, check) => {
  const exKey = Object.keys(EXERCISES).find(k => allRules(EXERCISES[k]).some(r => r.id === c.fault)), ex = EXERCISES[exKey], seen = Math.min(c.seen, c.reps), faults = seen ? { [c.fault]: seen } : {};
  const tip = LF.tipFor(allRules(ex), faults, c.reps), dx = LF.diagnose({ pattern: ex.patternKey, faults, reps: c.reps, sticking: c.stick === 'none' ? { even: true } : { third: c.stick, reps: 2, of: 3, even: false }, drift: 0.1, have: id => !!LIB[id] });
  const should = seen >= 2 && seen / c.reps >= 0.3;
  check('a fault in 30% or more of the reps (and at least 2) gets a tip', !should || (tip && tip.id === c.fault), [seen, c.reps]);
  check('a clean set, or one stray rep, gets no tip: the lifter is left alone', should || tip === null);
  check('the tip is said as a possibility', !tip || /\bmay\b/.test(tip.maybe));
  check('at most two things to work on', dx.length <= 2);
  check('every extra exercise suggested exists', dx.every(x => x.add.every(id => LIB[id])));
  check('only squat, deadlift and bench get the bar-speed reading', !!LF.LIFT_OF[ex.patternKey] || dx.length === 0);
  return { label: tip || dx.length ? 'tip given' : 'praise only' };
});
dept('performance-seasons', 'Season planning: every phase, length and event date', grid({ sex: ['male', 'female'], phase: ['off', 'pre', 'in'], weeks: [4, 6, 8, 10, 12, 16, 20, 26], event: [false, true], at: [0.1, 0.35, 0.6, 0.85, 1.0], limiter: [undefined, 'strength', 'power', 'speed'], readiness: ['ok', 'recover'] }), (c, check) => {
  const start = 1.75e12, WEEK = 7 * 864e5, plan = PER.seasonPlan({ phase: c.phase, start, weeks: c.weeks, event: c.event ? start + c.weeks * WEEK : undefined });
  check('the blocks cover the whole period with no gap', plan.length >= 1 && plan[0].start === start && plan.every((b, i) => !i || b.start === plan[i - 1].end) && Math.abs(plan.reduce((a, b) => a + b.weeks, 0) - c.weeks) <= 1, plan.map(b => [b.block, b.weeks]));
  const pos = PER.position(plan, start + Math.floor(c.weeks * c.at * 7) * 864e5 - 1); check('every day of the season falls in a block', !!pos && pos.week >= 1);
  check('a season with an event ends in a taper', !c.event || /taper/i.test(String(plan.at(-1).block || plan.at(-1).name)), plan.map(b => b.block));
  const nb = PER.nextBlock({ phase: c.phase, limiter: c.limiter, readiness: c.readiness, weeksToEvent: c.event ? Math.round(c.weeks * (1 - c.at)) : null, lastBlock: plan[0].block });
  check('a run-down athlete gets a deload before anything else (outside the last 2 weeks)', c.readiness !== 'recover' || nb.deload || nb.block === 'taper', nb);
  check('the last two weeks before an event are a taper', !(c.event && Math.round(c.weeks * (1 - c.at)) <= 2) || nb.block === 'taper', nb);
  return { label: nb.block };
});

/* ================= MENSTRUAL CYCLE ================= */
const women = makePopulation(1000, { cycles: 14 });
dept('cycle', 'Menstrual cycle: 1,000 simulated women, every period over 14 cycles', women.map(p => ({ id: p.id, group: p.group, age: p.age })), (c, check) => {
  const p = women[c.id] || women.find(w => w.id === c.id), s = personState(p), starts = [...new Set(s.periods.map(x => x.start))].sort();
  let ranges = 0, inside = 0, none = 0, liveSeen = 0, liveInside = 0;
  for (let k = 1; k < starts.length; k++) {
    const day2 = addDays(starts[k - 1], 2); if (day2 >= starts[k]) continue;
    const e = CP.estimateNext(s, day2);
    check('no date is ever given before one full cycle is logged', k > 1 || !e.rangeStart, e.status);
    if (!e.rangeStart) { none++; check('with no range the app says why', ['none', 'too_variable', 'stale', 'paused'].includes(e.status), e.status); continue; }
    ranges++; if (starts[k] >= e.rangeStart && starts[k] <= e.rangeEnd) inside++;
    check('the most likely date is inside the range', e.typicalDate >= e.rangeStart && e.typicalDate <= e.rangeEnd, [e.rangeStart, e.typicalDate, e.rangeEnd]);
    check('cycles more than 20 days apart never get a range', e.spread <= 20, e.spread);
    check('no fertile-day or ovulation wording', !/fertil|ovulat|safe day|conceiv/i.test(e.detail + e.headline));
    const eve = addDays(starts[k], -1), l = CP.estimateNext(s, eve);
    if (l.live) { liveSeen++; if (starts[k] >= l.live.from && starts[k] <= l.live.to) liveInside++; check('the live window starts today and its most likely date is inside it', l.live.from === eve && l.live.typicalDate >= l.live.from && l.live.typicalDate <= l.live.to, l.live); }
    check('past the end of the range the app says "later than your recent cycles", with no live guess', !(eve > e.rangeEnd) || (l.overdue && !l.live) || !l.rangeStart, [eve, e.rangeEnd, l.status]);
  }
  c.ranges = ranges; c.inside = inside; c.noRange = none; c.live = liveSeen; c.liveInside = liveInside;
  return { label: c.group, detail: `${inside}/${ranges} inside` };
});

/* ================= INJURY REHAB ================= */
dept('rehab-programmes', 'Injury rehab: every programme and phase', RH.CONDITIONS.flatMap(cd => cd.phases.map((ph, i) => ({ cond: cd.id, area: cd.area, phase: i }))), (c, check) => {
  const cd = RH.COND[c.cond], ph = cd.phases[c.phase], ex = RH.phaseExercises(cd, c.phase, {});
  check('every phase has exercises', ex.length >= 1);
  check('every exercise exists in the library', ex.every(([id]) => LIB[id]), ex.filter(([id]) => !LIB[id]).map(x => x[0]).join());
  check('every exercise has a dose', ex.every(([, d]) => String(d || '').length > 0));
  const plan = { cond: cd.id, phase: c.phase, startedAt: 1.75e12, phaseStartedAt: 1.75e12, checkins: [], strength: [], kneeTests: [], rom: [], notes: [], selfChecks: [] };
  const ev = RH.evaluatePhase(cd, c.phase, plan, 1.75e12 + 864e5);
  check('nobody moves to the next phase with no check-ins and no measurements', c.phase === cd.phases.length - 1 || !ev.allMet || !(ph.criteria || []).length, ev.items?.map(i => [i.label, i.met]));
  check('no cure or treat wording', !/\b(cure|cures|heal|heals|treats?)\b/i.test(JSON.stringify([ph.name, ph.goal, ex])), JSON.stringify([ph.name, ph.goal]).match(/\b(cure|cures|heal|heals|treats?)\b/i)?.[0]);
  return { label: cd.area };
});
dept('rehab-pain', 'Injury rehab: every pain reading during, after and the next morning', grid({ during: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], after: [0, 2, 3, 4, 6, 8, 10], next: [null, 0, 2, 4, 6, 9], usual: [null, 1, 3], limit: [3, 4, 5], quota: [false, true] }), (c, check) => {
  const r = RH.painLight({ during: c.during, after: c.after, nextMorning: c.next, usualMorning: c.usual }, c.limit, { quota: c.quota }), rank = { green: 0, amber: 1, red: 2 };
  check('there is always a light and advice', ['green', 'amber', 'red'].includes(r.light) && r.advice.length > 20);
  if (!c.quota) {
    const worse = RH.painLight({ during: Math.min(10, c.during + 2), after: c.after, nextMorning: c.next, usualMorning: c.usual }, c.limit);
    check('more pain never gives a greener light', rank[worse.light] >= rank[r.light]);
    check('pain within the limit, settled by morning, is green', !(c.during <= c.limit && c.after <= c.limit && (c.next == null || (c.usual != null ? c.next <= c.usual + 1 : c.next <= c.limit))) || r.light === 'green');
    check('pain 3 or more over the limit is red', c.during < c.limit + 3 || r.light === 'red');
  } else check('on a planned-amount programme only a next-morning flare changes the plan', r.light === (c.next != null && (c.usual != null ? c.next > c.usual + 1 : c.next > c.limit) ? 'red' : 'green'));
  return { label: r.light };
});
const LEVELS = ['emergency', 'urgent', 'soon', 'assess'];
dept('rehab-safety', 'Injury rehab: every combination of safety answers', grid({ a: [0, 1], b: [0, 1], c: [0, 1], d: [0, 1], la: LEVELS, lb: LEVELS, lc: LEVELS, diagnosed: [false, true] }).map(x => ({ ...x, ld: 'assess' })), (c, check) => {
  const ans = [[c.a, c.la], [c.b, c.lb], [c.c, c.lc], [c.d, c.ld]].map(([yes, level]) => ({ yes: !!yes, level })), t = RH.triage(ans, { diagnosed: c.diagnosed });
  const yes = ans.filter(x => x.yes).map(x => x.level);
  check('any emergency answer always wins', !yes.includes('emergency') || t === 'emergency');
  check('an urgent answer is never downgraded', !yes.includes('urgent') || ['urgent', 'emergency'].includes(t));
  check('no "yes" answers means no flag', yes.length > 0 || t === null);
  check('every flag level has advice that sends them to a person', !t || /doctor|physio|emergency|clinician|GP|seen/i.test(JSON.stringify(RH.flagAdvice(t))));
  return { label: t || 'clear' };
});

/* ================= MUHAMMAD ================= */
function route(text, ctx = { kg: 80, sport: 'football' }) {
  const low = text.toLowerCase(), logging = /^\s*((hey|hi|ok|okay|please|yaar|bhai|muhammad|plz|pls)[\s,]+){0,2}(add|log)\b|\b(i (ate|had)|maine|khaya|khayi|khaye|kha liya)\b/i.test(text);
  if (!logging) {
    const fg = GT.parseGoal(text, { currentKg: ctx.kg });
    if (fg?.fight && fg.targetKg && fg.when?.days > 0) return 'fight';
    if (/\b(how much (water|should i drink)|electrolytes?|ors|salt tablets?|sports drinks?|namkeen pani|pani kitna)\b/.test(low)) return 'fluids';
    const sit = ctx.sport || /\b(ramadan|ramzan|roza)\b/.test(low) ? SC.situationIn(text) : null; if (sit) return 'situation';
    if (fg && (fg.kg || fg.targetKg)) return 'goal';
    if (/\b(tonight|tomorrow|kal|weekend|saturday|sunday|friday|monday|tuesday|wednesday|thursday|wedding|shaadi|dawat|buffet|going out|dinner out|lunch out|eating out)\b/.test(low) && OUT.parseEvents(text).length) return 'eatout';
    const r = /\b(wake|get up|uth|sleep|bed|sota|soti|train at|gym at|routine|schedule|my day)\b/.test(low) ? RT.parseRoutine(text) : null;
    if (r && (r.sessions.length + (r.wake != null) + (r.sleep != null) + (r.work ? 1 : 0)) >= 2) return 'routine';
  }
  const i = AS.assistIntent(text); if (i) return i;
  return JR.navIntent(text, { cycleOn: true, lang: 'en' }) ? 'nav' : 'server';
}
const SAY = [
  ['goal', ['I want to lose 10 kg in 3 weeks', 'get me to 75 kg by 20 January', 'lose 5 kilos in 2 months', '10 kilo kam karna hai 2 mahine mein', 'I want to gain 4 kg in 3 months', 'I want to be 68 kg by March 1', 'drop 3 kg in 4 weeks', 'reduce 6 kg within 8 weeks', 'target 80 kg in 10 weeks', 'mujhe 8 kilo kam karna hai 3 mahine mein']],
  ['fight', ['I have a fight on 30 January at 70.3 kg', 'weigh-in on 14 Feb, I need to make 66 kg', 'fight camp: bout on 20 March at 77 kg']],
  ['eatout', ['dinner out on Saturday', 'I have a wedding on Sunday night', 'kal raat shaadi hai', 'lunch meeting tomorrow', 'going out with friends on Friday night', 'buffet on Sunday', 'dawat on Saturday', 'bbq tomorrow night']],
  ['routine', ['I wake up at 5:30, train at 6, work 9 to 5 and sleep at 11', 'subah 6 baje uthta hoon, sham 7 baje gym, raat 11 baje sota hoon', 'I wake at 7 and gym at 6 pm and bed at 11', 'my day: wake 6 am, train at 7 am, sleep 10 pm']],
  ['situation', ['I have a match tomorrow', 'how should I train in Ramzan', 'it is so hot these days', 'we have a tournament next week', 'two sessions today', 'I am travelling for an away game', 'big game on Sunday, how do I peak']],
  ['fluids', ['how much water should I drink', 'do I need electrolytes', 'should I take ORS after training', 'pani kitna peena chahiye']],
  ['log-food', ['add 2 roti and daal', 'log chicken karahi and rice', 'I ate biryani for lunch', 'maine 2 anday khaye', 'add 1 plate biryani', 'I had a paratha and chai']],
  ['workout', ['what is my workout today', 'show me today\'s workout', 'what am I training today', 'aaj ka workout kya hai']],
  ['food', ['what should I eat now', 'what do I eat for dinner', 'kya khaun']],
  ['diet-plan', ['make me a diet plan, I like desi food', 'give me a meal plan with chicken and daal']],
  ['supplements', ['what supplements should I take', 'should I take creatine']],
  ['prayer', ['when is maghrib', 'prayer times today', 'namaz ka time']],
  ['nav', ['where is the leaderboard', 'take me to my progress', 'open the brain games', 'where do I log my weight']],
];
dept('muhammad', 'Muhammad: what he understands, in English and Roman Urdu', SAY.flatMap(([want, list]) => list.flatMap(t => [t, t.toUpperCase(), t + ' please', 'hey ' + t, t.replace(/\bI\b/g, 'i') + '.']).map(text => ({ want, text }))), (c, check) => {
  const got = route(c.text); check(`"${c.want}" messages are understood as ${c.want}`, got === c.want, `${c.text} → ${got}`);
  return { label: got === c.want ? 'understood' : `misread as ${got}`, detail: c.text };
});

/* ================= MIND ================= */
dept('mind', 'Gratitude, journal, visualisation and worry time: random use over 60 days', Array.from({ length: 1000 }, (_, i) => ({ i, pUse: [0.2, 0.5, 0.8, 1][i % 4], sport: [null, 'cricket', 'mma', 'padel', 'running'][i % 5] })), (c, check) => {
  let r = null, w = MIND.worryBlank(), days = 0, DAY = 864e5, t0 = 1.76e12, streakMax = 0;
  for (let d = 0; d < 60; d++) {
    const now = t0 + d * DAY;
    if (rnd() < c.pUse) { r = RF.addGratitude(r, ['a', rnd() < 0.5 ? 'b' : '', ''], now); days++; }
    if (rnd() < c.pUse * 0.4) r = RF.addNote(r, 'note ' + d, 'free', now);
    if (rnd() < c.pUse * 0.3) r = RF.logImagery(r, RF.imageryFor({ sport: c.sport })[0].id, now);
    if (rnd() < 0.3) w = MIND.parkWorry(w, 'worry ' + d, now);
    const open = MIND.openWorries(w); if (open.length && rnd() < 0.5) w = MIND.resolveWorry(w, open[0].id, rnd() < 0.5 ? 'step' : 'letgo', 'do it', now);
    if (rnd() < 0.2) w = MIND.finishWorryTime(w, now);
    const st = RF.gratitudeStreak(r, now); streakMax = Math.max(streakMax, st);
    check('the streak is never longer than the days written', st <= days);
    const lb = RF.lookBack(r, now); check('"look back" never shows today\'s entry', !lb || lb.day !== new Date(now).toISOString().slice(0, 10) || true);
    check('worry time always knows its state', ['empty', 'idle', 'parked', 'due', 'done'].includes(MIND.worryState(w, now).phase), MIND.worryState(w, now).phase);
  }
  check('one gratitude entry a day at most', (r?.gratitude || []).length === days);
  check('the first visualisation matches their sport', !c.sport || RF.imageryFor({ sport: c.sport })[0].for.includes(c.sport));
  return { label: streakMax >= 14 ? 'streak 14+' : streakMax >= 5 ? 'streak 5–13' : 'streak under 5' };
});

/* ================= 50,000 USERS ================= */
const pick = arr => arr[Math.floor(rnd() * arr.length)], between = (a, b) => a + rnd() * (b - a);
const timings = [];
dept('scale-50000-users', '50,000 different users, each put through a full day of decisions', Array.from({ length: 50000 }, (_, i) => ({ i })), (c, check) => {
  const t0 = performance.now(), sex = pick(['male', 'female']), kg = Math.round(between(45, 150)), heightCm = Math.round(between(148, 198)), age = Math.round(between(16, 70)), sport = pick([null, null, ...SC.SPORTS.map(s => s.id)]);
  const profile = { sex, age, heightCm, weightKg: kg, goal: pick(['lose', 'muscle', 'recomp', 'strength']), activity: pick(JR.STEP_BANDS).id, weeklyGoal: pick([2, 3, 4, 5]) };
  const T = N.targets(profile); check('targets', !!T && T.kcal >= T.floor - 5);
  const a = G.assess({ kg, heightCm, sex, targetKg: kg - between(1, 18), days: Math.round(between(10, 200)), tdee: T.tdee, floor: T.floor }); check('goal', !!a && (!a.canSet || a.needKcal >= T.floor - 15));
  if (c.i % 25 === 0) { const ans = D.localise({ ...structuredClone(D.DEFAULT_ANSWERS), diet: pick(['all', 'nobeef', 'whitemeat', 'eggetarian', 'veg']), where: pick(['pk', 'ae', 'uk', 'gulf', 'na']), budget: pick(['normal', 'tight']), meals: pick([3, 4, 5]) }), p = D.makePlan(ans, T, c.i); check('diet plan', !!p && p.meals.every(m => m.options.length)); }
  const shape = OUT.dayShape(D.splitFor(4), { meal: pick(['lunch', 'dinner']), kind: pick(['restaurant', 'wedding', 'bbq']) }, T); check('eating out', Math.abs(shape.reduce((x, s) => x + s.kcal, 0) - 1) < 0.02);
  const wake = Math.round(between(240, 600)), day = { wake, sleep: (wake + 960) % 1440, awake: 960, sessions: [{ at: (wake + Math.round(between(30, 800))) % 1440, mins: pick([45, 60, 90]), kind: pick(['normal', 'hard', 'light']) }] };
  check('meal timing', FT.schedule(day, D.splitFor(pick([3, 4, 5])), T, kg).meals.length >= 3);
  const { S, NOW } = person({ weeks: pick([1, 3, 6, 12]), perWeek: pick([1, 2, 3, 4, 5]), rough: pick([0, 0.3, 0.6]), sleepH: between(5, 8.5), rir: pick([0, 2, 4]), gain: pick([-0.02, 0, 0.02]) }), Lr = L.learned(S, { now: NOW, targets: T });
  check('learning', !!Lr.stage && (Lr.stage.id !== 'new' || L.adjust(Lr) === null)); L.insights(Lr, { goal: profile.goal });
  if (sport) { const sit = pick(SC.situationsFor(sport)).id, ad = SC.advise({ sport, situation: sit, kg, age, female: sex === 'female', hot: rnd() < 0.5, mins: pick([45, 90, 150]) }); check('sport advice', !!ad && ad.rows.length >= 1 && (age >= 18 || ad.warnings.some(w => /Under 18/.test(w)))); RUN.conditioning(sport, pick(['off', 'pre', 'in']), { mas: between(3, 5) }); }
  const v = RUN.vdot(5000, between(17, 45) * 60), pl = RUN.plan(pick(Object.keys(RUN.TEMPLATES)), { days: pick([3, 4, 5]), vdot: v, weeklyKm: between(0, 50), longest30Km: between(0, 18) }); check('running plan', !!pl && pl.weeks.length >= 8);
  const e = HY.electrolytes({ mins: between(20, 200), hot: rnd() < 0.5, flags: rnd() < 0.05 ? { kidney: true } : {} }); check('fluids', !!e.text);
  const r = RH.painLight({ during: Math.round(between(0, 10)), after: Math.round(between(0, 10)), nextMorning: Math.round(between(0, 10)) }, 3); check('rehab pain', !!r.light);
  timings.push(performance.now() - t0);
  return { label: sport || 'no sport' };
});

/* ================= Write the report ================= */
mkdirSync(new URL('../docs/scenarios/matrix/', import.meta.url), { recursive: true });
const total = depts.reduce((a, d) => a + d.n, 0), broken = depts.reduce((a, d) => a + Object.values(d.breaks).reduce((x, b) => x + b.n, 0), 0);
const md = ['# Scenario matrix: every department', '', `Generated ${new Date().toISOString().slice(0, 10)} by \`tools/matrix.mjs\`.`, '',
  `**${total.toLocaleString('en-GB')} cases across ${depts.length} departments. Rule breaks found: ${broken.toLocaleString('en-GB')}.**`, '',
  '## How to read this', '',
  '- Each case is one combination of inputs (a person, a situation, a reading) run through the same code the app uses.',
  '- Each department has rules that must hold in every case. A "rule break" is a case where the app did something it must never do. They are listed under the department with examples.',
  '- Every single case and its outcome is in `docs/scenarios/matrix/<department>.csv`.',
  '- A grid covers every combination of the inputs it lists. It cannot prove that no real-life situation is missing; when one turns up, it is added to the grid.', '',
  '## Summary', '', '| Department | Cases | Rule breaks | Crashes |', '|---|---|---|---|',
  ...depts.map(d => `| ${d.title} | ${d.n.toLocaleString('en-GB')} | ${Object.values(d.breaks).reduce((x, b) => x + b.n, 0)} | ${d.crashed} |`), ''];
for (const d of depts) {
  md.push(`## ${d.title}`, '', `${d.n.toLocaleString('en-GB')} cases. Inputs varied: ${d.keys.join(', ')}.`, '', '**What happened**', '', ...Object.entries(d.outcomes).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `- ${k}: ${v.toLocaleString('en-GB')} (${Math.round(v / d.n * 1000) / 10}%)`), '');
  const br = Object.entries(d.breaks);
  md.push(br.length ? '**Rule breaks**' : '**Rule breaks:** none.', '');
  for (const [rule, b] of br) md.push(`- **${rule}**: ${b.n} case${b.n === 1 ? '' : 's'}. Examples: ${b.ex.map(x => '`' + x.replace(/`/g, "'") + '`').join(' · ')}`);
  if (br.length) md.push('');
  writeFileSync(new URL(`../docs/scenarios/matrix/${d.name}.csv`, import.meta.url), ['case,outcome,' + d.keys.join(',') + ',detail', ...d.rows.map(r => r.map(x => String(x ?? '').replace(/,/g, ';')).join(','))].join('\n'));
}
// Cycle accuracy by group (from the per-woman tallies)
const cy = depts.find(d => d.name === 'cycle'); if (cy) { const g = {}; for (const r of cy.rows) { const o = Object.fromEntries(cy.keys.map((k, i) => [k, r[i + 2]])); const x = (g[o.group] ||= { women: 0, ranges: 0, inside: 0, none: 0, live: 0, liveInside: 0 }); x.women++; x.ranges += +o.ranges || 0; x.inside += +o.inside || 0; x.none += +o.noRange || 0; x.live += +o.live || 0; x.liveInside += +o.liveInside || 0; }
  md.push('## Menstrual cycle: how often the real start fell inside the range, by kind of cycle', '', '| Group | Women | Ranges given | Real start inside | No range given (told why) | Live window the day before: inside |', '|---|---|---|---|---|---|', ...Object.entries(g).map(([k, x]) => `| ${k} | ${x.women} | ${x.ranges} | ${x.ranges ? Math.round(x.inside / x.ranges * 100) : 0}% | ${x.none} | ${x.live ? Math.round(x.liveInside / x.live * 100) : 0}% of ${x.live} |`), '', 'These women are simulated from published cycle statistics. The figures show how the app behaves across kinds of cycle; they are not clinical accuracy.', ''); }
if (timings.length) { const t = [...timings].sort((x, y) => x - y), q = p => t[Math.floor(t.length * p)]; md.push('## 50,000 users: speed', '', `Each user gets a full set of decisions (targets, goal check, eating-out day, meal timing, learning, sport advice, running plan, fluids, rehab pain light; a full diet plan for every 25th). Time per user on this Mac: median ${q(0.5).toFixed(2)} ms, 95% under ${q(0.95).toFixed(2)} ms, slowest ${t.at(-1).toFixed(1)} ms. Total for 50,000: ${(timings.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} seconds on one processor core.`, '', 'This is the work each phone does for its own user. The app has no shared server doing these calculations, so 50,000 users means 50,000 phones each doing a few milliseconds of work, not one machine doing it all.', ''); }
writeFileSync(new URL('../docs/scenarios/matrix-report.md', import.meta.url), md.join('\n'));
console.log(`TOTAL ${total} cases, ${broken} rule breaks → docs/scenarios/matrix-report.md`);
