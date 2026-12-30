// Service worker: install, update and serving, run for real against a pretend browser and server
// (reliability, 22 Dec 2026: docs/roadmap/reliability.md). sw.js itself is executed; only the browser parts it calls
// (caches, fetch, clients) are stand-ins. The same journeys run in a real browser in tests/reliability-sw.cjs.
// Run: node tests/sw-update.test.mjs      (SW_FILE=<path> runs another copy of sw.js, e.g. the one before the fix)
import { readFileSync } from 'node:fs';
const SRC = readFileSync(process.env.SW_FILE || new URL('../sw.js', import.meta.url), 'utf8');
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 300)}`}`); };
const ORIGIN = 'https://app.test/', abs = u => new URL(typeof u === 'string' ? u : u.url, ORIGIN).href;
const SHELL = [...SRC.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const ID = SRC.match(/const CACHE = '([^']+)'/)[1];

// ---- the pretend server: every file's content is "<deploy>:<path>" ----
const server = { deploy: 'A', down: false, failing: null, hits: [], heads: 0 };
const fetchFn = async req => {
  const url = abs(req), rel = new URL(url).pathname.slice(1) || './', method = req.method || 'GET';
  if (server.down) throw new TypeError('Failed to fetch');
  if (server.failing && server.failing.test(rel)) { server.hits.push('FAILED ' + rel); throw new TypeError('Failed to fetch'); }
  if (method === 'HEAD') { server.heads++; return new Response(null, { status: 200, headers: { etag: `"${server.deploy}-${rel}"` } }); }
  server.hits.push(rel);
  if (rel === 'nothing-here.js') return new Response('not found', { status: 404 });
  return new Response(`${server.deploy}:${rel}`, { status: 200, headers: { etag: `"${server.deploy}-${rel}"`, 'content-type': 'text/plain' } });
};
// ---- the pretend phone: one cache storage shared by every worker, as in a browser ----
const stores = new Map();
const caches = {
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map()); const m = stores.get(name);
    const key = (r, o) => { const u = new URL(abs(r)); if (o?.ignoreSearch) u.search = ''; return u.href; };
    return {
      async match(r, o) { const hit = m.get(key(r, o)) || (o?.ignoreSearch ? [...m].find(([k]) => key(k, o) === key(r, o))?.[1] : null); return hit ? hit.clone() : undefined; },
      async put(r, res) { m.set(key(r), res); }, async addAll(list) { const got = await Promise.all(list.map(async u => { const r = await fetchFn(new Req(u)); if (!r.ok) throw new TypeError('bad response'); return [u, r]; })); for (const [u, r] of got) m.set(key(u), r); }, // addAll: only the copy of sw.js before the fix uses it
      async keys() { return [...m.keys()]; },
    };
  },
  async keys() { return [...stores.keys()]; }, async delete(n) { return stores.delete(n); }, async has(n) { return stores.has(n); },
  async match(r) { for (const n of stores.keys()) { const hit = await (await this.open(n)).match(r); if (hit) return hit; } },
};
const text = async (name, rel) => { if (!stores.has(name)) return null; const r = await (await caches.open(name)).match(rel); return r ? r.text() : null; }; // looking must not create the cache
const count = name => (stores.get(name)?.size ?? 0);
class Req { constructor(url, init = {}) { this.url = abs(url); this.method = init.method || 'GET'; this.cache = init.cache; this.mode = init.mode || 'cors'; } }

