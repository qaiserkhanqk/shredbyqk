// Pakistan and UAE fit (five-star roadmap batch 4, 25 Dec 2026): a member in either country gets her own country's
// starting prayer settings and her own country's ambulance number on a run plan.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/pkuae-fit.test.mjs
import { readFileSync } from 'node:fs';
import * as P from '../js/prayer.js';
import { HEAT_NOTE, plan } from '../js/running.js';
import { NUMBERS } from '../js/safety.js';
import { CITIES_BY, currencyFor, priceText, countryOfCity } from '../js/cities.js';
import * as H from '../js/helpnow.js';
import * as SU from '../js/setups.js';
import * as R from '../js/reminders.js';
import { LAUNCH_FLAGS, launchFlag } from '../js/launch-flags.js';
import { URDU_REVIEW, URDU_REVIEW_NOTE, urduReviewNote } from '../js/ur-cards.js';
import { waistRefStart, WAIST_REF } from '../js/lg-core.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- where prayer times start ---------- */
check('Lahore, Pakistan: Lahore, the Karachi method, Hanafi Asr', same(P.defaultFor({ shopsIn: 'pk', city: 'Lahore' }), { city: 'Lahore', method: 'karachi', asr: 'hanafi', own: true }), P.defaultFor({ shopsIn: 'pk', city: 'Lahore' }));
check('Abu Dhabi, UAE: Abu Dhabi, the Dubai method, standard Asr', same(P.defaultFor({ shopsIn: 'ae', city: 'Abu Dhabi' }), { city: 'Abu Dhabi', method: 'dubai', asr: 'standard', own: true }));
// 2026-12-25 (later the same day): these two checks used Sukkur as "a Pakistan city the prayer list does not hold".
// Every city of the app's Pakistan list is now in the prayer list (the gap they described is closed), so Sukkur is the
// member's own city, and the "not her own" case is a place outside the app's list.
check('Sukkur is in the prayer list now, with the Karachi method and Hanafi Asr', same(P.defaultFor({ shopsIn: 'pk', city: 'Sukkur' }), { city: 'Sukkur', method: 'karachi', asr: 'hanafi', own: true }), P.defaultFor({ shopsIn: 'pk', city: 'Sukkur' }));
check('Pakistan, a place the lists do not hold: the country\'s method, starting at Karachi, and it says the city is not her own', !P.city('Chitral') && same(P.defaultFor({ shopsIn: 'pk', city: 'Chitral' }), { city: 'Karachi', method: 'karachi', asr: 'hanafi', own: false }));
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


/* ====================================================================================================================
 * 25 Dec 2026, second round: the rest of the audit (docs/roadmap/pakistan-uae.md section 4).
 * ==================================================================================================================== */
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const BANNED = /accurate|validated|diagnos|\btreat\b|\bcure|unlock|elevate|revolutionis|game-changer|guarantee/i;

