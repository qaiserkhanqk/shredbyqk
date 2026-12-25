// "Check what I take" (QK, 14 Dec 2026): every verdict path of js/suppcheck.js, the stacked-dose and unknown-ingredient
// cases, the safety rules (iron, under 18, pregnancy, declared conditions and medicines), and privacy.
// Run: node tests/suppcheck.test.mjs
import * as SC from '../js/suppcheck.js';
import { context } from '../js/suppcheck-ui.js';
import { forSync as brainSync } from '../js/brain-today.js';
import { forSync as bloodSync } from '../js/bloodsplan.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ADULT = { age: 30, sex: 'male', flags: [], confirmedNone: true, trains: true };
const P = (product, ingredients, o = {}) => ({ id: product, product, reason: 'general', perDay: 1, confirmed: true, ingredients, ...o });
const one = (name, amount, unit, o = {}, c = ADULT) => SC.assess([P(name, [{ name, amount, unit }], o)], c).products[0].rows[0];

// ---- the table itself ----
for (const k of SC.TABLE) {
  const parts = [...Object.values(k.fits || {}), ...Object.values(k.little || {}), ...(k.cautions || []), ...(k.notes || []), ...(k.food ? [k.food] : []), ...(k.ul ? [k.ul] : [])];
  for (const part of parts) for (const s of part.src || []) ok(SC.SRC[s], `${k.id}: source "${s}" is in SRC`);
  for (const part of [...Object.values(k.fits || {}), ...Object.values(k.little || {}), ...(k.cautions || [])]) { ok(part.src?.length, `${k.id}: every claim has a source`); ok(['R', 'C', 'J'].includes(part.mark), `${k.id}: every claim is marked R, C or J`); }
  eq(SC.match(k.name)?.id, k.id, `${k.name} matches its own row`);
  if (k.ul) ok(k.unit && k.ul.max > 0 && k.ul.who && k.ul.src.length, `${k.id}: upper level has a unit, a body and a source`);
}
for (const [id, label] of Object.entries(SC.SRC)) ok(/PMID \d{7,8}/.test(label) || ['convention', 'judgement'].includes(id), `SRC.${id} carries a PMID or is plainly convention/judgement`);
const evidence = readFileSync(new URL('../docs/research/supplement-check-evidence-2026-12-14.md', import.meta.url), 'utf8');
for (const [id, label] of Object.entries(SC.SRC)) { const pm = label.match(/PMID (\d+)/)?.[1]; if (pm) ok(evidence.includes(`PMID ${pm}`), `evidence file lists PMID ${pm} (${id})`); }

// ---- matching ----
for (const [name, id] of [['Vitamin B12 (methylcobalamin)', 'b12'], ['Vitamin B6', 'b6'], ['Vitamin K2 MK-7', 'vitk'], ['Beta-carotene', 'betacarotene'], ['Vitamin D3', 'vitd'], ['Whey protein isolate', 'protein'],
  ['Collagen peptides', 'collagen'], ['Pre-workout', 'caffeine'], ['Zinc picolinate', 'zinc'], ['Ferrous fumarate', 'iron'], ['Fish oil', 'omega3'], ["St. John's Wort", 'sjw'], ['KSM-66', 'ashwagandha'], ['Folic acid', 'folate'], ['Vitamin E', 'vite'], ['Vitamin A (retinyl palmitate)', 'vita'], ['Vitamin C', 'vitc']])
  eq(SC.match(name)?.id, id, `match "${name}"`);
for (const name of ['Shilajit', 'Turmeric', 'Berberine', 'NMN', 'Lion\'s mane']) eq(SC.match(name), null, `"${name}" is not in the table`);

