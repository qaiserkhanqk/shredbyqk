// 14 Dec 2026 5/5 work (food): energy-balance burn estimate (js/energy.js), its use in the weekly check-in
// (js/adapt.js) with every hold kept, and plant protein for no-dairy diet plans (js/dietplan.js).
// Run: TZ=Asia/Dubai node tests/food-5of5.test.mjs
import { readFileSync } from 'node:fs';
import * as E from '../js/energy.js';
import * as A from '../js/adapt.js';
import * as N from '../js/nutrition.js';
import * as D from '../js/dietplan.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = Date.parse('2026-12-14T09:00:00');
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// A person who eats `eat` kcal a day for `nd` days (two meals logged each day) and whose weight moves as burn `tdee` says.
function person({ tdee = 2500, eat = 2000, nd = 28, every = 1, startKg = 85, wiggle = 0.1, now = NOW } = {}) {
  const log = [], weights = [];
  for (let d = nd; d >= 1; d--) { const at = now - d * DAY; log.push({ at: at + 2 * 3600e3, kcal: eat * 0.45, meal: 'Lunch' }, { at: at + 8 * 3600e3, kcal: eat * 0.55, meal: 'Dinner' }); }
  for (let d = 28, i = 0; d >= 0; d -= every, i++) weights.push({ at: now - d * DAY - 2 * 3600e3, kg: +(startKg + (eat - tdee) * (28 - d) / 7700 + (i % 2 ? wiggle : -wiggle)).toFixed(2) });
  return { log, weights };
}

// ---- 1. Quality gate: unknown stays unknown ----
{ const p = person({ nd: 9 });
  const e = E.estimateExpenditure({ ...p, formulaTdee: 2400, now: NOW });
  check('gate: 9 complete days → unknown (never a guess)', e.known === false && e.reason === 'days' && e.kcal === undefined, JSON.stringify(e)); }
{ const p = person({ nd: 11 }), inc = {}; inc[dk(NOW - 2 * DAY)] = true; inc[dk(NOW - 3 * DAY)] = true;
  const e = E.estimateExpenditure({ ...p, incomplete: inc, formulaTdee: 2400, now: NOW });
  check('gate: days marked "I didn\'t log everything" don\'t count (11 logged, 2 marked → 9 → unknown)', e.known === false && e.days === 9, JSON.stringify(e)); }
{ const p = person(); const ws = p.weights.slice(-2);
  check('gate: 2 weigh-ins → unknown', E.estimateExpenditure({ log: p.log, weights: ws, now: NOW }).reason === 'weighins'); }
{ const p = person(); const ws = p.weights.filter(w => w.at > NOW - 8 * DAY).filter((w, i) => i % 3 === 0);
  const e = E.estimateExpenditure({ log: p.log, weights: ws, now: NOW });
  check('gate: 3 weigh-ins spanning under 10 days → unknown', e.known === false && e.reason === 'span', JSON.stringify(e)); }
{ const of = eat => E.estimateExpenditure({ log: person({ eat }).log, weights: person({ eat: 2500 }).weights, now: NOW });
  check('gate: an impossible burn (a log of 600 kcal a day while weight holds) → unknown', of(600).reason === 'implausible');
  check('gate: 300 kcal a day is not a full day of food (js/fooddays.js) → unknown', of(300).known === false && of(300).reason === 'days'); }
{ const p = person(); const today = [{ at: NOW - 3600e3, kcal: 5000, meal: 'Breakfast' }];
  const a = E.estimateExpenditure({ ...p, now: NOW }), b = E.estimateExpenditure({ log: [...p.log, ...today], weights: p.weights, now: NOW });
  check('today (unfinished) is not counted', a.kcal === b.kcal && a.days === b.days); }

