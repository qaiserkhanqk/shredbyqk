// The 14 condition patterns: one signature switches each one on, and nothing switches on without it (23 Dec 2026).
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/nutrition-patterns.test.mjs
//
// The reviewer here is a TEST-ONLY STUB: a function passed in place of the register's `ruleApproved`. It names no
// person, writes nothing, and never touches REVIEWED in js/nutrition-conditions.js. The test also proves the real
// register is still empty, so no pattern acts in the shipped app.
import { readFileSync } from 'node:fs';
import * as C from '../js/nutrition-conditions.js';
import * as PAT from '../js/nutrition-patterns.js';
import { targets } from '../js/nutrition.js';
import { makePlan, DEFAULT_ANSWERS, FOODS } from '../js/dietplan.js';
import { optionMicros } from '../js/plan-micros.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const stub = (...ids) => id => ids.includes(id);        // the test-only reviewer: approves the ids it is given
const ALL = id => true;
const NOW = Date.parse('2026-12-23T09:00:00+04:00');
const base = { sex: 'female', age: 30, weightKg: 65, heightCm: 165, activity: 'moderate', goal: 'maintain' };
const S = (flags = [], extra = {}) => ({ profile: { ...base, healthFlags: flags, ...extra } });
const strip = p => JSON.stringify(p, (k, v) => (k === 'at' ? 0 : v));
// Which declared detail brings each pattern into play.
const WHO = { 'diabetes.pattern': ['diabetesT2'], 'bp.pattern': ['bp'], 'cholesterol.pattern': ['cholesterol'], 'kidney.pattern': ['kidney'], 'pmos.pattern': ['pmos'], 'gout.pattern': ['gout'],
  'coeliac.pattern': ['coeliac'], 'ibs.pattern': ['ibs'], 'anaemia.pattern': ['anaemia'], 'pregnant.pattern': ['pregnant'], 'breastfeeding.pattern': ['breastfeeding'], 'warfarin.pattern': ['warfarin'],
  'levothyroxine.pattern': ['levothyroxine'], 'ramadan.diabetes': ['diabetesT2'] };

/* ---------- the register is empty, and stays empty ---------- */
check('there are 14 patterns', C.PATTERNS.length === 14);
check('the real register approves none of them', C.PATTERNS.every(p => !C.ruleApproved(p.id) && C.RULE_REVIEW[p.id].status === 'not-reviewed' && C.RULE_REVIEW[p.id].by === null && C.RULE_REVIEW[p.id].on === null));
{ const src = readFileSync(new URL('../js/nutrition-conditions.js', import.meta.url), 'utf8'), m = src.match(/const REVIEWED = Object\.freeze\(\{([\s\S]*?)\}\);/);
  check('REVIEWED in the source holds no record (only its example comment)', !!m && m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim() === '', m?.[1]); }

/* ---------- every pattern is complete ---------- */
check('every pattern declares what it changes, and every declared change has code', C.PATTERNS.every(p => (PAT.EFFECTS[p.id] || []).length >= 1) && Object.keys(PAT.EFFECTS).every(id => C.PATTERN[id])
  && Object.values(PAT.EFFECTS).flat().every(e => ['order', 'evenCarbs', 'fibreAim', 'sodiumGuide', 'satFatNote', 'extraKcal', 'mealNote'].includes(e)));
check('"order" is declared only where the pattern lists foods; "mealNote" only where a line is written', C.PATTERNS.every(p => PAT.EFFECTS[p.id].includes('order') === ((p.first || []).length + (p.later || []).length > 0)) && C.PATTERNS.every(p => !PAT.EFFECTS[p.id].includes('mealNote') || PAT.MEAL_NOTE[p.id]));
check('every food a pattern leads with or moves back is a real plan food', C.PATTERNS.every(p => [...(p.first || []), ...(p.later || [])].every(id => FOODS[id])), C.PATTERNS.flatMap(p => [...(p.first || []), ...(p.later || [])]).filter(id => !FOODS[id]));
check('every pattern has a title, the rule in words and a source', C.PATTERNS.every(p => p.title.length > 5 && p.rule.length > 40 && p.src.length > 10));
check('plan-card lines are short (20 words or fewer per sentence) and promise nothing', Object.values(PAT.MEAL_NOTE).every(t => t.split(/(?<=[.!?])\s+/).every(s => s.split(/\s+/).length <= 20) && !/\b(treat|cure|prevent|heal|reverse)\w*/i.test(t)));
check('the review sheet table has one row per pattern with its changes in words', PAT.effectsTable().length === 14 && PAT.effectsTable().every(r => r.text.length > 10 && r.src));

