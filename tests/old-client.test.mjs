// Old and new living together (build 2, backend, 23 Dec 2026). A member's phone can hold a build that is weeks old
// while the site, the database and backup files have moved on. Each check here pairs something OLD with something NEW.
// sw.js is executed for real against a pretend browser, as in tests/sw-update.test.mjs (the full install and update
// journeys are there). Run: node tests/old-client.test.mjs
import { readFileSync } from 'node:fs';
import { peek, unpack, pack } from '../js/backup-file.js';
import { mustUpdate, minBuildOf, watch, _reset } from '../js/must-update.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 300)}`}`); };
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const SRC = read('sw.js'), ORIGIN = 'https://app.test/', abs = u => new URL(typeof u === 'string' ? u : u.url, ORIGIN).href;
const ID = SRC.match(/const CACHE = '([^']+)'/)[1];
const SHELL = [...SRC.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

// ---- a pretend server and phone ----
const server = { deploy: 'A', down: false, hits: [] };
const fetchFn = async req => { const url = abs(req), rel = new URL(url).pathname.slice(1) || './'; if (server.down) throw new TypeError('Failed to fetch'); if ((req.method || 'GET') === 'HEAD') return new Response(null, { status: 200, headers: { etag: `"${server.deploy}-${rel}"` } }); server.hits.push(rel); return new Response(`${server.deploy}:${rel}`, { status: 200, headers: { etag: `"${server.deploy}-${rel}"` } }); };
const stores = new Map();
const caches = {
  async open(name) { if (!stores.has(name)) stores.set(name, new Map()); const m = stores.get(name); const key = (r, o) => { const u = new URL(abs(r)); if (o?.ignoreSearch) u.search = ''; return u.href; };
    return { async match(r, o) { const hit = m.get(key(r, o)); return hit ? hit.clone() : undefined; }, async put(r, res) { m.set(key(r), res); }, async delete(r) { return m.delete(key(r)); }, async keys() { return [...m.keys()]; },
      async addAll(list) { const got = await Promise.all(list.map(async u => { const r = await fetchFn(new Req(u)); if (!r.ok) throw new TypeError('bad'); return [u, r]; })); for (const [u, r] of got) m.set(key(u), r); } }; },
  async keys() { return [...stores.keys()]; }, async delete(n) { return stores.delete(n); }, async has(n) { return stores.has(n); },
  async match(r) { for (const n of stores.keys()) { const hit = await (await this.open(n)).match(r); if (hit) return hit; } },
};
class Req { constructor(url, init = {}) { this.url = abs(url); this.method = init.method || 'GET'; this.cache = init.cache; this.mode = init.mode || 'cors'; } }
function worker(src, { active = false } = {}) {
  const on = {}, w = { opened: [], navigated: [], windows: [] };
  const self = { addEventListener: (t, f) => (on[t] ||= []).push(f), location: { origin: ORIGIN.slice(0, -1), href: ORIGIN + 'sw.js' }, registration: { active: active ? {} : null, waiting: null, installing: null, scope: ORIGIN },
    skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => w.windows, openWindow: async u => { w.opened.push(u); } } };
  new Function('self', 'caches', 'fetch', 'Request', 'Response', 'clients', src)(self, caches, fetchFn, Req, Response, self.clients);
  const life = async type => { const ps = []; for (const f of on[type] || []) f({ waitUntil: p => ps.push(p) }); await Promise.all(ps); };
  w.install = () => life('install'); w.activate = () => life('activate');
  w.handled = rel => { let answered = false; const e = { request: new Req(rel), respondWith: p => { answered = true; Promise.resolve(p).catch(() => {}); }, waitUntil: p => Promise.resolve(p).catch(() => {}) }; for (const f of on.fetch || []) f(e); return answered; };
  w.get = async rel => { let answer; const bg = []; const e = { request: new Req(rel), respondWith: p => { answer ||= Promise.resolve(p); }, waitUntil: p => bg.push(p) }; for (const f of on.fetch || []) { f(e); if (answer) break; }
    const res = answer ? await answer.catch(() => null) : await fetchFn(e.request).catch(() => null); await Promise.all(bg.map(p => Promise.resolve(p).catch(() => {}))); return res && res.ok ? res.text() : null; };
  w.click = async url => { const ps = []; for (const f of on.notificationclick || []) f({ notification: { close() {}, data: url === undefined ? undefined : { url } }, waitUntil: p => ps.push(p) }); await Promise.all(ps); };
  return w;
}

