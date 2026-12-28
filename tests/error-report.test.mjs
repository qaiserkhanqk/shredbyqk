// The error report a member chooses to send (js/error-report.js). Build 2, backend, 23 Dec 2026.
// Pins exactly what a report may hold, that personal text cannot ride along, and that nothing is sent by default.
// Run: node tests/error-report.test.mjs
import fs from 'node:fs';
import { buildReport, asText, send, scrub, fileOf, deviceOf, ENDPOINT, ENTRY_FIELDS, setReporter, hasReporter, relay } from '../js/error-report.js';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)?.slice(0, 500)); } };
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// A log as bad as it could be: personal text in every field, fields that do not belong.
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const dirty = [
  { at: '2026-12-23T08:17:44.123Z', type: 'error', message: 'Cannot read properties of undefined (reading "ferritin") for Amna Khan amna.khan@example.com weight 61.5 kg period day 14', where: 'https://shred.example/js/bloods.js?v=3:120:14', build: 'shred-qk-v322', started: true, name: 'Amna Khan', uid: 'client-a', state: { profile: { name: 'Amna' } }, url: 'https://shred.example/?token=SECRET123', stack: 'at readBlood (https://shred.example/js/bloods.js:120:14) "ferritin 8"' },
  { at: '2026-12-23T09:01:00Z', type: 'promise', message: "Failed to fetch 'https://abc.supabase.co/rest/v1/profiles?id=eq.7f3c' Bearer eyJhbGciOi.payload.sig", where: 'capacitor://localhost/js/sync.js:66:9', build: '<script>alert(1)</script>' },
  { at: 'not a date', type: 'weird-type', message: { toString() { return 'object message with phone +971 50 123 4567'; } }, where: 'javascript:alert(1)' },
  null, 'text', 42,
  { at: '2026-12-22T23:59:59Z', type: 'start', message: 'the app did not start', fails: 2, started: false, line: 7, col: 3, file: 'js/app.js' },
];
const report = buildReport({ entries: dirty, build: 'shred-qk-v322', app: '1.3.0', switches: { studio: true, shortPlan: false, 'bad key!': true, secret: 'value' }, ua: UA, now: Date.UTC(2026, 11, 23, 10, 30) });
const text = asText(report), json = JSON.stringify(report);

ok('top level holds only the fixed fields', JSON.stringify(Object.keys(report).sort()) === JSON.stringify(['app', 'build', 'device', 'errors', 'kind', 'made', 'native', 'switches', 'v']), Object.keys(report));
ok('each entry holds only the fixed fields', report.errors.every(e => JSON.stringify(Object.keys(e)) === JSON.stringify(ENTRY_FIELDS)), report.errors[0] && Object.keys(report.errors[0]));
ok('the fixed fields are these nine', ENTRY_FIELDS.join() === 'at,type,message,file,line,col,build,started,fails');
ok('things that are not entries are dropped', report.errors.length === 4);
for (const leak of ['Amna', 'Khan', 'example.com', 'ferritin', '61', 'SECRET123', 'client-a', 'eyJ', 'supabase.co', '7f3c', '971', '4567', 'alert', '<script', 'period day 14', 'Mozilla', 'AppleWebKit', '18_2', '15E148', 'secret', 'value'])
  ok(`nothing personal rides along: no "${leak}" in the report or its text`, !json.includes(leak) && !text.includes(leak), (json + text).slice(Math.max(0, (json + text).indexOf(leak) - 60), (json + text).indexOf(leak) + 40));
