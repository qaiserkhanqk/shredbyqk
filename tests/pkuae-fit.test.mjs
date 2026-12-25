// Pakistan and UAE fit (five-star roadmap batch 4, 25 Dec 2026): a member in either country gets her own country's
// starting prayer settings and her own country's ambulance number on a run plan.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/pkuae-fit.test.mjs
import { readFileSync } from 'node:fs';
import * as P from '../js/prayer.js';
import { HEAT_NOTE, plan } from '../js/running.js';
import { NUMBERS } from '../js/safety.js';
import { CITIES_BY } from '../js/cities.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- where prayer times start ---------- */
check('Lahore, Pakistan: Lahore, the Karachi method, Hanafi Asr', same(P.defaultFor({ shopsIn: 'pk', city: 'Lahore' }), { city: 'Lahore', method: 'karachi', asr: 'hanafi', own: true }), P.defaultFor({ shopsIn: 'pk', city: 'Lahore' }));
check('Abu Dhabi, UAE: Abu Dhabi, the Dubai method, standard Asr', same(P.defaultFor({ shopsIn: 'ae', city: 'Abu Dhabi' }), { city: 'Abu Dhabi', method: 'dubai', asr: 'standard', own: true }));
check('Sukkur is not in the prayer list (if it is added, pick another city for the next check)', !P.city('Sukkur'));
check('Pakistan, a city not in the prayer list: the country\'s method, starting at Karachi, and it says the city is not her own', same(P.defaultFor({ shopsIn: 'pk', city: 'Sukkur' }), { city: 'Karachi', method: 'karachi', asr: 'hanafi', own: false }));
check('Pakistan, no city saved yet: Karachi method, never Dubai', P.defaultFor({ shopsIn: 'pk' }).method === 'karachi' && P.defaultFor({ shopsIn: 'pk' }).city !== 'Dubai');
check('UAE, no city saved: Dubai', P.defaultFor({ shopsIn: 'ae' }).city === 'Dubai');
check('Nutrition\'s "Hyderabad" in Pakistan is Hyderabad (Sindh), not India', P.defaultFor({ shopsIn: 'pk', city: 'Hyderabad' }).city === 'Hyderabad (Sindh)' && P.defaultFor({ shopsIn: 'pk', city: 'Hyderabad' }).own === true);
check('a UAE member whose saved city is outside the UAE starts at Dubai', P.defaultFor({ shopsIn: 'ae', city: 'Lahore' }).city === 'Dubai' && P.defaultFor({ shopsIn: 'ae', city: 'Lahore' }).own === false);
check('another country, or nothing saved: Dubai, as before', same(P.defaultFor({}), { city: 'Dubai', method: 'dubai', asr: 'standard', own: false }) && P.defaultFor().city === 'Dubai' && P.defaultFor({ shopsIn: 'uk', city: 'London' }).city === 'London');
check('every default is a city the prayer list holds', ['pk', 'ae', 'gulf', 'uk', 'na', 'other', ''].every(w => [...(CITIES_BY[w] || []), ''].every(c => P.city(P.defaultFor({ shopsIn: w, city: c }).city))));
{ // Lahore and Dubai really do differ, which is why the start matters. Same date, each city's own settings.
  const d = new Date(Date.UTC(2026, 11, 25, 6)), t = n => { const c = P.city(n); return P.prayerTimes(d, { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr }).maghrib; };
  const gap = Math.abs(t('Lahore') - t('Dubai')) / 6e4;
  check('Maghrib in Lahore and in Dubai are more than an hour apart on the same day', gap > 60, Math.round(gap)); }
{ const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  check('the app seeds prayer settings from the member\'s country and city, and still off', /prayer \|\|= \(d => \(\{ on: false, city: d\.city, method: d\.method, asr: d\.asr, offset: 0 \}\)\)\(prayer\.defaultFor\(\{ shopsIn: S\.profile\?\.shopsIn, city: S\.food\?\.city \}\)\)/.test(app) && !/prayer \|\|= \{ on: false, city: 'Dubai'/.test(app)); }

/* ---------- the heat note on run plans ---------- */
check('the heat note gives both ambulance numbers from the app\'s own table', HEAT_NOTE.includes(`${NUMBERS.uae.ambulance} in the UAE`) && HEAT_NOTE.includes(`${NUMBERS.pakistan.ambulance} in Pakistan`), HEAT_NOTE);
check('it no longer reads as a UAE-only note', !/^UAE heat/.test(HEAT_NOTE) && /^Heat:/.test(HEAT_NOTE));
check('no helpline, only the two emergency numbers', (HEAT_NOTE.match(/\b\d{3,4}\b/g) || []).join() === '998,1122', HEAT_NOTE.match(/\b\d{3,4}\b/g));
check('no word the app never uses, no promise', !/accurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolutionis|game-changer|guarantee/i.test(HEAT_NOTE));
for (const id of ['first5k', '10k', 'hyrox', 'sprint']) { const pl = plan(id, { days: 3 }); if (pl) check(`run plan "${id}" carries the note`, (pl.notes || []).includes(HEAT_NOTE), pl.notes?.length); }

console.log(fails ? `\n${fails} failed` : '\npkuae-fit: all pass');
process.exit(fails ? 1 : 0);
