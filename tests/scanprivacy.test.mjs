// Scan privacy (js/scanprivacy.js and its use in the skin, hair and scalp screens). QK final brief §5, 19 Dec 2026.
// Run: node tests/scanprivacy.test.mjs
import { readFileSync } from 'node:fs';
import * as P from '../js/scanprivacy.js';

let fails = 0, count = 0;
const ok = (name, cond, detail = '') => { count++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? '  — ' + detail : ''}`); };
const ROOT = new URL('..', import.meta.url).pathname, read = f => readFileSync(ROOT + f, 'utf8');
const fakeStream = () => { const t = { stopped: 0, onended: null, stop() { this.stopped++; } }; return { t, getTracks: () => [t] }; };

// --- Late permission grant stops immediately.
{ let release; const media = { getUserMedia: () => new Promise(r => { release = r; }) };
  const cam = P.cameraSession({ media }), s = fakeStream();
  const p = cam.start({ video: true }); cam.stop(); release(s);
  ok('P1 a camera granted after the person left is stopped at once and never used', (await p) === null && s.t.stopped === 1 && !cam.live); }
{ const s = fakeStream(), cam = P.cameraSession({ media: { getUserMedia: async () => s } });
  const got = await cam.start({}); cam.stop();
  ok('P2 stop() stops a live stream', got === s && s.t.stopped === 1 && !cam.live); }
{ const s = fakeStream(); let ended = 0; const cam = P.cameraSession({ media: { getUserMedia: async () => s }, onEnded: () => ended++ });
  await cam.start({}); s.t.onended();
  ok('P3 the browser ending the track (permission revoked, camera taken) is reported and clears the stream', ended === 1 && !cam.live); }
{ const cam = P.cameraSession({ media: {} }); let code = null; try { await cam.start({}); } catch (e) { code = e.code; }
  ok('P4 no camera at all → a "nocamera" error the screen turns into manual entry', code === 'nocamera'); }
{ const a = fakeStream(), b = fakeStream(); let n = 0; const cam = P.cameraSession({ media: { getUserMedia: async () => (n++ ? b : a) } });
  await cam.start({}); await cam.start({});
  ok('P5 starting again stops the previous stream first', a.t.stopped === 1 && cam.stream === b); }

// --- Honest deletion.
ok('D1 every deletion succeeded → ok', (await P.deleteAll([async () => 1, async () => 2])).ok === true);
const bad = await P.deleteAll([async () => 1, async () => { throw new Error('quota'); }]);
ok('D2 one failed deletion → not ok, with the count', bad.ok === false && bad.failed === 1);
{ const idb = { open() { const r = {}; setTimeout(() => { r.error = new Error('blocked'); r.onerror?.(); }); return r; } };
  let rejected = false; try { await P.idbRequest('x', 'photos', 'readwrite', s => s.clear(), idb); } catch { rejected = true; }
  ok('D3 an IndexedDB error rejects (it used to resolve, so a failed wipe looked done)', rejected); }

// --- Visual clean-up and auto-stop.
{ const c = { width: 300, height: 200 }, img = { src: 'blob:x', removeAttribute() { this.src = ''; } }, v = { srcObject: {}, pause() {} };
  const revoked = []; const orig = URL.revokeObjectURL; URL.revokeObjectURL = u => revoked.push(u);
  P.wipeVisuals({ canvases: [c], urls: ['blob:a'], images: [img], videos: [v] }); URL.revokeObjectURL = orig;
  ok('V1 canvases blanked, object URLs revoked, previews emptied, video detached', c.width === 0 && revoked[0] === 'blob:a' && img.src === '' && v.srcObject === null); }
{ const ls = {}, doc = { hidden: false, addEventListener: (e, f) => { ls[e] = f; }, removeEventListener: e => { delete ls[e]; } };
  let timers = [], why = []; const a = P.autoStop(r => why.push(r), { ms: 1000, doc, setT: (f, ms) => { timers.push(f); return timers.length; }, clearT: () => {} });
  doc.hidden = true; ls.visibilitychange(); timers[timers.length - 1]();
  ok('V2 background and timeout both stop the scan', why.includes('hidden') && why.includes('timeout'));
  a.dispose(); ok('V3 dispose removes the listener', !ls.visibilitychange); }

// --- Lock on every entry path.
ok('L1 the skin check, routine, hair and scalp screens are behind the photo lock', ['skin', 'skincheck', 'skinroutine', 'hair', 'scalp'].every(id => P.lockAreaFor(id) === 'photos') && P.lockAreaFor('today') === null);
const app = read('js/app.js');
ok('L2 app.js uses the shared lock list (no private copy that can miss a screen)', /lockAreaFor/.test(app) && !/const LOCK_FOR = \{/.test(app));
const tabSrc = app.slice(app.indexOf('function tab(id'), app.indexOf('\n}\n', app.indexOf('function tab(id')));
ok('L3 tab() itself checks the lock, so deep links, notifications, restored routes and window.__shred.tab cannot skip it', /lockAreaFor\(id\)/.test(tabSrc) && /isLocked/.test(tabSrc), tabSrc.slice(0, 400));
ok('L4 sign-out and switching person stop both scanners', (app.match(/leaveSkinCheck\?\.\(\)|leaveScalp\?\.\(\)/g) || []).length >= 4);

// --- Screens: no false "deleted" message and full clean-up on exit.
const files = { skin: read('js/skin-ui.js'), hair: read('js/hair-ui.js'), face: read('js/skincheck-ui.js'), scalp: read('js/scalp-ui.js') };
for (const [k, t] of Object.entries(files)) ok(`S1 ${k}: no IndexedDB helper that resolves on error`, !/onerror\s*=\s*res\b/.test(t) && !/onerror = \(\) => res\(/.test(t));
ok('S2 face scan: deleting photos never swallows a failure', !/delPhoto = [^\n]*\.catch\(\(\) => \{\}\)/.test(files.face));
ok('S3 scalp scan: "deleted" is shown only after the wipe succeeded', !/try \{ await wipe\(\); \} catch \{\}/.test(files.scalp));
for (const k of ['face', 'scalp']) {
  const t = files[k];
  ok(`S4 ${k}: uses the shared camera session (late-grant guard)`, /cameraSession\(/.test(t));
  ok(`S5 ${k}: stops on background and timeout`, /autoStop\(/.test(t));
  ok(`S6 ${k}: clears canvases, object URLs and previews when leaving`, /wipeVisuals\(/.test(t));
}

console.log(`\nscanprivacy: ${count - fails} passed, ${fails} failed`);
if (fails) process.exit(1);
