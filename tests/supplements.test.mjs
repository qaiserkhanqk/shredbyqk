// Supplement guide (js/supplements.js): personal, food first, with safety rules. Run: node tests/supplements.test.mjs
import { guide, fishDays, FLAGS, cleanFlags, check as verdict, parseDose, match, CHOICES, TIMES, totals, contents, foodCaffeine } from '../js/supplements.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const ids = g => g.items.map(i => i.id).join();
const NOW = new Date(2026, 10, 29, 12).getTime(), DAY = 864e5;
// 20 Dec 2026 (QK's final decision, pre-launch brief §4): doses show only once the health question is answered, so the
// dose tests below use an adult who confirmed "no conditions, no regular medicines" (confirmedNone). The unanswered case
// is tested in tests/supp-eligibility.test.mjs.
const base = { age: 30, sex: 'male', goal: 'muscle', trainDays: 4, proteinAvg: 150, proteinTarget: 150, fishDays: 3, loggedDays: 10, flags: [], confirmedNone: true };

const g = guide(base);
// 23 Dec 2026 (audit fixes, nutrition; audit 03 finding 6): the guide is stricter. Vitamin D is risk-based (little sun
// or a low result; Endocrine Society 2024, PMID 38828931, advises against routine vitamin D above the reference intake in
// healthy adults under 75), and magnesium is no longer suggested (the sleep trials are rated low to very low quality in
// js/suppcheck.js). Before: 'creatine,vitd,caffeine,magnesium'.
check('lifter eating fish and enough protein: creatine and caffeine before training only', ids(g) === 'creatine,caffeine', ids(g));
check('…with little sun: vitamin D joins, at the reference intake', ids(guide({ ...base, flags: ['lowSun'] })) === 'creatine,vitd,caffeine', ids(guide({ ...base, flags: ['lowSun'] })));
check('caffeine: 3 mg per kg, never more than 200 mg at one time (EFSA)', /About 200 mg \(the most at one time\)/.test(guide({ ...base, weightKg: 80 }).items.find(i => i.id === 'caffeine').dose) && /About 180 mg \(3 mg per kg\)/.test(guide({ ...base, weightKg: 60 }).items.find(i => i.id === 'caffeine').dose) && /400 mg in a day/.test(guide({ ...base, weightKg: 60 }).items.find(i => i.id === 'caffeine').caution));
check('glycine and magnesium are not suggested for poor sleep any more', !/glycine|magnesium/.test(ids(guide({ ...base, sleepPoor: true }))), ids(guide({ ...base, sleepPoor: true })));
check('creatine: 3–5 g a day, strong evidence, says why (their training)', g.items[0].dose === '3–5 g a day' && g.items[0].evidence === 'Strong evidence' && /4 days a week/.test(g.items[0].why));
// 23 Dec 2026: was 1,000–2,000 IU for every untested adult; now the reference intake, for little sun only (see above).
{ const d = guide({ ...base, flags: ['lowSun'] }).items.find(i => i.id === 'vitd');
  check('vitamin D: 600–800 IU for little sun, with the 4,000 IU limit, and no "a blood test tells you"', /600–800 IU/.test(d.dose) && /4,000 IU/.test(d.caution) && !/blood test tells/i.test(d.why)); }
