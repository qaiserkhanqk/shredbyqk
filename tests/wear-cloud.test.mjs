// WHOOP, Oura and Garmin clouds (js/wear-cloud.js, js/wear-cloud-ui.js): sign-in, mapping into the shared sleep and
// recovery inputs, paging, an expired sign-in, a rate limit, disconnect, consent wording. Each provider is a MOCK
// here: a fake fetch that answers in the shape the provider's documentation gives (WHOOP API v2 and Oura OpenAPI 1.44,
// read 23 Dec 2026; Garmin in the neutral shape our own server contract defines). No real service is contacted.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/wear-cloud.test.mjs
import * as W from '../js/wear-cloud.js';
import { wearCloudHTML } from '../js/wear-cloud-ui.js';
import * as DIN from '../js/daily-inputs.js';
import { healthSignals } from '../js/health.js';
import fs from 'fs';
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || d === undefined ? '' : '  — ' + JSON.stringify(d).slice(0, 600)}`); };

const NOW = Date.parse('2026-12-23T06:00:00Z'); // 10:00 in Dubai
const CFG = { server: 'https://server.test', whoop: { clientId: 'test-client' }, oura: { clientId: 'test-client' }, garmin: { clientId: 'test-client', authorizeUrl: 'https://garmin-auth.test/authorize', scopes: ['TEST_SCOPE'] } };
const REDIRECT = 'https://app.test/';
const res = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => { if (body === undefined) throw new Error('no body'); return body; } });
/** A fake fetch: `route(url, init)` returns a response; every call is logged. */
const mock = route => { const calls = []; const f = async (url, init = {}) => { calls.push({ url: String(url), method: init.method || 'GET', auth: init.headers?.Authorization || null, body: init.body ? JSON.parse(init.body) : null }); return route(String(url), init, calls); }; f.calls = calls; return f; };
const connected = (p, extra = {}) => ({ wear: { [p]: { connectedAt: NOW - 1000, scope: 'x', token: { access: 'access-1', refresh: 'refresh-1', exp: NOW + 3600e3 }, ...extra } } });
const typed = () => ({ nights: { '2026-12-19': { at: NOW - 4 * 864e5, sleepH: 6.5 } } });

/* ====================== sign-in ====================== */
ok('providers: three, frozen, each marked not verified with a plain status line', W.PROVIDER_IDS.join() === 'whoop,oura,garmin' && Object.isFrozen(W.PROVIDERS) && W.PROVIDER_IDS.every(p => Object.isFrozen(W.PROVIDERS[p]) && W.PROVIDERS[p].verified === false && /not yet tested against the real service/i.test(W.PROVIDERS[p].status)));
ok('each provider has its own source id, so sources are never mixed', new Set(W.PROVIDER_IDS.map(p => W.PROVIDERS[p].bundleId)).size === 3 && W.PROVIDERS.whoop.bundleId === 'cloud.whoop');
ok('status is not_configured without config, a client id, or a server', W.status({}, 'whoop', undefined) === 'not_configured' && W.status({}, 'whoop', {}) === 'not_configured' && W.status({}, 'whoop', { whoop: { clientId: 'test-client' } }) === 'not_configured' && W.status({}, 'oura', { server: 'https://server.test', oura: { clientId: '' } }) === 'not_configured' && W.status(connected('whoop'), 'whoop', {}) === 'not_configured');
ok('Garmin needs its sign-in address from config too (it is not public)', W.status({}, 'garmin', { server: 'https://server.test', garmin: { clientId: 'test-client' } }) === 'not_configured' && W.status({}, 'garmin', CFG) === 'off');
ok('Oura client-side flow needs no server', W.status({}, 'oura', { oura: { clientId: 'test-client', flow: 'token' } }) === 'off');
ok('status: off, connected, expired, error', W.status({}, 'whoop', CFG) === 'off' && W.status(connected('whoop'), 'whoop', CFG, NOW) === 'connected' && W.status(connected('whoop', { status: 'expired' }), 'whoop', CFG, NOW) === 'expired' && W.status(connected('whoop', { status: 'error' }), 'whoop', CFG, NOW) === 'error'
  && W.status({ wear: { oura: { token: { access: 'a', refresh: null, exp: NOW - 1 } } } }, 'oura', CFG, NOW) === 'expired');
ok('every status has a plain line; no config says "Not available yet."', ['not_configured', 'off', 'connected', 'expired', 'error'].every(s => W.STATUS_LINE[s]) && W.STATUS_LINE.not_configured === 'Not available yet.');
{ const a = W.newState(), b = W.newState();
  ok('state is eight letters or digits (WHOOP asks for eight) and differs each time', /^[a-z0-9]{8}$/.test(a) && /^[a-z0-9]{8}$/.test(b) && a !== b, [a, b]); }
{ const u = new URL(W.authUrl('whoop', CFG, { state: 'abcd1234', redirectUri: REDIRECT, codeChallenge: 'zzz' })), q = u.searchParams;
  ok('WHOOP sign-in address: documented host, code flow, scopes, state; no PKCE (not documented); no secret', u.origin + u.pathname === 'https://api.prod.whoop.com/oauth/oauth2/auth' && q.get('response_type') === 'code' && q.get('client_id') === 'test-client' && q.get('redirect_uri') === REDIRECT && q.get('scope') === 'read:sleep read:recovery offline' && q.get('state') === 'abcd1234' && !q.has('code_challenge') && !/secret/i.test(u.search), u.toString()); }
{ const v = W.newVerifier(), c = await W.challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
  ok('PKCE: verifier is long and url-safe; S256 challenge matches the RFC 7636 example', /^[A-Za-z0-9_-]{43,128}$/.test(v) && c === 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', [v, c]);
  const q = new URL(W.authUrl('oura', CFG, { state: 'abcd1234', redirectUri: REDIRECT, codeChallenge: c })).searchParams;
  ok('Oura code flow carries the PKCE challenge', q.get('code_challenge') === c && q.get('code_challenge_method') === 'S256' && q.get('scope') === 'daily' && q.get('response_type') === 'code');
  const t = new URL(W.authUrl('oura', { oura: { clientId: 'test-client', flow: 'token' } }, { state: 'abcd1234', redirectUri: REDIRECT, codeChallenge: c })).searchParams;
  ok('Oura client-side flow asks for a token and sends no challenge', t.get('response_type') === 'token' && !t.has('code_challenge'));
  const g = new URL(W.authUrl('garmin', CFG, { state: 'abcd1234', redirectUri: REDIRECT }));
  ok('Garmin sign-in address and scopes come only from config', g.origin === 'https://garmin-auth.test' && g.searchParams.get('scope') === 'TEST_SCOPE'); }
{ let threw = ''; try { W.authUrl('whoop', {}, { state: 'abcd1234', redirectUri: REDIRECT }); } catch (e) { threw = e.message; }
  ok('no sign-in address is built without config', threw === 'not_configured'); }
ok('callback: the right state gives the code', W.parseCallback('https://app.test/?code=CODE1&state=abcd1234', 'abcd1234').code === 'CODE1');
ok('callback: a wrong state is refused', W.parseCallback('https://app.test/?code=CODE1&state=XXXX9999', 'abcd1234').error === 'state_mismatch');
ok('callback: a missing state is refused', W.parseCallback('https://app.test/?code=CODE1', 'abcd1234').error === 'state_mismatch' && W.parseCallback('https://app.test/?code=CODE1&state=abcd1234', '').error === 'state_mismatch');
ok('callback: the person said no', W.parseCallback('https://app.test/?error=access_denied&state=abcd1234', 'abcd1234').error === 'denied');
ok('callback: client-side flow reads the token from the fragment, state still checked', W.parseCallback('https://app.test/#access_token=TOK&token_type=bearer&expires_in=2592000&state=abcd1234', 'abcd1234').token?.access_token === 'TOK' && W.parseCallback('https://app.test/#access_token=TOK&state=nope0000', 'abcd1234').error === 'state_mismatch');
ok('callback: nothing useful, or not an address', W.parseCallback('https://app.test/?state=abcd1234', 'abcd1234').error === 'missing' && W.parseCallback('not a url', 'abcd1234').error === 'bad_url');
{ // the whole sign-in, through OUR server
  const S = {}, f = mock(url => (url === 'https://server.test/wearables/oura/token' ? res(200, { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600, token_type: 'bearer' }) : res(404)));
  const url = await W.beginConnect(S, 'oura', CFG, { redirectUri: REDIRECT, now: NOW }), pe = S.wear.oura.pending;
  ok('starting a sign-in keeps the state and verifier on the phone', /^[a-z0-9]{8}$/.test(pe.state) && pe.verifier && new URL(url).searchParams.get('state') === pe.state && !url.includes(pe.verifier));
  const bad = await W.completeConnect(S, `${REDIRECT}?code=CODE1&state=wrong000`, CFG, { fetch: f, now: NOW });
  ok('a return with a different state connects nothing and calls no server', !bad.ok && bad.error === 'state_mismatch' && f.calls.length === 0 && !S.wear.oura.token && S.wear.oura.pending);
  const r = await W.completeConnect(S, `${REDIRECT}?code=CODE1&state=${pe.state}`, CFG, { fetch: f, now: NOW });
  ok('the code is swapped at our server: code, redirect and verifier only, never a secret', r.ok && r.provider === 'oura' && f.calls.length === 1 && f.calls[0].method === 'POST' && JSON.stringify(Object.keys(f.calls[0].body).sort()) === '["code","codeVerifier","redirectUri"]' && f.calls[0].body.codeVerifier === pe.verifier, f.calls);
  ok('tokens are kept under S.wear; the state is used once', S.wear.oura.token.access === 'access-1' && S.wear.oura.token.refresh === 'refresh-1' && S.wear.oura.token.exp === NOW + 3600e3 && !S.wear.oura.pending && W.status(S, 'oura', CFG, NOW) === 'connected');
  ok('the same return address cannot be used twice', !(await W.completeConnect(S, `${REDIRECT}?code=CODE1&state=${pe.state}`, CFG, { fetch: f, now: NOW })).ok && f.calls.length === 1);
  const S2 = {}; await W.beginConnect(S2, 'whoop', CFG, { redirectUri: REDIRECT, now: NOW });
  ok('a sign-in left open too long is dropped', W.pendingFor(S2, `${REDIRECT}?code=C&state=${S2.wear.whoop.pending.state}`, NOW + W.PENDING_MS + 1) === null);
  const S3 = {}, c3 = { oura: { clientId: 'test-client', flow: 'token' } }; await W.beginConnect(S3, 'oura', c3, { redirectUri: REDIRECT, now: NOW });
  const r3 = await W.completeConnect(S3, `${REDIRECT}#access_token=TOK&token_type=bearer&expires_in=2592000&state=${S3.wear.oura.pending.state}`, c3, { fetch: mock(() => res(500)), now: NOW });
  ok('Oura client-side flow: token straight from the address, no server call, no refresh token', r3.ok && S3.wear.oura.token.access === 'TOK' && S3.wear.oura.token.refresh === null && S3.wear.oura.token.exp === NOW + 2592000e3); }
{ const f = mock(() => res(500));
  ok('a failed exchange reports it and stores nothing', (await W.exchangeCode('whoop', CFG, { code: 'C', redirectUri: REDIRECT }, { fetch: f, now: NOW })).ok === false && (await W.refresh('whoop', CFG, 'r', { fetch: mock(() => { throw new Error('offline'); }), now: NOW })).error === 'network'); }

