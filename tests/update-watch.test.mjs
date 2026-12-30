// A new build must be noticed whenever its download began (js/reliability.js watchUpdates).
// 29 Dec 2026: the browser can start fetching a new build before the page registers; 'updatefound' has then already
// fired, and the update was neither applied nor offered until the next open. Run: node tests/update-watch.test.mjs
import assert from 'node:assert/strict';
import { watchUpdates } from '../js/reliability.js';
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok   ${name}`); };
const target = (o = {}) => { const l = {}; return Object.assign(o, { addEventListener: (e, f) => (l[e] ||= []).push(f), fire: (e, x = {}) => (l[e] || []).slice().forEach(f => f(x)) }); };
const tick = () => new Promise(r => setTimeout(r, 0));
const worker = state => { const w = target({ state, sent: [] }); w.postMessage = m => w.sent.push(m); return w; };
async function open(reg) {
  const sw = target({ controller: {}, register: async () => reg }), win = target({ location: { reload() {} } });
  watchUpdates({ nav: { serviceWorker: sw }, win, doc: target({ hidden: false }) }); await tick(); return { sw, win };
}
const finish = (reg, w) => { w.state = 'installed'; reg.installing = null; reg.waiting = w; w.fire('statechange'); };
await t('download began before the page listened: applied while the app starts', async () => { const w = worker('installing'), reg = target({ installing: w, waiting: null }); await open(reg); finish(reg, w); assert.deepEqual(w.sent, ['skipWaiting']); });
await t('download begins after the page listens: applied', async () => { const w = worker('installing'), reg = target({ installing: null, waiting: null }); await open(reg); reg.installing = w; reg.fire('updatefound'); finish(reg, w); assert.deepEqual(w.sent, ['skipWaiting']); });
await t('already downloaded: applied', async () => { const w = worker('installed'), reg = target({ installing: null, waiting: w }); await open(reg); assert.deepEqual(w.sent, ['skipWaiting']); });
await t('heard both ways: asked once only', async () => { const w = worker('installing'), reg = target({ installing: w, waiting: null }); await open(reg); reg.fire('updatefound'); finish(reg, w); assert.deepEqual(w.sent, ['skipWaiting']); });
await t('a download that failed is not applied', async () => { const w = worker('installing'), reg = target({ installing: w, waiting: null }); await open(reg); w.state = 'redundant'; reg.installing = null; w.fire('statechange'); assert.deepEqual(w.sent, []); });
// 30 Dec 2026: on a starved phone the browser accepted the new build and then held it back for about five minutes; nothing
// was said, and the page then reloaded by itself. Now: no switch 5 s after asking = the notice, whose button reloads; a
// switch after the member has touched the app never reloads by itself; nothing is shown over a workout.
const clock = () => { let at = 0, q = [], id = 0; return { set: (f, ms = 0) => { q.push({ f, at: at + ms, id: ++id }); return id; }, go: ms => { const end = at + ms; for (;;) { q.sort((a, b) => a.at - b.at || a.id - b.id); if (!q.length || q[0].at > end) break; const x = q.shift(); at = x.at; x.f(); } at = end; }, now: () => at }; };
async function app({ touched = false, workout = false } = {}) {
  const T = clock(), real = { st: globalThis.setTimeout, now: Date.now, g: globalThis.__shredGuard }, notes = []; let reloads = 0, busy = workout;
  const w = worker('installed'), reg = target({ installing: null, waiting: null }), sw = target({ controller: {}, register: async () => reg }), win = target({ location: { reload() { reloads++; } } });
  let bar = null; const doc = target({ hidden: false, querySelector: () => (bar ? { closest: () => bar } : null), querySelectorAll: () => (busy ? [{ getClientRects: () => [1] }] : []) });
  globalThis.__shredGuard = { note: (msg, b) => { const mine = bar = { isConnected: true, remove() { mine.isConnected = false; if (bar === mine) bar = null; } }; notes.push({ msg, label: b[0].label, get up() { return mine.isConnected; }, close: () => mine.remove(), press: () => { mine.remove(); win.fire('pointerdown'); b[0].fn(); } }); } };
  watchUpdates({ nav: { serviceWorker: sw }, win, doc }); await tick(); globalThis.setTimeout = T.set; Date.now = () => real.now() + T.now();
  const ready = () => { reg.installing = null; reg.waiting = w; w.state = 'installed'; }, arrive = () => { const i = target({ state: 'installing', sent: w.sent, postMessage: w.postMessage }); reg.installing = i; reg.fire('updatefound'); i.state = 'installed'; reg.installing = null; reg.waiting = i; i.fire('statechange'); };
  if (touched) win.fire('pointerdown');
  return { T, notes, w, arrive, ready, touch: () => win.fire('pointerdown'), type: () => win.fire('input'), switched: () => { reg.waiting = null; sw.fire('controllerchange'); }, workout: v => { busy = v; }, told: type => sw.fire('message', { data: { type } }), get reloads() { return reloads; }, end() { globalThis.setTimeout = real.st; Date.now = real.now; globalThis.__shredGuard = real.g; } };
}
const a = async (name, opt, fn) => t(name, async () => { const x = await app(opt); try { await fn(x); } finally { x.end(); } });
await a('quick switch while starting: reloads by itself, as before', {}, x => { x.arrive(); assert.equal(x.w.sent.length, 1); x.T.go(100); x.switched(); assert.equal(x.reloads, 1); x.T.go(4900); assert.equal(x.notes.length, 0); }); // 30 Dec 2026: was 20 s. A real page is gone once its reload is answered; one still here after 5 s has lost it (checks further down)
await a('no switch after 5 s: the notice, and no reload by itself', {}, x => { x.arrive(); x.T.go(4900); assert.equal(x.notes.length, 0); x.T.go(200); assert.equal(x.notes.length, 1); assert.equal(x.notes[0].label, 'Update now'); x.T.go(120000); assert.equal(x.reloads, 0); assert.equal(x.notes.length, 1); });
await a('its button reloads the page', {}, x => { x.arrive(); x.T.go(5100); x.notes[0].press(); assert.equal(x.reloads, 1); });
await a('late switch, app touched: never reloads by itself', {}, x => { x.arrive(); x.T.go(5100); x.touch(); x.T.go(300000); x.switched(); x.T.go(60000); assert.equal(x.reloads, 0); assert.ok(x.notes.length >= 1); x.notes.at(-1).press(); assert.equal(x.reloads, 1); });
await a('late switch, never touched: reloads', {}, x => { x.arrive(); x.T.go(300000); x.switched(); assert.equal(x.reloads, 1); });
await a('touched between asking and a quick switch: the notice, not a reload', {}, x => { x.arrive(); x.touch(); x.T.go(100); x.switched(); assert.equal(x.reloads, 0); x.T.go(10); assert.equal(x.notes.length, 1); });
await a('another tab made the switch: a page in use is asked', { touched: true }, x => { x.T.go(60000); x.switched(); assert.equal(x.reloads, 0); x.T.go(10); assert.equal(x.notes.length, 1); });
await a('"Update now" and a quick switch: reloads once', { touched: true }, x => { x.arrive(); assert.equal(x.w.sent.length, 0); x.notes[0].press(); assert.equal(x.w.sent.length, 1); x.T.go(100); x.switched(); assert.equal(x.reloads, 1); });
await a('"Update now" and no switch: asked again after 5 s; a switch minutes later does not reload', { touched: true }, x => { x.arrive(); x.notes[0].press(); x.T.go(5100); assert.equal(x.notes.length, 2); assert.equal(x.reloads, 0); x.T.go(300000); x.switched(); assert.equal(x.reloads, 0); });
await a('open workout: nothing is shown over it; the notice comes after', { touched: true, workout: true }, x => { x.arrive(); x.T.go(1800000); assert.equal(x.notes.length, 0); x.workout(false); x.T.go(3000); assert.equal(x.notes.length, 1); });
await a('open workout, switch by another tab: no reload, no notice until it is closed', { workout: true }, x => { x.switched(); x.T.go(60000); assert.equal(x.reloads, 0); assert.equal(x.notes.length, 0); x.workout(false); x.T.go(3000); assert.equal(x.notes.length, 1); });
// After an independent review, 30 Dec 2026.
await a('a file was refused after the notice was closed: the member is told again, not on every file', { touched: true }, x => { x.arrive(); x.notes[0].close(); x.told('shred-refused'); x.told('shred-refused'); assert.equal(x.notes.length, 2); x.notes[1].press(); assert.equal(x.reloads, 1); });
await a('the same version fetched again: offered once, as before', { touched: true }, x => { x.told('shred-updated'); x.told('shred-updated'); assert.equal(x.notes.length, 1); x.notes[0].press(); assert.equal(x.reloads, 1); });
await a('the notice is up and a workout is opened: it goes away, and comes back after', { touched: true }, x => { x.arrive(); assert.equal(x.notes[0].up, true); x.workout(true); x.T.go(1500); assert.equal(x.notes[0].up, false); x.T.go(600000); assert.equal(x.notes.length, 1); x.workout(false); x.T.go(1500); assert.equal(x.notes.length, 2); assert.equal(x.notes[1].up, true); });
await a('a closed notice does not come back by itself', { touched: true }, x => { x.arrive(); x.notes[0].close(); x.workout(true); x.T.go(5000); x.workout(false); x.T.go(5000); assert.equal(x.notes.length, 1); });
await a('another tab switched while the notice was up: its button still works', { touched: true }, x => { x.arrive(); x.workout(true); x.switched(); x.T.go(1500); x.workout(false); x.T.go(1500); x.notes.at(-1).press(); assert.equal(x.reloads, 1); });
await a('"Update now", then a workout opened before the switch: not reloaded over it', { touched: true }, x => { x.arrive(); x.notes[0].press(); x.T.go(1000); x.workout(true); x.switched(); assert.equal(x.reloads, 0); x.workout(false); x.T.go(1500); assert.equal(x.notes.length, 2); });
await a('an old "Update now" is not a yes to a later build', { touched: true }, x => { x.arrive(); x.notes[0].press(); x.workout(true); x.T.go(1000); x.switched(); x.workout(false); x.T.go(1500); x.notes.at(-1).close(); x.T.go(60000); x.switched(); assert.equal(x.reloads, 0); });
// 30 Dec 2026: on a starved Mac the reload the member asked for was lost in the middle of the switch (most taps); the page lived on, and a second request went through every time.
await a('the reload is lost: asked again, twice at most, never for ever', {}, x => { x.arrive(); x.T.go(5100); x.notes[0].press(); assert.equal(x.reloads, 1); x.T.go(5100); assert.equal(x.reloads, 2); x.T.go(600000); assert.equal(x.reloads, 3); });
await a('...but not over a workout opened meanwhile: the notice comes back after it', {}, x => { x.arrive(); x.T.go(5100); x.notes[0].press(); x.workout(true); x.T.go(60000); assert.equal(x.reloads, 1); x.workout(false); x.T.go(1500); x.notes.at(-1).press(); assert.equal(x.reloads, 2); });
await a('"Update now", then typing before the repeat: not reloaded over it, the notice comes back', {}, x => { x.arrive(); x.T.go(5100); x.notes[0].press(); x.T.go(3000); x.type(); x.T.go(60000); assert.equal(x.reloads, 1); assert.equal(x.notes.length, 2); assert.equal(x.notes[1].up, true); x.notes[1].press(); assert.equal(x.reloads, 2); });
await a('"Update now", typing between the first and the second repeat: stops there too', {}, x => { x.arrive(); x.T.go(5100); x.notes[0].press(); x.T.go(5100); assert.equal(x.reloads, 2); x.type(); x.T.go(60000); assert.equal(x.reloads, 2); assert.equal(x.notes.length, 2); });
await a('the switch at start-up, its reload is lost, not touched: asked again', {}, x => { x.arrive(); x.T.go(100); x.switched(); assert.equal(x.reloads, 1); x.T.go(5100); assert.equal(x.reloads, 2); assert.equal(x.notes.length, 0); });
await a('the switch at start-up, its reload is lost, touched meanwhile: the notice, no reload', {}, x => { x.arrive(); x.T.go(100); x.switched(); x.T.go(2000); x.touch(); x.T.go(60000); assert.equal(x.reloads, 1); assert.equal(x.notes.length, 1); });
await a('every repeat is lost: the notice comes back and its button still works', {}, x => { x.arrive(); x.T.go(5100); x.notes[0].press(); x.T.go(60000); assert.equal(x.reloads, 3); assert.equal(x.notes.length, 2); x.T.go(600000); assert.equal(x.notes.length, 2); x.notes[1].press(); assert.equal(x.reloads, 4); });
console.log(`update-watch: all ${n} pass`);
