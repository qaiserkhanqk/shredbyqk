// Workout calories: watch first, then heart rate (Keytel 2005), then MET × weight × time.
import * as B from '../js/burn.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const T0 = Date.UTC(2026, 11, 4, 16), MIN = 60e3, from = T0, to = T0 + 60 * MIN;
const watch = { model: 'Watch', sourceName: 'QK’s Apple Watch' }, phone = { model: 'iPhone', sourceName: 'QK’s iPhone' };
const kcalRows = (n, each, src = watch, start = T0) => Array.from({ length: n }, (_, i) => ({ type: 'active_kcal', start: start + i * MIN, end: start + (i + 1) * MIN, value: each, ...src }));
const hrRows = (n, bpm, src = watch) => Array.from({ length: n }, (_, i) => ({ type: 'heart_rate', start: T0 + i * 3 * MIN, end: T0 + i * 3 * MIN, value: bpm, ...src }));

let r = B.fromWatch(kcalRows(60, 5), from, to);
check('watch: 60 min × 5 kcal = 300 kcal, named by source', r?.kcal === 300 && /Apple Watch/.test(r.source), JSON.stringify(r));
r = B.fromWatch(kcalRows(60, 5, watch, T0 - 30 * MIN), from, to);
check('watch: only the part inside the workout counts (30 of 60 min)', r?.kcal === 150, JSON.stringify(r));
check('watch: iPhone-only entries (from steps) are not used', B.fromWatch(kcalRows(60, 5, phone), from, to) === null);
check('WHOOP or Garmin entries count like a watch', B.fromWatch(kcalRows(60, 4, { model: null, sourceName: 'WHOOP' }), from, to)?.source === 'WHOOP');

const man = { kg: 80, age: 30, sex: 'male' };
r = B.fromHeartRate(hrRows(20, 130), from, to, man);
const expect = Math.round(B.keytelPerMin(130, 80, 30, false) * 60 / 5) * 5;
check('heart rate: Keytel 2005 for a 30-year-old 80 kg man at 130 bpm, 60 min', r?.kcal === expect && r.avgHr === 130, `${JSON.stringify(r)} vs ${expect}`);
check('…a woman of the same age and weight comes out lower', B.fromHeartRate(hrRows(20, 130), from, to, { ...man, sex: 'female' }).kcal < r.kcal);
check('heart rate: too few readings, or no age/sex → not used', B.fromHeartRate(hrRows(5, 130), from, to, man) === null && B.fromHeartRate(hrRows(20, 130), from, to, { kg: 80 }) === null);

const sets = Array.from({ length: 20 }, (_, i) => ({ kg: 60, reps: 8, rir: i % 2 ? 1 : 2 })); // 20 sets fill the hour
r = B.estimate({ minutes: 60, kg: 80, sets });
check('estimate: 60 min moderate lifting, 80 kg = 5.0 × 80 × 1 h = 400', r?.kcal === 400, JSON.stringify(r));
r = B.estimate({ minutes: 11, kg: 80, sets: [{ reps: 7 }] });
check('estimate: one set with the screen open 11 minutes counts about 3 minutes, not 11 (QK, 13 Dec 2026)', r?.kcal === 20, JSON.stringify(r));
check('estimate: easy sets use 3.5, hard sets 6.0', B.liftMet([{ rir: 4 }]) === 3.5 && B.liftMet([{ rir: 0 }]) === 6.0 && B.liftMet([]) === 5.0);
r = B.estimate({ minutes: 60, kg: 80, sets, cardio: [{ machine: 'bike', mins: 20 }] });
check('estimate: 20 of the 60 min on the bike use the bike (40 × 5.0 + 20 × 6.8)', r?.kcal === Math.round((5 * 80 * 40 / 60 + 6.8 * 80 * 20 / 60) / 5) * 5, JSON.stringify(r));
check('no body weight: no number', B.estimate({ minutes: 60, kg: null }) === null);

r = B.sessionBurn({ samples: [...kcalRows(60, 5), ...hrRows(20, 130)], from, to, ...man, sets });
check('best source wins: watch over heart rate over estimate', r.how === 'watch' && /from QK’s Apple Watch/.test(r.line));
r = B.sessionBurn({ samples: hrRows(20, 130), from, to, ...man, sets });
check('…heart rate when the band wrote no calories', r.how === 'heart' && /130 bpm/.test(r.line));
r = B.sessionBurn({ samples: [], from, to, ...man, sets });
check('…estimate otherwise, and it says so', r.how === 'estimate' && /Estimate/.test(r.line));
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('burn: all pass');
