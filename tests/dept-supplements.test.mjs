// Department check: supplements and the 29 nutrients (launch department audit, 17 Dec 2026;
// docs/launch/department-checks.md). Reconciles tools/nutrient-inventory.mjs (the live register) against the code
// that acts on it, and pins that a nutrient with no supported path stays inactive. Pins current behaviour only.
// Run: TZ=Asia/Dubai node tests/dept-supplements.test.mjs
import { build, check } from '../tools/nutrient-inventory.mjs';
import * as SU from '../js/supplements.js';
import * as B from '../js/bloods.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };

const { rows } = build();
ok('the register has 29 nutrients', rows.length === 29, rows.length);
ok('--check finds no food, marker or supplement without a record', check().length === 0, check());
const sup = rows.filter(r => r.status !== 'not supported'), none = rows.filter(r => r.status === 'not supported');
ok('11 have a supported path, 18 have none (counts as of 17 Dec 2026)', sup.length === 11 && none.length === 18, [sup.length, none.length]);
ok('every row is still NOT REVIEWED (clinical review is a launch gate)', rows.every(r => r.reviewStatus === 'NOT REVIEWED'));
ok('every unsupported nutrient says "None: no supported path"', none.every(r => /^None: no supported path/.test(r.allowedAction)));
ok('every measured marker lists at least one accepted unit', sup.filter(r => r.measuredTest !== 'None.').every(r => r.acceptedUnits.length > 0));
for (const r of sup.filter(r => r.measuredTest !== 'None.')) {
  const ids = [...r.measuredTest.matchAll(/\((\w+);/g)].map(m => m[1]);
  ok(`${r.name}: every marker it names exists in the lab reader with the same units`, ids.length > 0 && ids.every(id => B.marker(id) && r.acceptedUnits.every(u => ids.some(j => B.marker(j).units.includes(u)))), ids);
}

// Blood results for describe-only nutrients never produce a supplement card (unsupported pathways stay inactive).
const adult = { age: 30, flags: [], confirmedNone: true };
const sig = (id, band, side, extra = {}) => ({ id, name: id, band, side, value: 1, unit: '', date: '2026-12-01', at: Date.parse('2026-12-01'), ...extra });
for (const id of ['zinc', 'ca', 'phos', 'na', 'cl'])
  ok(`low ${id}: no supplement card from the blood result (describe only)`, SU.fromBloods([sig(id, 'out', 'low')], adult).filter(c => c.supplement).length === 0, SU.fromBloods([sig(id, 'out', 'low')], adult));
// Reconciliation: every marker that DOES produce a supplement card from a low blood result must say so in the register
// (17 Dec 2026: the register said "describe only" for folate and magnesium, and left the dose out for D and B12, while
// js/bloodsplan-ui.js suppCards showed a dose to a confirmed adult).
for (const r of sup) {
  const ids = [...r.measuredTest.matchAll(/\((\w+);/g)].map(m => m[1]).filter(id => SU.BLOOD_SUPPS[id]);
  for (const id of ids) {
    const card = SU.fromBloods([sig(id, 'out', 'low')], adult)[0];
    ok(`${r.name} (${id}): the register describes the blood-result supplement card the app shows`, !card?.supplement || (r.allowedAction.includes(SU.BLOOD_SUPPS[id].name) && r.allowedAction.includes(card.supplement.dose)), r.allowedAction);
  }
}
// Food first, dose inside the upper limit, restrictions and freshness on the supported ones.
const d = SU.fromBloods([sig('vitd', 'out', 'low')], adult)[0];
ok('low vitamin D: food first, then a dose no higher than the 4,000 IU upper limit', d && d.food.length > 0 && d.supplement && Math.max(...(d.supplement.dose.replace(/,/g, '').match(/\d+/g) || [0]).map(Number)) <= 4000, d);
ok('low vitamin D: a retest date is set', d && d.retestAt > Date.parse('2026-12-01'));
ok('the card names its sources', d && /NIH ODS/.test(d.src));
const preg = SU.fromBloods([sig('vitd', 'out', 'low')], { ...adult, lifeStage: true })[0];
ok('pregnancy, breastfeeding or trying: food only, no dose', preg && !preg.supplement && preg.restricted === true, preg);
const meds = SU.fromBloods([sig('vitd', 'out', 'low')], { age: 30, flags: ['meds'], confirmedNone: false })[0];
ok('a declared regular medicine: food only, no dose', meds && !meds.supplement && meds.restricted === true, meds);
const kid = SU.fromBloods([sig('vitd', 'out', 'low')], { age: 15, flags: [], confirmedNone: true })[0];
ok('under 18: food only, no dose', kid && !kid.supplement, kid);
const unconfirmed = SU.fromBloods([sig('vitd', 'out', 'low')], { age: 30, flags: [] })[0];
ok('nothing ticked is not "none": food only until confirmed', unconfirmed && !unconfirmed.supplement && unconfirmed.needsConfirm === true, unconfirmed);
const stale = SU.fromBloods([sig('vitd', 'out', 'low', { stale: true })], adult)[0];
ok('a result over a year old gives one retest card and no dose', stale && stale.kind === 'retest' && !stale.supplement && stale.food.length === 0, stale);
const iron = SU.fromBloods([sig('ferritin', 'out', 'low')], adult)[0];
ok('low ferritin: doctor only, the app never doses iron', iron && iron.kind === 'doctor' && !iron.supplement, iron);
const noRange = SU.fromBloods([sig('vitd', 'unknown', null)], adult);
ok('a result with no lab range gives no card', noRange.length === 0, noRange);
ok('in range: no card and no "maintenance" dose', SU.fromBloods([sig('vitd', 'within', null)], adult).length === 0);
// Interactions: two products adding up past the upper limit are flagged.
const cl = SU.clashes([{ name: 'Vitamin D3', dose: '4000 IU' }, { name: 'Multivitamin with vitamin D 1000 IU', dose: '1000 IU' }]);
ok('vitamin D from two products over 4,000 IU is flagged', JSON.stringify(cl).includes('above the adult upper limit'), cl);
ok('no commercial link is switched on', SU.supplementsCommercialLink === null);
console.log(fail ? `dept-supplements: ${fail} of ${pass + fail} FAILED` : `dept-supplements: all ${pass} pass`);
process.exit(fail ? 1 : 0);
