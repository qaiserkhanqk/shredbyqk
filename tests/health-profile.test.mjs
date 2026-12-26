// The shared health profile (js/health-profile.js), 23 Dec 2026: one reader for declared conditions and medicines.
// Synthetic data only. Run: node tests/health-profile.test.mjs
import fs from 'node:fs';
import { healthFlagsOf, hasFlag, CONDITIONS, CONDITION_IDS, conditionOf } from '../js/health-profile.js';
import { FLAGS } from '../js/supplements.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const list = S => [...healthFlagsOf(S)].sort().join();

ok('nothing declared: an empty set', healthFlagsOf({}).size === 0 && healthFlagsOf(null).size === 0 && healthFlagsOf({ profile: {}, food: { supp: {} } }).size === 0);
ok('profile.healthFlags is read', list({ profile: { healthFlags: ['diabetes', 'kidney'] } }) === 'diabetes,kidney');
ok('food supplement ticks are read', list({ food: { supp: { flags: ['thyroid', 'veg'] } } }) === 'thyroid,veg');
// 26 Dec 2026 (launch audit J03): a blood pressure medicine is a regular medicine, so 'meds' is read with it; before, the
// supplement doses stayed on beside it.
ok('Home "Anything we should know?" ticks are read (true ones only)', list({ profile: { health: { bpMeds: true, betaBlockers: false, pregnant: true } } }) === 'bpMeds,meds,pregnant');
ok('medicines text adds the meds flag', hasFlag({ profile: { meds: 'metformin' } }, 'meds') && !hasFlag({ profile: { meds: '   ' } }, 'meds') && hasFlag({ profile: { meds: ['', 'ramipril'] } }, 'meds'));
ok('the union of all four, no duplicates', list({ profile: { healthFlags: ['heart', 'bp'], health: { thyroidMeds: true }, meds: 'x' }, food: { supp: { flags: ['heart', 'kidney'] } } }) === 'bp,heart,kidney,meds,thyroidMeds');
ok('pcos is read as pmos (2026 rename)', hasFlag({ profile: { healthFlags: ['pcos'] } }, 'pmos') && hasFlag({ food: { supp: { flags: ['pmos'] } } }, 'pcos'));
ok('nothing else is read: confirmedNone, pain, limitation and answers are not flags', healthFlagsOf({ profile: { healthConfirmedNone: true, pain: ['knee'], limitation: { area: 'Knee' }, pregnant: true, exSafety: { exertional: true } }, food: { supp: { confirmedNone: true } } }).size === 0);
ok('pure: the state is not changed', (() => { const S = { profile: { healthFlags: ['pcos'] }, food: { supp: { flags: ['kidney'] } } }, before = JSON.stringify(S); healthFlagsOf(S); hasFlag(S, 'kidney'); return JSON.stringify(S) === before; })());

ok('CONDITIONS: id, label and a plain description each', CONDITIONS.every(c => c.id && c.label && c.about && /\.$/.test(c.about)));
ok('CONDITIONS ids are unique', new Set(CONDITION_IDS).size === CONDITION_IDS.length);
for (const id of ['diabetes', 'bp', 'cardiac', 'kidney', 'thyroid', 'pmos', 'asthma', 'anaemia', 'joint', 'pregnant', 'other']) ok(`the sign-up question offers ${id}`, CONDITIONS.some(c => c.id === id && c.ask));
ok('existing condition ids are reused, not renamed', ['kidney', 'thyroid', 'liver', 'heart', 'pmos', 'pregnant', 'meds'].every(id => FLAGS.some(f => f.id === id) && CONDITION_IDS.includes(id)));
ok('conditionOf finds by id and by the old PCOS id', conditionOf('pcos')?.id === 'pmos' && conditionOf('nope') === undefined);
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
ok('no banned words in labels or descriptions', CONDITIONS.every(c => !BANNED.test(c.label + ' ' + c.about)), CONDITIONS.find(c => BANNED.test(c.label + ' ' + c.about)));
ok('the module has no DOM, storage or clock', !/document\.|localStorage|Date\.now|window\./.test(fs.readFileSync(new URL('../js/health-profile.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')));

// 23 Dec 2026 (merge): a stored written no must never read as a declared condition.
ok('a stored "no" or false answer is not a flag', list({ profile: { health: { bpMeds: false, pregnant: 'no', thyroidMeds: 'false' } } }) === '');
console.log(fail ? `health-profile: ${fail} of ${pass + fail} FAILED` : `health-profile: all ${pass} pass`);
process.exit(fail ? 1 : 0);
