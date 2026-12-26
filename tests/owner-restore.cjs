// Restoring a backup while other work is running (owner.md open item 3, 19 Dec 2026, branch claude/fu-pin).
// "Restore" writes the backup to the phone, then reloads after 800 ms. Before the fix, any save in that window (a sync
// finishing, a coach answer arriving) wrote the old in-memory data back over the backup: the person saw "Restored",
// and after the reload had their old data, with the backup gone. Runs the real app in Chromium against a fake Supabase.
// Run: NODE_PATH=<playwright> node tests/owner-restore.cjs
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
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    if (await p.isVisible('#obSignIn').catch(() => false)) await p.click('#obSignIn'); else await p.click('#meBtn');
    await p.waitForTimeout(400);
    await signIn('a@example.com');
    await p.evaluate(() => { const S = window.__shred.S; S.sessions = [{ at: Date.now() - 864e5, ex: 'squat', reps: 5, kg: 40, note: 'ON-PHONE' }]; });
    // A sync is in flight (its uploads wait on the server) when the person restores a backup file.
    hold = true;
    await p.fill('#clInvite', 'QKTEST'); await p.click('#clJoin');
    for (let i = 0; i < 40 && !held.length; i++) await p.waitForTimeout(100);
    check('a sync is under way (an upload is waiting on the server)', held.length > 0, held.length);
    const backup = { profile: { name: 'Backup', sex: 'male', heightCm: 180, weeklyGoal: 4 }, sessions: [{ at: Date.now() - 5 * 864e5, ex: 'deadlift', reps: 3, kg: 100, note: 'FROM-BACKUP' }], scans: [], checkins: [], plan: { days: [], time: '', place: '' } };
    const file = path.join(require('os').tmpdir(), `shred-restore-${process.pid}.json`); fs.writeFileSync(file, JSON.stringify(backup));
    await p.evaluate(() => { const i = document.getElementById('restoreFile'); i.closest('details')?.setAttribute('open', ''); });
    // 23 Dec 2026, deliberate change: restore now shows what the file holds and waits for "Restore" (js/backup-ui.js),
    // so the test presses it. Every check below is unchanged: the backup is written, survives the interrupted sync and the reload.
    // 24 Dec 2026, deliberate change: the file used to be deleted straight after it was chosen. Restore now reads it a moment
    // later (the screen is loaded on demand), so the page found no file. First that case is checked on purpose: a file that has
    // gone gives plain words, not the browser's own error. Then the real restore runs with the file still there.
    const gone = file + '.gone'; fs.writeFileSync(gone, JSON.stringify(backup));
    // 26 Dec 2026: on some runs the page read the file before it was deleted, so nothing had gone. The page's own read now
    // waits until the file is deleted; the read and its error are still the browser's own.
    await p.evaluate(() => { const real = File.prototype.text; window.__goneNow = new Promise(r => { window.__fileGone = r; }); File.prototype.text = async function () { await window.__goneNow; File.prototype.text = real; return real.call(this); }; });
    await p.setInputFiles('#restoreFile', gone); fs.unlinkSync(gone); await p.evaluate(() => window.__fileGone());
    for (let i = 0; i < 80 && !(await p.evaluate(() => document.getElementById('bkMsg')?.textContent)); i++) await p.waitForTimeout(100);
    check('a file that has gone gives plain words', await p.evaluate(() => document.getElementById('bkMsg')?.textContent) === 'That file could not be read.', await p.evaluate(() => document.getElementById('bkMsg')?.textContent));
    await p.setInputFiles('#restoreFile', file);
    await p.waitForSelector('#bkDoRestore', { timeout: 8000 }); fs.unlinkSync(file); await p.click('#bkDoRestore');
    await p.waitForTimeout(150);
    check('the backup is written to the phone', await p.evaluate(() => /FROM-BACKUP/.test(localStorage.getItem('shred_qk_v1') || '')));
    // The sync's answers arrive before the page reloads (it waits 800 ms).
    hold = false; while (held.length) held.shift()(); await p.waitForTimeout(300);
    check('…and is still there when the interrupted sync finishes', await p.evaluate(() => /FROM-BACKUP/.test(localStorage.getItem('shred_qk_v1') || '')));
    await p.waitForLoadState('load'); await p.waitForTimeout(2500);
    const s = await S();
    check('after the reload the phone holds the restored backup', (s.sessions || []).some(x => x.note === 'FROM-BACKUP') && !(s.sessions || []).some(x => x.note === 'ON-PHONE'), JSON.stringify((s.sessions || []).map(x => x.note)));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('test ran', false, e.stack); }
  await b.close();
  console.log(fails ? `owner-restore: ${fails} FAILED` : 'owner-restore: all pass'); process.exit(fails ? 1 : 0);
})();
