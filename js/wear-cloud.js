// WHOOP, Oura and Garmin clouds: sign-in, reading, mapping and disconnect. Pure (no DOM); tests/wear-cloud.test.mjs.
// The screen is js/wear-cloud-ui.js. Owner's set-up steps and the server contract: docs/wearables-cloud.md.
//
// ONE PIPELINE, ONE SLEEP FIGURE
//   Each mapper turns the provider's JSON into the RAW sample shape js/health.js normaliseHealth accepts, and the
//   same normaliseHealth → summariseHealth → mergeHealth then fills S.health.data. So every reader (Today, Sleep,
//   Mind, Recovery, the monthly report, all through js/daily-inputs.js) sees a cloud night exactly as it sees an
//   Apple Health night. Nothing here writes a night, a heart rate or an HRV value by any other route.
//
// HONESTY RULES (the same as js/health.js)
//   • Every provider is verified: false. Built to the published contract, not yet tested against the real service.
//   • Values are the provider's own (vendor-derived). The app did not measure them.
//   • A missing night stays missing. Nothing is interpolated. A record that is malformed, unscored, a nap, or not
//     the provider's main sleep is skipped and COUNTED by reason, never repaired.
//   • One source per value: each provider has its own bundleId (cloud.whoop, cloud.oura, cloud.garmin), so a person's
//     normal is never built from mixed sources. A night or reading already held from ANOTHER source (Apple Health,
//     Health Connect, another cloud) is kept; the cloud fills only what is empty or its own (see keepOthers).
//   • A temperature given only as a change from the wearer's baseline (Oura) is not mapped. WHOOP gives skin
//     temperature in °C, so that one is.
//   • No key, client id or secret is in this file. Client ids and the server address come from the cfg object the
//     caller passes in (runtime config). Client SECRETS live only on the server.
//
// WHAT THE DOCUMENTATION SAID (opened 23 Dec 2026; full notes and URLs in docs/wearables-cloud.md)
//   WHOOP   OAuth 2.0 code flow. Token exchange and refresh need the client secret, so a server. PKCE is not
//           mentioned. `state` must be eight characters. API v2: GET /v2/activity/sleep, GET /v2/recovery
//           (limit ≤ 25, start, end, nextToken → next_token). 100 requests a minute, 10,000 a day, then 429.
//           Revoke: DELETE /v2/user/access. Browser (CORS) calls: not stated.
//   Oura    OAuth 2.0. Code flow needs the client secret (PKCE S256 is "recommended" but does not replace it).
//           A client-side flow (response_type=token, 30-day token, no refresh) needs no server. Personal access
//           tokens were deprecated in December 2025. GET /v2/usercollection/sleep (start_date, end_date,
//           next_token). 429 carries Retry-After. Browser (CORS) calls: not stated.
//   Garmin  Business programme ("Starter Access", by application). OAuth 2.0. Starter delivery is PUSH ONLY: Garmin
//           sends summaries to the developer's server; a phone cannot pull them. Field names, the authorise address
//           and the scopes are only inside Garmin's Developer Portal (after approval), so NONE of them are in this
//           file. Garmin's "Personal API" (public Swagger) is for one person's own data and "not intended for
//           commercial applications serving multiple end users": not used here.
//
// WHERE THINGS ARE KEPT (register these; none of it may be uploaded by js/sync.js)
//   S.wear[provider] = { connectedAt, scope, token: { access, refresh, exp }, at, status, stats, pending }
//     token     the provider's access and refresh token (Garmin: our own server's collection token). Phone only.
//     pending   { state, verifier, redirectUri, at } while the person is away signing in; removed afterwards.
//     at/status time and result of the last read ('ok' | 'expired' | 'rate_limited' | 'error').
//   S.health.data  the shared nights and readings (js/health.js); entries from here carry source 'cloud.<provider>'.
//
// SERVER CONTRACT (ours; `server` = cfg.server; JSON in and out; nothing but the listed fields is sent)
//   POST {server}/wearables/{provider}/token    { code, redirectUri, codeVerifier? }
//        → { access_token, refresh_token?, expires_in?, scope?, token_type? }
//   POST {server}/wearables/{provider}/refresh  { refresh_token }                    → the same shape
//   POST {server}/wearables/{provider}/revoke   { access_token }                     → { ok: true }   (Oura, Garmin)
//   ANY  {server}/wearables/{provider}/proxy/…  only when cfg[provider].proxy is true (if the provider refuses
//        browser calls): forwarded unchanged to the provider's API with the same Authorization header; stores nothing.
//   GET  {server}/wearables/garmin/data?since=<ISO>&cursor=<token>   Authorization: Bearer <collection token>
//        → { sleeps: [ … ], dailies: [ … ], next_cursor? }   in the neutral shape documented at mapGarmin.
import { normaliseHealth, summariseHealth, mergeHealth } from './health.js';

const DAY = 864e5;
const NOTE = 'Built to the published contract. Not yet tested against the real service.';

