// js/health-profile.js: the one reader of declared conditions and medicines. Run: node tests/health-profile.test.mjs
import { healthFlagsOf, hasFlag, CONDITIONS } from '../js/health-profile.js';
let fails = 0; const ok = (n, c, got) => { if (!c) { fails++; console.log(`FAIL ${n}${got !== undefined ? ' — ' + JSON.stringify(got) : ''}`); } else console.log(`ok   ${n}`); };
ok('nothing declared → an empty set (not "no condition")', healthFlagsOf({}).size === 0 && healthFlagsOf(null).size === 0);
const S = { profile: { healthFlags: ['kidney', 'pcos'], health: { thyroidMeds: true, bpMeds: false, pregnant: 'no' }, meds: ['metformin'] }, food: { supp: { flags: ['veg', 'kidney'] } } };
const f = healthFlagsOf(S);
ok('union of the four places', ['kidney', 'pmos', 'thyroidMeds', 'meds', 'veg'].every(x => f.has(x)), [...f]);
ok('false and "no" answers are not flags', !f.has('bpMeds') && !f.has('pregnant'));
ok('the old spelling pcos reads as pmos', hasFlag(S, 'pcos') && hasFlag(S, 'pmos'));
ok('an empty medicines list is not a flag', !hasFlag({ profile: { meds: ['', ' '] } }, 'meds') && !hasFlag({ profile: { meds: '' } }, 'meds'));
ok('a medicines note counts', hasFlag({ profile: { meds: 'thyroxine' } }, 'meds'));
ok('every condition has an id, a label and plain words', CONDITIONS.every(c => c.id && c.label && (c.about || c.plain)) /* 23 Dec 2026: the merged shared file names the plain line `about` */ && new Set(CONDITIONS.map(c => c.id)).size === CONDITIONS.length);
ok('nothing is inferred: bloods and photos add no flag', healthFlagsOf({ longevity: { bloods: [{ id: 'tsh', si: 12 }] }, skinCheck: { checks: [{}] } }).size === 0);
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
