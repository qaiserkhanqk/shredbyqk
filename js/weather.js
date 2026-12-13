// Weather for an outdoor session (QK intelligence brief, 12 Dec 2026, I04 and section 02). One provider interface,
// a freshness rule, a manual fallback and fixtures for tests. Pure apart from refresh(), which takes the fetch function.
//   • Off by default. On, it sends only a rough location (the city the person picked, rounded to about 10 km) to the
//     forecast service. No health data, no name, no account.
//   • Only a session the person marked as outdoors gets weather advice. A gym or unknown venue gets none, so the same
//     hot hour gives advice to the outdoor run and nothing to the air-conditioned gym.
//   • The forecast for the planned hour is used, and only if it was fetched in the last 3 hours (else withheld, and
//     the app says so). What the person reports ("hot", "very hot") always wins over the forecast.
//   • Temperature alone never sets an amount of water or salt; fluid limits the person entered stay as they are
//     (js/hydration.js and js/brain-rules.js keep to that).
export const STALE_MINUTES = 180;
export const PROVIDER = 'Open-Meteo (no key, no account)';
const r1 = v => Math.round(v * 10) / 10;

/** About 10 km: enough for weather, not enough to find a home. */
export const coarse = (lat, lng) => ({ lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10 });

/** The request: hourly temperature and feels-like for 2 days, local time. Only lat/lng go out. */
export function urlFor({ lat, lng }) {
  const c = coarse(lat, lng);
  return `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&hourly=temperature_2m,apparent_temperature&forecast_days=2&timezone=auto`;
}

/** Provider JSON → { hours: { 'YYYY-MM-DDTHH:00': { t, feels } } } or null when the shape is wrong. */
export function parse(json) {
  const h = json?.hourly; if (!h || !Array.isArray(h.time) || !Array.isArray(h.temperature_2m)) return null;
  const hours = {};
  h.time.forEach((t, i) => { const v = h.temperature_2m[i]; if (Number.isFinite(v)) hours[t.slice(0, 13) + ':00'] = { t: r1(v), feels: Number.isFinite(h.apparent_temperature?.[i]) ? r1(h.apparent_temperature[i]) : null }; });
  return Object.keys(hours).length ? { hours } : null;
}

/** The forecast for one local hour, or why there is none. fc = { fetchedAt, hours }. */
export function atHour(fc, dateKey, hhmm, now = Date.now()) {
  if (!fc?.hours) return { tempC: null, why: 'no forecast' };
  if (now - (fc.fetchedAt || 0) > STALE_MINUTES * 60e3) return { tempC: null, why: 'the forecast is more than 3 hours old', stale: true };
  const hh = String(hhmm || '').match(/^(\d{1,2})/)?.[1]; if (hh == null) return { tempC: null, why: 'no planned time' };
  const x = fc.hours[`${dateKey}T${hh.padStart(2, '0')}:00`];
  if (!x) return { tempC: null, why: 'no forecast for that hour' };
  return { tempC: x.feels ?? x.t, air: x.t, why: null };
}

/**
 * The temperature today's brain should use for the session, with where it came from.
 * o = { fc, dateKey, time: 'HH:MM', venue: 'outdoor'|'hot'|'very-hot'|undefined (the person's own mark), now, place? (the chosen city) }
 * Returns { tempC|null, source: 'forecast'|null, note } — the person's own mark is read separately (js/brain-signals.js).
 */
export function sessionTemp(o = {}) {
  if (!o.venue) return { tempC: null, source: null, note: 'Indoor or not marked as outdoors: no weather advice.' };
  if (o.venue !== 'outdoor') return { tempC: null, source: null, note: 'You said it is hot: that is used, not the forecast.' };
  // A forecast for another city is no forecast (13 Dec 2026 review, recovery.md R5). Only checked when the place is given.
  if (o.place !== undefined && !samePlace(o.fc, o.place)) return { tempC: null, source: null, note: 'Forecast not used: it is for another place. Tap Hot or Very hot if it is.' };
  const a = atHour(o.fc, o.dateKey, o.time, o.now);
  if (a.tempC == null) return { tempC: null, source: null, note: `Forecast not used: ${a.why}. Tap Hot or Very hot if it is.` };
  return { tempC: a.tempC, source: 'forecast', note: `Forecast for ${o.time}: feels like ${a.tempC}°C.` };
}

/** Is this forecast for that place (same rounded city), from this provider? No place given → unknown → false. */
export function samePlace(fc, place) {
  if (!fc || !Number.isFinite(place?.lat) || !Number.isFinite(place?.lng)) return false;
  const c = coarse(place.lat, place.lng);
  return fc.lat === c.lat && fc.lng === c.lng && (!fc.provider || fc.provider === PROVIDER);
}

/** Fetch and keep a fresh forecast when the person turned it on and picked a city. Never throws.
 *  13 Dec 2026 review (recovery.md R5): the kept forecast belongs to one place. A different city makes it unusable at
 *  once (it is dropped, so a failed fetch leaves "no forecast", never the old city's), and an answer that arrives after a
 *  newer request, or for a city no longer chosen, is thrown away. */
export async function refresh(S, fetchFn, now = Date.now(), place = S.prefs?.prayer) {
  const p = S.prefs || {}, city = place;
  if (p.weather !== true) { delete S.weather; return { ok: false, why: 'off' }; }
  if (!Number.isFinite(city?.lat) || !Number.isFinite(city?.lng)) { delete S.weather; return { ok: false, why: 'no city chosen' }; }
  const here = samePlace(S.weather, city);
  // Another city: the old forecast must never be used for this one. (A record with no place on it is never "fresh";
  // it can only age out through the 3-hour rule.)
  if (S.weather && !here && Number.isFinite(S.weather.lat)) delete S.weather;
  if (here && S.weather.fetchedAt && now - S.weather.fetchedAt >= 0 && now - S.weather.fetchedAt < 60 * 60e3) return { ok: true, why: 'fresh' };
  const want = coarse(city.lat, city.lng), ticket = `${want.lat},${want.lng}@${now}`;
  S.weatherAsk = ticket; // only the newest request may write
  try {
    const res = await fetchFn(urlFor(city), { cache: 'no-store' });
    if (!res?.ok) return { ok: false, why: `service unavailable (${res?.status || 'no answer'})` };
    const fc = parse(await res.json()); if (!fc) return { ok: false, why: 'unreadable answer' };
    if (S.weatherAsk !== ticket) return { ok: false, why: 'a newer request replaced this one' };
    S.weather = { fetchedAt: now, ...want, hours: fc.hours, provider: PROVIDER };
    return { ok: true, why: null };
  } catch (e) { return { ok: false, why: 'no connection' }; }
  finally { if (S.weatherAsk === ticket) delete S.weatherAsk; }
}
