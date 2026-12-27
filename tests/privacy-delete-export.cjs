// Safety and privacy build-out (22 Dec 2026): the backup file, "Delete all my data" and the next person on the phone,
// in the real app in Chromium against a fake coach server in memory (no account, no network, synthetic data only).
//   A  a made-up member (data/scenarios/general-fitness/w26.json plus marked records "ZQA…") is on the phone, with a
//      record in every kind of storage the app's inventory lists: the app state, the personal localStorage keys, every
//      personal IndexedDB database, the Cycle key store, the voice-cue database, sessionStorage and Cache Storage;
//   B  "Save backup file" downloads a file that holds every part of the app state and the records kept outside it,
//      without Apple Health readings and without the sign-in tokens;
//   C  "Delete all my data" (on a browser WITHOUT indexedDB.databases(), the harder case) leaves no marked record in
//      any storage;
//   D  a second account then signs in on the same phone: connected, and no marker of the first person is in storage,
//      on screen or in any request made for the second account.
// "B is refused while A's records are still there" is tests/owner-refusal.cjs. Run through the shared runner:
//   run-browser.sh "$PWD" tests/privacy-delete-export.cjs Asia/Dubai
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 500)}`}`); if (!ok) fails++; };

const USERS = { 'a@example.com': 'client-a', 'b@example.com': 'client-b' }, tokens = {}, log = [];
let n = 0;
function fakeSupabase(route) {
  const req = route.request(), u = new URL(req.url()), raw = req.postData() || '', body = raw ? JSON.parse(raw) : null;
  const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data == null ? '' : JSON.stringify(data) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  const who = tokens[(req.headers().authorization || '').replace('Bearer ', '')] || null;
  log.push({ path: u.pathname, search: decodeURIComponent(u.search), method: req.method(), who, raw });
  if (u.pathname === '/auth/v1/otp') return json(200, {});
  if (u.pathname === '/auth/v1/verify') { const id = USERS[body.email]; const t = 'TOKEN-ACCESS-' + ++n; tokens[t] = id; return json(200, { access_token: t, refresh_token: 'TOKEN-REFRESH-' + n, expires_in: 3600, user: { id, email: body.email } }); }
  if (u.pathname === '/rest/v1/rpc/join_coach') return json(200, 'QK');
  return json(200, []);
}
// Each database as the app itself creates it (name: [version, stores]); the marked record goes into the first store.
const SCHEMA = { shred_photos: [1, ['photos']], shred_skin: [1, ['photos']], shred_hair: [1, ['photos']], shred_scalp: [1, ['photos']], shred_rehab_imaging: [1, ['files']], 'shred-studio': [1, ['cues']], shred_cycle_keys: [2, ['meta', 'keys', 'records']] };
const DBS = Object.keys(SCHEMA);
setTimeout(() => { console.log('FAIL the test did not finish in 4 minutes'); process.exit(2); }, 240000).unref();
const LS = { shred_perflab_v1: JSON.stringify({ athletes: [{ id: 'a1', name: 'ZQA-ATHLETE', dob: '2011-01-01', parent: 'ZQA-PARENT' }] }), pulseLogs: JSON.stringify([{ bpm: 61, note: 'ZQA-PULSE' }]), pulseLog: JSON.stringify({ bpm: 61, note: 'ZQA-PULSE' }),
  qk_trackcompare_log: JSON.stringify([{ note: 'ZQA-COMPARE' }]), shred_food_photo_v1: JSON.stringify({ k: { name: 'ZQA-PHOTO' } }), shred_signup_draft: JSON.stringify({ name: 'ZQA-DRAFT' }), qk_demo_chat: JSON.stringify([{ text: 'ZQA-CHAT' }]) };

