// Coach messages on the member's phone (follow-up brief, 19 Dec 2026, Phase 4). Synthetic members, fake server.
// Four states are kept apart: received by the app → available to the member → displayed → read (the member pressed
// "Mark as read"). Fetching is not reading; a pop-up or a line read aloud that was only scheduled is not "seen".
// The page's document.hidden is driven by the test (window.__setHidden), so "the app went to the background" is exact
// and nothing here depends on how fast the machine is.
// Run: NODE_PATH=<playwright> AXE_PATH=<axe.min.js> TZ=Asia/Dubai node tests/coach-msgs.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- Fake server: only what the phone's sync touches; anything else answers "nothing here" (200 [] / 201 / 204). ----
const DB = { messages: [], log: [], failRead: 0, noDelivered: false };
const SESS = { TA: 'client-a', TB: 'client-b' };
function server(route) {
  const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
  const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data == null ? '' : JSON.stringify(data) });
  if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (p === '/auth/v1/otp') return json(200, {});
  if (p === '/auth/v1/verify') { const tok = /b@/.test(JSON.parse(req.postData()).email) ? 'TB' : 'TA'; return json(200, { access_token: tok, refresh_token: 'R' + tok, expires_in: 3600, user: { id: SESS[tok] } }); }
  const uid = SESS[(req.headers().authorization || '').replace('Bearer ', '')];
  if (!uid) return json(401, { message: 'JWT expired' });
  if (p === '/rest/v1/messages') {
    const ids = ((u.searchParams.get('id') || '').match(/^in\.\((.*)\)$/) || [, ''])[1].split(',').filter(Boolean).map(Number);
    if (m === 'GET') { DB.log.push({ uid, at: Date.now() }); return json(200, DB.messages.filter(x => x.client_id === uid && !x.read_at).map(({ id, kind, title, body, created_at }) => ({ id, kind, title, body, created_at }))); }
    if (m === 'PATCH') {
      const b = JSON.parse(req.postData() || '{}');
      if ('delivered_at' in b && DB.noDelivered) return json(400, { code: 'PGRST204', message: "Could not find the 'delivered_at' column of 'messages' in the schema cache" });
      if ('read_at' in b && DB.failRead > 0) { DB.failRead--; return json(503, { message: 'unavailable' }); }
      for (const x of DB.messages) if (ids.includes(x.id) && x.client_id === uid) for (const k of ['read_at', 'delivered_at']) if (k in b && !x[k]) x[k] = b[k];
      return json(204);
    }
  }
  return m === 'GET' ? json(200, []) : json(m === 'POST' ? 201 : 204, null);
}
const msg = (id, client_id, body, title = null) => ({ id, client_id, coach_id: 'coach-1', kind: title ? 'broadcast' : 'cheer', title, body, created_at: new Date(Date.now() - (10 - id) * 6e4).toISOString(), read_at: null, delivered_at: null });
const fetchedBy = (uid, after = 0) => DB.log.some(l => l.uid === uid && l.at > after);
async function waitFetch(uid, after) { for (let i = 0; i < 100 && !fetchedBy(uid, after); i++) await sleep(100); await sleep(300); return fetchedBy(uid, after); }

