// Fitness Age resting heart rate: which reading fills the box, and with what source (20 Dec 2026, pre-launch brief §3).
// The written rule (SCIENCE.md "Fitness Age" step 1): the lowest camera reading in the last 30 days, or a fresh one.
// Synthetic profile: male, 40, waist 100 cm, not active. 72 bpm → Fitness Age 57, 77 → 59, 68 → 55.
import { restingPick, restingFromVitals, rhrPrefill, sourceOf } from '../js/fitage-ui.js';
import { fitnessAge } from '../js/fitnessage.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + extra}`); if (!ok) fail++; };
const DAY = 864e5, now = Date.UTC(2026, 11, 16, 10);
const hr = (bpm, daysAgo, source, extra = {}) => ({ at: now - daysAgo * DAY, kind: 'hr', bpm, ...(source === undefined ? {} : { source }), ...extra });
const P = { sex: 'male', age: 40, waistCm: 100, active: false };
const fa = rhr => fitnessAge({ ...P, rhr })?.fitnessAge;

check('profile: 72 bpm gives 57, 77 gives 59, 68 gives 55', fa(72) === 57 && fa(77) === 59 && fa(68) === 55, [fa(72), fa(77), fa(68)].join(','));

// Camera 72 + tap 77 (the e2e fixture): the tap is newer and higher; camera wins either way.
let v = [hr(72, 1, 'camera'), hr(77, 0, 'taps')];
check('camera 72 + tap 77 → 72 from the camera', restingPick(v, now)?.bpm === 72 && restingPick(v, now)?.source === 'camera', JSON.stringify(restingPick(v, now)));
// Camera 72 + tap 68: the tap is lower, but tap readings do not pre-fill (the old code took 68 from any source).
v = [hr(72, 1, 'camera'), hr(68, 0, 'taps')];
check('camera 72 + tap 68 → 72 (a lower tap reading is not used)', restingFromVitals(v, now) === 72, restingFromVitals(v, now));
// Reversed order in the array and in time.
v = [hr(68, 2, 'taps'), hr(72, 0, 'camera')];
check('reversed: tap first, camera later → 72', restingFromVitals(v, now) === 72, restingFromVitals(v, now));
v = [hr(77, 2, 'taps'), hr(72, 0, 'camera')];
check('reversed: tap 77 first, camera 72 later → 72', restingFromVitals(v, now) === 72, restingFromVitals(v, now));
// Several camera readings: the lowest within 30 days; ties go to the newest.
v = [hr(80, 3, 'camera'), hr(70, 10, 'camera'), hr(74, 1, 'camera'), hr(70, 5, 'camera')];
const pk = restingPick(v, now);
check('several camera readings → the lowest (70), the newer of the two 70s', pk?.bpm === 70 && pk.at === now - 5 * DAY && pk.latestAt === now - DAY, JSON.stringify(pk));
check('HRV readings from the camera count (they carry a heart rate)', restingFromVitals([{ at: now - DAY, kind: 'hrv', bpm: 66, source: 'camera' }, hr(72, 1, 'camera')], now) === 66);
// No camera reading: nothing pre-fills from vitals.
check('no camera reading (tap only) → nothing', restingPick([hr(77, 0, 'taps')], now) === null);
check('no readings → nothing', restingPick([], now) === null && restingPick(undefined, now) === null && restingPick(null, now) === null);
// Ineligible and invalid readings.
check('older than 30 days → skipped', restingFromVitals([hr(60, 30, 'camera'), hr(72, 29, 'camera')], now) === 72);
check('future-dated → skipped', restingFromVitals([hr(60, -1, 'camera'), hr(72, 1, 'camera')], now) === 72);
check('undated or non-numeric time → skipped', restingFromVitals([{ kind: 'hr', bpm: 50, source: 'camera' }, { at: 'x', kind: 'hr', bpm: 51, source: 'camera' }, hr(72, 1, 'camera')], now) === 72);
check('out of range (under 30, over 130, not a number) → skipped', restingFromVitals([hr(25, 1, 'camera'), hr(140, 1, 'camera'), hr('abc', 1, 'camera'), hr(null, 1, 'camera'), hr(72, 1, 'camera')], now) === 72);
check('deleted → skipped', restingFromVitals([hr(60, 1, 'camera', { deleted: true }), hr(72, 1, 'camera')], now) === 72);
check('other kinds (alertness test) → skipped', restingFromVitals([{ at: now - DAY, kind: 'pvt', bpm: 50, source: 'camera' }, hr(72, 1, 'camera')], now) === 72);
// Sources stay as recorded; no source stays unknown and does not count as camera.
check('a reading without a source stays "unknown"', sourceOf({ bpm: 60 }) === 'unknown' && sourceOf({ source: 'phone' }) === 'unknown' && sourceOf({ source: 'taps' }) === 'taps');
check('an unknown-source reading does not pre-fill', restingFromVitals([hr(60, 1), hr(72, 1, 'camera')], now) === 72);
check('wearable and manual readings in vitals do not pre-fill (written rule: camera only)', restingFromVitals([hr(55, 1, 'wearable'), hr(56, 1, 'manual'), hr(72, 1, 'camera')], now) === 72);

// Prefill with saved estimates.
const test = (bpm, daysAgo, rhrSource) => ({ at: now - daysAgo * DAY, fitnessAge: fa(bpm) ?? 50, rhr: bpm, ...(rhrSource ? { rhrSource } : {}), sex: 'male', age: 40, waist: 100, active: false, activityConfirmed: true });
let S = { vitals: [hr(72, 2, 'camera')], fitage: [test(68, 1, 'manual')] };
let f = rhrPrefill(S, now);
check('manual 68 saved after the camera 72 → the box keeps 68 (manual)', f?.bpm === 68 && f.source === 'manual', JSON.stringify(f));
S = { vitals: [hr(72, 2, 'camera'), hr(75, 0.5, 'camera')], fitage: [test(68, 1, 'manual')] };
f = rhrPrefill(S, now);
check('a camera reading newer than the manual correction → back to the camera rule (72)', f?.bpm === 72 && f.source === 'camera', JSON.stringify(f));
S = { vitals: [hr(72, 2, 'camera'), hr(66, 0.5, 'taps')], fitage: [test(68, 1, 'manual')] };
f = rhrPrefill(S, now);
check('a newer tap reading does not replace a manual correction', f?.bpm === 68 && f.source === 'manual', JSON.stringify(f));
S = { vitals: [hr(77, 0, 'taps')], fitage: [test(70, 5)] };
f = rhrPrefill(S, now);
check('no camera reading → the last estimate\'s heart rate, source unknown when it was never recorded', f?.bpm === 70 && f.source === 'unknown', JSON.stringify(f));
S = { vitals: [hr(77, 0, 'taps')], fitage: [] };
check('no camera reading and no estimate → empty box', rhrPrefill(S, now) === null);
S = { vitals: [hr(72, 1, 'camera')], fitage: [test(68, 0.5, 'manual')], prefs: { hideFitnessAge: true } };
f = rhrPrefill(S, now);
check('hidden Fitness Age: saved estimates are not read; the camera rule still fills the box', f?.bpm === 72 && f.source === 'camera', JSON.stringify(f));
S = { vitals: [hr(72, 1, 'camera')], fitage: [{ ...test(60, -1, 'manual') }] };
f = rhrPrefill(S, now);
check('a future-dated estimate is not used for the box', f?.bpm === 72, JSON.stringify(f));

console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
