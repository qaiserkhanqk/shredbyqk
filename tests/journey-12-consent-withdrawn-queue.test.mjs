// Journey 12 (docs/founder/2026-12-23/acceptance-journeys.md): consent withdrawn during a queued request.
// One synthetic adult member ("acct-m") on one phone, walked through the real modules with a pretend network that
// records every call: a food photo waiting for its retry, food words waiting for the food AI, a chat message waiting
// for Muhammad's AI, a voice note waiting offline, a usage upload in flight, a board removal, and her cycle research
// permission. Each part has the success path (consent unchanged: sent once) and the refusal path (consent withdrawn
// while it waits: dropped, nothing sent afterwards). No browser, no real network.
// Checks whose name starts with GAP: are things the journey requires that the code does not do today. They fail on purpose.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-12-consent-withdrawn-queue.test.mjs
//      and the same with TZ=Asia/Karachi.
import fs from 'node:fs';

/* ---- A stand-in for the page (the chat screen needs one), device storage, and a network that only records ---- */
const mkEl = () => { const t = { value: '', hidden: false, innerHTML: '', textContent: '', checked: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } };
  return new Proxy(t, { get(o, k) { if (k in o) return o[k]; if (k === 'querySelector' || k === 'closest') return () => null; if (k === 'querySelectorAll') return () => []; return () => {}; }, set(o, k, v) { o[k] = v; return true; } }); };
const els = new Map();
globalThis.document = { querySelector: q => { if (q === '#chatFab' || q === '#chatSheet .chat-sheet') return null; if (!els.has(q)) els.set(q, mkEl()); return els.get(q); },
  getElementById: id => globalThis.document.querySelector('#' + id), querySelectorAll: () => [], addEventListener() {}, body: mkEl() };
const lsData = new Map();
const ls = { getItem: k => (lsData.has(k) ? lsData.get(k) : null), setItem: (k, v) => { lsData.set(k, String(v)); }, removeItem: k => { lsData.delete(k); }, key: i => [...lsData.keys()][i] ?? null, get length() { return lsData.size; } };
Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
const net = [];                 // every network call any module makes: { url, method, body }
let respond = () => ({ status: 200, json: {} });
const reply = ({ status = 200, json = {}, retryAfter = null } = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => json, headers: { get: h => (/retry-after/i.test(h) ? retryAfter : null) } });
globalThis.fetch = async (url, o = {}) => { const call = { url: String(url), method: o.method || 'GET', body: typeof o.body === 'string' ? o.body : '' }; net.push(call); return reply(await respond(call)); };

const AG = await import('../js/aigate.js');
const FC = await import('../js/foodcloud.js');
const FP = await import('../js/foodphoto.js');
const OWN = await import('../js/owner.js');
const V = await import('../js/voice-note.js');
const U = await import('../js/usage.js');
const CR = await import('../js/comprules.js');
const M = await import('../js/cycle/model.js');
const ST = await import('../js/cycle/store.js');
const { addDays } = await import('../js/cycle/dates.js');
const { estimateNext } = await import('../js/cycle/predict.js');
const { readFlags, forPerson, researchState, RESEARCH_FLAGS } = await import('../js/cycle/flags.js');
const { premenstrualPatterns, premenstrualNow } = await import('../js/cycle/premenstrual.js');
const { dueNow, addReminder } = await import('../js/cycle/reminders.js');
const CFG = await import('../js/cloud-config.js');
const CHAT = await import('../js/chatui.js');

let pass = 0, fail = 0, gaps = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; if (!c && /^GAP:/.test(n)) gaps++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 500)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
const gate = () => { let open; const p = new Promise(r => { open = r; }); return { p, open }; };
const outcome = p => p.then(v => ({ ok: true, v }), e => ({ ok: false, e }));
const noonOn = d => new Date(2026, 11, d, 12).getTime(); // local time, so Dubai and Karachi agree

const ME = 'acct-m';
let signedIn = ME, profile = { age: 31, ageSetAt: noonOn(1) };
AG.setAgeSource(() => profile);
FC.FOODCLOUD_CONFIG.getUid = () => signedIn;
const PHOTO_URL = 'https://food-ai.test/food-vision', VOICE_URL = 'https://food-ai.test/food-voice-parse', CHAT_URL = 'https://chat-ai.test/chat';
const consentRec = () => JSON.parse(lsData.get(FC.CLOUD_FOOD_KEY) || 'null');
const to = url => net.filter(c => c.url === url).length;

