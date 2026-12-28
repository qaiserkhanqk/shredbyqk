// 13 Dec 2026 review (recovery.md R4): one sleep definition. 300 min main + 150 min block = 7.5 h in every reader.
import { healthSignals, nightSleepMin, addDays } from '../js/health.js';
let fails = 0;
const check = (n, ok, x = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  — ' + x}`); if (!ok) fails++; };
const today = '2026-07-02', night = addDays(today, -1);
const h = { nights: { [night]: { asleepMin: 300, splitMin: 150, napMin: 20, sourceName: 'Watch' } } };
check('split block counted once, nap not added', nightSleepMin(h.nights[night]) === 450);
check('Health card says 7.5 h (was 5 h)', healthSignals(h, today).sleep?.hours === 7.5, JSON.stringify(healthSignals(h, today).sleep));
check('a normal night is unchanged', nightSleepMin({ asleepMin: 420 }) === 420);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