export const PROVIDERS = Object.freeze({
  whoop: Object.freeze({
    id: 'whoop', label: 'WHOOP', bundleId: 'cloud.whoop', verified: false, status: NOTE,
    docs: Object.freeze(['https://developer.whoop.com/docs/developing/oauth', 'https://developer.whoop.com/api/', 'https://developer.whoop.com/docs/developing/user-data/sleep',
      'https://developer.whoop.com/docs/developing/user-data/recovery', 'https://developer.whoop.com/docs/developing/pagination', 'https://developer.whoop.com/docs/developing/rate-limiting']),
    authorizeUrl: 'https://api.prod.whoop.com/oauth/oauth2/auth', apiBase: 'https://api.prod.whoop.com/developer',
    scopes: Object.freeze(['read:sleep', 'read:recovery', 'offline']), // offline: WHOOP gives a refresh token only with it
    flow: 'code', pkce: false, needsServer: true, delivery: 'pull', pageLimit: 25,
    supplies: Object.freeze(['sleep times and hours asleep', 'resting heart rate', 'HRV (RMSSD)', 'breathing rate during sleep', 'skin temperature (°C)']),
  }),
  oura: Object.freeze({
    id: 'oura', label: 'Oura', bundleId: 'cloud.oura', verified: false, status: NOTE,
    docs: Object.freeze(['https://cloud.ouraring.com/docs/authentication', 'https://cloud.ouraring.com/v2/docs', 'https://cloud.ouraring.com/v2/static/json/openapi-1.44.json']),
    authorizeUrl: 'https://cloud.ouraring.com/oauth/authorize', apiBase: 'https://api.ouraring.com',
    scopes: Object.freeze(['daily']),
    flow: 'code', pkce: true, needsServer: true, // cfg.oura.flow = 'token' (client-side flow) needs no server; see flowOf
    delivery: 'pull',
    supplies: Object.freeze(['sleep times and hours asleep', 'HRV (average during sleep)', 'breathing rate during sleep']),
  }),
  garmin: Object.freeze({
    id: 'garmin', label: 'Garmin', bundleId: 'cloud.garmin', verified: false, status: NOTE + ' Garmin\'s own field names are only in its partner portal, so the server part is not written yet.',
    docs: Object.freeze(['https://developer.garmin.com/gc-developer-program/overview/', 'https://developer.garmin.com/gc-developer-program/enterprise/health-api/',
      'https://developer.garmin.com/gc-developer-program/enterprise/program-faq/', 'https://developer.garmin.com/gc-developer-program/personal/personal-faq/']),
    authorizeUrl: null, apiBase: null, // not public: cfg.garmin.authorizeUrl and cfg.garmin.scopes, from Garmin's Developer Portal
    scopes: Object.freeze([]),
    flow: 'code', pkce: false, needsServer: true, delivery: 'push',
    supplies: Object.freeze(['sleep times and hours asleep', 'resting heart rate', 'HRV, only if Garmin\'s portal documents the measure as RMSSD']),
  }),
});
export const PROVIDER_IDS = Object.freeze(Object.keys(PROVIDERS));

/** Oura fields whose meaning the API reference does not settle. Change only with a source.
 *  hrvAsRmssd         `average_hrv` is described only as "Average heart rate variability during sleep". Oura's help
 *                     centre names the measure rMSSD (seen in a search summary on 23 Dec 2026; the page itself did not
 *                     open). OFF (23 Dec 2026, build lead): a measure nobody has read at source is not stored under the name
 *                     RMSSD, where it would mix into her own baseline. Turn on only with Oura's own page as the source.
 *  lowestHrAsResting  the API has no resting heart rate in bpm, only `lowest_heart_rate` ("Lowest heart rate during
 *                     sleep"). Off: a lowest value is not shown under the name "resting heart rate" without a source. */
export const OURA_RULES = Object.freeze({ hrvAsRmssd: false, lowestHrAsResting: false });

