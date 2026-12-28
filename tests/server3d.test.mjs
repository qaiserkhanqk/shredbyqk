// Server 3D analysis (app side): feature flag off by default, adults only, consent required, upload + polling with a
// timeout, engine name shown, "about" wording. The server is faked here; server/body3d has its own Python tests.
import { readFileSync } from 'node:fs';
import { SERVER3D_CONFIG, CONSENT_TEXT, server3dOffered, server3dReady, consentOn, consentOff, submitJob, pollJob, displayRows, engineName, historyEntry } from '../js/server3d.js';
import { cardState } from '../js/server3d-ui.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const adult = { age: 30 }, teen = { age: 16 }, unknown = {};
const ON = { ...SERVER3D_CONFIG, feature: true, endpoint: 'https://srv.example/body3d/jobs', pollMs: 1, timeoutMs: 1000 };

// Flag and gates
check('off by default: feature flag false and no endpoint', SERVER3D_CONFIG.feature === false && SERVER3D_CONFIG.endpoint === '');
check('off by default: not offered even to an adult', !server3dOffered({ profile: adult }));
check('endpoint comes from config, not hard-coded in the module', !/https?:\/\//.test(readFileSync(new URL('../js/server3d.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')));
check('offered to an adult when switched on in config', server3dOffered({ profile: adult, config: ON }));
check('never for under-18s', !server3dOffered({ profile: teen, config: ON }) && cardState({ profile: teen, setting: consentOn(), hasVideo: true, config: ON }) === 'hidden');
check('never when age is unknown', !server3dOffered({ profile: unknown, config: ON }));
check('"18 or over" sign-up band counts', server3dOffered({ profile: { ageBand: '18+' }, config: ON }));
check('needs consent first', cardState({ profile: adult, setting: undefined, hasVideo: true, config: ON }) === 'consent');
check('consent recorded with time and wording version', (() => { const c = consentOn(1234); return c.on && c.consentAt === 1234 && server3dReady({ profile: adult, setting: c, config: ON }); })());
check('older consent wording does not count', !server3dReady({ profile: adult, setting: { on: true, consentAt: 1, consentVersion: 0 }, config: ON }));
check('switching off forgets consent', !server3dReady({ profile: adult, setting: consentOff(), config: ON }));
check('ready with consent and a side video', cardState({ profile: adult, setting: consentOn(), hasVideo: true, config: ON }) === 'ready');
check('demo (no video): asks for a video', cardState({ profile: adult, setting: consentOn(), hasVideo: false, config: ON }) === 'needVideo');
check('consent text says upload, process, delete', /uploaded to the app's server, processed and deleted/.test(CONSENT_TEXT));

// Upload
const video = { size: 5e6, type: 'video/quicktime' };
let seen = [];
const fake = handler => async (url, init = {}) => { seen.push({ url, init }); return handler(url, init); };
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
seen = [];
const id = await submitJob(video, { preset: 'squat', heightCm: 178.4, arm: 'R' }, { config: { ...ON, getToken: () => 'tok' }, fetchFn: fake(() => res(202, { id: 'abc', status: 'queued' })) });
check('upload: returns the job id', id === 'abc');
check('upload: POST to the configured endpoint with options in the query', seen[0].init.method === 'POST' && seen[0].url.startsWith(ON.endpoint + '?') && /preset=squat/.test(seen[0].url) && /heightCm=178/.test(seen[0].url));
check('upload: signed-in token sent, video sent as the body with its type', seen[0].init.headers.authorization === 'Bearer tok' && seen[0].init.body === video && seen[0].init.headers['content-type'] === 'video/quicktime');
let err = '';
try { await submitJob(video, {}, { config: SERVER3D_CONFIG, fetchFn: fake(() => res(202, { id: 'x' })) }); } catch (e) { err = e.message; }
check('upload refused while the flag is off', err === 'off');
try { await submitJob({ size: 9e8 }, {}, { config: ON, fetchFn: fake(() => res(202, {})) }); } catch (e) { err = e.message; }
check('too-large video refused before upload', /too large/.test(err));
try { await submitJob(video, {}, { config: ON, fetchFn: fake(() => res(429, {})) }); } catch (e) { err = e.message; }
check('rate limit: plain message', /a lot this hour/.test(err));

// Polling
const result = { engine: { name: 'SAM 3D Body + OpenSim (server)' }, summary: { preset: 'Squat / landing', key: { label: 'Deepest point' }, rows: [{ k: 'kneeL', name: 'Knee bend, left', min: 0.4, max: 99.6, range: 99.2, at: 99.1 }], flags: [], notes: ['Estimate from one camera'] } };
let n = 0, progress = [];
seen = [];
const got = await pollJob('abc', { config: ON, sleep: async () => {}, onProgress: (s, p) => progress.push(s), fetchFn: fake((url, init) => {
  if (init.method === 'DELETE') return res(200, {});
  n++; return res(200, n < 3 ? { id: 'abc', status: n < 2 ? 'queued' : 'running', progress: 0.5 } : { id: 'abc', status: 'done', result });
}) });
check('poll: waits through queued and running, returns the result', got === result && progress.join() === 'queued,running');
check('poll: deletes the result from the server once collected', seen.some(s => s.init.method === 'DELETE' && s.url.endsWith('/abc')));
let t = 0;
try { await pollJob('abc', { config: ON, now: () => (t += 400), sleep: async () => {}, fetchFn: fake(() => res(200, { status: 'running', progress: 0.1 })) }); err = ''; } catch (e) { err = e.message; }
check('poll: stops at the time limit with a message', /took too long/.test(err));
try { await pollJob('abc', { config: ON, sleep: async () => {}, fetchFn: fake(() => res(200, { status: 'failed', error: 'No athlete found.' })) }); } catch (e) { err = e.message; }
check('poll: server failure message shown', err === 'No athlete found.');
try { await pollJob('abc', { config: ON, sleep: async () => {}, fetchFn: async () => { throw new Error('offline'); } }); } catch (e) { err = e.message; }
check('poll: gives up when the server cannot be reached', /Couldn’t reach the server/.test(err));

// Display
const rows = displayRows(result);
check('result: angles say "about"', rows[0].main === 'about 99°' && rows[0].min === 'about 0°');
check('result: engine name shown', engineName(result) === 'SAM 3D Body + OpenSim (server)' && engineName({}) === 'SAM 3D Body + OpenSim (server)');
const h = historyEntry(result, { athlete: 'QK', heightCm: 178 }, 5);
check('history: same shape as the lab, plus the engine, no video', h.engine && h.rows[0].k === 'kneeL' && h.rows[0].at === 99 && h.cameras === 1 && !('video' in h) && !('series' in h));

// Wording in the user-facing app files
const ui = readFileSync(new URL('../js/server3d-ui.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/server3d.js', import.meta.url), 'utf8');
check('wording: no accuracy, validation, diagnosis or treatment claims', !/\b(accurate|accuracy|validated|diagnos|treat|cure|prevent)/i.test(ui.replace(/\/\/.*$/gm, '')));

console.log(fail ? `\n${fail} failed` : '\nall server 3D (app) checks passed');
process.exit(fail ? 1 : 0);
