// Launch fixes, Team B, 26 Dec 2026: audit A08 (an update that failed must not say it worked or reload into the same
// build) and A09 (an update removes only this app's own old builds). Fake service workers and caches; no network.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { updateNow } from '../js/must-update.js';
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const worker = (state, script = {}) => { const L = new Set(), w = { state, posted: 0, addEventListener: (k, f) => L.add(f), removeEventListener: (k, f) => L.delete(f), to(s) { w.state = s; for (const f of [...L]) f(); }, postMessage() { w.posted++; script.onSkip?.(w); }, left: () => L.size }; return w; };
const env = reg => { let reloads = 0; return { nav: { serviceWorker: { getRegistration: async () => reg } }, win: { location: { reload: () => { reloads++; } } }, count: () => reloads }; };
const go = async (reg, waitMs = 60) => { const e = env(reg), r = await updateNow({ ...e, waitMs }); return { r, reloads: e.count() }; };
const fails = async () => { throw new Error('offline'); };
{ const a = worker('activated'); const x = await go({ active: a, update: fails }); ok('A08 no signal and nothing new on the phone: says no, does not reload', x.r === false && x.reloads === 0, x); }
{ const w = worker('installed', { onSkip: v => setTimeout(() => v.to('activated'), 5) }); const x = await go({ active: worker('activated'), waiting: w, update: fails }); ok('A08 no signal, but a new build is already waiting: it is used, one reload', x.r === true && x.reloads === 1 && w.posted === 1 && w.left() === 0, x); }
{ const w = worker('installing', { onSkip: v => setTimeout(() => v.to('activated'), 5) }), reg = { active: worker('activated'), installing: null, waiting: null, update: async () => { reg.installing = w; setTimeout(() => { reg.waiting = w; reg.installing = null; w.to('installed'); }, 10); } }; const x = await go(reg); ok('A08 the ordinary update: installs, takes over, one reload', x.r === true && x.reloads === 1, x); }
{ const w = worker('installing'), reg = { active: worker('activated'), installing: w, update: async () => { setTimeout(() => w.to('redundant'), 5); } }; const x = await go(reg); ok('A08 the new build failed to install: says no', x.r === false && x.reloads === 0 && w.posted === 0, x); }
{ const x = await go({ active: worker('activated'), installing: worker('installing'), update: async () => {} }, 20); ok('A08 still downloading when time runs out: says no, no reload', x.r === false && x.reloads === 0, x); }
{ const x = await go({ active: worker('activated'), waiting: worker('installed'), update: async () => {} }, 20); ok('A08 it never takes over: says no, no reload into the old build', x.r === false && x.reloads === 0, x); }
{ const w = worker('installed', { onSkip: v => setTimeout(() => v.to('activated'), 40) }); const x = await go({ active: worker('activated'), waiting: w, update: async () => {} }, 200); ok('A08 slow to take over (another tab open): waits, then one reload', x.r === true && x.reloads === 1, x); }
{ const reg = { active: worker('activated'), update: async () => { reg.active = worker('activated'); throw new Error('offline'); } }; const x = await go(reg); ok('A08 a second tab has just updated it: reload', x.r === true && x.reloads === 1, x); }
{ const x = await go(undefined); ok('A08 no worker installed: a plain reload fetches from the network, as before', x.r === true && x.reloads === 1, x); }

/* ---------- A09: the real sw.js, its activation only ---------- */
const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), CACHE = /^const CACHE = '([^']+)'/m.exec(src)[1], V = +/v(\d+)$/.exec(CACHE)[1];
let clock = Date.now(); class Clock extends Date { static now() { return clock; } }
const store = new Map(), cacheOf = k => { if (!store.has(k)) store.set(k, new Map()); const m = store.get(k); return { match: async u => m.get(u)?.clone(), put: async (u, r) => { m.set(u, r); }, delete: async u => m.delete(u) }; };
const caches = { keys: async () => [...store.keys()], has: async k => store.has(k), open: async k => cacheOf(k), delete: async k => store.delete(k) };
const activate = async () => { const L = {}; vm.runInNewContext(src, { self: { addEventListener: (k, f) => (L[k] ??= []).push(f), clients: { claim: async () => {} }, location: { origin: 'https://qa.invalid' } }, caches, Promise, URL, Response, Request, Date: Clock, console }); let p; L.activate[0]({ waitUntil: x => { p = x; } }); await p; };
const old = `shred-qk-v${V - 1}`, others = ['shred-quran-audio', 'other-app-assets', 'shred-sw-meta', 'shred-qkish'];
for (const k of [old, `${old}-extra`, `${old}-staged`, 'shred-qk-v9', CACHE, `${CACHE}-extra`, `${CACHE}-staged`, ...others]) cacheOf(k);
const share = (t, body) => cacheOf('qk-shared').put('shared-meal', new Response(body, { headers: { 'x-taken': String(t) } }));
await share(1, 'photo-1'); await activate();
ok('A09 every old build of this app goes', ![...store.keys()].some(k => k === 'shred-qk-v9' || k.startsWith(old)), [...store.keys()]);
ok('A09 this build and its parts stay', [CACHE, `${CACHE}-extra`, `${CACHE}-staged`].every(k => store.has(k)));
ok('A09 other caches on the address stay', others.every(k => store.has(k)));
const has = async () => !!store.get('qk-shared')?.get('shared-meal');
ok('A09 a photo shared just before the update stays', await has());
clock += 3600e3; await activate(); ok('A09 …and through another update the same day', await has());
clock += 24 * 3600e3; await share(2, 'photo-22'); await activate(); ok('A09 a newer photo is not judged by the older one\'s age', await has());
clock += 25 * 3600e3; await activate(); ok('A09 one nobody opened is removed after a day', !store.has('qk-shared'));
await share(3, 'x'); await cacheOf('qk-shared').delete('shared-meal'); await activate(); ok('A09 a used share leaves nothing to clean and nothing fails', true);
console.log(`lf-privacy-updates: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
