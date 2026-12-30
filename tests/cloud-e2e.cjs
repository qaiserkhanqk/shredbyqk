// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// End-to-end: client connects to a coach, sets sync, the coach sees them and sends a cheer, the client hears it.
// Runs the real app and dashboard in Chromium against a fake Supabase (in memory), so no account is needed.
// Run: node tests/cloud-e2e.cjs
const { chromium } = require('playwright');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// Fake Supabase: the auth endpoints and the handful of REST calls the app makes, with the same privacy rules.
const DB = { users: {}, profiles: {}, sessions: [], events: [], checkins: [], messages: [], food_days: [], places: [], chats: [], off: [] };
const COACH = 'coach-1'; DB.profiles[COACH] = { id: COACH, role: 'coach', name: 'QK', invite_code: 'QKTEST' };
let tokenN = 0; const tokens = {}, calls = []; // calls: every request the app makes to the server, in order
function fakeSupabase(route) {
  const req = route.request(), u = new URL(req.url()); if (req.method() !== 'OPTIONS') calls.push({ what: `${req.method()} ${u.pathname}`, asks: [...u.searchParams.keys()].join(), sent: req.postData() || '', as: tokens[(req.headers().authorization || '').replace('Bearer ', '')] || '' }); const body = req.postData() ? JSON.parse(req.postData()) : null;
  const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data == null ? '' : JSON.stringify(data) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  const p = u.pathname;
  if (p === '/auth/v1/otp') return json(200, {});
  if (p === '/auth/v1/verify') {
    if (body.token !== '123456') return json(403, { msg: 'Token has expired or is invalid' });
    const id = body.email === 'qk@coach.com' ? COACH : DB.users[body.email] ||= 'client-' + Object.keys(DB.users).length;
    DB.profiles[id] ||= { id, role: 'client', name: body.email.split('@')[0] };
    const t = 'T' + ++tokenN; tokens[t] = id;
    return json(200, { access_token: t, refresh_token: 'R' + tokenN, expires_in: 3600, user: { id, email: body.email } });
  }
  const uid = tokens[(req.headers().authorization || '').replace('Bearer ', '')];
  if (!uid) return json(401, { message: 'JWT expired' });
  const q = k => u.searchParams.get(k) || '';
  const inList = k => (q(k).match(/^in\.\((.*)\)$/) || [, ''])[1].split(',').filter(Boolean);
  const mine = cid => cid === uid || DB.profiles[cid]?.coach_id === uid;
  if (p === '/rest/v1/rpc/join_coach') { const c = Object.values(DB.profiles).find(x => x.invite_code === body.code.toUpperCase()); if (!c) return json(200, null); if (false) return json(400, { message: 'No coach with that code' }); DB.profiles[uid].coach_id = c.id; return json(200, c.name); }
  if (p === '/rest/v1/profiles' && req.method() === 'GET') { if (q('id')) return json(200, [DB.profiles[q('id').slice(3)]].filter(x => x && (x.id === uid || x.coach_id === uid))); return json(200, Object.values(DB.profiles).filter(x => x.coach_id === uid)); }
  if (p === '/rest/v1/profiles' && req.method() === 'PATCH') { const { role, invite_code, coach_id, ...ok } = body; Object.assign(DB.profiles[uid], ok); return json(204); }
  for (const t of ['sessions', 'events', 'checkins', 'food_days', 'places']) if (p === '/rest/v1/' + t) {
    if (req.method() === 'POST') { for (const r of [].concat(body)) { if ((r.client_id || uid) !== uid) return json(403, { message: 'RLS' }); const row = { ...r, client_id: uid, at: r.at || new Date().toISOString() }; const i = DB[t].findIndex(x => x.client_id === uid && x.at === row.at && x.ex === row.ex); i >= 0 ? (DB[t][i] = row) : DB[t].push(row); } return json(201); }
    return json(200, DB[t].filter(r => inList('client_id').includes(r.client_id) && mine(r.client_id)));
  }
  if (p === '/rest/v1/messages') {
    if (req.method() === 'POST') { if (body.coach_id !== uid || DB.profiles[body.client_id]?.coach_id !== uid) return json(403, { message: 'RLS' }); DB.messages.push({ id: DB.messages.length + 1, ...body, created_at: new Date().toISOString(), read_at: null, delivered_at: null }); return json(201); }
    // 19 Dec 2026: the app now sends delivered_at (received) and, later, read_at (the member marked it read).
    if (req.method() === 'PATCH') { for (const id of inList('id')) { const m = DB.messages.find(x => x.id === +id && x.client_id === uid); if (m) for (const k of ['read_at', 'delivered_at']) if (k in body && !m[k]) m[k] = body[k]; } return json(204); }
    if (q('client_id')) return json(200, DB.messages.filter(m => m.client_id === uid && !m.read_at));
    return json(200, DB.messages.filter(m => m.coach_id === uid));
  }
  // Chat, with the same rules as supabase/schema.sql (tests/rls.sql checks the real ones).
  if (p === '/rest/v1/chats') {
    if (req.method() === 'POST') {
      const me = DB.profiles[uid], ok = body.sender === 'client' ? body.client_id === uid && body.coach_id === me.coach_id : body.sender === 'coach' && body.coach_id === uid && DB.profiles[body.client_id]?.coach_id === uid;
      if (!ok) return json(403, { message: 'RLS' });
      DB.chats.push({ id: DB.chats.length + 1, ...body, flagged: null, handled_at: null, read_at: null, seen_by_coach_at: null, created_at: new Date().toISOString() }); return json(201);
    }
    if (req.method() === 'PATCH') { for (const id of inList('id')) { const m = DB.chats.find(x => x.id === +id && mine(x.client_id)); if (m) Object.assign(m, body); } return json(204); }
    const ids = q('client_id').startsWith('eq.') ? [q('client_id').slice(3)] : inList('client_id');
    let rows = DB.chats.filter(r => ids.includes(r.client_id) && mine(r.client_id));
    return json(200, q('order').endsWith('desc') ? [...rows].reverse() : rows);
  }
  if (p === '/rest/v1/assistant_off') {
    if (req.method() === 'POST') { for (const r of [].concat(body)) if (r.coach_id === uid && DB.profiles[r.client_id]?.coach_id === uid) DB.off.push(r); return json(201); }
    if (req.method() === 'DELETE') { DB.off = DB.off.filter(r => r.client_id !== q('client_id').slice(3)); return json(204); }
    return json(200, DB.off.filter(r => r.coach_id === uid));
  }
  return json(404, { message: 'not faked: ' + p });
}

