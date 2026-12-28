// Brief 01 section 5 (25 Dec 2026): what the phone shows for a message it sent, and how replies arrive.
//   states (queued, offline, sending, delivered, coach review, failed + retry) · merge by stable key · no vanishing rows
//   the recovery poll with backoff in place of the fixed 3-second loop · scroll position · the configured chat route
// Also section 3: a training question never waits for the restaurant lists.
import { readFileSync } from 'node:fs';
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
const O = await import('../js/chat-outbox.js');
const T0 = Date.parse('2026-12-25T08:00:00Z'), iso = ms => new Date(T0 + ms).toISOString();

// --- a new message
{ const m = O.newLocal('protein kaise barhaun?', { now: T0, key: 'k1' });
  ok('shown at once, in line to send, with a stable key', m.state === 'queued' && m.key === 'k1' && m.id === 'localk1' && m.sender === 'client');
  ok('offline: kept, marked offline', O.newLocal('x', { online: false }).state === 'offline');
  ok('keys are unique and fit the database column (40)', (() => { const a = O.newLocal('a').key, b = O.newLocal('a').key; return a !== b && a.length <= 40 && /^[\w]+$/.test(a); })());
  ok('a long message is cut at the server\'s limit', O.newLocal('x'.repeat(5000)).body.length === 2000); }

// --- merge: nothing the server does not have yet may vanish
{ const srv = [{ id: 11, sender: 'client', body: 'salam', created_at: iso(0) }, { id: 12, sender: 'assistant', body: 'Walaikum salam', created_at: iso(1000) }];
  const sending = { ...O.newLocal('kal gym jaun?', { now: T0 + 5000, key: 'k2' }), state: 'sending' };
  const local = [...srv.map(r => ({ ...r })), sending, { id: 'nav1766', sender: 'assistant', body: 'Here is what I heard: 2 roti.', created_at: iso(3000), act: { type: 'log', text: '2 roti' } }];
  const a = O.mergeRows(srv, local, { now: T0 + 6000 });
  ok('a message still being sent survives a refresh that does not include it', a.some(r => r.key === 'k2' && r.state === 'sending'), a.map(r => r.id));
  ok('an answer given on the phone (food preview) survives a refresh', a.some(r => r.id === 'nav1766' && r.act));
  ok('server rows are not doubled', a.filter(r => r.id === 11).length === 1 && a.length === 4, a.map(r => r.id));
  ok('order is by time', a.map(r => r.id).join() === '11,12,nav1766,localk2', a.map(r => r.id));
  // the server now has it, with the key
  const b = O.mergeRows([...srv, { id: 13, sender: 'client', body: 'kal gym jaun?', created_at: iso(5200), client_key: 'k2' }], a, { now: T0 + 9000 });
  ok('once the server row with the same key is there, the local copy goes: one message, not two', b.filter(r => r.body === 'kal gym jaun?').length === 1 && b.some(r => r.id === 13) && !b.some(r => r.id === 'localk2'), b.map(r => r.id));
  // a server without the key column: matched by the same words close in time, only once delivered
  const delivered = { ...sending, state: 'delivered' };
  const c = O.mergeRows([...srv, { id: 13, sender: 'client', body: 'kal gym jaun?', created_at: iso(5200) }], [delivered], { now: T0 + 9000 });
  ok('no key column on the server: matched by words and time', c.filter(r => r.body === 'kal gym jaun?').length === 1);
  const twice = O.mergeRows([{ id: 13, sender: 'client', body: 'ok', created_at: iso(100) }], [{ ...O.newLocal('ok', { now: T0 + 60e3, key: 'k3' }), state: 'failed' }], { now: T0 + 61e3 });
  ok('the same words sent again and FAILED are not mistaken for the earlier message', twice.length === 2 && twice.some(r => r.state === 'failed'));
  const far = O.mergeRows([{ id: 13, sender: 'client', body: 'ok', created_at: iso(0) }], [{ ...O.newLocal('ok', { now: T0 + 10 * 60e3, key: 'k4' }), state: 'delivered' }], { now: T0 + 10 * 60e3 });
  ok('the same words ten minutes apart are two messages', far.length === 2);
  // the reply the server sent straight back
  const imm = { id: 'srv1', sender: 'assistant', body: 'Har khane mein protein.', created_at: iso(7000), pendingServer: true };
  ok('the immediate reply shows before the next load', O.mergeRows(srv, [imm], { now: T0 + 8000 }).some(r => r.id === 'srv1'));
  const d = O.mergeRows([...srv, { id: 14, sender: 'assistant', body: 'Har khane mein protein.', created_at: iso(6900) }], [imm], { now: T0 + 9000 });
  ok('…and is replaced by the saved row, never shown twice', d.filter(r => r.body === 'Har khane mein protein.').length === 1 && d.some(r => r.id === 14));
  ok('an immediate reply the server never confirms is not kept for ever', !O.mergeRows(srv, [imm], { now: T0 + 7000 + 11 * 60e3 }).some(r => r.id === 'srv1'));
  ok('duplicate server rows are dropped', O.mergeRows([srv[0], srv[0], srv[1]], []).length === 2);
  ok('never throws on nothing', O.mergeRows(null, null).length === 0); }