/* ================= 1. A food photo waiting for its retry ================= */
ok('she is an adult, so the food AI may be asked at all', AG.aiAllowed() === true);
ok('before she is asked, her food AI consent is unconfirmed', FC.cloudFoodState(ls, ME).unconfirmed === true);
const asked = [];
ok('she says yes once to the food AI wording', FC.askCloudConsent({ ls, ask: t => { asked.push(t); return true; }, uid: ME }) === true && asked.length === 1 && asked[0].includes(FC.CLOUD_FOOD_CONSENT));
ok('expected write: her yes is kept for her account with its time', consentRec()?.by?.[ME]?.at > 0 && !consentRec().by[ME].off && FC.cloudFoodState(ls, ME).consented, consentRec());

// Success path: the server is busy, the photo waits, consent is unchanged, it is sent again once and answered.
{ let n = 0; respond = () => (++n === 1 ? { status: 503, retryAfter: '1' } : { status: 200, json: { samples: [] } });
  const before = net.length, waits = [];
  const r = await outcome(FP._postBusyAware(PHOTO_URL, { image: 'data:synthetic' }, { wait: async ms => { waits.push(ms); } }));
  ok('success path: busy server, consent unchanged → the photo is sent again once and answered', r.ok && r.v.ok === true && net.length - before === 2 && waits.length === 1, { r: r.ok, calls: net.length - before });
}
// Refusal path: she switches the food AI off while the photo waits for its retry.
{ respond = () => ({ status: 503, retryAfter: '1' });
  const before = net.length; let after = null;
  const r = await outcome(FP._postBusyAware(PHOTO_URL, { image: 'data:synthetic' }, { wait: async () => { FC.setCloudFood(false, ls, ME); after = net.length; } }));
  ok('refusal path: she switches the food AI off while the photo waits → the retry is never sent', !r.ok && net.length === after && net.length - before === 1, { calls: net.length - before });
  ok('the waiting photo ends quietly (a stale result, not an error shown as a failure)', !r.ok && FP.isStale(r.e), String(r.e?.message));
  ok('expected write: her "no" is kept for her account with its time', consentRec().by[ME].off === true && consentRec().by[ME].at > 0 && FC.cloudFoodState(ls, ME).off === true, consentRec());
}
// After the withdrawal: a new photo, and a new request for words, never leave the phone.
{ respond = () => ({ status: 200, json: { samples: [] } });
  const before = net.length;
  const r = await outcome(FP._postBusyAware(PHOTO_URL, { image: 'data:synthetic' }));
  ok('after withdrawal a new photo is refused before anything is sent', !r.ok && r.e.message === 'no-consent' && net.length === before, String(r.e?.message));
  ok('she is not asked again by a photo while it is off', FP.aiConsent(ls, () => { throw new Error('asked'); }, ME) === false);
}
// She turns it back on and agrees again (a new yes): then withdraws while a request is in the air.
FC.setCloudFood(true, ls, ME);
ok('turning the switch on again does not count as a yes by itself', FC.cloudFoodState(ls, ME).consented === false);
FC.askCloudConsent({ ls, ask: () => true, uid: ME });
{ const g = gate(); respond = async () => { await g.p; return { status: 200, json: { samples: [{ dish: 'synthetic' }] } }; };
  const before = net.length, run = outcome(FP._postBusyAware(PHOTO_URL, { image: 'data:synthetic' }));
  await tick(); FC.setCloudFood(false, ls, ME); g.open();
  const r = await run;
  ok('withdrawn while the photo is in the air → the answer is not handed back to the app', !r.ok && FP.isStale(r.e) && net.length - before === 1, { ok: r.ok });
}
FC.setCloudFood(true, ls, ME); FC.askCloudConsent({ ls, ask: () => true, uid: ME });
{ respond = () => ({ status: 503, retryAfter: '1' });
  const before = net.length;
  const r = await outcome(FP._postBusyAware(PHOTO_URL, { image: 'data:synthetic' }, { wait: async () => { signedIn = null; } }));
  ok('signed out while the photo waits → the retry is never sent', !r.ok && FP.isStale(r.e) && net.length - before === 1);
  signedIn = ME;
}
{ respond = () => ({ status: 503, retryAfter: '1' });
  const before = net.length;
  const r = await outcome(FP._postBusyAware(PHOTO_URL, { image: 'data:synthetic' }, { wait: async () => { profile = { age: null }; } }));
  ok('age no longer known while the photo waits → the retry is never sent', !r.ok && FP.isStale(r.e) && net.length - before === 1);
  profile = { age: 31, ageSetAt: noonOn(1) };
}
ok('the photo and menu readers all go through the same account-and-consent check (source check)', (read('js/foodphoto.js').match(/photoPin\(\)/g) || []).length >= 4 && !/[^.\w]fetch\(/.test(read('js/foodphoto.js').replace(/\/\/.*$/gm, '').replace(/p\.fetch\(\)|pin\.fetch\(\)/g, '')), (read('js/foodphoto.js').replace(/\/\/.*$/gm, '').match(/[^.\w]fetch\([^)]*\)/g) || []).slice(0, 4));