/* ---------- without a signature: nothing changes, for every pattern ---------- */
for (const p of C.PATTERNS) {
  const s = S(WHO[p.id], { dueDate: '2027-03-01', babyBorn: '2026-09-01' });
  const pp = PAT.patternPlan(s, {}, undefined, NOW), t = targets(s.profile);
  const plan = makePlan({ ...structuredClone(DEFAULT_ANSWERS) }, t, 2), before = strip(plan);
  const same = PAT.applyToTargets(t, s, {}, undefined, NOW) === t && PAT.applyToPlan(plan, s, {}, undefined, o => optionMicros(o).fibre) === plan && strip(plan) === before;
  check(`${p.id}: not signed → no ids, no order, no energy, no note; target and plan untouched`, pp.ids.length === 0 && !pp.first.length && !pp.later.length && !pp.evenCarbs && pp.fibrePer1000 === null && pp.sodiumMaxMg === null && pp.extraKcal === 0 && !pp.notes.length && !pp.needs.length && same, pp);
}

/* ---------- with the stub's signature: exactly that pattern switches on ---------- */
for (const p of C.PATTERNS) {
  const s = S(WHO[p.id], { dueDate: '2027-03-01', babyBorn: '2026-09-01' }), pp = PAT.patternPlan(s, {}, stub(p.id), NOW), eff = PAT.EFFECTS[p.id];
  const ok = pp.ids.join() === p.id
    && (!eff.includes('order') || pp.first.length + pp.later.length > 0)
    && (eff.includes('evenCarbs') === pp.evenCarbs)
    && (eff.includes('fibreAim') === (pp.fibrePer1000 === 14))
    && (eff.includes('sodiumGuide') === (pp.sodiumMaxMg === 2000))
    && (eff.includes('satFatNote') === (pp.satFatPct === 7))
    && (eff.includes('extraKcal') === (pp.extraKcal > 0))
    && (!eff.includes('mealNote') || pp.notes.some(x => x.id === p.id));
  check(`${p.id}: signed by the stub → its declared changes, and only its own id`, ok, pp);
}
check('a signature for one pattern does nothing for a person who has not declared that condition', PAT.patternPlan(S(['gout']), {}, stub('bp.pattern'), NOW).ids.length === 0);

