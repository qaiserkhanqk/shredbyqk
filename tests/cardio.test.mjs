// Cardio finisher: machines, minutes and the calorie estimate (MET × kg × hours).
import * as C from '../js/cardio.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

check('every common machine is there', ['treadmill', 'bike', 'airbike', 'rower', 'elliptical', 'stairs'].every(id => C.MACHINES.some(m => m.id === id)));
check('80 kg, 10 min treadmill incline walk ≈ 70 kcal (5.3 × 80 × 1/6)', C.kcal('treadmill', 10, 80) === 70, C.kcal('treadmill', 10, 80));
check('80 kg, 20 min bike ≈ 180 kcal', C.kcal('bike', 20, 80) === 180, C.kcal('bike', 20, 80));
check('a heavier person burns more on the same machine', C.kcal('rower', 15, 100) > C.kcal('rower', 15, 60));
check('no body weight: no number (never a guess)', C.kcal('bike', 20, null) === null);
check('Easy Cardio items are cardio; a squat is not', C.isCardio('cardio20') && !C.isCardio('backSquat', { name: 'Back Squat' }));
check('planned minutes from the item', C.plannedMinutes({ hold: 1200 }) === 20 && C.plannedMinutes({ hold: 600 }) === 10);
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('cardio: all pass');