// ---- 2. The estimate ----
{ const p = person({ tdee: 2500, eat: 2000 });
  const raw = E.estimateExpenditure({ ...p, now: NOW });
  check('known: 28 full days and daily weigh-ins, eating 2,000 and losing as a 2,500 burn says → about 2,500', raw.known && Math.abs(raw.kcal - 2500) <= 60 && raw.weightOnLog === 1, JSON.stringify(raw));
  check('…the band contains the estimate and is a real range', raw.band[0] < raw.kcal && raw.kcal < raw.band[1] && raw.band[1] - raw.band[0] >= 100, raw.band.join('–'));
  check('…trend loss read from the weigh-ins (about −0.45 kg a week)', Math.abs(raw.perWeek + 0.45) <= 0.05, raw.perWeek);
  const blended = E.estimateExpenditure({ ...p, formulaTdee: 2200, now: NOW });
  check('shrinkage: with a formula of 2,200 the blend sits between the formula and the log figure', blended.kcal > 2200 && blended.kcal < raw.kcal && blended.weightOnLog > 0.5 && blended.weightOnLog < 1, JSON.stringify(blended));
  const thin = E.estimateExpenditure({ ...person({ tdee: 2500, eat: 2000, nd: 10, every: 5 }), formulaTdee: 2200, now: NOW });
  check('shrinkage: thin data (10 days, weekly-ish weigh-ins) leans more on the formula than 4 full weeks', thin.known && thin.weightOnLog < blended.weightOnLog && Math.abs(thin.kcal - 2200) < Math.abs(blended.kcal - 2200), `${thin.weightOnLog} vs ${blended.weightOnLog}`); }
{ const p = person({ tdee: 2300, eat: 2300, wiggle: 0.8 });
  const e = E.estimateExpenditure({ ...p, formulaTdee: 2300, now: NOW });
  check('noisy weigh-ins widen the band', e.known && (e.band[1] - e.band[0]) > (E.estimateExpenditure({ ...person({ tdee: 2300, eat: 2300 }), formulaTdee: 2300, now: NOW }).band[1] - E.estimateExpenditure({ ...person({ tdee: 2300, eat: 2300 }), formulaTdee: 2300, now: NOW }).band[0])); }
{ const p = person(); const ws = p.weights.map((w, i) => (w.at > NOW - 6 * DAY ? { ...w, kg: w.kg + 1.5, cyc: true } : w));
  const e = E.estimateExpenditure({ log: p.log, weights: ws, now: NOW }), clean = E.estimateExpenditure({ ...p, now: NOW });
  check('pre-period weigh-ins (tagged) are left out when the rest pass the gate', e.known && Math.abs(e.kcal - clean.kcal) <= 60, `${e.kcal} vs ${clean.kcal}`); }
const SRC = readFileSync(new URL('../js/energy.js', import.meta.url), 'utf8');
check('7,700 kcal per kg is documented as an approximation', /7,700 kcal per kg is an APPROXIMATION/.test(SRC) && E.KCAL_PER_KG === 7700);
check('energy line is plain words', E.energyLine({ known: true, kcal: 2450, band: [2250, 2650], days: 20, weighIns: 8 }).startsWith('Your log and weight trend suggest you burn about 2,450 kcal a day') && E.energyLine({ known: false }) === '');

// ---- 3. Weekly check-in uses it; every hold still wins ----
const P = { sex: 'male', weightKg: 85, heightCm: 178, age: 32, dietGoal: 'lose', activity: 'mid' };
const T = N.targets(P);
// Stalled cut: eats the target, weight flat. Formula burn is higher, so the log says the real burn is lower.
const stall = person({ tdee: T.kcal, eat: T.kcal, wiggle: 0.1 });
const base = { weights: stall.weights, goal: 'lose', target: T, adapt: {}, avgSteps: 6000, now: NOW, signals: { engagement: { foodDays14: 14 } } };
{ const off = A.evaluate(base), on = A.evaluate({ ...base, log: stall.log, incomplete: {} });
  check('without a log, the check-in is unchanged (no burn estimate)', !off.energy && !off.choices.some(c => c.fromEnergy) && off.kind === 'stalled', off.kind);
  const c = on.choices.find(x => x.id === 'kcal');
  const want = A.energyTarget(on.energy, T, 'lose'), expect = Math.max(-A.ENERGY_MAX_STEP, Math.round((want - T.kcal) / 10) * 10);
  check('with the log: stalled cut offers a step sized from the burn', on.kind === 'stalled' && c && c.fromEnergy && c.delta === expect && c.delta < 0, `${c?.delta} vs ${expect}`);
  check('…and never more than 300 kcal in one go', Math.abs(c.delta) <= 300);
  // 15 Dec 2026 (QK: fat loss must not barely beat a fixed plan): the burn-based step is the first choice offered.
  check('…and it is the first choice offered', on.choices[0]?.fromEnergy === true, JSON.stringify(on.choices.map(x => x.id)));
  check('…the offer says it in plain words', /Your log and weight trend suggest you burn about [\d,]+ kcal a day/.test(on.message) && /based on your burn/.test(c.label), on.message);
  check('…the person still chooses: steps and "keep" are still offered', on.choices.some(x => x.id === 'steps') && on.choices.some(x => x.id === 'keep'));
  const prof = { ...P }, ad = {}; A.applyChoice({ profile: prof, adapt: ad, decision: on, choiceId: 'keep', weight: 85, now: NOW });
  check('choosing "keep" changes nothing; the history keeps the burn estimate', !prof.kcalAdjust && ad.history[0].tdeeEst === on.energy.kcal); }
