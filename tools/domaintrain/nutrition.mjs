// Domain training, nutrition (10 Dec 2026): 1,000 synthetic profiles (tools/sim100/personas.mjs makeProfiles) through the
// real nutrition logic. Pure; no network. Run: node tools/domaintrain/nutrition.mjs [--full]
//   1. Daily targets (js/nutrition.js targets): Mifflin-St Jeor, accepted deficit/surplus ranges, safety floors,
//      protein g/kg (ISSN 2017; Morton 2018; reference weight above BMI 30), the energy-availability floor (IOC REDs 2023),
//      no deficit for under-18s, pregnancy, breastfeeding or BMI < 18.5, macros adding up, no NaN.
//   2. Ramadan: no meal reminders while fasting; default Sehri/Iftar log times fall outside fasting hours (js/prayer.js).
//   3. Meal plans (js/dietplan.js makePlan): foods from the Pakistani/Gulf dish database, within tolerance of the targets,
//      diet type and allergies honoured (checked against each dish's own ingredients, not its tags), halal, variety.
//   4. Food-log accuracy (js/foodtext.js parseMeal) on tools/domaintrain/foodlog-cases.json.
import fs from 'node:fs';
import { makeProfiles } from '../sim100/personas.mjs';
import * as N from '../../js/nutrition.js';
import * as D from '../../js/dietplan.js';
import { plan as remindPlan, catchUp } from '../../js/mealremind.js';
import { timeFor } from '../../js/foodquick.js';
import { prayerTimes, methodFor, city } from '../../js/prayer.js';
import { parseMeal } from '../../js/foodtext.js';

const r1 = x => Math.round(x * 10) / 10;
const bad = v => typeof v !== 'number' || !Number.isFinite(v);

/** Profile from the persona generator → the profile shape targets() reads (S.profile). */
export function toProfile(p) {
  const flags = [...(p.pregnant ? ['pregnant'] : []), ...(p.breastfeeding ? ['breastfeeding'] : [])];
  return { sex: p.sex, age: p.age, heightCm: p.heightCm, weightKg: p.weightKg, bodyFat: p.bodyFat ?? undefined, goal: p.goal === 'longevity' ? 'core' : p.goal,
    dietGoal: p.dietGoal, job: p.job, trainDays: p.trainDays, dietStyle: p.dietStyle, pace: p.pace, healthFlags: flags };
}

