// "Your city": only the cities of the country chosen at sign-up (QK, 2026-11-30: Pakistan listed Dubai and Sharjah).
// Run: node tests/cities.test.mjs
import { cityOptions, CITIES_BY } from '../js/cities.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const pk = cityOptions('pk');
check('Pakistan: no UAE cities', !/Dubai|Abu Dhabi|Sharjah/.test(pk));
check('Pakistan: the big cities and many more (50+)', ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Abbottabad', 'Gilgit', 'Gwadar'].every(c => pk.includes(c)) && CITIES_BY.pk.length >= 50, CITIES_BY.pk.length);
check('UAE: only UAE cities', ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Al Ain', 'Ras Al Khaimah', 'Fujairah'].every(c => cityOptions('ae').includes(c)) && !/Lahore|Karachi/.test(cityOptions('ae')));
check('"somewhere else": every region, grouped', (cityOptions('other').match(/optgroup/g) || []).length >= 10);
check('a saved city stays selected even if it isn\'t listed', /<option selected>Mirpur Mathelo<\/option>/.test(cityOptions('pk', 'Mirpur Mathelo')));
check('no duplicate cities in a country', Object.values(CITIES_BY).every(l => new Set(l).size === l.length));
console.log(fails ? `${fails} FAILED` : 'cities: all pass'); if (fails) process.exit(1);