ok('quoted text, numbers, links and emails are replaced', /\[text\]/.test(report.errors[0].message) && /\[email\]/.test(report.errors[0].message) && /#/.test(report.errors[0].message) && /\[link\]|\[text\]/.test(report.errors[1].message), report.errors.map(e => e.message));
ok('messages are cut to 200 characters', buildReport({ entries: [{ message: 'x '.repeat(500) }] }).errors[0].message.length <= 200);
ok('the file is the app\'s own path, with line and column', report.errors[0].file === 'js/bloods.js' && report.errors[0].line === 120 && report.errors[0].col === 14 && report.errors[1].file === 'js/sync.js', report.errors.map(e => e.file));
ok('an address that is not an app file gives no file', report.errors[2].file === '' && fileOf('https://evil.example/x').file === '');
ok('time is to the hour', report.errors[0].at === '2026-12-23T08:00Z' && report.made === '2026-12-23T10:00Z' && report.errors[2].at === null, [report.errors[0].at, report.made]);
ok('an unknown kind becomes "other"; a bad build name is dropped', report.errors[2].type === 'other' && report.errors[1].build === null);
ok('the phone is described by family and major version only', report.device === 'iPhone, iOS 18' && deviceOf('Mozilla/5.0 (Linux; Android 14; Pixel 8)') === 'Android 14' && deviceOf('') === 'other');
ok('switches: only on/off values with plain names', JSON.stringify(report.switches) === JSON.stringify({ studio: true, shortPlan: false }), report.switches);
ok('the start-up entry keeps its count', report.errors[3].fails === 2 && report.errors[3].started === false && report.errors[3].file === 'js/app.js' && report.errors[3].line === 7);
ok('at most the last 50 entries', buildReport({ entries: Array.from({ length: 80 }, (_, i) => ({ type: 'error', message: `m${i}` })) }).errors.length === 50);
ok('the text the member reads holds every entry of the report', report.errors.every(e => text.includes(e.message || '(no message)')) && /4 entries/.test(text) && /Build shred-qk-v322/.test(text) && /Switches on: studio/.test(text));
ok('an empty or broken log makes an empty report, not an error', buildReport({ entries: null }).errors.length === 0 && buildReport().errors.length === 0 && /0 entries/.test(asText(buildReport())));
ok('engine words stay readable, so the report is still useful', scrub('TypeError: Cannot read properties of undefined (reading "x")') === 'TypeError: Cannot read properties of undefined (reading [text])' && scrub('Uncaught RangeError: Maximum call stack size exceeded') === 'Uncaught RangeError: Maximum call stack size exceeded', scrub('TypeError: Cannot read properties of undefined (reading "x")'));
ok('text in another script is removed (it could be anything the member typed)', !/[^\x20-\x7E]/.test(scrub('Failed for آمنہ خان and 阿明')));
ok('scrub is safe on anything', scrub(null) === '' && scrub(undefined) === '' && scrub({}) === '[object Object]' && scrub(12345) === '#');

// ---- sending: off by default, and narrow when on
ok('the shipped address is empty: sending is off', ENDPOINT === '');
let calls = 0; const count = async () => { calls++; return { ok: true }; };
ok('with no address nothing is sent', (await send(report, { fetchFn: count })).reason === 'off' && calls === 0);
ok('an address that is not https is refused', (await send(report, { endpoint: 'http://reports.example/in', fetchFn: count })).reason === 'off' && (await send(report, { endpoint: 'javascript:alert(1)', fetchFn: count })).reason === 'off' && (await send(report, { endpoint: 'not a url', fetchFn: count })).reason === 'off' && calls === 0);
let seen = null;
const r = await send(report, { endpoint: 'https://reports.example/in', fetchFn: async (u, o) => { seen = { u, o }; return { ok: true }; } });
ok('with an address: one POST of exactly the report', r.sent === true && seen.u === 'https://reports.example/in' && seen.o.method === 'POST' && seen.o.body === JSON.stringify(report));
ok('…with no cookies, no sign-in token and no page address', seen.o.credentials === 'omit' && seen.o.referrerPolicy === 'no-referrer' && JSON.stringify(Object.keys(seen.o.headers)) === '["Content-Type"]');
ok('a refusal and a dead network are reported, never thrown', (await send(report, { endpoint: 'https://reports.example/in', fetchFn: async () => ({ ok: false, status: 500 }) })).reason === 'refused' && (await send(report, { endpoint: 'https://reports.example/in', fetchFn: async () => { throw new TypeError('x'); } })).reason === 'network');

// ---- no third-party crash reporting
ok('no reporter is plugged in, and a report is relayed nowhere', hasReporter() === false && relay(report) === false);
let got = null; setReporter(x => { got = x; }); ok('the hook works when something is plugged in', relay(report) === true && got === report);
setReporter(() => { throw new Error('reporter broke'); }); ok('a broken reporter cannot break the app', relay(report) === true);
setReporter(null);
const all = fs.readdirSync(new URL('../js/', import.meta.url), { recursive: true }).filter(f => String(f).endsWith('.js')).map(f => [String(f), read(`js/${f}`)]);
ok('nobody in the app calls setReporter', all.every(([f, src]) => f === 'error-report.js' || !/setReporter\(/.test(src)));
const html = read('index.html');
ok('no crash-reporting service is loaded anywhere', all.every(([, src]) => !/\bsentry\b|bugsnag|rollbar|logrocket|datadoghq|crashlytics|newrelic/i.test(src)) && !/\bsentry\b|bugsnag|rollbar|logrocket|datadoghq|crashlytics|newrelic/i.test(html));
ok('the report is made only on a tap, never by itself', (read('js/app.js').match(/error-report\.js/g) || []).length <= 2 && /\$\('#sendErrors'\)\.onclick/.test(read('js/app.js')) && all.every(([f, src]) => f === 'error-report.js' || f === 'app.js' || !/error-report\.js/.test(src)));
ok('Settings has the button and the place for the report', /id="sendErrors"/.test(html) && /id="errReport" hidden/.test(html));

console.log(fail ? `error-report: ${fail} FAILED, ${pass} passed` : `error-report: all ${pass} pass`);
process.exit(fail ? 1 : 0);