(async () => {
  // 22 Dec 2026: was chromium.launch(). Since the short sign-up shipped ON (21 Dec) this file stopped at the sign-up
  // (#obBodySkip never shown), before any sync step. launch() from ./browser.cjs keeps the full sign-up for files
  // that walk it, as every other browser test does; nothing else here changes.
  const b = await require('./browser.cjs').launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  // Home folds its lower cards (the Message QK card among them) since the 2026-12 redesign: open the folds.
  await ctx.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await ctx.route('https://fake.supabase.co/**', fakeSupabase);
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    // Point the app at the fake server.
    // The real settings file with the fake server's address filled in, so a new export there (PUSH, CHAT, MEDIA…)
    // can't break this test again (it did on 2026-12: the old hand-written stub had no MEDIA and the app never started).
    if (p === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(ROOT, 'js/cloud-config.js'), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
      if (body === src) throw new Error('cloud-config.js changed shape: update this stub');
      return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const errs = [];
  // Client: sign up, log two sets (injected), connect to the coach.
  const c = await ctx.newPage(); c.on('pageerror', e => errs.push('client: ' + e.message));
  await c.goto('https://shred.local/');
  await signUp(c, { goal: 'lose', name: 'Sara' }); /* complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper */
  await c.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const now = Date.now(); S.sessions = [0, 1].map(i => ({ at: now - 3600e3 + i * 6e4, ex: 'squat', name: 'Back Squat', reps: 8, good: 8 - i, kg: 60 })); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await c.reload(); await c.waitForTimeout(400);
  await c.click('#meBtn'); await c.click('#coachLink summary');
  check('client: "Your coach" card appears when the server is set up', await c.isVisible('#clEmail'));
  await c.fill('#clEmail', 'sara@example.com'); await c.click('#clSend'); await c.waitForTimeout(300);
  await c.fill('#clCode', '123456'); await c.click('#clVerify');
  // 29 Dec 2026, on purpose: since 26 Dec (audit E09) entries from before this visit are asked about before anyone is signed in. Hers are.
  await c.waitForSelector('#clAsk [data-ask=mine]', { state: 'visible', timeout: 5000 }).catch(() => {}); check('client: asked whether the entries already here are hers', await c.isVisible('#clAsk [data-ask=mine]'));
  // 29 Dec 2026: while the question is open nothing about her may leave the phone. Two calls are fine: asking for the
  // code, and reading the restaurant menus shared with everyone (js/sync.js sharedPlaces), unsigned, with nothing sent but a date.
  const okCall = x => x.what === 'POST /auth/v1/otp' || (x.what === 'GET /rest/v1/shared_places' && !x.sent && !x.as && /^select,order,limit(,updated_at)?$/.test(x.asks));
  await c.waitForTimeout(2000); check('client: nothing is sent before she answers', calls.length > 0 && calls.every(okCall) && !DB.sessions.length && !DB.events.length && !DB.checkins.length && !DB.food_days.length && !DB.places.length, JSON.stringify(calls));
  await c.click('#clAsk [data-ask=mine]'); await c.waitForSelector('#clInvite', { state: 'visible', timeout: 5000 }).catch(() => {});
  check('client: email code accepted, asks for the invite code', await c.isVisible('#clInvite'));
  await c.fill('#clInvite', 'nope'); await c.click('#clJoin'); await c.waitForTimeout(300);
  check('client: wrong invite code explained', /didn't match/.test(await c.textContent('#toast')));
  await c.fill('#clInvite', 'qktest'); await c.click('#clJoin'); await c.waitForTimeout(1500);
  check('client: connected to the coach', /Connected to QK/.test(await c.textContent('#clStatus')), await c.textContent('#clStatus'));
  check('server: the sets arrived (numbers only)', DB.sessions.length === 2 && DB.sessions.every(r => r.client_id === 'client-0' && r.kg === 60 && !('video' in r)), JSON.stringify(DB.sessions[0] || {}));
  // The short sign-up picks the programme from the goal, so read which one this client got instead of naming one.
  const prog = await c.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return S.program ? { id: S.program.id } : null; });
  check('server: profile has the program, app open logged', !!prog?.id && DB.profiles['client-0'].program?.id === prog.id && DB.events.length >= 1, JSON.stringify({ prog, sent: DB.profiles['client-0'].program, events: DB.events.length }));

  // Coach: sign in on the dashboard, sees Sara, sends a cheer.
  const k = await ctx.newPage(); k.on('pageerror', e => errs.push('coach: ' + e.message));
  await k.setViewportSize({ width: 1200, height: 900 });
  await k.goto('https://shred.local/coach.html'); await k.waitForTimeout(300);
  check('coach: asks to sign in', await k.isVisible('#cdEmail'));
  await k.fill('#cdEmail', 'qk@coach.com'); await k.click('#cdSend'); await k.waitForTimeout(200);
  await k.fill('#cdCode', '123456'); await k.click('#cdVerify'); await k.waitForTimeout(800);
  check('coach: invite code shown', /QKTEST/.test(await k.textContent('#cdMe')));
  // 19 Dec 2026 (follow-up Phase 7): the row says "last update" (data received), not "seen": a sync is not an app open.
  check('coach: sees the client, trained today, on track', /Sara|sara/i.test(await k.textContent('#cdList')) && /last update today/.test(await k.textContent('#cdList')), (await k.textContent('#cdList')).replace(/\s+/g, ' '));
  await k.click('[data-client=client-0]'); await k.waitForTimeout(200);
  { const d = (await k.textContent('#cdDetail')).replace(/\s+/g, ' ');
    check('coach: client detail shows program and sets', / · month 1/.test(d) && /Sets this week\s*2/.test(d), d.slice(0, 400)); }
  await k.fill('#cdText', 'Huge first session, Sara!'); await k.click('#cdSendMsg'); await k.waitForTimeout(300);
  check('server: the cheer was stored for Sara', DB.messages.length === 1 && DB.messages[0].client_id === 'client-0');

  // Client opens the app again: the message pops up.
  // 19 Dec 2026 (follow-up brief Phase 4): changed deliberately. Was: QK read the text aloud and the server got read_at
  // straight after the fetch. Now the text pops up (read aloud only if the member chose it), the server is told
  // "delivered", and read_at comes only when Sara presses "Mark as read" (tests/coach-msgs.cjs covers the edge cases).
  await c.reload(); await c.waitForTimeout(3000);
  check('client: the coach\'s message pops up', /QK: Huge first session, Sara!/.test(await c.textContent('#toast')), await c.textContent('#toast'));
  check('server: delivered, not marked read on fetch', !!DB.messages[0].delivered_at && !DB.messages[0].read_at, JSON.stringify(DB.messages[0]));
  await k.reload(); await k.waitForTimeout(800); await k.click('[data-client=client-0]'); await k.waitForTimeout(200);
  check('coach: says Delivered, not Read', /Delivered, not read yet/.test(await k.textContent('#cdDetail')) && !/· Read\b/.test(await k.textContent('#cdDetail')), (await k.textContent('.cd-sent').catch(() => '')));
  await c.click('#meBtn'); if (!(await c.evaluate(() => document.getElementById('coachLink').open))) await c.click('#coachLink summary');
  await c.click('#clInbox [data-ciread]'); await c.waitForTimeout(500);
  check('server: read receipt after Sara marked it read', !!DB.messages[0].read_at);
  await k.reload(); await k.waitForTimeout(800); await k.click('[data-client=client-0]'); await k.waitForTimeout(200);
  check('coach: now says Read', /· Read/.test(await k.textContent('.cd-sent')), await k.textContent('.cd-sent'));
  // Chat: Sara messages QK; Muhammad (tools/chat-assistant.mjs, with a stand-in model) answers from her profile.
  const { answer } = await import('../tools/chat-assistant.mjs');
  const db = {
    history: async id => DB.chats.filter(r => r.client_id === id).slice(-30), profile: async id => DB.profiles[id], coach: async id => DB.profiles[id],
    paused: async id => DB.off.some(r => r.client_id === id), examples: async () => [DB.messages[0]?.body].filter(Boolean),
    post: async row => { DB.chats.push({ id: DB.chats.length + 1, ...row, created_at: new Date().toISOString() }); },
    flag: async (ids, reason) => ids.forEach(i => (DB.chats.find(r => r.id === i).flagged = reason)),
  };
  let prompt = null;
  const ai = async p => { prompt = p; return '{"reply":"Sara, 2 ande nashte mein aur daal ki ek katori lunch pe: protein pura.","handover":false}'; };
  await c.click('.tabs [data-tab=today]'); await c.waitForTimeout(200);
  // The Today card went on 2026-11-30 (js/chatui.js renderCard): the floating chat button opens the chat from every screen.
  // 19 Dec 2026 (journey brief §2 step 5): Muhammad is reached from Talk to Muhammad; the floating button is retired.
  check('client: Talk to Muhammad is on Today once connected', await c.isVisible('#talkBtn'));
  await c.click('#talkBtn'); await c.waitForTimeout(400); await c.click('#talkAssistant [data-talk-chat]'); /* Everyday questions (food, protein, today's workout) are answered on the phone now (js/chatui.js send); this one only QK can answer, so it goes to the server. */ await c.fill('#chatText', 'QK bhai, aap ka gym Dubai mein kis jagah hai?'); await c.click('#chatForm .cta'); await c.waitForTimeout(500);
  check('server: the message is stored for QK', DB.chats.length === 1 && DB.chats[0].sender === 'client' && DB.chats[0].coach_id === COACH);
  if (DB.profiles['client-0'] && DB.profiles['client-0'].age == null) DB.profiles['client-0'].age = 28; // the AI is adults only and needs a known age (13 Dec 2026 review, mind.md M03)
  // 25 Dec 2026 (Brief 01 section 2, deliberate test change): the server now needs the member's own saved AI consent
  // before any message goes to a model, so the fake profile carries it, as a real one does after she agrees in the app.
  if (DB.profiles['client-0'] && DB.profiles['client-0'].ai_chat_ok !== true) DB.profiles['client-0'].ai_chat_ok = true;
  check('Muhammad answers', (await answer('client-0', { db, ai })).kind === 'reply');
  // 25 Dec 2026 (Brief 01 section 2, deliberate test change): this used to assert that QK's private messages to OTHER
  // clients were pasted into the prompt as "QK's own words". That was the leak the brief asked to close, so the check is
  // now the opposite: her own profile is there, and nobody else's coach message is.
  check('Muhammad knew her profile, and no other client\'s coach message is in the prompt', !!prompt && /Name: sara/i.test(prompt.system) && !/Huge first session/.test(prompt.system), prompt ? prompt.system.slice(0, 300) : 'no prompt');
  await c.waitForTimeout(3500);
  check('client: the reply appears by itself, signed Muhammad', /Muhammad\s*Sara, 2 ande/.test(await c.textContent('#chatThread')), (await c.textContent('#chatThread')).slice(-120));
  await c.fill('#chatText', 'kamar mein dard hai'); await c.click('#chatForm .cta'); await c.waitForTimeout(500);
  check('back pain → handed to QK', (await answer('client-0', { db, ai })).kind === 'handover' && DB.chats.find(r => r.body === 'kamar mein dard hai').flagged === 'Pain or injury');
  await c.waitForTimeout(3500);
  check('client: told to contact QK directly, no promised reply', /QK se seedha rabta karein/.test(await c.textContent('#chatThread')), (await c.textContent('#chatThread')).slice(-400));
  await c.click('#chatClose');
  // QK: the dashboard shows it needs him; he replies, it's handled, Sara sees it.
  await k.reload(); await k.waitForTimeout(1000);
  check('coach: inbox says it needs you', /1 needs you/.test(await k.textContent('#ccCount')) && /Pain or injury/.test(await k.textContent('#ccInbox')));
  await k.click('#ccInbox .cc-row'); await k.waitForTimeout(300);
  check('coach: opening it marks Sara\'s messages seen', DB.chats.filter(r => r.sender === 'client').every(r => r.seen_by_coach_at));
  await k.fill('#ccReply', 'Sara, aaj rest karo, kal call karte hain.'); await k.click('#ccSend'); await k.waitForTimeout(400);
  check('server: QK\'s reply stored, the flag handled', DB.chats.some(r => r.sender === 'coach' && /aaj rest karo/.test(r.body)) && !!DB.chats.find(r => r.flagged).handled_at);
  check('Muhammad stays quiet while QK is chatting', (await answer('client-0', { db: { ...db, history: async () => [...DB.chats, { id: 99, sender: 'client', body: 'ok thanks', created_at: new Date().toISOString() }] }, ai })).why === 'QK is chatting');
  await k.click('#ccOff'); await k.waitForTimeout(300);
  check('coach: Muhammad switched off for Sara', DB.off.length === 1 && DB.off[0].client_id === 'client-0');
  await c.click('#talkBtn'); await c.waitForTimeout(400); await c.click('#talkAssistant [data-talk-chat]'); await c.waitForTimeout(600); // via Talk to Muhammad
  check('client: sees QK\'s own reply', /QK\s*Sara, aaj rest karo/.test(await c.textContent('#chatThread')));
  check('client: replies marked read', DB.chats.filter(r => r.sender !== 'client').every(r => r.read_at));
  check('no JavaScript errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'cloud e2e: ALL PASS'); process.exit(fails ? 1 : 0);
})();
