// 13 Dec 2026 review (training.md): regressions for the training safety gates. Run: node tests/review-training.test.mjs
import { LIB } from '../js/library.js';
import * as P from '../js/progression.js';
import { moveFor } from '../js/classes.js';
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + extra}`); if (!ok) fails++; };
const at = Date.UTC(2026, 0, 1, 12), day = 864e5;
const set = (kg, i) => ({ kg, ex: 'goodMorning', at: at + i * day, reps: 8, target: 8, good: 8, rir: 2 });
const hist = [set(30, 0), set(20, 2)], opts = { scheme: { lo: 8, hi: 8, sets: 3 }, youth: true };
// T01: an under-18's weight never goes more than 10% above the last weight, whatever the programme's % wave says.
const plain = P.nextFor(LIB.goodMorning, hist, opts).kg, wave = P.nextFor(LIB.goodMorning, hist, { ...opts, pct: 0.9 }).kg;
check('T01 youth: no % option stays within 10% of the last 20 kg', plain <= 22, plain);
check('T01 youth: week-3 90% option also stays within 10% (was 30 kg)', wave <= 22, wave);
check('T01 adult: the 90% option still works for adults', P.nextFor(LIB.goodMorning, hist, { scheme: opts.scheme, pct: 0.9 }).kg > 22);
// T04: seated plans respect pain.
const seat = (id, pain) => moveFor(id, { seated: true, pain });
check('T04 seated + shoulder pain: push-up is not an overhead press', !['seatedPress', 'seatedFly', 'seatedPunches'].includes(seat('pushUps', ['shoulder'])), seat('pushUps', ['shoulder']));
check('T04 seated + knee pain: lunge is not a leg extension', seat('lunges', ['knee']) !== 'seatedLegExt', seat('lunges', ['knee']));
check('T04 seated, no pain: unchanged chair versions', seat('pushUps', []) === 'seatedPress' && seat('lunges', []) === 'seatedLegExt');
check('T04 seated + shoulder and knee pain: high knees spares both', !['seatedMarch', 'seatedPunches', 'seatedJacks'].includes(seat('highKnees', ['shoulder', 'knee'])), seat('highKnees', ['shoulder', 'knee']));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
