// Fitness Age: the direction word (js/fitage-direction.js). Run: TZ=Asia/Dubai node tests/fitage-direction.test.mjs
import { fitDirection, steadyBand, WORDS, SLIP } from '../js/fitage-direction.js';
import { currentFit, setFitHidden } from '../js/lg-history.js';
import { resultHTML } from '../js/fit-ui-parts.js';
import { FIT_Q, FIT_WINDOW } from '../js/lg-core.js';
import { UR } from '../js/ur-cards-dict.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
const D = 864e5, now = Date.parse('2026-12-27T08:00:00Z'), tz = 'Asia/Dubai';
let k = 0;
const S = (rows, sex = 'male', extra = {}) => ({ profile: { sex, age: 42 }, ...extra, lg: { fitLog: rows.map(([ago, waistCm, rhr, pick = 'neither', age = 42]) => { const at = now - ago * D;
  return { id: `r${k++}`, at, savedAt: at, day: new Date(at).toISOString().slice(0, 10), inputs: { age, sex, waistCm, rhr, rhrProtocol: 'seated-rest', activity: { q: FIT_Q, window: FIT_WINDOW, pick } } }; }) } });
const dir = (...a) => fitDirection(currentFit(S(...a), { now, tz }));

check('smaller waist and lower pulse: getting younger', dir([[90, 100, 72], [45, 98, 70], [1, 93, 64]]) === 'younger');
check('larger waist and higher pulse: getting older', dir([[90, 93, 64], [45, 94, 65], [1, 100, 72]]) === 'older');
check('the same again: steady', dir([[90, 95, 68], [45, 95, 68], [1, 95, 68]]) === 'steady');
check('a slip of the tape and the pulse is steady, both ways, for men and women', ['male', 'female'].every(x => dir([[90, 95, 68], [45, 95, 68], [1, 95 - SLIP.waistCm, 68 - SLIP.rhr]], x) === 'steady' && dir([[90, 95, 68], [45, 95, 68], [1, 95 + SLIP.waistCm, 68 + SLIP.rhr]], x) === 'steady'));
check('…and one step beyond it is not', dir([[90, 95, 68], [45, 95, 68], [1, 95 - SLIP.waistCm - 0.5, 68 - SLIP.rhr]]) === 'younger');
check('the band comes from the study\'s equation', Math.abs(steadyBand('male') - 1.524) < 1e-9 && Math.abs(steadyBand('female') - 1.09) < 1e-9 && steadyBand('x') === null);
check('one odd earlier check does not decide it', dir([[120, 95, 68], [90, 95, 68], [45, 115, 90], [1, 95, 68]]) === 'steady');

check('too few results: nothing', dir([[1, 95, 68]]) === null && dir([[60, 100, 72], [1, 93, 64]]) === null);
check('three checks on two days are two results', dir([[60, 100, 72], [60, 100, 72], [1, 93, 64]]) === null);
check('all within four weeks: nothing yet', dir([[20, 100, 72], [10, 98, 70], [1, 93, 64]]) === null);
check('checks over a year old are not used', dir([[800, 100, 72], [500, 98, 70], [1, 93, 64]]) === null);
check('a changed activity answer is not compared', dir([[90, 95, 68, 'neither'], [45, 95, 68, 'neither'], [1, 95, 68, 'moderate']]) === null);
{ const s = S([[90, 100, 72], [45, 98, 70], [1, 93, 64]]); setFitHidden(s, true); check('hidden: nothing', fitDirection(currentFit(s, { now, tz })) === null); }
{ const s = S([[1, 93, 64]]); s.fitage = [90, 45].map(a => ({ at: now - a * D, sex: 'male', age: 42, waist: 100, rhr: 72, active: false, fitnessAge: 50, vo2: 38 })); check('older Yes/No records are never compared', fitDirection(currentFit(s, { now, tz })) === null); }
check('nothing saved: safe', fitDirection(null) === null && fitDirection(currentFit({ profile: {} }, { now, tz })) === null);

{ const s = S([[90, 100, 72], [45, 98, 70], [1, 93, 64]]), before = JSON.stringify(s), c = currentFit(s, { now, tz }), h = resultHTML(c);
  check('the word has its own line under the age group and its date', /data-fitband>[^<]+<\/b> <span[^>]*>age group · estimate, [^<]+<\/span><br><span class="fq-dir" data-fitdir="younger">Getting younger<\/span>/.test(h), h);
  check('nothing is changed or stored', JSON.stringify(s) === before);
  const one = resultHTML(currentFit(S([[1, 93, 64]]), { now, tz })); check('with one result the line is as it was', /data-fitband/.test(one) && !/fitdir/.test(one)); }
check('each word has an Urdu draft', Object.values(WORDS).every(w => /[\u0600-\u06FF]/.test(UR[w] || '')));
console.log(fails ? `${fails} FAILED` : 'fitage-direction: all pass'); process.exit(fails ? 1 : 0);
