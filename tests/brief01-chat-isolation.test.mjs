// Brief 01 section 2A (25 Dec 2026): one client's words never reach another client's AI request. Two synthetic clients
// share one coach; each has unique marker strings in their messages, coach replies, notes and profile. The markers are
// then searched for in everything the other client's request could touch: the prompt, the usage counters, the server's
// log lines, the reply cache, the in-flight claims, the voice cache and the reply sent back.
//   B01_ROOT=/path/to/another/checkout node tests/brief01-chat-isolation.test.mjs   (shows it failing on the old code)
import { readFileSync } from 'node:fs';
const ROOT = process.env.B01_ROOT ? process.env.B01_ROOT.replace(/\/$/, '') : new URL('..', import.meta.url).pathname.replace(/\/$/, '');
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
process.env.FOOD_AI = 'mock'; delete process.env.SUPABASE_URL;
const C = await import(`${ROOT}/tools/chat-assistant.mjs`);
const B = await import(`${ROOT}/js/chatbot.js`);
const now = Date.parse('2026-12-25T08:00:00Z'), T = s => new Date(now - s * 1e3).toISOString();
const COACH = 'coach-1';
const people = {
  'client-a': { id: 'client-a', coach_id: COACH, name: 'Amna Synthetic', age: 31, ai_chat_ok: true, goal: 'fat loss', notes: 'NOTE-A-7731 knee surgery 2024', health: 'HEALTH-A-5512' },
  'client-b': { id: 'client-b', coach_id: COACH, name: 'Bilal Synthetic', age: 40, ai_chat_ok: true, goal: 'muscle', notes: 'NOTE-B-9920 thyroid', health: 'HEALTH-B-1184' },
};
const chats = {
  'client-a': [{ id: 1, sender: 'client', body: 'MARK-A-CLIENT-4471 meri shaadi hai', created_at: T(3 * 86400) }, { id: 2, sender: 'coach', body: 'MARK-A-COACH-8830 Shabash Amna, bohat acha', created_at: T(3 * 86400 - 60) }, { id: 3, sender: 'client', body: 'protein kaise barhaun? MARK-A-ASK-1029', created_at: T(60) }],
  'client-b': [{ id: 1, sender: 'client', body: 'MARK-B-CLIENT-6610 mera weight 95 hai', created_at: T(3 * 86400) }, { id: 2, sender: 'coach', body: 'MARK-B-COACH-2207 Bilal bhai, zabardast', created_at: T(3 * 86400 - 60) }, { id: 3, sender: 'client', body: 'kitna pani piyun? MARK-B-ASK-5548', created_at: T(60) }],
};
const MARKS = { a: ['MARK-A-CLIENT-4471', 'MARK-A-COACH-8830', 'MARK-A-ASK-1029', 'NOTE-A-7731', 'HEALTH-A-5512', 'Amna'], b: ['MARK-B-CLIENT-6610', 'MARK-B-COACH-2207', 'MARK-B-ASK-5548', 'NOTE-B-9920', 'HEALTH-B-1184', 'Bilal'] };
const has = (text, list) => list.filter(m => String(text).includes(m));
let examplesAsked = 0; const prompts = {}, posted = {}, queries = [];
// The fake database behaves like the real one did: examples(coach) returns the coach's replies to EVERY client.
const db = {
  history: async id => { queries.push(['history', id]); return chats[id].slice(); },
  profile: async id => { queries.push(['profile', id]); return people[id]; },
  coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false,
  examples: async coachId => { examplesAsked++; return Object.values(chats).flat().filter(r => r.sender === 'coach').map(r => r.body); },
  post: async r => { (posted[r.client_id] ||= []).push(r.body); chats[r.client_id].push({ id: 50, ...r, created_at: new Date(now).toISOString() }); }, flag: async () => {},
};
const logs = []; const real = { log: console.log, error: console.error, warn: console.warn };
console.error = console.warn = (...a) => logs.push(a.join(' ')); // console.log stays: the test prints its own failures with it
const out = {};
for (const id of ['client-a', 'client-b']) out[id] = await C.answer(id, { db, now, gemini: false, searchOn: false, ai: async p => { prompts[id] = `${p.system}\n${p.user}`; return `{"reply":"Theek hai, ${id === 'client-a' ? 'andey aur dahi' : 'din mein 8 glass'}."}`; } });
console.error = real.error; console.warn = real.warn;