/* ---------- Config ---------- */
const clean = s => (typeof s === 'string' ? s.trim() : '');
const serverOf = cfg => clean(cfg?.server).replace(/\/+$/, '');
/** 'code' (through our server) or 'token' (Oura's client-side flow, no server, no refresh). */
export function flowOf(provider, cfg) { return provider === 'oura' && cfg?.oura?.flow === 'token' ? 'token' : 'code'; }
/** Is there enough runtime config to offer Connect? No client id, or no server where one is needed: false. */
export function configured(provider, cfg) {
  const P = PROVIDERS[provider], c = cfg?.[provider]; if (!P || !clean(c?.clientId)) return false;
  if (provider === 'garmin') return !!(serverOf(cfg) && /^https:\/\//.test(clean(c.authorizeUrl)));
  return flowOf(provider, cfg) === 'token' || !!serverOf(cfg);
}
const authorizeUrlOf = (provider, cfg) => (provider === 'garmin' ? clean(cfg?.garmin?.authorizeUrl) : PROVIDERS[provider].authorizeUrl);
const scopesOf = (provider, cfg) => (provider === 'garmin' ? (Array.isArray(cfg?.garmin?.scopes) ? cfg.garmin.scopes : []) : PROVIDERS[provider].scopes);
const usesPkce = (provider, cfg) => flowOf(provider, cfg) === 'code' && (PROVIDERS[provider].pkce || cfg?.[provider]?.pkce === true);
const apiBaseOf = (provider, cfg) => (provider === 'garmin' ? `${serverOf(cfg)}/wearables/garmin` : cfg?.[provider]?.proxy ? `${serverOf(cfg)}/wearables/${provider}/proxy` : PROVIDERS[provider].apiBase);

/* ---------- Sign-in ---------- */
const rnd = n => { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return a; };
/** A fresh `state`: eight characters (WHOOP: "must be eight characters long"), letters and digits, from the system's
 *  random source. Bytes that would skew the choice are thrown away, not folded in. */
export function newState() {
  let s = '';
  while (s.length < 8) for (const b of rnd(16)) { if (b < 252 && s.length < 8) s += (b % 36).toString(36); }
  return s;
}
const b64url = bytes => globalThis.btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** PKCE (RFC 7636): a random verifier and its S256 challenge. Used where the provider supports it (Oura's code flow). */
export const newVerifier = () => b64url(rnd(48));
export async function challengeOf(verifier) {
  return b64url(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}
/** The provider's sign-in address. Throws 'not_configured' rather than build a link that cannot work. */
export function authUrl(provider, cfg, { state, redirectUri, codeChallenge } = {}) {
  if (!configured(provider, cfg)) throw new Error('not_configured');
  if (!state || !redirectUri) throw new Error('state_and_redirect_needed');
  const u = new URL(authorizeUrlOf(provider, cfg)), q = u.searchParams, scopes = scopesOf(provider, cfg);
  q.set('response_type', flowOf(provider, cfg));
  q.set('client_id', clean(cfg[provider].clientId));
  q.set('redirect_uri', redirectUri);
  if (scopes.length) q.set('scope', scopes.join(' '));
  q.set('state', state);
  if (codeChallenge && usesPkce(provider, cfg)) { q.set('code_challenge', codeChallenge); q.set('code_challenge_method', 'S256'); }
  return u.toString();
}
/**
 * Read the address the provider sent the person back to. The `state` is checked FIRST: a missing or different one is
 * refused whatever else the address holds. Returns
 *   { ok: true, code } | { ok: true, token: { access_token, expires_in, scope } } (client-side flow, from the fragment)
 *   { ok: false, error: 'state_mismatch' | 'denied' | 'provider_error' | 'missing' | 'bad_url' }
 */
export function parseCallback(url, expectedState) {
  let u; try { u = new URL(String(url)); } catch { return { ok: false, error: 'bad_url' }; }
  const q = u.searchParams, f = new URLSearchParams(u.hash.replace(/^#/, '')), get = k => q.get(k) ?? f.get(k);
  const state = get('state');
  if (!expectedState || !state || state !== expectedState) return { ok: false, error: 'state_mismatch' };
  const err = get('error'); if (err) return { ok: false, error: err === 'access_denied' ? 'denied' : 'provider_error' };
  const code = q.get('code'); if (code) return { ok: true, code };
  const access = f.get('access_token');
  if (access) return { ok: true, token: { access_token: access, expires_in: f.get('expires_in'), scope: f.get('scope') } };
  return { ok: false, error: 'missing' };
}
const tokenFrom = (j, now) => {
  if (!j || typeof j.access_token !== 'string' || !j.access_token) return null;
  const sec = Number(j.expires_in);
  return { token: { access: j.access_token, refresh: typeof j.refresh_token === 'string' && j.refresh_token ? j.refresh_token : null, exp: Number.isFinite(sec) && sec > 0 ? now + sec * 1000 : null }, scope: typeof j.scope === 'string' ? j.scope : null };
};
async function post(fetch, url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) return { ok: false, http: r.status };
  try { return { ok: true, json: await r.json() }; } catch { return { ok: false, http: r.status }; }
}
/** Swap the sign-in code for tokens through OUR server (it holds the client secret). → { ok, token, scope } */
export async function exchangeCode(provider, cfg, { code, redirectUri, codeVerifier } = {}, { fetch = globalThis.fetch, now = Date.now() } = {}) {
  if (!serverOf(cfg) || !PROVIDERS[provider]) return { ok: false, error: 'not_configured' };
  try {
    const r = await post(fetch, `${serverOf(cfg)}/wearables/${provider}/token`, { code, redirectUri, ...(codeVerifier ? { codeVerifier } : {}) });
    const t = r.ok && tokenFrom(r.json, now); return t ? { ok: true, ...t } : { ok: false, error: 'exchange_failed', http: r.http };
  } catch { return { ok: false, error: 'network' }; }
}
/** A new access token from the refresh token, through OUR server. WHOOP and Oura refresh tokens are single-use: the
 *  caller must store the new pair at once (syncProvider does). → { ok, token, scope } */
export async function refresh(provider, cfg, refreshToken, { fetch = globalThis.fetch, now = Date.now() } = {}) {
  if (!serverOf(cfg) || !refreshToken) return { ok: false, error: 'no_refresh' };
  try {
    const r = await post(fetch, `${serverOf(cfg)}/wearables/${provider}/refresh`, { refresh_token: refreshToken });
    const t = r.ok && tokenFrom(r.json, now); return t ? { ok: true, ...t } : { ok: false, error: 'refresh_failed', http: r.http };
  } catch { return { ok: false, error: 'network' }; }
}

const slot = (S, provider) => ((S.wear ||= {})[provider] ||= {});
export const PENDING_MS = 15 * 60e3; // a sign-in left open longer than this is dropped
/** Start a sign-in: makes the state (and PKCE verifier), keeps them in S.wear[provider].pending and returns the
 *  address to open. The caller persists S before opening it. */
export async function beginConnect(S, provider, cfg, { redirectUri, now = Date.now() } = {}) {
  if (!configured(provider, cfg)) throw new Error('not_configured');
  const state = newState(), verifier = usesPkce(provider, cfg) ? newVerifier() : null;
  const url = authUrl(provider, cfg, { state, redirectUri, codeChallenge: verifier ? await challengeOf(verifier) : undefined });
  slot(S, provider).pending = { state, verifier, redirectUri, at: now };
  return url;
}
/** Which provider is waiting for this return address? (matched by its state; null when none is) */
export function pendingFor(S, url, now = Date.now()) {
  let state = null; try { const u = new URL(String(url)); state = u.searchParams.get('state') ?? new URLSearchParams(u.hash.replace(/^#/, '')).get('state'); } catch { return null; }
  if (!state) return null;
  return PROVIDER_IDS.find(p => { const pe = S?.wear?.[p]?.pending; return pe && pe.state === state && now - pe.at <= PENDING_MS; }) || null;
}
/** Finish a sign-in from the return address. → { ok, provider, error? }. The pending state is used once, then removed. */
export async function completeConnect(S, url, cfg, { fetch = globalThis.fetch, now = Date.now() } = {}) {
  const provider = pendingFor(S, url, now); if (!provider) return { ok: false, provider: null, error: 'state_mismatch' };
  const w = slot(S, provider), pe = w.pending, cb = parseCallback(url, pe.state);
  delete w.pending;
  if (!cb.ok) return { ok: false, provider, error: cb.error };
  const got = cb.code ? await exchangeCode(provider, cfg, { code: cb.code, redirectUri: pe.redirectUri, codeVerifier: pe.verifier || undefined }, { fetch, now }) : { ok: true, ...(tokenFrom(cb.token, now) || {}) };
  if (!got.ok || !got.token) return { ok: false, provider, error: got.error || 'exchange_failed' };
  Object.assign(w, { connectedAt: now, scope: got.scope ?? scopesOf(provider, cfg).join(' '), token: got.token, at: 0, status: null });
  return { ok: true, provider };
}

/* ---------- Status ---------- */
/** 'not_configured' | 'off' | 'connected' | 'expired' | 'error' */
export function status(S, provider, cfg, now = Date.now()) {
  if (!configured(provider, cfg)) return 'not_configured';
  const w = S?.wear?.[provider]; if (!w?.token?.access) return 'off';
  if (w.status === 'expired' || (w.token.exp && w.token.exp <= now && !w.token.refresh)) return 'expired';
  if (w.status === 'error') return 'error';
  return 'connected';
}
export const STATUS_LINE = Object.freeze({
  not_configured: 'Not available yet.',
  off: 'Not connected.',
  connected: 'Connected.',
  expired: 'The sign-in has run out. Connect again to keep reading.',
  error: 'The last read did not work. It will try again later.',
  rate_limited: 'The provider asked the app to slow down. It will try again later.',
});

/* ---------- Mapping helpers ---------- */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/;
/** Epoch ms from an ISO time that says its own zone; null otherwise (a time without a zone is never guessed). */
const zoned = s => { if (typeof s !== 'string' || !HAS_ZONE.test(s)) return null; const t = Date.parse(s); return Number.isFinite(t) ? t : null; };
/** '+hh:mm' | '-hh:mm' | 'Z' (or the tail of an ISO time) → minutes east of UTC; null when it is not one of those. */
export function tzMinutes(s) {
  if (typeof s !== 'string') return null;
  const m = /(Z|([+-])(\d{2}):?(\d{2}))$/.exec(s); if (!m) return null;
  if (m[1] === 'Z') return 0;
  const v = (+m[3]) * 60 + (+m[4]); return m[2] === '-' ? -v : v;
}
/**
 * Asleep pieces for a sleep the provider describes only by its window and its TOTAL asleep time (WHOOP; Oura without
 * a hypnogram; our Garmin shape without stages). The stored night needs three true figures: when it started, when it
 * ended and how long the person was asleep. Two pieces under one session id give exactly those: one from the start,
 * one up to the end, together as long as the provider's total. Where the awake time fell is NOT known and not
 * claimed: the pieces are thrown away after summarising (js/health.js sleepSessions) and only start, end and the
 * total are kept. A total longer than the window is a broken record: null.
 */
function totalPieces(start, end, asleepMs) {
  const span = end - start;
  if (!(span > 0) || !(asleepMs > 0) || asleepMs > span + 60e3) return null;
  const a = Math.min(Math.round(asleepMs), span);
  if (a === span) return [[start, end]];
  const h = Math.floor(a / 2); return [[start, start + h], [end - (a - h), end]];
}
const tally = () => { const stats = { records: 0, used: 0, skipped: {} }; return { stats, skip: why => { stats.skipped[why] = (stats.skipped[why] || 0) + 1; } }; };

/* ---------- WHOOP ---------- */
/**
 * WHOOP API v2. `sleeps` = records of GET /v2/activity/sleep, `recoveries` = records of GET /v2/recovery.
 * Fields used (developer.whoop.com, 23 Dec 2026):
 *   sleep     id, start, end (ISO), timezone_offset ('+hh:mm' | '-hh:mm' | 'Z'), nap (boolean), score_state,
 *             score.stage_summary.total_light_sleep_time_milli / total_slow_wave_sleep_time_milli /
 *             total_rem_sleep_time_milli (ms), score.respiratory_rate
 *   recovery  sleep_id, score_state, score.resting_heart_rate, score.hrv_rmssd_milli, score.skin_temp_celsius
 * WHOOP gives stage TOTALS, not stage segments: asleep = light + slow wave + REM, laid out by totalPieces.
 * Naps (nap: true) are skipped, as are records not yet SCORED. Recovery values go to the sleep they name (sleep_id);
 * a recovery whose sleep is not in this read is skipped, not placed by guesswork.
 * Units the docs do not state: resting_heart_rate (read as bpm), hrv_rmssd_milli (ms, from its name),
 * respiratory_rate (breaths a minute). normaliseHealth range-checks all three.
 */
export function mapWhoop({ sleeps = [], recoveries = [] } = {}) {
  const P = PROVIDERS.whoop, source = { name: P.label, bundleId: P.bundleId }, samples = [], { stats, skip } = tally(), kept = new Map();
  for (const r of Array.isArray(sleeps) ? sleeps : []) {
    stats.records++;
    if (!isObj(r) || typeof r.id !== 'string' || typeof r.nap !== 'boolean') { skip('malformed'); continue; }
    if (r.nap) { skip('nap'); continue; }
    if (r.score_state !== 'SCORED') { skip('not_scored'); continue; }
    const start = zoned(r.start), end = zoned(r.end), tz = tzMinutes(r.timezone_offset), st = r.score?.stage_summary;
    const parts = isObj(st) ? [num(st.total_light_sleep_time_milli), num(st.total_slow_wave_sleep_time_milli), num(st.total_rem_sleep_time_milli)] : [null];
    if (start == null || end == null || tz == null || parts.some(x => x == null || x < 0)) { skip('malformed'); continue; }
    const pieces = totalPieces(start, end, parts[0] + parts[1] + parts[2]);
    if (!pieces) { skip(parts[0] + parts[1] + parts[2] > 0 ? 'malformed' : 'no_sleep'); continue; }
    const sessionId = `whoop:${r.id}`;
    for (const [a, b] of pieces) samples.push({ type: 'sleep', stage: 'asleep', start: a, end: b, tzOffsetMin: tz, source, sessionId });
    const br = num(r.score.respiratory_rate);
    if (br != null) samples.push({ type: 'breathing_rate', value: br, unit: 'brpm', start, end, tzOffsetMin: tz, source });
    kept.set(r.id, { start, end, tz }); stats.used++;
  }
  for (const r of Array.isArray(recoveries) ? recoveries : []) {
    stats.records++;
    if (!isObj(r) || typeof r.sleep_id !== 'string') { skip('malformed'); continue; }
    if (r.score_state !== 'SCORED' || !isObj(r.score)) { skip('not_scored'); continue; }
    const s = kept.get(r.sleep_id); if (!s) { skip('no_matching_sleep'); continue; }
    const rhr = num(r.score.resting_heart_rate), hrv = num(r.score.hrv_rmssd_milli), temp = num(r.score.skin_temp_celsius);
    if (rhr == null && hrv == null && temp == null) { skip('no_values'); continue; }
    // Resting heart rate belongs to the day the person woke: stamped at the sleep's end, in the sleep's own zone.
    if (rhr != null) samples.push({ type: 'resting_hr', value: rhr, unit: 'bpm', start: s.end, end: s.end, tzOffsetMin: s.tz, source });
    // HRV and skin temperature are stamped across the sleep they were worked out from, so they land on that night.
    if (hrv != null) samples.push({ type: 'hrv_rmssd', value: hrv, unit: 'ms', start: s.start, end: s.end, tzOffsetMin: s.tz, source });
    if (temp != null) samples.push({ type: 'skin_temp', value: temp, unit: 'degC', start: s.start, end: s.end, tzOffsetMin: s.tz, source });
    stats.used++;
  }
  return { samples, stats };
}

/* ---------- Oura ---------- */
const OURA_STAGE = { 1: 'deep', 2: 'core', 3: 'rem', 4: 'awake' }; // sleep_phase_5_min: '1' deep, '2' light, '3' REM, '4' awake
export const OURA_STAGE_SLACK_MIN = 10; // [J] 5-minute stages may differ from Oura's total by rounding; more than this and the total is used
/**
 * Oura API v2. `sleeps` = `data` of GET /v2/usercollection/sleep (OpenAPI 1.44, 23 Dec 2026). Fields used:
 *   id, type ('long_sleep' | 'sleep' | 'late_nap' | 'rest' | 'deleted'), bedtime_start, bedtime_end (ISO with their
 *   own UTC offset), sleep_phase_5_min (one character per 5 minutes from bedtime_start), total_sleep_duration
 *   (seconds), average_hrv, average_breath (breaths a minute), lowest_heart_rate.
 * Only 'long_sleep' is a night. 'late_nap', 'rest' and 'sleep' (a shorter period; the reference does not say when it
 * counts as the main sleep) are skipped and counted, so a nap is never added to the night.
 * Stages: real 5-minute segments when present. If they disagree with Oura's own total by more than
 * OURA_STAGE_SLACK_MIN, or are absent, the total is used instead (totalPieces over the bedtime window).
 * Temperature: Oura gives only a deviation from the wearer's baseline (daily_readiness.temperature_deviation), which
 * is not an absolute temperature: not read, not mapped.
 */
export function mapOura({ sleeps = [] } = {}, rules = OURA_RULES) {
  const P = PROVIDERS.oura, source = { name: P.label, bundleId: P.bundleId }, samples = [], { stats, skip } = tally();
  for (const r of Array.isArray(sleeps) ? sleeps : []) {
    stats.records++;
    if (!isObj(r) || typeof r.id !== 'string') { skip('malformed'); continue; }
    if (r.type === 'deleted') { skip('deleted'); continue; }
    if (r.type !== 'long_sleep') { skip(['sleep', 'late_nap', 'rest'].includes(r.type) ? 'not_main_sleep' : 'unknown_type'); continue; }
    const bedStart = zoned(r.bedtime_start), bedEnd = zoned(r.bedtime_end), tz = tzMinutes(r.bedtime_end);
    if (bedStart == null || bedEnd == null || tz == null || bedEnd <= bedStart) { skip('malformed'); continue; }
    const total = num(r.total_sleep_duration), sessionId = `oura:${r.id}`;
    let pieces = null;
    if (typeof r.sleep_phase_5_min === 'string' && /^[1-4]+$/.test(r.sleep_phase_5_min)) {
      const runs = [], ph = r.sleep_phase_5_min;
      for (let i = 0; i < ph.length; i++) {
        const a = bedStart + i * 300e3, b = Math.min(a + 300e3, bedEnd); if (a >= bedEnd) break;
        const last = runs[runs.length - 1];
        if (last && last.stage === OURA_STAGE[ph[i]]) last.end = b; else runs.push({ stage: OURA_STAGE[ph[i]], start: a, end: b });
      }
      const asleep = runs.filter(x => x.stage !== 'awake'), sum = asleep.reduce((t, x) => t + x.end - x.start, 0);
      if (asleep.length && (total == null || Math.abs(sum - total * 1000) <= OURA_STAGE_SLACK_MIN * 60e3)) pieces = asleep.map(x => ({ stage: x.stage, start: x.start, end: x.end }));
      else if (asleep.length) stats.stageMismatch = (stats.stageMismatch || 0) + 1;
    }
    if (!pieces) {
      if (total == null) { skip('no_duration'); continue; }
      const tp = totalPieces(bedStart, bedEnd, total * 1000);
      if (!tp) { skip(total > 0 ? 'malformed' : 'no_sleep'); continue; }
      pieces = tp.map(([a, b]) => ({ stage: 'asleep', start: a, end: b }));
    }
    for (const p of pieces) samples.push({ type: 'sleep', ...p, tzOffsetMin: tz, source, sessionId });
    const start = pieces[0].start, end = pieces[pieces.length - 1].end; // the sleep as it will be stored
    const hrv = num(r.average_hrv), br = num(r.average_breath), low = num(r.lowest_heart_rate);
    if (rules.hrvAsRmssd && hrv != null) samples.push({ type: 'hrv_rmssd', value: hrv, unit: 'ms', start, end, tzOffsetMin: tz, source });
    if (br != null) samples.push({ type: 'breathing_rate', value: br, unit: 'brpm', start, end, tzOffsetMin: tz, source });
    if (rules.lowestHrAsResting && low != null) samples.push({ type: 'resting_hr', value: low, unit: 'bpm', start: end, end, tzOffsetMin: tz, source });
    stats.used++;
  }
  return { samples, stats };
}

/* ---------- Garmin ---------- */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/, GARMIN_STAGE = { deep: 'deep', light: 'core', rem: 'rem', awake: 'awake' };
/**
 * Garmin, as OUR server hands it over (GET {server}/wearables/garmin/data). Garmin pushes its summaries to the
 * server; its own field names are only in the partner portal, so this maps a neutral shape the server must produce:
 *   sleeps   [{ id, startMs, endMs, tzOffsetMin, main (true only when Garmin itself marks the night's main sleep;
 *              naps false), asleepSec, stages?: [{ stage: 'deep' | 'light' | 'rem' | 'awake', startMs, endMs }],
 *              hrvRmssdMs?, breathingBrpm? }]
 *   dailies  [{ day: 'YYYY-MM-DD', restingHrBpm, atMs, tzOffsetMin }]
 * The server sends a field only when Garmin's documentation confirms what it is (hrvRmssdMs only if the measure is
 * RMSSD in ms). Anything else is left out there, not converted here.
 */
export function mapGarmin({ sleeps = [], dailies = [] } = {}) {
  const P = PROVIDERS.garmin, source = { name: P.label, bundleId: P.bundleId }, samples = [], { stats, skip } = tally();
  for (const r of Array.isArray(sleeps) ? sleeps : []) {
    stats.records++;
    if (!isObj(r) || typeof r.id !== 'string' || typeof r.main !== 'boolean') { skip('malformed'); continue; }
    if (!r.main) { skip('not_main_sleep'); continue; }
    const start = num(r.startMs), end = num(r.endMs), tz = num(r.tzOffsetMin), total = num(r.asleepSec);
    if (start == null || end == null || tz == null || end <= start) { skip('malformed'); continue; }
    let pieces = null;
    if (Array.isArray(r.stages) && r.stages.length) {
      const ok = r.stages.every(x => isObj(x) && GARMIN_STAGE[x.stage] && num(x.startMs) != null && num(x.endMs) != null && x.endMs > x.startMs && x.startMs >= start && x.endMs <= end);
      if (!ok) { skip('malformed'); continue; }
      pieces = r.stages.filter(x => x.stage !== 'awake').map(x => ({ stage: GARMIN_STAGE[x.stage], start: x.startMs, end: x.endMs })).sort((a, b) => a.start - b.start);
      if (!pieces.length) { skip('no_sleep'); continue; }
    } else {
      if (total == null) { skip('no_duration'); continue; }
      const tp = totalPieces(start, end, total * 1000);
      if (!tp) { skip(total > 0 ? 'malformed' : 'no_sleep'); continue; }
      pieces = tp.map(([a, b]) => ({ stage: 'asleep', start: a, end: b }));
    }
    const sessionId = `garmin:${r.id}`, s0 = pieces[0].start, s1 = pieces[pieces.length - 1].end;
    for (const p of pieces) samples.push({ type: 'sleep', ...p, tzOffsetMin: tz, source, sessionId });
    const hrv = num(r.hrvRmssdMs), br = num(r.breathingBrpm);
    if (hrv != null) samples.push({ type: 'hrv_rmssd', value: hrv, unit: 'ms', start: s0, end: s1, tzOffsetMin: tz, source });
    if (br != null) samples.push({ type: 'breathing_rate', value: br, unit: 'brpm', start: s0, end: s1, tzOffsetMin: tz, source });
    stats.used++;
  }
  for (const r of Array.isArray(dailies) ? dailies : []) {
    stats.records++;
    const v = num(r?.restingHrBpm), at = num(r?.atMs), tz = num(r?.tzOffsetMin);
    if (!isObj(r) || !DAY_RE.test(r.day || '') || v == null || at == null || tz == null) { skip('malformed'); continue; }
    if (new Date(at + tz * 60e3).toISOString().slice(0, 10) !== r.day) { skip('day_mismatch'); continue; } // the time must fall on the day it claims
    samples.push({ type: 'resting_hr', value: v, unit: 'bpm', start: at, end: at, tzOffsetMin: tz, source });
    stats.used++;
  }
  return { samples, stats };
}

/* ---------- Reading ---------- */
const pad = n => String(n).padStart(2, '0');
const localDay = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const failure = (statusName, http) => Object.assign(new Error(statusName), { wear: statusName, http });
/** One authorised GET (or DELETE). 401 → refresh once and try again; still 401, or nothing to refresh with → 'expired'.
 *  429 → 'rate_limited' (stop; no retry). Anything else that is not 2xx, bad JSON, or no network → 'error'. */
async function call(S, provider, cfg, url, { fetch, now, method = 'GET' }) {
  const w = slot(S, provider);
  const go = async () => { try { return await fetch(url, { method, headers: { Authorization: `Bearer ${w.token.access}`, Accept: 'application/json' } }); } catch { throw failure('error'); } };
  let r = await go();
  if (r.status === 401) {
    const n = w.token.refresh ? await refresh(provider, cfg, w.token.refresh, { fetch, now }) : { ok: false };
    if (!n.ok) throw failure('expired', 401);
    w.token = { ...n.token, refresh: n.token.refresh || null }; if (n.scope) w.scope = n.scope; // single-use refresh tokens: keep the new pair at once
    r = await go();
    if (r.status === 401) throw failure('expired', 401);
  }
  if (r.status === 429) throw failure('rate_limited', 429);
  if (!r.ok) throw failure('error', r.status);
  if (r.status === 204 || method !== 'GET') return null;
  try { return await r.json(); } catch { throw failure('error', r.status); }
}
export const MAX_PAGES = 20; // a stop for a provider that never ends its pages; the read is then 'error', not half-used
async function pages(S, provider, cfg, opts, firstUrl, nextUrl, listOf, tokenOf) {
  const out = []; let url = firstUrl;
  for (let i = 0; url; i++) {
    if (i >= MAX_PAGES) throw failure('error');
    const j = await call(S, provider, cfg, url, opts), list = listOf(j);
    if (!Array.isArray(list)) throw failure('error');
    out.push(...list);
    const t = tokenOf(j); url = typeof t === 'string' && t ? nextUrl(t) : null;
  }
  return out;
}
const qs = o => Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
async function fetchRaw(S, provider, cfg, { fetch, now, days }) {
  const base = apiBaseOf(provider, cfg), opts = { fetch, now }, from = now - days * DAY;
  if (provider === 'whoop') {
    const q = { limit: PROVIDERS.whoop.pageLimit, start: new Date(from).toISOString(), end: new Date(now).toISOString() }; // start and end are repeated on every page, as WHOOP asks
    const get = path => pages(S, provider, cfg, opts, `${base}${path}?${qs(q)}`, t => `${base}${path}?${qs({ ...q, nextToken: t })}`, j => j?.records, j => j?.next_token);
    const sleeps = await get('/v2/activity/sleep'), recoveries = await get('/v2/recovery');
    return { sleeps, recoveries };
  }
  if (provider === 'oura') {
    const q = { start_date: localDay(from), end_date: localDay(now + DAY) }, path = '/v2/usercollection/sleep';
    return { sleeps: await pages(S, provider, cfg, opts, `${base}${path}?${qs(q)}`, t => `${base}${path}?${qs({ ...q, next_token: t })}`, j => j?.data, j => j?.next_token) };
  }
  const q = { since: new Date(from).toISOString() }, sleeps = [], dailies = []; // Garmin: collected from our own server
  let url = `${base}/data?${qs(q)}`;
  for (let i = 0; url; i++) {
    if (i >= MAX_PAGES) throw failure('error');
    const j = await call(S, provider, cfg, url, opts);
    if (!isObj(j) || !Array.isArray(j.sleeps) || !Array.isArray(j.dailies)) throw failure('error');
    sleeps.push(...j.sleeps); dailies.push(...j.dailies);
    url = typeof j.next_cursor === 'string' && j.next_cursor ? `${base}/data?${qs({ ...q, cursor: j.next_cursor })}` : null;
  }
  return { sleeps, dailies };
}
const MAPPERS = { whoop: mapWhoop, oura: mapOura, garmin: mapGarmin };
const SERIES = h => [h?.nights, h?.daily?.resting_hr, ...['hrv_sdnn', 'hrv_rmssd', 'breathing_rate', 'skin_temp'].map(t => h?.nightly?.[t])];
/** Drop fresh entries where the phone already holds that night or reading from ANOTHER source, so sources never
 *  alternate inside one series. Returns how many were left alone. */
function keepOthers(stored, fresh, bundleId) {
  let kept = 0; const a = SERIES(stored), b = SERIES(fresh);
  b.forEach((series, i) => { for (const k of Object.keys(series || {})) { const cur = a[i]?.[k]; if (cur && cur.source !== bundleId) { delete series[k]; kept++; } } });
  return kept;
}
const busy = new Set(); // one read per provider at a time: refresh tokens are single-use, two reads at once would break the sign-in
/**
 * Read the last `days` from one provider and merge into S.health.data. Mutates S (S.health.data, S.wear[provider]);
 * the caller persists. → { status: 'ok' | 'not_configured' | 'off' | 'busy' | 'expired' | 'rate_limited' | 'error', stats }
 * On anything but 'ok' the stored nights and readings are left exactly as they were.
 */
export async function syncProvider(S, provider, { fetch = globalThis.fetch, now = Date.now(), cfg, days = 45 } = {}) {
  if (!PROVIDERS[provider] || !configured(provider, cfg)) return { status: 'not_configured' };
  const w = S?.wear?.[provider]; if (!w?.token?.access) return { status: 'off' };
  if (busy.has(provider)) return { status: 'busy' };
  busy.add(provider);
  try {
    let raw; try { raw = await fetchRaw(S, provider, cfg, { fetch, now, days }); } catch (e) { w.status = e?.wear || 'error'; w.at = now; return { status: w.status, http: e?.http }; }
    const mapped = MAPPERS[provider](raw), checked = normaliseHealth(mapped.samples, { now }), fresh = summariseHealth(checked.samples);
    const h = (S.health ||= { data: {}, asked: {}, granted: null, at: 0, status: null });
    const keptOther = keepOthers(h.data, fresh, PROVIDERS[provider].bundleId);
    const stats = { ...mapped.stats, samples: checked.stats.kept, rejected: checked.stats.rejected, nights: Object.keys(fresh.nights).length, keptOther };
    h.data = mergeHealth(h.data, fresh, { today: localDay(now) });
    Object.assign(w, { at: now, status: 'ok', stats });
    return { status: 'ok', stats };
  } finally { busy.delete(provider); }
}

/* ---------- Disconnect ---------- */
/** How many nights and readings on this phone came from this provider. */
export function countFrom(S, provider) {
  const id = PROVIDERS[provider]?.bundleId, [nights, ...rest] = SERIES(S?.health?.data), n = s => Object.values(s || {}).filter(v => v?.source === id).length;
  return { nights: n(nights), readings: rest.reduce((a, s) => a + n(s), 0) };
}
/**
 * Disconnect: ask the provider to end this app's access where its docs give a way (WHOOP: DELETE /v2/user/access with
 * the person's own token; Oura and Garmin through our server, which holds what that needs), then ALWAYS delete the
 * tokens and remove this provider's nights and readings from this phone. Other sources' entries, typed nights
 * (S.sleepLog) and check-ins are not touched. → { nights, readings, revoked }
 */
export async function disconnect(S, provider, { fetch = globalThis.fetch, cfg, now = Date.now() } = {}) {
  const P = PROVIDERS[provider]; if (!P) return { nights: 0, readings: 0, revoked: false };
  const w = S?.wear?.[provider]; let revoked = false;
  if (w?.token?.access && configured(provider, cfg)) {
    try {
      if (provider === 'whoop') { await call(S, provider, cfg, `${apiBaseOf(provider, cfg)}/v2/user/access`, { fetch, now, method: 'DELETE' }); revoked = true; }
      else if (serverOf(cfg)) revoked = (await post(fetch, `${serverOf(cfg)}/wearables/${provider}/revoke`, { access_token: w.token.access })).ok;
    } catch { revoked = false; }
  }
  const removed = countFrom(S, provider);
  for (const series of SERIES(S?.health?.data)) for (const [k, v] of Object.entries(series || {})) if (v?.source === P.bundleId) delete series[k];
  if (S?.wear) delete S.wear[provider];
  return { ...removed, revoked };
}
/** What to tell the person afterwards. Honest about the provider's own copy, and about a sign-off that did not go through. */
export function removedText(provider, r = {}) {
  const L = PROVIDERS[provider]?.label || 'The provider';
  return `Disconnected. The ${L} nights and readings on this phone are deleted (${r.nights || 0} nights, ${r.readings || 0} readings). What you typed in yourself stays. `
    + `${L} keeps its own copy in your ${L} account. `
    + (r.revoked ? `${L} was told to end this app's access.` : `The app could not confirm that ${L} ended its access. You can remove it in your ${L} account settings.`);
}
export const REMOVED_SCOPE = 'Deletes the nights and readings this app copied from that provider, and the sign-in kept on this phone. What you typed in yourself stays. Nothing is deleted from the provider\'s own account.';

/* ---------- Consent ---------- */
const COMMON = Object.freeze({
  kept: 'What it reads is kept on this phone.',
  never: 'It is not sent to your coach. It is not sold. It is not used for adverts.',
  vendor: label => `${label} works these numbers out. The app did not measure them.`,
  stop: label => `To stop, press Disconnect. That deletes the ${label} readings on this phone.`,
  copy: label => `${label} keeps its own copy in your ${label} account.`,
  proxy: 'Your readings also pass through the app\'s server on the way to this phone. The server does not keep them.',
});
/**
 * Plain-English consent, one short sentence per line. The line about the server says what is true for the set-up in
 * use (cfg): sign-in only; or readings passing through (proxy); or, for Garmin, readings held until collected.
 */
export function consentFor(provider, cfg) {
  const L = PROVIDERS[provider]?.label, proxy = cfg?.[provider]?.proxy ? [COMMON.proxy] : [];
  if (provider === 'whoop') return [
    'This links the app to your WHOOP account.',
    'It reads your sleep times and hours asleep.',
    'It reads your resting heart rate, HRV, breathing rate and skin temperature.',
    'It does not read your name, email, workouts or location.',
    COMMON.kept, COMMON.never,
    'The sign-in goes through the app\'s server, because WHOOP needs a secret key that is kept there.',
    'The server is used only to sign in. It does not keep your readings.',
    ...proxy, COMMON.vendor(L), COMMON.stop(L), 'It also asks WHOOP to end this app\'s access.', COMMON.copy(L),
  ];
  if (provider === 'oura') return [
    'This links the app to your Oura account.',
    'It reads your sleep times and hours asleep.',
    'It reads your HRV and breathing rate during sleep.',
    'It does not read your name, email, workouts or location.',
    COMMON.kept, COMMON.never,
    ...(flowOf(provider, cfg) === 'token'
      ? ['You sign in with Oura directly. The app\'s server is not used.', 'Oura asks you to sign in again after about 30 days.']
      : ['The sign-in goes through the app\'s server, because Oura needs a secret key that is kept there.', 'The server is used only to sign in. It does not keep your readings.']),
    ...proxy, COMMON.vendor(L), COMMON.stop(L), COMMON.copy(L),
  ];
  if (provider === 'garmin') return [
    'This links the app to your Garmin account.',
    'It reads your sleep times and hours asleep, and your resting heart rate.',
    'Garmin does not let a phone app fetch your data.',
    'Garmin sends your readings to the app\'s server instead.',
    'The server holds them until this phone collects them. Then it deletes them.',
    'Readings that are not collected within 7 days are deleted from the server.',
    'After that, what was read is kept on this phone.',
    COMMON.never, COMMON.vendor(L), COMMON.stop(L),
    'It also tells the server to stop receiving your Garmin readings.', COMMON.copy(L),
  ];
  return [];
}
/** The default wording (sign-in through the server). The screen uses consentFor(provider, cfg). */
export const CONSENT = Object.freeze(Object.fromEntries(PROVIDER_IDS.map(p => [p, Object.freeze(consentFor(p, {}))])));