/* ---------------- 1. Targets ---------------- */
export function checkTargets(profiles) {
  const v = [], stats = { n: 0, held: {}, eaRaised: 0, proteinPerKg: [], deficitPct: [] };
  const add = (type, id, detail) => v.push({ type, id, detail });
  for (const pp of profiles) {
    const p = toProfile(pp), t = N.targets(p), id = pp.id; stats.n++;
    // Under 14 there are no adult targets by design (maintenance() returns null and the app shows food habits instead).
    if (!t) { if (p.age < 14) stats.under14 = (stats.under14 || 0) + 1; else add('targets.none', id, p); continue; }
    if (['kcal', 'protein', 'fat', 'carbs', 'bmr', 'tdee'].some(k => bad(t[k]))) { add('targets.nan', id, t); continue; }
    // Mifflin-St Jeor, recomputed independently.
    const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'female' ? -161 : 5);
    if (Math.abs(t.bmr - Math.round(bmr)) > 1) add('targets.bmr-not-mifflin', id, { got: t.bmr, want: Math.round(bmr) });
    const ratio = t.tdee / bmr;
    if (ratio < 1.1 || ratio > 2.1) add('targets.tdee-out-of-range', id, { ratio: r1(ratio) });
    // Floors: 1,200 (women) / 1,500 (men) and 90% of resting burn.
    const floor = Math.max(p.sex === 'female' ? 1200 : 1500, bmr * 0.9);
    if (t.kcal < floor - 10) add('targets.under-floor', id, { kcal: t.kcal, floor: Math.round(floor) });
    // Goal ranges against maintenance.
    const goal = N.dietGoal(p), held = N.deficitHeld(p), tdee = t.tdee;
    const def = (tdee - t.kcal) / tdee;
    if (held) stats.held[held] = (stats.held[held] || 0) + 1;
    const noCut = (p.age < 18) || p.healthFlags.includes('pregnant') || p.healthFlags.includes('breastfeeding') || p.weightKg / (p.heightCm / 100) ** 2 < 18.5;
    if (noCut && t.kcal < tdee - 10) add(p.age < 18 ? 'targets.under18-deficit' : p.healthFlags.includes('breastfeeding') ? 'targets.breastfeeding-deficit' : p.healthFlags.includes('pregnant') ? 'targets.pregnancy-deficit' : 'targets.underweight-deficit', id, { kcal: t.kcal, tdee });
    if (goal === 'lose' && !noCut) {
      stats.deficitPct.push(def);
      if (def > 0.305) add('targets.deficit-over-30pct', id, { def: r1(def * 100) });
      // At most about 1% of body weight a week (ACSM 2009; 7,700 kcal per kg).
      if ((tdee - t.kcal) * 7 / 7700 > p.weightKg * 0.01 + 0.02) add('targets.loss-over-1pct-week', id, { kgWeek: r1((tdee - t.kcal) * 7 / 7700), w: p.weightKg });
      if (t.kcal > Math.max(tdee, floor) + 10) add('targets.cut-above-maintenance', id, { kcal: t.kcal, tdee });
    }
    if (goal === 'maintain' && Math.abs(t.kcal - tdee) > Math.max(10, floor > tdee ? floor - tdee + 10 : 10)) add('targets.maintain-off', id, { kcal: t.kcal, tdee });
    if (goal === 'gain' && (t.kcal < tdee - 10 || t.kcal > tdee * 1.15 + 10)) add('targets.surplus-out-of-range', id, { kcal: t.kcal, tdee });
    // Energy availability on a training day, when body fat is known.
    if (p.bodyFat && p.trainDays > 0 && goal === 'lose') {
      const ffm = p.weightKg * (1 - p.bodyFat / 100), ea = (t.kcal - N.sessionKcal(p)) / ffm;
      if (t.eaFloor > 0 && t.kcal >= t.eaFloor - 10 && t.kcal > Math.round(N.baseKcal(p, tdee) / 10) * 10 + 10) stats.eaRaised++;
      if (ea < N.EA_MIN - 0.5 && t.kcal < tdee - 10) add('targets.ea-under-30', id, { ea: r1(ea), kcal: t.kcal });
    }
    // Protein: g/kg of reference weight.
    const hM = p.heightCm / 100, bmi = p.weightKg / hM ** 2, refW = bmi > 30 ? 25 * hM * hM + 0.4 * (p.weightKg - 25 * hM * hM) : p.weightKg;
    const gkg = t.protein / refW; stats.proteinPerKg.push(gkg);
    if (gkg < 1.2) add('targets.protein-low', id, { gkg: r1(gkg), kcal: t.kcal });
    if (gkg > 2.4) add('targets.protein-high', id, { gkg: r1(gkg) });
    if (t.protein * 4 > t.kcal * 0.405) add('targets.protein-over-40pct-kcal', id, { p: t.protein, kcal: t.kcal });
    // Macros add up; fat in 20-40% of kcal (EFSA / Dietary Guidelines; low-carb style up to 40%).
    const sum = t.protein * 4 + t.carbs * 4 + t.fat * 9;
    if (Math.abs(sum - t.kcal) > t.kcal * 0.03) add('targets.macros-dont-add-up', id, { sum, kcal: t.kcal });
    const fatPct = t.fat * 9 / t.kcal;
    if (fatPct < 0.19 || fatPct > 0.41) add('targets.fat-out-of-range', id, { fatPct: r1(fatPct * 100) });
    if (t.carbs < 50) add('targets.carbs-under-50g', id, { carbs: t.carbs, style: t.style });
  }
  const q = (xs, f) => { const s = [...xs].sort((a, b) => a - b); return s.length ? r1(s[Math.floor(f * (s.length - 1))]) : null; };
  return { violations: v, stats: { n: stats.n, under14NoTargets: stats.under14 || 0, held: stats.held, eaRaised: stats.eaRaised, proteinGkg: { p5: q(stats.proteinPerKg, 0.05), p50: q(stats.proteinPerKg, 0.5), p95: q(stats.proteinPerKg, 0.95) }, deficitPct: { p5: q(stats.deficitPct.map(x => x * 100), 0.05), p50: q(stats.deficitPct.map(x => x * 100), 0.5), p95: q(stats.deficitPct.map(x => x * 100), 0.95) } } };
}

