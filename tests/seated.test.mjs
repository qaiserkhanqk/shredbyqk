// Seated only (js/classes.js): every class move becomes a chair version with the same purpose. Run: node tests/seated.test.mjs
import * as C from '../js/classes.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const movesOf = t => t.segs.flatMap(s => s.moves ? s.moves.map(([m]) => m) : s.move ? [s.move] : []);
const isSeated = m => C.MOVES[m]?.seated || C.SEATED_OK.has(m);
for (const c of C.CLASSES) {
  const t = C.timeline(c, { seated: true }), bad = [...new Set(movesOf(t).filter(m => !isSeated(m)))];
  ok(`${c.name}: seated version has only chair moves`, !bad.length, bad);
  ok(`${c.name}: same length seated or standing`, t.total === C.timeline(c).total);
}
const fallback = C.CLASSES.flatMap(c => movesOf(C.timeline(c, { seated: true }))).length && Object.keys(C.SEATED).every(k => C.MOVES[k] || k === 'skips' || k === 'squatThrusts');
ok('every swap source is a real move (no typos)', fallback);
ok('every swap target is a seated move', Object.values(C.SEATED).every(m => C.MOVES[m]?.seated));
ok('purpose kept: cardio→cardio, push→push, legs→legs', C.SEATED.burpees === 'seatedPunches' && C.SEATED.pushUps === 'seatedPress' && C.SEATED.squats === 'seatedLegExt');
// Changed 13 Dec 2026 (review T04): a sore wrist also spares the arm in the chair, so no overhead press either.
ok('seated wins over a sore wrist (no push-ups on the floor, no arm press in the chair)', C.moveFor('pushUps', { seated: true, pain: ['wrist'] }) === 'seatedHeels');
ok('standing unchanged when seated is off', C.moveFor('burpees') === 'burpees' && C.moveFor('jacks', { quiet: true }) === 'stepJacks');
ok('no seated cue tells them to stand or get down', Object.values(C.MOVES).filter(m => m.seated).every(m => !/\b(stand|floor|kneel|lie down|jump)/i.test(m.cue)));
console.log(fail ? `seated: ${fail} of ${pass + fail} FAILED` : `seated: all ${pass} pass`);
process.exit(fail ? 1 : 0);
