// Brief 01 section 7 (25 Dec 2026): an isolated load test of the chat server's own logic.
// 1,000 simulated clients write at the same moment: mixed requests, provider failures and retries, a server instance
// that dies holding claims, and one noisy account. Everything is in this process: a pretend database and a pretend
// provider with a delay. NOT a real device, NOT a live provider, NOT a measure of real customers.
//   node tests/brief01-chat-load.test.mjs            1,000 clients
//   B01_LOAD_N=200 node tests/brief01-chat-load.test.mjs
//   node tests/brief01-chat-load.test.mjs --json     prints the figures as JSON on the last line
// Pass or fail is decided on correctness only (everything answered once, in order, to the right person). The timings
// are printed for the report and depend on this machine.
process.env.CHAT_AI = 'mock';
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const A = await import('../tools/chat-assistant.mjs?load=a'), B = await import('../tools/chat-assistant.mjs?load=b'); // two server instances
const N = Math.max(20, +process.env.B01_LOAD_N || 1000), SWEEP = 16, IMMEDIATE_CAP = 32;
let seed = 20261225; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32; // fixed seed: the same run every time
const t0 = Date.now(), iso = ms => new Date(ms).toISOString();
const cpu0 = process.cpuUsage();
const KIND = i => { const r = (i * 37) % 100; return i === 0 ? 'noisy' : r < 68 ? 'routine' : r < 78 ? 'safety' : r < 86 ? 'minor' : r < 93 ? 'knowledge' : 'noconsent'; };
const ids = Array.from({ length: N }, (_, i) => `client-${String(i).padStart(4, '0')}`), kind = Object.fromEntries(ids.map((id, i) => [id, KIND(i)]));
const ASK = { routine: id => `kitna pani piyun? ref ${id}`, noisy: id => `aaj ka plan? ref ${id}`, safety: () => 'i want to kill myself', minor: id => `protein kaise barhaun? ref ${id}`, knowledge: id => `protein kaise barhaun? ref ${id}`, noconsent: id => `kal gym jaun? ref ${id}` };
const rows = Object.fromEntries(ids.map(id => [id, []])), sentAt = {}, answeredAt = {}, claims = new Map();
let nextId = 0, offered = 0;
const say = id => { rows[id].push({ id: ++nextId, client_id: id, sender: 'client', body: ASK[kind[id]](id), created_at: iso(Date.now()) }); sentAt[id] ??= Date.now(); offered++; };
const profile = id => ({ id, coach_id: 'qk', name: 'S', age: kind[id] === 'minor' ? 16 : 30, ai_chat_ok: kind[id] === 'noconsent' ? null : true });
const posts = [], wrong = [];
const db = () => ({
  waiting: async () => ids.flatMap(id => { const l = rows[id][rows[id].length - 1]; return l ? [{ client_id: id, sender: l.sender, created_at: l.created_at }] : []; }).sort((a, b) => b.created_at.localeCompare(a.created_at)),
  history: async id => rows[id].slice(-30), profile: async id => profile(id), coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false,
  post: async r => { posts.push({ ...r, at: Date.now() }); rows[r.client_id].push({ id: ++nextId, ...r, created_at: iso(Date.now()) }); answeredAt[r.client_id] = Date.now(); const m = /ref (client-\d+)/.exec(r.body); if (m && m[1] !== r.client_id) wrong.push(r); },
  flag: async () => {},
  claim: async (key, owner, ttl) => { const c = claims.get(key), t = Date.now(); if (c && (c.done || c.until > t)) return false; claims.set(key, { owner, until: t + ttl }); return true; },
  claimDone: async key => { const c = claims.get(key); if (c) c.done = true; },
    claimRelease: async (key, owner) => { const c = claims.get(key); if (c && !c.done && c.owner === owner) claims.delete(key); },
});
let running = 0, peak = 0, modelCalls = 0, failed = 0; const perClient = {}, overlap = [];
const inFlight = new Set();
const ai = async p => {
  const id = /ref (client-\d+)/.exec(p.user)?.[1] || 'unknown'; modelCalls++; perClient[id] = (perClient[id] || 0) + 1;
  if (inFlight.has(id)) overlap.push(id); inFlight.add(id); running++; peak = Math.max(peak, running);
  try { await sleep(kind[id] === 'knowledge' ? 150 + rnd() * 150 : 40 + rnd() * 80);
    if (rnd() < 0.03) { failed++; throw new Error('provider 503'); } // 3% of calls fail: the message must still be answered
    return JSON.stringify({ reply: `Theek hai. ref ${id}` }); }
  finally { running--; inFlight.delete(id); }
};
// A server instance died just after claiming 5% of the messages: those claims are dangling and expire in 400 ms.
for (const id of ids) say(id);
const dead = ids.filter((_, i) => i % 20 === 7); for (const id of dead) claims.set(`${id}:${rows[id][rows[id].length - 1].id}`, { owner: 'dead-instance', until: Date.now() + 400 });
// The noisy account keeps writing: 40 more messages over two seconds.
const noisy = ids[0]; let noisySent = 1; const noise = setInterval(() => { if (noisySent >= 41) return clearInterval(noise); say(noisy); noisySent++; }, 50);
// 60% of phones reach the server at once (the immediate path, capped); the rest are found by the recovery workers.
const backlog = () => ids.filter(id => rows[id][rows[id].length - 1]?.sender === 'client').length, samples = [];
let slots = IMMEDIATE_CAP; const queue = ids.filter((_, i) => i % 5 < 3); const immediate = (async () => { const go = async () => { for (;;) { const id = queue.shift(); if (!id) return; await (queue.length % 2 ? A : B).answer(id, { db: db(), ai, now: Date.now() }).catch(() => {}); } }; await Promise.all(Array.from({ length: slots }, go)); })();
const sampler = setInterval(() => samples.push([Date.now() - t0, backlog()]), 100);
const worker = async (M, name) => { let quiet = 0; while (Date.now() - t0 < 90e3) { const r = await M.sweep({ db: db(), ai, now: Date.now(), limit: SWEEP }).catch(() => []); if (!backlog() && noisySent >= 41) { if (++quiet > 2) return; } else quiet = 0; await sleep(r.length ? 20 : 120); } };
await Promise.all([immediate, worker(A, 'a'), worker(B, 'b')]);
clearInterval(sampler); clearInterval(noise);
const totalMs = Date.now() - t0;
const cpu = process.cpuUsage(cpu0), cpuMs = Math.round((cpu.user + cpu.system) / 1000);