check('little fish in the food log → fish oil, and it says two fish meals would do', ids(guide({ ...base, fishDays: 0 })).includes('omega3') && /Two fish meals a week/.test(guide({ ...base, fishDays: 0 }).items.find(i => i.id === 'omega3').why));
check('not enough food logged yet → fish oil "unless you eat oily fish twice a week"', /Unless you eat oily fish twice a week/.test(guide({ ...base, fishDays: 0, loggedDays: 2 }).items.find(i => i.id === 'omega3')?.why || ''));
check('protein short by 40 g → a shake, food first', /40 g short/.test(guide({ ...base, proteinAvg: 110 }).items.find(i => i.id === 'protein').dose) && /Food first/.test(guide({ ...base, proteinAvg: 110 }).items.find(i => i.id === 'protein').why));
check('protein on target → no shake', !ids(g).includes('protein'));
check('not training and no muscle goal → no creatine', !ids(guide({ ...base, trainDays: 0, goal: 'lose' })).includes('creatine'));
check('high stress → theanine and ashwagandha; thyroid condition → no ashwagandha', ids(guide({ ...base, stressHigh: true })).includes('ashwagandha') && !ids(guide({ ...base, stressHigh: true, flags: ['thyroid'] })).includes('ashwagandha') && ids(guide({ ...base, stressHigh: true })).includes('theanine'));
check('heart condition → no caffeine', !ids(guide({ ...base, flags: ['heart'] })).includes('caffeine'));
// 23 Dec 2026: magnesium for poor sleep is no longer suggested (see the note at the top). The check now holds the new rule.
check('poor sleep → no magnesium on the guide (low-quality trials)', !guide({ ...base, trainDays: 2, sleepPoor: true }).items.some(i => i.id === 'magnesium'));
check('vitamin D result of 90 nmol/L in the blood log → not suggested', !ids(guide({ ...base, vitD: 90 })).includes('vitd'));
// 25 Dec 2026 (Digital Twin brief 07.04): the dose line is now the one Bloods shows too (2,000 IU a day with a meal);
// "show your result to your doctor" moved from the dose line to the caution under it, so it is still said.
check('vitamin D result of 30 → 2,000 IU and "show your doctor"', (i => /2,000 IU/.test(i.dose) && !/4,000/.test(i.dose) && /Show your result to your doctor/.test(i.caution))(guide({ ...base, vitD: 30 }).items.find(i => i.id === 'vitd')));

// What they tell the app
const veg = guide({ ...base, flags: ['veg'] });
check('vegetarian: B12, algae oil (not fish oil), plant protein wording', ids(veg).includes('b12') && /Algae oil/.test(veg.items.find(i => i.id === 'omega3').name));
const pcos = guide({ ...base, sex: 'female', flags: ['pcos'] });
// 20 Dec 2026 (QK's final decision, pre-launch brief §4; QK's supplements policy: dosed suggestions only with no declared
// condition or medicine): PMOS is a declared condition, so inositol and berberine keep their reason, evidence and
// warnings but show no number. Before this, inositol showed "2 g twice a day" next to "tell your doctor".
check('PCOS: myo-inositol listed, limited evidence, tell your doctor, and no number (a declared condition)', !/\d/.test(pcos.items.find(i => i.id === 'inositol').dose) && /pharmacist or doctor/.test(pcos.items.find(i => i.id === 'inositol').dose) && pcos.items.find(i => i.id === 'inositol').evidence === 'Limited evidence' && /doctor/.test(pcos.items.find(i => i.id === 'inositol').caution));
const ber = pcos.items.find(i => i.id === 'berberine');
check('PCOS: berberine is "ask your doctor first", never a dose', ber.askFirst === true && !/\d/.test(ber.dose) && /Never in pregnancy/.test(ber.caution) && /metformin/.test(ber.why));
check('PCOS: says training, protein and weight come first', pcos.notes.some(n => /strongest evidence/.test(n)));
check('pregnant or breastfeeding → no list at all', guide({ ...base, flags: ['pregnant', 'pcos'] }).items.length === 0 && /doctor or midwife/.test(guide({ ...base, flags: ['pregnant'] }).blocked));
check('under 18 → no list', guide({ ...base, age: 16 }).items.length === 0 && /adults/.test(guide({ ...base, age: 16 }).blocked));
check('kidney disease → no creatine, no magnesium', !/creatine|magnesium/.test(ids(guide({ ...base, flags: ['kidney'] }))) && guide({ ...base, flags: ['kidney'] }).notes.some(n => /kidney doctor/.test(n)));
check('regular medication → every item says check with your doctor or pharmacist', guide({ ...base, flags: ['meds'] }).items.every(i => /doctor or pharmacist/.test(i.caution)));
// 16 Dec 2026 (scorecard sup-01, QK's 10 Dec rule): with a declared medicine no dose is shown.
check('regular medication → no dose on any item, pharmacist or doctor sets it', guide({ ...base, flags: ['meds'] }).items.every(i => !/\d/.test(i.dose) && /pharmacist or doctor/.test(i.dose)));
check('…while no declared medicine still shows the dose', guide(base).items.some(i => /\d/.test(i.dose)));
check('iron is never suggested without a blood test', !ids(guide({ ...base, sex: 'female', flags: ['veg'] })).includes('iron') && guide({ ...base, sex: 'female' }).notes.some(n => /ferritin test/.test(n)));
const all = JSON.stringify([g, pcos, veg]);
check('no claim to treat, cure or heal anything', !/\b(cures?|heals?|treats? (your|pcos|the))\b/i.test(all) && /none of these treats a condition/.test(all));
check('every item has a dose, when to take it, why, and an evidence label', [g, pcos, veg].every(x => x.items.every(i => i.dose && i.when && i.why && /evidence/.test(i.evidence))));

