// Sync when the network misbehaves (build 2, backend, 23 Dec 2026). A stateful fake server that behaves like
// PostgREST for writes (a keyed write merges or is ignored, a plain write adds a row), with three faults:
//   offline     the request never leaves the phone;
//   lost reply  the server stores the write, the phone never hears back (a time-out after receipt);
//   error       the server answers 500.
// Proves: nothing is lost while offline and it all arrives once; a write the phone has to repeat never makes a second
// row, for every table a sync writes; two phones on one account end up with one copy of each set; a chat message and
// an "opened" event are repeatable; the retry timer backs off and never stacks.
// The set-by-set conflict rule (newer revision wins, the loser is kept as a conflict row) is the server function
// sync_sets, proven in tests/setsync.pglite.mjs against a real Postgres and in tests/setsync.test.mjs.
// Run: node tests/sync-resilience.test.mjs
import { Cloud, pushAll } from '../js/sync.js';
import { makeRetry } from '../js/sync-retry.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)?.slice(0, 400)); } };
const quiet = async f => { const w = console.warn; console.warn = () => {}; try { return await f(); } finally { console.warn = w; } };

function server() {
  const tables = {}, plain = [], keyed = [], calls = [];
  let mode = 'ok', knowsChatKey = true;
  const reply = (status, body) => ({ ok: status < 400, status, text: async () => (body == null ? '' : JSON.stringify(body)) });
  const apply = (u, o, body) => {
    const m = u.pathname.match(/^\/rest\/v1\/([a-z_]+)$/); if (!m) return reply(404, { message: 'not found' });
    const t = m[1], rows = (tables[t] ||= []);
    if (o.method === 'GET') return reply(200, []);
    if (o.method === 'PATCH') { const id = (u.searchParams.get('id') || '').replace('eq.', ''); const r = rows.find(x => x.id === id) || (rows.push({ id }), rows.at(-1)); Object.assign(r, body); return reply(204); }
    if (o.method === 'DELETE') return reply(204);
    const list = Array.isArray(body) ? body : [body], on = u.searchParams.get('on_conflict'), prefer = o.headers.Prefer || '';
    if (t === 'chats' && !knowsChatKey && (on || list.some(r => 'client_key' in r))) return reply(400, { message: "Could not find the 'client_key' column of 'chats' in the schema cache" });
    if (!on) { plain.push(t); rows.push(...list.map(r => ({ ...r }))); return reply(201); }
    keyed.push(t);
    const cols = on.split(',');
    for (const r of list) {
      const hit = cols.every(c => r[c] != null) ? rows.find(x => cols.every(c => x[c] === r[c])) : null; // a null key never matches (Postgres)
      if (!hit) rows.push({ ...r }); else if (/merge-duplicates/.test(prefer)) Object.assign(hit, r); // ignore-duplicates: left as it is
    }
    return reply(201);
  };
  const fetch = async (url, o) => {
    const u = new URL(url), body = o.body ? JSON.parse(o.body) : null; calls.push({ path: u.pathname, search: u.search, method: o.method, body });
    if (u.pathname.startsWith('/auth/')) return reply(200, { access_token: 'A', refresh_token: 'R', expires_in: 3600, user: { id: 'u1' } });
    if (mode === 'offline') throw new TypeError('Failed to fetch');
    if (mode === 'error') return reply(500, { message: 'server error' });
    if (u.pathname.startsWith('/rest/v1/rpc/')) return reply(404, { message: 'no such function' }); // an older server: every caller has a fallback
    const res = apply(u, o, body);
    if (mode === 'lost' && o.method !== 'GET') throw new TypeError('The connection dropped before the answer arrived');
    return res;
  };
  return { fetch, tables, plain, keyed, calls, set mode(m) { mode = m; }, set knowsChatKey(v) { knowsChatKey = v; } };
}
const phone = async srv => { const c = new Cloud({ url: 'https://x.supabase.co/', anonKey: 'anon', fetch: srv.fetch, onSession: () => {} }); await c.verify('a@test.invalid', '123456'); return c; };
const D = 864e5, now = Date.UTC(2026, 11, 23, 8, 0, 0);
const person = () => ({ profile: { name: 'Test', goal: 'muscle', weeklyGoal: 4 }, plan: { days: [1, 3] },
  sessions: [{ at: now - 2 * D, ex: 'squat', reps: 8, good: 7, kg: 60 }, { at: now - D, ex: 'row', reps: 8, good: 8, kg: 40 }],
  checkins: [{ at: now - D }], readiness: [{ at: now - D, sleepH: 7 }], labels: [{ at: now - D, ex: 'squat', counted: 8, reps: 8, verdict: 'right' }],
  food: { log: [{ at: now - D, name: 'dal', kcal: 300, p: 18, c: 40, f: 6 }], places: [] } });