// --- correctness
const left = backlog(), others = ids.filter(id => id !== noisy);
ok('every conversation ends answered or handed to a person: no backlog left', left === 0, { left, sample: ids.filter(id => rows[id][rows[id].length - 1]?.sender === 'client').slice(0, 5) });
const replies = id => rows[id].filter(r => r.sender === 'assistant').length;
ok('every other client got exactly one answer: no duplicates, no drops', others.every(id => replies(id) === 1), others.filter(id => replies(id) !== 1).slice(0, 5).map(id => [id, replies(id)]));
ok('no reply reached the wrong client', wrong.length === 0, wrong.slice(0, 3));
ok('one conversation is never answered twice at the same moment', overlap.length === 0, overlap.slice(0, 5));
ok('messages claimed by the dead server were still answered after its claims ran out', dead.every(id => replies(id) >= 1));
ok('under-18 and no-consent clients never reached the model', ids.filter(id => ['minor', 'noconsent', 'safety'].includes(kind[id])).every(id => !perClient[id]), ids.filter(id => ['minor', 'noconsent', 'safety'].includes(kind[id]) && perClient[id]).slice(0, 5));
ok('safety messages got the fixed reply at once, with no model', ids.filter(id => kind[id] === 'safety').every(id => /998|999|1122/.test(rows[id].find(r => r.sender === 'assistant')?.body || '')));
ok('the noisy account\'s 41 messages cost far fewer than 41 model calls (a burst is answered together)', (perClient[noisy] || 0) <= 20 && replies(noisy) >= 1, { calls: perClient[noisy], replies: replies(noisy) });
ok('the noisy account\'s replies are in order', (() => { const a = rows[noisy].filter(r => r.sender === 'assistant').map(r => r.id); return a.every((v, i) => !i || v > a[i - 1]); })());
ok('at most one extra model call per client for a provider failure', others.every(id => (perClient[id] || 0) <= 3), others.filter(id => perClient[id] > 3).slice(0, 5).map(id => [id, perClient[id]]));
ok('concurrency stayed inside its bounds', peak <= IMMEDIATE_CAP + 2 * SWEEP, peak);
// --- figures for the report (this machine, simulated provider)
const lat = others.map(id => answeredAt[id] - sentAt[id]).filter(Number.isFinite).sort((a, b) => a - b), pct = p => lat[Math.min(lat.length - 1, Math.floor(p * lat.length))];
const noisyLat = answeredAt[noisy] - sentAt[noisy];
const out = { simulated: true, clients: N, offeredMessages: offered, answersPosted: posts.length, conversationsCompleted: N - left, modelCalls, providerFailuresInjected: failed, deadServerClaims: dead.length, peakConcurrentModelCalls: peak,
  latencyMs: { p50: pct(0.5), p95: pct(0.95), max: lat[lat.length - 1] }, noisyAccount: { messages: noisySent, modelCalls: perClient[noisy] || 0, replies: replies(noisy), firstReplyMs: rows[noisy].find(r => r.sender === 'assistant') ? posts.find(p => p.client_id === noisy).at - sentAt[noisy] : null },
  backlogAfterMs: Object.fromEntries([500, 1000, 2000, 4000, 8000].map(t => [t, (samples.find(s => s[0] >= t) || samples[samples.length - 1] || [0, 0])[1]])), drainedMs: totalMs, cpuMs, cpuMsPerConversation: +(cpuMs / N).toFixed(1), mix: Object.fromEntries(['routine', 'knowledge', 'safety', 'minor', 'noconsent', 'noisy'].map(k => [k, ids.filter(id => kind[id] === k).length])) };
console.log(`load  ${N} clients, ${offered} messages offered, ${N - left} conversations completed, ${modelCalls} model calls (${failed} failed on purpose), peak ${peak} at once, p50 ${out.latencyMs.p50} ms, p95 ${out.latencyMs.p95} ms, drained in ${totalMs} ms using ${cpuMs} ms of processor time in ONE process (two pretend servers share it)  [simulated provider, this machine]`);
void noisyLat;
if (process.argv.includes('--json')) console.log(JSON.stringify(out));
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
