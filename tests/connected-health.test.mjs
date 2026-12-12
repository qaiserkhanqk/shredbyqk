// Connected Health (ledger 14, 12 Dec 2026): last reading and source per type, and a change of device. 28 nights from
// device B, then one reading from device A: no "change" is shown against B's normal, and the screen says why.
// Run: node tests/connected-health.test.mjs
import { healthSignals, lastReadings } from '../js/health.js';
import * as App from '../js/personal-model-app.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const add = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const today = '2026-12-12';
const series = (n, v, src, name, endOffset = 2) => Object.fromEntries(Array.from({ length: n }, (_, i) => [add(today, -endOffset - i), { value: typeof v === 'function' ? v(i) : v, source: src, sourceName: name }]));
// Resting heart rate: 28 days from B around 55, today a 70 from A.
const rhr = { ...series(28, i => 54 + (i % 3), 'b', 'Watch B', 1), [today]: { value: 70, source: 'a', sourceName: 'Ring A' } };
const s1 = healthSignals({ daily: { resting_hr: rhr } }, today);
ok('device A reading is not compared with device B normal: no "high", no lighter day', !s1.rhr?.high && !s1.lighter, s1);
ok('…and the screen says why', s1.learning.some(x => /resting heart rate from Ring A \(not compared with Watch B/.test(x)), s1.learning);
const s2 = healthSignals({ daily: { resting_hr: { ...series(28, i => 54 + (i % 3), 'b', 'Watch B', 1), [today]: { value: 70, source: 'b', sourceName: 'Watch B' } } } }, today);
ok('the same 70 from device B itself is a real change', s2.rhr?.high && s2.lighter, s2.rhr);
// HRV RMSSD: B normal 60, A three nights at 30.
const hrv = { ...series(28, 60, 'b', 'Watch B', 8), ...series(4, 30, 'a', 'Ring A', 1) };
const s3 = healthSignals({ nightly: { hrv_rmssd: hrv } }, today);
ok('HRV from a new device is not read as a drop', !s3.hrv?.low && !s3.lighter, s3.hrv);
ok('…and is named', s3.learning.some(x => /HRV \(RMSSD\) from Ring A/.test(x)), s3.learning);
// Last readings for the Connected Health screen
const lr = lastReadings({ nights: { '2026-12-11': { asleepMin: 400, sourceName: 'Watch B' } }, daily: { resting_hr: rhr }, nightly: { hrv_rmssd: hrv } });
ok('last reading per type, with its source', lr.sleep.day === '2026-12-11' && lr.resting_hr.day === today && lr.resting_hr.source === 'Ring A' && lr.hrv_rmssd.source === 'Ring A', lr);
ok('…and every source seen, so each keeps its own normal', lr.resting_hr.sources.includes('Watch B') && lr.resting_hr.sources.includes('Ring A'));
ok('no data: nothing invented', JSON.stringify(lastReadings({})) === '{}');
// Deleting the health data (an explicitly empty store) takes the nights out of the learning model too.
const S = { health: { data: { nights: { '2026-12-11': { asleepMin: 360 } } } } };
App.update(S, null, Date.parse(today + 'T20:00:00'));
ok('before deleting: last night in the model', S.pmodel.rows[today]?.sleep === 6, S.pmodel.rows);
S.health.data = { nights: {}, daily: { resting_hr: {} }, nightly: { hrv_sdnn: {}, hrv_rmssd: {}, breathing_rate: {}, skin_temp: {} } };
App.update(S, null, Date.parse(today + 'T20:30:00'));
ok('after deleting: gone from the model', S.pmodel.rows[today]?.sleep === undefined, S.pmodel.rows);
console.log(fail ? `connected-health: ${fail} of ${pass + fail} FAILED` : `connected-health: all ${pass} pass`);
process.exit(fail ? 1 : 0);
