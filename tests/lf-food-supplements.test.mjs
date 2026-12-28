// Launch fixes, food team (audit J02, J03, J04, J08, J09; 26 Dec 2026): one shared context for every supplement screen.
// Real screens where the fault was on a screen: js/food.js draws into stand-in nodes and its own click handler is used.
// Synthetic people only. Run: node tests/lf-food-supplements.test.mjs
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import * as SU from '../js/supplements.js';
import * as F from '../js/food.js';
import * as HI from '../js/health-intake.js';
import * as NC from '../js/nutrition-conditions.js';
import * as SC from '../js/suppcheck.js';
import { context as checkContext } from '../js/suppcheck-ui.js';
import { healthFlagsOf, CONDITIONS, FOOD_DETAILS } from '../js/health-profile.js';

let fail = 0, pass = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); ok ? pass++ : fail++; };
const NOW = new Date(2026, 11, 26, 10, 0).getTime(), DAY = 864e5; Date.now = () => NOW;
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const lab = (id, value, unit, lo, hi) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: NOW - DAY }); if (!r.ok) throw Error(r.error); return { ...r.entry, confirmed: true }; };

const nodes = { '#foodPlan': { addEventListener() {} }, '#foodSupp': {}, '#suppDet': {}, '#foodMemory': {} }, toasts = [], stop = new Error('listeners are on');
globalThis.document = { getElementById: () => null, body: { classList: { contains: () => false } }, addEventListener() {},
  querySelector(k) { if (k === '#foodSearch' && nodes['#foodSupp'].onclick) throw stop; return nodes[k] || null; } };
globalThis.fetch = () => { throw Error('no network in this test'); };
const ctx = { persist() {}, toast: t => toasts.push(t), S: { profile: {}, food: { log: [] } } };
try { F.initFood(ctx); } catch (e) { if (e !== stop) throw e; }
const tap = (sel, dataset = {}) => nodes['#foodSupp'].onclick({ target: { closest: s => (s === sel ? { dataset } : null) } });
const html = () => nodes['#foodSupp'].innerHTML, takes = () => [...html().matchAll(/data-supptake="([^"]+)"/g)].map(m => m[1]);
const person = (over = {}) => (ctx.S = { profile: { age: 31, sex: 'female', weightKg: 60, heightCm: 165, trainDays: 4, goal: 'muscle', healthFlags: [], healthConfirmedNone: true, ...over.profile },
  food: { log: [], supp: { flags: [], mine: [], ...over.supp }, ...over.food }, longevity: { bloods: over.bloods || [] } });
const draw = () => { BP.update(ctx.S, NOW); tap('[data-suppflag]', { suppflag: 'lowSun' }); tap('[data-suppflag]', { suppflag: 'lowSun' }); };
const active = () => F.chatSupplements().items.filter(i => !i.withheld && !i.askFirst).map(i => i.name);

/* ---- control ---- */
person(); draw();
check('control: a healthy adult still gets a guide with creatine to take', takes().includes('creatine') && active().some(n => /creatine/i.test(n)), [takes(), active()]);

