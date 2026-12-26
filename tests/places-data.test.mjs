// A data check on the restaurant lists (js/places-*.js, read through js/menus.js). 25 Dec 2026, five-star batch 4:
// Pakistan and UAE fit. The audit found no test over these files, and that the Pakistan places carry no country field.
// This does not change the data. It checks that every place can be used: it has a name, its dishes exist, its country
// can always be worked out (from its own field, or from its city through the app's city lists), and nothing is twice.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/places-data.test.mjs
import * as M from '../js/menus.js';
import { DISH } from '../js/nutrition.js';
import { countryOfCity, currencyFor, CITIES_BY } from '../js/cities.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail).slice(0, 400)}`); if (!ok) fails++; };
await M.loadPlaces();
const all = M.allPlaces(), by = f => all.filter(f);

check('the lists load: over 2,000 places', all.length > 2000, all.length);
check('every place has a name and at least one item', by(p => !String(p.name || '').trim() || !(p.items || []).length).length === 0, by(p => !String(p.name || '').trim() || !(p.items || []).length).map(p => p.id || p.name).slice(0, 5));
{ const bad = []; for (const p of all) for (const it of p.items || []) if (!it.name || !DISH[it.dish]) bad.push(`${p.name}: ${it.name} → ${it.dish}`);
  check('every item has a name and points at a dish the app knows', bad.length === 0, bad.slice(0, 5)); }
{ const seen = new Map(), dup = []; for (const p of all) { const k = `${p.name}|${p.city || ''}|${p.area || ''}`.toLowerCase(); if (seen.has(k)) dup.push(k); seen.set(k, 1); }
  check('no place is listed twice (same name, city and area)', dup.length === 0, dup.slice(0, 5)); }
{ const ids = all.map(p => p.id).filter(Boolean), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  check('place ids are not reused', dup.length === 0, dup.slice(0, 5)); }
{ const bad = []; for (const p of all) for (const it of p.items || []) if (it.official && !(it.official.kcal > 0 && it.official.kcal < 5000)) bad.push(`${p.name}: ${it.name}`);
  check('printed (official) calories are sensible numbers', bad.length === 0, bad.slice(0, 5)); }

/* ---------- country ---------- */
const withCity = by(p => p.city), noCountry = withCity.filter(p => !p.country);
// What the audit counted: Pakistan places have a city and no country field. The country is worked out from the city.
check('a place with a city and no country field is always in one of the app\'s Pakistan cities', noCountry.every(p => countryOfCity(p.city) === 'pk'), [...new Set(noCountry.filter(p => countryOfCity(p.city) !== 'pk').map(p => p.city))]);
check('so its menu prices read in rupees', noCountry.every(p => currencyFor({ city: p.city }) === 'Rs'));
{ const uae = by(p => p.country === 'UAE'), odd = uae.filter(p => p.city && p.city !== 'UAE' && countryOfCity(p.city) !== 'ae');
  check('a place marked UAE names a UAE city (or the country as a whole)', odd.length === 0, [...new Set(odd.map(p => p.city))]);
  check('a UAE city\'s menu prices read in AED', uae.filter(p => countryOfCity(p.city) === 'ae').every(p => currencyFor({ city: p.city }) === 'AED')); }
check('no Pakistan city is marked with another country', by(p => p.country && countryOfCity(p.city) === 'pk').length === 0, by(p => p.country && countryOfCity(p.city) === 'pk').map(p => `${p.name} ${p.city} ${p.country}`).slice(0, 5));
{ const count = c => by(p => p.city === c).length, got = Object.fromEntries(['Karachi', 'Lahore', 'Islamabad', 'Peshawar', 'Rawalpindi', 'Dubai', 'Abu Dhabi', 'Sharjah'].map(c => [c, count(c)]));
  // Floors, not exact figures, so adding places never breaks this; losing a city's list does.
  check('the eight main cities all have places (Karachi, Lahore 500+; Islamabad, Peshawar 250+; Rawalpindi, Dubai 150+; Abu Dhabi, Sharjah 10+)',
    got.Karachi >= 500 && got.Lahore >= 500 && got.Islamabad >= 250 && got.Peshawar >= 250 && got.Rawalpindi >= 150 && got.Dubai >= 150 && got['Abu Dhabi'] >= 10 && got.Sharjah >= 10, got);
  console.log('     counts today:', JSON.stringify(got)); }
check('every city named by a Pakistan or UAE place is one the app\'s city list offers', [...new Set(withCity.filter(p => !p.country || p.country === 'UAE').map(p => p.city))].every(c => c === 'UAE' || CITIES_BY.pk.includes(c) || CITIES_BY.ae.includes(c)), [...new Set(withCity.map(p => p.city))].filter(c => c !== 'UAE' && !CITIES_BY.pk.includes(c) && !CITIES_BY.ae.includes(c)));

console.log(fails ? `\n${fails} of ${n} failed` : `\nplaces-data: all ${n} pass`);
process.exit(fails ? 1 : 0);
