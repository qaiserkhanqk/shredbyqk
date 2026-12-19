// Knee cave judged against the person's own feet and first reps (js/kneecave.js), wired into the squat and lunge rules.
// Synthetic people only (tools/eval-kneecave.mjs): these numbers need QK's real front-view clips to confirm them.
import * as K from '../js/kneecave.js';
import { EXERCISES, allRules } from '../js/exercises.js';
import { evaluate, summarise } from '../tools/eval-kneecave.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

// A front-on standing pose: hips 23/24, knees 25/26, ankles 27/28, heels 29/30, toes 31/32 (screen y grows downwards).
function pose({ kneeInL = 0, kneeInR = 0, toeOut = 0, bend = 0 } = {}) {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 1 }));
  const L = 0.42, R = 0.58, shin = 0.2, kneeY = 0.7 + bend * 0.05;
  Object.assign(p[23], { x: 0.45, y: 0.5 }); Object.assign(p[24], { x: 0.55, y: 0.5 });
  Object.assign(p[27], { x: L, y: 0.9 }); Object.assign(p[28], { x: R, y: 0.9 });
  Object.assign(p[29], { x: L, y: 0.91 }); Object.assign(p[30], { x: R, y: 0.91 });
  Object.assign(p[31], { x: L - toeOut, y: 0.93 }); Object.assign(p[32], { x: R + toeOut, y: 0.93 });
  Object.assign(p[25], { x: L + kneeInL * shin, y: kneeY }); Object.assign(p[26], { x: R - kneeInR * shin, y: kneeY });
  return p;
}
const ref = { ...K.standRef(pose()), turn: 5 };
check('standing reference reads each shin and toe', ref.kcShinL > 0.19 && ref.kcShinR > 0.19 && Number.isFinite(ref.kcToeL));
check('knees over the feet read about 0', Math.abs(K.kneeIn(pose(), ref).max) < 0.02, JSON.stringify(K.kneeIn(pose(), ref)));
check('a knee moving inwards reads positive', K.kneeIn(pose({ kneeInL: 0.2 }), ref).L > 0.15);
check('a knee pushed out reads negative', K.kneeIn(pose({ kneeInR: -0.2 }), ref).R < -0.15);
check('median over frames ignores one jittery frame', K.kneeInNear([pose(), pose(), pose({ kneeInL: 0.5 })], ref) < 0.02);
check('past the fixed line is flagged', K.caved(K.KNEE_IN_MAX + 0.01, null) && !K.caved(K.KNEE_IN_MAX - 0.01, null));
check('a drop past the person\'s own first reps is flagged', K.caved(0.09, 0.0) && !K.caved(0.05, 0.0));
check('own reference is capped, so a set that caves from rep 1 is still caught',
  K.ownRef([{ bottom: { kcIn: 0.3 }, ascent: { kcIn: 0.3 } }]) <= K.KNEE_IN_MAX - K.KNEE_IN_DROP);
check('square on and three-quarter count as facing; side-on does not',
  K.facing({}, { turn: 0 }) && K.facing({}, { turn: 45 }) && !K.facing({}, { turn: 85 }));

// The rules.
const sq = EXERCISES.squat.bottom.find(r => r.id === 'sq_valgus');
const lu = allRules(EXERCISES.lunge).find(r => r.id === 'lu_valgus');
check('squat knee-cave rule is no longer front-view only (the turn decides)', sq && !sq.view);
check('squat cue is coaching language', /drifting in/i.test(sq.cue) && /over your toes/i.test(sq.cue));
check('lunge has a front-knee cave rule, a screening check', lu && lu.screen && lu.wrong && /over your toes/i.test(lu.cue));
check('no diagnosis or accuracy words in the new text', ![sq, lu].some(r => /\b(diagnos|treat|cure|prevent|accurate|validated|injur)/i.test(r.cue + r.why + r.yes)));
const snap = (p, turn) => ({ px: p, pxNear: [p], turn });
const ctx = (turn, bottomPose) => ({ base: { ...K.standRef(pose()), turn, kneeGap: 0.16, ankleGap: 0.16 }, ascent: snap(bottomPose, turn), history: [] });
const caving = pose({ kneeInL: 0.3, kneeInR: 0.3, bend: 1 });
check('squat rule fires on clear cave facing the camera', sq.test({ ...snap(caving, 5), kneeGap: 0.04, ankleGap: 0.16 }, ctx(5, caving)));
check('squat rule says nothing side-on', !sq.test({ ...snap(caving, 88), kneeGap: 0.04, ankleGap: 0.16 }, ctx(88, caving)));

// Synthetic people with different stances, toe-out and knee tracking (quick grid).
const S = summarise(evaluate({ quick: true }));
for (const [k, s] of Object.entries(S)) {
  const worst = Math.max(...Object.values(s.falseByStance));
  // The quick grid has about 20 good reps per stance, so one flagged rep is 5%.
  check(`${k}: good reps flagged in every stance at most 5% (worst ${worst}%)`, worst <= 5);
  check(`${k}: good reps flagged overall under 5% (${s.falseAll}%)`, s.falseAll < 5);
  check(`${k}: side-on reps never flagged`, s.side === 0);
  check(`${k}: moderate cave starting part-way through a set mostly caught (${s.late['moderate cave (reps 3–5)']}%)`, s.late['moderate cave (reps 3–5)'] >= 60);
}
// Before this change (fixed 0.9 knee-width line): squat mild about 4%, moderate about 13%; lunge nothing.
check(`squat mild cave caught more than before (${S.squat.caught.mild}% vs about 4%)`, S.squat.caught.mild >= 15);
check(`squat moderate cave caught more than before (${S.squat.caught.moderate}% vs about 13%)`, S.squat.caught.moderate >= 45);
check(`squat severe cave still caught (${S.squat.caught.severe}%)`, S.squat.caught.severe >= 75);
check(`lunge severe front-knee cave now caught (${S.lunge.caught.severe}%)`, S.lunge.caught.severe >= 40);

console.log(fails ? `\n${fails} failed` : '\nall ok');
process.exit(fails ? 1 : 0);