// --- the line under a message: honest about what is known
{ const L = (state, extra = {}, o = {}) => O.stateLine({ state, key: 'k', sender: 'client', ...extra }, { coachName: 'QK', botName: 'Muhammad', ...o });
  ok('queued', L('queued') === 'Waiting to send');
  ok('offline says it is kept and will be sent', /No connection/.test(L('offline')) && /sent when you are back online/.test(L('offline')));
  ok('sending', L('sending') === 'Sending…');
  ok('failed', L('failed') === 'Not sent.');
  ok('delivered', L('delivered') === 'Delivered');
  ok('delivered with no direct route: says about a minute, not "typing"', /within about a minute/.test(L('delivered', { asked: 'none' })));
  ok('coach review: a person answers', L('review') === 'Delivered. QK replies to this one himself.');
  ok('once answered, no line', L('delivered', {}, { replied: true }) === '' && L('review', {}, { replied: true }) === '');
  ok('no state ever claims a person saw or read it', O.STATES.every(s => !/seen|read by|is typing/i.test(L(s) + L(s, { asked: 'none' }))));
  ok('exactly the six states', O.STATES.join() === 'queued,offline,sending,delivered,review,failed'); }

// --- retry: bounded, same key, order kept
{ const m = O.newLocal('a', { key: 'r1' });
  ok('three automatic tries (2 s, 8 s, 30 s), then it waits for a tap', O.afterFailure({ tries: 0 }).retryInMs === 2000 && O.afterFailure({ tries: 1 }).retryInMs === 8000 && O.afterFailure({ tries: 2 }).retryInMs === 30000 && O.afterFailure({ tries: 3 }).wait === 'tap');
  const a = { ...m, state: 'queued' }, b = { ...O.newLocal('b', { key: 'r2' }), state: 'queued' };
  ok('oldest first', O.nextToSend([a, b]) === a);
  ok('one at a time: nothing else goes while one is sending', O.nextToSend([{ ...a, state: 'sending' }, b]) === null);
  ok('a failed message on hold keeps later ones behind it (order is kept)', O.nextToSend([{ ...a, state: 'failed', hold: true }, b]) === null);
  ok('a failed message released for retry goes first, with its key unchanged', O.nextToSend([{ ...a, state: 'failed', hold: false }, b])?.key === 'r1');
  ok('offline: nothing is sent', O.nextToSend([a, b], { online: false }) === null);
  ok('delivered messages are not sent again', O.nextToSend([{ ...a, state: 'delivered' }, { ...b, state: 'review' }]) === null);
  const rows = [{ ...a }, { ...b }, { id: 5, sender: 'assistant', body: 'x' }]; O.markConnection(rows, false);
  ok('going offline marks every unsent message at once', rows[0].state === 'offline' && rows[1].state === 'offline' && rows[2].state === undefined);
  O.markConnection(rows, true); ok('coming back online queues them again', rows[0].state === 'queued' && rows[1].state === 'queued'); }

