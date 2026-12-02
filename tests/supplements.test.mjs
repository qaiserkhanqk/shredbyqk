// Supplement guide (js/supplements.js): personal, food first, with safety rules. Run: node tests/supplements.test.mjs
import { guide, fishDays, FLAGS } from '../js/supplements.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const ids = g => g.items.map(i => i.id).join();
const NOW = new Date(2026, 10, 29, 12).getTime(), DAY = 864e5;
const base = { age: 30, sex: 'male', goal: 'muscle', trainDays: 4, proteinAvg: 150, proteinTarget: 150, fishDays: 3, loggedDays: 10, flags: [] };

const g = guide(base);
check('lifter eating fish and enough protein: creatine, vitamin D, caffeine before training, magnesium (4 days) only', ids(g) === 'creatine,vitd,caffeine,magnesium', ids(g));
check('creatine: 3–5 g a day, strong evidence, says why (their training)', g.items[0].dose === '3–5 g a day' && g.items[0].evidence === 'Strong evidence' && /4 days a week/.test(g.items[0].why));
check('vitamin D: 1,000–2,000 IU, with the 4,000 IU limit', /1,000–2,000 IU/.test(g.items[1].dose) && /4,000 IU/.test(g.items[1].caution));
check('little fish in the food log → fish oil, and it says two fish meals would do', ids(guide({ ...base, fishDays: 0 })).includes('omega3') && /Two fish meals a week/.test(guide({ ...base, fishDays: 0 }).items.find(i => i.id === 'omega3').why));
check('not enough food logged yet → fish oil "unless you eat oily fish twice a week"', /Unless you eat oily fish twice a week/.test(guide({ ...base, fishDays: 0, loggedDays: 2 }).items.find(i => i.id === 'omega3')?.why || ''));
check('protein short by 40 g → a shake, food first', /40 g short/.test(guide({ ...base, proteinAvg: 110 }).items.find(i => i.id === 'protein').dose) && /Food first/.test(guide({ ...base, proteinAvg: 110 }).items.find(i => i.id === 'protein').why));
check('protein on target → no shake', !ids(g).includes('protein'));
check('not training and no muscle goal → no creatine', !ids(guide({ ...base, trainDays: 0, goal: 'lose' })).includes('creatine'));
check('high stress → theanine and ashwagandha; thyroid condition → no ashwagandha', ids(guide({ ...base, stressHigh: true })).includes('ashwagandha') && !ids(guide({ ...base, stressHigh: true, flags: ['thyroid'] })).includes('ashwagandha') && ids(guide({ ...base, stressHigh: true })).includes('theanine'));
check('heart condition → no caffeine', !ids(guide({ ...base, flags: ['heart'] })).includes('caffeine'));
check('poor sleep → magnesium, labelled limited evidence', guide({ ...base, trainDays: 2, sleepPoor: true }).items.find(i => i.id === 'magnesium').evidence === 'Limited evidence');
check('vitamin D result of 90 nmol/L in the blood log → not suggested', !ids(guide({ ...base, vitD: 90 })).includes('vitd'));
check('vitamin D result of 30 → 2,000 IU and "show your doctor"', /2,000 IU/.test(guide({ ...base, vitD: 30 }).items.find(i => i.id === 'vitd').dose) && /doctor/.test(guide({ ...base, vitD: 30 }).items.find(i => i.id === 'vitd').dose));

// What they tell the app
const veg = guide({ ...base, flags: ['veg'] });
check('vegetarian: B12, algae oil (not fish oil), plant protein wording', ids(veg).includes('b12') && /Algae oil/.test(veg.items.find(i => i.id === 'omega3').name));
const pcos = guide({ ...base, sex: 'female', flags: ['pcos'] });
check('PCOS: myo-inositol 2 g twice a day, limited evidence, tell your doctor', /2 g twice a day/.test(pcos.items.find(i => i.id === 'inositol').dose) && pcos.items.find(i => i.id === 'inositol').evidence === 'Limited evidence' && /doctor/.test(pcos.items.find(i => i.id === 'inositol').caution));
const ber = pcos.items.find(i => i.id === 'berberine');
check('PCOS: berberine is "ask your doctor first", never a default dose', ber.askFirst === true && /Only with your doctor/.test(ber.dose) && /Never in pregnancy/.test(ber.caution) && /metformin/.test(ber.why));
check('PCOS: says training, protein and weight come first', pcos.notes.some(n => /strongest evidence/.test(n)));
check('pregnant or breastfeeding → no list at all', guide({ ...base, flags: ['pregnant', 'pcos'] }).items.length === 0 && /doctor or midwife/.test(guide({ ...base, flags: ['pregnant'] }).blocked));
check('under 18 → no list', guide({ ...base, age: 16 }).items.length === 0 && /adults/.test(guide({ ...base, age: 16 }).blocked));
check('kidney disease → no creatine, no magnesium', !/creatine|magnesium/.test(ids(guide({ ...base, flags: ['kidney'] }))) && guide({ ...base, flags: ['kidney'] }).notes.some(n => /kidney doctor/.test(n)));
check('regular medication → every item says check with your doctor or pharmacist', guide({ ...base, flags: ['meds'] }).items.every(i => /doctor or pharmacist/.test(i.caution)));
check('iron is never suggested without a blood test', !ids(guide({ ...base, sex: 'female', flags: ['veg'] })).includes('iron') && guide({ ...base, sex: 'female' }).notes.some(n => /ferritin test/.test(n)));
const all = JSON.stringify([g, pcos, veg]);
check('no claim to treat, cure or heal anything', !/\b(cures?|heals?|treats? (your|pcos|the))\b/i.test(all) && /none of these treats a condition/.test(all));
check('every item has a dose, when to take it, why, and an evidence label', [g, pcos, veg].every(x => x.items.every(i => i.dose && i.when && i.why && /evidence/.test(i.evidence))));

// Fish from the food log
const log = [{ at: NOW - DAY, name: 'Fish curry (rohu)' }, { at: NOW - DAY, name: 'Grilled fish' }, { at: NOW - 3 * DAY, name: 'Tuna sandwich' }, { at: NOW - 20 * DAY, name: 'Salmon' }, { at: NOW - 2 * DAY, name: 'Chicken karahi' }];
check('fish days in the last 14 days are counted from the food log', fishDays(log, NOW) === 2);
check('flags are short and plain', FLAGS.length === 9 && FLAGS.every(f => f.label.length < 45));

console.log(fails ? `${fails} FAILED` : 'supplements: all pass');
process.exit(fails ? 1 : 0);
