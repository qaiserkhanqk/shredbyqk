// Settings > Back up my data, with real taps at 375×667 (build 2, backend, 23 Dec 2026).
// Locked backup with photos: saved, checked unreadable, opened with the wrong and the right password, restored after
// the phone's data and photos were removed. Unlocked backup: still plain, restore asks first and Cancel changes nothing.
// A file that is not a backup, and a backup of another account, are refused. All data is made up.
// Run: node tests/backup-ui.cjs
const path = require('path'), fs = require('fs'), os = require('os');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const PW = 'made-up pass 42';

(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', acceptDownloads: true });
  await fixClock(c);
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const toMe = async () => {
    await p.evaluate(() => document.querySelector('.tabbar [data-tab=progress], [data-tab=progress]')?.click()); await p.waitForTimeout(500);
    if (!(await p.evaluate(() => document.querySelector('#progress').classList.contains('on')))) { await p.evaluate(() => document.querySelector('#meBtn, [data-go=progress]')?.click()); await p.waitForTimeout(500); }
    await p.evaluate(() => { for (let d = document.querySelector('#backupCard'); d; d = d.parentElement?.closest('details')) d.open = true; document.querySelector('#backupCard').scrollIntoView({ block: 'start' }); });
    await p.waitForTimeout(400);
  };
  const stored = () => p.evaluate(() => localStorage.getItem('shred_qk_v1') || '');
  const photoCount = () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').getAll(); q.onsuccess = async () => { const v = q.result; r.result.close(); res({ n: v.length, bytes: v[0]?.blob ? (await v[0].blob.arrayBuffer()).byteLength : 0, type: v[0]?.blob?.type || '', note: v[0]?.note || '' }); }; }; r.onerror = () => res({ n: -1 }); }));
  const download = async click => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), click()]); const f = path.join(os.tmpdir(), `shred-bk-${process.pid}-${Date.now()}.json`); await dl.saveAs(f); return { file: f, name: dl.suggestedFilename(), text: fs.readFileSync(f, 'utf8') }; };
  const msg = () => p.evaluate(() => { const m = document.querySelector('#bkMsg'); return m.hidden ? '' : m.textContent; });
  const tmp = [];
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { name: 'Sara' });
    // Made-up history and one made-up photo.
    await p.evaluate(() => { const S = window.__shred.S; S.sessions.push({ at: Date.now() - 864e5, ex: 'squat', reps: 5, kg: 40, note: 'MARK-PHONE' }); window.__shred.persist?.(); });
    await p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const t = r.result.transaction('photos', 'readwrite'); t.objectStore('photos').put({ at: 1766400000000, note: 'MARK-PHOTO', blob: new Blob([new Uint8Array(5000).fill(7)], { type: 'image/jpeg' }) }, 'k1'); t.oncomplete = () => { r.result.close(); res(); }; }; }));
    await p.waitForTimeout(300);
    if (!/MARK-PHONE/.test(await stored())) await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('shred_qk_v1')); o.sessions.push({ at: Date.now() - 864e5, ex: 'squat', reps: 5, kg: 40, note: 'MARK-PHONE' }); localStorage.setItem('shred_qk_v1', JSON.stringify(o)); location.reload(); });
    await p.waitForLoadState('load'); await p.waitForTimeout(1500);
    check('fixture: the phone holds a made-up set and a made-up photo', /MARK-PHONE/.test(await stored()) && (await photoCount()).n === 1);
    await toMe();

    // ---- first view
    check('the card says an unlocked file can be read by anyone', await p.evaluate(() => /Not locked: anyone who opens the file can read it/.test(document.querySelector('#bkOpen').textContent) && !document.querySelector('#bkOpen').hidden));
    check('password boxes are hidden until the lock is ticked', await p.evaluate(() => document.querySelector('#bkPwBox').hidden));
    check('one filled button at most on the card', await p.evaluate(() => document.querySelectorAll('#backupCard .cta').length) <= 1);

    // ---- unlocked: as before
    const plain = await download(() => p.click('#backupBtn')); tmp.push(plain.file);
    check('unlocked: a plain JSON file with the history readable', /MARK-PHONE/.test(plain.text) && Array.isArray(JSON.parse(plain.text).sessions) && /^shred-backup-\d{4}-\d\d-\d\d\.json$/.test(plain.name), plain.name);
    check('unlocked: no photos in the file', !JSON.parse(plain.text).photos && !/MARK-PHOTO/.test(plain.text));
    check('unlocked: the member is reminded the file is not locked', /not locked/.test(await msg()), await msg());

    // ---- locked
    await p.check('#bkLock'); await p.waitForTimeout(300);
    check('ticking the lock shows the password boxes and the warning', await p.evaluate(() => !document.querySelector('#bkPwBox').hidden && /no way to recover a lost password/i.test(document.querySelector('#bkWarn').textContent) && document.querySelector('#bkOpen').hidden), await p.evaluate(() => document.querySelector('#bkWarn').textContent));
    await p.fill('#bkPw', 'short'); await p.fill('#bkPw2', 'short'); await p.click('#backupBtn'); await p.waitForTimeout(200);
    check('a short password is refused in plain words, no file', /8 or more characters/.test(await msg()), await msg());
    await p.fill('#bkPw', PW); await p.fill('#bkPw2', PW + 'x'); await p.click('#backupBtn'); await p.waitForTimeout(200);
    check('two different entries are refused', /not the same/.test(await msg()), await msg());
    await p.fill('#bkPw2', PW); await p.check('#bkPhotos');
    const small = await p.evaluate(() => [...document.querySelectorAll('#backupCard button, #backupCard label.ghost, #backupCard label.check, #backupCard input[type=password]')].filter(el => el.getClientRects().length).map(el => ({ t: (el.textContent || el.id).trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) })).filter(x => x.h < 44));
    check('every control on the card is at least 44 px tall at 375×667', small.length === 0, JSON.stringify(small));
    check('no sideways scroll at 375 px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    const locked = await download(() => p.click('#backupBtn')); tmp.push(locked.file);
    const env = JSON.parse(locked.text);
    check('locked: the file is an envelope (PBKDF2, AES-GCM, 600,000 rounds)', env.locked === true && env.shredBackup === 2 && env.kdf.name === 'PBKDF2' && env.kdf.iter === 600000 && env.cipher.name === 'AES-GCM' && /-locked\.json$/.test(locked.name), locked.name);
    check('locked: nothing personal is readable in the file', !/MARK-PHONE|MARK-PHOTO|Sara|squat|sessions/.test(locked.text) && !locked.text.includes(PW));
    check('locked: the screen says it was saved with 1 photo and that the password cannot be recovered', /with 1 photo/.test(await msg()) && /cannot be recovered/.test(await msg()), await msg());
    check('locked: the password boxes are emptied afterwards', await p.evaluate(() => document.querySelector('#bkPw').value === '' && document.querySelector('#bkPw2').value === ''));

    // ---- the phone loses everything, then the locked file is restored
    await p.evaluate(() => new Promise(res => { const o = JSON.parse(localStorage.getItem('shred_qk_v1')); o.sessions = o.sessions.filter(x => x.note !== 'MARK-PHONE'); o.sessions.push({ at: Date.now(), ex: 'row', reps: 8, kg: 20, note: 'MARK-LATER' }); localStorage.setItem('shred_qk_v1', JSON.stringify(o)); const r = indexedDB.deleteDatabase('shred_photos'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
    await p.reload(); await p.waitForLoadState('load'); await p.waitForTimeout(1500); await toMe();
    check('fixture: the set and the photo are gone from the phone', !/MARK-PHONE/.test(await stored()) && (await photoCount()).n === 0);
    await p.setInputFiles('#restoreFile', locked.file); await p.waitForSelector('#bkOpenPw', { timeout: 8000 });
    check('a locked file asks for its password and changes nothing yet', /MARK-LATER/.test(await stored()) && await p.evaluate(() => /This backup is locked/.test(document.querySelector('#bkRestore').textContent)));
    await p.fill('#bkOpenPw', 'wrong password 1'); await p.click('#bkUnlock');
    await p.waitForFunction(() => /did not open the file/.test(document.querySelector('#bkMsg').textContent), null, { timeout: 20000 });
    check('a wrong password is refused and nothing is changed', /MARK-LATER/.test(await stored()) && !/MARK-PHONE/.test(await stored()));
    await p.fill('#bkOpenPw', PW); await p.click('#bkUnlock'); await p.waitForSelector('#bkDoRestore', { timeout: 20000 });
    const ask = await p.evaluate(() => document.querySelector('#bkRestore').textContent);
    check('the right password shows what the file holds and what it replaces', /1 photo/.test(ask) && /replaces what Shred has on this phone now/.test(ask) && /cannot be undone/.test(ask), ask);
    check('still nothing changed before "Restore" is pressed', /MARK-LATER/.test(await stored()));
    check('the member can save what is on the phone first', await p.isVisible('#bkKeep'));
    check('the button says it is working', await p.evaluate(() => { const b = document.querySelector('#bkDoRestore'); b.click(); return b.disabled && b.textContent === 'Restoring…'; })); await p.waitForTimeout(400);
    await p.waitForLoadState('load'); await p.waitForTimeout(2500);
    const s = await stored(), ph = await photoCount();
    check('after the reload the phone holds the backup, not the later data', /MARK-PHONE/.test(s) && !/MARK-LATER/.test(s));
    check('the photo is back, byte count and type intact', ph.n === 1 && ph.bytes === 5000 && ph.type === 'image/jpeg' && ph.note === 'MARK-PHOTO', JSON.stringify(ph));

    // ---- unlocked restore asks first; Cancel changes nothing
    await toMe();
    const other = { profile: { name: 'Backup', sex: 'male', heightCm: 180, weeklyGoal: 4 }, sessions: [{ at: 1766000000000, ex: 'deadlift', reps: 3, kg: 100, note: 'MARK-FILE' }], scans: [], checkins: [], plan: { days: [], time: '', place: '' }, cloud: { session: { access_token: 'MARK-TOKEN' } } };
    const of = path.join(os.tmpdir(), `shred-bk-plain-${process.pid}.json`); fs.writeFileSync(of, JSON.stringify(other)); tmp.push(of);
    await p.setInputFiles('#restoreFile', of); await p.waitForSelector('#bkDoRestore', { timeout: 8000 });
    check('an older, unlocked backup opens without a password and asks before replacing', /1 set/.test(await p.evaluate(() => document.querySelector('#bkRestore').textContent)) && !/MARK-FILE/.test(await stored()));
    await p.click('#bkCancel'); await p.waitForTimeout(200);
    check('Cancel closes the question and changes nothing', await p.evaluate(() => document.querySelector('#bkRestore').hidden) && /MARK-PHONE/.test(await stored()) && !/MARK-FILE/.test(await stored()));
    await p.setInputFiles('#restoreFile', of); await p.waitForSelector('#bkDoRestore', { timeout: 8000 }); await p.click('#bkDoRestore');
    await p.waitForTimeout(400); await p.waitForLoadState('load'); await p.waitForTimeout(2500);
    check('Restore replaces the data; a sign-in token in an old file is not restored', /MARK-FILE/.test(await stored()) && !/MARK-TOKEN/.test(await stored()) && !/MARK-PHONE/.test(await stored()));

    // ---- refused files
    await toMe();
    const junk = path.join(os.tmpdir(), `shred-bk-junk-${process.pid}.json`); fs.writeFileSync(junk, '<img src=x onerror="window.__xss=1">{"not":"a backup"}'); tmp.push(junk);
    await p.setInputFiles('#restoreFile', junk); await p.waitForTimeout(600);
    check('a file that is not a backup is refused in plain words, nothing runs', /not a Shred backup/.test(await msg()) && await p.evaluate(() => !window.__xss) && /MARK-FILE/.test(await stored()), await msg());
    const hostile = { ...other, profile: { ...other.profile, name: '<img src=x onerror="window.__xss=1">' }, sessions: [{ at: '<script>window.__xss=1</script>', ex: '"><svg onload="window.__xss=1">', reps: 1 }] };
    const hf = path.join(os.tmpdir(), `shred-bk-hostile-${process.pid}.json`); fs.writeFileSync(hf, JSON.stringify(hostile)); tmp.push(hf);
    await p.setInputFiles('#restoreFile', hf); await p.waitForSelector('#bkDoRestore', { timeout: 8000 });
    check('a backup with markup in its names is shown as text in the question', await p.evaluate(() => !window.__xss && !document.querySelector('#bkRestore img, #bkRestore svg, #bkRestore script')));
    await p.click('#bkCancel');
    // another account's backup while this phone holds an account's data
    await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('shred_qk_v1')); o.ownerUid = 'client-a'; localStorage.setItem('shred_qk_v1', JSON.stringify(o)); });
    await p.reload(); await p.waitForLoadState('load'); await p.waitForTimeout(1500); await toMe();
    const bf = path.join(os.tmpdir(), `shred-bk-b-${process.pid}.json`); fs.writeFileSync(bf, JSON.stringify({ ...other, ownerUid: 'client-b' })); tmp.push(bf);
    await p.setInputFiles('#restoreFile', bf); await p.waitForFunction(() => !document.querySelector('#bkRestore').hidden, null, { timeout: 8000 });
    check('a backup of a different account is refused while this phone holds data', await p.evaluate(() => /belongs to a different account/.test(document.querySelector('#bkRestore').textContent) && !document.querySelector('#bkDoRestore')));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('test ran', false, e.stack); }
  for (const f of tmp) { try { fs.unlinkSync(f); } catch {} }
  await b.close();
  console.log(fails ? `backup-ui: ${fails} FAILED of ${n}` : `backup-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