/* ====================== WHOOP (mock provider) ====================== */
// Documented shapes: developer.whoop.com/docs/developing/user-data/sleep and /recovery; collections { records, next_token }.
const whoopSleep = (id, start, end, tz, { nap = false, light = 3.5, sws = 1.5, rem = 2, state = 'SCORED' } = {}) => ({ id, cycle_id: 1, user_id: 1, created_at: end, updated_at: end, start, end, timezone_offset: tz, nap, score_state: state,
  ...(state === 'SCORED' ? { score: { stage_summary: { total_in_bed_time_milli: Date.parse(end) - Date.parse(start), total_awake_time_milli: 1800000, total_no_data_time_milli: 0, total_light_sleep_time_milli: light * 3600e3, total_slow_wave_sleep_time_milli: sws * 3600e3, total_rem_sleep_time_milli: rem * 3600e3, sleep_cycle_count: 4, disturbance_count: 7 },
    sleep_needed: { baseline_milli: 27395716, need_from_sleep_debt_milli: 0, need_from_recent_strain_milli: 0, need_from_recent_nap_milli: 0 }, respiratory_rate: 15.6, sleep_performance_percentage: 90, sleep_consistency_percentage: 80, sleep_efficiency_percentage: 93.3 } } : {}) });
const whoopRec = (sleep_id, rhr, hrv, temp, state = 'SCORED') => ({ cycle_id: 1, sleep_id, user_id: 1, created_at: 'x', updated_at: 'x', score_state: state, ...(state === 'SCORED' ? { score: { user_calibrating: false, recovery_score: 60, resting_heart_rate: rhr, hrv_rmssd_milli: hrv, spo2_percentage: 96, skin_temp_celsius: temp } } : {}) });
// Night A: recorded ten hours behind UTC, 03:00 to 11:00 local on 21 Dec. In Dubai it ended at 01:00 on the 22nd.
const A = whoopSleep('aaaaaaaa-0000-4000-8000-000000000001', '2026-12-21T13:00:00.000Z', '2026-12-21T21:00:00.000Z', '-10:00', { light: 3.5, sws: 1.5, rem: 2 });
// (no night woke on 22 Dec in its own zone: a missing night)
// Night B: Dubai, 23:00 on 22 Dec to 06:30 on 23 Dec, 6 h 45 min asleep.
const B = whoopSleep('aaaaaaaa-0000-4000-8000-000000000002', '2026-12-22T19:00:00.000Z', '2026-12-23T02:30:00.000Z', '+04:00', { light: 3.25, sws: 1.5, rem: 2 });
const NAP = whoopSleep('aaaaaaaa-0000-4000-8000-000000000003', '2026-12-22T10:00:00.000Z', '2026-12-22T11:30:00.000Z', '+04:00', { nap: true, light: 1, sws: 0.25, rem: 0 });
const BROKEN = { ...whoopSleep('aaaaaaaa-0000-4000-8000-000000000004', '2026-12-19T19:00:00.000Z', '2026-12-20T02:00:00.000Z', '+04:00'), start: 'yesterday evening' };
const PENDING = whoopSleep('aaaaaaaa-0000-4000-8000-000000000005', '2026-12-18T19:00:00.000Z', '2026-12-19T02:00:00.000Z', '+04:00', { state: 'PENDING_SCORE' });
const whoopRoute = ({ first401 = false, limit429 = false } = {}) => { let unauth = first401; return (url, init) => {
  const u = new URL(url), tok = init.headers?.Authorization;
  if (url === 'https://server.test/wearables/whoop/refresh') return res(200, { access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600, scope: 'read:sleep read:recovery offline', token_type: 'bearer' });
  if (u.origin !== 'https://api.prod.whoop.com') return res(404);
  if (limit429) return res(429);
  if (unauth && tok === 'Bearer access-1') { return res(401); }
  if (init.method === 'DELETE' && u.pathname === '/developer/v2/user/access') return res(204);
  if (u.pathname === '/developer/v2/activity/sleep') return u.searchParams.get('nextToken') === 'PAGE2' ? res(200, { records: [B, PENDING] }) : res(200, { records: [A, NAP, BROKEN], next_token: 'PAGE2' });
  if (u.pathname === '/developer/v2/recovery') return res(200, { records: [whoopRec(A.id, 52, 61.3, 33.4), whoopRec(B.id, 55, 48.9, 33.9), whoopRec('aaaaaaaa-0000-4000-8000-00000000ffff', 50, 70, 33), whoopRec(B.id, 0, 0, 0, 'UNSCORABLE')], next_token: '' });
  return res(404);
}; };
{ const m = W.mapWhoop({ sleeps: [A, NAP, BROKEN, B, PENDING], recoveries: [whoopRec(A.id, 52, 61.3, 33.4)] });
  ok('WHOOP mapper: raw samples in the shape normaliseHealth takes, every one from cloud.whoop', m.samples.length > 0 && m.samples.every(s => s.source.bundleId === 'cloud.whoop' && Number.isFinite(s.start) && Number.isFinite(s.end) && Number.isInteger(s.tzOffsetMin)));
  ok('WHOOP mapper: nap, malformed and unscored records are skipped and counted, never fixed', m.stats.skipped.nap === 1 && m.stats.skipped.malformed === 1 && m.stats.skipped.not_scored === 1 && m.stats.used === 3, m.stats);
  ok('WHOOP mapper: HRV is RMSSD, never SDNN', m.samples.some(s => s.type === 'hrv_rmssd' && s.unit === 'ms') && !m.samples.some(s => s.type === 'hrv_sdnn')); }
{ const S = { ...connected('whoop'), sleepLog: typed() }, f = mock(whoopRoute());
  const r = await W.syncProvider(S, 'whoop', { fetch: f, now: NOW, cfg: CFG });
  ok('WHOOP read: ok', r.status === 'ok' && S.wear.whoop.status === 'ok' && S.wear.whoop.at === NOW, r);
  const sleepCalls = f.calls.filter(c => c.url.includes('/v2/activity/sleep'));
  ok('WHOOP read: second page fetched with nextToken, start and end repeated, limit 25', sleepCalls.length === 2 && /nextToken=PAGE2/.test(sleepCalls[1].url) && sleepCalls.every(c => /limit=25/.test(c.url) && /start=/.test(c.url) && /end=/.test(c.url)), sleepCalls.map(c => c.url));
  ok('WHOOP read: calls go to WHOOP with the person\'s token; nothing but refresh would go to our server', f.calls.every(c => c.url.startsWith('https://api.prod.whoop.com/developer/v2/') && c.auth === 'Bearer access-1'));
  const days = DIN.sleepByWakeDay(S, { now: NOW }).days, byDay = Object.fromEntries(days.map(d => [d.day, d]));
  ok('WHOOP night across a time zone: wake day is the day it ended WHERE it was recorded (21 Dec), not Dubai\'s 22 Dec', byDay['2026-12-21']?.h === 7 && byDay['2026-12-21'].src === 'recorded' && byDay['2026-12-21'].source === 'WHOOP', days);
  ok('WHOOP night in Dubai: 6 h 45 min, waking 23 Dec', byDay['2026-12-23']?.h === 6.75 && byDay['2026-12-23'].src === 'recorded', byDay['2026-12-23']);
  ok('missing night stays missing: no figure for 22 Dec, nothing interpolated', !byDay['2026-12-22'] && Object.keys(S.health.data.nights).length === 2, Object.keys(S.health.data.nights));
  ok('nap is not added to any night', Object.values(S.health.data.nights).every(n => !n.napMin && !n.splitMin) && days.filter(d => d.recordedH != null).reduce((a, d) => a + d.h, 0) === 13.75);
  ok('typed night is still there and still read', byDay['2026-12-19']?.h === 6.5 && byDay['2026-12-19'].src === 'reported');
  const nA = S.health.data.nights['2026-12-20'], nB = S.health.data.nights['2026-12-22'];
  ok('stored night keeps WHOOP\'s own start, end, zone and total', nA?.start === Date.parse(A.start) && nA.end === Date.parse(A.end) && nA.tz === -600 && nA.asleepMin === 420 && nA.source === 'cloud.whoop' && nB?.asleepMin === 405 && nB.tz === 240, [nA, nB]);
  ok('HRV lands in nightly.hrv_rmssd for its night; hrv_sdnn stays empty', S.health.data.nightly.hrv_rmssd['2026-12-20']?.value === 61.3 && S.health.data.nightly.hrv_rmssd['2026-12-22']?.value === 48.9 && S.health.data.nightly.hrv_rmssd['2026-12-22'].source === 'cloud.whoop' && !Object.keys(S.health.data.nightly.hrv_sdnn).length, S.health.data.nightly);
  ok('resting heart rate lands in daily.resting_hr on the wake day', S.health.data.daily.resting_hr['2026-12-21']?.value === 52 && S.health.data.daily.resting_hr['2026-12-23']?.value === 55 && !S.health.data.daily.resting_hr['2026-12-22'], S.health.data.daily.resting_hr);
  ok('breathing rate and WHOOP\'s skin temperature (°C, absolute) land on the night', S.health.data.nightly.breathing_rate['2026-12-22']?.value === 15.6 && S.health.data.nightly.skin_temp['2026-12-22']?.value === 33.9);
  ok('a recovery whose sleep was not read, and an unscorable one, are counted not used', r.stats.skipped.no_matching_sleep === 1 && r.stats.skipped.not_scored === 2 && r.stats.skipped.nap === 1 && r.stats.skipped.malformed === 1, r.stats);
  const sig = healthSignals(S.health.data, '2026-12-23');
  ok('Today reads it like any other source: last night\'s sleep from WHOOP, still learning the normal', sig.sleep?.hours === 6.8 && sig.sleep.source === 'WHOOP' && sig.lighter === false && sig.learning.length > 0, sig);
  // a second read changes nothing (same nights, replaced not doubled)
  await W.syncProvider(S, 'whoop', { fetch: mock(whoopRoute()), now: NOW, cfg: CFG });
  ok('reading twice does not double anything', Object.keys(S.health.data.nights).length === 2 && S.health.data.nights['2026-12-22'].asleepMin === 405);
  // disconnect: only WHOOP's entries go; Apple Health nights and typed nights stay
  S.health.data.nights['2026-12-15'] = { asleepMin: 400, start: Date.parse('2026-12-15T19:00:00Z'), end: Date.parse('2026-12-16T02:00:00Z'), source: 'com.apple.health', sourceName: 'Apple Watch', tz: 240 };
  S.health.data.daily.resting_hr['2026-12-16'] = { value: 58, source: 'com.apple.health', sourceName: 'Apple Watch', n: 1 };
  S.health.data.nightly.hrv_sdnn['2026-12-15'] = { value: 44, source: 'com.apple.health', sourceName: 'Apple Watch', n: 3 };
  const before = W.countFrom(S, 'whoop'), fd = mock(whoopRoute()), d = await W.disconnect(S, 'whoop', { fetch: fd, cfg: CFG, now: NOW });
  ok('disconnect asks WHOOP to end access (DELETE /v2/user/access) with the person\'s token', fd.calls.length === 1 && fd.calls[0].method === 'DELETE' && fd.calls[0].url === 'https://api.prod.whoop.com/developer/v2/user/access' && d.revoked === true, fd.calls);
  ok('disconnect removes WHOOP\'s nights and readings and says how many', before.nights === 2 && d.nights === 2 && d.readings === before.readings && d.readings >= 6 && W.countFrom(S, 'whoop').nights === 0 && W.countFrom(S, 'whoop').readings === 0, [before, d]);
  ok('disconnect deletes the tokens', !S.wear.whoop && W.status(S, 'whoop', CFG) === 'off');
  ok('disconnect keeps Apple Health nights and readings', S.health.data.nights['2026-12-15']?.asleepMin === 400 && S.health.data.daily.resting_hr['2026-12-16']?.value === 58 && S.health.data.nightly.hrv_sdnn['2026-12-15']?.value === 44 && Object.keys(S.health.data.nights).length === 1);
  ok('disconnect keeps typed nights', S.sleepLog.nights['2026-12-19'].sleepH === 6.5 && DIN.sleepByWakeDay(S, { now: NOW }).days.some(x => x.day === '2026-12-19' && x.h === 6.5));
  const text = W.removedText('whoop', d);
  ok('the message afterwards is honest that WHOOP keeps its own copy', /WHOOP keeps its own copy/.test(text) && /2 nights/.test(text) && /typed in yourself stays/.test(text), text);
  ok('…and honest when the sign-off could not be confirmed', /could not confirm/.test(W.removedText('whoop', { nights: 0, readings: 0, revoked: false }))); }
{ // 401, then a refresh through our server, then the read goes on
  const S = connected('whoop'), f = mock(whoopRoute({ first401: true })), r = await W.syncProvider(S, 'whoop', { fetch: f, now: NOW, cfg: CFG });
  const i401 = f.calls.findIndex(c => c.auth === 'Bearer access-1'), iRef = f.calls.findIndex(c => c.url === 'https://server.test/wearables/whoop/refresh');
  ok('401 → one refresh at our server → the read finishes', r.status === 'ok' && i401 === 0 && iRef === 1 && f.calls.filter(c => c.url.endsWith('/refresh')).length === 1 && f.calls.slice(2).every(c => c.auth === 'Bearer access-2'), f.calls.map(c => [c.method, c.url, c.auth]));
  ok('the refresh sends only the refresh token; the new pair is stored (single-use tokens)', JSON.stringify(f.calls[iRef].body) === '{"refresh_token":"refresh-1"}' && S.wear.whoop.token.access === 'access-2' && S.wear.whoop.token.refresh === 'refresh-2' && Object.keys(S.health.data.nights).length === 2);
  const S2 = connected('whoop'), f2 = mock((url, init) => (url.endsWith('/refresh') ? res(400) : res(401))), r2 = await W.syncProvider(S2, 'whoop', { fetch: f2, now: NOW, cfg: CFG });
  ok('a refresh that fails → expired, tried once, nothing stored', r2.status === 'expired' && f2.calls.length === 2 && !S2.health && W.status(S2, 'whoop', CFG, NOW) === 'expired', f2.calls.length); }
{ // 429: stop, keep what was there
  const S = connected('whoop'); S.health = { data: { nights: { '2026-12-10': { asleepMin: 420, start: 1, end: 2, source: 'cloud.whoop', sourceName: 'WHOOP' } }, daily: { resting_hr: {} }, nightly: {} } };
  const f = mock(whoopRoute({ limit429: true })), r = await W.syncProvider(S, 'whoop', { fetch: f, now: NOW, cfg: CFG });
  ok('429 → rate_limited after one call, no retry, stored nights untouched', r.status === 'rate_limited' && f.calls.length === 1 && S.wear.whoop.status === 'rate_limited' && S.health.data.nights['2026-12-10'].asleepMin === 420);
  ok('a rate limit does not sign the person out', W.status(S, 'whoop', CFG, NOW) === 'connected' && S.wear.whoop.token.access === 'access-1');
  const r5 = await W.syncProvider(connected('whoop'), 'whoop', { fetch: mock(() => res(500)), now: NOW, cfg: CFG }), rn = await W.syncProvider(connected('whoop'), 'whoop', { fetch: mock(() => { throw new Error('offline'); }), now: NOW, cfg: CFG });
  ok('a server error or no network → error', r5.status === 'error' && rn.status === 'error');
  ok('not configured or not connected: no call at all', (await W.syncProvider(connected('whoop'), 'whoop', { fetch: f, now: NOW, cfg: {} })).status === 'not_configured' && (await W.syncProvider({}, 'whoop', { fetch: f, now: NOW, cfg: CFG })).status === 'off' && f.calls.length === 1); }
{ // a night this phone already holds from Apple Health is kept; WHOOP fills only what is empty
  const S = connected('whoop'); S.health = { data: { nights: { '2026-12-22': { asleepMin: 380, start: Date.parse(B.start), end: Date.parse(B.end), source: 'com.apple.health', sourceName: 'Apple Watch', tz: 240 } }, daily: { resting_hr: {} }, nightly: {} } };
  const r = await W.syncProvider(S, 'whoop', { fetch: mock(whoopRoute()), now: NOW, cfg: CFG });
  ok('one source per night: the Apple Health night stays, WHOOP\'s other night is added', S.health.data.nights['2026-12-22'].source === 'com.apple.health' && S.health.data.nights['2026-12-22'].asleepMin === 380 && S.health.data.nights['2026-12-20'].source === 'cloud.whoop' && r.stats.keptOther === 1, r.stats); }
{ const S = connected('whoop'), c = { ...CFG, whoop: { clientId: 'test-client', proxy: true } }, f = mock(() => res(200, { records: [] }));
  await W.syncProvider(S, 'whoop', { fetch: f, now: NOW, cfg: c });
  ok('proxy mode sends the same calls through our server', f.calls.length === 2 && f.calls.every(x => x.url.startsWith('https://server.test/wearables/whoop/proxy/v2/'))); }

