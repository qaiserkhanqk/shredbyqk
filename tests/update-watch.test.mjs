// A new build must be noticed whenever its download began (js/reliability.js watchUpdates).
// 29 Dec 2026: the browser can start fetching a new build before the page registers; 'updatefound' has then already
// fired, and the update was neither applied nor offered until the next open. Run: node tests/update-watch.test.mjs
import assert from 'node:assert/strict';
import { watchUpdates } from '../js/reliability.js';
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok   ${name}`); };
const target = (o = {}) => { const l = {}; return Object.assign(o, { addEventListener: (e, f) => (l[e] ||= []).push(f), fire: e => (l[e] || []).slice().forEach(f => f({})) }); };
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
console.log(`update-watch: all ${n} pass`);