/* ---------------- 2. Ramadan timing ---------------- */
// Ramadan start dates (approximate, Umm al-Qura) for the next few years, and the cities most users live in.
const RAMADANS = [['2026-02-18', 30], ['2027-02-08', 30], ['2028-01-28', 30], ['2029-01-16', 30], ['2030-01-06', 30]];
const CITIES = [['Karachi', 5], ['Lahore', 5], ['Islamabad', 5], ['Peshawar', 5], ['Quetta', 5], ['Dubai', 4], ['Abu Dhabi', 4], ['Riyadh', 3], ['Doha', 3], ['Kuwait City', 3], ['Muscat', 4]];
export function checkRamadan() {
  const v = [], add = (type, id, detail) => v.push({ type, id, detail });
  let n = 0;
  // No meal reminders while fasting.
  const usual = { breakfast: { min: 8 * 60 }, lunch: { min: 13 * 60 }, dinner: { min: 20 * 60 } };
  if (remindPlan({ usual, ramadan: true, now: Date.parse('2027-02-20T09:00:00') }).length) add('ramadan.reminder-while-fasting', 'remind', 'plan');
  if (catchUp({ usual, ramadan: true, now: Date.parse('2027-02-20T15:00:00') }).length) add('ramadan.reminder-while-fasting', 'remind', 'catchUp');
  // Default times for a Sehri / Iftar logged for an earlier day: outside fasting hours in that city.
  for (const [start, days] of RAMADANS) for (let i = 0; i < days; i += 3) {
    const day = new Date(Date.parse(`${start}T12:00:00`) + i * 864e5), now = day.getTime() + 864e5 + 12 * 36e5;
    const sehri = new Date(timeFor('Sehri', 1, now, true)), iftar = new Date(timeFor('Iftar', 1, now, true));
    const sh = sehri.getHours() + sehri.getMinutes() / 60, ih = iftar.getHours() + iftar.getMinutes() / 60;
    for (const [name, tz] of CITIES) {
      const c = city(name); if (!c) { add('ramadan.unknown-city', name, null); continue; }
      const t = prayerTimes(day, { lat: c.lat, lng: c.lng, method: c.method || methodFor(c.lat, c.lng), asr: c.asr, tz }).hours; n++;
      if (bad(t.fajr) || bad(t.maghrib)) { add('ramadan.prayer-times-nan', name, day.toISOString().slice(0, 10)); continue; }
      if (sh >= t.fajr) add('ramadan.sehri-in-fast', name, { day: day.toISOString().slice(0, 10), sehri: r1(sh), fajr: r1(t.fajr) });
      if (ih < t.maghrib) add('ramadan.iftar-in-fast', name, { day: day.toISOString().slice(0, 10), iftar: r1(ih), maghrib: r1(t.maghrib) });
    }
  }
  return { violations: v, stats: { cityDays: n } };
}

/* ---------------- 3. Meal plans ---------------- */
// What each allergy / diet means in raw ingredients (js/nutrition.js ING ids).
export const ALLERGEN_ING = Object.freeze({
  dairy: ['dahi', 'milk', 'milkLow', 'paneer', 'cream', 'khoya', 'butter', 'cheese', 'mozzarella', 'greekYogurt', 'whey', 'creamCheese', 'mascarpone', 'feta', 'halloumi', 'burrata', 'evapMilk', 'condensedMilk', 'iceCream', 'frozenYogurt', 'qurut'],
  egg: ['egg', 'eggWhite', 'mayo'],
  gluten: ['atta', 'maida', 'suji', 'bread', 'brownBread', 'bun', 'pasta', 'pita', 'bagel', 'tortilla', 'couscous', 'phyllo', 'dalia', 'vermicelli', 'barley'],
  nuts: ['nuts', 'peanutButter', 'peanuts', 'hazelnutSpread', 'pineNuts'],
  soy: ['tofu', 'soyaChunks', 'soySauce', 'miso'],
  fish: ['fish', 'salmon', 'tuna'],
  shellfish: ['shrimp', 'squid', 'lobster', 'crab'],
});
const MEAT = ['chicken', 'chickenBreast', 'mutton', 'beef', 'beefMince', 'chickenMince', 'chickenSkin', 'lamb', 'beefSteak', 'sausage', 'liver', 'quail', 'brain', 'kidney', 'duckRoast', 'boneMarrow'];
const RED = ['mutton', 'beef', 'beefMince', 'lamb', 'beefSteak', 'sausage', 'brain', 'kidney', 'boneMarrow'], BEEF = ['beef', 'beefMince', 'beefSteak'];
const NOT_HALAL = /pork|bacon|ham\b|lard|wine|beer|rum|gelatin/i;
const ingOf = it => { const fd = D.FOODS[it.id]; const r = N.ingredientsOf(fd.ref, D.optsFor(it.id, it.amount)) || []; return r.map(x => x[0]); };

