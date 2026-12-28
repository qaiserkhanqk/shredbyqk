// The "must update" switch (js/must-update.js, app-status.json): built, tested, and OFF. Build 2, backend, 23 Dec 2026.
// Run: node tests/must-update.test.mjs
import fs from 'node:fs';
import { buildNumber, minBuildOf, mustUpdate, readStatus, watch, words, _reset } from '../js/must-update.js';
import { buildIdFrom } from '../js/build.js';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)); } };
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const res = (status, body) => ({ ok: status < 400, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });

// ---- the shipped state: off
const shipped = JSON.parse(read('app-status.json')), build = buildIdFrom(read('sw.js'));
ok('the shipped file says minBuild 0', shipped.minBuild === 0);
ok('with the shipped file, the shipped build is not asked to update', mustUpdate(build, shipped) === false, build);
ok('the build name carries a number the switch can compare', buildNumber(build) > 300, build);

// ---- the rule
ok('build number is read from the build name', buildNumber('shred-qk-v322') === 322 && buildNumber('unknown') === null && buildNumber('') === null && buildNumber(null) === null);
ok('older than the minimum: must update', mustUpdate('shred-qk-v322', { minBuild: 323 }) === true);
ok('equal to the minimum: carries on', mustUpdate('shred-qk-v323', { minBuild: 323 }) === false);
ok('newer than the minimum: carries on', mustUpdate('shred-qk-v400', { minBuild: 323 }) === false);
ok('a build with no number is never blocked', mustUpdate('unknown', { minBuild: 99999 }) === false);
for (const bad of [null, undefined, 5, 'x', [], {}, { minBuild: '400' }, { minBuild: -1 }, { minBuild: 1.5 }, { minBuild: NaN }, { minBuild: 1e9 }, { minBuild: null }, { minbuild: 999 }])
  ok(`a status of ${JSON.stringify(bad)} switches nothing on`, minBuildOf(bad) === 0 && mustUpdate('shred-qk-v1', bad) === false);