// Audit of v257 (15 Dec 2026): with every logged meal's amount unconfirmed, the burn estimate said "unsure" but the
// check-in still fell through to a fixed calorie cut. An uncertain log must never lead to a cut.
const uncertain = { ...base, log: stall.log.map(row => ({ ...row, askPortion: true })) };
check('uncertain estimate', A.energyFor(uncertain).reason === 'unsure');
check('no cut while unresolved', !A.evaluate(uncertain).choices.some(c => c.delta < 0), JSON.stringify(A.evaluate(uncertain).choices));
// …and at the edges of the 20% share of the last 14 days (UNSURE_SHARE in js/energy.js): mark meals from newest back until a share is reached.
{ const rows = stall.log.filter(r => r.at >= NOW - 14 * DAY && r.at <= NOW).sort((a, b) => b.at - a.at), tot = rows.reduce((t, r) => t + r.kcal, 0);
  const mark = share => { let acc = 0; const ids = new Set(); for (const r of rows) { if (acc / tot >= share) break; acc += r.kcal; ids.add(r); } return { ...base, log: stall.log.map(r => ids.has(r) ? { ...r, askPortion: true } : r) }; };
  check('about 10% unchecked: estimate still used', A.energyFor(mark(0.1)).reason !== 'unsure');
  check('20% or more unchecked: no cut', !A.evaluate(mark(0.21)).choices.some(c => c.delta < 0));
  check('…and "Check meal amounts" is offered', A.evaluate(mark(0.21)).choices.some(c => c.id === 'portions'));
  check('confirmed amounts lift the hold', A.energyFor({ ...base, log: stall.log.map(r => ({ ...r, portionConfirmed: true })) }).reason !== 'unsure'); }
