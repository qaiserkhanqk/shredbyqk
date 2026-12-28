// Brief 01 section 5 (25 Dec 2026): the chat server.
//   1. The earlier synthetic check: 12 separate clients, a 100 ms simulated provider. The old sweep answered them one
//      after another; the new one runs a bounded number at once. Both must give 12 distinct replies and no duplicates.
//   2. One answer per message when the immediate request, the recovery sweep and a second server instance all race.
//   3. Latest message, coach reply and "paused" are checked again before posting.
//   4. An overall time limit with the honest human fallback, and a failed answer can be picked up again.
//   5. A signed-in local fixture: the real server's POST /chat, a pretend Supabase on this machine, the mock provider.
// Simulated only: no provider, no real client, nothing outside this machine.
import http from 'node:http';
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// --- the pretend Supabase (auth + REST) for part 5 must be up before the server module reads its settings
const A_ID = 'aaaaaaaa-0000-4000-8000-000000000001', B_ID = 'bbbbbbbb-0000-4000-8000-000000000002', COACH = 'cccccccc-0000-4000-8000-000000000003';
const store = { profiles: { [A_ID]: { id: A_ID, coach_id: COACH, name: 'Amna Synthetic', age: 31, ai_chat_ok: true, goal: 'fat loss' }, [B_ID]: { id: B_ID, coach_id: COACH, name: 'Bilal Synthetic', age: 16, ai_chat_ok: true }, [COACH]: { id: COACH, name: 'QK', assistant: null } },
  chats: [], claims: new Map(), tokens: { 'tok-a': A_ID, 'tok-b': B_ID }, serviceReads: 0, n: 100 };