// Fish from the food log
const log = [{ at: NOW - DAY, name: 'Fish curry (rohu)' }, { at: NOW - DAY, name: 'Grilled fish' }, { at: NOW - 3 * DAY, name: 'Tuna sandwich' }, { at: NOW - 20 * DAY, name: 'Salmon' }, { at: NOW - 2 * DAY, name: 'Chicken karahi' }];
check('fish days in the last 14 days are counted from the food log', fishDays(log, NOW) === 2);
check('flags are short and plain', FLAGS.length === 9 && FLAGS.every(f => f.label.length < 45));


// My supplements: the client's own list, checked against the research table
const V = (name, dose, c = base) => verdict({ name, dose }, { ...c, weightKg: 80 });
check('doses are read from label text: "5g", "2,000 IU", "50 mcg" → 2,000 IU, a bare number takes the unit', parseDose('5g', 'g').amount === 5 && parseDose('2,000 IU', 'IU').amount === 2000 && parseDose('50 mcg', 'IU').amount === 2000 && parseDose('300', 'mg').amount === 300 && parseDose('0.4 g', 'mg').amount === 400 && parseDose('abc', 'g') === null);
check('names match the table: "Magnesium glycinate" is magnesium (not glycine), "Vit D3 + K2" is vitamin D, "Fish oil" is omega-3', match('Magnesium glycinate').id === 'magnesium' && match('Vit D3 + K2').id === 'vitd' && match('Fish oil').id === 'omega3' && match('KSM-66').id === 'ashwagandha' && match('Turmeric') === null);
check('creatine 5 g on a lifter\'s guide → on your guide, within the range studies used', V('Creatine', '5 g').kind === 'ok' && V('Creatine', '5 g').onGuide && /On your guide\. 5 g is a usual dose/.test(V('Creatine', '5 g').text));
check('creatine 8 g → more than most studies used, no extra benefit; 15 g → above what the research used (3–5 g)', V('Creatine', '8 g').kind === 'ok' && /more than the usual dose/.test(V('Creatine', '8 g').text) && V('Creatine', '15 g').kind === 'above' && /above the usual dose/.test(V('Creatine', '15 g').text) && /3–5 g/.test(V('Creatine', '15 g').text));
check('omega-3: 1.5 g → note on atrial fibrillation; 3 g → above, with the same note', /atrial fibrillation/.test(V('Fish oil', '1500 mg').caution) && V('Fish oil', '1500 mg').kind === 'ok' && V('Fish oil', '3 g').kind === 'above' && /atrial fibrillation/.test(V('Fish oil', '3 g').text));
// 23 Dec 2026: the guide no longer lists magnesium; the check of a member's own product still uses 200–250 mg.
check('the check of their own magnesium still uses 200–250 mg', V('Magnesium', '250 mg').kind === 'ok' && V('Magnesium', '200 mg').kind === 'ok');
check('vitamin D 3,000 IU → fine (under the 4,000 IU upper limit); 5,000 IU → above, with the 4,000 IU line', V('Vitamin D3', '3000 IU').kind === 'ok' && V('Vitamin D3', '5000 IU').kind === 'above' && /4,000 IU/.test(V('Vitamin D3', '5000 IU').text));
check('vitamin D 125 µg (= 5,000 IU) → above', V('Vitamin D', '125 mcg').kind === 'above');
check('magnesium above 250 mg (the EU limit from supplements) → above, naming EU 250 and US 350; 200 mg → fine', V('Magnesium glycinate', '300 mg').kind === 'above' && /250 mg a day from supplements as the upper limit \(the EU level; the US level is 350 mg\)/.test(V('Magnesium glycinate', '300 mg').text) /* 23 Dec 2026: one ceiling, wording changed */ && V('Magnesium', '200 mg').kind === 'ok');
check('caffeine: 200 mg fine; over 200 mg at a time → above, with the EFSA 200 mg / 400 mg line, and no personal figure over 400 mg', V('Caffeine', '200 mg').kind === 'ok' && V('Caffeine', '300 mg').kind === 'above' && /200 mg at a time and 400 mg a day/.test(V('Caffeine', '600 mg').text) && /up to about 400 mg/.test(verdict({ name: 'Caffeine', dose: '600 mg' }, { ...base, weightKg: 120 }).text) && !/480|720/.test(V('Caffeine', '600 mg').text + verdict({ name: 'Caffeine', dose: '600 mg' }, { ...base, weightKg: 120 }).text));
check('caffeine without a weight: over 200 mg still flagged, a lower dose asks for the weight', verdict({ name: 'Caffeine', dose: '300 mg' }, base).kind === 'above' && verdict({ name: 'Caffeine', dose: '150 mg' }, base).kind === 'nodose' && /weight/.test(verdict({ name: 'Caffeine', dose: '150 mg' }, base).text));
check('no dose typed → asks for the dose on the label and says what the research used', V('Creatine', '').kind === 'nodose' && /dose from the label/.test(V('Creatine', '').text) && /3–5 g a day/.test(V('Creatine', '').text));
check('known but not on their guide → says so (glycine for someone who sleeps well)', V('Glycine', '3 g').kind === 'ok' && !V('Glycine', '3 g').onGuide && /Not on your guide right now/.test(V('Glycine', '3 g').text));
check('not in the research table → "the app doesn\'t have enough research to judge this one", ask a pharmacist, doctor or QK', V('Turmeric', '500 mg').kind === 'unknown' && /the app doesn't have enough research to judge this one\. Ask a pharmacist or your doctor, or ask QK/i.test(V('Turmeric', '500 mg').text));
check('berberine → only if your doctor agrees, never a dose check', V('Berberine', '500 mg').kind === 'doctor' && /only if your doctor agrees/.test(V('Berberine', '500 mg').text));
check('iron → only with a blood test', V('Iron', '18 mg').kind === 'doctor' && /blood test/.test(V('Iron', '18 mg').text));
check('under 18 → no check at all', V('Creatine', '5 g', { ...base, age: 16 }).kind === 'blocked' && /adults/.test(V('Creatine', '5 g', { ...base, age: 16 }).text));
check('pregnant or breastfeeding → the doctor or midwife decides, no dose verdict', ['Creatine', 'Vitamin D3', 'Turmeric'].every(x => V(x, '5 g', { ...base, flags: ['pregnant'] }).kind === 'doctor') && /doctor or midwife/.test(V('Vitamin D3', '1000 IU', { ...base, flags: ['pregnant'] }).text));
check('kidney disease → creatine and magnesium go to the kidney doctor; vitamin D goes to the pharmacist or doctor, no number', V('Creatine', '5 g', { ...base, flags: ['kidney'] }).kind === 'doctor' && V('Magnesium', '200 mg', { ...base, flags: ['kidney'] }).kind === 'doctor' && /kidney doctor/.test(V('Creatine', '5 g', { ...base, flags: ['kidney'] }).text) && V('Vitamin D3', '1000 IU', { ...base, flags: ['kidney'] }).kind === 'doctor' && !/\d/.test(V('Vitamin D3', '1000 IU', { ...base, flags: ['kidney'] }).text));
// 20 Dec 2026: vitamin D with kidney disease used to be judged "a usual dose"; a declared condition now means the
// pharmacist or doctor judges every dose (QK's final decision, pre-launch brief §4).
check('thyroid → ashwagandha to the doctor; heart → caffeine to the doctor', V('Ashwagandha', '600 mg', { ...base, flags: ['thyroid'] }).kind === 'doctor' && V('Caffeine', '200 mg', { ...base, flags: ['heart'] }).kind === 'doctor');
check('regular medication → every verdict adds "check with your doctor or pharmacist"', ['Creatine', 'Turmeric', 'Vitamin D3'].every(x => /doctor or pharmacist/.test(V(x, '5 g', { ...base, flags: ['meds'] }).caution)));
const said = JSON.stringify(['Creatine', 'Vitamin D3', 'Magnesium', 'Caffeine', 'Turmeric', 'Berberine', 'Iron', 'Ashwagandha', 'Omega 3'].flatMap(x => ['', '1 g', '5000 IU', '900 mg'].map(d => V(x, d))));
check('verdicts never claim to treat, cure, heal or prevent, never promise a result, and never speak as QK', !/\b(cures?|heals?|treats?|prevents?|guarantee|will (help|improve|boost))\b/i.test(said) && !/QK (says|recommends|thinks)/.test(said) && /the app/i.test(said));
check('choices and times for the add form', CHOICES.length >= 10 && !CHOICES.some(x => x.id === 'iron') && TIMES.map(t => t.id).join() === 'morning,meal,evening,training');

// Daily totals across products (QK, 2026-12-05): the same nutrient from more than one product, against the upper limits.
{ const t = totals([{ name: 'Magnesium glycinate', dose: '300 mg' }, { name: 'Multivitamin', dose: '1 tablet', contains: 'Magnesium 100 mg, Vitamin D3 1000 IU' }, { name: 'Vitamin D3', dose: '2000 IU' }, { name: 'Coffee', dose: '2 cups' }], 80);
  const g = k => t.find(x => x.key === k);
  // 23 Dec 2026: the limit is 250 mg (the stricter EFSA level); 400 mg is over either way.
  check('totals: magnesium 300 + 100 = 400 mg, over the 250 mg supplement limit, both sources named', g('magnesium')?.amount === 400 && g('magnesium').over && g('magnesium').sources.length === 2);
  check('totals: vitamin D 2,000 + 1,000 = 3,000 IU, under 4,000', g('vitd')?.amount === 3000 && !g('vitd').over);
  check('totals: caffeine from 2 cups (200 mg) plus 80 mg of logged drinks = 280 mg, under 400', g('caffeine')?.amount === 280 && !g('caffeine').over);
  check('totals: over-limit rows come first', t[0].over); }
check('label contents: "D3" is not read as 3 IU', JSON.stringify(contents('Vitamin D3 1000 IU, omega-3 500 mg')) === JSON.stringify([{ key: 'vitd', amount: 1000 }, { key: 'omega3', amount: 500 }]));
check('coffee counts as caffeine; "2 cups" is about 200 mg', match('Coffee')?.id === 'caffeine' && parseDose('2 cups', 'mg')?.amount === 200 && parseDose('1 shot', 'mg')?.amount === 65);
check('caffeine from the food log: a chai and a latte ≈ 105 mg; daal adds nothing', foodCaffeine([{ name: 'Doodh patti chai' }, { name: 'Latte' }, { name: 'Daal' }]) === 105);
// PCOS → PMOS (2026 rename): the old stored answer still works, and the list shows the new name.
check('old "pcos" flag still gives the PMOS advice', guide({ ...base, sex: 'female', flags: ['pcos'] }).items.some(i => i.id === 'inositol'));
check('new "pmos" flag gives the same advice', guide({ ...base, sex: 'female', flags: ['pmos'] }).items.some(i => i.id === 'inositol'));
check('cleanFlags migrates pcos → pmos without duplicates', cleanFlags(['pcos', 'pmos', 'veg']).join() === 'pmos,veg');
check('the option says PMOS (previously called PCOS)', FLAGS.find(f => f.id === 'pmos')?.label.startsWith('PMOS (previously called PCOS)') && !FLAGS.some(f => f.id === 'pcos'));
console.log(fails ? `${fails} FAILED` : 'supplements: all pass');
process.exit(fails ? 1 : 0);
