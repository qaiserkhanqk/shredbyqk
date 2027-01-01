// One empty picture broke the tracker, and every later video said nobody was there (31 Dec 2026). Run: node tests/tracker-remake.test.mjs
import test from 'node:test'; import a from 'node:assert/strict'; import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), pose = fs.readFileSync(new URL('../js/pose.js', import.meta.url), 'utf8');
const cut = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
const make = env => new Function(...Object.keys(env), `${cut(app, 'function remakeTracker', '/** Run the pose model on the frame')}\n${cut(app, 'function readPose', '// Before a camera test')}\nreturn readPose;`)(...Object.values(env));
const ctx = { clearRect() {} }, canvas = { width: 100, height: 100 }, video = { tagName: 'VIDEO', videoWidth: 100 };
const world = lm => { const env = { live: { lm, model: 'heavy', source: 'file', lost: 0, done: false }, dropped: [], console: { error() {}, warn() {}, log() {} }, poseStamp: () => 1, toPx: r => [...r], say() {}, $: () => ({}) };
  env.dropLandmarker = async x => { env.dropped.push(x); }; env.getVideoLandmarker = async () => env.fresh; return env; };
test('an empty picture never reaches the tracker', () => { let n = 0; const w = world({ detectForVideo() { n++; return {}; } }), read = make(w);
  a.equal(read({ tagName: 'VIDEO', videoWidth: 0 }, canvas, ctx), null); a.equal(read(video, { width: 0, height: 0 }, ctx), null); a.equal(n, 0); read(video, canvas, ctx); a.equal(n, 1); });
test('a broken tracker is forgotten, made again, and the set carries on', async () => { const bad = { detectForVideo() { throw new Error('Graph has errors'); } }, w = world(bad), read = make(w); w.fresh = null;
  const good = { detectForVideo: () => ({ landmarks: [[{ x: 1 }]] }) }; const w2 = { ...w, getVideoLandmarker: async () => good }, r2 = make(w2);
  for (let i = 0; i < 3; i++) a.equal(r2(video, canvas, ctx), null); await new Promise(r => setTimeout(r, 5));
  a.deepEqual(w.dropped, [bad]); a.equal(w2.live.lm, good); a.ok(r2(video, canvas, ctx)); });
test('it is made again twice at most', async () => { const bad = () => ({ detectForVideo() { throw new Error('x'); } }), w = world(bad()); w.getVideoLandmarker = async () => bad(); const read = make(w);
  for (let i = 0; i < 40; i++) { read(video, canvas, ctx); await new Promise(r => setTimeout(r, 1)); } a.equal(w.dropped.length, 2); });
test('forgetting one tracker leaves the others', async () => { const x = {}, y = {}, cache = { a: Promise.resolve(x), b: Promise.resolve(y) };
  new Function('cache', `${cut(pose, 'export async function dropLandmarker', '/** @param masks also').replace('export ', '')}\nreturn dropLandmarker;`)(cache)(x); await new Promise(r => setTimeout(r, 5)); a.deepEqual(Object.keys(cache), ['b']); });
test('app.js brings dropLandmarker in', () => a.match(app, /const dropLandmarker = lm => poseMod\(\)/));