// --- unsent messages survive a restart, sent ones are not kept
{ const rows = [{ ...O.newLocal('one', { key: 'a1' }), state: 'delivered' }, { ...O.newLocal('two', { key: 'a2' }), state: 'failed' }, { ...O.newLocal('three', { key: 'a3' }), state: 'offline' }, { id: 9, sender: 'assistant', body: 'reply' }];
  const kept = O.toKeep(rows);
  ok('only unsent messages are kept, with words, key and time only', kept.length === 2 && kept.every(k => Object.keys(k).sort().join() === 'body,created_at,key') && kept[0].key === 'a2', kept);
  const back = O.fromKept(kept, { online: true });
  ok('after a restart they are queued again under the SAME key (no duplicate on the server)', back.map(r => r.key).join() === 'a2,a3' && back.every(r => r.state === 'queued'));
  ok('junk in storage is ignored', O.fromKept([null, { key: 1 }, 'x', { key: 'k', body: 'ok' }]).length === 1 && O.fromKept(null).length === 0); }

// --- the recovery poll
{ const fixed = { rand: () => 0.5 };
  ok('closed, hidden or offline: no polling at all', [{ open: false }, { visible: false }, { online: false }].every(o => O.nextPollDelay({ waitingReply: true, ...o }) === null));
  let d = 0; const seq = []; for (let i = 0; i < 9; i++) { d = O.nextPollDelay({ prev: d, waitingReply: true, wasWaiting: true, ...fixed }); seq.push(d); }
  ok('waiting for a reply: starts at 2 s and backs off to 30 s', seq[0] === 2000 && seq.every((v, i) => !i || v >= seq[i - 1]) && seq[seq.length - 1] === 30000, seq);
  d = 0; const idle = []; for (let i = 0; i < 6; i++) { d = O.nextPollDelay({ prev: d, waitingReply: false, wasWaiting: false, ...fixed }); idle.push(d); }
  ok('nothing owed: 30 s, backing off to 2 minutes', idle[0] === 30000 && idle[idle.length - 1] === 120000, idle);
  ok('a new message or reply starts the short waits again', O.nextPollDelay({ prev: 30000, waitingReply: true, wasWaiting: true, changed: true, ...fixed }) === 2000);
  ok('an open, quiet chat for ten minutes asks the server about 6 times, where the old loop asked 200', (() => { let t = 0, n = 0, w = 0; while (t < 600e3) { w = O.nextPollDelay({ prev: w, ...fixed }); t += w; n++; } return n <= 7; })());
  ok('jitter stays within 10%', (() => { const lo = O.nextPollDelay({ waitingReply: true, rand: () => 0 }), hi = O.nextPollDelay({ waitingReply: true, rand: () => 1 }); return lo === 1800 && hi === 2200; })());
  ok('reply owed: last message is theirs and reached the server', O.replyOwed([{ sender: 'client', key: 'k', state: 'delivered' }]) && !O.replyOwed([{ sender: 'client', key: 'k', state: 'failed' }]) && !O.replyOwed([{ sender: 'client', key: 'k', state: 'delivered' }, { sender: 'assistant' }]) && !O.replyOwed([])); }

// --- scroll position
ok('a reader at the bottom follows new messages', O.shouldStick({ scrollTop: 900, clientHeight: 400, scrollHeight: 1340 }));
ok('a reader who scrolled up is left where they are', !O.shouldStick({ scrollTop: 200, clientHeight: 400, scrollHeight: 1340 }));
ok('their own new message always scrolls into view', O.shouldStick({ scrollTop: 200, clientHeight: 400, scrollHeight: 1340, justSent: true }));

