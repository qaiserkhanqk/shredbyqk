// Rehab shoulder raise (EXERCISES.rehabRaise): a full-range forward / side raise, kept separate from the gym raise so the
// gym raise's "stop at shoulder height" rule is untouched. Drives a synthetic person through the real rep engine.
// Run: node tests/rehabraise.test.mjs
import { readFileSync } from 'node:fs';
import { EXERCISES, REHAB_RAISE, rehabRaiseLine, RepEngine, allRules, needsLegs, standingFor } from '../js/exercises.js';
import { LIB, exFor } from '../js/library.js';
import { personalFor } from '../js/bodymap.js';
import { adaptExercises } from '../js/rehab-range.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

/* ---------- library and separation from the gym raise ---------- */
for (const id of ['shoulderFlexRaise', 'shoulderAbdRaise', 'shoulderScapRaise']) {
  check(`${id}: in the library as a rehab exercise on the rehab raise`, LIB[id]?.pattern === 'rehabRaise' && LIB[id]?.rehab === true);
  check(`${id}: camera-tracked, legs not needed`, !!exFor(id) && !needsLegs(exFor(id)));
}
check('forward raise is filmed side-on, side and scaption raises facing the camera', /side-on/i.test(LIB.shoulderFlexRaise.setup) && /facing/i.test(LIB.shoulderAbdRaise.setup) && /facing/i.test(LIB.shoulderScapRaise.setup));
check('gym lateral and front raises still use the gym raise', LIB.lateralRaise.pattern === 'raise' && LIB.frontRaise.pattern === 'raise');
const gymHigh = allRules(EXERCISES.raise).find(r => r.id === 'raise_high');
check('gym raise keeps its "stop at shoulder height" rule (above 110°)', !!gymHigh && gymHigh.test({ shoulder: 115 }) && !gymHigh.test({ shoulder: 105 }));
check('rehab raise has no "too high" rule', !allRules(EXERCISES.rehabRaise).some(r => /high/.test(r.id)));
check('rehab raise numbers are the tuned ones (12 Dec 2026)', Object.isFrozen(REHAB_RAISE) && REHAB_RAISE.relRise === 30 && REHAB_RAISE.relBack === 15 && REHAB_RAISE.low.shoulderFlexRaise === 120
  && REHAB_RAISE.low.shoulderAbdRaise === 140 && REHAB_RAISE.low.shoulderScapRaise === 90 && REHAB_RAISE.leanD === 10 && REHAB_RAISE.tiltD === 10 && REHAB_RAISE.personalMargin === 15);
check('checks that made the lab score worse are gone (elbow bend, hip sway)', !allRules(EXERCISES.rehabRaise).some(r => ['rr_elbow', 'rr_body'].includes(r.id)));
check('standing unless the name says seated', standingFor(exFor('shoulderFlexRaise')) && !standingFor({ ...exFor('shoulderFlexRaise'), name: 'Seated Shoulder Forward Raise (rehab)' }));

/* ---------- rules ---------- */
const rule = id => allRules(EXERCISES.rehabRaise).find(r => r.id === id);
const C = (libId, P = null, top = { shoulder: 10, torsoLean: 2, sideTilt: 1 }) => ({ ex: exFor(libId), P, top });
check('side raise: 150° is not short, 130° is', !rule('rr_low').test({ shoulder: 150 }, C('shoulderAbdRaise')) && rule('rr_low').test({ shoulder: 130 }, C('shoulderAbdRaise')));
check('forward raise: 125° is not short, 110° is', !rule('rr_low').test({ shoulder: 125 }, C('shoulderFlexRaise')) && rule('rr_low').test({ shoulder: 110 }, C('shoulderFlexRaise')));
check('scaption raise: 95° is not short, 80° is', !rule('rr_low').test({ shoulder: 95 }, C('shoulderScapRaise')) && rule('rr_low').test({ shoulder: 80 }, C('shoulderScapRaise')));
check('leaning 12° from the start of the rep with the arm up is cued; 6° is not; leaning with the arm down is not',
  rule('rr_lean').test({ shoulder: 90, torsoLean: 14 }, C('shoulderAbdRaise')) && !rule('rr_lean').test({ shoulder: 90, torsoLean: 8 }, C('shoulderAbdRaise')) && !rule('rr_lean').test({ shoulder: 20, torsoLean: 14 }, C('shoulderAbdRaise')));
check('a seated person who leans the same all through is not cued (change, not the lean itself)', !rule('rr_lean').test({ shoulder: 120, torsoLean: 25 }, C('shoulderFlexRaise', null, { shoulder: 10, torsoLean: 22, sideTilt: 0 })));
check('bending sideways 12° with the arm up is cued', rule('rr_tilt').test({ shoulder: 100, sideTilt: 13 }, C('shoulderAbdRaise')) && !rule('rr_tilt').test({ shoulder: 100, sideTilt: 6 }, C('shoulderAbdRaise')));
for (const r of allRules(EXERCISES.rehabRaise)) check(`${r.id}: has a cue, praise, reason and a "what went wrong" label`, !!(r.cue && r.yes && r.why && r.wrong));

/* ---------- personal line from the measured range ---------- */
const P95 = personalFor('rehabRaise', { ok: true, shoulderAbd: 95, shoulderFlex: 150 });
check('measured side range 95°: side-raise line is 80° (range less 15)', rehabRaiseLine(C('shoulderAbdRaise', P95)) === 80);
check('measured forward range 150°: the default 120° line stays (lower of the two)', rehabRaiseLine(C('shoulderFlexRaise', P95)) === 120);
check('no measured range: the default line', rehabRaiseLine(C('shoulderAbdRaise')) === 140);
check('with an 80° personal line, an 85° raise is not cued', !rule('rr_low').test({ shoulder: 85 }, C('shoulderAbdRaise', P95)));

