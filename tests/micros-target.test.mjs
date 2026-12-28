// A member's own target from her doctor or dietitian (js/micros-target.js), five-star roadmap batch 4, second round,
// 25 Dec 2026. Switch microsDoctorTargets, off by default.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros-target.test.mjs
// The rules pinned here: the app never changes or suggests the figure; a likely typing slip and a figure above an
// adult upper level are refused with a reason; with the switch off a saved target changes nothing.
import { readFileSync } from 'node:fs';
import * as M from '../js/micros.js';
import * as T from '../js/micros-target.js';
import * as G from '../js/micros-gap.js';
import { UPPER } from '../js/micro-notes.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
const woman = { age: 28, sex: 'female' }, ref = M.referenceFor(woman);

check('the switch ships ON for everyone, and one phone can still turn it off', LAUNCH_FLAGS.microsDoctorTargets === true && launchFlag('microsDoctorTargets', mem()) === true && launchFlag('microsDoctorTargets', mem({ [LAUNCH_KEY]: '{"microsDoctorTargets":false}' })) === false); // 26 Dec 2026, deliberate: QK turned this on for clients
{ const ui = readFileSync(new URL('../js/micros-ui.js', import.meta.url), 'utf8');
  check('the card offers the field, and uses a saved target, only when the switch is on', /if \(!flag\('microsDoctorTargets'\) \|\| !reference\?\.ref \|\| !A\.setTarget\) return '';/.test(ui) && /if \(flag\('microsDoctorTargets'\)\) \{ try \{ reference = MTG\.withTargets\(/.test(ui) && /e\.preventDefault\(\); if \(!flag\('microsDoctorTargets'\)\) return;/.test(ui)); }

/* ---------- which typed figures are taken ---------- */
check('iron 27 mg for a woman whose general amount is 18 mg: taken as typed', (c => c.ok && c.value === 27)(T.checkTarget('fe', '27', ref, woman)));
check('a decimal comma is read as a decimal point', T.checkTarget('b12', '2,6', ref, woman).value === 2.6 && T.checkTarget('b12', ' 2.6 ', ref, woman).value === 2.6);
check('nothing, zero, a negative and a word are refused, with the unit named', ['', '0', '-5', 'lots', null, undefined].every(v => (c => !c.ok && /in mg, as a number above 0/.test(c.why))(T.checkTarget('fe', v, ref, woman))));
check('a likely typing slip is refused: over ten times the general amount, or under a tenth', (c => !c.ok && /long way from the general amount of 18 mg/.test(c.why) && /unit \(mg\)/.test(c.why))(T.checkTarget('fe', '1800', ref, woman)) && !T.checkTarget('fe', '1.7', ref, woman).ok && T.checkTarget('fe', '1.8', ref, woman).ok && T.TARGET_SLIP === 10);
check('the wrong unit for vitamin B12 (2,400 for 2.4 µg) is caught the same way', !T.checkTarget('b12', '2400', ref, woman).ok);
check('above the adult upper level the app holds: refused, with the level', (c => !c.ok && /above the upper level of 40 mg a day/.test(c.why) && /Check the figure with your doctor/.test(c.why))(T.checkTarget('fe', '45', ref, woman)) && T.checkTarget('fe', '40', ref, woman).ok && UPPER.fe.ul === 40);
check('calcium from age 51 uses the lower upper level (2,000 mg)', !T.checkTarget('ca', '2200', M.referenceFor({ age: 60, sex: 'female' }), { age: 60, sex: 'female' }).ok && T.checkTarget('ca', '2200', ref, woman).ok);
check('under 18 the app holds no upper level: only the typing-slip rule applies', T.checkTarget('zn', '30', M.referenceFor({ age: 16, sex: 'male' }), { age: 16, sex: 'male' }).ok && !T.checkTarget('zn', '30', ref, woman).ok);
check('under 14 there are no reference amounts, so no target is taken', (c => !c.ok && /no reference amount/.test(c.why))(T.checkTarget('fe', '10', M.referenceFor({ age: 12 }), { age: 12 })));
check('an unknown nutrient is refused', !T.checkTarget('na', '1500', ref, woman).ok && !T.checkTarget('nope', '5', ref, woman).ok);
check('the app never rounds a figure towards its own amount', T.checkTarget('fe', '17.99', ref, woman).value === 17.99);

/* ---------- the reference amounts with her targets ---------- */
const mine = T.withTargets(ref, { fe: { v: 27, at: 1 }, ca: { v: 1200, at: 1 } }, woman);
check('her targets replace the general amounts for those rows only', mine.ref.fe === 27 && mine.ref.ca === 1200 && mine.ref.zn === ref.ref.zn && mine.own.fe && mine.own.ca && !mine.own.zn && mine.general.fe === 18);
check('the general amounts themselves are not changed', ref.ref.fe === 18 && ref.ref.ca === 1000 && !('own' in ref));
check('a saved figure that no longer passes the check is ignored, never shown', (r => r.ref.fe === 18 && !r.own)(T.withTargets(ref, { fe: { v: 1800 } }, woman)) && T.withTargets(ref, {}, woman) === ref && T.withTargets(ref, null, woman) === ref);
check('no reference amounts (under 14): targets do nothing', (r => r.ref === null)(T.withTargets(M.referenceFor({ age: 12 }), { fe: { v: 10 } }, { age: 12 })));
{ const res = { n: Object.fromEntries(M.NUTRIENTS.map(nu => [nu.key, { amount: nu.key === 'fe' ? 13.5 : 1, share: 1, shown: true }])) };
  const general = M.rows(res, ref).find(r => r.key === 'fe'), own = M.rows(res, mine).find(r => r.key === 'fe');
  check('the row is measured against her target and marked as hers', general.pct === 75 && !general.own && own.pct === 50 && own.own === true && own.ref === 27 && /13\.5 mg of 27 mg/.test(own.text), own);
  check('a row the food cannot be read for is marked too, so the field shows her figure', M.rows({ n: { fe: { amount: 0, share: 0.2, shown: false } } }, mine).find(r => r.key === 'fe').own === true); }
check('the line under the row names both figures', T.ownLine('fe', mine) === 'Measured against the target you entered from your doctor or dietitian. The general amount is 18 mg.' && T.ownLine('zn', mine) === '' && T.ownLine('fe', ref) === '');
{ const week = { enough: true, days: 4, n: Object.fromEntries(M.NUTRIENTS.map(nu => [nu.key, { amount: ref.ref[nu.key], share: 1, shown: true }])) };
  check('the "under the reference amount" rule follows her target: 18 mg of iron is under a 27 mg target, not under 18', G.gaps(week, ref).length === 0 && G.gaps(week, mine).some(g => g.key === 'fe' && g.ref === 27)); }
check('the wording: hers and her doctor\'s, never the app\'s advice', /doctor or dietitian/.test(T.TARGET_ASK) && /does not check or approve/.test(T.TARGET_NOTE) && !/\baccura|validat|diagnos|\btreat|\bcure|recommend|should take|supplement you/i.test([T.TARGET_ASK, T.TARGET_NOTE, T.ownLine('fe', mine)].join(' ')));

console.log(fails ? `\n${fails} FAILED (${n})` : `\nALL PASS (${n})`);
process.exit(fails ? 1 : 0);