// --- the chat route: set on purpose, or the project's own server; never guessed onto a Supabase function
{ const R0 = O.chatRoute, R = o => R0({ ...o, adult: true });
  ok('under 18 or age unknown: no route at all, whatever is configured', R0({ chatEndpoint: 'https://chat.example.test/chat' }).url === '' && R0({ chatEndpoint: 'https://chat.example.test/chat', adult: false }).mode === 'none');
  ok('CHAT.endpoint set: used', R({ chatEndpoint: 'https://chat.example.test/chat', photoEndpoint: 'https://proj.supabase.co/functions/v1/food-vision' }).url === 'https://chat.example.test/chat');
  ok('blank + the project\'s Node food server: its /chat', R({ photoEndpoint: 'https://food.example.test/food-vision' }).url === 'https://food.example.test/chat');
  const sb = R({ photoEndpoint: 'https://proj.supabase.co/functions/v1/food-vision' });
  ok('blank + a Supabase food function: no direct route, and the reason says what to set', sb.url === '' && sb.mode === 'worker' && /CHAT\.endpoint/.test(sb.why), sb);
  ok('nothing set: no route', R({}).url === '' && R({}).mode === 'worker');
  ok('a plain http address is refused (except this machine)', R({ chatEndpoint: 'http://chat.example.test/chat' }).url === '' && R({ chatEndpoint: 'http://localhost:8787/chat' }).url === 'http://localhost:8787/chat'); }