/* ====================== Oura (mock provider) ====================== */
// Documented shape: PublicModifiedSleepModel, OpenAPI 1.44; collection { data, next_token }.
const ouraSleep = (id, type, bedtime_start, bedtime_end, { phases = null, total = 25200, hrv = 64, breath = 14.25, low = 49 } = {}) => ({ id, average_breath: breath, average_heart_rate: 55.5, average_hrv: hrv, awake_time: 1800, bedtime_end, bedtime_start, day: bedtime_end.slice(0, 10), deep_sleep_duration: 5400, efficiency: 93,
  heart_rate: null, hrv: null, latency: 900, light_sleep_duration: 12600, low_battery_alert: false, lowest_heart_rate: low, movement_30_sec: null, period: 0, readiness: null, readiness_score_delta: null, rem_sleep_duration: 7200, restless_periods: 3,
  sleep_algorithm_version: 'v2', sleep_analysis_reason: null, sleep_phase_30_sec: null, sleep_phase_5_min: phases, sleep_score_delta: null, time_in_bed: (Date.parse(bedtime_end) - Date.parse(bedtime_start)) / 1000, total_sleep_duration: total, type, ring_id: null });
// Night B: Dubai 23:00 → 06:30, 90 five-minute stages: 15 min awake, then asleep with one 15-minute wake: 7 h asleep.
const PH = '444' + '2'.repeat(30) + '1'.repeat(18) + '444' + '3'.repeat(24) + '2'.repeat(12);
const OB = ouraSleep('oura-b', 'long_sleep', '2026-12-22T23:00:00+04:00', '2026-12-23T06:30:00+04:00', { phases: PH, total: 25200 });
// Night A: ten hours behind UTC, 03:00 → 11:00 local on 21 Dec, no stage string: Oura's total (7 h) is used.
const OA = ouraSleep('oura-a', 'long_sleep', '2026-12-21T03:00:00-10:00', '2026-12-21T11:00:00-10:00', { phases: null, total: 25200, hrv: 71 });
const ONAP = ouraSleep('oura-nap', 'late_nap', '2026-12-22T15:00:00+04:00', '2026-12-22T16:00:00+04:00', { total: 3000 });
const OREST = ouraSleep('oura-rest', 'rest', '2026-12-22T13:00:00+04:00', '2026-12-22T13:30:00+04:00', { total: 0 });
const OSHORT = ouraSleep('oura-short', 'sleep', '2026-12-20T14:00:00+04:00', '2026-12-20T16:00:00+04:00', { total: 6000 });
const OBAD = ouraSleep('oura-bad', 'long_sleep', '2026-12-19T23:00:00', '2026-12-20T06:00:00', {}); // times without a zone
const ODEL = ouraSleep('oura-del', 'deleted', '2026-12-18T23:00:00+04:00', '2026-12-19T06:00:00+04:00', {});
const ouraRoute = (url, init) => { const u = new URL(url); if (u.origin !== 'https://api.ouraring.com' || u.pathname !== '/v2/usercollection/sleep') return res(url.includes('/revoke') ? 200 : 404, { ok: true });
  if (init.headers?.Authorization !== 'Bearer access-1') return res(401);
  return u.searchParams.get('next_token') === 'NEXT' ? res(200, { data: [OB, OREST, ODEL], next_token: null }) : res(200, { data: [OA, ONAP, OSHORT, OBAD], next_token: 'NEXT' }); };
{ const S = { ...connected('oura'), sleepLog: typed() }, f = mock(ouraRoute), r = await W.syncProvider(S, 'oura', { fetch: f, now: NOW, cfg: CFG });
  const oc = f.calls.filter(c => c.url.startsWith('https://api.ouraring.com'));
  ok('Oura read: ok, two pages, start_date and end_date on both, next_token on the second', r.status === 'ok' && oc.length === 2 && /next_token=NEXT/.test(oc[1].url) && oc.every(c => /start_date=2026-11-08/.test(c.url) && /end_date=2026-12-24/.test(c.url)), oc.map(c => c.url));
  const byDay = Object.fromEntries(DIN.sleepByWakeDay(S, { now: NOW }).days.map(d => [d.day, d]));
  ok('Oura night from real 5-minute stages: 7 h, waking 23 Dec in Dubai', byDay['2026-12-23']?.h === 7 && byDay['2026-12-23'].source === 'Oura', byDay['2026-12-23']);
  ok('Oura night across a time zone, from Oura\'s total: 7 h, wake day 21 Dec where it was recorded', byDay['2026-12-21']?.h === 7 && S.health.data.nights['2026-12-20']?.tz === -600 && S.health.data.nights['2026-12-20'].start === Date.parse(OA.bedtime_start) && S.health.data.nights['2026-12-20'].end === Date.parse(OA.bedtime_end), S.health.data.nights);
  ok('stage night starts when sleep started (after the 15 awake minutes), ends at the last asleep stage', S.health.data.nights['2026-12-22'].start === Date.parse(OB.bedtime_start) + 15 * 60e3 && S.health.data.nights['2026-12-22'].end === Date.parse(OB.bedtime_end) && S.health.data.nights['2026-12-22'].asleepMin === 420);
  ok('late nap, rest, short period, deleted and zone-less records: skipped and counted; nothing for 22 Dec', r.stats.skipped.not_main_sleep === 3 && r.stats.skipped.deleted === 1 && r.stats.skipped.malformed === 1 && r.stats.used === 2 && !byDay['2026-12-22'] && Object.keys(S.health.data.nights).length === 2 && Object.values(S.health.data.nights).every(n => !n.napMin && !n.splitMin), r.stats);
  // 23 Dec 2026, deliberate change: Oura's HRV measure was not read at source, so by default it is NOT stored as RMSSD
  // (OURA_RULES.hrvAsRmssd is false). The switch itself is still tested below, both ways.
  ok('Oura HRV is not stored by default (measure not confirmed at source); breathing rate on the night', !Object.keys(S.health.data.nightly.hrv_rmssd).length && S.health.data.nightly.breathing_rate['2026-12-22']?.value === 14.3 && !Object.keys(S.health.data.nightly.hrv_sdnn).length, S.health.data.nightly);
  { const yes = W.mapOura({ sleeps: [OB] }, { hrvAsRmssd: true, lowestHrAsResting: false }); ok('with the switch on, Oura HRV maps to hrv_rmssd in ms', yes.samples.some(s => s.type === 'hrv_rmssd' && s.value === 64 && s.unit === 'ms')); }
  ok('Oura\'s lowest sleeping heart rate is NOT stored as resting heart rate (no source for that name)', !Object.keys(S.health.data.daily.resting_hr).length);
  ok('Oura gives temperature only as a deviation: nothing is stored as a temperature', !Object.keys(S.health.data.nightly.skin_temp).length);
  const d = await W.disconnect(S, 'oura', { fetch: mock(ouraRoute), cfg: CFG, now: NOW });
  ok('Oura disconnect: through our server, its entries removed, typed night kept', d.revoked === true && d.nights === 2 && !Object.keys(S.health.data.nights).length && !S.wear.oura && S.sleepLog.nights['2026-12-19'].sleepH === 6.5, d); }
{ const on = W.mapOura({ sleeps: [OB] }, { hrvAsRmssd: false, lowestHrAsResting: true });
  ok('the two Oura judgement switches do what they say', !on.samples.some(s => s.type === 'hrv_rmssd') && on.samples.some(s => s.type === 'resting_hr' && s.value === 49 && s.start === Date.parse(OB.bedtime_end)));
  const mis = W.mapOura({ sleeps: [ouraSleep('oura-mis', 'long_sleep', '2026-12-22T23:00:00+04:00', '2026-12-23T06:30:00+04:00', { phases: PH, total: 18000 })] });
  ok('stages that disagree with Oura\'s own total by more than the slack: the total is used and it is counted', mis.stats.stageMismatch === 1 && mis.samples.filter(s => s.type === 'sleep').reduce((a, s) => a + s.end - s.start, 0) === 18000e3 && mis.samples.filter(s => s.type === 'sleep').every(s => s.stage === 'asleep'), mis.stats);
  const none = W.mapOura({ sleeps: [ouraSleep('oura-none', 'long_sleep', '2026-12-22T23:00:00+04:00', '2026-12-23T06:30:00+04:00', { phases: null, total: null }), ouraSleep('oura-long', 'long_sleep', '2026-12-22T23:00:00+04:00', '2026-12-23T06:30:00+04:00', { total: 40000 }), null, 'x'] });
  ok('no stages and no total, a total longer than the night, junk: skipped, never guessed', none.samples.length === 0 && none.stats.skipped.no_duration === 1 && none.stats.skipped.malformed === 3, none.stats); }
{ // client-side flow: no refresh token, so a 401 means sign in again
  const S = { wear: { oura: { token: { access: 'old', refresh: null, exp: NOW + 1000 } } } }, c = { oura: { clientId: 'test-client', flow: 'token' } }, f = mock(ouraRoute), r = await W.syncProvider(S, 'oura', { fetch: f, now: NOW, cfg: c });
  ok('Oura client-side flow: 401 → expired, no server is called', r.status === 'expired' && f.calls.length === 1 && W.status(S, 'oura', c, NOW) === 'expired');
  const d = await W.disconnect(S, 'oura', { fetch: f, cfg: c, now: NOW });
  ok('…and with no server the sign-off is not claimed', d.revoked === false && f.calls.length === 1 && !S.wear.oura); }

