// Peace: each goal has its own gentle vibration, on the breathing timing it already had (31 Dec 2026).
// Run: node tests/calm-vibration.test.mjs
import fs from 'node:fs';
let n = 0, f = 0; const ok = (name, c, x) => { n++; if (!c) { f++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };

/* ---- a small stand-in page, so the real session in js/calm.js runs ---- */
const els = new Map(), el = () => ({ style: {}, dataset: {}, hidden: true, innerHTML: '', textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, addEventListener() {} });
let sent = [], native = [], frame = null, clock = 0, caps = 0;
globalThis.document = { hidden: false, addEventListener() {}, querySelector: s => { if (!els.has(s)) els.set(s, el()); return els.get(s); } };
globalThis.setInterval = () => 0;
globalThis.requestAnimationFrame = fn => { frame = fn; return 1; }; globalThis.cancelAnimationFrame = () => { frame = null; };
Object.defineProperty(globalThis.performance, 'now', { value: () => clock, configurable: true });
const nav = v => Object.defineProperty(globalThis, 'navigator', { value: v, configurable: true, writable: true });
nav({ vibrate: p => { sent.push([clock, p]); return true; } });

const K = await import('../js/sukoon.js'), C = await import('../js/calm.js');
const S = { profile: {}, prefs: {}, calm: [], calmRemind: { on: false } };
C.initCalm({ S, persist() {}, toast() {} });
const $ = s => document.querySelector(s), settle = () => new Promise(r => setTimeout(r, 0));
/** One session of `secs` seconds; returns what was sent to the phone while breathing. */
async function session(goal, secs, breath = 'slow', cue = true) {
  sent = []; native = []; clock = 0; frame = null; Object.assign(S.calmPrefs, { breath, cue, tones: 'off', quran: false, dua: false });
  C.startCalmNow({ goal, minutes: 2 }); $('#cGo').onclick(); await settle(); await settle();
  for (let t = 0; t < secs * 1000 && frame; t += 100) { clock = t; const g = frame; frame = null; g(t); }
  const during = { sent: [...sent], native: [...native] }; $('#calmEnd').onclick(); return during;
}

ok('every goal has a pattern', K.GOALS.every(g => K.FEEL?.[g.id]), Object.keys(K.FEEL || {}));
if (K.FEEL) {
  const pats = Object.fromEntries(K.GOALS.map(g => [g.id, JSON.stringify([K.buzzAt(g.id, 'in', 5), K.buzzAt(g.id, 'out', 5)])]));
  ok('no two goals share a pattern', new Set(Object.values(pats)).size === K.GOALS.length);
  for (const g of K.GOALS) for (const [id, p] of Object.entries(K.PATTERNS)) for (const [ph, secs] of p.steps) {
    const b = K.buzzAt(g.id, ph, secs), last = b.at(-1);
    ok(`${g.id}, ${id}, ${ph}: ends before the breath does`, b.length && last.at + last.ms < secs * 1000, b);
    ok(`${g.id}, ${id}, ${ph}: gentle and slow`, b.every((x, i) => x.ms >= 20 && x.ms <= 80 && x.soft > 0 && x.soft <= 0.8 && (!i || x.at - b[i - 1].at >= 250)), b); }
  ok('in and out feel different for every goal', K.GOALS.every(g => K.buzzAt(g.id, 'in', 5).length < K.buzzAt(g.id, 'out', 5).length));
  const lengthOf = id => K.buzzAt(id, 'out', 6).at(-1).at, softest = id => Math.max(...K.buzzAt(id, 'out', 6).map(x => x.soft));
  ok('sleep is the longest and the softest', K.GOALS.every(g => g.id === 'sleep' || (lengthOf('sleep') > lengthOf(g.id) && softest('sleep') < softest(g.id))));
  { const a = K.buzzAt('anxiety', 'out', 6), gaps = a.slice(1).map((x, i) => x.at - a[i].at); ok('anxiety is steady: even gaps and one strength', new Set(gaps).size === 1 && new Set(a.map(x => x.soft)).size === 1, a); }
  ok('it follows the timing: a longer breath spreads it wider', K.buzzAt('sleep', 'out', 8).at(-1).at > K.buzzAt('sleep', 'out', 5).at(-1).at);
  ok('the browser form is on, off, on', JSON.stringify(K.vibrateList([{ at: 0, ms: 40 }, { at: 1000, ms: 30 }])) === '[40,960,30]');
}
ok('the breathing timings are as they were', JSON.stringify(Object.values(K.PATTERNS).map(p => p.steps)) === '[[["in",5],["out",5]],[["in",2],["top",1],["out",6]],[["in",4],["out",6]],[["in",4],["hold",4],["out",4],["hold",4]],[["in",4],["hold",7],["out",8]]]');

{ const a = await session('anxiety', 11), b = await session('sleep', 11);
  ok('a session vibrates at each change of breath: 0, 5 and 10 s', JSON.stringify(a.sent.map(x => x[0])) === '[0,5000,10000]', a.sent);
  ok('two goals feel different in a real session', JSON.stringify(a.sent) !== JSON.stringify(b.sent));
  ok('ending early stops a vibration still running', sent.at(-1)?.[1] === 0, sent.at(-1)); }
{ const h = await session('anger', 9, 'box'); ok('a hold is still one short buzz', h.sent.some(([t, p]) => t === 4000 && p.length === 1 && p[0] <= 30), h.sent); }
ok('switched off: nothing at all', (await session('anxiety', 11, 'slow', false)).sent.length === 0);

// iPhone: its web view has no navigator.vibrate, so the app's own part plays it.
nav({}); globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { CalmHaptics: { play: async o => { native.push(o); }, stop: async () => { caps++; } } } };
{ const a = await session('sleep', 6); ok('iPhone app: the same pulses go to the phone', a.native.length === 2 && JSON.stringify(a.native[1].pulses) === JSON.stringify(K.buzzAt?.('sleep', 'out', 5)), a.native); ok('iPhone app: stopped at the end', caps > 0); }
ok('iPhone app, switched off: nothing', (await session('sleep', 6, 'slow', false)).native.length === 0);
globalThis.Capacitor.Plugins.CalmHaptics = { play: () => Promise.reject(new Error('no')), stop: () => { throw new Error('no'); } };
let bad = null; process.on('unhandledRejection', e => { bad = e; });
try { await session('sleep', 6); await settle(); } catch (e) { bad = e; } ok('a refusing phone part is quiet', !bad, String(bad));
delete globalThis.Capacitor; try { await session('sleep', 6); await settle(); } catch (e) { bad = e; } ok('a phone with neither does nothing and does not fail', !bad, String(bad));

// The iPhone part is in the app and registered.
const src = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), has = p => fs.existsSync(new URL('../' + p, import.meta.url));
ok('both copies of the iPhone part are the same', has('ios/App/App/CalmHapticsPlugin.swift') && src('ios/App/App/CalmHapticsPlugin.swift') === src('native/ios/CalmHapticsPlugin.swift'));
ok('registered in both view controllers', ['ios/App/App', 'native/ios'].every(d => src(`${d}/MainViewController.swift`).includes('CalmHapticsPlugin()')));
ok('leaving the app stops what is still to come', /visibilitychange', async \(\) => \{\s*if \(document\.hidden\) stopBuzz\(\);/.test(src('js/calm.js')));
ok('in the Xcode build', src('ios/App/App.xcodeproj/project.pbxproj').split('\n').filter(l => l.includes('CalmHapticsPlugin.swift')).length === 4);
console.log(f ? `${f} of ${n} FAILED` : `calm-vibration: all ${n} pass`); process.exit(f ? 1 : 0);