/** Start one worker from source. registration.active says whether an older worker is in charge. */
function worker(src, { active = false, pages = null, room = null } = {}) { // pages: the open pages [{ id }], room: free bytes the phone reports
  const on = {}, posted = [], w = { skipped: 0, posted };
  const self = {
    addEventListener: (t, f) => (on[t] ||= []).push(f), location: { origin: ORIGIN.slice(0, -1), href: ORIGIN + 'sw.js' },
    registration: w.reg = { active: active ? {} : null, waiting: null, installing: null },
    skipWaiting: async () => { w.skipped++; }, clients: { claim: async () => {}, matchAll: async (o = {}) => (pages ? pages.filter(c => o.includeUncontrolled || !c.loose).map(c => ({ ...c, postMessage: m => posted.push({ to: c.id, ...m }) })) : [{ postMessage: m => posted.push(m) }]), get: async id => { const c = pages?.find(x => x.id === id); return c && { ...c, postMessage: m => posted.push({ to: id, ...m }) }; } },
    navigator: room == null ? {} : { storage: { estimate: async () => ({ quota: 1e9, usage: 1e9 - (typeof room === 'function' ? room() : room) }) } },
  };
  new Function('self', 'caches', 'fetch', 'Request', 'Response', 'clients', src)(self, caches, fetchFn, Req, Response, self.clients);
  w.ask = async data => { const ps = []; for (const f of on.message || []) f({ data, waitUntil: p => ps.push(p) }); await Promise.all(ps); };
  const life = async type => { const ps = []; for (const f of on[type] || []) f({ waitUntil: p => ps.push(p) }); await Promise.all(ps); };
  w.install = () => life('install'); w.activate = () => life('activate');
  w.message = data => (on.message || []).forEach(f => f({ data }));
  w.get = async (rel, { mode = 'cors', from = '', makes = '', destination = '' } = {}) => { // from: the page asking; makes: the page or worker it starts
    let answer, bg = []; const e = { request: Object.assign(new Req(rel, { mode }), { destination }), clientId: from, resultingClientId: makes, respondWith: p => { answer ||= Promise.resolve(p); }, waitUntil: p => bg.push(p) };
    for (const f of on.fetch || []) { f(e); if (answer) break; }
    const res = answer ? await answer.catch(() => null) : await fetchFn(e.request).catch(() => null); // not handled: the browser fetches it
    await Promise.all(bg.map(p => Promise.resolve(p).catch(() => {})));
    return res && res.ok ? res.text() : null;
  };
  return w;
}
const v2 = src => src.replace(`const CACHE = '${ID}'`, `const CACHE = '${ID}-next'`), ID2 = ID + '-next';

// ---- 1. First install ----
server.failing = /^js\/app\.js$/;
let w1 = worker(SRC);
let threw = false; await w1.install().catch(() => { threw = true; });
ok('install: one file that fails to download fails the install', threw);
ok('…and leaves no part-built copy behind', count(ID) === 0, count(ID));
server.failing = null; server.hits.length = 0;
w1 = worker(SRC); await w1.install(); await w1.activate();
ok('install: every listed file is kept', count(ID) === new Set(SHELL.map(abs)).size, [count(ID), SHELL.length]);
ok('a first install takes charge at once (nothing older is running)', w1.skipped === 1, w1.skipped);

// ---- 2. Serving ----
server.hits.length = 0;
ok('the app opens from the installed copy', await w1.get('./', { mode: 'navigate' }) === 'A:./' && await w1.get('js/app.js') === 'A:js/app.js' && await w1.get('css/styles.css') === 'A:css/styles.css');
ok('…without asking the network for any of it', server.hits.length === 0, server.hits);
ok('a link with a query still opens the app', await w1.get('./?food=shared', { mode: 'navigate' }) === 'A:./');
ok('a file outside the build comes from the network', await w1.get('css/studio.css') === 'A:css/studio.css' && server.hits.includes('css/studio.css'));
ok('…and is kept apart: the installed build is not altered', await text(ID, 'css/studio.css') === null && count(ID) === new Set(SHELL.map(abs)).size);
server.down = true;
ok('no signal: the app still opens', await w1.get('./', { mode: 'navigate' }) === 'A:./' && await w1.get('js/food.js') === 'A:js/food.js');
ok('no signal: a file used before is still there', await w1.get('css/studio.css') === 'A:css/studio.css');
ok('no signal: an unknown page falls back to the app', await w1.get('some/old/link', { mode: 'navigate' }) === 'A:index.html');
ok('no signal: a file never used fails cleanly', await w1.get('img/never-used.png') === null);
server.down = false;
ok('the page is told which build it is running', (await w1.get('sw.js'))?.includes(`'${ID}'`));

