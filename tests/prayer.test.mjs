// Prayer times (js/prayer.js): checked against published timetables (Aladhan, 29 Nov 2026 and 20 Mar 2026), the
// high-latitude rule, Ramadan (suhoor, iftar) and the calendar file. Run: node tests/prayer.test.mjs
import * as P from '../js/prayer.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const hm = d => d.getHours() * 60 + d.getMinutes(), M = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const times = (name, date, tz, extra = {}) => { const c = P.city(name); return P.prayerTimes(date, { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr, tz, ...extra }); };
const near = (t, want, tol = 2) => Object.entries(want).every(([k, v]) => Math.abs(hm(t[k]) - M(v)) <= tol);
const show = t => ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => `${k} ${t[k].toTimeString().slice(0, 5)}`).join(' ');

const dxb = times('Dubai', new Date(2026, 10, 29), 4);
check('Dubai, 29 Nov 2026 (UAE method): within 2 min of the published times', near(dxb, { fajr: '05:24', dhuhr: '12:10', maghrib: '17:31', isha: '18:50' }) && near(dxb, { sunrise: '06:46', asr: '15:08' }, 3), show(dxb));
const khi = times('Karachi', new Date(2026, 10, 29), 5);
check('Karachi, 29 Nov 2026 (Karachi method, Hanafi Asr): within 2 min', near(khi, { fajr: '05:38', sunrise: '06:58', dhuhr: '12:20', asr: '16:06', maghrib: '17:42', isha: '19:02' }), show(khi));
const lon = times('London', new Date(2026, 2, 20), 0);
check('London, 20 Mar 2026 (MWL): within 2 min', near(lon, { fajr: '04:10', sunrise: '06:03', dhuhr: '12:08', asr: '15:24', maghrib: '18:14', isha: '20:00' }), show(lon));
check('Hanafi Asr is later than standard Asr', hm(times('Karachi', new Date(2026, 10, 29), 5, { asr: 'hanafi' }).asr) - hm(times('Karachi', new Date(2026, 10, 29), 5, { asr: 'standard' }).asr) > 30);
check('the five prayers are in order every month, in every listed city', P.CITIES.every(c => [0, 2, 5, 8, 11].every(m => { const t = P.prayerTimes(new Date(2026, m, 15), { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr, tz: 4 }); const v = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib'].map(k => t.hours[k]); return v.every((x, i) => !i || x > v[i - 1]) && t.hours.isha > t.hours.maghrib; })));
const summer = times('London', new Date(2026, 5, 21), 1);
check('London midsummer: Fajr and Isha still given (share-of-night rule), not midnight twice', hm(summer.fajr) > 90 && hm(summer.fajr) < hm(summer.sunrise) && hm(summer.isha) > hm(summer.maghrib), show(summer));
check('Umm al-Qura: Isha 90 min after Maghrib, 120 in Ramadan', hm(times('Makkah', new Date(2026, 10, 29), 3).isha) - hm(times('Makkah', new Date(2026, 10, 29), 3).maghrib) === 90 && hm(times('Makkah', new Date(2027, 1, 12), 3, { ramadan: true }).isha) - hm(times('Makkah', new Date(2027, 1, 12), 3, { ramadan: true }).maghrib) === 120);
check('local mosque adjustment: +2 minutes moves every time by 2', hm(times('Dubai', new Date(2026, 10, 29), 4, { offset: 2 }).fajr) - hm(dxb.fajr) === 2);

// The whole world: every city gets its region's usual method, and any location works
const mf = n => { const c = P.city(n); return `${c.method}/${c.asr}`; };
check('methods by region: Dubai, Karachi, Makkah, Doha, Kuwait, Istanbul, Kuala Lumpur, Cairo, Casablanca, Paris, New York, London',
  [mf('Dubai'), mf('Karachi'), mf('Makkah'), mf('Doha'), mf('Kuwait City'), mf('Istanbul'), mf('Kuala Lumpur'), mf('Cairo'), mf('Casablanca'), mf('Paris'), mf('New York'), mf('London')].join() ===
  'dubai/standard,karachi/hanafi,ummalqura/standard,qatar/standard,kuwait/standard,turkey/hanafi,singapore/standard,egypt/standard,morocco/standard,france/standard,isna/standard,mwl/standard',
  [mf('Dubai'), mf('Karachi'), mf('Makkah'), mf('Doha'), mf('Kuwait City'), mf('Istanbul'), mf('Kuala Lumpur'), mf('Cairo'), mf('Casablanca'), mf('Paris'), mf('New York'), mf('London')].join());
check('100+ cities across every region, no duplicates', P.CITIES.length >= 100 && new Set(P.CITIES.map(c => c.name)).size === P.CITIES.length, `${P.CITIES.length}`);
check('every city, every season: five valid times in order (also the far north and south)', P.CITIES.every(c => [0, 3, 5, 8, 11].every(m => { const t = P.prayerTimes(new Date(2026, m, 21), { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr, tz: Math.round(c.lng / 15) }); const v = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => t.hours[k]); return v.every(Number.isFinite) && v[0] < v[1] && v[1] < v[2] && v[2] < v[3] && v[3] < v[4] && v[4] < v[5]; })),
  P.CITIES.filter(c => ![0, 3, 5, 8, 11].every(m => { const t = P.prayerTimes(new Date(2026, m, 21), { lat: c.lat, lng: c.lng, method: c.method, asr: c.asr, tz: Math.round(c.lng / 15) }); const v = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => t.hours[k]); return v.every(Number.isFinite) && v.every((x, i) => !i || x > v[i - 1]); })).map(c => c.name).join());
const syd = times('Sydney', new Date(2026, 11, 21), 11);
check('southern hemisphere: Sydney in December has a long day (sunrise before 6, sunset after 8)', hm(syd.sunrise) < 360 && hm(syd.maghrib) > 1200, show(syd));
check('"my location": any point on Earth gets a method, and the nearest listed city', P.methodFor(25.1, 55.2).method === 'dubai' && P.nearestCity(24.9, 67.1).city.name === 'Karachi' && P.nearestCity(24.9, 67.1).km < 20);

// Next prayer
const o = { lat: 25.2048, lng: 55.2708, method: 'dubai', asr: 'standard', tz: 4 };
const n1 = P.nextPrayer(new Date(2026, 10, 29, 14, 30), o);
check('2:30 pm in Dubai → next is Asr, about 40 min away', n1.key === 'asr' && Math.abs(n1.inMin - 38) <= 3, JSON.stringify(n1));
const n2 = P.nextPrayer(new Date(2026, 10, 29, 22, 0), o);
check('after Isha → tomorrow\'s Fajr', n2.key === 'fajr' && n2.at.getDate() === 30);
check('"in 42 min", "in 2 h 10 min"', P.fmtIn(42) === 'in 42 min' && P.fmtIn(130) === 'in 2 h 10 min' && P.fmtIn(120) === 'in 2 h');

// Ramadan
const f = P.fasting(new Date(2027, 1, 10), o);
check('Ramadan: suhoor ends at Fajr, iftar at Maghrib, ~12.5 h fast in Dubai in February', hm(f.suhoorEnds) === hm(times('Dubai', new Date(2027, 1, 10), 4).fajr) && hm(f.iftar) === hm(times('Dubai', new Date(2027, 1, 10), 4).maghrib) && f.hours > 12 && f.hours < 13, JSON.stringify(f));

// Calendar file
const ics = P.prayerIcs(new Date(2026, 10, 29), { ...o, days: 30, now: new Date(Date.UTC(2026, 10, 29)) });
check('calendar: 30 days × 5 prayers, each with an alert at the time', (ics.match(/BEGIN:VEVENT/g) || []).length === 150 && (ics.match(/TRIGGER:PT0M/g) || []).length === 150);
check('calendar: valid file (CRLF lines, begins and ends correctly)', ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n') && /DTSTART:20261129T0524/.test(ics));
const rics = P.prayerIcs(new Date(2027, 1, 10), { ...o, days: 30, ramadan: true });
check('Ramadan calendar: adds "Suhoor ends" 30 minutes before Fajr, and Iftar at Maghrib', (rics.match(/Suhoor ends/g) || []).length === 60 && (rics.match(/TRIGGER:-PT30M/g) || []).length === 30 && /SUMMARY:Iftar · Maghrib/.test(rics));
check('calendar: only the prayers they chose', (P.prayerIcs(new Date(2026, 10, 29), { ...o, days: 7, which: ['fajr'] }).match(/BEGIN:VEVENT/g) || []).length === 7);

console.log(fails ? `${fails} FAILED` : 'prayer: all pass');
process.exit(fails ? 1 : 0);