/* ---------- the numbers each change carries ---------- */
{ const t = targets(base), preg = wk => S(['pregnant'], { dueDate: new Date(NOW + (40 - wk) * 7 * 864e5).toISOString().slice(0, 10) });
  const kc = s => PAT.applyToTargets(targets(s.profile), s, {}, stub('pregnant.pattern', 'breastfeeding.pattern'), NOW);
  const t1 = kc(preg(10)), t2 = kc(preg(20)), t3 = kc(preg(32)), t0 = targets(preg(20).profile);
  check('pregnancy: +0 in weeks 1–13, +340 kcal in weeks 14–27, +450 from week 28', t1.kcal === t0.kcal && t2.kcal === t0.kcal + 340 && t3.kcal === t0.kcal + 450 && t2.patternKcal === 340 && /^week (19|20) of pregnancy$/.test(t2.patternWhy), [t0.kcal, t1.kcal, t2.kcal, t3.kcal]);
  check('…added as carbohydrate and fat; protein unchanged; the no-cut hold and the floor stay', t2.protein === t0.protein && t2.carbs > t0.carbs && t2.fat > t0.fat && t2.held === t0.held && t2.floor === t0.floor && Math.abs((t2.carbs - t0.carbs) * 4 + (t2.fat - t0.fat) * 9 - 340) <= 12);
  check('…and the same figure reaches targets() itself through the stub', targets(preg(20).profile, { approved: stub('pregnant.pattern') }).kcal === t0.kcal + 340 && targets(preg(20).profile).kcal === t0.kcal);
  const noDate = PAT.patternPlan(S(['pregnant']), {}, stub('pregnant.pattern'), NOW);
  check('no due date: no energy is guessed; the app says what it needs', noDate.extraKcal === 0 && /Add your due date/.test(noDate.needs[0]));
  const bf = m => S(['breastfeeding'], { babyBorn: new Date(NOW - m * 30.44 * 864e5 - 864e5).toISOString().slice(0, 10) });
  check('breastfeeding: +330 kcal in the first six months, +400 to twelve, none after; no birth date: none, and it asks', kc(bf(2)).patternKcal === 330 && kc(bf(8)).patternKcal === 400 && kc(bf(14)).patternKcal === undefined && /baby's birth date/.test(PAT.patternPlan(S(['breastfeeding']), {}, stub('breastfeeding.pattern'), NOW).needs[0]));
  check('stageOf: a date far outside pregnancy is ignored', PAT.stageOf({ dueDate: '2029-01-01' }, NOW).trimester === null && PAT.stageOf({ dueDate: 'soon' }, NOW).week === null && PAT.stageOf({ babyBorn: '2030-01-01' }, NOW).feedMonths === null);
  check('fibre aim: 14 g per 1,000 kcal of the day', PAT.fibreAim(PAT.patternPlan(S(['diabetesT2']), {}, stub('diabetes.pattern'), NOW), 2000) === 28 && PAT.fibreAim(PAT.patternPlan(S(['diabetesT2']), {}, undefined, NOW), 2000) === null);
  void t; }

/* ---------- the plan: order changes, amounts never ---------- */
{ const s = S(['diabetesT2']), t = targets(s.profile);
  let bad = [], moved = 0, total = 0;
  for (let seed = 0; seed < 8; seed++) {
    const plan = makePlan({ ...structuredClone(DEFAULT_ANSWERS) }, t, seed), before = structuredClone(plan);
    PAT.applyToPlan(plan, s, {}, stub('diabetes.pattern'), o => optionMicros(o).fibre); total++;
    plan.meals.forEach((m, i) => {
      const b = before.meals[i];
      if (m.options.map(strip).sort().join() !== b.options.map(strip).sort().join()) bad.push(`seed ${seed} ${m.name}: an option or amount changed`);
      if (m.options[0] && strip(m.options[0]) !== strip(b.options[0])) {
        moved++;
        const fit = o => Math.abs(o.total.kcal - m.target.kcal) <= 0.1 * m.target.kcal, d = o => Math.round(Math.abs(o.total.carbs - m.target.carbs) / 10);
        if (fit(b.options[0]) && (!fit(m.options[0]) || d(m.options[0]) > d(b.options[0]))) bad.push(`seed ${seed} ${m.name}: the new lead is further from the meal's carbohydrate`);
      }
    });
  }
  check(`diabetes pattern signed: options re-ordered toward even carbohydrate and fibre, no amount changed (${total} plans, ${moved} meals re-led)`, !bad.length && moved > 0, bad.slice(0, 3)); }

/* ---------- a guard always wins ---------- */
{ const s = S(['bp', 'kidney']), tw = C.approvedTweaks(s, {}, ALL), g = C.guardsOf(s);
  check('nothing a guard moves back is ever led with, even with every pattern signed', tw.first.every(id => !g.later.includes(id)), tw.first.filter(id => g.later.includes(id)));
  const t = targets({ ...base, healthFlags: ['kidney'], goal: 'lose' }), tAll = targets({ ...base, healthFlags: ['kidney'], goal: 'lose' }, { approved: ALL });
  check('kidney: the protein cap is a live guard and no signature raises it', tAll.protein === t.protein && t.protein <= Math.round(65 * 0.8) + 1, [t.protein, tAll.protein]);
  const hypo = S(['insulin', 'diabetesT1'], { goal: 'lose' }), th = targets(hypo.profile), thAll = targets(hypo.profile, { approved: ALL });
  check('a medicine that can cause low blood sugar: the small-cut guard holds with every pattern signed', thAll.kcal === th.kcal && thAll.condHeld === th.condHeld && C.guardsOf(hypo).cutCap === C.HYPO_CUT_CAP);
  const preg = S(['pregnant', 'gout'], { goal: 'lose', dueDate: new Date(NOW + 10 * 7 * 864e5).toISOString().slice(0, 10) }), tp = targets(preg.profile, { approved: ALL });
  check('pregnancy on a "lose" goal: still no cut, liver still out, and the extra energy only adds', tp.held === 'pregnant' && tp.kcal >= tp.tdee && C.guardsOf(preg).noTags.includes('liver') && C.guardsOf(preg).noTags.includes('organ'));
  const co = S(['coeliac', 'diabetesT2']), twc = C.approvedTweaks(co, {}, ALL);
  check('coeliac: ordinary oats are never led with, whatever is signed', !twc.first.includes('oats') && C.guardsOf(co).avoid.includes('gluten')); }

console.log(fails ? `nutrition-patterns: ${fails} of ${n} FAILED` : `nutrition-patterns: all ${n} pass`);
process.exitCode = fails ? 1 : 0;