// ---- 3. A new deploy, old page still open ----
server.deploy = 'B'; server.hits.length = 0;
ok('online, a deploy does not reach a running page file by file', await w1.get('js/app.js') === 'A:js/app.js' && await w1.get('js/food.js') === 'A:js/food.js');
server.failing = /^js\/food\.js$/;
let w2 = worker(v2(SRC), { active: true }); threw = false; await w2.install().catch(() => { threw = true; });
ok('new build: a failed download fails its install, nothing kept', threw && count(ID2) === 0, count(ID2));
ok('…and the build in use is untouched', await text(ID, 'js/app.js') === 'A:js/app.js' && await w1.get('js/food.js') === 'A:js/food.js');
server.failing = null;
w2 = worker(v2(SRC), { active: true }); await w2.install();
ok('new build: installed whole beside the old one', count(ID2) === new Set(SHELL.map(abs)).size && await text(ID2, 'js/app.js') === 'B:js/app.js');
ok('new build: waits; it does not take over the running page', w2.skipped === 0, w2.skipped);
ok('meanwhile the old page still gets only old files', await w1.get('js/app.js') === 'A:js/app.js' && await w1.get('index.html') === 'A:index.html');
w2.message('skipWaiting');
ok('the page can tell the new build to take over', w2.skipped === 1, w2.skipped);
await caches.open('shred-quran-audio').then(c => c.put('audio/quran/001.mp3', new Response('surah')));
await w2.activate();
ok('after the switch the old build is removed', !stores.has(ID) && !stores.has(ID + '-extra'), [...stores.keys()]);
ok('…a surah kept for offline survives the update', await text('shred-quran-audio', 'audio/quran/001.mp3') === 'surah');
ok('…and every file now comes from the new build', await w2.get('js/app.js') === 'B:js/app.js' && await w2.get('./', { mode: 'navigate' }) === 'B:./' && await w2.get('js/food.js') === 'B:js/food.js');

// ---- 4. A deploy that forgot to change CACHE ----
const again = () => worker(v2(SRC), { active: true }); // a later open: the browser starts the worker afresh (it checks at most every ten minutes)
const all = async (w, d) => await w.get('js/app.js') === `${d}:js/app.js` && await w.get('js/food.js') === `${d}:js/food.js` && await w.get('index.html') === `${d}:index.html` && await w.get('css/styles.css') === `${d}:css/styles.css`;
server.deploy = 'C'; server.hits.length = 0; w2 = again();
ok('same CACHE name, new files on the server: the page that is loading still gets one whole build', await w2.get('./', { mode: 'navigate' }) === 'B:./' && await all(w2, 'B'));
ok('…the worker noticed, fetched the whole new build and holds it ready', await text(ID2 + '-staged', 'js/app.js') === 'C:js/app.js' && await text(ID2 + '-staged', 'js/food.js') === 'C:js/food.js' && await text(ID2 + '-staged', '__ready') === '1', await text(ID2 + '-staged', 'js/app.js'));
ok('…and told the open page a new version is ready', w2.posted.some(m => m?.type === 'shred-updated'), w2.posted);
ok('the next page load gets the new build, whole', await w2.get('./', { mode: 'navigate' }) === 'C:./' && await all(w2, 'C') && !stores.has(ID2 + '-staged'));
server.deploy = 'D'; server.hits.length = 0;
const w3 = again(); await w3.get('./', { mode: 'navigate' }); // a second change the same day
ok('a full re-download happens at most once a day', server.hits.length === 0 && await all(w3, 'C'), server.hits.length);
await (await caches.open('shred-sw-meta')).put('healed-at', new Response(String(Date.now() - 25 * 3600e3)));
server.failing = /^js\/food\.js$/;
const w4 = again(); await w4.get('./', { mode: 'navigate' }); await w4.get('./', { mode: 'navigate' });
ok('a re-download that loses one file changes nothing', await all(w4, 'C') && await text(ID2 + '-staged', '__ready') === null);
server.failing = null;
const w5 = again(); await w5.get('./', { mode: 'navigate' });
ok('…and succeeds whole the next time', await w5.get('./', { mode: 'navigate' }) === 'D:./' && await all(w5, 'D'));
// A staged copy that was never finished (the worker was stopped half-way) is thrown away, not used.
await (await caches.open(ID2 + '-staged')).put('js/app.js', new Response('HALF:js/app.js'));
const w7 = again(); server.hits.length = 0; server.heads = 0;
ok('a half-fetched build is never used', await w7.get('./', { mode: 'navigate' }) === 'D:./' && await all(w7, 'D') && !stores.has(ID2 + '-staged'));
const w6 = again(); server.hits.length = 0; server.heads = 0; await w6.get('./', { mode: 'navigate' }); await w6.get('./', { mode: 'navigate' }); await w6.get('./', { mode: 'navigate' });
ok('nothing changed on the server: two small header checks, no downloads, and not on every open', server.hits.length === 0 && server.heads === 2, [server.hits.length, server.heads]);

