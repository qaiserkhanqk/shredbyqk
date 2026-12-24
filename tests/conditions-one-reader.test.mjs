// 24 Dec 2026 (integration review): a condition declared in the health question must reach every department that
// changes what it says for it. Before this, four readers went around js/health-profile.js and Digestion read a list
// that nothing wrote.
import { healthFlagsOf, healthFlagMap, CONDITIONS } from '../js/health-profile.js';
import { gutContext } from '../js/gut.js';
import { context as gutScreen } from '../js/gutguide.js';
import { electrolytes } from '../js/hydration.js';
import { declaredFlags } from '../js/supplements.js';
import fs from 'node:fs';

let fail = 0; const check = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + d}`); if (!c) fail++; };
const signUp = flags => ({ profile: { healthFlags: flags } });

check('a digestive condition can be declared in the health question', CONDITIONS.some(c => c.id === 'gut' && c.under === 'other'));
check('declared digestive condition reaches Digestion', gutContext(signUp(['gut'])).gutCondition === true);
check('…and the Digestion screen shows the doctor-first banner', !!gutScreen(signUp(['gut'])).banner);
check('declared liver condition reaches Digestion', gutContext(signUp(['liver'])).gutCondition === true);
check('nothing declared: no gut condition, no medicine', gutContext(signUp([])).gutCondition === false && gutContext(signUp([])).medicine === false);
check('a declared medicine reaches Digestion (flag, tick or own words)', gutContext(signUp(['insulin'])).medicine && gutContext({ profile: { health: { bpMeds: true } } }).medicine && gutContext({ profile: { meds: 'metformin' } }).medicine);
check('the older lists are still honoured', gutContext({ profile: { conditions: ['Coeliac'] } }).gutCondition === true);

for (const id of ['kidney', 'heart', 'bp', 'cardiac'])
  check(`sport advice: ${id} declared at sign-up blocks salt drinks`, electrolytes({ mins: 150, hot: true, flags: healthFlagMap(signUp([id])) }).blocked === true);
check('sport advice: blood-pressure medicine ticked in settings still blocks', electrolytes({ mins: 150, hot: true, flags: healthFlagMap({ profile: { health: { bpMeds: true } } }) }).blocked === true);
check('sport advice: nothing declared is not blocked', !electrolytes({ mins: 150, hot: true, flags: healthFlagMap(signUp([])) }).blocked);

check('supplements: a medicine in the person\'s own words counts as regular medicine', declaredFlags({ profile: { meds: 'levothyroxine' } }).includes('meds'));
check('supplements: sign-up flags still arrive', declaredFlags(signUp(['kidney'])).includes('kidney'));
check('supplements: a written "no" is not a declaration', !declaredFlags({ profile: { health: { bpMeds: 'no' } } }).length, JSON.stringify(declaredFlags({ profile: { health: { bpMeds: 'no' } } })));

// No department may read the raw stores for a decision. (js/food.js lists ticked medicine names for the clash check; that is a list of names, not a condition test.)
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
check('sport advice in js/app.js passes the shared flags', !/flags: S\.profile\.health/.test(app) && (app.match(/flags: healthFlagMap\(S\)/g) || []).length === 3);
check('training prescriptions read clearance through the shared reader', /hasFlag\(S, 'exerciseCleared'\)/.test(fs.readFileSync(new URL('../js/train-rx.js', import.meta.url), 'utf8')));
check('healthFlagsOf is still the only union', healthFlagsOf(signUp(['gut'])).has('gut'));
console.log(fail ? `${fail} FAILED` : 'conditions-one-reader: all pass'); process.exit(fail ? 1 : 0);