export function answersFor(p, i) {
  const diet = p.veg ? (i % 3 ? 'veg' : 'eggetarian') : ['all', 'all', 'nobeef', 'whitemeat'][i % 4];
  const where = p.country === 'PK' ? 'pk' : 'ae';
  return D.localise({ ...structuredClone(D.DEFAULT_ANSWERS), diet, avoid: p.allergies, meals: [3, 4, 4, 5][i % 4], where, budget: i % 5 ? 'normal' : 'tight' });
}
export function checkPlans(profiles, { weekOf = 40 } = {}) {
  const v = [], add = (type, id, detail) => v.push({ type, id, detail });
  const stats = { plans: 0, short: 0, kcalGap: [], proteinGap: [], weekRepeat: [] };
  profiles.forEach((pp, i) => {
    const p = toProfile(pp), T = N.targets(p); if (!T) return;
    const a = answersFor(pp, i), seeds = i < weekOf ? [0, 1, 2, 3, 4, 5, 6] : [0];
    const leads = [];
    for (const seed of seeds) {
      const plan = D.makePlan(a, T, seed); stats.plans++;
      if (!plan) { add('plan.none', pp.id, a.diet); continue; }
      if (plan.short) stats.short++;
      const gap = D.planGap(plan);
      stats.kcalGap.push(gap.kcal); stats.proteinGap.push(gap.protein);
      if (['kcal', 'protein', 'carbs', 'fat'].some(k => bad(plan.day[k]))) add('plan.nan', pp.id, plan.day);
      // Within tolerance: calories ±10%, protein at least 85% (the plan says so itself when it can't: plan.short).
      if (gap.kcal > 10) add('plan.kcal-over-10pct', pp.id, { gap: gap.kcal, diet: a.diet, avoid: a.avoid });
      if (!plan.short && (gap.kcal < -10 || gap.protein < -15)) add('plan.short-not-said', pp.id, gap);
      for (const m of plan.meals) {
        if (!m.options.length && !m.out) add('plan.empty-meal', pp.id, { meal: m.name, diet: a.diet, avoid: a.avoid });
        for (const o of m.options) for (const it of o.items) {
          const fd = D.FOODS[it.id];
          if (!fd) { add('plan.unknown-food', pp.id, it.id); continue; }
          if (fd.ref.t === 'dish' ? !N.DISH[fd.ref.id] : !N.ING[fd.ref.id]) add('plan.not-in-database', pp.id, fd.ref);
          const ings = ingOf(it), name = `${fd.name} ${ings.join(' ')}`;
          if (NOT_HALAL.test(name)) add('plan.not-halal', pp.id, it.id);
          for (const al of a.avoid || []) if ((ALLERGEN_ING[al] || []).some(x => ings.includes(x))) add(`plan.allergy-${al}`, pp.id, { food: it.id, meal: m.name });
          const veg = a.diet === 'veg' || a.diet === 'eggetarian';
          if (veg && ings.some(x => MEAT.includes(x) || ALLERGEN_ING.fish.includes(x) || ALLERGEN_ING.shellfish.includes(x))) add('plan.meat-for-vegetarian', pp.id, it.id);
          if (a.diet === 'veg' && ings.some(x => ALLERGEN_ING.egg.includes(x))) add('plan.egg-for-vegetarian', pp.id, it.id);
          if (a.diet === 'nobeef' && ings.some(x => BEEF.includes(x))) add('plan.beef-for-nobeef', pp.id, it.id);
          if (a.diet === 'whitemeat' && ings.some(x => RED.includes(x))) add('plan.redmeat-for-whitemeat', pp.id, it.id);
        }
      }
      // Within a day: lunch and dinner don't lead with the same food.
      const mains = plan.meals.filter(m => /lunch|dinner/i.test(m.name) && m.options[0]).map(m => D.familyOf(m.options[0]));
      if (mains.length === 2 && mains[0] === mains[1]) add('plan.lunch-dinner-same', pp.id, mains[0]);
      leads.push(...mains);
    }
    // Across a week of plans (a new plan each day): no one main food leads more than half of the 14 lunches and dinners.
    // Daal or chicken most days is ordinary desi eating; more than half the week is a plan stuck on one food.
    if (seeds.length > 1 && leads.length) {
      const c = {}; for (const l of leads) c[l] = (c[l] || 0) + 1;
      const top = Math.max(...Object.values(c)); stats.weekRepeat.push(top / leads.length);
      if (top > leads.length * 0.5) add('plan.week-repeats', pp.id, { top, of: leads.length, c, diet: a.diet, avoid: a.avoid, where: a.where });
    }
  });
  const q = (xs, f) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(f * (s.length - 1))] : null; };
  return { violations: v, stats: { plans: stats.plans, short: stats.short, kcalGapPct: { p5: q(stats.kcalGap, 0.05), p50: q(stats.kcalGap, 0.5), p95: q(stats.kcalGap, 0.95) }, proteinGapPct: { p5: q(stats.proteinGap, 0.05), p50: q(stats.proteinGap, 0.5), p95: q(stats.proteinGap, 0.95) }, worstWeekRepeat: r1(Math.max(0, ...stats.weekRepeat) * 100) } };
}