// ---- 5. 30 Dec 2026: a page left open while a new build takes over keeps its own old files ----
// The new build can take over late (the browser may hold it back for minutes), or because another tab asked. The page is
// not reloaded under the member, so the files it loads later must be the ones it was built with: of 8 real version changes,
// one would have broken 9 of 80 on-demand parts and another 14 of 82.
{ const N = n => `shred-qk-v${n}`, src = n => SRC.replace(`const CACHE = '${ID}'`, `const CACHE = '${N(n)}'`), META = 'shred-sw-meta';
  const start = async (n, d, opt = {}) => { server.deploy = d; const w = worker(src(n), { active: stores.has(N(n - 1)) || opt.active, ...opt }); await w.install(); return w; };
  const fresh = () => { stores.clear(); server.failing = null; server.down = false; server.hits.length = 0; };
  const J = 'js/app.js', L = 'js/food.js', has = n => stores.has(N(n));
  const two = async (opt = {}) => { fresh(); const a = await start(901, 'A', { pages: [] }); await a.activate(); await a.get('css/studio.css'); const pages = opt.pages || [{ id: 'old' }], b = await start(902, 'B', { ...opt, pages }); await b.activate(); return { b, pages }; };

  let { b, pages } = await two();
  ok('open page, new build in charge: it still gets its own old files', await b.get(L, { from: 'old' }) === `A:${L}`, await b.get(L, { from: 'old' }));
  ok('…files kept beside the old build too', await b.get('css/studio.css', { from: 'old' }) === 'A:css/studio.css');
  ok('…and is told its own build name', (await b.get('sw.js', { from: 'old' }))?.includes(N(901)));
  ok('a page load always gets the new build, even one asked for by the old page', await b.get('./', { mode: 'navigate', from: 'old', makes: 'new' }) === 'B:./');
  ok('a new page gets the new files', await b.get(L, { from: 'new' }) === `B:${L}` && (await b.get('sw.js', { from: 'new' }))?.includes(N(902)));
  ok('a background worker the old page starts gets old files', await b.get('js/heart3d-worker.js', { from: 'old', makes: 'wk', destination: 'worker' }) === 'A:js/heart3d-worker.js' && await b.get('js/heart3d.js', { from: 'wk' }) === 'A:js/heart3d.js');
  pages.push({ id: 'wk', type: 'worker' });
  let b2 = worker(src(902), { active: true, pages });
  ok('the worker was stopped and started again: still old for the old page, new for the new one', await b2.get(L, { from: 'old' }) === `A:${L}` && await b2.get('js/heart3d.js', { from: 'wk' }) === 'A:js/heart3d.js' && await b2.get(L, { from: 'new' }) === `B:${L}`);
  server.down = true;
  ok('no signal: both pages still get their own files', await b2.get(L, { from: 'old' }) === `A:${L}` && await b2.get(L, { from: 'new' }) === `B:${L}` && await b2.get('./', { mode: 'navigate' }) === 'B:./');
  server.down = false; pages.push({ id: 'new' }); await b2.get('./', { mode: 'navigate', makes: 'n2' });
  ok('the old copy stays while its page is open', has(901));
  const before = count(N(901)); await b2.get('img/later.webp', { from: 'old' });
  ok('nothing new is ever written into the old copy', count(N(901)) === before && await text(N(901) + '-extra', 'img/later.webp') === null);
  pages.splice(0, pages.length, { id: 'new' }); await b2.get('./', { mode: 'navigate', makes: 'n3' });
  ok('its last page closed: the old copy goes at the next page load', !has(901) && !stores.has(N(901) + '-extra') && has(902), [...stores.keys()]);

  // A code file missing from the old copy: never the new file in its place. It fails cleanly and the page is offered the update.
  ({ b } = await two()); stores.get(N(901)).delete(abs(L));
  ok('a code file missing from the old copy fails cleanly instead of coming from the new build', await b.get(L, { from: 'old' }) === null);
  ok('…and that page is told a new version is ready', b.posted.some(m => m.to === 'old' && m.type === 'shred-refused'), b.posted);
  ok('a picture missing from it comes from the server, as before', await b.get('img/a.webp', { from: 'old' }) === 'B:img/a.webp');

  // A third build while a page is still on the first.
  fresh(); let a = await start(901, 'A', { pages: [] }); await a.activate();
  pages = [{ id: 'one' }]; b = await start(902, 'B', { pages }); await b.activate(); pages.push({ id: 'two' });
  let c = await start(903, 'C', { pages }); await c.activate();
  ok('third build: one old copy at most, the newer one', !has(901) && has(902) && has(903), [...stores.keys()]);
  ok('…the page on the second build carries on', await c.get(L, { from: 'two' }) === `B:${L}`);
  ok('…the page on the first is offered the update and never gets mixed files', await c.get(L, { from: 'one' }) === null && c.posted.some(m => m.to === 'one' && m.type === 'shred-refused'));
  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); pages = [{ id: 'one' }]; b = await start(902, 'B', { pages }); await b.activate(); c = await start(903, 'C', { pages }); await c.activate();
  ok('third build, nobody on the second: the first is kept for its page', has(901) && !has(902) && await c.get(L, { from: 'one' }) === `A:${L}`, [...stores.keys()]);

  // A build that was downloaded but never took over leaves a copy: it is not the one the page is running.
  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); await start(902, 'B', { pages: [{ id: 'old' }] });
  c = await start(903, 'C', { active: true, pages: [{ id: 'old' }] }); await c.activate();
  ok('a build that never took over is not mistaken for the page\'s own', await c.get(L, { from: 'old' }) === `A:${L}` && !has(902), await c.get(L, { from: 'old' }));

  ({ b, pages } = await two()); await b.get('./', { mode: 'navigate', from: 'old', makes: 'again' }); pages.splice(0, 1, { id: 'again' }); await b.get('css/styles.css', { from: 'again' });
  ok('the page itself reloads: its old build goes as soon as the new page is in place', !has(901) && has(902) && await b.get(L, { from: 'again' }) === `B:${L}`, [...stores.keys()]);

  // Little room on the phone: the new build and saved data come first.
  ({ b } = await two({ room: 50e6 }));
  ok('little room: the old copy is not kept, and the open page fails cleanly', !has(901) && await b.get(L, { from: 'old' }) === null && await b.get('./', { mode: 'navigate' }) === 'B:./');
  let free = 9e8; ({ b } = await two({ room: () => free })); free = 50e6; await b.get('./', { mode: 'navigate', makes: 'x' });
  ok('room runs out later: the old copy goes at the next page load', !has(901) && await b.get(L, { from: 'old' }) === null);
  ({ b, pages } = await two()); const put = caches.open; let full = true;
  caches.open = async n => { const k = await put.call(caches, n); return n !== N(903) ? k : { ...k, put: async (...x) => { if (full && has(901)) throw new DOMException('full', 'QuotaExceededError'); return k.put(...x); } }; };
  c = await start(903, 'C', { active: true, pages }).catch(() => null); caches.open = put;
  ok('no room for a new build: the old copy makes way and the build installs', !!c && !has(901) && await text(N(903), J) === `C:${J}`, [...stores.keys()]);

  // After an independent review, 30 Dec 2026.
  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); pages = [{ id: 'old' }]; await start(902, 'B', { active: true, pages }); server.deploy = 'A'; a = worker(src(901), { active: true, pages }); await a.install(); await a.activate();
  ok('a release taken back before it took over: the page keeps the build it runs', await a.get(L, { from: 'old' }) === `A:${L}` && !has(902), await a.get(L, { from: 'old' }));
  ({ b } = await two({ pages: [{ id: 'old' }, { id: 'loose', loose: true }] }));
  ok('a page that was never under a worker (forced refresh) is not taken for an old one', await b.get(L, { from: 'loose' }) === `B:${L}` && await b.get(L, { from: 'old' }) === `A:${L}`);
  ({ b, pages } = await two()); await Promise.all(['w1', 'w2', 'w3'].map(id => b.get('js/heart3d-worker.js', { from: 'old', makes: id, destination: 'worker' }))); b2 = worker(src(902), { active: true, pages });
  ok('three background workers started at once: all three get old files, also after a restart', (await Promise.all(['w1', 'w2', 'w3'].map(id => b2.get('js/heart3d.js', { from: id })))).every(x => x === 'A:js/heart3d.js'));
  pages.splice(0, 1); await b2.get('./', { mode: 'navigate', makes: 'z' });
  ok('a page thought closed that comes back is refused, never given new code', !has(901) && await b2.get(L, { from: 'old' }) === null);
  ({ b, pages } = await two()); const put2 = caches.open; caches.open = async n => { const k = await put2.call(caches, n); return n !== META ? k : { ...k, put: async () => { throw new DOMException('full', 'QuotaExceededError'); } }; };
  ok('the note cannot be saved: a background worker still starts on old files', await b.get('js/heart3d-worker.js', { from: 'old', makes: 'w9', destination: 'worker' }) === 'A:js/heart3d-worker.js'); caches.open = put2;
  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); pages = [{ id: 'old' }]; b = await start(902, 'B', { pages }); caches.open = async n => { const k = await put2.call(caches, n); return n !== META ? k : { ...k, put: async (...x) => { if (has(901)) throw new DOMException('full', 'QuotaExceededError'); return k.put(...x); } }; };
  await b.activate(); caches.open = put2; b2 = worker(src(902), { active: true, pages });
  ok('no room even for the note at the switch: the old build makes way, and the page is refused, also after a restart', !has(901) && await b.get(L, { from: 'old' }) === null && await b2.get(L, { from: 'old' }) === null);
  ({ b } = await two()); await b.ask('need-room'); ok('the phone could not save the member\'s data: the old build makes way', !has(901) && has(902) && await b.get(L, { from: 'old' }) === null);
  ({ b } = await two()); ok('a camera file fetched on first use still comes from the server', await b.get('vendor/wasm/vision_wasm_nosimd_internal.js', { from: 'old' }) === 'B:vendor/wasm/vision_wasm_nosimd_internal.js');

  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); pages = [{ id: 'one' }]; b = await start(902, 'B', { pages }); await b.activate(); pages.push({ id: 'two' });
  server.deploy = 'A'; a = worker(src(901), { active: true, pages }); await a.install(); await a.activate();
  ok('a release taken back after it took over: both pages keep their own files', await a.get(L, { from: 'one' }) === `A:${L}` && await a.get(L, { from: 'two' }) === `B:${L}`, [await a.get(L, { from: 'one' }), await a.get(L, { from: 'two' })]);
  pages.splice(0, 2, { id: 'three' }); await a.get('./', { mode: 'navigate', makes: 'three' }); await a.get(L, { from: 'three' }); server.down = true;
  ok('...and the build in use is never removed: the app opens with no signal', has(901) && !has(902) && await a.get('./', { mode: 'navigate' }) === 'A:./', [...stores.keys()]); server.down = false;
  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); pages = [{ id: 'one' }]; b = await start(902, 'B', { pages }); await b.activate(); a = worker(src(901), { active: true, pages }); server.deploy = 'A'; await a.install(); await a.activate(); pages.length = 0; await a.get('./', { mode: 'navigate', makes: 'n' }); await a.ask('need-room');
  ok('...nor when only pages of that same build were open, or room is asked for', has(901), [...stores.keys()]);
  ({ b, pages } = await two()); await b.get('js/heart3d-worker.js', { from: 'old', makes: 'wk', destination: 'worker' }); await b.get(L, { from: 'fresh tab' });
  ok('a new tab opens while a background worker is starting: the worker still gets its files', await b.get('js/heart3d.js', { from: 'wk' }) === 'A:js/heart3d.js');

  fresh(); a = await start(901, 'A', { pages: [] }); await a.activate(); pages = [{ id: 'one' }]; b = await start(902, 'B', { pages }); await b.activate();
  server.deploy = 'A'; a = worker(src(901), { active: true, pages }); await a.install(); b.reg.waiting = {}; await b.ask('need-room'); pages.length = 0; await b.get('./', { mode: 'navigate', makes: 'n' }); await a.activate(); server.down = true;
  ok('a taken-back release waits under the name of the old copy: tidying leaves it alone', has(901) && await a.get('./', { mode: 'navigate' }) === 'A:./', [...stores.keys()]); server.down = false;

  // Unchanged: no page open, first install.
  fresh(); a = await start(901, 'A', { pages: [{ id: 'first' }] }); await a.activate();
  ok('first install: the page that is open is not an old page', await a.get(L, { from: 'first' }) === `A:${L}` && [...stores.keys()].filter(k => /^shred-qk-v/.test(k)).length === 1);
  ({ b } = await two({ pages: [] })); ok('no page open at the switch: the old copy goes at once', !has(901) && has(902)); }

console.log(`\nsw-update: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