/* ================= 2. Spoken food words waiting for the food AI ================= */
const lookup = ref => (ref.t === 'dish' && ref.id === 'synthetic-dal' ? { name: 'Synthetic dal', food: { cooked: 250 } } : null);
const serverItems = { items: [{ id: 'dish:synthetic-dal', quantity: 1, unit: 'serving', confidence: 0.9 }] };
const words = extra => FC.voiceFallback({ transcript: 'one bowl of dal', local: { items: [], unknown: ['dal'] }, search: () => [], lookup, ls, ask: () => true, online: true, endpoint: VOICE_URL, ...extra });
{ respond = () => ({ status: 200, json: serverItems });
  const before = net.length, got = await words();
  ok('success path: with consent the words are sent once and the answer is used', got?.length === 1 && got[0].cloud === true && net.length - before === 1 && net.at(-1).url === VOICE_URL, got);
  ok('only words go, never audio or her account id', (b => !!b && Object.keys(b).sort().join() === 'shortlist,text' && !net.at(-1).body.includes(ME))(JSON.parse(net.at(-1).body || 'null')), net.at(-1).body);
}
{ const g = gate(); respond = async () => { await g.p; return { status: 200, json: serverItems }; };
  const before = net.length, run = words();
  await tick(); FC.setCloudFood(false, ls, ME); g.open();
  ok('withdrawn while the words are in the air → the answer is dropped, the phone carries on by itself', (await run) === null && net.length - before === 1);
}
{ respond = () => ({ status: 200, json: serverItems });
  const before = net.length, got = await words({ ask: () => { throw new Error('asked again'); } });
  ok('after withdrawal the words never leave the phone, and she is not asked again', got === null && net.length === before);
}

/* ================= 3. A chat message waiting for Muhammad's AI ================= */
const S = { profile: { age: 31 }, prefs: {}, ownerUid: ME, cloud: { session: true, coach: 'Coach Test', coachId: 'coach-test' }, aiChat: { ok: true, at: noonOn(20) } };
const sentToCoach = [], told = [], toasts = []; let persisted = 0, hold = null;
const cloud = { uid: ME, signedIn: true, session: { access_token: 'synthetic-token' }, me: async () => ({ coach_id: 'coach-test' }), chat: async () => [], chatRead: async () => {},
  sendChat: (body, coachId) => { sentToCoach.push({ body, coachId }); return hold ? hold.p : Promise.resolve(); }, updateMe: patch => { told.push(patch); return Promise.resolve(); } };
