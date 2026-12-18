// Calorie-free mode (ledger 12): calorie numbers are taken out of text; everything else stays. Run: node tests/nocal.test.mjs
import { noKcal, on } from '../js/nocal.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const cases = [
  ['1,850 kcal · 120 g protein', '120 g protein'],
  ['Likely 1,600–1,900 kcal', ''],
  ['Training day: +250 kcal', 'Training day:'],
  ['Log it · 640 kcal', 'Log it'],
  ['Daal chawal, 1 plate (about 520 kcal)', 'Daal chawal, 1 plate'],
  ['2 roti, 1 katori daal', '2 roti, 1 katori daal'],
  ['Protein left 30 g. One tap:', 'Protein left 30 g. One tap:'],
];
for (const [a, b] of cases) ok(`"${a}" → "${b}"`, noKcal(a) === b, noKcal(a));
ok('off by default', !on({}) && !on({ prefs: {} }) && on({ prefs: { noCalories: true } }));
// 18 Dec 2026 (overnight UX audit): the sign-up "Hide calories" (profile.noCalories) turns the mode on too; once the
// Nutrition switch has been used (prefs.noCalories true or false), that latest choice wins.
ok('sign-up "Hide calories" turns it on', on({ profile: { noCalories: true } }));
ok('the Nutrition switch, unticked later, wins over the sign-up choice', !on({ profile: { noCalories: true }, prefs: { noCalories: false } }));
ok('the Nutrition switch on, sign-up off: on', on({ profile: { noCalories: false }, prefs: { noCalories: true } }));
console.log(fail ? `nocal: ${fail} of ${pass + fail} FAILED` : `nocal: all ${pass} pass`);
process.exit(fail ? 1 : 0);
