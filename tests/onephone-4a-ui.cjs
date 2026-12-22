// QK one-phone brief, Edition 2, §4A: the returning member's acceptance test, in the real app at iPhone 12 Pro size.
// Every report goes in through the app's own upload control (the PDF and photo file inputs); nothing is put into storage
// by the test. Files: tests/fixtures/lab-pdf (synthetic, printed by Chromium; made by tests/onephone-fixtures-make.cjs).
//   node tests/onephone-4a-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules; TZ=Asia/Dubai or Asia/Karachi)
// Writes screenshots 17… and 4a-field-report.json to docs/review/one-phone-2026-12-22/.
// What this run can and cannot show is printed at the end as a coverage table: headless Chromium on a Mac has no camera
// and no on-device text reader, so photo and picture-only PDF reading is exercised only as far as the hand-typing path,
// plus once with a STAND-IN text reader to prove the wiring. That stand-in is not proof that a phone reads a photo.
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/review/one-phone-2026-12-22'), SHOTS = path.join(OUT, 'screens'), FIX = path.join(__dirname, 'fixtures', 'lab-pdf');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); };
const K = 'shred_qk_v1', EXP = JSON.parse(fs.readFileSync(path.join(FIX, 'expected.json'), 'utf8'));
const file = (name, as = name, mimeType = /\.pdf$/.test(name) ? 'application/pdf' : 'image/jpeg') => ({ name: as, mimeType, buffer: fs.readFileSync(path.join(FIX, name)) });
const field = []; // per file: expected / correct / wrong / omitted / held for review