/* ---- J02: labs, range, products already taken, checked again at the tap ---- */
person({ bloods: [lab('egfr', 24, 'mL/min/1.73m²', 60, null)] }); draw();
check('J02 a kidney result to review withholds every dose on Food and in chat', F.suppGate()?.why === 'labReview' && !takes().length && !active().length, { gate: F.suppGate()?.why, takes: takes() });
check('J02 …and in the supplement check, from the same context', SU.doseGate(checkContext(ctx.S, { now: NOW }))?.why === 'labReview');
person({ bloods: [lab('vitd', 33, 'nmol/L', null, null)] }); ctx.S.food.supp.flags = ['lowSun'];
{ const v = F.chatSupplements().items.find(i => /^vitamin d/i.test(i.name)); check('J02 no lab range: no vitamin D amount, also for "mostly indoors"', !!v && !/\d\s*IU/i.test(v.dose) && v.askFirst === true, v); }
person({ bloods: [lab('vitd', 33, 'nmol/L', 50, 125)], supp: { mine: [{ id: 's1', name: 'Vitamin D3', dose: '1000 IU', time: 'morning' }], flags: ['lowSun'] } });
{ const v = F.chatSupplements().items.find(i => /^vitamin d/i.test(i.name)); check('J02 already takes vitamin D: nothing is added on top', !!v && !/\d{3,}\s*IU a day \(/.test(v.dose) && v.dose === SU.VITD_HAVE_DOSE, v); }
person(); draw(); const n0 = ctx.S.food.supp.mine.length; toasts.length = 0;
ctx.S.profile.healthFlags = ['kidney']; // declared elsewhere after the button was drawn
tap('[data-supptake]', { supptake: 'creatine', suppname: 'Creatine monohydrate', suppdose: '5 g a day' });
check('J02 an old Take button after a condition was declared saves nothing and says why', ctx.S.food.supp.mine.length === n0 && toasts.length === 1, { mine: ctx.S.food.supp.mine, toasts });
person(); draw(); tap('[data-supptake]', { supptake: 'creatine', suppname: 'Creatine monohydrate', suppdose: '50 g a day' });
check('J02 the amount saved is the guide\'s own, never the one on the button', ctx.S.food.supp.mine.length === 1 && !/50 g/.test(ctx.S.food.supp.mine[0].dose), ctx.S.food.supp.mine);

/* ---- J03: every medicine chip, typed medicines, older "none", reload, removing the last one ---- */
const MEDS = FOOD_DETAILS.filter(d => d.group === 'medicine').map(d => d.id);
check('J03 there are five medicine chips under Food settings', MEDS.length === 5, MEDS);
for (const id of MEDS) {
  person({ profile: { healthConfirmedNone: undefined } }); NC.setDetail(ctx.S, id, true);
  const S = ctx.S = JSON.parse(JSON.stringify(ctx.S)); // reload
  check(`J03 ${id}: read as a regular medicine, doses off, "no medicines" refused`, healthFlagsOf(S).has('meds') && SU.doseGate(SU.contextOf(S))?.why === 'meds' && HI.answerState(S) === 'declared' && HI.confirmNone(S, NOW) === false && S.profile.healthConfirmedNone !== true && !S.food.supp.confirmedNone);
  tap('[data-suppconfirm]'); check(`J03 ${id}: the Food screen's own "none" button is refused too`, HI.answerState(S) === 'declared' && !S.food.supp.confirmedNone);
}
person({ profile: { meds: 'metformin' } }); check('J03 a typed medicine beside an older "none": declared, doses off', HI.answerState(ctx.S) === 'declared' && SU.doseGate(SU.contextOf(ctx.S))?.why === 'meds' && !HI.confirmNone(ctx.S, NOW));
person({ profile: { healthFlags: ['warfarin'] }, supp: { confirmedNone: true } }); NC.setDetail(ctx.S, 'warfarin', false);
check('J03 removing the last medicine asks again; the older "none" does not come back', HI.answerState(ctx.S) !== 'none' && SU.doseGate(SU.contextOf(ctx.S))?.why === 'unconfirmed', HI.answerState(ctx.S));
check('J03 …and a fresh "none" is then accepted', HI.confirmNone(ctx.S, NOW) === true && SU.doseGate(SU.contextOf(ctx.S)) === null);
for (const id of [...CONDITIONS.map(c => c.id), ...FOOD_DETAILS.filter(d => d.group === 'condition').map(d => d.id)].filter(id => !['pregnant', 'meds', 'exerciseCleared'].includes(id))) {
  person({ profile: { healthFlags: [id] } }); const g = SU.doseGate(SU.contextOf(ctx.S)); if (!g) check(`J03 declared "${id}" withholds every dose`, false, g);
}
check('J03 every declared condition withholds doses (owner policy)', true);

/* ---- J04: what she can't have or doesn't eat ---- */
person({ food: { restrict: { avoid: ['fish', 'dairy'] } } }); draw();
{ const it = F.chatSupplements().items, sale = it.filter(i => !i.withheld);
  check('J04 fish and dairy excluded: no fish oil and no whey offered', !it.some(i => /fish oil|whey/i.test(i.name)) && !sale.some(i => /omega|fish|whey|casein|vitamin d/i.test(i.name)), it.map(i => [i.name, i.withheld]));
  check('J04 …the ingredient warning is on the screen, and creatine stays', html().includes(SU.ALLERGY_LINE) && takes().includes('creatine')); }
person({ food: { restrict: { diet: 'vegan' } } }); ctx.S.food.supp.flags = ['lowSun'];
{ const it = F.chatSupplements().items; check('J04 vegan: algae oil, plant protein, and no amount for wool-made vitamin D3', it.some(i => /algae/i.test(i.name)) && !it.some(i => /fish oil|whey/i.test(i.name)) && it.find(i => /^vitamin d/i.test(i.name))?.withheld === 'ingredients', it.map(i => [i.name, i.withheld])); }
person({ food: { planAnswers: { diet: 'eggetarian', avoid: ['peanut'] }, restrict: { avoid: ['soy'], noTags: ['fish'] } } });
{ const x = SU.contextOf(ctx.S).exclude; check('J04 the plan\'s answers and later ones are read together', x.diet === 'eggetarian' && x.avoid.includes('peanut') && x.avoid.includes('soy') && x.noTags.includes('fish'), x); }
person({ food: { restrict: { avoid: ['fish'] } }, supp: { mine: [{ id: 'a', name: 'Fish oil', dose: '1 g', time: 'morning' }] } });
check('J04 a saved product that conflicts: "check the label with your pharmacist"', SU.check({ name: 'Fish oil', dose: '1 g' }, SU.contextOf(ctx.S)).status !== 'ok' && /fish/i.test(JSON.stringify(SU.check({ name: 'Fish oil', dose: '1 g' }, SU.contextOf(ctx.S)))));
{ const r = SC.assess([{ id: 'p', product: 'Whey protein', reason: 'protein', perDay: 1, ingredients: [{ name: 'Whey protein', amount: 25, unit: 'g' }] }], checkContext({ ...ctx.S, food: { ...ctx.S.food, restrict: { avoid: ['dairy'] } } }, { now: NOW }));
  check('J04 the supplement check never says "fits" to a product made with an excluded food', r.products[0].rows[0].verdict === 'doctor' && /dairy/.test(r.products[0].rows[0].text), r.products[0].rows[0]); }

/* ---- J08: a tick changes only its own declaration ---- */
for (const [name, over] of [['profile only', { profile: { healthFlags: ['kidney'] } }], ['Food only', { supp: { flags: ['kidney'] } }], ['both', { profile: { healthFlags: ['kidney'] }, supp: { flags: ['kidney'] } }]]) {
  person(over); draw(); check(`J08 a kidney condition kept in ${name} survives an unrelated tick`, healthFlagsOf(ctx.S).has('kidney') && F.suppGate()?.why === 'condition');
  tap('[data-suppflag]', { suppflag: 'kidney' }); check(`J08 …and un-ticking it on purpose removes it (${name})`, !healthFlagsOf(ctx.S).has('kidney') && HI.answerState(ctx.S) !== 'none');
}
person({ profile: { healthFlags: ['bp', 'asthma', 'warfarin'] } }); tap('[data-suppflag]', { suppflag: 'thyroid' });
check('J08 ticking thyroid keeps blood pressure, asthma and warfarin', ['bp', 'asthma', 'warfarin', 'thyroid'].every(x => healthFlagsOf(ctx.S).has(x)), [...healthFlagsOf(ctx.S)]);

/* ---- J09: protein average ---- */
const meal = (back, protein, kcal = 1500, more = {}) => ({ id: `m${back}-${protein}-${kcal}`, at: NOW - back * DAY, meal: 'Lunch', name: 'Test', kcal, protein, ...more });
const short = () => { draw(); if (!/protein/i.test(html())) throw Error('no protein line drawn'); return /You average/.test(html()); };
person({ food: { log: [1, 2, 3].map(b => meal(b, 20)) } }); check('J09 control: three whole days with low protein read as short', short());
person({ food: { log: [1, 2, 3].map(b => meal(b, 20)), incomplete: { [key(NOW - DAY)]: true } } }); check('J09 a day marked "I didn\'t log everything" is not a low day', !short());
person({ food: { log: [1, 2, 3].map(b => meal(b, 3, 150)) } }); check('J09 days too small to be whole are not low days', !short());
person({ food: { log: [...[1, 2].map(b => meal(b, 20)), meal(0, 5)] } }); check('J09 today, not finished, is not the third day', !short());
person({ food: { log: [1, 2, 3].map(b => meal(b, b === 2 ? null : 20)) } }); check('J09 a day whose protein is unknown is not a low day', !short());

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