const withLog = x => A.evaluate({ ...base, log: stall.log, incomplete: {}, ...x });
const noCut = d => !d.choices.some(c => c.delta < 0);
check('hold: Ramadan wins (no change offered)', withLog({ ramadan: true }).kind === 'ramadan' && noCut(withLog({ ramadan: true })));
check('hold: settle week wins', withLog({ adapt: { history: [{ at: NOW - 5 * DAY, delta: -150, choice: 'kcal' }] } }).kind === 'settle');
check('hold: a typo jump (>2% a week) wins', withLog({ weights: [...stall.weights.slice(0, -1), { at: NOW - 3600e3, kg: 187 }] }).kind === 'check'); // pounds typed as kg
check('hold: an unusual week wins', withLog({ note: { at: NOW - DAY, reasons: ['sick'] } }).kind === 'unusual');
check('hold: pre-period weigh-ins win', withLog({ weights: stall.weights.map(w => (w.at > NOW - 5 * DAY ? { ...w, cyc: true } : w)) }).kind === 'cycle');
check('hold: a rough week wins', withLog({ signals: { engagement: { foodDays14: 14 }, wellbeing: { poor: true, sleepH: 5 } } }).kind === 'rough-week');
check('rehab: no cut, even with a known burn', noCut(withLog({ rehab: true })));
check('under-18 / no-cut floor (floor = target): no cut', noCut(withLog({ target: { ...T, floor: T.kcal } })));
check('7-of-14 logged days rule still applies before "eat less"', noCut(withLog({ signals: { engagement: { foodDays14: 5 } } })));
{ const d = withLog({ target: { ...T, floor: T.kcal - 100 } }).choices.find(c => c.delta < 0);
  check('safety floor: the energy step stops at the floor', d && T.kcal + d.delta >= T.kcal - 100, d?.delta); }
{ const d = withLog({ target: { ...T, adjust: -560 } });
  check('±600 total cap: no step past it', !d.choices.some(c => c.delta < 0 && -560 + c.delta < -600), JSON.stringify(d.choices)); }
{ // Already 450 kcal under at earlier check-ins (and eating that): the burn asks for more than 150, only 150 is left.
  const T2 = N.targets({ ...P, kcalAdjust: -450 }), s2 = person({ tdee: T2.kcal, eat: T2.kcal });
  const dec = A.evaluate({ ...base, weights: s2.weights, target: T2, log: s2.log, incomplete: {} }), d = dec.choices.find(c => c.delta < 0);
  check('±600 total cap: the energy step is trimmed to what is left', A.energyTarget(dec.energy, T2, 'lose') - T2.kcal < -150 && d && d.delta === -150 && d.fromEnergy, d?.delta); }
{ // Gain, scale too slow, log says burn is higher than the formula: the step up is sized from the burn.
  const PG = { ...P, dietGoal: 'gain' }, TG = N.targets(PG), g = person({ tdee: TG.kcal + 300, eat: TG.kcal, wiggle: 0.05 });
  const d = A.evaluate({ weights: g.weights, goal: 'gain', target: TG, adapt: {}, avgSteps: 6000, now: NOW, log: g.log, incomplete: {} });
  const c = d.choices.find(x => x.delta > 0);
  check('gain, slow scale: the step up comes from the burn', d.kind === 'slow' && c && c.fromEnergy && c.delta > 0 && c.delta <= 300, `${d.kind} ${c?.delta}`); }
{ // Scale says up on a cut while the log is far above the target: the burn would say "eat more", which is the wrong
  // direction, so the usual small step is offered instead.
  const bigLog = person({ eat: T.kcal * 1.5 }).log, up = person({ tdee: T.kcal - 300, eat: T.kcal });
  const d = A.evaluate({ ...base, weights: up.weights, log: bigLog, incomplete: {} });
  // 15 Dec 2026 (100k study, fat loss): a log far above the target is now named ('over-target') and the target is not
  // cut again; before, the usual -150 step was offered here.
  check('log far above the target: named, no cut and no burn step', d.kind === 'over-target' && !d.choices.some(c => c.fromEnergy || c.delta < 0) && /above your target/.test(d.message), JSON.stringify([d.kind, d.choices.map(c => c.delta)])); }