CHAT.initChat({ cloud, S, persist: () => { persisted++; }, toast: t => toasts.push(t) });
CFG.CHAT.endpoint = CHAT_URL;
// 1 Jan 2027, on purpose: Muhammad now has a written answer for "warm up before squats", so that question never reaches the AI.
const QUESTION = 'which songs suit a slow evening session';
const say = () => { document.querySelector('#chatText').value = QUESTION; document.querySelector('#chatForm').onsubmit({ preventDefault() {} }); };
respond = () => ({ status: 200, json: {} });
{ hold = gate(); const b = net.length, c = sentToCoach.length;
  say(); await tick(20);
  ok('her message goes to her coach first; the AI is not asked before that has arrived', sentToCoach.length - c === 1 && sentToCoach.at(-1).coachId === 'coach-test' && to(CHAT_URL) === 0 && net.length === b, { net: net.slice(b) });
  hold.open(); await tick(20);
  ok('success path: consent unchanged → the AI is asked once, with no message text in the request', to(CHAT_URL) === 1 && net.at(-1).method === 'POST' && net.at(-1).body === '{}', net.slice(b));
}
{ hold = gate(); const b = net.length, c = sentToCoach.length, aiBefore = to(CHAT_URL);
  say(); await tick(20);
  CHAT.setAiChat(false);                      // Profile → Privacy switch, while the message is still on its way
  hold.open(); await tick(20);
  ok('refusal path: she switches AI replies off while the message waits → the AI is never asked', to(CHAT_URL) === aiBefore && net.length === b, net.slice(b));
  ok('her message still reached her coach, once (a person answers instead)', sentToCoach.length - c === 1);
  ok('expected write: her "no" is saved with its time', S.aiChat.ok === false && S.aiChat.at > 0 && persisted > 0, S.aiChat);
  ok('the server is told at once that she said no', told.length === 1 && told[0].ai_chat_ok === false, told);
  ok('nothing was shown as an error', toasts.length === 0, toasts);
}
{ hold = null; const b = net.length;
  say(); await tick(20);
  ok('after withdrawal a new message never asks the AI, and she is not asked the consent question again', net.length === b && S.aiChat.ok === false, net.slice(b));
}
CHAT.setAiChat(true);
{ hold = gate(); const b = net.length;
  say(); await tick(20); cloud.uid = null; cloud.signedIn = false; hold.open(); await tick(20);
  ok('signed out while the message waits → the AI is never asked with her sign-in', net.length === b, net.slice(b));
  cloud.uid = ME; cloud.signedIn = true;
}
{ hold = gate(); const b = net.length;
  say(); await tick(20); profile = { age: 17, ageSetAt: Date.now() }; hold.open(); await tick(20);
  ok('age gate closes while the message waits → the AI is never asked', net.length === b, net.slice(b));
  profile = { age: 31, ageSetAt: noonOn(1) };
}
// The server keeps its own safety net: a job that answers a waiting message within a minute (tools/chat-assistant.mjs).
// A message already delivered to the coach's server when she said no is still waiting there.
let server = null; try { server = await import('../tools/chat-assistant.mjs'); } catch (e) { server = null; ok('the server chat module can be loaded for the check below', false, String(e?.message)); }
if (server) {
  const NOW = noonOn(23), had = process.env.CHAT_AI_CONSENT;
  const rig = () => { const rows = [{ id: 1, sender: 'client', body: QUESTION, created_at: new Date(NOW - 20e3).toISOString() }], prompts = [], posted = [];
    const prof = { id: 'c-synthetic', coach_id: 'coach-test', name: 'Synthetic Member', age: 31, sex: 'female', ai_chat_ok: false };
    const db = { history: async () => rows.slice(), profile: async () => prof, coach: async id => ({ id, name: 'Coach Test', assistant: null }), paused: async () => false, examples: async () => [],
      post: async r => { posted.push(r); rows.push({ id: rows.length + 100, ...r }); }, flag: async () => {} };
    return { prompts, posted, run: () => server.answer(prof.id, { db, ai: async p => { prompts.push(p); return '{"reply":"Synthetic reply.","handover":false}'; }, now: NOW, searchOn: false, gemini: false }) };
  };
  process.env.CHAT_AI_CONSENT = 'required';
  { const r = rig(); await r.run(); ok('server set to require consent: her waiting message is not given to the AI', r.prompts.length === 0, r.prompts.length); }
  delete process.env.CHAT_AI_CONSENT;
  { const r = rig(); await r.run(); ok('GAP: server as shipped (CHAT_AI_CONSENT not set): a message waiting on the server after she said no to AI replies is not given to the AI', r.prompts.length === 0, { promptsSentToAI: r.prompts.length, consentRequired: server.consentRequired() }); }
  if (had === undefined) delete process.env.CHAT_AI_CONSENT; else process.env.CHAT_AI_CONSENT = had;
}
// Her "no" is told to the server once. If that one call fails (she is offline), is it sent again later?
{ const writers = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && /ai_chat_ok\s*:/.test(read('js/' + f)));
  const src = read('js/chatui.js'), line = src.split('\n').find(l => /updateMe\?\.\(\{ ai_chat_ok/.test(l)) || '';
  ok('GAP: a "no" the server did not receive (offline, server error) is kept as pending and sent again (source check)', writers.length > 1 || /pending|retry|again/i.test(line), { writers, line: line.trim().slice(0, 140) });
}

/* ================= 4. A voice note for her coach, waiting offline ================= */
const perm = share => V.permission({ uid: ME, coachId: 'coach-test', share });
const queuedNote = id => { let n = V.create({ id, now: noonOn(22), recipient: 'coach', coachName: 'Coach Test' });
  for (const ev of [{ type: 'type' }, { type: 'edit', text: 'Synthetic note: my knee felt fine today.' }, { type: 'done-typing' }, { type: 'send', permission: perm(true), online: false, now: noonOn(22) }]) n = V.step(n, ev).note;
  return n; };
{ const n = queuedNote('vn-a');
  ok('offline, her note waits in the queue with the permission it was queued under', n.state === 'queued' && n.permStamp === perm(true).stamp && n.queuedAt === noonOn(22), n);
  ok('a waiting note is not on the wire', V.shouldTransmit(n, []) === false);
  const r = V.step(n, { type: 'reconnect', permission: perm(true) });
  ok('success path: sharing unchanged → checked again on reconnect, then sent', r.note.state === 'sending' && r.effects.includes('transmit') && V.shouldTransmit(r.note, []) === true, r);
  const done = V.step(r.note, { type: 'accepted', now: noonOn(23) }).note;
  ok('sent once: the same note id is never sent a second time', done.state === 'sent' && V.shouldTransmit({ ...done, state: 'sending' }, V.sentIds([V.stored(done)])) === false && V.step(done, { type: 'reconnect', permission: perm(true) }).effects.length === 0);
}
{ const n = queuedNote('vn-b');
  const r = V.step(n, { type: 'reconnect', permission: perm(false) });
  ok('refusal path: sharing switched off while it waited → blocked, not sent', r.note.state === 'blocked' && r.note.reason === 'sharing-changed' && !r.effects.includes('transmit') && V.shouldTransmit(r.note, []) === false, r);
  ok('expected write: the queued item\'s new state is saved', r.effects.join() === 'persist' && V.stored(r.note).state === 'blocked' && r.note.permStamp === null);
  ok('her words stay on the phone (nothing of hers is lost)', r.note.transcript === n.transcript && r.note.transcript.length > 0);
  ok('the status says plainly that it was not sent', /not sent|not shared|was not|blocked|sharing/i.test(V.statusLine(r.note) || ''), V.statusLine(r.note));
  const other = V.step(n, { type: 'reconnect', permission: V.permission({ uid: 'acct-other', coachId: 'coach-test', share: true }) });
  ok('another account signed in while it waited → blocked, not sent under that account', other.note.state === 'blocked' && !other.effects.includes('transmit'));
  const coach2 = V.step(n, { type: 'reconnect', permission: V.permission({ uid: ME, coachId: 'coach-other', share: true }) });
  ok('a different coach while it waited → blocked, not sent to the new coach', coach2.note.state === 'blocked' && !coach2.effects.includes('transmit'));
  const del = V.step(r.note, { type: 'delete' });
  ok('she deletes the blocked note → words and recording removed, never sent', del.note.state === 'deleted' && del.note.transcript === '' && del.effects.includes('delete-text') && del.effects.includes('delete-audio') && !del.effects.includes('transmit') && V.step(del.note, { type: 'send-again', permission: perm(true) }).effects.length === 0);
  const again = V.step(r.note, { type: 'send-again', permission: perm(false) });
  ok('"send again" while sharing is still off stays blocked', again.note.state === 'blocked' && !again.effects.includes('transmit'));
}
{ const ui = read('js/voice-note-ui.js');
  ok('the screen re-reads the permission as it is NOW when the connection returns, and sends through the account pin (source check)', /export function retryQueued\(\) \{\s*if \(!X\) return; const p = perm\(\);/.test(ui) && /type: 'reconnect', permission: p/.test(ui) && /const pin = OWN\.pin\(c\)/.test(ui) && /await pin\.cloud\.sendChat\(V\.wireText\(n\), coachId\)/.test(ui));
}
// The account pin under every queued send (js/owner.js): a request is never sent once the session it began in is gone.
{ const reqs = [], c = { uid: ME, req: async (...a) => { reqs.push(a); return 'answer'; } };
  const p1 = OWN.pin(c);
  ok('pin, session unchanged: the request goes once and its answer comes back', (await p1.cloud.req('chats')) === 'answer' && reqs.length === 1);
  const p2 = OWN.pin(c); c.uid = null;
  const r2 = await outcome(p2.cloud.req('chats'));
  ok('pin, signed out before it left: the request is never sent', !r2.ok && OWN.isStale(r2.e) && reqs.length === 1);
  c.uid = ME; const p3 = OWN.pin(c); OWN.bump(); // "Delete all my data"
  const r3 = await outcome(p3.cloud.req('chats'));
  ok('pin, data deleted before it left: the request is never sent', !r3.ok && OWN.isStale(r3.e) && reqs.length === 1);
  const p4 = OWN.pin(c, { also: () => S.aiChat.ok === true }); CHAT.setAiChat(false);
  const r4 = await outcome(p4.fetch()('https://never.test/x'));
  ok('pin with a consent condition: withdrawn before it left → no network call at all', !r4.ok && OWN.isStale(r4.e) && to('https://never.test/x') === 0);
  ok('during(): work for a session that ended resolves to nothing, not an error', (await OWN.during(c, async () => 'late', { also: () => false })) === undefined);
}

/* ================= 5. Usage sharing: an upload in flight when she revokes ================= */
{ const SU = { ownerUid: ME, prefs: {} };
  ok('sharing switched on through setSharing, for her account, with its time', U.setSharing(SU, true, noonOn(20), { uid: ME }) === true && SU.prefs.shareUsageAt === noonOn(20) && SU.measure.share.uid === ME && !!SU.measure.share.epoch);
  U.track(SU, 'board_open', { now: noonOn(21), uid: ME }); U.track(SU, 'home_visit', { now: noonOn(21), uid: ME });
  const rows = U.uploadRows(SU, { uid: ME, now: noonOn(23) });
  ok('success path: closed days from this consent period are ready to upload', rows.length === 2 && rows.every(r => r.client_id === ME && r.epoch === SU.measure.share.epoch && Object.keys(r).sort().join() === 'client_id,count,day,epoch,id,kind,v'), rows);
  const SOK = structuredClone(SU); U.markUploaded(SOK, rows);
  ok('sent once: after the server accepts them nothing is left to send', U.uploadRows(SOK, { uid: ME, now: noonOn(23) }).length === 0);
  // Refusal: the upload is in flight, she revokes, then the server's "accepted" arrives.
  const oldEpoch = SU.measure.share.epoch;
  ok('refusal path: sharing switched off through setSharing', U.setSharing(SU, false) === false && SU.prefs.shareUsage === false && !('shareUsageAt' in SU.prefs) && SU.measure.share === null);
  U.markUploaded(SU, rows);
  ok('an upload already in flight does not bring the period back', SU.measure.share === null && U.consented(SU) === false);
  ok('the queue is dropped: nothing more is ready to upload', U.uploadRows(SU, { uid: ME, now: noonOn(24) }).length === 0 && U.milestoneRows(SU, { uid: ME }).length === 0);
  U.track(SU, 'board_open', { now: noonOn(23), uid: ME });
  ok('counts after the withdrawal stay private to the phone', SU.measure.share === null && U.uploadRows(SU, { uid: ME, now: noonOn(25) }).length === 0);
  U.setSharing(SU, true, noonOn(24), { uid: ME });
  ok('switching on again is a new period: nothing counted before it is uploaded', SU.measure.share.epoch !== oldEpoch && U.uploadRows(SU, { uid: ME, now: noonOn(26) }).length === 0);
  U.setSharing(SU, true, noonOn(20), { uid: ME }); U.accountChanged(SU, 'acct-other');
  ok('another account signing in ends her sharing; it does not pass to them', U.consented(SU) === false && U.uploadRows(SU, { uid: 'acct-other', now: noonOn(26) }).length === 0);
}
// Leaving the board: the removal stays "pending" until the server confirms.
{ const p = {}; CR.setConsent(p, 'named', noonOn(20)); const askedUnder = CR.consentVersion(p);
  CR.setConsent(p, 'private', noonOn(23));
  ok('expected write: leaving takes effect on the phone at once; the server removal is "pending"', CR.consentOf(p).state === 'private' && CR.removalState(p) === 'pending' && p.compConsentAt === noonOn(23), p);
  ok('a server answer to her earlier choice changes nothing', CR.noteRemoval(p, 'confirmed', { asked: askedUnder }) === 'pending');
  ok('a failed removal stays pending (sent again next sync)', CR.noteRemoval(p, 'failed') === 'pending');
  ok('only the server\'s confirmation ends "pending"', CR.noteRemoval(p, 'confirmed', { now: noonOn(24) }) === 'confirmed' && p.compRemovalConfirmedAt === noonOn(24));
}

/* ================= 6. Cycle research permission withdrawn; her diary stays ================= */
const TODAY = '2026-12-23', AT = '2026-12-01T08:00:00.000Z', FAR = '2027-12-31';
function patternPerson() { // five 28-day cycles with strong cravings before each period (as tests/master12-c-cycle.test.mjs)
  const s = M.blankState(ME); M.giveConsent(s, AT);
  for (const c of ['cravings', 'sleep', 'mood']) M.setCategory(s, c, true, { at: AT });
  const starts = [addDays(TODAY, -5 * 28 + 3)]; for (let i = 0; i < 5; i++) starts.push(addDays(starts.at(-1), 28));
  for (const st of starts.filter(d => d <= TODAY)) M.logPeriodStart(s, st, { today: FAR, at: AT });
  for (let i = 0; i + 1 < starts.length; i++) {
    for (let d = 1; d <= 4; d++) { const day = addDays(starts[i + 1], -d); if (day < TODAY) M.logDay(s, day, { cravings: 'strong' }, { today: FAR, at: AT }); }
    for (let d = 5; d <= 12; d++) { const day = addDays(starts[i], d - 1); if (day < TODAY) M.logDay(s, day, { cravings: 'none' }, { today: FAR, at: AT }); }
  }
  return s;
}
const shipped = readFlags({ getItem: () => null });
const researchView = s => { const f = forPerson(shipped, s), est = estimateNext(s, TODAY); // what js/cycle/ui.js does with the switches
  return { on: RESEARCH_FLAGS.filter(k => f[k]), calc: f.premenstrualPatterns ? premenstrualPatterns(s, TODAY) : null, ask: f.premenstrualPatterns ? premenstrualNow(s, TODAY, est) : null }; };
{ const s = patternPerson();
  ok('tracking alone is not research permission: nothing research-labelled runs', researchState(s) === 'new' && researchView(s).on.length === 0 && researchView(s).calc === null);
  M.setResearchPermission(s, true, '2026-12-10T09:00:00.000Z');
  const yes = researchView(s);
  ok('success path: with her permission the research features follow the build and her pattern is worked out', researchState(s) === 'yes' && yes.on.length === RESEARCH_FLAGS.filter(k => shipped[k]).length && typeof yes.calc?.status === 'string', { on: yes.on, status: yes.calc?.status });
  const diary = JSON.stringify({ periods: s.periods, days: s.days }), keysBefore = Object.keys(s).sort().join();
  M.setResearchPermission(s, false, '2026-12-23T09:00:00.000Z');
  const no = researchView(s);
  ok('refusal path: she withdraws → every research switch is off for her', researchState(s) === 'withdrawn' && no.on.length === 0, no.on);
  ok('suggestions worked out from that data are removed: no pattern, no question', no.calc === null && (no.ask?.questions?.length ?? 0) === 0);
  ok('expected write: the consent record says "withdrawn" with its time', s.consent.research === null && s.consent.log.at(-1).change === 'research:withdrawn' && s.consent.log.at(-1).at === '2026-12-23T09:00:00.000Z', s.consent.log.slice(-2));
  ok('her diary stays: periods and symptom days are exactly as they were', JSON.stringify({ periods: s.periods, days: s.days }) === diary && s.periods.length >= 5 && Object.keys(s.days).length > 20);
  ok('no research result is stored in her record', Object.keys(s).sort().join() === keysBefore && !/premenstrual|pattern"/i.test(JSON.stringify({ ...s, consent: null, reminders: [] })));
  const before = JSON.stringify(s); premenstrualPatterns(s, TODAY); premenstrualNow(s, TODAY, estimateNext(s, TODAY));
  ok('even if the calculation were run, it writes nothing into her record', JSON.stringify(s) === before);
  ok('no reminder was created without her permission', s.reminders.length === 0 && dueNow(s, { today: TODAY, nowMin: 720, estimate: estimateNext(s, TODAY) }).length === 0);
  let refused = null; try { addReminder(s, { kind: 'weeklyLog', time: '09:00', weekday: 1 }); } catch (e) { refused = e.code; }
  ok('a reminder cannot be added without reminder permission', refused === 'NO_CONSENT' && s.reminders.length === 0, refused);
  // Reminders she did set are a queue too: withdrawing reminder permission empties it.
  M.setScopeConsent(s, 'reminders', true, '2026-12-23T09:05:00.000Z'); addReminder(s, { kind: 'weeklyLog', time: '09:00', weekday: 3 });
  ok('with reminder permission a reminder she sets is waiting', s.reminders.length === 1);
  M.setScopeConsent(s, 'reminders', false, '2026-12-23T09:06:00.000Z');
  ok('reminder permission withdrawn → the waiting reminders are dropped, none is due', s.reminders.length === 0 && Object.keys(s.delivered).length === 0 && dueNow(s, { today: TODAY, nowMin: 9 * 60, estimate: estimateNext(s, TODAY) }).length === 0 && s.consent.log.at(-1).change === 'reminders:off');
  ok('and her diary is still there', JSON.stringify({ periods: s.periods, days: s.days }) === diary);
  ok('again asking for permission later is a fresh yes with its own time', (M.setResearchPermission(s, true, '2026-12-24T09:00:00.000Z'), researchState(s) === 'yes' && s.consent.log.at(-1).change === 'research:on'));
}
// The encrypted record on the phone: a write that was waiting in another open tab when she deleted everything.
{ const storage = ST.memoryStorage(), keys = ST.memoryKeys();
  const tab1 = await ST.openCycleRepo({ storage, keys, userId: ME }), tab2 = await ST.openCycleRepo({ storage, keys, userId: ME });
  await tab1.update(s => { M.giveConsent(s, AT); M.logPeriodStart(s, '2026-12-18', { today: TODAY, at: AT }); });
  await tab2.refresh();
  ok('both open tabs see her record', tab2.read().periods.length === 1);
  await tab1.deleteAll();
  const late = await outcome(tab2.update(s => { M.logPeriodStart(s, '2026-12-20', { today: TODAY, at: AT }); }));
  ok('she deletes everything → a write still waiting in the other tab is refused', !late.ok && late.e.code === 'STALE_SESSION', String(late.e?.code));
  const fresh = await ST.openCycleRepo({ storage, keys, userId: ME });
  ok('nothing comes back: no consent, no periods', !M.hasConsent(fresh.read()) && fresh.read().periods.length === 0 && tab2.read().periods.length === 0);
}
{ const src = ['js/cycle/flags.js', 'js/cycle/model.js', 'js/cycle/premenstrual.js', 'js/cycle/reminders.js', 'js/cycle/patterns.js', 'js/voice-note.js', 'js/usage.js', 'js/comprules.js'];
  const hits = src.filter(f => /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket\(/.test(read(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
  ok('the consent, queue and research modules make no network call themselves (source check)', hits.length === 0, hits);
}

/* ================= 7. The whole network record ================= */
const hosts = [...new Set(net.map(c => new URL(c.url).host))].sort();
ok('every network call in this journey went to one of the three pretend AI addresses and nowhere else', hosts.join() === 'chat-ai.test,food-ai.test', hosts);
ok('recorded calls: photo, words and chat add up (each success path once, each refusal path never after the withdrawal)', to(PHOTO_URL) === 6 && to(VOICE_URL) === 2 && to(CHAT_URL) === 1, { photo: to(PHOTO_URL), words: to(VOICE_URL), chat: to(CHAT_URL), all: net.length });
ok('no call carried her account id, a photo cache or cycle data', net.every(c => !c.body.includes(ME) && !/period|cycle|research/i.test(c.body)));
ok('nothing about her cycle or research permission was written to plain device storage', [...lsData.entries()].every(([k, v]) => !/research|period|cravings/i.test(k + v)), [...lsData.keys()]);

console.log(`\njourney-12-consent-withdrawn-queue: ${pass} passed, ${fail} failed${gaps ? ` (${gaps} marked GAP)` : ''}`);
process.exit(fail ? 1 : 0);
