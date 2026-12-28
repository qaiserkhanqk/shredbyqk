// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// The Genes screen in the real app: the Longevity row opens the guide; an adult can keep one private, locked note and
// delete it; a minor cannot; nothing reaches the main record. Run: node tests/genes-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

(async () => {
  const b = await launch(), errs = [], sent = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => { sent.push(`${r.request().url()} ${r.request().postData() || ''}`); r.abort(); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageBand = '18+'; });
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(400);
    // 27 Dec 2026, deliberate (QK: way too crowded): this tile sits in the row called "More checks".
    check('Longevity: the Genes row is a button with no "coming soon"', !!(await p.$('#lgBio button[data-bio=genes][data-go=genes]')) && !/coming soon/i.test(await p.textContent('#lgBio'))); await p.click('#lgMore > summary'); await p.waitForTimeout(200); await p.click('#lgBio [data-bio=genes]'); await p.waitForTimeout(500);
    check('Genes screen opens, with Back to Longevity', await p.isVisible('#genes #gnGuide') && (await p.getAttribute('#genes > .back', 'data-back')) === 'longevity');
    const guide = await p.textContent('#gnGuide');
    check('guide: can, cannot, who explains a result, what the app never does', /What a gene report can tell you/.test(guide) && /What it cannot/.test(guide) && /genetic counsellor or your doctor/.test(guide) && /does not order gene tests, read DNA files/.test(guide));
    check('guide: detail is folded', await p.evaluate(() => !document.querySelector('#gnBefore').open));
    check('no file input anywhere on the screen', (await p.$$('#genes input[type=file]')).length === 0);
    check('one filled button at most', (await p.$$('#genes .cta')).length <= 1);
    // The note
    await p.click('#gnAdd'); await p.waitForTimeout(200);
    await p.fill('#gnLab', 'City Hospital genetics clinic'); await p.fill('#gnText', 'ZZMARK told me to come back in two years.');
    await p.click('#gnSave'); await p.waitForTimeout(200);
    check('saving without the three ticks is refused, and the typed words stay', /Tick all three/.test(await p.textContent('#gnErr')) && (await p.inputValue('#gnText')).includes('ZZMARK'));
    for (const i of [0, 1, 2]) await p.check(`[data-gnok="${i}"]`);
    await p.fill('#gnText', 'rs429358 rs7412 rs1801133 all listed'); await p.click('#gnSave'); await p.waitForTimeout(200);
    check('pasted raw genetic data is refused', /raw genetic data/.test(await p.textContent('#gnErr')));
    await p.fill('#gnText', 'ZZMARK told me to come back in two years.'); await p.click('#gnSave'); await p.waitForTimeout(500);
    check('saved note shows, with Delete', /City Hospital genetics clinic/.test(await p.textContent('#gnSaved')) && /ZZMARK/.test(await p.textContent('#gnSavedText')) && await p.isVisible('#gnDelete'));
    const where = await p.evaluate(async () => {
      const inS = JSON.stringify(window.__shred.S).includes('ZZMARK'), inLs = Object.keys(localStorage).some(k => (localStorage.getItem(k) || '').includes('ZZMARK'));
      const db = await new Promise((res, rej) => { const r = indexedDB.open('shred_genes'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const rec = await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get('note'); q.onsuccess = () => res(q.result); });
      const key = await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get('key'); q.onsuccess = () => res(q.result); }); db.close();
      return { inS, inLs, cipher: !!rec && !JSON.stringify(rec).includes('ZZMARK'), keyLocked: !!key && key.extractable === false };
    });
    check('the note is not in the main record or localStorage; the database holds ciphertext and a locked key', !where.inS && !where.inLs && where.cipher && where.keyLocked, JSON.stringify(where));
    // Survives leaving and coming back
    await p.click('#genes > .back'); await p.waitForTimeout(300); await p.click('#lgBio [data-bio=genes]'); await p.waitForTimeout(400);
    check('the note is still there after leaving the screen', /ZZMARK/.test(await p.textContent('#gnNote')));
    check('the Longevity row still shows no value', !(await p.$('#lgBio [data-bio=genes] .bio-val')));
    await p.click('#gnDelete'); await p.waitForTimeout(500);
    const after = await p.evaluate(async () => { const db = await new Promise(res => { const r = indexedDB.open('shred_genes'); r.onsuccess = () => res(r.result); }); const n = await new Promise(res => { const q = db.transaction('kv').objectStore('kv').count(); q.onsuccess = () => res(q.result); }); db.close(); return n; });
    check('delete: the note and its key are gone, and the screen offers "Add my note" again', after === 0 && await p.isVisible('#gnAdd') && !/ZZMARK/.test(await p.textContent('#genes')));
    // Under 18: guide only
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 16; S.profile.ageBand = 'under18'; });
    await p.click('#genes > .back'); await p.waitForTimeout(300); await p.click('#lgBio [data-bio=genes]'); await p.waitForTimeout(400);
    check('under 18: the guide shows, the note says adults only, nothing to add', await p.isVisible('#gnGuide') && /For adults only/.test(await p.textContent('#gnNote')) && !(await p.$('#gnAdd')));
    check('nothing typed here left the phone', !sent.some(x => /ZZMARK|City Hospital/.test(x)), sent.join(' | ').slice(0, 300));
    await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/genes.png'), fullPage: true });
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL exception', e.message); } finally { await b.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