// ---- unknown: never a guess ----
{ const r = one('Shilajit', 500, 'mg'); eq(r.verdict, 'unknown', 'unknown ingredient'); ok(/won't guess/.test(r.text), 'unknown says the app will not guess'); eq(r.sources.length, 0, 'unknown cites nothing'); }
{ const r = one('Calcium', 500, 'mg', { reason: 'bones' }); eq(r.verdict, 'unknown', 'known ingredient, reason with no checked study'); ok(/no checked study/.test(r.text), 'says there is no checked study for that reason'); }
{ const r = one('Creatine', 5, 'g', { reason: 'sleep' }); eq(r.verdict, 'unknown', 'creatine for sleep: no checked study'); }

// ---- fits ----
eq(one('Creatine', 5, 'g', { reason: 'muscle' }).verdict, 'fits', 'creatine + muscle + trains');
{ const r = one('Creatine', 5, 'g', { reason: 'muscle' }, { ...ADULT, trains: false }); eq(r.verdict, 'little', 'creatine without logged training does not fit'); eq(r.mark, 'J', 'and that is marked as our judgement'); }
eq(one('Caffeine', 200, 'mg', { reason: 'performance' }).verdict, 'fits', 'caffeine + performance');
eq(one('Ashwagandha', 300, 'mg', { reason: 'sleep' }).verdict, 'fits', 'ashwagandha + sleep');
eq(one('Melatonin', 1, 'mg', { reason: 'sleep' }).verdict, 'fits', 'melatonin + sleep');
ok(/7 minutes/.test(one('Melatonin', 1, 'mg', { reason: 'sleep' }).text), 'melatonin says how small the effect is');
eq(one('Probiotic', null, '', { reason: 'gut' }).verdict, 'fits', 'probiotic + digestion');
eq(one('Vitamin B12', 10, 'µg', {}, { ...ADULT, flags: ['veg'] }).verdict, 'fits', 'B12 for a vegetarian, whatever the reason');
eq(one('Vitamin D3', 1000, 'IU', {}, { ...ADULT, flags: ['lowSun'] }).verdict, 'fits', 'vitamin D when mostly indoors');
eq(one('Vitamin D3', 1000, 'IU', {}, { ...ADULT, vitDLow: true }).verdict, 'fits', 'vitamin D after a low blood result');
eq(one('Whey protein', 25, 'g', { reason: 'muscle' }).verdict, 'fits', 'protein + muscle + trains, no food log');

// ---- little ----
for (const [name, reason] of [['Zinc', 'immunity'], ['Biotin', 'hair'], ['Collagen', 'hair'], ['Vitamin D3', 'general'], ['Vitamin D3', 'bones'], ['Magnesium', 'sleep'], ['Omega-3', 'heart'], ['Vitamin C', 'immunity'], ['Multivitamin', 'general'], ['Vitamin E', 'heart'], ['Beta-carotene', 'general'], ['Probiotic', 'general']]) {
  const r = one(name, 1, SC.match(name).unit || 'mg', { reason }); eq(r.verdict, 'little', `${name} for ${reason}`); ok(r.sources.some(s => /PMID/.test(s)), `${name} for ${reason} cites a paper`);
}

// ---- food ----
const fed = { days: 9, micro: { b12: 5.2, mg: 360, zn: 17 }, proteinPerKg: 1.7, fishDays: 5 };
eq(one('Vitamin B12', 10, 'µg', {}, { ...ADULT, food: fed }).verdict, 'food', 'B12: food log at or above the reference');
ok(/9 logged days/.test(one('Vitamin B12', 10, 'µg', {}, { ...ADULT, food: fed }).text), 'food verdict says how many days it used');
eq(one('Vitamin B12', 10, 'µg', {}, { ...ADULT, food: { ...fed, micro: { b12: 3.9 } } }).verdict, 'little', 'B12: just under the reference is not "enough from food"');
eq(one('Vitamin B12', 10, 'µg', {}, { ...ADULT, flags: ['veg'], food: fed }).verdict, 'fits', 'B12: a vegetarian is never told food covers it');
eq(one('Magnesium', 100, 'mg', {}, { ...ADULT, food: fed }).verdict, 'food', 'magnesium: man at 360 mg');
eq(one('Magnesium', 100, 'mg', {}, { ...ADULT, sex: null, food: { ...fed, micro: { mg: 320 } } }).verdict, 'little', 'magnesium: sex unknown uses the higher reference');
eq(one('Whey protein', 25, 'g', { reason: 'muscle' }, { ...ADULT, food: fed }).verdict, 'food', 'protein: already 1.6 g per kg from food');
eq(one('Whey protein', 25, 'g', { reason: 'muscle' }, { ...ADULT, food: { ...fed, proteinPerKg: 1.2 } }).verdict, 'fits', 'protein: food short');
eq(one('Fish oil', 500, 'mg', {}, { ...ADULT, food: fed }).verdict, 'food', 'omega-3: fish on 5 days');
eq(one('Fish oil', 500, 'mg', {}, { ...ADULT, food: { ...fed, fishDays: 1 } }).verdict, 'little', 'omega-3: little fish');
eq(one('Vitamin B12', 10, 'µg', {}, { ...ADULT, food: { days: 2, micro: {}, proteinPerKg: null, fishDays: null } }).verdict, 'little', 'too few logged days: no food verdict');

// ---- foodIntake ----
{
  const now = Date.parse('2026-12-14T12:00:00+04:00'), MICRO = { 'ing:egg': { b12: 1.1, mg: 12 }, 'ing:salmon': { b12: 3.2 } }, log = [];
  for (let d = 0; d < 6; d++) { const at = now - d * 864e5; log.push({ at, ref: { t: 'ing', id: 'egg' }, opts: { grams: 200 }, protein: 26 }, { at, ref: { t: 'ing', id: 'salmon' }, opts: { grams: 100 }, protein: 22 }, { at, ref: { t: 'dish', id: 'biryani' }, opts: { servings: 1 }, protein: 72 }); }
  const f = SC.foodIntake(log, { now, MICRO, weightKg: 75, fishDays: 6 });
  eq(f.days, 6, 'six logged days'); ok(Math.abs(f.micro.b12 - 5.4) < 1e-9, 'B12 a day = 2.2 + 3.2 (the dish adds nothing, it is not zero-filled into another key)');
  ok(Math.abs(f.proteinPerKg - 1.6) < 1e-9, 'protein per kg from all entries'); eq(f.fishDays, 6, 'fish days passed through');
  const few = SC.foodIntake(log.slice(0, 9), { now, MICRO, weightKg: 75, fishDays: 6 });
  eq(few.proteinPerKg, null, 'under 5 logged days: protein unknown'); eq(few.fishDays, null, 'under 5 logged days: fish unknown'); eq(Object.keys(few.micro).length, 0, 'under 5 logged days: no vitamins or minerals');
  eq(SC.foodIntake(log.map(e => ({ ...e, at: now - 30 * 864e5 })), { now, MICRO }).days, 0, 'entries older than 14 days are ignored');
  eq(SC.foodIntake(log.filter((e, i) => i % 3 === 0), { now, MICRO }).days, 0, 'a day with one entry does not count as logged');
  // 25 Dec 2026 (micronutrients, second round): the full recipe figures, behind switch suppCheckFullFood (off, waits for a clinician).
  const hook = e => (e.ref.t === 'dish' ? { b12: 1, zn: 2, mg: null, fe: NaN } : e.ref.id === 'egg' ? { b12: 2.2 } : { b12: 3.2 });
  const full = SC.foodIntake(log, { now, MICRO, weightKg: 75, fishDays: 6, entryMicro: hook });
  ok(Math.abs(full.micro.b12 - 6.4) < 1e-9 && full.micro.zn === 2, 'with the hook, a dish adds its own figures (2.2 + 3.2 + 1)');
  ok(!('mg' in full.micro) && !('fe' in full.micro), 'with the hook, an unknown figure adds nothing and is not zero-filled');
  eq(JSON.stringify(SC.foodIntake(log, { now, MICRO, weightKg: 75, fishDays: 6, entryMicro: null })), JSON.stringify(f), 'without the hook the result is exactly as before');
  ok(Math.abs(SC.foodIntake(log, { now, MICRO, entryMicro: () => { throw new Error('x'); } }).days - 6) < 1e-9, 'a hook that fails adds nothing and breaks nothing');
  const { LAUNCH_FLAGS } = await import('../js/launch-flags.js'), { readFileSync } = await import('node:fs');
  eq(LAUNCH_FLAGS.suppCheckFullFood, false, 'the switch for the full food figures ships OFF');
  ok(/entryMicro: \(\) => \(launchFlag\('suppCheckFullFood'\) \? e => entryMicros\(e\)\.n : null\)/.test(readFileSync(new URL('../js/food.js', import.meta.url), 'utf8')), 'the Food tab passes the hook only when the switch is on');
}

// ---- over, and stacking across products ----
{
  const a = P('D3 drops', [{ name: 'Vitamin D3', amount: 3000, unit: 'IU' }]), b = P('Multivitamin', [{ name: 'Vitamin D', amount: 50, unit: 'µg' }, { name: 'Zinc', amount: 10, unit: 'mg' }]);
  eq(SC.assess([a], ADULT).products[0].rows[0].verdict, 'little', '3,000 IU alone is under the upper level');
  eq(SC.assess([b], ADULT).products[0].rows[0].verdict, 'little', '50 µg alone is under the upper level');
  const r = SC.assess([a, b], ADULT);
  eq(r.products[0].rows[0].verdict, 'over', 'stacked: the single-nutrient product is flagged'); eq(r.products[1].rows[0].verdict, 'over', 'stacked: the multivitamin line is flagged too');
  eq(r.totals.find(t => t.key === 'vitd').amount, 125, 'total 75 + 50 = 125 µg'); eq(r.totals.find(t => t.key === 'vitd').over, true, 'total is marked over');
  ok(/D3 drops \+ Multivitamin/.test(r.products[0].rows[0].text), 'the text names both products'); ok(/100 µg/.test(r.products[0].rows[0].text), 'and the upper level');
  eq(r.products[1].rows[1].verdict, 'little', 'zinc at 10 mg in the same product is not over');
  eq(r.totals[0].key, 'vitd', 'over-limit totals come first');
}
eq(one('Vitamin D3', 2000, 'IU', { perDay: 3 }).verdict, 'over', 'servings a day multiply: 3 × 2,000 IU');
eq(one('Vitamin B6', 25, 'mg').verdict, 'over', 'B6 at 25 mg is above EFSA\'s 12 mg');
eq(one('Vitamin B6', 10, 'mg').verdict, 'little', 'B6 at 10 mg is not');
eq(one('Selenium', 300, 'mcg').verdict, 'over', 'selenium 300 µg (typed as mcg)');
eq(one('Folic acid', 1.2, 'mg').verdict, 'over', 'folic acid 1.2 mg = 1,200 µg');
eq(one('Vitamin A', 12000, 'IU').verdict, 'over', 'vitamin A 12,000 IU = 3,600 µg');
eq(one('Vitamin E', 400, 'mg').verdict, 'over', 'vitamin E 400 mg');
{ const r = one('Vitamin E', 400, 'IU'); ok(r.verdict !== 'over', 'vitamin E in IU is not converted'); ok(r.notes.some(n => /could not convert/.test(n)), 'and the app says so'); }
{ const r = one('Magnesium', 300, 'mg'); eq(r.verdict, 'little', 'magnesium 300 mg: between the EU and US levels is not "over"'); ok(r.notes.some(n => /above the EU level.*250 mg.*within the US level/.test(n)), 'but the EU level is mentioned'); }
eq(one('Magnesium', 400, 'mg').verdict, 'over', 'magnesium 400 mg is above both');
{ const r = one('Zinc', 30, 'mg', { reason: 'immunity' }); eq(r.verdict, 'little', 'zinc 30 mg: above the EU level only'); ok(r.notes.some(n => /25 mg/.test(n)), 'zinc EU level noted'); }
eq(one('Zinc', 50, 'mg').verdict, 'over', 'zinc 50 mg');
eq(one('Caffeine', 300, 'mg', { reason: 'performance' }, { ...ADULT, foodCaffeine: 150 }).verdict, 'over', 'caffeine tablet + drinks in the food log');
eq(one('Caffeine', 300, 'mg', { reason: 'performance' }, { ...ADULT, foodCaffeine: 50 }).verdict, 'fits', 'caffeine under 400 mg in all');
ok(one('Fish oil', 1500, 'mg').notes.some(n => /atrial fibrillation/.test(n)), 'omega-3 above 1 g: the heart-rhythm note');
ok(!one('Fish oil', 800, 'mg').notes.some(n => /Above 1 g/.test(n)), 'omega-3 under 1 g: no such note');
{ const r = one('Vitamin D3', null, ''); ok(r.notes.some(n => /No amount was given/.test(n)), 'no amount: the app says it could not check the upper level'); ok(r.verdict !== 'over', 'and never calls it over'); }

// ---- doctor: iron, St John's wort ----
for (const c of [ADULT, { ...ADULT, sex: 'female' }, { ...ADULT, flags: ['veg'] }]) {
  const r = one('Iron (ferrous sulphate)', 65, 'mg', { reason: 'advised' }, c);
  eq(r.verdict, 'doctor', 'iron is always "doctor"'); ok(/never suggests iron/.test(r.text), 'iron text says the app never suggests it');
  ok(!/\d+\s*(mg|µg|g)\b/.test(r.text), 'iron text gives no amount at all');
}
ok(/above the level/.test(one('Iron', 65, 'mg').text), 'iron above EFSA\'s safe level: said in words');
ok(!/above the level/.test(one('Iron', 14, 'mg').text), 'iron under it: not said');
eq(one("St John's wort", 300, 'mg').verdict, 'doctor', "St John's wort is always doctor, even with nothing declared");
ok(/contraceptive pill/.test(one("St John's wort", 300, 'mg').text), 'and names the pill');

// ---- doctor: age, pregnancy ----
for (const [c, why] of [[{ ...ADULT, age: 16 }, 'under 18'], [{ ...ADULT, age: null, minor: true }, 'minor flag'], [{ ...ADULT, lifeStage: true }, 'pregnancy, breastfeeding or trying'], [{ ...ADULT, flags: ['pregnant'] }, 'pregnant flag'], [{ ...ADULT, age: null }, 'age not on file']]) {
  const r = SC.assess([P('Stack', [{ name: 'Creatine', amount: 5, unit: 'g' }, { name: 'Vitamin C', amount: 500, unit: 'mg' }, { name: 'Shilajit', amount: 1, unit: 'g' }], { reason: 'muscle' })], c);
  eq(r.products[0].rows[0].verdict, 'doctor', `${why}: creatine is "doctor"`); eq(r.products[0].rows[1].verdict, 'doctor', `${why}: vitamin C is "doctor"`);
  eq(r.products[0].rows[2].verdict, 'unknown', `${why}: an unknown ingredient stays unknown`); ok(r.restricted, `${why}: the screen gets the reason`);
}
eq(SC.assess([P('D', [{ name: 'Vitamin D3', amount: 8000, unit: 'IU' }])], { ...ADULT, age: 15 }).totals.length, 0, 'under 18: no dose totals at all');
ok(!/\d/.test(SC.assess([P('D', [{ name: 'Vitamin D3', amount: 8000, unit: 'IU' }])], { ...ADULT, age: 15 }).products[0].rows[0].text.replace('Under 18', '').replace('under-18s', '')), 'under 18: no amounts in the text');
ok(/upper level/.test(SC.assess([P('D', [{ name: 'Vitamin D3', amount: 8000, unit: 'IU' }])], { ...ADULT, lifeStage: true }).products[0].rows[0].text), 'pregnancy: an over-limit total is still said, as a safety fact');
eq(one('Creatine', 5, 'g', { reason: 'muscle' }, { ...ADULT, age: null, adult: true }).verdict, 'fits', 'an adult age band with no exact age is assessed');

// ---- doctor: declared conditions and medicines ----
for (const [name, flag] of [['Ashwagandha', 'thyroid'], ['Ashwagandha', 'liver'], ['Ashwagandha', 'kidney'], ['Ashwagandha', 'meds'], ['Vitamin K2', 'meds'], ['Vitamin E', 'meds'], ['Melatonin', 'meds'], ['Fish oil', 'meds'], ['Fish oil', 'heart'],
  ['Creatine', 'kidney'], ['Magnesium', 'kidney'], ['Calcium', 'kidney'], ['Calcium', 'thyroid'], ['Biotin', 'thyroid'], ['Caffeine', 'heart'], ['Whey protein', 'kidney']]) {
  const r = one(name, 100, 'mg', { reason: 'sleep' }, { ...ADULT, confirmedNone: false, flags: [flag] });
  eq(r.verdict, 'doctor', `${name} with "${flag}" declared`); ok(r.sources.length, `${name} with "${flag}" cites its source`); ok(/You told the app about/.test(r.text), `${name} with "${flag}" says why`);
}
eq(one('Vitamin C', 500, 'mg', { reason: 'immunity' }, { ...ADULT, confirmedNone: false, flags: ['kidney'] }).verdict, 'little', 'a condition with no caution for that ingredient does not change the verdict');
ok(/thyroid medicine/.test(one('Ashwagandha', 300, 'mg', {}, { ...ADULT, confirmedNone: false, flags: ['meds'] }).text), 'ashwagandha + a regular medicine names thyroid medicine');
{ const r = one('Ashwagandha', 300, 'mg', { reason: 'sleep' }, { ...ADULT, confirmedNone: false }); eq(r.verdict, 'pending', 'nothing declared, not confirmed: no go-ahead until the health question is answered'); ok(!/\d/.test(r.text), 'and no number'); /* 20 Dec 2026: was "fits" (the verdict stood); QK's final decision (pre-launch brief §4) withholds the app's verdict until the health question is answered */ ok(r.notes.some(n => /^If you have a thyroid condition or a regular medicine/.test(n)), 'but the cautions are listed as "If you have…"'); }
ok(!one('Ashwagandha', 300, 'mg', { reason: 'sleep' }).notes.some(n => /^If you have/.test(n)), 'after "none of these": no "If you have…" lines');
ok(one('Ashwagandha', 300, 'mg', { reason: 'sleep' }).notes.some(n => /pregnancy/.test(n)), 'ashwagandha always carries the pregnancy note');
ok(one('Biotin', 5, 'mg', { reason: 'hair' }).notes.some(n => /blood test/.test(n)), 'biotin always carries the blood-test note');

// ---- advised ----
{ const r = one('Vitamin D3', 1000, 'IU', { reason: 'advised' }); eq(r.verdict, 'advised', 'told by a doctor: the app does not second-guess'); }
{ const r = one('Vitamin D3', 10000, 'IU', { reason: 'advised' }); eq(r.verdict, 'advised', 'advised and over: still "advised"'); ok(/upper level is 100 µg/.test(r.text), 'but the upper level is shown'); }
eq(one('Shilajit', 1, 'g', { reason: 'advised' }).verdict, 'unknown', 'advised but not in the table: still "can\'t assess"');

// ---- a label photo is not judged until confirmed ----
{
  const S = {}, ph = SC.add(S, { product: 'Photo multi', ingredients: SC.parseLabel('Vitamin D3 5000 IU, Zinc 50 mg'), src: 'photo' });
  SC.add(S, { product: 'Zinc', ingredients: [{ name: 'Zinc', amount: 15, unit: 'mg' }], src: 'list' });
  eq(ph.confirmed, false, 'a photo product starts unconfirmed');
  let r = SC.assess(SC.list(S), ADULT);
  eq(r.products[0].pending, true, 'unconfirmed: pending'); eq(r.products[0].rows.length, 0, 'unconfirmed: no verdicts');
  eq(r.totals.find(t => t.key === 'zinc').amount, 15, 'unconfirmed amounts are not in the totals'); ok(!r.totals.some(t => t.key === 'vitd'), 'unconfirmed vitamin D is not totalled');
  eq(r.products[1].rows[0].verdict, 'little', 'the typed product is judged on its own');
  SC.confirm(S, ph.id); r = SC.assess(SC.list(S), ADULT);
  eq(r.products[0].rows[0].verdict, 'over', 'after confirming: judged'); eq(r.totals.find(t => t.key === 'zinc').amount, 65, 'after confirming: zinc 50 + 15');
  eq(r.products[1].rows[0].verdict, 'over', 'and the other product now sees the stacked total');
  ok(SC.remove(S, ph.id), 'remove'); eq(SC.list(S).length, 1, 'one left');
  eq(SC.add(S, { product: '', ingredients: [] }), null, 'nothing to add: null');
  eq(SC.add(S, { product: 'X', reason: 'nonsense', ingredients: [{ name: 'Zinc' }] }).reason, 'general', 'an unknown reason falls back to general');
}

// ---- parseLabel, units ----
{
  const p = SC.parseLabel('Vitamin D3 1000 IU, Magnesium (citrate) 100 mg; zinc 10mg\nOmega-3 1,000 mg\nAshwagandha\nVitamin B12 25 mcg');
  eq(p.length, 6, 'six lines'); eq(p[0].name, 'Vitamin D3', 'D3 keeps its 3'); eq(p[0].amount, 1000, 'D3 amount'); eq(p[0].unit, 'IU', 'D3 unit');
  eq(p[1].amount, 100, 'magnesium'); eq(p[2].amount, 10, 'zinc 10mg'); eq(p[3].amount, 1000, 'thousands comma'); eq(p[3].name, 'Omega-3', 'omega-3 keeps its 3');
  eq(p[4].amount, null, 'no amount stays unknown, not 0'); eq(p[5].unit, 'µg', 'mcg → µg'); eq(SC.match(p[5].name)?.id, 'b12', 'B12 keeps its 12');
  const K = id => SC.TABLE.find(k => k.id === id);
  eq(SC.toUnit(K('vitd'), 4000, 'IU'), 100, '4,000 IU of vitamin D = 100 µg'); eq(SC.toUnit(K('vita'), 10000, 'iu'), 3000, '10,000 IU of retinol = 3,000 µg');
  eq(SC.toUnit(K('vite'), 400, 'IU'), null, 'vitamin E IU: not converted'); eq(SC.toUnit(K('magnesium'), 0.3, 'g'), 300, 'g → mg');
  eq(SC.toUnit(K('creatine'), 5, 'g'), null, 'no dose check for creatine'); eq(SC.toUnit(K('zinc'), 10, 'tablets'), null, 'an unknown unit is not guessed');
  const m = SC.fromMine([{ name: 'Multivitamin', dose: '1 tablet', contains: 'Vitamin D3 1000 IU, zinc 10 mg' }, { name: 'Magnesium glycinate', dose: '200 mg' }, { name: 'Creatine' }]);
  eq(m[0].ingredients.length, 2, 'older list: "contains" becomes ingredients'); eq(m[1].ingredients[0].amount, 200, 'older list: dose read'); eq(m[2].ingredients[0].amount, null, 'older list: no dose stays unknown');
}

// ---- wording ----
{
  const texts = [];
  const walk = v => { if (typeof v === 'string') texts.push(v); else if (v && typeof v === 'object' && !(v instanceof RegExp)) Object.values(v).forEach(walk); };
  walk(SC.TABLE); walk(SC.VERDICTS); walk(SC.REASONS); walk(SC.SRC);
  for (const c of [ADULT, { ...ADULT, age: 15 }, { ...ADULT, lifeStage: true }, { ...ADULT, confirmedNone: false, flags: ['meds', 'kidney', 'thyroid', 'liver', 'heart'] }, { ...ADULT, age: null }])
    for (const k of SC.TABLE) for (const reason of SC.REASONS) walk(SC.assess([P(k.name, [{ name: k.name, amount: 99999, unit: k.unit || 'mg' }], { reason: reason.id })], { ...c, food: fed }));
  const bad = texts.filter(t => /diagnos|\btreat|\bcure|validated|accurate|optimal|prevent|\btum\b|\btu\b/i.test(t));
  eq(bad.length, 0, `no banned wording (${bad.slice(0, 2).join(' | ')})`);
  ok(!texts.some(t => /\b(take|try|start)\b[^.]*\biron\b/i.test(t) && !/never|not|only when/i.test(t)), 'nothing tells anyone to take iron');
  ok(!texts.some(t => /color|fiber|center\b/.test(t)), 'British spelling');
}

// ---- privacy: nothing about the check goes to a coach ----
{
  const S = { profile: { age: 30, ageBand: '18+', sex: 'male', weightKg: 80 }, food: { log: [], supp: { mine: [], flags: [], confirmedNone: true } }, sessions: [], longevity: { bloods: [] } };
  SC.add(S, { product: 'ZZPRIVATEPRODUCT', reason: 'sleep', ingredients: [{ name: 'ZZPRIVATEHERB', amount: 300, unit: 'mg' }] });
  let out = '';
  try { out += JSON.stringify(brainSync(S, { day: '2026-12-14', signals: {}, changes: [], reasons: [] }) || {}); } catch { /* no brain state */ }
  try { out += JSON.stringify(bloodSync(S) || {}); } catch { /* no blood plan */ }
  ok(!/ZZPRIVATE/.test(out), 'the coach sync carries neither the product nor the ingredient');
  ok(!('suppCheck' in (S.food || {})) && !S.food.supp.check, 'the list is kept outside S.food, which other screens read');
  const c = context(S, { now: Date.parse('2026-12-14T12:00:00+04:00') });
  eq(c.adult, true, 'context: adult band'); eq(c.trains, false, 'context: no sessions, not training'); eq(c.food.days, 0, 'context: no food log'); eq(c.vitDLow, false, 'context: no blood result is not "low"');
  eq(SC.assess(SC.list(S), c).products[0].rows[0].verdict, 'unknown', 'end to end: unknown herb');
  const now = Date.parse('2026-12-14T12:00:00+04:00');
  eq(context({ ...S, sessions: [0, 3, 8, 15, 22].map(d => ({ at: now - d * 864e5 })) }, { now }).trains, true, 'context: sessions on 4+ days in four weeks');
  eq(context({ ...S, sessions: [0, 3, 8, 15].map(d => ({ at: now - d * 864e5, demo: true })) }, { now }).trains, false, 'context: demo sessions do not count');
  eq(context({ ...S, profile: { ageBand: 'under18' } }, { now }).minor, true, 'context: under-18 band');
}

// ---- the screen draws without a browser (a stand-in document): pending photo product, verdict rows, totals ----
{
  const { initSuppCheck, renderSuppCheck } = await import('../js/suppcheck-ui.js');
  const root = { innerHTML: '' };
  globalThis.document = { querySelector: q => (q === '#suppCheck' ? root : null), addEventListener() {} };
  const S = { profile: { age: 30, sex: 'male' }, food: { log: [], supp: { mine: [{ id: 'm1', name: 'Creatine', dose: '5 g' }], flags: [], confirmedNone: true } }, sessions: [], longevity: { bloods: [] } };
  SC.add(S, { product: 'D3 <b>drops</b>', ingredients: [{ name: 'Vitamin D3', amount: 5000, unit: 'IU' }] });
  SC.add(S, { product: 'Photo product', ingredients: [{ name: 'Zinc', amount: 50, unit: 'mg' }], src: 'photo' });
  initSuppCheck({ S, persist() {}, toast() {} });
  ok(/data-verdict="over"/.test(root.innerHTML), 'screen: the over row is drawn'); ok(/id="scTotals"/.test(root.innerHTML), 'screen: totals card');
  ok(/data-scconfirm=/.test(root.innerHTML) && /has not judged anything yet/.test(root.innerHTML), 'screen: the photo product waits for confirmation');
  ok(!/data-key="zinc"/.test(root.innerHTML), 'screen: no verdict for the unconfirmed product'); ok(/D3 &lt;b&gt;drops/.test(root.innerHTML) && !/<b>drops/.test(root.innerHTML), 'screen: typed names are escaped');
  ok(/Bring in the 1 on my list/.test(root.innerHTML), 'screen: offers the older list'); ok(!/id="scPhoto"/.test(root.innerHTML), 'screen: no photo button without a label reader');
  ok(/private to this phone/.test(root.innerHTML), 'screen: says it is private'); ok(/Where this comes from/.test(root.innerHTML), 'screen: sources are one tap away');
  S.profile.age = 15; renderSuppCheck();
  ok(/id="scRestricted"/.test(root.innerHTML) && !/id="scTotals"/.test(root.innerHTML), 'screen: under 18 shows the reason and no totals');
  // 17 Dec 2026 (brief §1A): an amount that can be read two ways shows "needs checking" and the check says it is not complete.
  S.profile.age = 30; SC.add(S, { product: 'Multi', ingredients: SC.parseLabel('Vitamin D3 1,5 µg, zinc 10 mg'), label: 'Vitamin D3 1,5 µg, zinc 10 mg' }); renderSuppCheck();
  ok(/data-verdict="unclear"/.test(root.innerHTML) && /Amount needs checking/.test(root.innerHTML), 'screen: the unclear amount is drawn as "needs checking"');
  ok(/id="scIncomplete"/.test(root.innerHTML) && /Not complete/.test(root.innerHTML) && /Multi/.test(root.innerHTML.match(/id="scIncomplete"[\s\S]*?<\/p>/)?.[0] || ''), 'screen: the check says it is not complete and names the product');
  ok(/data-total="vitd"[^>]*>[\s\S]*?Not complete: the amount in Multi/.test(root.innerHTML), 'screen: the vitamin D total says it is not complete');
  delete globalThis.document;
}

console.log(`suppcheck: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