/* ====================== Garmin (mock of OUR server) ====================== */
const ms = s => Date.parse(s);
const GB = { id: 'g-b', startMs: ms('2026-12-22T19:00:00Z'), endMs: ms('2026-12-23T02:30:00Z'), tzOffsetMin: 240, main: true, asleepSec: 24300, hrvRmssdMs: 42, breathingBrpm: 13.5,
  stages: [{ stage: 'light', startMs: ms('2026-12-22T19:15:00Z'), endMs: ms('2026-12-22T22:00:00Z') }, { stage: 'deep', startMs: ms('2026-12-22T22:00:00Z'), endMs: ms('2026-12-22T23:30:00Z') }, { stage: 'awake', startMs: ms('2026-12-22T23:30:00Z'), endMs: ms('2026-12-23T00:00:00Z') }, { stage: 'rem', startMs: ms('2026-12-23T00:00:00Z'), endMs: ms('2026-12-23T02:30:00Z') }] };
const GA = { id: 'g-a', startMs: ms('2026-12-21T13:00:00Z'), endMs: ms('2026-12-21T21:00:00Z'), tzOffsetMin: -600, main: true, asleepSec: 25200 };
const GNAP = { id: 'g-nap', startMs: ms('2026-12-22T10:00:00Z'), endMs: ms('2026-12-22T11:00:00Z'), tzOffsetMin: 240, main: false, asleepSec: 3000 };
const GBAD = { id: 'g-bad', startMs: 'soon', endMs: ms('2026-12-20T02:00:00Z'), tzOffsetMin: 240, main: true, asleepSec: 20000 };
const GUNK = { id: 'g-unknown', startMs: ms('2026-12-18T19:00:00Z'), endMs: ms('2026-12-19T02:00:00Z'), tzOffsetMin: 240, asleepSec: 20000 }; // main not stated
const garminRoute = (url, init) => { const u = new URL(url);
  if (url === 'https://server.test/wearables/garmin/revoke') return res(200, { ok: true });
  if (u.origin + u.pathname !== 'https://server.test/wearables/garmin/data') return res(404);
  if (init.headers?.Authorization !== 'Bearer access-1') return res(401);
  return u.searchParams.get('cursor') === 'C2' ? res(200, { sleeps: [GB, GUNK], dailies: [{ day: '2026-12-23', restingHrBpm: 51, atMs: ms('2026-12-23T02:30:00Z'), tzOffsetMin: 240 }, { day: '2026-12-25', restingHrBpm: 51, atMs: ms('2026-12-23T02:30:00Z'), tzOffsetMin: 240 }] })
    : res(200, { sleeps: [GA, GNAP, GBAD], dailies: [{ day: '2026-12-21', restingHrBpm: 53, atMs: ms('2026-12-21T21:00:00Z'), tzOffsetMin: -600 }], next_cursor: 'C2' }); };
{ const S = { ...connected('garmin'), sleepLog: typed() }, f = mock(garminRoute), r = await W.syncProvider(S, 'garmin', { fetch: f, now: NOW, cfg: CFG });
  ok('Garmin read: collected from OUR server only, two pages by cursor', r.status === 'ok' && f.calls.length === 2 && f.calls.every(c => c.url.startsWith('https://server.test/wearables/garmin/data?since=')) && /cursor=C2/.test(f.calls[1].url), f.calls.map(c => c.url));
  const byDay = Object.fromEntries(DIN.sleepByWakeDay(S, { now: NOW }).days.map(d => [d.day, d]));
  ok('Garmin nights: stage night 6 h 45 min waking 23 Dec; total-only night 7 h waking 21 Dec in its own zone', byDay['2026-12-23']?.h === 6.75 && byDay['2026-12-21']?.h === 7 && byDay['2026-12-21'].source === 'Garmin' && !byDay['2026-12-22'], byDay);
  ok('Garmin: nap, a sleep not marked main, and a malformed one are skipped and counted', r.stats.skipped.not_main_sleep === 1 && r.stats.skipped.malformed === 2 && r.stats.skipped.day_mismatch === 1 && Object.keys(S.health.data.nights).length === 2, r.stats);
  ok('Garmin: HRV in hrv_rmssd, resting heart rate on its own day', S.health.data.nightly.hrv_rmssd['2026-12-22']?.value === 42 && !S.health.data.nightly.hrv_rmssd['2026-12-20'] && S.health.data.daily.resting_hr['2026-12-23']?.value === 51 && S.health.data.daily.resting_hr['2026-12-21']?.value === 53 && S.health.data.daily.resting_hr['2026-12-23'].source === 'cloud.garmin', S.health.data);
  const fd = mock(garminRoute), d = await W.disconnect(S, 'garmin', { fetch: fd, cfg: CFG, now: NOW });
  ok('Garmin disconnect tells our server to stop, removes its entries, keeps typed nights', d.revoked && fd.calls[0].url === 'https://server.test/wearables/garmin/revoke' && d.nights === 2 && !Object.keys(S.health.data.nights).length && S.sleepLog.nights['2026-12-19']); }

