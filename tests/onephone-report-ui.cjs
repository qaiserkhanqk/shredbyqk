// One-phone brief §3 (QK, 22 Dec 2026): bring your own blood report, in the real app at iPhone 12 Pro size.
// Add report (paste, photo, scanned PDF, by hand) → the printed line beside each value → tick → save → same report again
// adds nothing → a draft survives closing the app → one safety banner with the same words on Home, Longevity and Blood
// results → conflicts settled by the person → Studio share view hides watch and clinic VO2 (45.2 and 49.9) everywhere.
// Synthetic reports only (tests/fixtures/synthetic-reports.mjs). Screenshots: docs/review/one-phone-2026-12-22/screens.
//   node tests/onephone-report-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/review/one-phone-2026-12-22/screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); };
const K = 'shred_qk_v1';
// A 1x1 PNG, and a "scanned" PDF whose only page is one JPEG picture (bytes are a stub: the app must not need to decode it).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
function scannedPdf() {
  const jpg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(64, 0x20), Buffer.from([0xFF, 0xD9])]);
  const head = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> >>\nendobj\n'
    + `4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, 'latin1');
  return Buffer.concat([head, jpg, Buffer.from('\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF', 'latin1')]);
}
(async () => {
  const { PK_REPORT, UAE_REPORT, TWO_VISITS } = await import('./fixtures/synthetic-reports.mjs');
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const outside = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: process.env.TZ || 'Asia/Dubai' });
    await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://shred.local/')) return serve(r); if (/^(blob|data):/.test(u)) return r.continue(); outside.push(u); r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const write = fn => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); (0, eval)('(' + f + ')')(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, fn.toString()]);
    const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(250); };
    const text = sel => p.textContent(sel).then(t => (t || '').replace(/\s+/g, ' ').trim()).catch(() => '');
    const shot = async name => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
    const home = async () => { await p.goto('https://shred.local/'); await p.waitForTimeout(700); };
    const bloods = async () => { await p.evaluate(() => window.__shred.tab('bloods')); await p.waitForSelector('#lgBloods #bdHead', { timeout: 15000 }); await p.waitForTimeout(300); };
    const openAdd = async () => { if (!(await p.isVisible('#bdAdd'))) await tap('[data-bdup]'); };
    const paste = async lines => { await openAdd(); if (!(await p.isVisible('#biPasteText'))) await tap('[data-bipaste]'); await p.fill('#biPasteText', lines.join('\n')); await tap('[data-bipastego]'); await p.waitForTimeout(250); };

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { goal: 'muscle', name: 'Test Patient Alpha' }); await p.waitForTimeout(200);
    await write(S => { S.profile.sex = 'male'; }); await home();

    /* 1. Add report is easy to find, and works with no account, device or permission */
    await p.click('.tabs [data-tab=longevity]').catch(() => {}); await p.waitForTimeout(400);
    await bloods();
    check('Blood results: one main action, "Add report"', /Add report/.test(await text('[data-bdup]')) && await p.isVisible('[data-bdup]'), await text('[data-bdup]'));
    check('no results yet is said plainly, never shown as zero or normal', /No results yet/.test(await text('#bdHead')) && !/all inside|within/i.test(await text('#bdHead')), await text('#bdHead'));
    await openAdd();
    const src = await text('#biSources');
    check('ways in: take a photo, choose photos, PDF, paste, type', await p.$('#biCam') && await p.$('#biPhoto') && await p.$('#bdPdf') && await p.isVisible('[data-bipaste]') && await p.isVisible('[data-bimanual]'), src);
    check('camera input asks for the back camera, gallery input allows several photos', await p.$eval('#biCam', e => e.getAttribute('capture') === 'environment' && e.accept === 'image/*') && await p.$eval('#biPhoto', e => e.multiple));
    check('says the file stays on the phone', /stays on this phone/.test(src) && /never uploaded/.test(src), src);
    await shot('01-add-report-ways-in');

    /* 2. Paste a Pakistani-layout report: the printed line sits beside each proposed value */
    await paste(PK_REPORT);
    const rev = await text('#lgReview');
    check('review: found 9, nothing ticked, Save off', /We read 9 results from your report/.test(rev) /* 22 Dec 2026: wording changed from "Found 9 on 1 page" after QK's first run on his iPhone */ && !(await p.$('#lgReview input[data-lgkeep]:checked')) && await p.isDisabled('[data-lgbkeep]'), rev.slice(0, 200));
    check('review: sample date and time from the report', (await p.inputValue('#lgbRDate')) === '2026-12-12' && (await p.inputValue('[data-bitime="0"]')) === '08:15');
    check('review: sample type read', (await p.inputValue('[data-bispec="0"]')) === 'Serum');
    check('review: printed name shown; it matches the profile so no extra tick', /TEST PATIENT ALPHA/.test(await text('#biMember')) && /Matches your name/.test(await text('#biMember')) && !(await p.$('#lgbMine')));
    const glu = await p.$eval('[data-lgkeep="0"]', el => { const row = el.closest('.bi-row'); return { name: row.querySelector('b').textContent, snip: row.querySelector('.bi-snip')?.textContent, mark: row.querySelector('.bi-snip mark')?.textContent, label: el.getAttribute('aria-label') }; });
    check('row: original line beside the value, the number marked', /Glucose Fasting\s+92\s+mg\/dL\s+70 - 99/.test(glu.snip || '') && glu.mark === '92', glu);
    check('row: the tick is labelled for a screen reader', /92 mg\/dL matches my report/.test(glu.label || ''), glu.label);
    check('review: a result in words is kept under other lines, not scored', /Other lines on the report \(1\)/.test(rev) && /Widal/.test(await text('#biOther')) && /not a normal result/.test(await text('#biOther')), await text('#biOther'));
    check('review: grouped thousands kept as printed beside the number', /2,45,000/.test(await p.$eval('[data-birow] >> nth=7', () => '').catch(() => '') || await text('#lgReview')));
    await shot('02-check-each-result');

    /* 3. The draft survives closing the app */
    check('draft is stored as text rows only', await p.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)).longevity.importDraft; return !!d && d.collections[0].rows.length === 9 && !/blob:|data:image/.test(JSON.stringify(d)); }, K));
    await home(); await bloods();
    check('after a reload: "Carry on with your report", rows still there', /Carry on with your report/.test(await text('[data-bdup]')) && /We read 9 results/.test(await text('#lgReview')), await text('[data-bdup]'));

    /* 4. Changing a value unticks it; then save */
    await tap('[data-lgball]');
    check('tick all: Save 9 confirmed', /Save 9 confirmed/.test(await text('[data-lgbkeep]')));
    await tap('[data-birow] [data-biedit]:not([data-biedit=""])');
    await p.fill('[data-bif=value]', '93'); await p.dispatchEvent('[data-bif=value]', 'change'); await tap('[data-biedit=""]');
    check('a changed value has to be ticked again', !(await p.isChecked('[data-lgkeep="0"]')) && /Save 8 confirmed/.test(await text('[data-lgbkeep]')), await text('[data-lgbkeep]'));
    await tap('[data-birow] [data-biedit]:not([data-biedit=""])'); await p.fill('[data-bif=value]', '92'); await p.dispatchEvent('[data-bif=value]', 'change'); await tap('[data-biedit=""]');
    await p.check('[data-lgkeep="0"]'); await tap('[data-lgbkeep]');
    let S = await read();
    check('saved: 9 results, one blood draw, under the sample date', S.longevity.bloods.length === 9 && new Set(S.longevity.bloods.map(e => e.draw)).size === 1 && S.longevity.bloods.every(e => e.drawDate === '2026-12-12' && e.confirmed === true), S.longevity.bloods.length);
    check('saved: printed line kept with each value; no document kept', S.longevity.bloods.every(e => e.src?.line) && !/blob:|data:image|data:application/.test(JSON.stringify(S.longevity)));
    check('saved: other line kept; draft cleared', S.longevity.otherRows?.length === 1 && S.longevity.importDraft == null);
    check('header now dated 12 Dec', /Your last results: 12 Dec/.test(await text('#bdHeadLine')), await text('#bdHeadLine'));
    await shot('03-saved-results');

    /* 5. The same report again adds nothing */
    await paste(PK_REPORT); await tap('[data-lgball]');
    check('same report again: "Already saved"', await p.isVisible('#lgbDup'));
    await tap('[data-lgbkeep]'); S = await read();
    check('same report again: still 9, no conflict', S.longevity.bloods.length === 9 && !(await p.$('#bdAlerts [data-ba=conflict]')), S.longevity.bloods.length);

    /* 6. Decimal comma and a UAE layout with another name */
    await paste(UAE_REPORT);
    const hb = await p.$$eval('.bi-row', rows => rows.map(r => r.textContent.replace(/\s+/g, ' ')).find(t => /HbA1c/.test(t)));
    check('HbA1c 5,3 is proposed as 5.3 with the printed 5,3 beside it and a note; never 5', /5\.3 %/.test(hb) && /5,3/.test(hb) && /Printed with a comma/.test(hb) && !/\b5 %/.test(hb), hb);
    check('another name on the report: must be confirmed as mine', await p.isVisible('#lgbMine') && /Test Patient Beta/.test(await text('#biMember')));
    await tap('[data-lgball]'); await tap('[data-lgbkeep]');
    check('not saved until confirmed as mine', (await read()).longevity.bloods.length === 9 && /yours/.test(await text('#lgbProblems')), await text('#lgbProblems'));
    await tap('[data-lgbdrop]');
    check('discard clears the draft', (await read()).longevity.importDraft == null && !(await p.$('#lgReview')));

    /* 7. One file, two visits → two samples, both saved */
    await paste(TWO_VISITS);
    check('two dated sections → two samples on the check screen', (await p.$$('.bi-col')).length === 2 && /1 page, 2 sample dates/.test(await text('#lgReview')), await text('#lgReview'));
    await tap('[data-lgball]'); await tap('[data-lgbkeep]'); S = await read();
    check('both HbA1c values saved on their own dates', S.longevity.bloods.filter(e => e.id === 'hba1c').map(e => e.drawDate).sort().join() === '2026-03-01,2026-09-01,2026-12-12', S.longevity.bloods.filter(e => e.id === 'hba1c').map(e => e.drawDate));

    /* 8. A photo the phone cannot read: the picture beside a typing form; the picture is never stored */
    await openAdd(); await p.setInputFiles('#biPhoto', { name: 'report.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(500);
    check('photo: shown beside the form (in memory only)', await p.isVisible('#biPic img') && /^blob:/.test(await p.$eval('#biPic img', i => i.src)));
    await p.fill('#lgbRDate', '2026-12-18'); await p.dispatchEvent('#lgbRDate', 'change'); await p.waitForTimeout(200);
    await p.selectOption('#biNewId', 'k'); await p.fill('#biNewVal', '4,4'); await tap('[data-biadd]');
    check('typed row appears, comma read as a decimal, not yet ticked', /Potassium 4[.,]4 mmol\/L/.test(await text('#lgReview')) && !(await p.$('#lgReview input[data-lgkeep]:checked')), await text('.bi-row'));
    await shot('04-photo-beside-typing');
    await tap('[data-bilater]');
    check('finish later: nothing of the picture is stored', await p.evaluate(k => !/blob:|data:image|iVBOR/.test(localStorage.getItem(k)), K));
    await home(); await bloods();
    check('after a reload the typed row is still there; the app says the picture is not kept', /Potassium/.test(await text('#lgReview')) && await p.isVisible('#biPicGone'), await text('#lgReview'));
    await tap('[data-lgbdrop]');

    /* 9. A scanned PDF: its page picture beside the form, read on the phone */
    await openAdd(); await p.setInputFiles('#bdPdf', { name: 'scan.pdf', mimeType: 'application/pdf', buffer: scannedPdf() }); await p.waitForTimeout(700);
    check('scanned PDF: page shown beside the typing form', !!(await p.$('#biPic img')) && await p.isVisible('#biAddFold'), await text('#bdAdd'));
    await tap('[data-lgbdrop]');
    // The page's own font stylesheet is asked for on each load (index.html); nothing else may go out, and never a report.
    const went = outside.filter(u => !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u));
    check('reading reports sent nothing off the phone (only the page font stylesheet was requested)', went.length === 0, went.slice(0, 3));

    /* 10. Conflict: two values for one sample. Same state whichever was saved first; the person settles it */
    const seedConflict = order => write(new Function('S', `const at = new Date('2026-12-05T12:00').getTime(), mk = v => ({ id: 'glucose', si: v, unit: 'mmol/L', value: v, at, draw: 'r20261205-t', drawDate: '2026-12-05', via: 'report', confirmed: true });
      S.longevity.bloods = S.longevity.bloods.filter(e => e.draw !== 'r20261205-t').concat(${order}.map(mk));`));
    await seedConflict('[4.6, 6.5]'); await home();
    const c1 = await text('#baToday');
    await seedConflict('[6.5, 4.6]'); await home();
    const c2 = await text('#baToday');
    check('Home: the conflict is shown, with both values to choose from', /Two different Fasting glucose values/.test(c1) && /Keep 4\.6 mmol\/L/.test(c1) && /Keep 6\.5 mmol\/L/.test(c1) && /neither is used/.test(c1), c1);
    check('Home: same unresolved state in either order', c1 === c2, [c1, c2]);
    await shot('05-home-conflict');
    await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForTimeout(700);
    check('Longevity: the same conflict banner', (await text('#lgAlerts')).replace('Open blood results', '') === c1.replace('Open blood results', ''), await text('#lgAlerts'));
    await bloods();
    check('Blood results: the same conflict banner; glucose of that day is in no card', /Two different Fasting glucose values/.test(await text('#bdAlerts')) && !/4\.6 mmol|6\.5 mmol/.test(await text('#bdLatest')), await text('#bdLatest'));
    await tap('#bdAlerts [data-bakeep][data-bai="0"]'); S = await read();
    const g = S.longevity.bloods.filter(e => e.draw === 'r20261205-t');
    check('choosing 4.6 settles it; 6.5 is kept as history', g.length === 2 && g.find(e => e.si === 6.5)?.superseded && !g.find(e => e.si === 4.6)?.superseded && !(await p.$('#bdAlerts [data-ba=conflict]')), g);

    /* 11. Potassium 7.2 alone, no age, no panel: urgent, same words on every screen */
    await write(S => { delete S.profile.age; delete S.profile.dob; const at = new Date('2026-12-20T12:00').getTime(); S.longevity.bloods = [{ id: 'k', si: 7.2, unit: 'mmol/L', value: 7.2, at, via: 'typed' }]; S.longevity.lgHidden = { bio: true, fit: true, met: true, rec: true }; });
    await home();
    const u1 = await text('#baToday [data-ba=urgent]');
    check('Home: potassium 7.2 is urgent with what to do today', /Potassium 7\.2 mmol\/L/.test(u1) && /far outside the usual range/.test(u1) && /today/.test(u1) && await p.isVisible('#baToday [data-ba=urgent]'), u1);
    check('Home: the banner comes before the day\'s cards', await p.evaluate(() => { const a = document.getElementById('baToday'), cards = [...document.querySelectorAll('#today > .card:not([hidden])')]; return !cards.length || cards.every(c => c.id === 'faithCard' || (a.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
    await shot('06-home-urgent');
    await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForTimeout(700);
    const u2 = await text('#lgAlerts [data-ba=urgent]');
    await bloods(); const u3 = await text('#bdAlerts [data-ba=urgent]');
    check('Longevity and Blood results: word for word the same alert', u1 === u2 && u1 === u3, [u2, u3]);
    // …and it is not buried by a conflict elsewhere.
    await write(S => { const at = new Date('2026-12-05T12:00').getTime(); S.longevity.bloods.push({ id: 'glucose', si: 4.6, unit: 'mmol/L', value: 4.6, at }, { id: 'glucose', si: 6.5, unit: 'mmol/L', value: 6.5, at }); });
    await home();
    check('with a conflict present, the urgent alert is still first', await p.evaluate(() => { const items = [...document.querySelectorAll('#baToday .ba-item')].map(i => i.dataset.ba); return items[0] === 'urgent' && items.includes('conflict'); }), await text('#baToday'));

    /* 12. A serious value that is not confirmed yet: asked to check, never shown as confirmed */
    await write(S => { S.longevity.bloods = []; }); await home(); await bloods();
    await paste(['Patient Name: TEST PATIENT ALPHA', 'Collected: 20/12/2026', 'Potassium 7.2 mmol/L', 'HbA1c 5.4 %']);
    check('check screen: the serious row is marked', /would need urgent attention/.test(await text('#lgReview')), await text('#lgReview'));
    await tap('[data-bilater]'); await home();
    const v = await text('#baToday');
    check('Home: "Check this result" for the unconfirmed 7.2, not the confirmed wording', /Check this result: Potassium/.test(v) && /have not confirmed it yet/.test(v) && !/far outside the usual range/.test(v) && !(await p.$('#baToday [data-ba=urgent]')), v);
    check('unconfirmed value is in no result list', (await read()).longevity.bloods.length === 0);
    await bloods(); await p.check('[data-lgkeep="0"]'); await tap('[data-lgbkeep]'); await home();
    check('once ticked and saved it becomes the urgent alert', await p.isVisible('#baToday [data-ba=urgent]') && /far outside the usual range/.test(await text('#baToday')), await text('#baToday'));

    /* 13. Correct and remove keep history; Undo works (also in tests/labs-ui.cjs) */
    check('no page errors (classic)', !errs.length, errs.join(' | '));
    await c.close();

    /* 14. Studio share view: no value anywhere, including watch 45.2 and clinic 49.9 */
    const c2x = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: process.env.TZ || 'Asia/Dubai' });
    await c2x.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://shred.local/')) return serve(r); if (/^(blob|data):/.test(u)) return r.continue(); r.fulfill({ status: 200, body: '' }); });
    const q = await c2x.newPage(), errs2 = []; q.on('pageerror', e => errs2.push(e.message)); q.on('dialog', d => d.accept());
    await q.goto('https://shred.local/?qkTheme=studio'); await q.waitForTimeout(500);
    await signUp(q, { route: 'physical', gender: 'man', age: 34, name: 'Test Patient Alpha' }); await q.waitForTimeout(800);
    await q.waitForFunction(k => localStorage.getItem(k), K, { timeout: 20000 });
    await q.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)), at = new Date('2026-12-12T08:15').getTime();
      S.longevity = { ...(S.longevity || {}), bloods: [{ id: 'ldl', si: 3.1, unit: 'mmol/L', value: 3.1, at, lo: 0, hi: 3.4 }, { id: 'hba1c', si: 5.4, unit: '%', value: 5.4, at, lo: 4, hi: 5.6 }, { id: 'k', si: 7.2, unit: 'mmol/L', value: 7.2, at }],
        tests: [...((S.longevity || {}).tests || []), { id: 'vo2max', value: 49.9, at }] };
      S.health = { ...(S.health || {}), data: { ...((S.health || {}).data || {}), vo2: [{ v: 45.2, at }] } }; localStorage.setItem(k, JSON.stringify(S)); }, K);
    await q.goto('https://shred.local/?qkTheme=studio'); await q.waitForTimeout(900);
    await q.evaluate(() => window.__shred.tab('bloods')); await q.waitForSelector('#bloods > [data-st-health] [data-st=share]', { timeout: 20000 }); await q.waitForTimeout(400);
    const PANEL = '#bloods > [data-st-health]';
    const before = await q.$eval(PANEL, e => e.outerHTML);
    check('Studio (my view): watch 45.2 and clinic 49.9 are shown apart', /45\.2/.test(before) && /49\.9/.test(before) && /Watch estimate/.test(before) && /Clinic test/.test(before));
    check('Studio: the urgent alert is on the page too', /far outside the usual range/.test(await q.textContent(PANEL)));
    await q.click('[data-st=share]'); await q.waitForTimeout(300);
    const html = await q.$eval(PANEL, e => e.outerHTML), seen = await q.$eval(PANEL, e => e.innerText);
    const ax = await q.$eval(PANEL, e => [...e.querySelectorAll('*')].flatMap(n => [...n.attributes].map(a => a.value)).join(' | '));
    check('share view: 45.2 and 49.9 are nowhere (text, markup, attributes, accessibility text)', !/45\.2|49\.9/.test(html) && !/45\.2|49\.9/.test(seen) && !/45\.2|49\.9/.test(ax), (html.match(/.{0,60}(45\.2|49\.9).{0,60}/) || [''])[0]);
    check('share view: no blood value, unit or range either', !/3\.1|5\.4|7\.2|mmol|mL\/kg|Reference/.test(seen) && /Share view hides every value/.test(seen), seen.slice(0, 300));
    check('share view: no chart is drawn', await q.$eval(PANEL, e => !e.querySelector('svg.bc, canvas:not(.st4d-cv)')));
    check('share view: it still says which records exist', /Watch estimate/.test(seen) && /Clinic test/.test(seen) && /Value hidden/.test(seen), seen.slice(0, 300));
    check('share view: the alert stays, without the number', /far outside the usual range/.test(seen) && !/7\.2/.test(seen));
    await q.screenshot({ path: path.join(SHOTS, '07-studio-share-view.png') });
    check('share view: title and URL carry no value', !/45\.2|49\.9|3\.1/.test(await q.title() + q.url()));
    check('no page errors (Studio)', !errs2.length, errs2.join(' | '));
    await c2x.close();
  } catch (e) { fails++; console.log('FAIL crashed:', e.message.split('\n').slice(0, 4).join(' / ')); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'onephone-report-ui: all pass'); process.exit(fails ? 1 : 0);
})();