// ---- reading the file: any failure means "carry on"
ok('a good file is read', (await readStatus({ fetchFn: async () => res(200, { minBuild: 400 }) }))?.minBuild === 400);
let asked = null; await readStatus({ fetchFn: async (u, o) => { asked = { u, o }; return res(200, {}); } });
ok('it is asked for fresh from the network, with no cookies', asked.u === 'app-status.json' && asked.o.cache === 'no-store' && asked.o.credentials === 'omit');
ok('no signal: null', await readStatus({ fetchFn: async () => { throw new TypeError('Failed to fetch'); } }) === null);
ok('404: null', await readStatus({ fetchFn: async () => res(404, '') }) === null);
ok('500: null', await readStatus({ fetchFn: async () => res(500, { minBuild: 99999 }) }) === null);
ok('not JSON (a sign-in page from a hotel wifi): null', await readStatus({ fetchFn: async () => res(200, '<html>Sign in to wifi</html>') }) === null);
ok('a list: null', await readStatus({ fetchFn: async () => res(200, [1]) }) === null);
ok('a huge answer: null', await readStatus({ fetchFn: async () => res(200, JSON.stringify({ minBuild: 999, pad: 'x'.repeat(5000) })) }) === null);
const t0 = Date.now(); ok('a server that never answers is given up on', await readStatus({ timeoutMs: 60, fetchFn: (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted')))) }) === null && Date.now() - t0 < 2000);
ok('no fetch at all: null', await readStatus({ fetchFn: null }) === null);

// ---- the screen (a small stand-in document)
function fakeDoc() {
  const made = [], listeners = {}, inert = [{ inert: false, setAttribute() {} }, { inert: false, setAttribute() {} }];
  const el = () => { const kids = {}; const e = { className: '', id: '', hidden: false, disabled: false, textContent: '', _html: '', set innerHTML(h) { this._html = h; }, get innerHTML() { return this._html; },
    querySelector(sel) { if (sel === '#muBtn' && !/id="muBtn"/.test(this._html)) return null; return (kids[sel] ||= el()); }, addEventListener() {}, focus() {}, setAttribute() {} }; return e; };
  return { hidden: false, made, inert, body: { appendChild: e => made.push(e) }, createElement: () => el(), querySelectorAll: () => inert, addEventListener: (ev, f) => { listeners[ev] = f; }, listeners };
}
{
  _reset(); const doc = fakeDoc(); let calls = 0;
  const shown = await watch({ build: 'shred-qk-v322', doc, fetchFn: async () => { calls++; return res(200, { minBuild: 0 }) } });
  ok('switch off: no screen', shown === false && doc.made.length === 0);
  await doc.listeners.visibilitychange();
  ok('coming back to the front within ten minutes does not ask again', calls === 1);
}
{
  _reset(); const doc = fakeDoc();
  const shown = await watch({ build: 'shred-qk-v322', doc, fetchFn: async () => res(200, { minBuild: 323 }) });
  const sheet = doc.made[0];
  ok('switch on, older build: the screen shows', shown === true && doc.made.length === 1 && sheet.id === 'mustUpdate');
  ok('…it is an alert dialog with one button', /role="alertdialog"/.test(sheet.innerHTML) && (sheet.innerHTML.match(/<button/g) || []).length === 1 && /class="cta"/.test(sheet.innerHTML));
  ok('…the app behind it cannot be used', doc.inert.every(e => e.inert === true));
  ok('…the words say the records are safe', /records on this phone are safe/.test(sheet.querySelector('#muText').textContent) && sheet.querySelector('#muBtn').textContent === 'Update now');
  await watch({ build: 'shred-qk-v322', doc, fetchFn: async () => res(200, { minBuild: 323 }) });
  ok('…and it is put up once only', doc.made.length === 1);
}
{
  _reset(); const doc = fakeDoc();
  await watch({ build: 'shred-qk-v322', doc, native: true, fetchFn: async () => res(200, { minBuild: 323 }) });
  ok('store app: no button (it cannot update itself), the words point to the App Store', !/<button/.test(doc.made[0].innerHTML) && /App Store/.test(doc.made[0].querySelector('#muText').textContent));
}
{
  _reset(); const doc = fakeDoc();
  ok('switch on but no signal: the app carries on', await watch({ build: 'shred-qk-v322', doc, fetchFn: async () => { throw new TypeError('offline'); } }) === false && doc.made.length === 0);
  _reset(); let n = 0, clock = 0; const d2 = fakeDoc();
  clock = 60e3; await watch({ build: () => 'shred-qk-v322', doc: d2, now: () => clock, every: 600e3, fetchFn: async () => res(200, { minBuild: n++ ? 323 : 0 }) });
  clock = 12 * 60e3; d2.listeners.visibilitychange(); await new Promise(r => setTimeout(r, 30));
  ok('switched on while the app is open: caught when it next comes to the front', d2.made.length === 1);
}
// ---- wording and wiring
const w = words();
ok('plain words, no banned words', Object.values(w).every(t => !/\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(t)) && w.web.split('. ').every(s => s.split(' ').length <= 20));
const sw = read('sw.js'), app = read('js/app.js');
ok('the worker never serves app-status.json from the installed copy', /app-status\\\.json\$\/\.test\(new URL\(e\.request\.url\)\.pathname\)\) return;/.test(sw) && !/'app-status\.json'/.test(sw));
ok('the app checks at start without holding it up, and the last line of app.js is unchanged', /import\('\.\/must-update\.js'\)/.test(app) && app.trimEnd().endsWith('globalThis.__shredGuard?.booted();'));
ok('js/must-update.js is part of the installed build', /'js\/must-update\.js'/.test(sw));

console.log(fail ? `must-update: ${fail} FAILED, ${pass} passed` : `must-update: all ${pass} pass`);
process.exit(fail ? 1 : 0);