/* ---------- gap 2: every Pakistan and UAE city of the app is in the prayer list ---------- */
{ const pk = CITIES_BY.pk.map(c => (c === 'Hyderabad' ? 'Hyderabad (Sindh)' : c)), missPk = pk.filter(c => !P.city(c)), missAe = CITIES_BY.ae.filter(c => !P.city(c));
  check('all 58 Pakistan cities are in the prayer list', CITIES_BY.pk.length === 58 && missPk.length === 0, missPk);
  check('all 13 UAE cities are in the prayer list', CITIES_BY.ae.length === 13 && missAe.length === 0, missAe);
  check('each Pakistan city starts as the member\'s own city, Karachi method, Hanafi Asr', CITIES_BY.pk.every(c => { const d = P.defaultFor({ shopsIn: 'pk', city: c }); return d.own && d.method === 'karachi' && d.asr === 'hanafi'; }), CITIES_BY.pk.filter(c => !P.defaultFor({ shopsIn: 'pk', city: c }).own));
  check('each UAE city starts as the member\'s own city, UAE method, standard Asr', CITIES_BY.ae.every(c => { const d = P.defaultFor({ shopsIn: 'ae', city: c }); return d.own && d.method === 'dubai' && d.asr === 'standard'; }), CITIES_BY.ae.filter(c => !P.defaultFor({ shopsIn: 'ae', city: c }).own));
  // A typing slip check, not a second source: every Pakistan city lies inside the country's outline box, and every UAE one inside the UAE's.
  const out = (list, la0, la1, lo0, lo1) => list.filter(n => { const c = P.city(n); return !(c.lat >= la0 && c.lat <= la1 && c.lng >= lo0 && c.lng <= lo1); });
  check('Pakistan coordinates are inside Pakistan (23.5–37.1 N, 60.8–77.9 E)', out(pk, 23.5, 37.1, 60.8, 77.9).length === 0, out(pk, 23.5, 37.1, 60.8, 77.9));
  check('UAE coordinates are inside the UAE (22.6–26.1 N, 51.5–56.4 E)', out(CITIES_BY.ae, 22.6, 26.1, 51.5, 56.4).length === 0, out(CITIES_BY.ae, 22.6, 26.1, 51.5, 56.4));
  check('no city is listed twice, and no two cities share one spot', new Set(P.CITIES.map(c => c.name)).size === P.CITIES.length && new Set(P.CITIES.map(c => `${c.lat},${c.lng}`)).size === P.CITIES.length);
  // Known neighbours, as a second slip check: Taxila and Wah Cantt are about 3 km apart; Kotri faces Hyderabad across the Indus; Gwadar is far west of Karachi.
  const km = (a, b) => { const A = P.city(a), B = P.city(b), r = Math.PI / 180, dLa = (A.lat - B.lat) * r, dLo = (A.lng - B.lng) * r * Math.cos((A.lat + B.lat) / 2 * r); return 6371 * Math.sqrt(dLa * dLa + dLo * dLo); };
  check('Taxila and Wah Cantt are neighbours (under 10 km)', km('Taxila', 'Wah Cantt') < 10, Math.round(km('Taxila', 'Wah Cantt')));
  check('Kotri and Hyderabad (Sindh) face each other (under 15 km)', km('Kotri', 'Hyderabad (Sindh)') < 15, Math.round(km('Kotri', 'Hyderabad (Sindh)')));
  check('Rawalpindi and Islamabad are under 20 km apart; Gwadar is over 400 km from Karachi', km('Rawalpindi', 'Islamabad') < 20 && km('Gwadar', 'Karachi') > 400);
  // Why it matters: sunset in Gwadar is about 19 minutes after Karachi (4.7° of longitude further west).
  const d = new Date(2026, 11, 25, 12), mag = n => { const c = P.city(n); return P.prayerTimes(d, { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr }).maghrib; };
  const gap = (mag('Gwadar') - mag('Karachi')) / 6e4;
  check('Maghrib in Gwadar is 15 to 25 minutes after Karachi on the same day', gap >= 15 && gap <= 25, gap);
  check('the source of the coordinates is named in the code', /English Wikipedia article for each city/.test(src('js/prayer.js')) && /25 Dec 2026/.test(src('js/prayer.js'))); }

/* ---------- gap 15: the Jafari method ---------- */
{ const J = P.METHODS.jafari, c = P.city('Karachi'), day = new Date(2026, 11, 25, 12);
  check('Jafari is in the method list: Fajr 16°, Isha 14°, Maghrib at 4° below the horizon', !!J && J.fajr === 16 && J.isha === 14 && J.maghribAngle === 4, J);
  check('its source is named in the code', /PrayTimes\.org/.test(src('js/prayer.js')) && /Leva Research Institute, Qum/.test(src('js/prayer.js')));
  const k = P.prayerTimes(day, { lat: c.lat, lng: c.lng, method: 'karachi', asr: 'hanafi' }), j = P.prayerTimes(day, { lat: c.lat, lng: c.lng, method: 'jafari', asr: 'standard' });
  const late = (j.maghrib - k.maghrib) / 6e4;
  check('Jafari Maghrib is later than sunset Maghrib, by 10 to 20 minutes in Karachi', late >= 10 && late <= 20, late);
  check('Jafari Fajr is later than the Karachi method\'s (16° against 18°), Isha earlier (14° against 18°)', j.fajr > k.fajr && j.isha < k.isha && j.isha > j.maghrib);
  check('Dhuhr and sunrise are the same in both', +j.dhuhr === +k.dhuhr && +j.sunrise === +k.sunrise);
  check('no country starts on Jafari: it is only ever the member\'s own choice', P.CITIES.every(x => x.method !== 'jafari') && ['pk', 'ae', '', 'uk'].every(w => P.defaultFor({ shopsIn: w }).method !== 'jafari'));
  check('every other method is unchanged by the new Maghrib rule (no maghribAngle on any of them)', Object.entries(P.METHODS).every(([id, m]) => id === 'jafari' || m.maghribAngle === undefined));
  check('the settings list is built from METHODS, so Jafari appears in it', /Object\.entries\(prayer\.METHODS\)|prayer\.METHODS\)/.test(src('js/app.js'))); }

