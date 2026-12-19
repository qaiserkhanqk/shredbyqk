// Sign-in refusal on a shared phone (follow-up brief PHASE 1, 19 Dec 2026). The phone holds only person A's rehab
// programme: no name, no training, no food. Before the fix it counted as empty, so person B's account was connected
// and A's programme would have been sent to B. Now: B is refused with a message that names nobody, B's account
// gets no request, A can still sign back in, and after "Delete all my data" B connects normally.
// Runs the real app in Chromium against a fake Supabase in memory (no account, no network).
// Run: NODE_PATH=<playwright> node tests/owner-refusal.cjs
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

const USERS = { 'a@example.com': 'client-a', 'b@example.com': 'client-b' }, tokens = {}, log = [];
let n = 0, hold = false; const held = [];
function fakeSupabase(route) {
  const req = route.request(), u = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : null;
  const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data == null ? '' : JSON.stringify(data) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  const who = tokens[(req.headers().authorization || '').replace('Bearer ', '')] || null;
  log.push({ path: u.pathname, method: req.method(), who });
  if (u.pathname === '/auth/v1/otp') return json(200, {});
  if (u.pathname === '/auth/v1/verify') { const id = USERS[body.email]; const t = 'T' + ++n; tokens[t] = id; return json(200, { access_token: t, refresh_token: 'R' + n, expires_in: 3600, user: { id, email: body.email } }); }
  if (u.pathname === '/rest/v1/rpc/join_coach') return json(200, 'QK');
  if (u.pathname === '/rest/v1/messages') return json(200, [{ id: 1, kind: 'cheer', title: null, body: 'Message meant for the old session', created_at: new Date().toISOString() }]);
  // While `hold` is on, the sync's uploads wait here, so the person can sign out in the middle of a sync.
  if (hold && who && !/events|join_coach/.test(u.pathname)) return held.push(() => json(200, []));
  return json(200, []);
}

(async () => {
  const b = await launch(), ctx = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await ctx.route('https://fake.supabase.co/**', fakeSupabase);
  await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(ROOT, 'js/cloud-config.js'), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
      if (body === src) throw new Error('cloud-config.js changed shape: update this stub');
      return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const signIn = async email => {
    await p.evaluate(() => { const c = document.getElementById('coachLink'); if (c) { c.hidden = false; c.open = true; } });
    await p.fill('#clEmail', email); await p.click('#clSend'); await p.waitForTimeout(250);
    await p.fill('#clCode', '123456'); await p.click('#clVerify'); await p.waitForTimeout(600);
  };
  const T = Date.now() - 2 * 864e5;
  try {
    // A's phone: only a rehab programme (no name, no sessions). A signed in once, then signed out.
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    await p.evaluate(T => { const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); S.ownerUid = 'client-a'; S.cloud = {};
      S.rehab = { active: { cond: 'lbp', startedAt: T, phase: 0, phaseStartedAt: T, injured: null, acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [], painLimit: 3, doseLevel: 1, sessionsPerWeek: 3, lastReassessAt: T }, history: [] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, T);
    await p.reload(); await p.waitForTimeout(1500);
    check('the phone has no name and no training, only the rehab programme', await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return !S.profile?.name && !(S.sessions || []).length && !!S.rehab?.active; }));
    if (await p.isVisible('#obSignIn').catch(() => false)) await p.click('#obSignIn'); else await p.click('#meBtn');
    await p.waitForTimeout(400);
    const before = log.length;
    await signIn('b@example.com');
    const s1 = await S();
    check('person B is refused: the phone still belongs to A', s1.ownerUid === 'client-a', s1.ownerUid);
    check('…and B is signed out again (no session kept)', !s1.cloud?.session, JSON.stringify(s1.cloud));
    const toast = await p.textContent('#toast').catch(() => ''), status = await p.textContent('#clStatus').catch(() => '');
    check('the explanation is shown and stays on the card', /another person's training and health history/.test(toast + status) && /another person's/.test(status), `${toast} | ${status}`);
    check('…it names nobody and gives no detail about the records', !/client-a|a@example|lbp|back pain|rehab/i.test(toast + status));
    check('…and says what to do', /Sign in as that person/.test(status) && /Delete all my data/.test(status));
    const forB = log.slice(before).filter(r => r.who === 'client-b');
    check('no request was made with B\'s account', forB.length === 0, JSON.stringify(forB));
    // A signs back in: still theirs.
    await signIn('a@example.com');
    const s2 = await S();
    check('the owner signs back in and keeps the phone', s2.ownerUid === 'client-a' && !!s2.cloud?.session && !!s2.rehab?.active, JSON.stringify({ o: s2.ownerUid, s: !!s2.cloud?.session }));
    check('…the refusal message is gone', !/another person's/.test(await p.textContent('#clStatus').catch(() => '')));
    // Logout during synchronisation: A joins the coach, the sync starts, A signs out while an upload is in flight.
    hold = true;
    await p.fill('#clInvite', 'QKTEST'); await p.click('#clJoin');
    for (let i = 0; i < 40 && !held.length; i++) await p.waitForTimeout(100);
    check('a sync is under way (an upload is waiting on the server)', held.length > 0, held.length);
    await p.evaluate(() => document.getElementById('clOut')?.click()); await p.waitForTimeout(200);
    const atOut = log.length; hold = false; while (held.length) held.shift()(); await p.waitForTimeout(2500);
    const after = log.slice(atOut).filter(r => !/^\/auth\/|shared_places/.test(r.path));
    check('logout during sync: nothing more is sent once signed out', after.length === 0, JSON.stringify(after));
    const s2b = await S();
    check('…the interrupted sync records no upload mark and no sync time', !s2b.cloud?.mark && !s2b.cloud?.lastSyncAt, JSON.stringify(s2b.cloud));
    check('…and no coach message from that session is shown after the sign-out', !/old session/.test(await p.textContent('#toast').catch(() => '')));
    // Delete all my data, then B connects.
    await p.evaluate(() => { const i = document.getElementById('wipeConfirm'); i.value = 'DELETE'; i.dispatchEvent(new Event('input')); document.getElementById('wipeBtn').click(); });
    await p.waitForLoadState('load'); await p.waitForTimeout(2000);
    const s3 = await S();
    check('after "Delete all my data" nothing of A\'s is left', !s3.ownerUid && !s3.rehab?.active, JSON.stringify({ o: s3.ownerUid, r: s3.rehab }));
    if (await p.isVisible('#obSignIn').catch(() => false)) await p.click('#obSignIn'); else await p.click('#meBtn');
    await p.waitForTimeout(400);
    await signIn('b@example.com');
    const s4 = await S();
    check('…and B connects safely on the emptied phone', s4.ownerUid === 'client-b' && !!s4.cloud?.session, JSON.stringify({ o: s4.ownerUid }));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('test ran', false, e.stack); }
  await b.close();
  console.log(fails ? `owner-refusal: ${fails} FAILED` : 'owner-refusal: all pass'); process.exit(fails ? 1 : 0);
})();