const fake = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const u = new URL(req.url, 'http://x'), auth = (req.headers.authorization || '').replace(/^Bearer\s+/i, ''), json = (code, v) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(v === undefined ? '' : JSON.stringify(v)); };
  const service = auth === 'service-key-synthetic', me = store.tokens[auth] || null;
  if (u.pathname === '/auth/v1/user') return me ? json(200, { id: me }) : json(401, {});
  if (!service && !me) return json(401, {});
  const eq = k => (u.searchParams.get(k) || '').replace(/^eq\./, '');
  if (u.pathname === '/rest/v1/profiles') { const id = eq('id'); if (!service && id !== me) return json(200, []); if (service) store.serviceReads++; return json(200, store.profiles[id] ? [store.profiles[id]] : []); }
  if (u.pathname === '/rest/v1/assistant_off') return json(200, []);
  if (u.pathname === '/rest/v1/chat_claims') { if (req.method === 'POST') { const r = JSON.parse(body); if (store.claims.has(r.message_id)) return json(201, []); store.claims.set(r.message_id, r); return json(201, [r]); } return json(200, []); }
  if (u.pathname === '/rest/v1/chats') {
    if (!service) return json(403, {});
    if (req.method === 'POST') { const r = JSON.parse(body); store.chats.push({ id: ++store.n, created_at: new Date().toISOString(), flagged: null, ...r }); return json(201); }
    if (req.method === 'PATCH') return json(204);
    const id = eq('client_id'); return json(200, store.chats.filter(r => !id || r.client_id === id).slice().reverse());
  }
  json(404, {});
});
await new Promise(r => fake.listen(0, '127.0.0.1', r));
const SB = `http://127.0.0.1:${fake.address().port}`;
Object.assign(process.env, { CHAT_AI: 'mock', FOOD_AI: 'mock', SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-synthetic', SUPABASE_SERVICE_ROLE_KEY: 'service-key-synthetic', CHAT_DEADLINE_MS: '20000' });
const C = await import('../tools/chat-assistant.mjs');
const C2 = await import('../tools/chat-assistant.mjs?instance=2'); // a second copy of the module: a second server instance with its own memory

const now = Date.now(), T = s => new Date(now - s * 1e3).toISOString();
/** An in-memory database shaped like the real one. shared: rows and claims both "instances" see. */
function world(n, { delayMs = 100, ask = id => `q-${id}` } = {}) {
  const ids = Array.from({ length: n }, (_, i) => `client-${String(i + 1).padStart(4, '0')}`);
  const rows = Object.fromEntries(ids.map((id, i) => [id, [{ id: 1, client_id: id, sender: 'client', body: ask(id), created_at: T(120 + (n - i)) }]]));
  const claims = new Map(); const calls = [], posts = []; let running = 0, peak = 0;
  const handle = () => ({
    waiting: async () => ids.flatMap(id => rows[id].map(r => ({ client_id: id, sender: r.sender, created_at: r.created_at }))).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    history: async id => rows[id].slice(), profile: async id => ({ id, coach_id: 'qk', name: 'S', age: 30, ai_chat_ok: true }), coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false,
    post: async r => { posts.push(r); rows[r.client_id].push({ id: rows[r.client_id].length + 1, ...r, created_at: new Date().toISOString() }); }, flag: async () => {},
    claim: async (key, owner, ttl) => { const c = claims.get(key), t = Date.now(); if (c && (c.done || c.until > t)) return false; claims.set(key, { owner, until: t + ttl }); return true; },
    claimDone: async key => { const c = claims.get(key); if (c) c.done = true; },
    claimRelease: async (key, owner) => { const c = claims.get(key); if (c && !c.done && c.owner === owner) claims.delete(key); },
    claimRelease: async (key, owner) => { const c = claims.get(key); if (c && !c.done && c.owner === owner) claims.delete(key); },
  });
  const ai = async p => { running++; peak = Math.max(peak, running); const id = /q-(client-\d+)/.exec(p.user)?.[1]; calls.push(id); await sleep(delayMs); running--; return JSON.stringify({ reply: `Jawab for ${id}.` }); };
  return { ids, rows, claims, calls, posts, handle, ai, peak: () => peak };
}
const distinct = a => new Set(a).size;

// --- 1. twelve clients, 100 ms provider: the old sweep and the new one
{ { const warm = world(4, { delayMs: 1 }); await C.sweep({ db: warm.handle(), ai: warm.ai, now, sequential: true }); } // warm the code paths first, so both timings below measure the same thing
  const w = world(12), t0 = Date.now();
  const res = await C.sweep({ db: w.handle(), ai: w.ai, now, sequential: true }); const seqMs = Date.now() - t0;
  ok('old sweep: 12 replies', res.filter(r => r.posted && r.kind === 'reply').length === 12, res.map(r => r.why || r.kind));
  ok('old sweep: 12 distinct replies, zero duplicates', distinct(w.posts.map(p => p.body)) === 12 && distinct(w.posts.map(p => p.client_id)) === 12 && w.calls.length === 12);
  ok('old sweep: one at a time', w.peak() === 1, w.peak());
  const w2 = world(12), t1 = Date.now();
  const res2 = await C.sweep({ db: w2.handle(), ai: w2.ai, now, limit: 6 }); const parMs = Date.now() - t1;
  ok('new sweep: 12 replies', res2.filter(r => r.posted && r.kind === 'reply').length === 12, res2.map(r => r.why || r.kind));
  ok('new sweep: 12 distinct replies, zero duplicates', distinct(w2.posts.map(p => p.body)) === 12 && distinct(w2.posts.map(p => p.client_id)) === 12 && w2.calls.length === 12, w2.posts.map(p => p.body));
  ok('new sweep: never more than the limit at once', w2.peak() <= 6 && w2.peak() >= 2, w2.peak());
  ok('new sweep: each reply went to the client who asked', w2.posts.every(p => p.body === `Jawab for ${p.client_id}.`));
  ok('new sweep: the one who waited longest is started first', w2.calls[0] === 'client-0001', w2.calls.slice(0, 3));
  ok('new sweep is faster than the old one on the same work', parMs < seqMs, { seqMs, parMs });
  console.log(`timing  12 clients x 100 ms simulated provider: old sweep ${seqMs} ms, new sweep (6 at once) ${parMs} ms  [this machine, simulated provider]`);
  ok('the limit is bounded by setting (1 to 32)', C.SWEEP_LIMIT >= 1 && C.SWEEP_LIMIT <= 32); }

// --- 2. the immediate request, the sweep and a second server instance race for the same message
{ const w = world(1), id = w.ids[0];
  const r = await Promise.all([C.answer(id, { db: w.handle(), ai: w.ai, now }), C.sweep({ db: w.handle(), ai: w.ai, now }), C2.answer(id, { db: w.handle(), ai: w.ai, now }), C2.sweep({ db: w.handle(), ai: w.ai, now })]);
  ok('four racers, one model call, one reply saved', w.calls.length === 1 && w.posts.length === 1, { calls: w.calls.length, posts: w.posts.length, r: r.flat().map(x => x.why || x.kind) });
  ok('the losers say why and post nothing', r.flat().filter(x => !x.posted).every(x => /claimed elsewhere|already answering|nothing|answered|not the last/i.test(x.why || '')), r.flat().map(x => x.why || x.kind));
  ok('the claim is marked done, so nobody answers that message again', [...w.claims.values()].every(c => c.done === true));
  const again = await C2.answer(id, { db: w.handle(), ai: w.ai, now: now + 1000 });
  ok('a later pass finds nothing to do', again.posted === false && w.calls.length === 1, again); }
// a server that died mid-answer: its claim expires and the message is answered by the other instance
{ const w = world(1), id = w.ids[0]; w.claims.set(`${id}:1`, { owner: 'dead-instance', until: Date.now() - 1 });
  const r = await C2.answer(id, { db: w.handle(), ai: w.ai, now });
  ok('an expired claim from a dead server is taken over: no silent drop', r.posted === true && w.posts.length === 1, r); }
{ const w = world(1), id = w.ids[0]; w.claims.set(`${id}:1`, { owner: 'other-instance', until: Date.now() + 30e3 });
  const r = await C.answer(id, { db: w.handle(), ai: w.ai, now });
  ok('a live claim held by another server is respected: no duplicate billing', r.posted === false && r.why === 'claimed elsewhere' && w.calls.length === 0, r); }

// --- 3. checked again before posting
{ const w = world(1, { delayMs: 30 }), id = w.ids[0], db = w.handle();
  const p = C.answer(id, { db, ai: w.ai, now }); await sleep(10);
  w.rows[id].push({ id: 2, client_id: id, sender: 'coach', body: 'QK here, I will take this one.', created_at: new Date().toISOString() });
  const r = await p; ok('the coach replied while the model was thinking: the model\'s answer is not posted', r.posted === false && w.posts.length === 0, r); }
{ const w = world(1, { delayMs: 30 }), id = w.ids[0], db = w.handle();
  const p = C.answer(id, { db, ai: w.ai, now }); await sleep(10);
  w.rows[id].push({ id: 2, client_id: id, sender: 'client', body: 'q-' + id + ' actually ignore that', created_at: new Date().toISOString() });
  const r = await p, last = w.rows[id][w.rows[id].length - 1], before = w.rows[id][w.rows[id].length - 2];
  ok('the client wrote again while the model was thinking: the stale answer is thrown away, never posted', w.posts.length === 1 && before.id === 2 && before.sender === 'client' && last.sender === 'assistant', w.rows[id].map(x => x.sender));
  ok('…and the same call waits for them to stop typing, then answers both messages together (one reply, two model calls)', r.posted === true && w.calls.length === 2, { r, calls: w.calls.length });
  const r2 = await C.answer(id, { db, ai: w.ai, now: now + 2000 }); ok('…and nothing is answered twice afterwards', r2.posted === false && w.posts.length === 1, r2); }
// the same conversation on two servers at once: the second leaves it alone even though the message id is new
{ const w = world(1, { delayMs: 60 }), id = w.ids[0];
  const p = C.answer(id, { db: w.handle(), ai: w.ai, now }); await sleep(15);
  w.rows[id].push({ id: 2, client_id: id, sender: 'client', body: 'q-' + id + ' one more thing', created_at: new Date().toISOString() });
  const other = await C2.answer(id, { db: w.handle(), ai: w.ai, now });
  ok('a second server does not start on a conversation another server is answering (no second bill)', other.posted === false && other.why === 'claimed elsewhere', other);
  const r = await p; ok('the first server finishes the conversation, and hands its lease back', r.posted === true && w.posts.length === 1 && !w.claims.has('conv:' + id), { r, keys: [...w.claims.keys()] });
  ok('the settle wait is short and bounded', C.SETTLE_MS <= 1000 && C.SETTLE_CAP_MS <= 5000 && C.MOVED_RETRIES <= 3); }
{ const w = world(1, { delayMs: 30 }), id = w.ids[0]; let off = false; const db = { ...w.handle(), paused: async () => off };
  const p = C.answer(id, { db, ai: w.ai, now }); await sleep(10); off = true;
  const r = await p; ok('the coach paused the assistant for this client mid-answer: nothing is posted', r.posted === false && w.posts.length === 0, r); }

// --- 4. time limit, failure, retry
{ const w = world(1), id = w.ids[0], db = w.handle(); let n = 0;
  const r = await C.answer(id, { db, now, deadlineMs: 80, ai: async () => { n++; await sleep(400); return '{"reply":"too late"}'; } });
  ok('the model is too slow: the person gets the honest hand-over, not a spinner', r.posted === true && r.kind === 'handover' && !/too late/.test(w.posts[0]?.body || ''), r);
  await sleep(450); ok('the late model text is never posted afterwards', w.posts.length === 1 && !w.posts.some(p => /too late/.test(p.body))); }
{ const w = world(1), id = w.ids[0], db = w.handle(); let n = 0;
  const flaky = async p => { n++; if (n === 1) throw new Error('provider 503'); return w.ai(p); };
  const r1 = await C.answer(id, { db, now, ai: flaky }).catch(e => ({ posted: false, why: e.message }));
  const r2 = r1.posted ? r1 : await C.answer(id, { db, now: now + 1000, ai: flaky });
  ok('a provider failure is not a silent drop: the message is answered or handed to a person', (r1.posted || r2.posted) && w.posts.length === 1, { r1, r2 }); }
ok('the recovery worker waits 3 s while there is work and backs off to a minute when it is quiet', (() => { const f = { rand: () => 0.5 }; let d = 0; const seq = []; for (let i = 0; i < 7; i++) { d = C.nextSweepDelay(d, false, f); seq.push(d); } return C.nextSweepDelay(60000, true, f) === 3000 && seq[0] === 6000 && seq.at(-1) === 60000; })());

// --- 5. the signed-in route, end to end on this machine
{ const { server } = await import('../tools/food-vision-server.mjs');
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const URL0 = `http://127.0.0.1:${server.address().port}`;
  const post = (token, body = '{}') => fetch(`${URL0}/chat`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
  ok('no sign-in → 401, nothing read with the service key', (await post(null)).status === 401 && store.serviceReads === 0);
  ok('a made-up token → 401', (await post('tok-stolen')).status === 401 && store.serviceReads === 0);
  store.chats.push({ id: 1, client_id: A_ID, coach_id: COACH, sender: 'client', body: 'protein kaise barhaun? MARK-A-7781', created_at: T(30), flagged: null });
  store.chats.push({ id: 2, client_id: B_ID, coach_id: COACH, sender: 'client', body: 'kitna pani piyun? MARK-B-3394', created_at: T(30), flagged: null });
  const a = await post('tok-a', JSON.stringify({ clientId: B_ID, client_id: B_ID })); // the body names someone else: it must be ignored
  ok('signed-in adult with a yes: answered, and the checked reply comes back in the same request', a.status === 200 && a.json?.posted === true && a.json.kind === 'reply' && /protein/i.test(a.json.body || ''), a);
  ok('the reply was saved for the signed-in person only, whatever the request body said', store.chats.filter(r => r.sender === 'assistant').length === 1 && store.chats.find(r => r.sender === 'assistant').client_id === A_ID);
  ok('the reply holds nothing of the other client', !/MARK-B-3394|Bilal/.test(JSON.stringify(a.json)));
  const b = await post('tok-b');
  ok('signed-in 16-year-old: handed to the coach, no model reply', b.status === 200 && b.json?.kind === 'handover' && !/Got it\. Keep logging|eggs at breakfast/.test(b.json.body || ''), b);
  const again = await post('tok-a');
  ok('asking again for an answered message: nothing new, no second reply', again.json?.posted === false && store.chats.filter(r => r.sender === 'assistant' && r.client_id === A_ID).length === 1, again);
  const h = await fetch(`${URL0}/health`).then(r => r.json());
  ok('/health shows the routing table and usage counts, with no message text or ids', Array.isArray(h.routes) && h.routes.some(r => r.feature === 'chat' && r.provider === 'mock') && h.observed?.observed === true && !/MARK-|Synthetic|aaaaaaaa-0000/.test(JSON.stringify(h)), JSON.stringify(h).slice(0, 200));
  server.close(); }
fake.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