const dupes = (rows, cols) => { const seen = new Set(); let n = 0; for (const r of rows) { const k = cols.map(c => r[c]).join('|'); if (seen.has(k)) n++; seen.add(k); } return n; };
const KEYS = { sessions: ['client_id', 'at', 'ex'], checkins: ['client_id', 'at'], form_labels: ['client_id', 'at'], food_days: ['client_id', 'at'], places: ['client_id', 'id'], scores: ['client_id', 'week'], events: ['client_id', 'at', 'kind'] };
const noDupes = srv => Object.entries(srv.tables).filter(([t]) => KEYS[t]).map(([t, rows]) => [t, dupes(rows, KEYS[t])]).filter(([, n]) => n);

// ---- 1. Offline: nothing is lost, and it all arrives once
{
  const srv = server(), c = await phone(srv), S = person(); let mark = {};
  srv.mode = 'offline';
  for (let i = 0; i < 3; i++) { try { mark = await quiet(() => pushAll(c, S, mark)); } catch { /* the app's sync catches this and queues a retry */ } }
  ok('offline: nothing reached the server', Object.values(srv.tables).every(r => !r.length));
  ok('offline: the phone still holds every record', S.sessions.length === 2 && S.checkins.length === 1);
  ok('offline: nothing is marked as sent', !(mark.checkins > 0), mark);
  S.sessions.push({ at: now - 3600e3, ex: 'press', reps: 5, good: 5, kg: 30 }); // logged while offline
  srv.mode = 'ok'; c.deadUntil = 0;
  mark = await quiet(() => pushAll(c, S, mark));
  ok('back online: every set arrives, the one logged offline too', (srv.tables.sessions || []).length === 3, (srv.tables.sessions || []).length);
  ok('back online: the check-in arrives', (srv.tables.checkins || []).length === 1);
  await quiet(() => pushAll(c, S, mark)); await quiet(() => pushAll(c, S, mark));
  ok('two more syncs add no rows anywhere', (srv.tables.sessions || []).length === 3 && (srv.tables.checkins || []).length === 1 && noDupes(srv).length === 0, noDupes(srv));
}

// ---- 2. The reply is lost for every write of a sync: the repeat makes no second row, in any table
{
  const srv = server(), c = await phone(srv), S = person(); let mark = {};
  srv.mode = 'lost';
  for (let i = 0; i < 4; i++) { try { mark = await quiet(() => pushAll(c, S, mark)); } catch {} c.deadUntil = 0; }
  const stored = (srv.tables.sessions || []).length;
  ok('lost replies: the server did store what it received', stored >= 2, stored);
  srv.mode = 'ok';
  mark = await quiet(() => pushAll(c, S, mark)); await quiet(() => pushAll(c, S, mark));
  ok('after the repeats: each set once, each check-in once', (srv.tables.sessions || []).length === 2 && (srv.tables.checkins || []).length === 1, [(srv.tables.sessions || []).length, (srv.tables.checkins || []).length]);
  ok('after the repeats: no table holds a repeated key', noDupes(srv).length === 0, noDupes(srv));
  ok('every table a sync writes is written with a key (none by plain insert)', srv.plain.length === 0, [...new Set(srv.plain)]);
  ok('the sync wrote several keyed tables (the check above is not empty)', new Set(srv.keyed).size >= 3, [...new Set(srv.keyed)]);
  ok('the sync wrote to the tables this test knows the keys of', [...new Set(srv.keyed)].every(t => KEYS[t] || t === 'profiles'), [...new Set(srv.keyed)].filter(t => !KEYS[t]));
}

// ---- 3. A server error: the phone keeps its data, a later sync delivers
{
  const srv = server(), c = await phone(srv), S = person(); let mark = {};
  srv.mode = 'error'; let threw = false;
  try { mark = await quiet(() => pushAll(c, S, mark)); } catch { threw = true; }
  ok('a 500 does not mark the check-in as sent', threw || !(mark.checkins > 0));
  srv.mode = 'ok'; mark = await quiet(() => pushAll(c, S, mark));
  ok('the next sync delivers everything once', (srv.tables.sessions || []).length === 2 && (srv.tables.checkins || []).length === 1);
}

// ---- 4. Two phones, one account
{
  const srv = server(), p1 = await phone(srv), p2 = await phone(srv), S1 = person(), S2 = person();
  S1.sessions.push({ at: now - 7200e3, ex: 'lunge', reps: 10, good: 9, kg: 20 }); // only on phone 1
  S2.sessions.push({ at: now - 5400e3, ex: 'curl', reps: 12, good: 12, kg: 10 }); // only on phone 2
  let m1 = await quiet(() => pushAll(p1, S1, {})), m2 = await quiet(() => pushAll(p2, S2, {}));
  m1 = await quiet(() => pushAll(p1, S1, m1)); m2 = await quiet(() => pushAll(p2, S2, m2));
  const rows = srv.tables.sessions || [];
  ok('two phones: the sets both phones hold are stored once, each phone\'s own set once', rows.length === 4 && dupes(rows, KEYS.sessions) === 0, rows.map(r => r.ex));
  // the same set corrected on phone 2 after phone 1 sent it: one row, holding the later write
  S2.sessions[0] = { ...S2.sessions[0], kg: 65 };
  await quiet(() => pushAll(p2, S2, m2));
  const sq = (srv.tables.sessions || []).filter(r => r.ex === 'squat');
  ok('two phones: a set changed on the second phone is still one row on the server', sq.length === 1, sq.length);
}

