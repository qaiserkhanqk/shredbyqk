// Supplements against declared medicines (ledger 17, 12 Dec 2026): well-documented pairs only, a plain "no information"
// line for anything unknown when the person takes a regular medicine, never a block or a "stop your medicine".
// Run: node tests/supp-meds.test.mjs
import * as SUPP from '../js/supplements.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const ids = (mine, ctx) => SUPP.clashes(mine, ctx).map(x => x.id);
const iron = { name: 'Iron (ferrous sulfate)', dose: '65 mg' }, cal = { name: 'Calcium carbonate', dose: '500 mg' }, mag = { name: 'Magnesium glycinate', dose: '200 mg' };
ok('thyroid medicine + iron: 4 hours apart warning', ids([iron], { meds: ['thyroidMeds'] }).includes('medThyroid'));
ok('…names each product', /Iron \(ferrous sulfate\), Magnesium glycinate/.test(SUPP.clashes([iron, mag], { meds: ['thyroidMeds'] }).find(x => x.id === 'medThyroid').text));
ok('no thyroid medicine: no thyroid warning', !ids([iron, cal], {}).includes('medThyroid'));
ok('thyroid medicine + a multivitamin: warned', ids([{ name: 'Centrum multivitamin' }], { meds: ['thyroidMeds'] }).includes('medThyroid'));
ok('thyroid medicine + biotin: test-reading note (no test due)', ids([{ name: 'Biotin 5000 mcg' }], { meds: ['thyroidMeds'] }).includes('medBiotin'));
ok('…not twice when a test is due (the existing biotin line covers it)', !ids([{ name: 'Biotin' }], { meds: ['thyroidMeds'], testSoon: { tsh: true } }).includes('medBiotin'));
ok('blood-pressure medicine + potassium: warned', ids([{ name: 'Potassium citrate' }], { meds: ['bpMeds'] }).includes('medPotassium'));
ok('potassium without a BP medicine: no BP line', !ids([{ name: 'Potassium citrate' }], {}).includes('medPotassium'));
ok('diabetes medicine + berberine or karela: warned', ids([{ name: 'Berberine' }, { name: 'Karela capsules' }], { meds: ['diabetesMeds'] }).includes('medSugar'));
ok('regular medicine + an unknown product: "no interaction information"', ids([{ name: 'Moringa powder' }], { flags: ['meds'] }).includes('medUnknown'));
ok('…not for a known one', !ids([{ name: 'Vitamin D3 1000 IU' }], { flags: ['meds'] }).includes('medUnknown'));
ok('no medicine declared: no medicine lines at all', !SUPP.clashes([iron, { name: 'Moringa' }, { name: 'Berberine' }], {}).some(x => x.id.startsWith('med')));
const all = SUPP.clashes([iron, mag, { name: 'Potassium' }, { name: 'Berberine' }, { name: 'Moringa' }], { meds: ['thyroidMeds', 'bpMeds', 'diabetesMeds'] }).map(x => x.text).join(' ');
ok('wording: never "stop your medicine", never a dose, never diagnose/treat/cure', !/stop (taking )?your (thyroid|blood|diabetes)? ?medicine|\bmg\b|diagnos|treat|cure/i.test(all), all);
console.log(fail ? `supp-meds: ${fail} of ${pass + fail} FAILED` : `supp-meds: all ${pass} pass`);
process.exit(fail ? 1 : 0);