/* ====================== consent wording and the card ====================== */
const BANNED = /\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const sets = [...W.PROVIDER_IDS.map(p => W.consentFor(p, CFG)), W.consentFor('oura', { oura: { clientId: 'test-client', flow: 'token' } }), W.consentFor('whoop', { ...CFG, whoop: { clientId: 'test-client', proxy: true } })];
{ const long = sets.flat().flatMap(l => l.split(/(?<=[.!?])\s+/)).filter(s => s.split(/\s+/).length > 20);
  ok('consent: every sentence is 20 words or fewer', long.length === 0, long); }
ok('consent: says what is read, where it is kept, what is never done, and how to stop', W.PROVIDER_IDS.every(p => { const t = W.CONSENT[p].join(' '); return /sleep times and hours asleep/.test(t) && /kept on this phone/.test(t) && /not sent to your coach/.test(t) && /not sold/.test(t) && /not used for adverts/.test(t) && /press Disconnect/.test(t) && /keeps its own copy/.test(t); }));
ok('consent: WHOOP and Oura say the server is used only to sign in', /used only to sign in/.test(W.CONSENT.whoop.join(' ')) && /used only to sign in/.test(W.CONSENT.oura.join(' ')));
ok('consent: Garmin says plainly that readings go to the server first and are deleted after', /Garmin sends your readings to the app's server/.test(W.CONSENT.garmin.join(' ')) && /Then it deletes them/.test(W.CONSENT.garmin.join(' ')) && !/used only to sign in/.test(W.CONSENT.garmin.join(' ')));
ok('consent: proxy mode and the no-server flow say what is true for them', /also pass through the app's server/.test(sets[4].join(' ')) && /server is not used/.test(sets[3].join(' ')) && !/secret key/.test(sets[3].join(' ')));
ok('consent: only what is read is promised (Oura: no resting heart rate; WHOOP: all five)', !/resting heart rate/.test(W.CONSENT.oura.join(' ')) && /resting heart rate, HRV, breathing rate and skin temperature/.test(W.CONSENT.whoop.join(' ')));
{ const off = wearCloudHTML({}, undefined, { now: NOW }), on = wearCloudHTML({}, CFG, { now: NOW }), conn = wearCloudHTML(connected('whoop', { at: NOW, status: 'ok' }), CFG, { now: NOW });
  ok('card: one folded block with the agreed title', /^<details class="card" id="wearCloud">/.test(off) && /<summary>Connect WHOOP, Oura or Garmin<\/summary>/.test(off) && (off.match(/<details/g) || []).length === 1);
  ok('card with no config: "Not available yet", no button at all', /Not available yet/.test(off) && !/<button/.test(off) && (off.match(/data-wear-status="not_configured"/g) || []).length === 3);
  ok('card with config: a Connect button per provider, none of them filled', (on.match(/data-wear="connect:/g) || []).length === 3 && !/class="cta"/.test(on) && !/data-wear="disconnect:/.test(on));
  ok('card when connected: Read again and Disconnect, the not-yet-tested line, still no filled button', /data-wear="sync:whoop"/.test(conn) && /data-wear="disconnect:whoop"/.test(conn) && /Not yet tested against the real service/.test(conn) && !/class="cta"/.test(conn));
  ok('card: every button is at least 44 px high', [...(on + conn).matchAll(/<button[^>]*>/g)].every(m => /min-height:44px/.test(m[0])));
  ok('card: text is escaped', !/<script/i.test(wearCloudHTML({ wear: { whoop: { token: { access: 'a' }, status: '<script>' } } }, CFG, { now: NOW }))); }

/* ====================== guards on the source files ====================== */
{ const core = fs.readFileSync(new URL('../js/wear-cloud.js', import.meta.url), 'utf8'), ui = fs.readFileSync(new URL('../js/wear-cloud-ui.js', import.meta.url), 'utf8'), sync = fs.readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8');
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  ok('no client id, secret or key is written in js/wear-cloud.js', !/client_?secret\s*[:=]\s*['"`][^'"`]+/i.test(core) && !/client_?id\s*[:=]\s*['"`][A-Za-z0-9_-]{6,}['"`]/i.test(core) && !/['"`][A-Za-z0-9_\-]{32,}['"`]/.test(core) && !/sb_publishable|Bearer [A-Za-z0-9]{12,}/.test(core) && !/test-client/.test(core));
  ok('…and the code never sends a client secret anywhere', !/client_secret/.test(strip(core)) && !/client_secret/.test(strip(ui)));
  ok('the only fixed web addresses in the code are the documented provider hosts', [...strip(core).matchAll(/https:\/\/[a-z0-9.-]+/g)].map(m => m[0]).every(h => ['https://api.prod.whoop.com', 'https://developer.whoop.com', 'https://cloud.ouraring.com', 'https://api.ouraring.com', 'https://developer.garmin.com'].includes(h)));
  ok('the files use no browser storage of their own and no cloud config file', !/localStorage|sessionStorage|indexedDB|cloud-config/.test(strip(core) + strip(ui)));
  ok('privacy: the sync code never reads S.wear', !/\bwear\b/.test(sync.replace(/\/\/.*$/gm, '')));
  ok('app text has no banned word', !BANNED.test(strip(core)) && !BANNED.test(strip(ui)), [strip(core).match(BANNED)?.[0], strip(ui).match(BANNED)?.[0]]);
  ok('the pipeline is the shared one: normaliseHealth → summariseHealth → mergeHealth, imported not copied', /import \{ normaliseHealth, summariseHealth, mergeHealth \} from '\.\/health\.js'/.test(core) && !/function (normaliseHealth|summariseHealth|mergeHealth)/.test(core)); }

// 23 Dec 2026: "Disconnect and forget" for health data also drops wearable sign-ins from the phone, so nothing is read
// again until she connects again herself. The backup file never holds them either.
{ const { forgetHealth } = await import('../js/health-ui.js');
  const S = { health: { data: { nights: { '2026-12-20': { asleepMin: 420, source: 'cloud.whoop' } }, daily: { resting_hr: {} }, nightly: {} } }, wear: { whoop: { token: { access: 'a', refresh: 'r', exp: 1 }, status: 'ok' } } };
  forgetHealth(S);
  ok('forgetting health data removes the nights and the wearable sign-in from the phone', !Object.keys(S.health.data.nights).length && !S.wear.whoop && S.health.off === true);
  const fsm = await import('fs'); const app = fsm.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('the backup file leaves the wearable sign-ins out', /const backupData = \(\) => \(\{[^\n]*wear: undefined/.test(app)); }
console.log(fail ? `wear-cloud: ${fail} of ${pass + fail} FAILED` : `wear-cloud: all ${pass} pass`); process.exit(fail ? 1 : 0);