// --- the screen uses all of it
{ const ui = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8');
  ok('chatui: the fixed 3-second loop is gone', !/setInterval\(async \(\) => \{ if \(!open \|\| !live\(\)\) return;/.test(ui) && !/, 3000\);/.test(ui) && /function schedulePoll\(/.test(ui));
  ok('chatui: rows are merged, never replaced by the server list', /rows = OUT\.mergeRows\(got,/.test(ui) && !/\n  rows = got;/.test(ui));
  ok('chatui: a failed send stays on screen with Retry (it is no longer removed and put back in the box)', /data-chatretry/.test(ui) && !/rows = rows\.filter\(r => r !== mine\); waitUntil = 0; render\(\);/.test(ui));
  ok('chatui: "is typing" needs a request in flight', /asking > 0 \|\| \(!live\(\) && Date\.now\(\) < waitUntil\)/.test(ui));
  ok('chatui: the checked reply is taken from the server\'s answer', /j\.posted && typeof j\.body === 'string'/.test(ui) && /pendingServer: true/.test(ui));
  ok('chatui: the consent answer is saved before the message is sent', ui.indexOf('await Promise.race([sendAiChat()') > 0 && ui.indexOf('await Promise.race([sendAiChat()') < ui.indexOf('await pin.cloud.sendChat(next.body, coachId, next.key)'));
  ok('chatui: polling stops when hidden or offline and restarts when seen or back online', /visibilitychange/.test(ui) && /addEventListener\('offline'/.test(ui) && /addEventListener\('online'/.test(ui));
  ok('chatui: scroll position is kept for a reader who scrolled up', /body\.scrollTop = stick \? body\.scrollHeight : keepTop/.test(ui));
  ok('chatui: a late answer for another account is dropped', /if \(!pin\.live\(\) \|\| !j\) return;/.test(ui)); }

// --- section 3: who waits for the restaurant lists
{ const A = await import('../js/assist.js');
  const no = ['how many sets today?', 'aaj kitne sets karne hain?', 'my knee hurts after squats', 'bench press form tips', 'kal neend nahi aayi', 'I slept badly and feel tired', 'what is my streak', 'ورزش کب کروں؟', 'मुझे नींद नहीं आई', 'why did my plan change', 'namaz ke baad workout theek hai?', 'weather in dubai'];
  ok('a misspelt, unrecognised short message waits a moment at most, never for the full lists', A.placesNeed('weahter in dubai') === 'short');
  for (const q of no) ok(`never waits for menus: "${q}"`, A.placesNeed(q) === 'no', A.placesNeed(q));
  const wait = ['I ate a zinger burger', 'add 2 roti and daal', 'maine biryani khayi', 'what should I order at the restaurant?', 'dinner at a dhaba tonight', 'kfc menu', 'میں نے کھانا کھایا', 'make me a diet plan', 'how many calories in chicken karahi'];
  for (const q of wait) ok(`waits for menus: "${q}"`, A.placesNeed(q) === 'wait', A.placesNeed(q));
  ok('a bare short phrase nothing recognises: a short, capped wait (it may be a dish or a place)', A.placesNeed('savour pulao') !== 'no' && A.PLACES_SHORT_WAIT_MS <= 2000, A.placesNeed('savour pulao'));
  ok('a long message that is not about food: no wait', A.placesNeed('can you tell me something about how the app decides my week and when it changes things for me') === 'no');
  const ui = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('chatui: the unconditional wait is gone', !/\n  await loadPlaces\(\)\.catch\(\(\) => \{\}\); \/\/ the restaurant lists load after start-up/.test(ui) && /if \(need === 'wait'\) await lists;/.test(ui));
  ok('app: the lists no longer start on the first tap', !/for \(const ev of \['pointerdown', 'keydown'\]\) document\.addEventListener\(ev, \(\) => loadPlaces\(\)/.test(app) && /requestIdleCallback\(lists/.test(app)); }

// --- section 3: the visible "last synced" line
{ const K = await import('../js/confirm.js'), NOW = Date.parse('2026-12-25T10:00:00Z');
  const S = at => ({ cloud: { session: true, coach: 'QK', lastSyncAt: at } }), L = (at, o = {}) => K.syncStatus(S(at), { now: NOW, ...o });
  ok('not connected to a coach: no line (nothing leaves the phone)', K.syncStatus({ cloud: { session: true } }, { now: NOW }) === null && K.syncStatus({}, { now: NOW }) === null);
  ok('never synced', L(undefined).state === 'never' && L(undefined).line === 'Not synced yet.');
  ok('just now / minutes / hours / yesterday / days', L(NOW - 20e3).line === 'Last synced just now.' && L(NOW - 5 * 60e3).line === 'Last synced 5 min ago.' && L(NOW - 3 * 3600e3).line === 'Last synced 3 h ago.' && L(NOW - 30 * 3600e3).line === 'Last synced yesterday.' && L(NOW - 4 * 86400e3).line === 'Last synced 4 days ago.');
  ok('changes waiting are counted, and the last confirmed sync is still shown', L(NOW - 5 * 60e3, { waiting: 2 }).line === '2 changes are waiting to sync. Last synced 5 min ago.' && L(NOW - 5 * 60e3, { waiting: 1 }).line.startsWith('1 change is waiting'));
  ok('offline says it is saved here and will sync', L(NOW - 5 * 60e3, { online: false }).state === 'offline' && /saved on this phone/.test(L(NOW - 5 * 60e3, { online: false }).line));
  ok('a clock set wrong (a sync "in the future") is not shown as a time', L(NOW + 3600e3).line === 'Not synced yet.');
  ok('never claims a sync the server has not confirmed', !/synced just now/.test(L(undefined, { waiting: 3 }).line) && /Not synced yet/.test(L(undefined, { waiting: 3 }).line));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), ui = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok('the line is on the page and redrawn after a sync, a save, and on going offline or online', /id="syncLine"/.test(html) && (app.match(/renderSyncLine\(\)/g) || []).length >= 4 && /addEventListener\('offline', renderSyncLine\)/.test(app));
  ok('a half-typed chat message is kept and cleared on send', /X\.S\.chatDraft = v/.test(ui) && /delete X\.S\.chatDraft; X\.persist\(\); \}\n  const mine/.test(ui));
  ok('the new chat file is in the offline copy', /'js\/chat-outbox\.js'/.test(sw)); }

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
