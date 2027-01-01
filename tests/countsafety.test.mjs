// Counting safety, from QK's phone (2026-11-30): sitting and lifting the arms counted as a rep; switching the camera
// counted 2 reps. Run: node tests/countsafety.test.mjs
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function feed(eng, frames) { const ev = []; let t = 0; for (const m of frames) for (const e of eng.update(m, t += 33)) ev.push(e.type === 'posture' ? `posture:${e.need}` : e.type); return { reps: eng.reps, ev }; }
const press = (top, bottom, n, extra = {}) => { const out = []; for (let i = 0; i < 20; i++) out.push({ elbow: top, armOut: 165, wristDiff: 0, stack: 0, ...extra });
  for (let r = 0; r < n; r++) for (let i = 0; i <= 60; i++) { const f = Math.sin(Math.PI * i / 60); out.push({ elbow: top + (bottom - top) * f, armOut: 165 - 100 * f, wristDiff: 0, stack: 0, ...extra }); } return out; };
// 1. A new camera's first frames: the angle jumps around for a moment. No rep from that.
const glitch = Array.from({ length: 12 }, () => ({ elbow: 60 + rnd() * 120, armOut: 40 + rnd() * 130, wristDiff: 0, stack: 0, thighDrop: 0.9 }));
const settled = Array.from({ length: 40 }, () => ({ elbow: 172, armOut: 165, wristDiff: 0, stack: 0, thighDrop: 0.9 }));
check('camera just started (angles jumping): no reps', feed(new RepEngine(exFor('press'), 'front'), [...glitch, ...settled]).reps === 0);
check('…then real reps after the picture settles still count', feed(new RepEngine(exFor('press'), 'front'), [...glitch, ...settled, ...press(172, 80, 4, { thighDrop: 0.9 })]).reps === 4);
// 2. Standing exercise done sitting (thighs level): not counted, said once. Seated versions are fine.
const sit = feed(new RepEngine(exFor('press'), 'front'), press(172, 80, 4, { thighDrop: 0.15 }));
check('standing overhead press done sitting: 0 reps, and it says so once', sit.reps === 0 && sit.ev.filter(e => e === 'posture:standing').length === 1, JSON.stringify(sit));
check('the same press standing: 4 reps', feed(new RepEngine(exFor('press'), 'front'), press(172, 80, 4, { thighDrop: 0.9 })).reps === 4);
check('Seated Dumbbell Press done sitting: counted (it is a seated exercise)', feed(new RepEngine(exFor('dbShoulderPress'), 'front'), press(172, 80, 4, { thighDrop: 0.15 })).reps === 4);
// 2b. Facing the camera a phone held high or close makes standing legs look short (31 Dec 2026, real gym films: 16 good
// standing curls out of 16 were called sitting). The 3D bend at the hip tells them apart; real sitting is still refused.
const pr = extra => feed(new RepEngine(exFor('press'), 'front'), press(172, 80, 4, { thighDrop: 0.6, ...extra }));
check('standing, legs look short (hips 1.15 trunks up), hip open in 3D: 4 reps', pr({ standH: 1.15, hip3: 160 }).reps === 4);
check('sitting with the same flat picture, hip folded in 3D: 0 reps', pr({ standH: 1.15, hip3: 105 }).reps === 0);
check('no 3D points: the old line still applies', pr({ standH: 1.15 }).reps === 0 && pr({ standH: 1.4 }).reps === 4);
check('thigh level is always sitting, whatever the 3D says', pr({ thighDrop: 0.15, standH: 1.15, hip3: 160 }).reps === 0);
// 3. Out of view for a moment mid-set: the next rep needs the start position again.
{ const eng = new RepEngine(exFor('press'), 'front'); feed(eng, press(172, 80, 2, { thighDrop: 0.9 })); eng.disarm();
  const after = feed(eng, [...glitch.map(g => ({ ...g })), ...settled]);
  check('after losing the body, jumpy frames on return add no reps', after.reps === 2, JSON.stringify(after.reps)); }
console.log(fails ? `${fails} FAILED` : 'countsafety: all pass'); if (fails) process.exit(1);