// ---- 5. Chat: one copy, however often it is sent
{
  const srv = server(), c = await phone(srv);
  srv.mode = 'lost'; let err = null;
  try { await c.sendChat('Assalam o alaikum coach', 'coach1', 'local123'); } catch (e) { err = e; }
  ok('chat: the phone sees a failure when the reply is lost', !!err);
  srv.mode = 'ok'; c.deadUntil = 0;
  await c.sendChat('Assalam o alaikum coach', 'coach1', 'local123');
  ok('chat: the repeat with the same key leaves one message on the server', (srv.tables.chats || []).length === 1, (srv.tables.chats || []).length);
  await c.sendChat('Assalam o alaikum coach', 'coach1', 'local456');
  ok('chat: the same words sent on purpose (a new key) are a second message', srv.tables.chats.length === 2);
  ok('chat: the row carries the key, the sender and nothing else new', JSON.stringify(Object.keys(srv.tables.chats[0]).sort()) === JSON.stringify(['body', 'client_id', 'client_key', 'coach_id', 'sender']), Object.keys(srv.tables.chats[0]));
  ok('chat: a key longer than the column is cut to 40 characters', (await c.sendChat('x', 'coach1', 'k'.repeat(90)), srv.tables.chats.at(-1).client_key.length === 40));
  // coach side
  await c.reply('client9', 'Well done', 'me1'); await c.reply('client9', 'Well done', 'me1');
  ok('coach reply: the same key twice is one message', srv.tables.chats.filter(r => r.sender === 'coach').length === 1);
  // a server set up before 20261223_hardening.sql
  const old = server(); old.knowsChatKey = false; const c2 = await phone(old);
  await c2.sendChat('hello', 'coach1', 'local1');
  ok('chat on a server without the key column: sent once the old way, no key in the row', (old.tables.chats || []).length === 1 && !('client_key' in old.tables.chats[0]), old.tables.chats);
  old.mode = 'error'; err = null; try { await c2.sendChat('hello', 'coach1', 'local2'); } catch (e) { err = e; }
  ok('chat: a real server error is still reported, not swallowed by the fallback', err?.status === 500 && old.tables.chats.length === 1);
  const none = server(), c3 = await phone(none); await c3.sendChat('no key given', 'coach1');
  ok('chat without a key (older callers) still works', none.tables.chats.length === 1 && none.plain.includes('chats'));
}

// ---- 6. "Opened": the same minute is one row
{
  const srv = server(), c = await phone(srv), t = Date.UTC(2026, 11, 23, 8, 15, 42);
  await c.opened(t); await c.opened(t + 5000); await c.opened(t + 17000);
  ok('opened three times in one minute: one row, time on the minute', (srv.tables.events || []).length === 1 && srv.tables.events[0].at === '2026-12-23T08:15:00.000Z', srv.tables.events);
  await c.opened(t + 60000);
  ok('opened in the next minute: a second row', srv.tables.events.length === 2);
}

// ---- 7. Retry: backs off, one timer, stops when told
{
  const timers = []; let runs = 0;
  const r = makeRetry({ run: () => { runs++; }, jitter: () => 0, setTimer: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimer: id => { timers[id - 1].cleared = true; } });
  const waits = [];
  for (let i = 0; i < 7; i++) { r.failed(); r.failed(); const t = timers.at(-1); waits.push(t.ms / 1000); t.f(); }
  ok('waits 20, 40, 80, 160 seconds, then 5 minutes each time', waits.join() === '20,40,80,160,300,300,300', waits.join());
  ok('two failures in a row queue one retry, not two', timers.length === 7 && runs === 7, [timers.length, runs]);
  r.failed(); r.ok();
  ok('a success cancels the waiting retry and starts the count again', timers.at(-1).cleared === true && r.attempts() === 0 && !r.waiting());
  r.failed(); ok('after a success the next wait is 20 seconds again', timers.at(-1).ms === 20000);
  r.stop(); ok('signing out stops the waiting retry', timers.at(-1).cleared === true && !r.waiting());
  const spread = makeRetry({ run() {}, jitter: () => 1, setTimer: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimer() {} });
  spread.failed(); ok('the random spread adds at most a fifth', timers.at(-1).ms === 24000, timers.at(-1).ms);
}

console.log(fail ? `sync-resilience: ${fail} FAILED, ${pass} passed` : `sync-resilience: all ${pass} pass`);
process.exit(fail ? 1 : 0);