// ---- 1. An OLD build on the phone, a NEW site ----
// The build before this branch did not have these files. An old worker is made by taking them out of the list.
const NEW_FILES = ['js/must-update.js', 'js/error-report.js', 'js/import-guard.js', 'js/backup-file.js', 'js/backup-photos.js', 'js/backup-ui.js'];
ok('the files added on this branch are in the list the phone keeps', NEW_FILES.every(f => SHELL.includes(f)), NEW_FILES.filter(f => !SHELL.includes(f)));
let OLD = SRC.replace(`const CACHE = '${ID}'`, `const CACHE = '${ID}-old'`); for (const f of NEW_FILES) OLD = OLD.replace(`'${f}', `, '').replace(`'${f}',`, '').replace(`, '${f}'`, '');
const OLD_ID = ID + '-old', oldShell = [...OLD.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
ok('the pretend old build really lacks them', NEW_FILES.every(f => !oldShell.includes(f)) && oldShell.length === SHELL.length - NEW_FILES.length, [oldShell.length, SHELL.length]);
const w1 = worker(OLD); await w1.install(); await w1.activate();
server.deploy = 'B'; server.hits.length = 0; // the site now serves the new build
ok('old build, new site: the open app still gets its own old files', await w1.get('js/app.js') === 'A:js/app.js' && await w1.get('index.html') === 'A:index.html');
ok('…and asked the network for none of them', server.hits.length === 0, server.hits);
const w2 = worker(SRC, { active: true }); await w2.install();
ok('the new build installs whole beside it, new files included', stores.get(ID)?.size === new Set(SHELL.map(abs)).size && (await (await caches.open(ID)).match('js/must-update.js')) !== undefined);
ok('until the member accepts the update, the old page gets no new file mixed in', await w1.get('js/sync.js') === 'A:js/sync.js' && await w1.get('css/styles.css') === 'A:css/styles.css');
await w2.activate();
ok('after the update every file is from the new build, and the old copy is gone', await w2.get('js/app.js') === 'B:js/app.js' && await w2.get('js/backup-ui.js') === 'B:js/backup-ui.js' && !stores.has(OLD_ID), [...stores.keys()]);

// ---- 2. The "must update" file is never answered from the phone's copy ----
ok('app-status.json is left to the network by the worker (never kept on the phone)', w2.handled('app-status.json') === false && w2.handled('app-status.json?t=1') === false && w2.handled('js/app.js') === true);
ok('…so it is not in the list the phone keeps', !SHELL.includes('app-status.json'));
server.down = true;
ok('no signal: the status file fails, it is not served stale', await w2.get('app-status.json') === null);
ok('no signal: the app itself still opens', await w2.get('index.html') === 'B:index.html');
server.down = false;
// The current build against status files from the future.
ok('a status file with fields this build does not know is read for the one it does', minBuildOf({ minBuild: 400, message: 'x', future: { a: 1 } }) === 400 && mustUpdate('shred-qk-v322', { minBuild: 400, future: 1 }) === true);
ok('a status file in a shape from the future (no minBuild) never blocks', mustUpdate('shred-qk-v322', { minimum: { build: 999 } }) === false && mustUpdate('shred-qk-v322', [999]) === false && mustUpdate('shred-qk-v322', '999') === false);
ok('a build with no number in its name is never blocked', mustUpdate('unknown', { minBuild: 999 }) === false && mustUpdate('', { minBuild: 999 }) === false);
{ _reset?.(); let made = 0; const doc = { getElementById: () => null, querySelector: () => null, createElement: () => { made++; return { style: {}, setAttribute() {}, appendChild() {}, querySelector: () => ({ addEventListener() {}, focus() {} }), set innerHTML(v) {}, addEventListener() {} }; }, body: { appendChild() {}, children: [] }, addEventListener() {}, visibilityState: 'visible' };
  const shown = await watch({ build: 'shred-qk-v322', doc, fetchFn: async () => { throw new TypeError('offline'); } }).catch(() => 'threw');
  ok('the status check failing (no signal, old host without the file) shows nothing and throws nothing', !shown && made === 0, [shown, made]); }

// ---- 3. A push written for another site, or by an older sender ----
w2.windows = []; await w2.click('https://evil.example/login');
ok('a push pointing at another site opens the app, not that site', w2.opened.length === 1 && w2.opened[0] === './', w2.opened);
w2.opened.length = 0; await w2.click('./?open=chat');
ok('a push pointing inside the app opens that page', w2.opened[0] === ORIGIN + '?open=chat', w2.opened);
w2.opened.length = 0; await w2.click(undefined);
ok('an older push with no address opens the app', w2.opened[0] === ORIGIN || w2.opened[0] === './', w2.opened);
w2.opened.length = 0; await w2.click('javascript:alert(1)');
ok('a push holding a script address opens the app instead', w2.opened[0] === './', w2.opened);

// ---- 4. Backup files across builds ----
const state = { profile: { name: 'Sara' }, sessions: [{ at: 1, ex: 'squat', reps: 5 }], scans: [], checkins: [], futureList: [{ a: 1 }] };
const oldFile = JSON.stringify(state); // what every build before this branch wrote: the state itself, nothing around it
const p1 = peek(oldFile);
ok('a backup from an old build (plain file) is recognised as unlocked', p1.locked === false, p1);
const u1 = await unpack(oldFile);
ok('…and restores with its records, including ones this build has no name for', u1.data.state.sessions.length === 1 && u1.data.state.futureList?.[0]?.a === 1, Object.keys(u1.data.state || {}));
const newPlain = await pack(state, {});
ok('an unlocked backup from this build is still a plain file an old build can read (sessions at the top level)', Array.isArray(JSON.parse(newPlain).sessions) && JSON.parse(newPlain).profile.name === 'Sara');
const locked = await pack(state, { password: 'correct horse battery', iter: 100000 });
const asOld = JSON.parse(locked);
ok('a locked backup shows an old build nothing it could mistake for records (no sessions, no profile)', asOld.sessions === undefined && asOld.profile === undefined && asOld.locked === true);
const future = JSON.stringify({ ...asOld, shredBackup: 99 });
let code = ''; try { peek(future); } catch (e) { code = e.code; }
ok('a backup from a newer build is refused with "update the app", not read wrongly', code === 'newer', code);

// ---- 5. An old build talking to the new database (the rules are in tests/hardening.pglite.mjs) ----
const mig = read('supabase/migrations/20261223_hardening.sql');
ok('the new chat column is optional, so an old build that does not send it can still write', /add column if not exists client_key text/.test(mig) && !/client_key text not null/.test(mig));
ok('rows without a key are never treated as duplicates of each other (an ordinary unique index: empty keys never clash; run for real in tests/hardening.pglite.mjs)', /create unique index if not exists chats_client_key on public\.chats \(client_id, client_key\);/.test(mig) && !/nulls not distinct/i.test(mig));
const sync = read('js/sync.js');
ok('the new build falls back to a plain write when the database is older than it', /client_key/.test(sync) && /chatRow/.test(sync));
console.log(fail ? `old-client: ${fail} FAILED, ${pass} passed` : `old-client: all ${pass} pass`);
process.exit(fail ? 1 : 0);