// ---- 4. Plant protein for no-dairy plans; exclusions never broken ----
check('oil daal only stands in when the ghee daal is kept out', !D.allowed(D.FOODS.daalOil, { diet: 'all' }) && D.allowed(D.FOODS.daalOil, { diet: 'vegan' }) && D.allowed(D.FOODS.daalOil, { diet: 'all', avoid: ['dairy'] }));
check('new plant foods carry no dairy, egg, meat or honey tags', ['daalOil', 'besanChilla', 'roastedChana'].every(id => !D.FOODS[id].tags.some(t => ['dairy', 'egg', 'meat', 'honey', 'chicken', 'fish'].includes(t))));
const FORBID = { vegan: ['meat', 'chicken', 'fish', 'redmeat', 'shellfish', 'egg', 'dairy', 'honey'] };
const stats = {}; let broken = [];
for (const kg of [50, 70, 90]) for (const label of ['vegan', 'dairyfree']) {
  let n = 0, hit = 0;
  for (const sex of ['female', 'male']) for (const goal of ['lose', 'maintain', 'gain']) for (const where of ['pk', 'ae']) for (const meals of [3, 4, 5]) for (const seed of [0, 1]) {
    const T0 = N.targets({ sex, weightKg: kg, heightCm: sex === 'male' ? 175 : 162, age: 30, dietGoal: goal, activity: 'mid' }), TT = { ...T0, protein: Math.round(kg * 1.6) };
    const ans = D.localise({ ...D.DEFAULT_ANSWERS, ...(label === 'vegan' ? { diet: 'vegan' } : { diet: 'all', avoid: ['dairy'] }), where, budget: 'normal', meals });
    const p = D.makePlan(ans, TT, seed); n++; if (p.day.protein >= 0.9 * TT.protein) hit++;
    const bad = label === 'vegan' ? FORBID.vegan : ['dairy'];
    for (const m of p.meals) for (const o of m.options) for (const it of o.items) if (D.FOODS[it.id].tags.some(t => bad.includes(t))) broken.push(`${label}:${it.id}`);
  }
  stats[`${label} ${kg}`] = Math.round(hit / n * 100);
}
check('no plan breaks a diet or allergy (vegan, dairy-free; every option of every meal)', !broken.length, [...new Set(broken)].join());
console.log('     protein ≥90% of 1.6 g/kg:', JSON.stringify(stats));
// Before this work: vegan 70 kg 68%, 90 kg 19% (tools run, 14 Dec 2026). Floors below leave room for small solver changes.
check('vegan 70 kg plans reach protein (≥90% of target) in at least 90% of cases', stats['vegan 70'] >= 90, stats['vegan 70']);
check('vegan 90 kg plans reach protein in at least 80% of cases (was 19%)', stats['vegan 90'] >= 80, stats['vegan 90']);
check('dairy-free plans still reach protein every time', ['dairyfree 50', 'dairyfree 70', 'dairyfree 90'].every(k => stats[k] === 100));
{ // Vegan who also avoids soy and gluten: no tofu, soya, roti or bread; if protein is still short the plan says so.
  const TT = { ...N.targets({ sex: 'male', weightKg: 90, heightCm: 175, age: 30, dietGoal: 'lose', activity: 'mid' }), protein: 144 };
  const p = D.makePlan(D.localise({ ...D.DEFAULT_ANSWERS, diet: 'vegan', avoid: ['soy', 'gluten', 'nuts', 'peanut', 'sesame'], where: 'pk', budget: 'normal' }), TT, 0);
  const ids = p.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.id)));
  check('vegan + soy/gluten/nut allergies: none of those foods anywhere', !ids.some(id => D.FOODS[id].tags.some(t => ['soy', 'gluten', 'nuts', 'peanut', 'sesame', ...FORBID.vegan].includes(t))), ids.join());
  check('…and an honest protein gap when the plan can\'t reach it', p.day.protein >= 0.85 * TT.protein ? p.short !== 'protein' : p.short === 'protein', `${Math.round(p.day.protein)}/${TT.protein} short=${p.short}`); }
{ const plan = D.makePlan(D.localise({ ...D.DEFAULT_ANSWERS, diet: 'vegan', where: 'ae', budget: 'normal' }), { ...N.targets(P), protein: 136 }, 0);
  const daal = plan.meals.flatMap(m => m.options.flatMap(o => o.items)).find(i => i.id === 'daalOil');
  check('oil daal is labelled by dry weight', !daal || / g dry \(about \d+ g cooked\)/.test(daal.amountLabel), daal?.amountLabel); }

// ---- 5. One burn number on the food screen (js/food.js uses js/energy.js, 14 Dec 2026 5/5 work (food)) ----
{ const FOOD = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8');
  const evNow = FOOD.slice(FOOD.indexOf('function evaluateNow('), FOOD.indexOf('\n}\n', FOOD.indexOf('function evaluateNow(')));
  check('food.js passes the log and incomplete days into the check-in', evNow.length > 0 && /log: F\(\)\.log, incomplete: F\(\)\.incomplete \|\| \{\}/.test(evNow), evNow.slice(0, 40));
  check('food.js burn line uses estimateExpenditure, not the older 21-day average', /estimateExpenditure\(/.test(FOOD) && !/FP\.burnEstimate\(/.test(FOOD));
  const unk = E.burnText({ known: false, reason: 'days', days: 6 });
  check('unknown burn: says not enough fully logged days, shows no number', !unk.known && /Not enough fully logged days yet \(6 of the 10/.test(unk.text) && !/kcal a day/.test(unk.text), unk.text);
  check('unknown burn (weigh-ins): says what is missing', /Not enough weigh-ins yet/.test(E.burnText({ known: false, reason: 'span', days: 20 }).text) && /Not enough weigh-ins yet/.test(E.burnText(null).text));
  const e = E.estimateExpenditure({ ...person({ tdee: 2500, eat: 2000 }), formulaTdee: 2200, now: NOW }), k = E.burnText(e, 60);
  check('known burn: the same number and range as the check-in', k.known && k.head === `about ${e.kcal.toLocaleString('en')} kcal a day` && k.range === `likely between ${e.band[0].toLocaleString('en')} and ${e.band[1].toLocaleString('en')}` && k.change === ', up 60 since your last check-in', JSON.stringify(k));
  check('a change under 10 kcal isn\'t shown', E.burnText(e, 5).change === ''); }

console.log(fails ? `food-5of5: ${fails} FAILED` : 'food-5of5: all pass');
process.exit(fails ? 1 : 0);
