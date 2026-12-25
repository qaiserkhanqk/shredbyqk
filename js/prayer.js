// Prayer times, worked out on the phone from the sun's position (no internet, nothing uploaded), and a calendar file
// with an alert at each prayer so the reminder works with the app closed. Off unless the client turns it on.
//
// Method: the standard astronomical calculation used by national authorities. Fajr and Isha are when the sun is a set
// angle below the horizon; the angle depends on the authority (METHODS). Asr is when a shadow is 1× (most schools) or
// 2× (Hanafi) the object's length plus its noon shadow. Times are in the phone's own time zone.
// Local mosques can differ by a few minutes (moon sighting, safety margins): the settings say so, and there is a
// minutes adjustment. Pure; tested by tests/prayer.test.mjs.
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(Math.min(1, Math.max(-1, x)))), acot = x => deg(Math.atan(1 / x));
const fix = (a, n) => ((a % n) + n) % n;

// Fajr and Isha sun angles by authority. ishaMin: Isha a fixed time after Maghrib (Umm al-Qura; 120 min in Ramadan).
// adjust: minutes the authority adds (the UAE timetable's safety margins, as published).
export const METHODS = Object.freeze({
  mwl: { name: 'Muslim World League', fajr: 18, isha: 17 },
  dubai: { name: 'UAE (GAIAE)', fajr: 18.2, isha: 18.2, adjust: { dhuhr: 3, maghrib: 3 } },
  karachi: { name: 'Karachi (University of Islamic Sciences)', fajr: 18, isha: 18 },
  ummalqura: { name: 'Umm al-Qura, Makkah', fajr: 18.5, ishaMin: 90 },
  qatar: { name: 'Qatar', fajr: 18, ishaMin: 90 },
  kuwait: { name: 'Kuwait', fajr: 18, isha: 17.5 },
  egypt: { name: 'Egyptian General Authority', fajr: 19.5, isha: 17.5 },
  turkey: { name: 'Turkey (Diyanet)', fajr: 18, isha: 17 },
  singapore: { name: 'Singapore, Malaysia, Indonesia', fajr: 20, isha: 18 },
  morocco: { name: 'Morocco', fajr: 19, isha: 17 },
  algeria: { name: 'Algeria, Tunisia', fajr: 18, isha: 17 },
  france: { name: 'France (UOIF)', fajr: 12, isha: 12 },
  russia: { name: 'Russia', fajr: 16, isha: 15 },
  isna: { name: 'North America (ISNA)', fajr: 15, isha: 15 },
  // 25 Dec 2026 (Pakistan and UAE fit). Jafari (Shia Ithna-Ashari): Fajr 16°, Isha 14°, and Maghrib when the sun is 4°
  // below the horizon (the redness in the east has passed overhead) instead of at sunset. Source: PrayTimes.org,
  // "Prayer Times Calculation", the row "Leva Research Institute, Qum" and its note on Maghrib (read 25 Dec 2026).
  // Never chosen by the app: it is one more choice in the method list for the member who wants it.
  jafari: { name: 'Jafari (Leva Institute, Qum)', fajr: 16, isha: 14, maghribAngle: 4 },
});
/** The usual method and Asr rule for a place on Earth (changeable in settings). Small countries are checked first. */
export function methodFor(lat, lng) {
  const box = (la0, la1, lo0, lo1) => lat >= la0 && lat <= la1 && lng >= lo0 && lng <= lo1;
  if (box(24.4, 26.3, 50.7, 51.7)) return { method: 'qatar', asr: 'standard' };
  if (box(28.5, 30.2, 46.5, 48.6)) return { method: 'kuwait', asr: 'standard' };
  if (box(22.5, 26.5, 51.7, 56.6)) return { method: 'dubai', asr: 'standard' };
  if (box(16, 32.2, 34.5, 55.7)) return { method: 'ummalqura', asr: 'standard' };
  if (box(5, 38.5, 60, 93)) return { method: 'karachi', asr: 'hanafi' };          // Pakistan, India, Bangladesh, Afghanistan
  if (box(35.8, 42.2, 25.6, 45)) return { method: 'turkey', asr: 'hanafi' };
  if (box(-11, 8, 95, 141)) return { method: 'singapore', asr: 'standard' };
  if (box(21.5, 32, 24.7, 34.5)) return { method: 'egypt', asr: 'standard' };
  if (box(27, 36, -13.5, -1)) return { method: 'morocco', asr: 'standard' };
  if (box(18.9, 37.6, -1, 11.6)) return { method: 'algeria', asr: 'standard' };
  if (box(41.3, 51.2, -5.2, 8.3)) return { method: 'france', asr: 'standard' };
  if (box(41, 82, 27, 180) && lat > 50) return { method: 'russia', asr: 'hanafi' };
  if (box(14, 72, -170, -50)) return { method: 'isna', asr: 'standard' };
  return { method: 'mwl', asr: 'standard' };
}
// A list of cities around the world so nobody has to share their location ("Use my location" covers everywhere else).
export const CITIES = Object.freeze([
  // UAE and the Gulf
  ['Dubai', 25.2048, 55.2708], ['Abu Dhabi', 24.4539, 54.3773], ['Sharjah', 25.3463, 55.4209], ['Ajman', 25.4052, 55.5136], ['Al Ain', 24.2075, 55.7447],
  ['Ras Al Khaimah', 25.8007, 55.9762], ['Fujairah', 25.1288, 56.3265],
  // 25 Dec 2026: the rest of the app's UAE list (js/cities.js CITIES_BY.ae). Same source and date as the Pakistan
  // cities below. 'Dibba' uses the article "Dibba Al-Fujairah" [J: the UAE's larger Dibba]; 'Ruwais' uses the article
  // Wikipedia now files it under, "Al Dhannah".
  ['Umm Al Quwain', 25.5533, 55.5475], ['Khor Fakkan', 25.3333, 56.35], ['Kalba', 25.0742, 56.3553], ['Dibba', 25.5836, 56.2556], ['Madinat Zayed', 23.6522, 53.6536], ['Ruwais', 24.1033, 52.5836],
  ['Riyadh', 24.7136, 46.6753], ['Jeddah', 21.4858, 39.1925], ['Makkah', 21.3891, 39.8579],
  ['Madinah', 24.5247, 39.5692], ['Dammam', 26.4207, 50.0888], ['Doha', 25.2854, 51.531], ['Kuwait City', 29.3759, 47.9774], ['Manama', 26.2285, 50.586], ['Muscat', 23.588, 58.3829],
  // Pakistan, India, Bangladesh, Afghanistan
  ['Karachi', 24.8607, 67.0011], ['Lahore', 31.5204, 74.3587], ['Islamabad', 33.6844, 73.0479], ['Rawalpindi', 33.5651, 73.0169], ['Peshawar', 34.0151, 71.5249],
  ['Faisalabad', 31.4504, 73.135], ['Multan', 30.1575, 71.5249], ['Quetta', 30.1798, 66.975], ['Hyderabad (Sindh)', 25.396, 68.3578], ['Sialkot', 32.4945, 74.5229],
  ['Gujranwala', 32.1877, 74.1945],
  // 25 Dec 2026 (Pakistan and UAE fit): the rest of the app's own Pakistan city list (js/cities.js CITIES_BY.pk), so a
  // member finds her own city here. Coordinates: the English Wikipedia article for each city (its "coordinates" field,
  // read through the Wikipedia API on 25 Dec 2026), to 4 decimal places. A place a few kilometres off moves a prayer
  // time by seconds, not minutes. Named as the app names them: 'Wah Cantt' is the article "Wah Cantonment",
  // 'Mingora (Swat)' is "Mingora", 'Mirpur (AJK)' is "Mirpur, Azad Kashmir".
  ['Bahawalpur', 29.3956, 71.6836], ['Sargodha', 32.0836, 72.6711], ['Sukkur', 27.7061, 68.8483], ['Larkana', 27.5583, 68.2111], ['Sheikhupura', 31.7111, 73.9878],
  ['Rahim Yar Khan', 28.42, 70.3], ['Jhang', 31.2694, 72.3161], ['Dera Ghazi Khan', 30.0331, 70.64], ['Gujrat', 32.5739, 74.0789], ['Sahiwal', 30.6611, 73.1083],
  ['Wah Cantt', 33.7714, 72.7518], ['Mardan', 34.2012, 72.0258], ['Kasur', 31.1167, 74.45], ['Okara', 30.8092, 73.4536], ['Mingora (Swat)', 34.7717, 72.36],
  ['Nawabshah', 26.2442, 68.41], ['Chiniot', 31.7194, 72.9842], ['Kotri', 25.374, 68.3013], ['Kamoke', 31.9736, 74.2228], ['Hafizabad', 32.0714, 73.6878],
  ['Sadiqabad', 28.3, 70.1167], ['Mirpur Khas', 25.525, 69.0158], ['Burewala', 30.1592, 72.6817], ['Kohat', 33.59, 71.4397], ['Khanewal', 30.3, 71.9333],
  ['Dera Ismail Khan', 31.8314, 70.9019], ['Abbottabad', 34.1558, 73.2194], ['Mansehra', 34.3339, 73.2014], ['Jhelum', 32.9425, 73.7256], ['Chakwal', 32.9303, 72.8556],
  ['Attock', 33.7667, 72.3667], ['Mandi Bahauddin', 32.5797, 73.4814], ['Muzaffargarh', 30.0742, 71.1906], ['Vehari', 30.0419, 72.3528], ['Bannu', 32.9864, 70.6044],
  ['Nowshera', 34.0153, 71.9747], ['Swabi', 34.1202, 72.4702], ['Charsadda', 34.15, 71.7333], ['Taxila', 33.7458, 72.7875], ['Murree', 33.9042, 73.3903],
  ['Muzaffarabad', 34.3583, 73.4722], ['Mirpur (AJK)', 33.15, 73.7333], ['Gilgit', 35.9208, 74.3083], ['Skardu', 35.2903, 75.6444], ['Turbat', 26.0042, 63.0606],
  ['Gwadar', 25.1264, 62.3225], ['Khuzdar', 27.8, 66.6167],
  ['Delhi', 28.6139, 77.209], ['Mumbai', 19.076, 72.8777], ['Hyderabad (India)', 17.385, 78.4867], ['Lucknow', 26.8467, 80.9462],
  ['Bengaluru', 12.9716, 77.5946], ['Kolkata', 22.5726, 88.3639], ['Srinagar', 34.0837, 74.7973], ['Dhaka', 23.8103, 90.4125], ['Chittagong', 22.3569, 91.7832], ['Kabul', 34.5553, 69.2075], ['Colombo', 6.9271, 79.8612],
  // Middle East and North Africa
  ['Cairo', 30.0444, 31.2357], ['Alexandria', 31.2001, 29.9187], ['Amman', 31.9454, 35.9284], ['Jerusalem', 31.7683, 35.2137], ['Beirut', 33.8938, 35.5018], ['Damascus', 33.5138, 36.2765],
  ['Baghdad', 33.3152, 44.3661], ['Tehran', 35.6892, 51.389], ['Istanbul', 41.0082, 28.9784], ['Ankara', 39.9334, 32.8597], ['Casablanca', 33.5731, -7.5898], ['Rabat', 34.0209, -6.8416],
  ['Algiers', 36.7538, 3.0588], ['Tunis', 36.8065, 10.1815], ['Tripoli', 32.8872, 13.1913], ['Khartoum', 15.5007, 32.5599],
  // Africa
  ['Lagos', 6.5244, 3.3792], ['Kano', 12.0022, 8.592], ['Nairobi', -1.2921, 36.8219], ['Mogadishu', 2.0469, 45.3182], ['Dar es Salaam', -6.7924, 39.2083], ['Johannesburg', -26.2041, 28.0473], ['Cape Town', -33.9249, 18.4241], ['Dakar', 14.7167, -17.4677],
  // South-East and East Asia, Oceania
  ['Kuala Lumpur', 3.139, 101.6869], ['Singapore', 1.3521, 103.8198], ['Jakarta', -6.2088, 106.8456], ['Surabaya', -7.2575, 112.7521], ['Bangkok', 13.7563, 100.5018], ['Manila', 14.5995, 120.9842],
  ['Hong Kong', 22.3193, 114.1694], ['Beijing', 39.9042, 116.4074], ['Tokyo', 35.6762, 139.6503], ['Seoul', 37.5665, 126.978], ['Sydney', -33.8688, 151.2093], ['Melbourne', -37.8136, 144.9631], ['Auckland', -36.8509, 174.7645],
  // Europe and Central Asia
  ['London', 51.5074, -0.1278], ['Birmingham', 52.4862, -1.8904], ['Manchester', 53.4808, -2.2426], ['Bradford', 53.796, -1.7594], ['Glasgow', 55.8642, -4.2518], ['Dublin', 53.3498, -6.2603],
  ['Paris', 48.8566, 2.3522], ['Berlin', 52.52, 13.405], ['Frankfurt', 50.1109, 8.6821], ['Amsterdam', 52.3676, 4.9041], ['Brussels', 50.8503, 4.3517], ['Madrid', 40.4168, -3.7038], ['Barcelona', 41.3874, 2.1686],
  ['Rome', 41.9028, 12.4964], ['Milan', 45.4642, 9.19], ['Vienna', 48.2082, 16.3738], ['Stockholm', 59.3293, 18.0686], ['Oslo', 59.9139, 10.7522], ['Copenhagen', 55.6761, 12.5683], ['Sarajevo', 43.8563, 18.4131],
  ['Moscow', 55.7558, 37.6173], ['Kazan', 55.8304, 49.0661], ['Tashkent', 41.2995, 69.2401], ['Almaty', 43.222, 76.8512], ['Baku', 40.4093, 49.8671],
  // Americas
  ['New York', 40.7128, -74.006], ['Toronto', 43.6532, -79.3832], ['Chicago', 41.8781, -87.6298], ['Houston', 29.7604, -95.3698], ['Dallas', 32.7767, -96.797], ['Los Angeles', 34.0522, -118.2437],
  ['Washington DC', 38.9072, -77.0369], ['Detroit', 42.3314, -83.0458], ['Vancouver', 49.2827, -123.1207], ['Montreal', 45.5019, -73.5674], ['Mexico City', 19.4326, -99.1332], ['São Paulo', -23.5558, -46.6396], ['Buenos Aires', -34.6037, -58.3816],
].map(([name, lat, lng]) => Object.freeze({ name, lat, lng, ...methodFor(lat, lng) })));
/** The nearest listed city to a place (for naming "my location"), with the distance in km. */
export function nearestCity(lat, lng) {
  let best = null;
  for (const c of CITIES) { const dLat = rad(c.lat - lat), dLng = rad(c.lng - lng) * Math.cos(rad((c.lat + lat) / 2)), km = 6371 * Math.sqrt(dLat * dLat + dLng * dLng); if (!best || km < best.km) best = { city: c, km: Math.round(km) }; }
  return best;
}
export const city = name => CITIES.find(c => c.name === name) || null;
// 25 Dec 2026 (five-star roadmap batch 4: Pakistan and UAE fit). Where prayer times START for a new member, from what
// she has already told the app: the country at sign-up (profile.shopsIn) and her city on Nutrition (S.food.city).
// Before this every member started on Dubai with the Dubai method, so a member in Lahore who switched prayer times on
// saw Dubai's times (about an hour and a half out) until she found the city list.
//   - Her own city when it is in the list above (Nutrition's "Hyderabad" in Pakistan is "Hyderabad (Sindh)" here).
//   - Otherwise the largest listed city of her country: Karachi for Pakistan, Dubai for the UAE. [J] A starting point
//     only; the method and Asr rule are then right for the country, and the city list opens with the switch.
//   - Any other country, or none saved: Dubai, as before (unchanged).
// Nothing is switched on by this, and a member's saved choice is never changed.
const COUNTRY_START = Object.freeze({ pk: 'Karachi', ae: 'Dubai' });
const CITY_ALIAS = Object.freeze({ pk: { Hyderabad: 'Hyderabad (Sindh)' } });
/** { city, method, asr, own } : own is true when the city is the member's own, false when it is the country's start. */
export function defaultFor({ shopsIn = '', city: name = '' } = {}) {
  const mine = city(CITY_ALIAS[shopsIn]?.[name] || name);
  // Her city must be in her country: "Hyderabad" saved by a UAE member must not become Hyderabad, India.
  const fits = mine && (!COUNTRY_START[shopsIn] || mine.method === city(COUNTRY_START[shopsIn]).method);
  const c = (fits && mine) || city(COUNTRY_START[shopsIn]) || CITIES[0];
  return { city: c.name, method: c.method, asr: c.asr, own: !!(fits && mine) };
}
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const NAMES = Object.freeze({ fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' });
// 25 Dec 2026 (Pakistan and UAE fit): on a Friday the midday prayer is named for what it is that day. The time is the
// same Dhuhr time worked out above; a mosque sets its own time for the sermon and the prayer, and the settings already
// say local mosques can differ. Only the name changes, and only for a member who has switched prayer times on.
export const JUMUAH = "Dhuhr (Jumu'ah)";
/** The name of a prayer on a given day: Dhuhr reads "Dhuhr (Jumu'ah)" on a Friday (the phone's own day). */
export const nameOn = (key, date) => (key === 'dhuhr' && new Date(date).getDay() === 5 ? JUMUAH : NAMES[key]);

/** Sun declination (degrees) and equation of time (hours) for a Julian date. */
function sun(jd) {
  const d = jd - 2451545.0, g = fix(357.529 + 0.98560028 * d, 360), q = fix(280.459 + 0.98564736 * d, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * d;
  const RA = deg(Math.atan2(cos(e) * sin(L), cos(L))) / 15;
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
}
const julian = (y, m, d) => { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; };

/**
 * Prayer times for one day, as hours after local midnight (fractions) and as Date objects.
 * @param {Date} date the day (local)
 * @param {{lat: number, lng: number, method?: string, asr?: 'standard'|'hanafi', tz?: number, ramadan?: boolean, offset?: number}} o
 *   tz: hours from UTC (default: the phone's zone on that day); offset: minutes added to every time (local mosque)
 * @returns {{fajr, sunrise, dhuhr, asr, maghrib, isha}: Date} plus .hours with the same keys in decimal hours
 */
export function prayerTimes(date, { lat, lng, method = 'mwl', asr = 'standard', tz, ramadan = false, offset = 0 } = {}) {
  const M = METHODS[method] || METHODS.mwl, y = date.getFullYear(), mo = date.getMonth() + 1, d = date.getDate();
  const zone = tz ?? -new Date(y, mo - 1, d, 12).getTimezoneOffset() / 60;
  const jd0 = julian(y, mo, d) - lng / (15 * 24);
  const at = h => sun(jd0 + h / 24);                                   // sun position at about that time of day
  const noon = h => fix(12 - at(h).eqt, 24);                            // midday, before the zone and longitude shift
  const hourAngle = (angle, h) => { const D = at(h).decl; return acos((-sin(angle) - sin(lat) * sin(D)) / (cos(lat) * cos(D))) / 15; };
  const asrAngle = (factor, h) => { const D = at(h).decl; return acos((sin(acot(factor + tan(Math.abs(lat - D)))) - sin(lat) * sin(D)) / (cos(lat) * cos(D))) / 15; };
  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) t = {                                    // second pass uses the first pass's times
    fajr: noon(t.fajr) - hourAngle(M.fajr, t.fajr), sunrise: noon(t.sunrise) - hourAngle(0.833, t.sunrise), dhuhr: noon(t.dhuhr),
    asr: noon(t.asr) + asrAngle(asr === 'hanafi' ? 2 : 1, t.asr), maghrib: noon(t.maghrib) + hourAngle(M.maghribAngle || 0.833, t.maghrib),
    isha: M.ishaMin ? 0 : noon(t.isha) + hourAngle(M.isha, t.isha),
  };
  // High latitudes in summer: the sun never gets that far below the horizon. Then Fajr and Isha use the "angle-based"
  // rule: a share of the night (angle ÷ 60) before sunrise and after sunset.
  const reached = (angle, h) => { const D = at(h).decl; return Math.abs((-sin(angle) - sin(lat) * sin(D)) / (cos(lat) * cos(D))) <= 1; };
  const sunset = M.maghribAngle ? noon(t.maghrib) + hourAngle(0.833, t.maghrib) : t.maghrib; // Jafari Maghrib is after sunset; the night is still sunset to sunrise
  const night = 24 - (sunset - t.sunrise);
  if (!reached(M.fajr, t.fajr) || t.sunrise - t.fajr > night * M.fajr / 60 + 0.01 && Math.abs(lat) > 48) t.fajr = t.sunrise - night * M.fajr / 60;
  if (!M.ishaMin && (!reached(M.isha, t.isha) || t.isha - sunset > night * M.isha / 60 + 0.01 && Math.abs(lat) > 48)) t.isha = sunset + night * M.isha / 60;
  const shift = zone - lng / 15, hours = {};
  for (const k of Object.keys(t)) hours[k] = t[k] + shift + ((M.adjust?.[k] || 0) + offset) / 60;
  if (M.ishaMin) hours.isha = hours.maghrib + (ramadan ? 120 : M.ishaMin) / 60;
  const out = { hours };
  for (const k of Object.keys(hours)) { const mins = Math.round(hours[k] * 60); out[k] = new Date(y, mo - 1, d, Math.floor(mins / 60), mins % 60, 0, 0); }
  return out;
}
/** The next prayer from `now` (tomorrow's Fajr after Isha): { key, name, at, inMin }. */
export function nextPrayer(now, o) {
  const t = prayerTimes(now, o);
  for (const k of PRAYERS) if (t[k] > now) return { key: k, name: nameOn(k, t[k]), at: t[k], inMin: Math.round((t[k] - now) / 60000) };
  const tm = new Date(now); tm.setDate(tm.getDate() + 1); const f = prayerTimes(tm, o).fajr;
  return { key: 'fajr', name: NAMES.fajr, at: f, inMin: Math.round((f - now) / 60000) };
}
export const fmtTime = d => d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)/i, (m, x) => ' ' + x.toLowerCase());
export const fmtIn = min => (min < 60 ? `in ${min} min` : `in ${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
/** Ramadan: suhoor ends at Fajr, iftar is at Maghrib. */
export const fasting = (date, o) => { const t = prayerTimes(date, { ...o, ramadan: true }); return { suhoorEnds: t.fajr, iftar: t.maghrib, hours: Math.round((t.maghrib - t.fajr) / 36e5 * 10) / 10 }; };

/* ---------- Calendar file: an alert at each prayer for the next days (works with the app closed) ---------- */
const pad = n => String(n).padStart(2, '0');
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
/**
 * @param {Date} from first day  @param {object} o as prayerTimes, plus { days = 30, which = PRAYERS, ramadan, place }
 * In Ramadan mode it also adds "Suhoor ends in 30 minutes" before Fajr, and Maghrib is titled "Iftar · Maghrib".
 */
export function prayerIcs(from, { days = 30, which = PRAYERS, place = '', now = new Date(), ...o } = {}) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shred by QK//Prayer times//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const utc = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const ev = (uid, at, title, alarm, lead = 0) => L.push('BEGIN:VEVENT', `UID:${uid}@shredbyqk`, `DTSTAMP:${utc}`, `DTSTART:${stamp(at)}`, `DTEND:${stamp(new Date(at.getTime() + 10 * 60e3))}`,
    `SUMMARY:${title}`, ...(place ? [`LOCATION:${place.replace(/([,;\\])/g, '\\$1')}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${alarm}`, `TRIGGER:${lead ? `-PT${lead}M` : 'PT0M'}`, 'END:VALARM', 'END:VEVENT');
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i), t = prayerTimes(day, o), key = stamp(day).slice(0, 8);
    for (const k of which) ev(`prayer-${k}-${key}`, t[k], o.ramadan && k === 'maghrib' ? 'Iftar · Maghrib' : nameOn(k, t[k]), o.ramadan && k === 'maghrib' ? 'Time for iftar. Maghrib.' : `Time for ${nameOn(k, t[k])}.`);
    if (o.ramadan) ev(`suhoor-${key}`, t.fajr, 'Suhoor ends (Fajr)', 'Suhoor ends in 30 minutes. Drink water now.', 30);
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
