// 15 Dec 2026 (QK + 100k study): strong lifters move up fast enough, and a fine workout never lowers the reps.
import * as P from '../js/progression.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const DAY = 864e5, T0 = Date.UTC(2026, 8, 1);
const BP = { id: 'benchPress', equipment: 'Barbell', pattern: 'bench' }, CURL = { id: 'curl', equipment: 'Dumbbells', pattern: 'curl' };
const day = (ex, d, kg, reps, rirs = [], o = {}) => (Array.isArray(reps) ? reps : [reps, reps, reps]).map((r, i) => ({ ex, at: T0 + d * DAY + i * 6e4, kg, reps: r, rir: rirs[i], target: o.target ?? 8, planSets: 3 }));

// 1. Bench 60 kg × 8, "easy" (4 left) on the first and last set: one 2.5 kg step is far too slow.
let r = P.nextFor(BP, day('benchPress', 0, 60, 8, [4, undefined, 4]));
check('easy sets jump more than one step', r.kg > 62.5 && r.kg <= 72, JSON.stringify(r));
check('says why in plain words', /reps left/.test(r.why) && /too light/.test(r.why), r.why);
// 2. Same, but "good" (2.5): one step only. 31 Dec 2026: a "hard" set (about one rep left) used to add a step too. QK: "hold the
// weight when only one rep was left" (tests/hard-set-holds.test.mjs).
r = P.nextFor(BP, day('benchPress', 0, 60, 8, [2.5, undefined, 2.5]));
check('good sets add one step', r.kg === 62.5, JSON.stringify(r));
r = P.nextFor(BP, day('benchPress', 0, 60, 8, [2.5, undefined, 1]));
check('a hard set holds the weight', r.kg === 60 && r.action === 'same', JSON.stringify(r));
// 3. 15 reps on an 8-rep target, no rating: the reps alone show it was light.
r = P.nextFor(BP, day('benchPress', 0, 60, 15));
check('15 reps on an 8 target jumps', r.kg > 62.5 && r.kg <= 72, JSON.stringify(r));
// 4. Beginners: never more than 10%.
r = P.nextFor(BP, day('benchPress', 0, 60, 12, [4, 4, 4]), { beginner: true });
check('beginner jump capped at 10%', r.kg <= 66 + 1e-9 && r.kg > 60, JSON.stringify(r));
// 4b. Audit (15 Dec 2026, v257): one ordinary step broke the beginner cap on light loads (10 → 12.5, 15 → 17.5, 20 → 22.5).
// The cap applies to the FINAL recommendation, after rounding and equipment.
for (const kg of [10, 15, 20, 25, 30, 60]) {
  const x = P.nextFor(BP, day('benchPress', 0, kg, 12, [4, 4, 4]), { beginner: true });
  check('beginner final cap at ' + kg, x.kg <= kg * 1.1 + 1e-9, JSON.stringify(x));
}
// 4c. The same cap with micro plates, a small dumbbell in a rep range, pounds and a light week.
{ const x = P.nextFor(BP, day('benchPress', 0, 10, 12, [4, 4, 4]), { beginner: true, micro: true });
  check('beginner + micro plates: small jump inside 10%', x.kg > 10 && x.kg <= 11 + 1e-9, JSON.stringify(x)); }
{ const x = P.nextFor(CURL, day('curl', 0, 5, 12, [4, 4, 4], { target: 12 }), { beginner: true, scheme: { lo: 8, hi: 12, sets: 3 } });
  check('beginner 5 kg dumbbell at top of range: no 7.5 kg jump', x.kg <= 5.5 + 1e-9, JSON.stringify(x));
  check('…reps stay inside the 8–12 range', x.reps >= 8 && x.reps <= 12, JSON.stringify(x)); }
{ const x = P.nextFor(BP, day('benchPress', 0, 45, 12, [4, 4, 4]), { beginner: true, unit: 'lb' });
  check('beginner in pounds capped at 10%', x.kg <= 45 * 1.1 + 1e-9, JSON.stringify(x)); }
{ const x = P.nextFor(BP, day('benchPress', 0, 20, 12, [4, 4, 4]), { beginner: true, light: true });
  check('beginner light week never goes up', x.kg <= 20, JSON.stringify(x)); }
// 5. Under 18: still at most 10%, whatever the answers.
r = P.nextFor(BP, day('benchPress', 0, 60, 12, [4, 4, 4]), { youth: true });
check('under 18 capped at 10%', r.kg <= 66 + 1e-9, JSON.stringify(r));
// 6. A max-effort last set (0 left) never jumps.
r = P.nextFor(BP, day('benchPress', 0, 60, 8, [4, 4, 0]));
check('max last set: no jump', r.kg <= 62.5, JSON.stringify(r));

// 7. QK's case: curls 12, 12 and a hard 9 at the same weight. The next target stays 12 on every set, not 10.
const sc = { lo: 8, hi: 12, sets: 3 };
r = P.nextFor(CURL, day('curl', 0, 12, [12, 12, 9], [], { target: 12 }), { scheme: sc });
check('hard last set keeps the 12-rep target', r.kg === 12 && r.reps === 12, JSON.stringify(r));
// 8. Target 10 reached on every set: up by one rep, never down.
r = P.nextFor(CURL, day('curl', 0, 12, 10, [], { target: 10 }), { scheme: sc });
check('target reached: one more rep', r.reps === 11, JSON.stringify(r));
// 9. Form flagged by the camera: same weight, same target (no cut).
const formSets = day('curl', 0, 12, 10, [], { target: 10 }).map(s => ({ ...s, good: 5 }));
r = P.nextFor(CURL, formSets, { scheme: sc });
check('form slip keeps the target, does not cut it', r.reps === 10 && r.kg === 12, JSON.stringify(r));
// 10. Top of the range with 4+ left: a real jump, back to the bottom of the range.
r = P.nextFor(CURL, day('curl', 0, 12, 12, [4, undefined, 4], { target: 12 }), { scheme: sc });
check('top of range and easy: bigger jump', r.kg > 13 && r.reps === 8, JSON.stringify(r));

console.log(fail ? `${fail} failed` : 'ALL PASS');
process.exit(fail ? 1 : 0);