(async () => {
  const b = await launch(), ctx = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.route('https://fake.supabase.co/**', fakeSupabase);
  await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const outside = []; // anything that is not the app, the fake server or the fonts
  await ctx.route(u => !/^https:\/\/(shred\.local|fake\.supabase\.co|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && /^https?:/.test(u.href), r => { outside.push(r.request().url()); r.abort(); });
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(ROOT, 'js/cloud-config.js'), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
      if (body === src) throw new Error('cloud-config.js changed shape: update this stub');
      return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    if (p === '/zq-blank.html') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>blank</title>' });
    const f = path.join(ROOT, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const signIn = async email => {
    await p.evaluate(() => { const c = document.getElementById('coachLink'); if (c) { c.hidden = false; c.open = true; } });
    await p.fill('#clEmail', email); await p.click('#clSend'); await p.waitForTimeout(250);
    await p.fill('#clCode', '123456'); await p.click('#clVerify'); await p.waitForTimeout(1500);
  };
  const openAccount = async () => { if (await p.isVisible('#obSignIn').catch(() => false)) await p.click('#obSignIn'); else await p.click('#meBtn'); await p.waitForTimeout(400); };
  /** Every place the app can keep something, read back as one text (IndexedDB: every record of every store). */
  const everything = () => p.evaluate(async DBS => {
    const out = { ls: JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))), ss: JSON.stringify(Object.fromEntries(Object.keys(sessionStorage).map(k => [k, sessionStorage.getItem(k)]))), caches: await caches.keys(), idb: {} };
    const names = new Set(DBS); try { for (const d of await indexedDB.databases()) if (d.name) names.add(d.name); } catch {}
    for (const name of names) out.idb[name] = await new Promise(res => {
      setTimeout(() => res('timeout'), 8000);
      const r = indexedDB.open(name); r.onerror = () => res('error');
      r.onsuccess = async () => { const db = r.result, stores = [...db.objectStoreNames], rec = [];
        for (const s of stores) rec.push(...await new Promise(ok => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ok(q.result.map(v => { try { return JSON.stringify(v); } catch { return String(v); } })); q.onerror = () => ok(['error']); }));
        db.close(); res(rec.join('|')); };
    });
    return out;
  }, DBS);
  try {
    /* ---- A: the first person's phone ---- */
    await p.goto('https://shred.local/zq-blank.html'); // same origin, no app code: storage is filled before the app starts
    const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/scenarios/general-fitness/w26.json'), 'utf8')); delete base.__meta;
    const now = Date.now(), day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    Object.assign(base, { ownerUid: 'client-a', cloud: {},
      moodLog: [0, 1, 2].map(i => ({ day: day(now - i * 864e5), at: now - i * 864e5, mood: 2, energy: 1, note: 'ZQA-MOOD' })),
      longevity: { bloods: [{ id: 'vitd', value: 17.71, unit: 'ng/mL', at: now - 20 * 864e5, date: day(now - 20 * 864e5), lab: 'ZQA-LAB' }] },
      hormones: { strips: [{ date: day(now - 864e5), kind: 'lh', value: 12, note: 'ZQA-HORMONE' }] },
      family: { members: [{ id: 'm1', relation: 'mother', conditions: [{ id: 'diabetes2', name: 'ZQA-FAMILY', onsetAge: 51 }] }] },
      health: { data: { steps: { [day(now)]: 4321, note: 'ZQA-APPLEHEALTH' } }, asked: { steps: true }, granted: true, at: now, status: null },
      outside: [{ id: 'o1', at: now - 864e5, kind: 'run', name: 'ZQA-APPLEWORKOUT', min: 30 }] });
    base.profile = { ...base.profile, name: 'ZQA-NAME', nickname: 'ZQA-NICK', signedUp: true };
    await p.evaluate(async ({ base, LS, SCHEMA }) => {
      localStorage.setItem('shred_qk_v1', JSON.stringify(base));
      for (const [k, v] of Object.entries(LS)) localStorage.setItem(k, v);
      sessionStorage.setItem('zq_session', 'ZQA-SESSION');
      const c = await caches.open('shred-qk-vTEST'); await c.put('/zq-cached', new Response('ZQA-CACHE'));
      for (const [name, [version, stores]] of Object.entries(SCHEMA)) await Promise.race([new Promise((res, rej) => { const r = indexedDB.open(name, version);
        r.onupgradeneeded = () => { for (const s of stores) r.result.createObjectStore(s); }; r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked ' + name));
        r.onsuccess = () => { const db = r.result, t = db.transaction(stores[0], 'readwrite'); t.objectStore(stores[0]).put({ note: 'ZQA-IDB-' + name }, 'zq-seed'); t.oncomplete = () => { db.close(); res(); }; t.onerror = () => rej(t.error); }; }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('seeding ' + name + ' timed out')), 8000))]);
    }, { base, LS, SCHEMA });
    await p.goto('https://shred.local/'); await p.waitForTimeout(2500);
    const seeded = await everything();
    check('A: the phone holds the first person\'s records in every kind of storage', /ZQA-NAME/.test(seeded.ls) && /ZQA-ATHLETE/.test(seeded.ls) && /ZQA-SESSION/.test(seeded.ss) && seeded.caches.includes('shred-qk-vTEST') && DBS.every(d => seeded.idb[d]?.includes('ZQA-IDB-' + d)), JSON.stringify(seeded.idb));
    await openAccount(); await signIn('a@example.com');
    const sa = await S();
    check('A: the owner is signed in', sa.ownerUid === 'client-a' && !!sa.cloud?.session, JSON.stringify(sa.cloud).slice(0, 200));

    /* ---- B: the backup file ---- */
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('backupBtn').click())]);
    const text = fs.readFileSync(await dl.path(), 'utf8'), file = JSON.parse(text), stored = await S();
    check('B: the file is named as a backup', /^shred-backup-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    const EXCEPT = ['_rev', '_parent', 'health', 'outside', 'burns', 'cloud'];
    const canon = v => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));
    // 27 Dec 2026, deliberate (js/hormones.js withoutHealth, 26 Dec): what she typed is in the file; readings that came from
    // Apple Health are not, and are read again after a restore. So hormones are compared by that rule, not left out.
    const typed = rows => (rows || []).filter(x => x.source !== 'health'), h0 = stored.hormones;
    if (h0) stored.hormones = { ...h0, strips: typed(h0.strips), temps: typed(h0.temps), pregnancy: null };
    const missing = Object.keys(stored).filter(k => !EXCEPT.includes(k) && stored[k] !== undefined && canon(file[k]) !== canon(stored[k]));
    check(`B: every part of the app state (${Object.keys(stored).length} keys) is in the file as stored`, !missing.length, missing.join(', '));
    check('B: mood notes, blood results, hormone strips and family history are in the person\'s own file', ['ZQA-MOOD', 'ZQA-LAB', 'ZQA-HORMONE', 'ZQA-FAMILY', 'ZQA-NAME'].every(m => text.includes(m)));
    check('B: the records kept outside the app state are in the file', ['shred_perflab_v1', 'pulseLogs', 'pulseLog', 'qk_trackcompare_log', 'shred_food_photo_v1'].every(k => typeof file.otherRecords?.[k] === 'string') && /ZQA-ATHLETE/.test(file.otherRecords.shred_perflab_v1), JSON.stringify(Object.keys(file.otherRecords || {})));
    check('B: Apple Health readings are not copied into the file', !/ZQA-APPLEHEALTH|ZQA-APPLEWORKOUT/.test(text));
    check('B: the sign-in tokens are not in the file', !/TOKEN-ACCESS|TOKEN-REFRESH/.test(text), (text.match(/.{60}TOKEN-(ACCESS|REFRESH).{20}/) || [])[0]);
    check('B: the app lock and switches are not in the file', !('qk_lock_v1' in (file.otherRecords || {})) && !Object.keys(file.otherRecords || {}).some(k => /flags/.test(k)));

    /* ---- C: Delete all my data, without indexedDB.databases() ---- */
    await p.evaluate(() => { Object.defineProperty(indexedDB, 'databases', { value: undefined, configurable: true });
      const i = document.getElementById('wipeConfirm'); i.value = 'DELETE'; i.dispatchEvent(new Event('input')); document.getElementById('wipeBtn').click(); });
    await p.waitForTimeout(4500); await p.waitForLoadState('load'); await p.waitForTimeout(2500);
    const after = await everything(), flat = JSON.stringify(after);
    check('C: no marked record is left in localStorage', !/ZQA/.test(after.ls), (after.ls.match(/.{40}ZQA.{30}/) || [])[0]);
    check('C: …nor in sessionStorage', !/ZQA/.test(after.ss), after.ss);
    check('C: …nor in Cache Storage', !after.caches.includes('shred-qk-vTEST'), after.caches.join(', '));
    const left = DBS.filter(d => /ZQA/.test(after.idb[d] || ''));
    check('C: …nor in any database, named one by one (no indexedDB.databases)', !left.length, left.join(', '));
    check('C: nothing marked anywhere', !/ZQA/.test(flat), (flat.match(/.{40}ZQA.{30}/) || [])[0]);
    const s3 = await S();
    check('C: the phone belongs to nobody and nobody is signed in', !s3.ownerUid && !s3.cloud?.session && !(s3.sessions || []).length && !s3.profile?.name, JSON.stringify({ o: s3.ownerUid, c: s3.cloud }));
    check('C: the screen shows nothing of the first person', !/ZQA/.test(await p.evaluate(() => document.body.innerText + document.body.innerHTML)));

    /* ---- D: the next person ---- */
    const mark = log.length;
    await openAccount(); await signIn('b@example.com'); await p.waitForTimeout(1500);
    const s4 = await S(), forB = log.slice(mark); // every request from the second sign-in on (the sign-in itself carries no token yet)
    check('D: the second account connects on the emptied phone', s4.ownerUid === 'client-b' && !!s4.cloud?.session, JSON.stringify({ o: s4.ownerUid }));
    check('D: requests were made for the second sign-in, none with the first account\'s token', forB.length > 0 && !forB.some(r => r.who === 'client-a'), forB.map(r => `${r.who}:${r.path}`).join(' '));
    const leak = forB.find(r => /ZQA|client-a/.test(r.raw + r.search + r.path));
    check('D: none of them carries anything of the first person', !leak, leak && (leak.path + ' ' + leak.raw).slice(0, 300));
    const fin = await everything();
    check('D: storage holds nothing of the first person', !/ZQA|client-a/.test(JSON.stringify(fin)), (JSON.stringify(fin).match(/.{40}(ZQA|client-a).{30}/) || [])[0]);
    check('D: the screen shows nothing of the first person', !/ZQA/.test(await p.evaluate(() => document.body.innerText + document.body.innerHTML)));
    check('no request went anywhere but the app and its coach server', !outside.length, [...new Set(outside)].join(' | '));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('test ran', false, e.stack); }
  await b.close();
  console.log(fails ? `privacy-delete-export: ${fails} FAILED` : 'privacy-delete-export: all pass');
  process.exit(fails ? 1 : 0);
})();