(async () => {
  const b = await launch(), errs = [], outside = [], sent = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, timezoneId: process.env.TZ || 'Asia/Dubai' });
    await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://shred.local/')) return serve(r); if (/^(blob|data):/.test(u)) return r.continue(); outside.push(u); if (r.request().method() !== 'GET' || r.request().postData()) sent.push(u); r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const read = (pg = p) => pg.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const tap = async (sel, pg = p) => { await pg.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await pg.click(sel); await pg.waitForTimeout(250); };
    const text = (sel, pg = p) => pg.textContent(sel).then(t => (t || '').replace(/\s+/g, ' ').trim()).catch(() => '');
    const shot = async (name, sel) => { await p.waitForTimeout(150); if (sel) await p.$eval(sel, el => el.scrollIntoView({ block: 'start' })).catch(() => {}); await p.waitForTimeout(120); fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
    const bloods = async (pg = p) => { await pg.evaluate(() => window.__shred.tab('bloods')); await pg.waitForSelector('#lgBloods #bdHead', { timeout: 15000 }); await pg.waitForTimeout(300); };
    const home = async (pg = p) => { await pg.goto('https://shred.local/'); await pg.waitForTimeout(700); };
    const openAdd = async () => { if (!(await p.isVisible('#bdAdd'))) await tap('[data-bdup]'); };
    const upload = async (f, input = '#bdPdf') => { await openAdd(); await p.setInputFiles(input, f); await p.waitForSelector('#lgReview', { timeout: 15000 }); await p.waitForTimeout(500); };
    const rowsOnScreen = () => p.$$eval('#lgReview .bi-row', els => els.map(el => ({ name: el.querySelector('b')?.textContent || '', shown: (el.querySelector('.data')?.textContent || '').replace(/\s+/g, ' ').trim(), snip: (el.querySelector('.bi-snip')?.textContent || '').replace(/\s+/g, ' ').trim(), mark: el.querySelector('.bi-snip mark')?.textContent || '', ticked: !!el.querySelector('input[data-lgkeep]')?.checked })));
    const usable = () => p.evaluate(async k => { const B = await import('/js/bloods.js'); const S = JSON.parse(localStorage.getItem(k) || '{}'); return B.usableLog(S.longevity?.bloods || []).map(e => ({ id: e.id, value: e.value, unit: e.unit, day: B.dayKey(e.at), draw: e.draw })); }, K);
    const hb = async () => (await usable()).filter(e => e.id === 'hba1c').sort((a, b) => (a.day < b.day ? -1 : 1)).map(e => [e.day, e.value]);
    // Everything outside the draft that a save could touch: results, plan, scores, coach feed, text lines, reports.
    // Empty lists and empty objects are bookkeeping (a screen that opens creates them), not results: left out of the comparison.
    const tidy = v => (Array.isArray(v) ? (v.length ? v.map(tidy) : undefined) : v && typeof v === 'object' ? (o => (Object.keys(o).length ? o : undefined))(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)]).filter(([, x]) => x !== undefined))) : v);
    const liveState = async () => { const S = await read(); const { importDraft, ...lg } = S.longevity || {}; return JSON.stringify(tidy({ lg, bloodPlan: S.bloodPlan, program: S.program, targets: S.targets, feed: S.coachFeed, cloud: S.cloud, brain: S.dayBrain, scores: S.scores }) || {}); };
    const homeText = async () => { await home(); const t = await text('#home, main'); await bloods(); return t; };
    const tally = (key, want, rows, heldNames = []) => {
      const by = Object.fromEntries(rows.map(r => [r.name.toLowerCase(), r])), ids = Object.entries(want.rows);
      const nameOf = { hba1c: /hba1c/i, glucose: /glucose/i, chol: /total cholesterol/i, ldl: /^ldl/i, hdl: /^hdl/i, tg: /triglyc/i, ferritin: /ferritin/i, k: /potassium/i };
      let correct = 0, wrong = 0, omitted = 0; const bad = [];
      for (const [id, [v]] of ids) { const r = rows.find(x => nameOf[id].test(x.name)); if (!r) { omitted++; bad.push(id + ': missing'); } else if (r.shown.split(' ')[0] === v && r.mark === v) correct++; else { wrong++; bad.push(`${id}: ${r.shown} (mark ${r.mark})`); } }
      field.push({ file: key, expected: ids.length, correct, wrong, omitted, heldForReview: heldNames.length, held: heldNames }); return { correct, wrong, omitted, bad, by };
    };

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { goal: 'muscle', name: 'Test Member Alpha' }); await p.waitForTimeout(200);
    await p.evaluate(() => { window.__shred.S.profile.sex = 'female'; }); await home(); await bloods();

    /* ---------- First-time member: a routine lab PDF already in Files ---------- */
    check('no report yet: nothing is shown as a result, and there is no "since last visit" card', /No results yet/.test(await text('#bdHead')) && !(await p.$('#bdSince')));
    const homeBefore = await homeText(), before = await liveState();
    await upload(file('visit-2026-09-10.pdf'));
    let rows = await rowsOnScreen(), t = tally('visit-2026-09-10.pdf (selectable PDF)', EXP['visit-2026-09-10'], rows);
    check('September PDF: all 7 values drafted as printed, each beside its own printed line', t.correct === 7 && !t.wrong && !t.omitted && rows.every(r => r.snip.includes(r.mark)), t.bad);
    check('September PDF: sample date and time read from the page; name matches, so no extra tick', (await p.inputValue('#lgbRDate')) === '2026-09-10' && (await p.inputValue('[data-bitime="0"]')) === '08:10' && /Matches your name/.test(await text('#biMember')));
    check('September PDF: the result in words is kept as its line, not scored', /Urine Ketones Negative/.test(await text('#biOther')));
    check('step 1: nothing is ticked, and Save is off', rows.every(r => !r.ticked) && await p.isDisabled('[data-lgbkeep]'));
    { const now = await liveState(); check('step 1: before she confirms, nothing live has changed (results, plan, scores, coach feed)', now === before, (() => { const a = JSON.parse(before), b2 = JSON.parse(now); return Object.keys({ ...a, ...b2 }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b2[k])).map(k => k + ': ' + JSON.stringify(b2[k]).slice(0, 160)); })()); }
    check('step 1: before she confirms, Home reads the same', (await homeText()) === homeBefore);
    await shot('17-4a-first-report-check-each-line', '#lgReview');
    await tap('[data-lgball]'); await tap('[data-lgbkeep]');
    check('September saved: one draw, HbA1c 6.3', JSON.stringify(await hb()) === '[["2026-09-10",6.3]]', await hb());
    const s1 = await text('#bdSince');
    check('first visit: says it is the first report and compares nothing', /first report/i.test(s1) && /nothing to compare/i.test(s1) && !(await p.$('#bdChanges')), s1.slice(0, 200));
    check('first visit: one next step is given', /One next step/.test(s1) && (await text('#bdSinceNext')).length > 20, await text('#bdSinceNext'));
    await shot('18-4a-first-visit', '#bdSince');

    /* ---------- Returning member: the December report, with a Previous column ---------- */
    const mid = await liveState();
    await upload(file('visit-2026-12-10.pdf'));
    rows = await rowsOnScreen(); t = tally('visit-2026-12-10.pdf (selectable PDF, Current | Previous table)', EXP['visit-2026-12-10'], rows);
    check('December PDF: all 7 current values drafted (never the Previous column)', t.correct === 7 && !t.wrong && !t.omitted, t.bad);
    const rv = await text('#lgReview');
    check('December PDF: the table heading and the column read are shown beside each value', (await p.$$('[data-bicolhead]')).length === 7 && /Test Current Previous Unit Reference/.test(rv) && /Read from the Current column/.test(rv));
    check('December PDF: the previous value is shown as not saved, because it has no date', (await p.$$('[data-biprev]')).length === 7 && /prints 6\.3\. It has no date on this report, so it is not saved/.test(rv));
    check('step 1 again: nothing live changed before she confirms', (await liveState()) === mid);
    await shot('19-4a-december-column-heading', '#lgReview');
    await tap('[data-lgball]'); await tap('[data-lgbkeep]');
    check('step 2: two draws, two HbA1c results', JSON.stringify(await hb()) === '[["2026-09-10",6.3],["2026-12-10",5.7]]' && new Set((await usable()).map(e => e.draw)).size === 2, await hb());

    /* ---------- The second visit at a glance ---------- */
    const s2 = await text('#bdSince'), hbRow = await text('[data-bdchange="hba1c"]');
    check('what changed: HbA1c shows both dated values and units on one screen', /6\.3 %\s*10 Sep 2026/.test(hbRow) && /5\.7 %\s*10 Dec 2026/.test(hbRow), hbRow);
    check('what changed: down 0.6 percentage points, with no judgement word', /Down 0\.6 percentage points/.test(hbRow) && !/\b(good|bad|better|worse|improv|healthy|normal)\b/i.test(hbRow), hbRow);
    check('what changed: the headline names both visits', /10 Sep 2026 to 10 Dec 2026/.test(s2), s2.slice(0, 160));
    check('what next: exactly one next step', (await p.$$('#bdSinceNext')).length === 1 && (await text('#bdSinceNext')).length > 20);
    { const g = await p.evaluate(() => { const top = document.querySelector('#bdSince').getBoundingClientRect().top, y = s => document.querySelector(s).getBoundingClientRect().bottom - top; return { line: y('#bdSinceLine'), next: y('#bdSinceNext'), hba1c: y('[data-bdchange=hba1c]') }; });
      check('at a glance: the headline, the next step and HbA1c with both dated values fit in the first 600 px of the card (one screen on an iPhone 12 Pro)', g.next < 600 && g.hba1c < 600 && g.line < g.next, g); }
    const btn = await p.$$eval('#bdSince .bd-pt', els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    check('every number is a button of at least 44 px', btn.length >= 14 && btn.filter(([w]) => w > 0).every(([w, h]) => w >= 44 && h >= 44) && btn.filter(([w]) => w > 0).length >= 6, btn.slice(0, 4));
    check('no attribute on the card carries a value (the visible text is the button\'s name)', await p.$$eval('#bdSince [aria-label], #bdSince [title]', xs => !xs.some(x => /\d\.\d\s*(mmol|%)/.test(`${x.getAttribute('aria-label') || ''} ${x.title || ''}`))));
    await shot('20-4a-since-last-visit', '#bdSince');
    await tap('[data-bdchange="hba1c"] .bd-pt >> nth=1');
    const src = await text('#bdSource');
    check('where it came from: tapping 5.7 opens its printed line, column heading, date line and page', /HbA1c 5\.7 6\.3 %/.test(src) && /Read from the Current column/.test(src) && /Sample collected on: 10 Dec 2026/.test(src) && /page 1/.test(src), src.slice(0, 400));
    check('where it came from: says who checked it, and that no clinician reviewed it', /Confirmed by you/.test(src) && /Not reviewed by a clinician/.test(src) && /Original file\s*Not kept/.test(src), src.slice(-260));
    check('where it came from: the opened source takes focus for a screen reader', await p.evaluate(() => document.activeElement?.id === 'bdSource'));
    await shot('21-4a-source-of-a-number', '#bdSource');
    await tap('[data-bdchange="hba1c"] .bd-pt >> nth=0');
    check('tapping 6.3 opens the September source instead', /HbA1c 6\.3 %/.test(await text('#bdSource')) && /10-Sep-2026/.test(await text('#bdSource')));
    await tap('[data-bdptx]');
    await tap('#bdSinceFull');
    const rep = await text('#brReport');
    check('full list: opens without the body picture, with units, ranges and the earlier value', /HbA1c/.test(rep) && /5\.7 %/.test(rep) && /6\.3 %/.test(rep) && /mmol\/L/.test(rep) && !(await p.$('#brReport svg.body, #brReport [data-st=body]')), rep.slice(0, 200));
    const [dl] = await Promise.all([p.waitForEvent('download'), tap('[data-brpdf]')]);
    const pdfText = fs.readFileSync(await dl.path()).toString('latin1');
    check('private PDF: named for the sample date; holds 5.7 % and the earlier 6.3 %', dl.suggestedFilename() === 'blood-report-2026-12-10.pdf' && pdfText.startsWith('%PDF'), dl.suggestedFilename());
    const pdfLinesOut = await p.evaluate(async bytes => { const { pdfLines } = await import('/js/pdftext.js'); return (await pdfLines(new Uint8Array(bytes))).lines; }, [...fs.readFileSync(await dl.path())]);
    check('private PDF: read back, it shows HbA1c 5.7 % with 6.3 % on 10 Sep 2026', pdfLinesOut.some(l => /HbA1c/.test(l) && /5\.7 %/.test(l)) && pdfLinesOut.join(' ').includes('6.3 %') && /10 Sep(tember)? 2026/.test(pdfLinesOut.join(' ')), pdfLinesOut.filter(l => /HbA1c|Sep/.test(l)).slice(0, 4));
    await tap('[data-brclose]');
    { const tl = await p.$$eval('#brTimeline li b', els => els.map(e => e.textContent)); check('timeline: two samples, newest first', JSON.stringify(tl) === '["10 Dec 2026","10 Sep 2026"]', tl); }
    const body = await p.evaluate(async k => { const S = JSON.parse(localStorage.getItem(k)); const H = await import('/js/health-record.js'), D = await import('/js/studio-health-data.js');
      const recs = H.bloodRecords(S), region = D.bloodBody(S.longevity.bloods, { now: Date.now(), sex: 'female' }); const sugar = [...(region.regions || []), ...(region.lists || [])].find(r => /sugar/i.test(r.label || ''));
      return { shared: H.historyOf(recs, 'hba1c').points.map(q => [q.date, q.value]), hist: sugar ? (h => (Array.isArray(h) ? h : h.tests || []).find(x => x.id === 'hba1c')?.points?.map(q => [q.date, q.value]) ?? JSON.stringify(h).slice(0, 300))(D.regionHistory(sugar, recs)) : 'no sugar region' }; }, K);
    { // The body view itself (Studio): the Blood sugar history lists both points, each with the line printed on its own report.
      const st = await p.$('[data-st=areas] [data-region=sugar]');
      if (st) { await p.$eval('[data-st=areas] [data-region=sugar]', el => { el.scrollIntoView({ block: 'center' }); el.click(); }); await p.waitForTimeout(350);
        const h = await text('[data-st=region-history] [data-hist=hba1c]');
        check('body view on screen: HbA1c history shows 5.7 % and 6.3 % with their dates and each printed line', /5\.7 %/.test(h) && /6\.3 %/.test(h) && /HbA1c 5\.7 6\.3 %/.test(h) && /HbA1c 6\.3 % 4\.0 - 5\.6/.test(h) && /Current column/.test(h), h.slice(0, 500));
        await shot('28-4a-body-view-blood-sugar-history', '[data-st=region-history]'); await bloods();
      } else console.log('note: the Studio body view is not on this screen in this configuration; its data is checked below');
    }
    check('shared record: both HbA1c date and value pairs', JSON.stringify(body.shared) === '[["2026-09-10",6.3],["2026-12-10",5.7]]', body.shared);
    check('body view (Blood sugar history) reads the same two pairs', JSON.stringify(body.hist) === '[["2026-09-10",6.3],["2026-12-10",5.7]]', body.hist);

    /* ---------- Step 2: close, reopen offline, reconnect, import again ---------- */
    await c.setOffline(true); await p.reload(); await p.waitForTimeout(800); await bloods();
    check('offline after reopening: both visits and the comparison are still there', /Down 0\.6 percentage points/.test(await text('[data-bdchange="hba1c"]')) && JSON.stringify(await hb()) === '[["2026-09-10",6.3],["2026-12-10",5.7]]');
    await upload(file('visit-2026-12-10.pdf', 'Scan_0042 (renamed copy).pdf')); await tap('[data-lgball]');
    check('offline: the same report under another file name is recognised: "Already saved"', /Already saved/.test(await text('#lgReview')), (await text('#lgReview')).slice(0, 200));
    await tap('[data-lgbkeep]');
    await c.setOffline(false);
    for (const f of ['both-visits-combined.pdf', 'both-visits-pages-reversed.pdf']) {
      await upload(file(f)); rows = await rowsOnScreen();
      check(`${f}: two samples found, each with its own date`, /2 pages, 2 sample dates/.test(await text('#lgReview')) && rows.length === 14, (await text('#lgReview')).slice(0, 160));
      await tap('[data-lgball]'); await tap('[data-lgbkeep]');
    }
    check('after the renamed copy, the combined file and the reversed file: still exactly two draws and two HbA1c results', JSON.stringify(await hb()) === '[["2026-09-10",6.3],["2026-12-10",5.7]]' && new Set((await usable()).map(e => e.draw)).size === 2 && (await usable()).length === 14, [(await usable()).length, await hb()]);

    /* ---------- Picture-only PDF and a photo: what this environment can do ---------- */
    const hasReader = await p.evaluate(() => typeof globalThis.TextDetector === 'function');
    await upload(file('visit-2026-12-10.scan.pdf'));
    check('picture-only PDF: the page picture is shown beside the typing form; nothing is guessed', await p.isVisible('#biPic img') && (await rowsOnScreen()).length === 0 && !/Found [1-9]/.test(await text('#lgReview')), (await text('#lgReview')).slice(0, 160));
    await shot('22-4a-picture-only-pdf-type-beside', '#lgReview');
    field.push({ file: 'visit-2026-12-10.scan.pdf (picture-only PDF)', expected: 7, correct: 0, wrong: 0, omitted: 0, heldForReview: 7, held: ['all 7: typed by hand beside the picture (no on-device text reader in this browser)'] });
    await tap('[data-lgbdrop]');
    await upload(file('visit-2026-12-10.photo.jpg'), '#biPhoto');
    check('photo from the gallery: the photo is shown beside the typing form; nothing is guessed', await p.isVisible('#biPic img') && (await rowsOnScreen()).length === 0);
    field.push({ file: 'visit-2026-12-10.photo.jpg (photo)', expected: 7, correct: 0, wrong: 0, omitted: 0, heldForReview: 7, held: ['all 7: typed by hand beside the photo (no on-device text reader in this browser)'] });
    await tap('[data-lgbdrop]');
    // Wiring only, with a STAND-IN reader that returns the lines of the page: proves a phone that has a text reader gets a draft with pages.
    await p.evaluate(lines => { globalThis.TextDetector = class { async detect() { return lines.map((l, i) => ({ rawValue: l, boundingBox: { x: 10, y: 20 + i * 30, width: 400, height: 18 } })); } }; }, ['Patient Name: TEST MEMBER ALPHA', 'Sample collected on: 10 Dec 2026 07:45', 'Test Current Previous Unit Reference', 'HbA1c 5.7 6.3 % 4.0 - 5.6']);
    await upload(file('visit-2026-12-10.scan.pdf'));
    rows = await rowsOnScreen();
    check('STAND-IN reader (wiring only): a picture-only PDF becomes a draft to check beside the picture, column heading kept', rows.length === 1 && rows[0].shown.startsWith('5.7') && await p.isVisible('#biPic img') && rows.every(r => !r.ticked), rows);
    await tap('[data-lgbdrop]'); await p.evaluate(() => { delete globalThis.TextDetector; });

    /* ---------- Step 3: the corrected December report (5.7 → 5.8) ---------- */
    await upload(file('visit-2026-12-10-corrected.pdf')); await tap('[data-lgball]');
    const match = await text('[data-bimatch]');
    check('corrected report: shown as a possible match naming the date and both values, with two choices', /10 December 2026/.test(match) && /5\.8 %/.test(match) && /5\.7 %/.test(match) && await p.isVisible('[data-bimatchcorr]') && await p.isVisible('[data-bisecond]'), match);
    await shot('23-4a-corrected-report-possible-match', '[data-bimatch]');
    await tap('[data-bimatchcorr]'); await tap('[data-lgbkeep]');
    check('step 3: December is now 5.8; September is unchanged', JSON.stringify(await hb()) === '[["2026-09-10",6.3],["2026-12-10",5.8]]', await hb());
    check('step 3: the comparison recalculated: down 0.5 percentage points', /5\.8 %/.test(await text('[data-bdchange="hba1c"]')) && /Down 0\.5 percentage points/.test(await text('[data-bdchange="hba1c"]')), await text('[data-bdchange="hba1c"]'));
    await tap('[data-bdchange="hba1c"] .bd-pt >> nth=1');
    check('step 3: the source of 5.8 keeps the earlier 5.7 as correction history', /Earlier values\s*5\.7 %/.test(await text('#bdSource')) && /replaced by a correction/.test(await text('#bdSource')), (await text('#bdSource')).slice(-300));
    await shot('24-4a-after-correction-source-history', '#bdSince');
    await tap('[data-bdptx]'); await tap('#bdSinceFull');
    const [dl2] = await Promise.all([p.waitForEvent('download'), tap('[data-brpdf]')]);
    const l2 = await p.evaluate(async bytes => { const { pdfLines } = await import('/js/pdftext.js'); return (await pdfLines(new Uint8Array(bytes))).lines; }, [...fs.readFileSync(await dl2.path())]);
    check('step 3: a new PDF shows 5.8 % and no longer 5.7 %', l2.some(l => /HbA1c/.test(l) && /5\.8 %/.test(l)) && !l2.some(l => /HbA1c/.test(l) && /5\.7 %/.test(l)), l2.filter(l => /HbA1c/.test(l)));
    fs.copyFileSync(await dl2.path(), path.join(OUT, 'sample-blood-report-4a-synthetic.pdf'));

    /* ---------- Step 4: delete the second draw; a stale copy of the app must not bring it back ---------- */
    const stale = await c.newPage(); stale.on('dialog', d => d.accept()); await home(stale); await bloods(stale); // opened BEFORE the deletion
    check('stale window: it shows December before the deletion', /10 Dec 2026/.test(await text('#bdSince', stale)));
    await tap('[data-brdel]');
    const dtxt = await text('#brDel');
    check('delete: asks first, says what goes, and that a copy already downloaded or sent is not changed', /Delete the sample of 10 Dec 2026\?/.test(dtxt) && /cannot be undone here/.test(dtxt) && /already downloaded or sent is not changed/.test(dtxt) && !/revoke|recall|removed from (their|other)/i.test(dtxt), dtxt);
    await shot('25-4a-delete-sample-confirm', '#brDel');
    await tap('[data-brdelgo]'); await p.waitForTimeout(400);
    check('step 4: the September visit remains; December is gone', JSON.stringify(await hb()) === '[["2026-09-10",6.3]]', await hb());
    const s4 = await text('#bdSince');
    check('step 4: the comparison disappears (nothing to compare yet)', /nothing to compare/i.test(s4) && !(await p.$('#bdChanges')) && !/10 Dec 2026/.test(s4), s4.slice(0, 200));
    { const all = await text('#lgBloods'); check('step 4: straight after the deletion, no December result, plan change or trend is left on the Blood results screen', !/10 Dec 2026|2026-12-10/.test(all), (all.match(/.{0,140}(10 Dec 2026|2026-12-10).{0,100}/) || [''])[0]); }
    check('step 4: no December value or printed line is left in storage', await p.evaluate(k => { const raw = localStorage.getItem(k); return !/Creekside|Current Previous|10 Dec 2026/.test(raw); }, K));
    // The stale window (still showing December) now saves something of its own.
    await stale.evaluate(() => { window.__shred.S.longevity.staleNote = 'saved from the window that was left open'; });
    await tap('[data-bdup]', stale).catch(() => {}); await stale.evaluate(() => window.__shred.tab('home')); await stale.waitForTimeout(300);
    await stale.evaluate(() => { const b = document.querySelector('[data-water], #waterPlus, [data-habit]'); b?.click(); }); await stale.waitForTimeout(500);
    await stale.evaluate(async () => { const st = await import('/js/store.js'); st.save(window.__shred.S); }); await stale.waitForTimeout(300);
    check('step 4: after the stale window saved, the deleted sample has not come back', JSON.stringify(await hb()) === '[["2026-09-10",6.3]]' && (await read()).longevity.bloods.filter(e => e.erased).length >= 7, await hb());
    await p.reload(); await p.waitForTimeout(700); await bloods();
    { const all = await text('#lgBloods'); check('step 4: after a reload this window still shows September only', !/10 Dec 2026|2026-12-10/.test(all) && /10 Sep 2026/.test(await text('#brTimeline')), (all.match(/.{0,140}(10 Dec 2026|2026-12-10).{0,100}/) || [''])[0]); }
    await stale.close();

    /* ---------- Step 6: one file, two people ---------- */
    for (const f of ['two-members.pdf', 'two-members-other-first.pdf']) {
      await upload(file(f));
      const mem = await text('#biMembers'), aside = await text('[data-biaside]'); rows = await rowsOnScreen();
      check(`${f}: says the file holds two people; hers are listed, the other page is set aside`, /results for 2 people/.test(mem) && /TEST MEMBER ALPHA[^:]*: yours/.test(mem) && /TEST MEMBER BRAVO[^:]*: set aside/.test(mem) && /2 results on page [12] are printed under another name: TEST MEMBER BRAVO/.test(aside), mem + ' | ' + aside);
      check(`${f}: the other person's values are not shown as rows and cannot be ticked`, rows.length === 7 && !rows.some(r => /7\.9|7\.2|Potassium/.test(r.shown + r.name)) && !/7\.9|7\.2/.test(await text('#lgReview')), rows.map(r => r.shown));
      if (f === 'two-members.pdf') { await shot('26-4a-two-people-one-file-set-aside', '#lgReview'); tally('two-members.pdf (her page)', { rows: EXP['visit-2026-12-10'].rows }, rows, ['2 results of TEST MEMBER BRAVO set aside (not saved)']); }
      await tap('[data-lgball]'); await tap('[data-lgbkeep]');
      const all = await usable(), raw = JSON.stringify((await read()).longevity);
      check(`${f}: only her results are saved; nothing of the other person is in storage, and no urgent alert is raised for her from the other person's potassium`, !all.some(e => e.id === 'k' || e.value === 7.9) && !/BRAVO|7\.9/.test(raw) && !/needs medical attention|Contact a doctor today/i.test(await text('#bdAlerts')), [all.filter(e => e.day === '2026-12-10').length, (await text('#bdAlerts')).slice(0, 80)]);
    }
    check('her December results are back once (she added that page herself), compared with September again', JSON.stringify(await hb()) === '[["2026-09-10",6.3],["2026-12-10",5.7]]' && /Down 0\.6 percentage points/.test(await text('[data-bdchange="hba1c"]')), await hb());

    /* ---------- Step 6 continued: unknown unit, cropped date, lost headings (pasted text, same review screen) ---------- */
    const paste = async lines => { await openAdd(); if (!(await p.isVisible('#biPasteText'))) await tap('[data-bipaste]'); await p.fill('#biPasteText', lines.join('\n')); await tap('[data-bipastego]'); await p.waitForTimeout(300); };
    await paste(['Patient Name: TEST MEMBER ALPHA', 'Collected 14 Nov 20', 'HbA1c  6.0  5.9  %  4.0 - 5.6', 'Fasting Glucose 99 zz/qq 70 - 100']);
    const hard = await text('#lgReview');
    check('lost headings: two numbers with no heading are offered as a one-tap pick, not guessed', (await p.$$('[data-bipick]')).length === 2 && /pick the result/i.test(hard) && /no heading says which is the result/.test(hard), hard.slice(0, 300));
    check('cropped date: a two-digit year reading as 2020 is flagged, with a one-tap confirm and the date field to change it', /printed with two digits/.test(hard) && await p.isVisible('[data-bidateok]') && (await p.inputValue('#lgbRDate')) === '2020-11-14');
    check('unknown unit: the row is kept and asks for the unit', /No unit printed for: Fasting glucose/.test(hard) || /Pick the unit/.test(hard), hard.slice(-300));
    await shot('27-4a-focused-corrections', '#lgReview');
    await tap('[data-lgball]');
    check('none of it can be saved until she resolves each point', await p.isDisabled('[data-lgbkeep]') || (await (async () => { await tap('[data-lgbkeep]'); return (await usable()).every(e => e.day !== '2020-11-14' && e.day !== '2026-11-14'); })()));
    await p.fill('#lgbRDate', '2026-11-14'); await p.dispatchEvent('#lgbRDate', 'change'); await p.waitForTimeout(250);
    await tap('[data-bipick] >> nth=1');
    check('after one date fix and one pick, the HbA1c row holds 5.9 and can be ticked; nothing was retyped', (await rowsOnScreen()).some(r => /HbA1c/i.test(r.name) && r.shown.startsWith('5.9')), (await rowsOnScreen()).map(r => r.shown));
    field.push({ file: 'pasted text: no headings, cropped year, unknown unit', expected: 2, correct: 0, wrong: 0, omitted: 0, heldForReview: 2, held: ['HbA1c: pick of two printed numbers', 'Fasting glucose: unit not recognised', 'sample date: year to confirm'] });
    await tap('[data-lgbdrop]');

    /* ---------- QK's first run on his iPhone (22 Dec 2026): one result printed twice; what to do on the check screen ---------- */
    await paste(['Patient Name: TEST MEMBER ALPHA', 'Collected: 02 Nov 2026 08:00', 'HbA1c 5.7 % 4.0 - 5.6', 'HbA1c (IFCC) 39 mmol/mol 20 - 38', 'Mean Blood Glucose 6.5 mmol/L', 'Ferritin 31 ng/mL 30 - 400', 'Potassium 4.4 mmol/L 3.5 - 5.1', 'Potassium 5.9 mmol/L 3.5 - 5.1']);
    const twice = await text('#lgReview'), names = (await rowsOnScreen()).map(r => r.name);
    check('check screen: says how many were read, that nothing is saved yet, and what to do in three steps', /We read 3 results from your report/.test(twice) && /Nothing is saved yet/.test(twice) && (await p.$$('#biSteps li')).length === 3 && /Same: tick its box/.test(await text('#biSteps')) && /Tap Save at the bottom/.test(await text('#biSteps')), twice.slice(0, 300));
    check('HbA1c printed in % and in mmol/mol is ONE row, with the other unit named beside it', names.filter(n => /HbA1c/i.test(n)).length === 1 && /also prints this as 39 mmol\/mol/.test(await text('[data-bialso]')) && /same result in another unit/.test(await text('[data-bialso]')), names);
    check('an average worked out from HbA1c is not listed as a glucose result', !names.some(n => /glucose/i.test(n)), names);
    check('potassium printed twice with different values: one row, two buttons each showing its printed line, and a line at the top saying one needs a tap', names.filter(n => /Potassium/i.test(n)).length === 1 && (await p.$$('.bi-twice-opt')).length === 2 && /Potassium 5\.9 mmol\/L 3\.5 - 5\.1/.test(await text('.bi-twice')) && /1 result needs one tap from you first/.test(await text('#biTodo')), await text('.bi-twice'));
    check('the count beside Save starts at 0 of 3', /0 of 3 ticked/.test(await text('#biCount')));
    await shot('29-check-screen-printed-twice', '#lgReview');
    await tap('.bi-twice-opt >> nth=0');
    check('one tap picks 4.4; the note at the top goes', (await rowsOnScreen()).some(r => /Potassium/i.test(r.name) && r.shown.startsWith('4.4')) && !(await p.$('#biTodo')), (await rowsOnScreen()).map(r => r.shown));
    await tap('[data-lgball]');
    check('tick all: 3 of 3 ticked, Save is on', /3 of 3 ticked/.test(await text('#biCount')) && !(await p.isDisabled('[data-lgbkeep]')));
    await tap('[data-lgbdrop]');

    check('no page errors', errs.length === 0, errs.slice(0, 3));
    check('nothing was sent anywhere: no request carried data off the phone (no upload of any report)', sent.length === 0, sent.slice(0, 3));
    check('the only outside addresses asked for were the app\'s web fonts (a plain download, as before this work)', outside.every(u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)), [...new Set(outside.map(u => new URL(u).host))]);

    // Coverage by input type in THIS run (the founder summary carries the table for every environment).
    const coverage = { environment: 'Headless Chromium on macOS at 390x844 (iPhone 12 Pro size). Not a real phone.', textReaderPresent: hasReader,
      'selectable PDF': 'automatic: read on the device, every row checked by her (verified in this run with real printed PDFs)',
      'image-only PDF': hasReader ? 'assisted' : 'manual fallback in this run: page picture beside the typing form. Reading the picture needs the phone\'s own text reader: unverified (no real phone tested)',
      'gallery photo': hasReader ? 'assisted' : 'manual fallback in this run: photo beside the typing form. On-device reading: unverified (no real phone tested)',
      'camera photo': 'unverified: no camera in this run (same code path as a gallery photo once the picture is taken)',
      'manual entry': 'works (typing form; verified in tests/onephone-report-ui.cjs)', note: 'A working manual path is not counted as proof that scanning works.' };
    fs.writeFileSync(path.join(OUT, '4a-field-report.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), tz: process.env.TZ || 'Asia/Dubai', synthetic: true, coverage, files: field, totals: field.reduce((a, f) => ({ expected: a.expected + f.expected, correct: a.correct + f.correct, wrong: a.wrong + f.wrong, omitted: a.omitted + f.omitted, heldForReview: a.heldForReview + f.heldForReview }), { expected: 0, correct: 0, wrong: 0, omitted: 0, heldForReview: 0 }) }, null, 1) + '\n');
    console.log('field report: ' + JSON.stringify(field.map(f => [f.file.split(' ')[0], f.expected, f.correct, f.wrong, f.omitted, f.heldForReview])));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'onephone-4a-ui: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