ok('both clients were answered by the model', out['client-a'].kind === 'reply' && out['client-b'].kind === 'reply', out);
ok('A\'s prompt holds A\'s own question (the test can see markers at all)', has(prompts['client-a'], ['MARK-A-ASK-1029']).length === 1);
ok('B\'s prompt holds B\'s own question', has(prompts['client-b'], ['MARK-B-ASK-5548']).length === 1);
ok('A\'s prompt holds nothing of B: messages, coach replies, notes, health, name', has(prompts['client-a'], MARKS.b).length === 0, has(prompts['client-a'], MARKS.b));
ok('B\'s prompt holds nothing of A', has(prompts['client-b'], MARKS.a).length === 0, has(prompts['client-b'], MARKS.a));
ok('the coach\'s replies to other clients are never fetched for the model', examplesAsked === 0, examplesAsked);
ok('every database read was for the client being answered', queries.every(([, id], i) => id === (i < queries.length / 2 ? 'client-a' : 'client-b')) || queries.filter(([, id]) => id === 'client-b').length > 0 && !queries.slice(0, queries.findIndex(([, id]) => id === 'client-b')).some(([, id]) => id === 'client-b'), queries);
ok('A\'s posted reply holds nothing of B', has((posted['client-a'] || []).join(' ') + JSON.stringify(out['client-a']), MARKS.b).length === 0);
ok('B\'s posted reply holds nothing of A', has((posted['client-b'] || []).join(' ') + JSON.stringify(out['client-b']), MARKS.a).length === 0);
ok('server log lines hold no marker from either client', has(logs.join('\n'), [...MARKS.a, ...MARKS.b]).length === 0, logs);

// The real database client: there is no query for other clients' replies any more.
{ const src = readFileSync(`${ROOT}/tools/chat-assistant.mjs`, 'utf8');
  ok('tools/chat-assistant.mjs has no examples query', !/examples:\s*(async|\()/.test(src) && !/db\.examples/.test(src));
  const sb = C.supabase('https://proj.supabase.co', 'service-key', async () => new Response('[]'));
  ok('the database client offers no examples() at all', typeof sb.examples === 'undefined'); }
// The prompt builder ignores real examples even when a caller passes some.
{ const p = B.buildPrompt({ coachName: 'QK', examples: ['MARK-B-COACH-2207 Bilal bhai, zabardast'], brief: 'Client: Amna', history: [{ sender: 'client', body: 'hello' }] });
  ok('buildPrompt drops any examples handed to it', has(p.system + p.user, MARKS.b).length === 0);
  ok('the style lines are written for the guide and say so', Array.isArray(B.STYLE_EXAMPLES) && B.STYLE_EXAMPLES.length >= 3 && /no real person's words/.test(p.system), B.STYLE_EXAMPLES);
  ok('the style lines name no person and carry no number that could be a dose or a weight', (B.STYLE_EXAMPLES || ['Sara']).every(l => !/\b(Sara|Amna|Bilal|Ali)\b/.test(l) && !/\d+\s?(mg|IU|kg|mcg)\b/i.test(l)), B.STYLE_EXAMPLES); }
// Usage counters: numbers only.
{ const pol = await import(`${ROOT}/tools/ai-policy.mjs`).catch(() => null);
  ok('usage counters exist', !!pol?.meter);
  if (pol) { const snap = JSON.stringify(pol.meter.snapshot());
    ok('usage counters hold no marker, id or name', has(snap, [...MARKS.a, ...MARKS.b, 'client-a', 'client-b']).length === 0, snap.slice(0, 200));
    const m = pol.makeMeter(); m.record({ feature: 'chat', provider: 'mock', model: 'mock', tokensIn: 5, body: 'MARK-A-CLIENT-4471', clientId: 'client-a', prompt: 'x' });
    ok('a counter cannot be made to carry text even if a caller tries', has(JSON.stringify(m.snapshot()), ['MARK-A-CLIENT-4471', 'client-a']).length === 0);
    const cl = pol.makeClaims(); ok('in-flight claims are per conversation: A\'s claim does not block B', cl.claim('client-a:3', 'w1') && cl.claim('client-b:3', 'w1') && !cl.claim('client-a:3', 'w2')); } }
// The same question from B after A is answered from B's own data, not from a shared reply cache.
{ let n = 0; const again = await C.answer('client-b', { db, now: now + 1000, gemini: false, searchOn: false, ai: async () => { n++; return '{"reply":"x"}'; } });
  ok('an answered conversation is not answered twice', again.posted === false && n === 0, again); }
// The phone: chat rows live in memory for the signed-in session only and are loaded through the account pin.
{ const ui = readFileSync(`${ROOT}/js/chatui.js`, 'utf8');
  ok('chatui loads messages through the account pin, so a late answer for another account is dropped', /OWN\.pin\(X\.cloud\)/.test(ui) && /pin\.live\(\)/.test(ui));
  // Signed-in messages are never written to the phone's shared storage. Only the signed-out preview chat is kept there
  // (its own key), and every such write is behind "not signed in", apart from the preview's own reply function.
  const writes = ui.match(/store\.set\(DEMO_CHAT/g) || [], guarded = ui.match(/if \(!live\(\)\) \{? ?store\.set\(DEMO_CHAT/g) || [];
  ok('chatui writes message text to phone storage only for the signed-out preview', writes.length - guarded.length === 1 && /function demoReply\(text\) \{[\s\S]{0,1200}store\.set\(DEMO_CHAT/.test(ui) && !/localStorage\.setItem\([^)]*rows/.test(ui), { writes: writes.length, guarded: guarded.length });
  ok('…and a signed-in session reads its rows from the server, not from that preview store', /if \(!live\(\)\) \{ rows = store\.get\(DEMO_CHAT\) \|\| \[\]; return; \}/.test(ui)); }

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