/* ---------- gap 14: Friday's midday prayer is named Jumu'ah ---------- */
{ const fri = new Date(2026, 11, 25, 9), thu = new Date(2026, 11, 24, 9), c = P.city('Lahore'), o = { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr };
  check('25 Dec 2026 is a Friday (the test\'s own premise)', fri.getDay() === 5 && thu.getDay() === 4);
  check('Friday: Dhuhr reads "Dhuhr (Jumu\'ah)"; other days and other prayers are unchanged', P.nameOn('dhuhr', fri) === "Dhuhr (Jumu'ah)" && P.nameOn('dhuhr', thu) === 'Dhuhr' && P.nameOn('asr', fri) === 'Asr' && P.nameOn('fajr', fri) === 'Fajr');
  const nx = P.nextPrayer(new Date(2026, 11, 25, 11), o), nxThu = P.nextPrayer(new Date(2026, 11, 24, 11), o);
  check('the next-prayer line says it on Friday morning, and not on Thursday', nx.key === 'dhuhr' && nx.name === "Dhuhr (Jumu'ah)" && nxThu.name === 'Dhuhr', [nx.name, nxThu.name]);
  check('the time itself is not changed by the name', +P.prayerTimes(fri, o).dhuhr === +nx.at);
  const ics = P.prayerIcs(thu, { ...o, days: 2 });
  check('the calendar file names Friday\'s once, and Thursday\'s stays Dhuhr', (ics.match(/SUMMARY:Dhuhr \(Jumu'ah\)/g) || []).length === 1 && (ics.match(/SUMMARY:Dhuhr\r\n/g) || []).length === 1);
  check('both places in the app that list the day\'s prayers use the day\'s name', (src('js/app.js').match(/prayer\.nameOn\(k, /g) || []).length === 2 && !/prayer\.NAMES\[k\]/.test(src('js/app.js'))); }

/* ---------- gap 8: the money word beside a menu price ---------- */
check('a Dubai menu is in AED, a Lahore menu in Rs, whoever is looking', currencyFor({ city: 'Dubai', shopsIn: 'pk' }) === 'AED' && currencyFor({ city: 'Lahore', shopsIn: 'ae' }) === 'Rs');
check('no city on the menu: the member\'s country decides', currencyFor({ shopsIn: 'ae' }) === 'AED' && currencyFor({ shopsIn: 'pk' }) === 'Rs' && currencyFor({ city: 'A new place', shopsIn: 'ae' }) === 'AED');
check('anywhere else, or nothing known: no money word at all (never a wrong one)', currencyFor({ shopsIn: 'uk', city: 'London' }) === '' && currencyFor({}) === '' && currencyFor() === '' && currencyFor({ shopsIn: 'gulf' }) === '');
check('typed city names are matched whatever the case or spacing, and with or without the bracket', countryOfCity(' lahore ') === 'pk' && countryOfCity('ABU DHABI') === 'ae' && countryOfCity('Mingora') === 'pk' && countryOfCity('Mingora (Swat)') === 'pk' && countryOfCity('Paris') === '');
check('the price text: "AED 45", "Rs 1,250", or the bare number', priceText(45, { city: 'Sharjah' }) === 'AED 45' && priceText(1250, { city: 'Karachi' }) === 'Rs 1,250' && priceText(1250, { city: 'London', shopsIn: 'uk' }) === '1,250');
check('no price, no text', priceText(0, { shopsIn: 'pk' }) === '' && priceText(null, { shopsIn: 'ae' }) === '' && priceText('abc', {}) === '');
check('the number is never converted', priceText(100, { city: 'Dubai' }) === 'AED 100' && priceText(100, { city: 'Lahore' }) === 'Rs 100');
{ const food = src('js/food.js'), cm = src('js/coach-menus.js');
  check('neither menu screen writes "Rs" itself any more', !/>Rs \$\{/.test(food) && !/>Rs \$\{/.test(cm) && /priceText\(r\.price, \{ city: cur\.city, shopsIn: shopsIn\(\) \}\)/.test(food) && /priceText\(it\.price, \{ city: m\.city \}\)/.test(cm)); }

/* ---------- gap 9: Help recognises Pakistan city names ---------- */
check('every Pakistan city but the two shared names leads to Pakistan\'s numbers', CITIES_BY.pk.filter(c => H.countryId(c) !== 'pakistan').join() === 'Hyderabad', CITIES_BY.pk.filter(c => H.countryId(c) !== 'pakistan'));
check('every UAE city leads to the UAE\'s numbers', CITIES_BY.ae.every(c => H.countryId(c) === 'uae'), CITIES_BY.ae.filter(c => H.countryId(c) !== 'uae'));
check('typed as people type them: "lahore", "Swat", "wah cantt", "mingora"', ['lahore', 'Swat', 'wah cantt', 'mingora', ' KARACHI '].every(v => H.countryId(v) === 'pakistan'));
check('"Hyderabad" (also in India) and bare "Mirpur" (also in Dhaka) keep the neutral line, never a guess', H.countryId('Hyderabad') === 'other' && H.countryId('mirpur') === 'other' && H.countryId('Mirpur (AJK)') === 'pakistan');
{ const lahore = H.countriesFor({ profile: { country: 'Lahore' } }), paris = H.countriesFor({ profile: { country: 'Paris' } });
  check('a member whose country field says "Lahore" sees 1122 and 15, and only those', lahore.length === 1 && lahore[0].id === 'pakistan' && lahore[0].lines.map(l => l[1]).join() === `${NUMBERS.pakistan.ambulance},${NUMBERS.pakistan.police}`, lahore);
  check('a place the app has no number for still gets the neutral line', paris.length === 1 && paris[0].id === 'other' && paris[0].lines.length === 0);
  check('nothing given: both countries, as before', H.countriesFor({}).map(c => c.id).join() === 'uae,pakistan');
  const nums = H.COUNTRIES.flatMap(c => c.lines.map(l => l[1])).join();
  check('no number was added: UAE and Pakistan still list an ambulance and the police only (no helpline)', H.COUNTRIES[0].lines.length === 2 && H.COUNTRIES[1].lines.length === 2 && H.COUNTRIES[0].lines.map(l => l[1]).join() === '998,999' && H.COUNTRIES[1].lines.map(l => l[1]).join() === '1122,15', nums); }

/* ---------- gap 10: "Home, nothing" at sign-up reaches the set-ups ---------- */
{ const none = { trainPlace: 'none' }, db = { trainPlace: 'dumbbells' }, bands = { trainPlace: 'bands' }, gym = { trainPlace: 'gym' };
  check('"Home, nothing": the set-up in use is Home, bodyweight only', SU.setupKey(none) === 'home' && same(SU.setupOf(none, 'home').equip, []) && same(SU.setupEquip(none), ['none']), [SU.setupKey(none), SU.setupOf(none, 'home')]);
  check('its summary says so', /bodyweight/i.test(SU.summary(none)), SU.summary(none));
  check('"Home, dumbbells" and "Home, bands": exactly that kit', same(SU.setupEquip(db), ['dumbbells']) && same(SU.setupEquip(bands), ['bands']) && SU.setupKey(db) === 'home');
  check('Gym, or nothing said: Gym, as before', SU.setupKey(gym) === 'gym' && SU.setupKey({}) === 'gym' && SU.setupEquip(gym) === undefined && SU.setupEquip({}) === undefined);
  check('a member who never said "home" still gets the old Home starting list when she opens it', same(SU.setupOf(gym, 'home').equip, ['dumbbells', 'bands']) && same(SU.setupOf({}, 'home').equip, ['dumbbells', 'bands']));
  check('a set-up she picked herself always wins', SU.setupKey({ ...none, setup: 'gym' }) === 'gym' && SU.setupKey({ ...gym, setup: 'travel' }) === 'travel');
  check('a Home list she saved herself always wins', same(SU.setupOf({ ...none, setups: { home: { equip: ['kettlebell'], dbMax: null } } }, 'home').equip, ['kettlebell']));
  check('saving the Home list from "nothing" keeps her edit', same(SU.saveSetup(none, 'home', { equip: ['bands'] }).home.equip, ['bands']));
  check('Travel is untouched', same(SU.setupOf(none, 'travel').equip, [])); }

/* ---------- gap 7: training reminders and prayer times, Friday prayer, iftar ---------- */
{ const c = P.city('Lahore'), o = { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr };
  const sat = new Date(2026, 11, 26, 12), fri = new Date(2026, 11, 25, 12), tSat = P.prayerTimes(sat, o), tFri = P.prayerTimes(fri, o), M = 60e3;
  check('the switch ships on', LAUNCH_FLAGS.faithReminders === true && launchFlag('faithReminders', { getItem: () => null }) === true);
  check('and is in the switch list for the owner (docs/launch/flags.md)', /`faithReminders` \| \*\*off\*\*/.test(src('docs/launch/flags.md')));
  check('no prayer times: no windows', R.faithWindows(null).length === 0 && R.faithWindows(undefined, { ramadan: true }).length === 0);
  const w = R.faithWindows(tSat);
  check('an ordinary day: five windows, each from the prayer time for 20 minutes, in order', w.length === 5 && w.every((x, i) => x.to - x.from === 20 * M && (!i || x.from > w[i - 1].from)) && +tSat.asr === w.find(x => x.why === 'asr').from, w.map(x => x.why));
  const asr = +tSat.asr;
  check('a reminder at the Asr time waits 20 minutes', same(R.faithShift(asr, w), { at: asr + 20 * M, why: 'asr' }));
  check('one 19 minutes into the window waits to its end; one at the end, or a minute before the prayer, is left alone', R.faithShift(asr + 19 * M, w).at === asr + 20 * M && R.faithShift(asr + 20 * M, w).why === null && R.faithShift(asr - M, w).why === null && R.faithShift(asr - M, w).at === asr - M);
  const wf = R.faithWindows(tFri), ju = wf.find(x => x.why === 'jumuah');
  check('Friday: the midday window runs from 30 minutes before Dhuhr to 60 after', !!ju && ju.from === +tFri.dhuhr - 30 * M && ju.to === +tFri.dhuhr + 60 * M && !wf.some(x => x.why === 'dhuhr'));
  check('Saturday has no Friday window', !w.some(x => x.why === 'jumuah'));
  const wr = R.faithWindows(tSat, { ramadan: true }), ift = wr.find(x => x.why === 'iftar');
  check('Ramadan mode: the Maghrib window runs from 30 minutes before iftar to 45 after', !!ift && ift.from === +tSat.maghrib - 30 * M && ift.to === +tSat.maghrib + 45 * M && !wr.some(x => x.why === 'maghrib'));
  check('outside Ramadan mode Maghrib is an ordinary 20-minute window', w.find(x => x.why === 'maghrib').to - w.find(x => x.why === 'maghrib').from === 20 * M && !w.some(x => x.why === 'iftar'));
  check('the lengths are labelled [J] in the code', /Every length is \[J\]/.test(src('js/reminders.js')) && same(R.FAITH, { prayerHoldMin: 20, jumuahBeforeMin: 30, jumuahHoldMin: 60, iftarBeforeMin: 30, iftarHoldMin: 45 }));
  // The schedule. A plan whose reminder lands exactly on Asr: 30 minutes after it.
  const pad = n => String(n).padStart(2, '0'), planAt = d => { const x = new Date(+d + 30 * M); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
  const now = new Date(2026, 11, 26, 9).getTime(), plan = { days: [6], time: planAt(tSat.asr) };
  const shift = t => R.faithShift(t, R.faithWindows(P.prayerTimes(new Date(t), o))).at;
  const plain = R.upcomingTraining(plan, { now }), moved = R.upcomingTraining(plan, { now, shift });
  check('without the shift the reminder goes out at the Asr time (the gap)', plain.length === 1 && plain[0].at === asr, plain);
  check('with it, 20 minutes later, the same reminder id, the same day', moved.length === 1 && moved[0].at === asr + 20 * M && moved[0].id === plain[0].id, moved);
  const noon = { days: [6], time: '11:00' };
  check('a reminder nowhere near a prayer is not moved', same(R.upcomingTraining(noon, { now, shift }), R.upcomingTraining(noon, { now })));
  check('a shift that would push a reminder into quiet hours drops it for that day instead', R.upcomingTraining(plan, { now, shift: () => new Date(2026, 11, 26, 23, 30).getTime() }).length === 0);
  // The in-app alert.
  const S = { profile: { remind: true }, plan, prog: {}, sessions: [] }, hold = t => R.faithShift(t, R.faithWindows(P.prayerTimes(new Date(t), o))).why != null;
  check('the in-app alert is held during the window and shows once it has passed', R.trainAlertNow(S, { now: asr + 5 * M }) === true && R.trainAlertNow(S, { now: asr + 5 * M, hold }) === false && R.trainAlertNow(S, { now: asr + 21 * M, hold }) === true);
  check('reminders off stay off; the hold cannot turn one on', R.trainAlertNow({ ...S, profile: { remind: false } }, { now: asr + 21 * M, hold }) === false);
  const app = src('js/app.js');
  check('the app applies it only with prayer times on AND the switch on', /const faithOn = \(\) => \{ try \{ return !!S\.prefs\?\.prayer\?\.on && launchFlag\('faithReminders'\); \} catch \{ return false; \} \};/.test(app));
  check('both the schedule and the alert ask it', /trainSchedule\(S, \{ leadMin: EXP\.leadNow\(S\), skip: gateSkip, shift: faithShiftAt \}\)/.test(app) && /trainAlertNow\(S, \{ skip: gateSkip, hold: faithHold \}\)/.test(app)); }

/* ---------- gap 4: heat numbers carry a source or a [J] label ---------- */
{ const bs = src('js/brain-signals.js'), run = src('js/running.js'), doc = src('docs/roadmap/pakistan-uae.md');
  check('32 and 40 °C (the outdoor heat lines) are labelled [J], with the table they sit beside named', /32 °C \("hot"\) and 40 °C \("extreme"\), are \[J\]/.test(bs) && /weather\.gov\/ama\/heatindex/.test(bs));
  check('the lines themselves did not move', /od === 'very-hot' \|\| t >= 40 \? 'extreme' : od === 'hot' \|\| t >= 32 \? 'hot'/.test(bs));
  check('25 °C on the run plans is labelled [J]', /"About 25 °C" is \[J\]/.test(run));
  check('all three are in the department report with their labels', /32 °C/.test(doc) && /40 °C/.test(doc) && /25 °C/.test(doc) && /\[J\]/.test(doc)); }

/* ---------- gap 11: Urdu that no native reader has checked says so ---------- */
check('the Urdu is recorded as not yet checked, with no reader named', URDU_REVIEW.checked === false && URDU_REVIEW.by === null && URDU_REVIEW.on === null);
check('a "checked" mark may never stand without a name and a date', !URDU_REVIEW.checked || (typeof URDU_REVIEW.by === 'string' && URDU_REVIEW.by.length > 2 && /^\d{4}-\d{2}-\d{2}$/.test(URDU_REVIEW.on || '')));
check('a member who chooses Urdu is told; English shows nothing', urduReviewNote('ur') === URDU_REVIEW_NOTE && urduReviewNote('en') === '' && urduReviewNote(undefined) === '');
check('once a reader has signed, the line goes', urduReviewNote('ur', { checked: true, by: 'A reader', on: '2027-01-01' }) === '');
check('the line is plain, and claims nothing', /not yet been read by a native Urdu reader/.test(URDU_REVIEW_NOTE) && !BANNED.test(URDU_REVIEW_NOTE) && !/review(ed)? by|approved|certified/i.test(URDU_REVIEW_NOTE));
{ const html = src('index.html'), app = src('js/app.js');
  check('it has a place beside both language switches (Me and Nutrition)', /id="pAppLangNote"[^>]*hidden/.test(html) && /id="foodLangNote"[^>]*hidden/.test(html));
  check('and is repainted whenever the language changes', /document\.addEventListener\('qk:lang', paintUrduNote\); paintUrduNote\(\);/.test(app));
  check('the sign-off sheet still says nobody has read it (no review was invented)', /No Urdu-speaking person has read it yet/.test(src('docs/clinical-review/urdu-wording.md'))); }

/* ---------- gap 12: the waist reference the form starts on ---------- */
check('Pakistan, nothing saved yet: the form starts on South Asian', waistRefStart(undefined, { shopsIn: 'pk' }) === 'south-asian' && waistRefStart({}, { shopsIn: 'pk' }) === 'south-asian');
check('a saved answer is never replaced, "Not sure" included', waistRefStart({ region: null }, { shopsIn: 'pk' }) === '' && waistRefStart({ region: 'middle-east' }, { shopsIn: 'pk' }) === '');
check('the UAE and everywhere else: no starting choice', waistRefStart(undefined, { shopsIn: 'ae' }) === '' && waistRefStart(undefined, {}) === '' && waistRefStart(undefined) === '');
check('the South Asian lines are the IDF ones, unchanged: 90 cm men, 80 cm women', WAIST_REF['south-asian'].male === 90 && WAIST_REF['south-asian'].female === 80 && /IDF/.test(WAIST_REF['south-asian'].source));
{ const ui = src('js/lg-ui.js');
  // 26 Dec 2026, deliberate (QK: extremely simple screens, no sources or lists of what is needed): the note is gone; the choice itself is still on the form and still changeable.
  check('the waist reference is a visible choice she can change, without a note', /<select id="lg4Region">/.test(ui) && !/lg4RegionNote/.test(ui));
  check('the model still reads only what was saved (nothing is assumed for her)', /region: mm\.region \|\| null/.test(src('js/lg-model.js'))); }

/* ---------- gap 16: the phone's data-saver setting ---------- */
{ const sw = src('sw.js');
  check('the repair download waits a week, not a day, with data saver on', /const HEAL_EVERY_MS = 24 \* 3600e3, HEAL_EVERY_SAVER_MS = 7 \* 24 \* 3600e3;/.test(sw) && /Date\.now\(\) - \(await lastHeal\(\)\) < \(dataSaver\(\) \? HEAL_EVERY_SAVER_MS : HEAL_EVERY_MS\)\) return;/.test(sw));
  check('a browser that does not offer the setting changes nothing', /const dataSaver = \(\) => \{ try \{ return self\.navigator\?\.connection\?\.saveData === true; \} catch \{ return false; \} \};/.test(sw));
  check('the week is labelled [J]', /\[J\] 7 days/.test(sw));
  // 2026-12-25: was v333 on the department branch. Batch 4 merged three branches that each add files to the offline
  // list, so the integrator moved the number to v334 once, at merge. The check now pins that number.
  check('the version number is the one set at the batch-4 merge', /const CACHE = 'shred-qk-v353';/.test(sw)); } // 31 Dec 2026: v352, the version after 351. 30 Dec 2026: v349, one final version. v348: page links, lifts forecast, Food, Cycle, Running and Skin pages. 29 Dec 2026: v347, first weights, blood safety and the 41 training plans. 28 Dec 2026: v343, with the approved digital twin, sleep and HRV fixes. 28 Dec 2026: v342, the version after 340 (blood results, heart rate, client retention, camera, scanner, simpler screens). 27 Dec 2026: v340. 26 Dec 2026: v337, set when batch 4 joined the injury, female, community and brief work

/* ---------- gap 5: air quality is not built (it needs an outside data service) ---------- */
{ const js = ['js/weather.js', 'js/run-guard.js', 'js/brain-signals.js', 'js/outside.js'].map(src).join('\n'), doc = src('docs/roadmap/pakistan-uae.md');
  check('no air-quality request was added', !/air[-_ ]?quality|us_aqi|pm2_5|\baqi\b/i.test(js));
  check('it is written under Needs QK', /Needs QK[\s\S]*[Aa]ir quality/.test(doc)); }

/* ---------- words ---------- */
{ const mine = [P.JUMUAH, URDU_REVIEW_NOTE, 'Started on South Asian because you chose Pakistan at sign-up. Change it if another fits you better. It counts once you save.', ' With prayer times on, a reminder that would land on a prayer time, Friday prayer or iftar waits until after it.', P.METHODS.jafari.name];
  check('none of the new lines uses a word the app never uses, or promises a result', mine.every(t => !BANNED.test(t)), mine.filter(t => BANNED.test(t)));
  check('the new reminder line is in the app as written', src('js/app.js').includes(mine[3])); }

console.log(fails ? `\n${fails} failed` : '\npkuae-fit: all pass');
process.exit(fails ? 1 : 0);
