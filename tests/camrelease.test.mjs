// Camera release rules (QK one-phone brief §6, 22 Dec 2026). Run: node tests/camrelease.test.mjs
import { stopStream, openCamera, releaseOnHide, needsReopen } from '../js/camrelease.js';
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const track = () => ({ readyState: 'live', muted: false, stop() { this.readyState = 'ended'; } });
const fakeStream = () => { const t = [track()]; return { t, getTracks: () => t, getVideoTracks: () => t }; };
const media = (log, { failExact = false, delay = 0 } = {}) => ({ async getUserMedia(c) { log.push(c); if (delay) await new Promise(r => setTimeout(r, delay)); if (failExact && c.video.facingMode?.exact) throw new Error('OverconstrainedError'); const s = fakeStream(); log.streams = [...(log.streams || []), s]; return s; } });

{ const log = []; const s = await openCamera(media(log), { width: { ideal: 1280 } }, 'environment');
  ok('opens the chosen camera by exact facing, video only (no microphone)', !!s && log[0].video.facingMode.exact === 'environment' && log[0].audio === false && log[0].video.width.ideal === 1280); }
{ const log = []; const s = await openCamera(media(log, { failExact: true }), {}, 'user');
  ok('falls back gently when the exact camera is refused', !!s && log.length === 2 && log[1].video.facingMode === 'user'); }
{ const log = []; let current = true; const p = openCamera(media(log, { delay: 20 }), {}, 'environment', () => current); current = false; const s = await p;
  ok('late permission: the person left while the prompt was open → no stream is handed back', s === null);
  ok('…and the camera that was granted is stopped at once', log.streams.length === 1 && log.streams[0].t.every(t => t.readyState === 'ended')); }
{ const log = []; let current = true; const p = openCamera(media(log, { failExact: true, delay: 20 }), {}, 'environment', () => current); current = false; const s = await p;
  ok('late permission during the fallback: the second request is never made', s === null && log.length === 1); }
{ let threw = ''; try { await openCamera(null, {}, 'user'); } catch (e) { threw = e.message; } ok('no camera on the device: a clear error, not a hang', threw === 'nocam'); }
{ const s = fakeStream(); ok('stopStream stops every track and returns null', stopStream(s) === null && s.t.every(t => t.readyState === 'ended') && stopStream(null) === null && stopStream({}) === null); }
ok('release when a camera session goes to the background', releaseOnHide({ hidden: true, source: 'camera', hasStream: true, done: false }));
ok('nothing to release for a video file, the demo feed, a finished session or a visible app', !releaseOnHide({ hidden: true, source: 'file', hasStream: false }) && !releaseOnHide({ hidden: true, source: 'demo', hasStream: false }) && !releaseOnHide({ hidden: true, source: 'camera', hasStream: true, done: true }) && !releaseOnHide({ hidden: false, source: 'camera', hasStream: true }));
{ const live = fakeStream(), ended = fakeStream(); ended.t[0].stop(); const muted = fakeStream(); muted.t[0].muted = true;
  ok('on return: reopen when released, ended or muted; leave a healthy camera alone', needsReopen(null) && needsReopen(ended) && needsReopen(muted) && !needsReopen(live)); }

/* Light check */
{
  const { frameLight, LIGHT } = await import('../js/camrelease.js'); const { setupCheck } = await import('../js/accuracy.js');
  const frame = fn => { const a = new Uint8ClampedArray(32 * 18 * 4); for (let i = 0; i < 32 * 18; i++) { const v = fn(i); a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v; a[i * 4 + 3] = 255; } return a; };
  ok('a dark room is called dark', frameLight(frame(() => 12)).issue === 'dark');
  ok('a lit room is not', frameLight(frame(() => 140)).issue === null);
  ok('a person in dark clothes against a lit wall is not called dark', frameLight(frame(i => (i % 32 > 10 && i % 32 < 20 ? 15 : 170))).issue === null);
  ok('a mostly dark frame with a bright window is not called dark while the average is fine', frameLight(frame(i => (i % 4 === 0 ? 255 : 30))).issue === null);
  ok('no picture → no verdict (never "dark" by default)', frameLight(null) === null && frameLight(new Uint8ClampedArray(0)) === null);
  ok('the threshold is labelled as judgement', LIGHT.label === '[J]' && LIGHT.meanMax === 45 && LIGHT.darkShare === 0.7);
  const px = Array.from({ length: 33 }, () => ({ x: 320, y: 240 })); px[0] = { x: 320, y: 60 }; px[27] = { x: 310, y: 420 }; px[28] = { x: 330, y: 420 };
  const dark = setupCheck({ px, w: 640, h: 480, fps: 30, light: { issue: 'dark' } }), fine = setupCheck({ px, w: 640, h: 480, fps: 30, light: { issue: null } }), none = setupCheck({ px, w: 640, h: 480, fps: 30 });
  ok('before a set: darkness is the first thing said, in plain words with no number', dark.issues[0].id === 'dark' && /too dark/.test(dark.issues[0].say) && !/\d/.test(dark.issues[0].say));
  ok('good light, or no light reading, adds nothing', !fine.issues.some(i => i.id === 'dark') && !none.issues.some(i => i.id === 'dark'));
}

/* The app really uses these rules */
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok('app: every direct camera request for the live coach is followed by a "did the person leave?" check, or goes through openCamera', (() => {
  const lines = app.split('\n'); const bad = [];
  lines.forEach((l, i) => { if (/getUserMedia\(\{ video/.test(l) && !/^\s*(try|catch)\b[^\n]*getUserMedia/.test(l)) bad.push(i + 1); });
  const calls = lines.map((l, i) => (/await navigator\.mediaDevices\.getUserMedia\(\{ video/.test(l) ? i : -1)).filter(i => i >= 0);
  for (const i of calls) { if (/^\s*try/.test(lines[i])) continue; const next = lines.slice(i + 1, i + 3).join('\n'); if (!/live !== me \|\| me\.done/.test(next)) bad.push(i + 1); }
  return bad.length ? bad : true; })() === true);
ok('app: the main camera path uses openCamera with a current-session check', /await openCamera\(navigator\.mediaDevices, want, facing, \(\) => live === me && !me\.done\)/.test(app));
ok('app: going to the background releases the camera', /releaseOnHide\(\{ hidden: document\.hidden, source: live\?\.source/.test(app) && /stream = stopStream\(stream\)/.test(app));
ok('app: coming back reopens it for every camera mode, not only the body map', /function resumeLiveCamera/.test(app) && !/live\?\.mode === 'bodymap'\) resumeBodyMapCamera\(\)/.test(app));
ok('app: leaving the page still stops the camera', /addEventListener\('pagehide'/.test(app));
console.log(`camrelease: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