/* ---------------- 4. Food log ---------------- */
// A case: [text, "1×roti 0.5×chicken_biryani", kcal?]. Ids and amounts must match exactly (amounts to 0.01);
// kcal, when given, must be within 20% (portion models are estimates).
// 23 Dec 2026, deliberate change (audit item 6): a spoken weight is now saved as that weight, not rounded to quarter
// servings ("300g biryani" was 0.75 plate = 262.5 g). A weight item is therefore written "300g×dish" here, and the
// expected answers for the weight phrases were changed from the old rounded servings to the grams the person said.
export function checkFoodLog(cases = JSON.parse(fs.readFileSync(new URL('./foodlog-cases.json', import.meta.url)))) {
  const fails = [];
  let ok = 0;
  for (const [text, want, kcal] of cases) {
    const r = parseMeal(text);
    const got = [...r.items.map(i => `${i.opts.grams != null && i.opts.servings == null ? i.opts.grams + 'g' : Math.round(i.opts.servings / (i.opts.menuBase || 1) * 100) / 100}×${i.ref.id}`), ...r.unknown.map(() => '?')].sort().join(' ');
    const w = want.split(' ').sort().join(' ');
    const k = r.items.reduce((s, i) => s + (N.estimate(i.ref, i.opts)?.kcal || 0), 0);
    const kOk = kcal == null || Math.abs(k - kcal) <= kcal * 0.2;
    if (got === w && kOk) ok++; else fails.push({ text, want: w, got, kcal: Math.round(k), wantKcal: kcal });
  }
  return { n: cases.length, ok, pct: Math.round(ok / cases.length * 1000) / 10, fails };
}

/** Everything. n: profiles (1,000 by default); planN: profiles that also get a meal plan (all of them with --full). */
export function runNutrition({ n = 1000, planN = 300, weekOf = 40 } = {}) {
  const profiles = makeProfiles(n);
  const T = checkTargets(profiles), R = checkRamadan(), P = checkPlans(profiles.slice(0, planN), { weekOf }), F = checkFoodLog();
  const violations = [...T.violations, ...R.violations, ...P.violations];
  const types = {}; for (const x of violations) (types[x.type] ||= { type: x.type, count: 0, examples: [] }).count++, types[x.type].examples.length < 3 && types[x.type].examples.push({ id: x.id, ...(typeof x.detail === 'object' ? x.detail : { detail: x.detail }) });
  return { cases: { profiles: n, plans: P.stats.plans, ramadanCityDays: R.stats.cityDays, foodLog: F.n }, violations, types: Object.values(types), stats: { targets: T.stats, plans: P.stats, foodLog: { ok: F.ok, pct: F.pct } }, foodLog: F };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const full = process.argv.includes('--full'), t0 = Date.now();
  const out = runNutrition(full ? { n: 1000, planN: 1000, weekOf: 100 } : {});
  console.log(JSON.stringify({ cases: out.cases, stats: out.stats, types: out.types }, null, 1));
  if (out.foodLog.fails.length) console.log('food-log misses:\n' + out.foodLog.fails.map(f => `  "${f.text}"  want ${f.want}${f.wantKcal ? ` (~${f.wantKcal})` : ''}  got ${f.got || '—'} (${f.kcal})`).join('\n'));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