(async () => {
  const b = await launch(), errs = [];
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    // Hidden/visible under the test's control, and a record of everything spoken, popped up or captioned.
    let hidden = false;
    try { hidden = sessionStorage.getItem('__hidden') === '1'; } catch {}
    Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
    Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    window.__setHidden = h => { hidden = h; try { sessionStorage.setItem('__hidden', h ? '1' : '0'); } catch {} document.dispatchEvent(new Event('visibilitychange')); };
    window.__spoken = []; window.__seen = [];
    const ss = { speak: u => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 5); }, cancel() {}, getVoices: () => [], pause() {}, resume() {}, speaking: false };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => ss });
    addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
      const t = document.getElementById('toast'); if (t && !t.hidden && t.textContent) window.__seen.push(t.textContent);
      document.querySelectorAll('[data-coach-caption]').forEach(c => { if (c.textContent) window.__seen.push(c.textContent); });
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] }));
  });
  await ctx.route('https://fake.supabase.co/**', server);
  await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(ROOT, p), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
      if (body === src) throw new Error('cloud-config.js changed shape: update this stub'); return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  let p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await finishSignUp(p, { route: 'physical' }); await sleep(400);
  const base = await p.evaluate(() => JSON.stringify(window.__shred.S));
  // A member of coach QK, signed in as client-a, with whatever extra state a scenario needs; then the app restarts.
  const restart = async ({ hidden = false, prefs = {}, muted = false, keep = false } = {}) => {
    await p.evaluate(([base, hidden, prefs, muted, keep]) => {
      const S = keep ? window.__shred.S : JSON.parse(base);
      S.cloud = { session: { access_token: 'TA', refresh_token: 'RTA', expires_at: Math.floor(Date.now() / 1000) + 36e5, user: { id: 'client-a' } }, coach: 'QK' };
      S.ownerUid = 'client-a'; S.prefs = { ...(S.prefs || {}), ...prefs };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); localStorage.setItem('qk_muted', muted ? '1' : '0');
      sessionStorage.setItem('__hidden', hidden ? '1' : '0');
    }, [base, hidden, prefs, muted, keep]);
    const t = Date.now(); await p.reload(); return t;
  };
  const seen = () => p.evaluate(() => ({ spoken: window.__spoken.join(' | '), seen: window.__seen.join(' | ') }));
  const inboxText = () => p.evaluate(() => document.getElementById('clInbox')?.textContent || '');

  // 1. Two messages fetched while the app is in the background, and the app is closed before anything is shown.
  DB.messages = [msg(1, 'client-a', 'Great squat session yesterday, keep the depth.'), msg(2, 'client-a', 'Remember your knee check on Friday.', 'Physio reminder')];
  let t0 = await restart({ hidden: true });
  check('1. the phone fetched the messages', await waitFetch('client-a', t0));
  await sleep(8000); // longer than both old pop-up timers (1.5 s and 7.5 s)
  let s = await seen();
  check('1. nothing popped up or was spoken while the app was in the background', !/squat session|knee check/.test(s.spoken + s.seen), JSON.stringify(s));
  check('1. fetching is not reading: the server has no read receipt', DB.messages.every(x => !x.read_at), JSON.stringify(DB.messages.map(x => x.read_at)));
  await p.close(); p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await sleep(500);
  t0 = await restart({ hidden: false, keep: true });
  await waitFetch('client-a', t0); await sleep(2500);
  s = await seen();
  check('1. reopened: the first message is shown', /squat session/.test(s.seen), JSON.stringify(s));
  check('1. still no read receipt after it was shown (shown is not read)', DB.messages.every(x => !x.read_at));
  const st = await p.evaluate(() => (window.__shred.S.coachInbox?.items || []).map(i => ({ id: i.id, got: !!i.gotAt, shown: !!i.shownAt, read: !!i.readAt })));
  check('1. the phone keeps received / displayed / read apart', st.length === 2 && st.every(i => i.got && !i.read) && st.find(i => i.id === 1)?.shown, JSON.stringify(st));
  check('1. the server is told "delivered" (not "read")', DB.messages.every(x => x.delivered_at && !x.read_at), JSON.stringify(DB.messages));

  // 2. Private text is never read aloud unless the member chose it.
  check('2. message text not spoken by default', !/squat session|knee check/.test(s.spoken), s.spoken);

  // 3. "Your coach" → Messages: the earlier and the unread ones, with Mark as read; reading sends the receipt.
  await p.click('#meBtn'); await p.click('#coachLink summary'); await sleep(300);
  check('3. "Your coach" lists both messages', /squat session/.test(await inboxText()) && /knee check/.test(await inboxText()), await inboxText());
  check('3. unread count is shown', /2 unread/.test(await p.textContent('#coachLink summary')), await p.textContent('#coachLink summary'));
  check('3. opening the list is not a read receipt', DB.messages.every(x => !x.read_at));
  // Screen reader: names, roles and keyboard order (axe + Tab).
  if (process.env.AXE_PATH) {
    await p.addScriptTag({ path: process.env.AXE_PATH });
    const r = await p.evaluate(async () => (await axe.run('#coachLink', { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(v => `${v.id}: ${v.nodes.length}`));
    check('3. axe: no WCAG A/AA violations in "Your coach" with messages', r.length === 0, r.join(', '));
  } else check('3. axe available (set AXE_PATH)', false, 'AXE_PATH not set');
  const order = await p.evaluate(() => [...document.querySelectorAll('#clInbox button, #clInbox input')].filter(e => !e.disabled && e.offsetParent).map(e => e.getAttribute('aria-label') || e.labels?.[0]?.textContent.trim() || e.textContent.trim()));
  check('3. each Mark as read button names its message', order.filter(x => /^Mark as read/.test(x)).length === 2 && order.every(x => x), JSON.stringify(order));
  await p.focus('#coachLink summary'); const tabs = [];
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); tabs.push(await p.evaluate(() => document.activeElement?.closest('#clInbox') ? (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim()) : null)); }
  const inTabs = tabs.filter(Boolean);
  check('3. keyboard reaches the messages in order (newest first)', inTabs.length >= 2 && /knee check|Physio reminder/.test(inTabs[0]) && /squat session/.test(inTabs.find(x => /^Mark as read/.test(x) && !/knee|Physio/.test(x)) || ''), JSON.stringify(tabs));
  // 4. Offline: still readable, and "Mark as read" waits for the connection.
  await ctx.setOffline(true);
  await p.click('#clInbox [data-ciread="1"]'); await sleep(400);
  check('4. offline: the message is still there to read', /squat session/.test(await inboxText()));
  check('4. offline: marked read on the phone, no receipt yet', DB.messages.find(x => x.id === 1).read_at === null && await p.evaluate(() => !!window.__shred.S.coachInbox.items.find(i => i.id === 1).readAt));
  // 5. Delayed server acknowledgement: the first try fails, the next sync sends it.
  DB.failRead = 1; await ctx.setOffline(false);
  t0 = Date.now(); await sleep(2000); if (!fetchedBy('client-a', t0)) await p.evaluate(() => dispatchEvent(new Event('online'))); await waitFetch('client-a', t0); await sleep(500);
  check('5. a failed receipt is not reported as read', DB.messages.find(x => x.id === 1).read_at === null);
  check('5. the phone keeps it queued', await p.evaluate(() => { const i = window.__shred.S.coachInbox.items.find(i => i.id === 1); return !!i.readAt && !i.ackAt; }));
  t0 = Date.now(); await p.evaluate(() => window.__setHidden(true)); await p.evaluate(() => window.__setHidden(false)); await waitFetch('client-a', t0); await sleep(500);
  check('5. the next sync sends the receipt', !!DB.messages.find(x => x.id === 1).read_at && !DB.messages.find(x => x.id === 2).read_at);
  check('5. confirmed on the phone only after the server took it', await p.evaluate(() => !!window.__shred.S.coachInbox.items.find(i => i.id === 1).ackAt));

  // 6. Duplicate delivery: the unread message comes back on every sync; it is listed and shown once.
  for (let i = 0; i < 2; i++) { t0 = Date.now(); await p.evaluate(() => { window.__setHidden(true); window.__setHidden(false); }); await waitFetch('client-a', t0); }
  await sleep(1500);
  const n2 = await p.evaluate(() => window.__shred.S.coachInbox.items.filter(i => i.id === 2).length);
  s = await seen();
  check('6. a message fetched three times is stored once', n2 === 1, String(n2));
  check('6. and popped up at most once', (s.seen.match(/knee check/g) || []).length <= 2, s.seen); // one toast write + its caption at most

  // 7. Sign out before the first presentation: nothing of that account is shown, now or later.
  DB.messages.push(msg(3, 'client-a', 'Private: your blood results look fine, call me.'));
  t0 = await restart({ hidden: true, keep: true });
  await waitFetch('client-a', t0);
  await p.click('#meBtn'); await p.click('#coachLink summary').catch(() => {}); await p.click('#clOut'); await sleep(200);
  await p.evaluate(() => window.__setHidden(false)); await sleep(8500);
  s = await seen();
  check('7. signed out before it was shown: never shown or spoken', !/blood results/.test(s.seen + s.spoken), JSON.stringify(s));
  check('7. signed out: no messages left on screen', !/blood results|squat session|knee check/.test(await p.evaluate(() => document.body.innerText)));
  check('7. signed out: the stored messages went with the account', await p.evaluate(() => !(window.__shred.S.coachInbox?.items || []).length));
  check('7. no read receipt for it', !DB.messages.find(x => x.id === 3).read_at);

  // 8. Account change between two scheduled messages: the second one of the old account never appears.
  DB.messages.push(msg(4, 'client-a', 'First of two: good week.'), msg(5, 'client-a', 'Second of two: about your injury.'));
  t0 = await restart({ hidden: false, keep: true });
  await waitFetch('client-a', t0);
  for (let i = 0; i < 40 && !/First of two|blood results/.test((await seen()).seen); i++) await sleep(100);
  await p.click('#meBtn'); await p.click('#coachLink summary').catch(() => {}); await p.click('#clOut');
  await p.fill('#clEmail', 'b@example.com'); await p.click('#clSend'); await sleep(200); await p.fill('#clCode', '123456'); await p.click('#clVerify'); await sleep(8000);
  s = await seen();
  check('8. after switching account, the old account\'s next message never appears', !/Second of two/.test(s.seen + s.spoken), JSON.stringify(s));
  check('8. the new account sees none of the old messages', !/Second of two|First of two|squat session/.test(await inboxText()));

  // 9. Sound off: nothing is spoken, even with "read aloud" chosen; the caption never carries the text.
  DB.messages = [msg(6, 'client-a', 'Sound test: rest tomorrow.')];
  t0 = await restart({ hidden: false, muted: true, prefs: { coachMsgVoice: true } });
  await waitFetch('client-a', t0); await sleep(2500);
  s = await seen();
  check('9. voice off: nothing spoken', !/Sound test/.test(s.spoken), s.spoken);
  // 10. Read aloud when the member chose it (and the voice is on).
  DB.messages = [msg(7, 'client-a', 'Voice test: drink water.')];
  t0 = await restart({ hidden: false, prefs: { coachMsgVoice: true } });
  await waitFetch('client-a', t0); await sleep(2500);
  check('10. read aloud only when chosen', /Voice test/.test((await seen()).spoken), (await seen()).spoken);
  // 11. Pop-ups off: no toast, but the message waits in "Your coach" with the count.
  DB.messages = [msg(8, 'client-a', 'Popup test: see you Monday.')];
  t0 = await restart({ hidden: false, prefs: { coachMsgPop: false, coachMsgVoice: false } });
  await waitFetch('client-a', t0); await sleep(2500);
  s = await seen();
  check('11. pop-ups off: no pop-up', !/Popup test/.test(s.seen), s.seen);
  check('11. pop-ups off: still waiting in "Your coach"', /Popup test/.test(await inboxText()));
  check('11. pop-ups off: Home says there is a new message (without its text)', await p.isVisible('#coachMsgHome') && !/Popup test/.test(await p.textContent('#coachMsgHome')), await p.textContent('#coachMsgHome').catch(() => 'missing'));
  // 12. A server without the delivered_at column (old server) still works: no error, no read receipt.
  DB.noDelivered = true; DB.messages = [msg(9, 'client-a', 'Old server test.')];
  t0 = await restart({ hidden: false });
  await waitFetch('client-a', t0); await sleep(1500);
  check('12. old server: message received and shown', /Old server test/.test((await seen()).seen));
  check('12. old server: no read receipt sent', !DB.messages[0].read_at);
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `coach messages: all pass (${count})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