/* ---------- plan follows the measured range ---------- */
const plan = [['shoulderFlexRaise', '2×10'], ['shoulderAbdRaise', '2×10']];
const lvl = (test, level) => ({ test, level, measured: true, value: level === 'limited' ? 80 : 130 });
const lim = adaptExercises(plan, [lvl('shoulderFlexion', 'limited'), lvl('shoulderAbduction', 'limited')]).list.map(r => r[0]);
check('limited range: forward raise → table slide, side raise → abduction isometric', lim.includes('tableSlide') && lim.includes('isoAbd') && !lim.includes('shoulderFlexRaise') && !lim.includes('shoulderAbdRaise'), lim.join(','));
const part = adaptExercises(plan, [lvl('shoulderFlexion', 'partial'), lvl('shoulderAbduction', 'partial')]).list;
check('partial range: both kept, "only as high as is comfortable"', part.every(([id, d]) => plan.some(([p]) => p === id) && /only as high as is comfortable/.test(d)), JSON.stringify(part));

/* ---------- real rep engine, synthetic person facing the camera ---------- */
// 33 landmarks, normalised screen units, y down. Both arms lift out to the side to `abd` degrees from hanging.
function person(abd, { lean = 0, elbowBend = 0 } = {}) {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 1 }));
  const set = (i, x, y) => { p[i] = { x, y, z: 0, v: 1 }; };
  const dx = Math.sin(lean * Math.PI / 180) * 0.25; // lean: shoulders shift sideways over the hips
  set(0, 0.5 + dx, 0.18); set(7, 0.47 + dx, 0.19); set(8, 0.53 + dx, 0.19);
  set(11, 0.43 + dx, 0.3); set(12, 0.57 + dx, 0.3); set(23, 0.45, 0.55); set(24, 0.55, 0.55);
  set(25, 0.45, 0.75); set(26, 0.55, 0.75); set(27, 0.45, 0.95); set(28, 0.55, 0.95);
  for (const [sh, el, wr, sgn] of [[11, 13, 15, -1], [12, 14, 16, 1]]) {
    const a = abd * Math.PI / 180, ux = sgn * Math.sin(a), uy = Math.cos(a);
    const e = { x: p[sh].x + ux * 0.13, y: p[sh].y + uy * 0.13 };
    const fb = (abd - elbowBend) * Math.PI / 180, fx = sgn * Math.sin(fb), fy = Math.cos(fb);
    set(el, e.x, e.y); set(wr, e.x + fx * 0.12, e.y + fy * 0.12);
  }
  return p;
}
function runSet(libId, peaks, opts) {
  const ex = exFor(libId), eng = new RepEngine(ex, 'front'), reps = [];
  let t = 0; const step = 1000 / 30;
  const feed = abd => { const m = ex.metrics(person(abd, opts), 'front'); for (const ev of eng.update(m, t)) if (ev.type === 'rep') reps.push(ev.faults.map(f => f.id)); t += step; };
  for (let i = 0; i < 40; i++) feed(5); // steady start position
  for (const peak of peaks) { for (let k = 0; k <= 45; k++) feed(5 + (peak - 5) * Math.sin(Math.PI * k / 45)); for (let i = 0; i < 15; i++) feed(5); }
  return { eng, reps };
}
const full = runSet('shoulderAbdRaise', [160, 160, 160]);
check('rehab side raise to 160°: 3 reps counted', full.eng.reps === 3, `${full.eng.reps}`);
check('rehab side raise to 160°: no faults', full.reps.every(r => r.length === 0), JSON.stringify(full.reps));
const gym = runSet('lateralRaise', [160, 160, 160]);
check('the same 160° raise as a gym lateral raise is still flagged "too high"', gym.reps.length === 3 && gym.reps.every(r => r.includes('raise_high')), JSON.stringify(gym.reps));
const small = runSet('shoulderAbdRaise', [45, 45, 45]);
check('a small-range rehab raise (about 40° up from rest) still counts', small.eng.reps === 3, `${small.eng.reps}`);
check('the gym lateral raise still needs its own height to count', runSet('lateralRaise', [45, 45]).eng.reps === 0);
const shortR = runSet('shoulderAbdRaise', [82, 82]);
check('rehab side raise to about 80°: counted and cued "a little higher"', shortR.eng.reps === 2 && shortR.reps.every(r => r.includes('rr_low')), JSON.stringify(shortR.reps));

/* ---------- documented as pending physio sign-off ---------- */
const doc = readFileSync(new URL('../docs/rehab-range-rules.md', import.meta.url), 'utf8');
const sec = doc.slice(doc.indexOf('## 7. Rehab shoulder raise'));
check('docs: rehab raise section exists', doc.includes('## 7. Rehab shoulder raise'));
const nums = [REHAB_RAISE.relRise, REHAB_RAISE.relBack, ...Object.values(REHAB_RAISE.low), REHAB_RAISE.leanD, REHAB_RAISE.tiltD, REHAB_RAISE.personalMargin, REHAB_RAISE.armUpD];
check('docs: every rehab raise number listed with [J]', nums.every(n => new RegExp(`\\b${n}° \\[J\\]`).test(sec)), nums.filter(n => !new RegExp(`\\b${n}° \\[J\\]`).test(sec)).join(','));

console.log(fails ? `${fails} FAILED` : 'rehabraise: all pass');
process.exit(fails ? 1 : 0);
