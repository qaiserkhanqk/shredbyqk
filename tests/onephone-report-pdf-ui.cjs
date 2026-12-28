// One-phone brief §4 (QK, 22 Dec 2026): a private report per blood sample in the real app, its PDF, and sharing.
// Two synthetic reports → timeline of samples → open a report (next step, ranges, earlier values, questions, other
// results) → download the PDF (saved as the sample for review) → a detailed copy needs a named recipient and shows what
// the file holds → coach sharing is off until switched on → fits a 320 px screen and large text.
//   node tests/onephone-report-pdf-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/review/one-phone-2026-12-22'), SHOTS = path.join(OUT, 'screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); };
const K = 'shred_qk_v1';
(async () => {
  const { PK_REPORT } = await import('./fixtures/synthetic-reports.mjs');
  const EARLIER = ['Patient Name: TEST PATIENT ALPHA', 'Collection Date: 10-Jun-2026 08:05', 'Specimen: Serum', 'Glucose Fasting      101        mg/dL     70 - 99', 'HbA1c                5.8        %         4.0 - 5.6', 'LDL Cholesterol      131        mg/dL     < 130', 'Vitamin D (25-OH)    14         ng/mL     30 - 100'];
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, timezoneId: process.env.TZ || 'Asia/Dubai' });
    await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://shred.local/')) return serve(r); if (/^(blob|data):/.test(u)) return r.continue(); r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(250); };
    const text = sel => p.textContent(sel).then(t => (t || '').replace(/\s+/g, ' ').trim()).catch(() => '');
    const bloods = async () => { await p.evaluate(() => window.__shred.tab('bloods')); await p.waitForSelector('#lgBloods #bdHead', { timeout: 15000 }); await p.waitForTimeout(300); };
    const paste = async lines => { if (!(await p.isVisible('#bdAdd'))) await tap('[data-bdup]'); if (!(await p.isVisible('#biPasteText'))) await tap('[data-bipaste]'); await p.fill('#biPasteText', lines.join('\n')); await tap('[data-bipastego]'); await tap('[data-lgball]'); await tap('[data-lgbkeep]'); };

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { goal: 'muscle', name: 'Test Patient Alpha' }); await p.waitForTimeout(200);
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); S.profile.sex = 'male'; localStorage.setItem(k, JSON.stringify(S)); }, K);
    await p.goto('https://shred.local/'); await p.waitForTimeout(700); await bloods();
    check('no reports yet: no report card, nothing implied', !(await p.$('#brCard')));

    /* First report only: says there is nothing to compare with */
    await paste(EARLIER);
    check('one sample on the timeline', (await p.$$('#brTimeline [data-bropen]')).length === 1 && /10 Jun 2026/.test(await text('#brTimeline')), await text('#brTimeline'));
    await tap('#brTimeline [data-bropen]');
    check('first report: "nothing to compare it with yet"', /first report in the app, so there is nothing to compare it with yet/.test(await text('#brHistory')), await text('#brHistory'));
    await tap('[data-brclose]');

    /* A second report: history and direction */
    await paste(PK_REPORT);
    const tl = await text('#brTimeline');
    check('timeline: two samples, newest first, each opens its report', (await p.$$('#brTimeline [data-bropen]')).length === 2 && tl.indexOf('12 Dec 2026') < tl.indexOf('10 Jun 2026') && /9 results/.test(tl), tl);
    await p.screenshot({ path: path.join(SHOTS, '08-reports-timeline.png') });
    await tap('#brTimeline [data-bropen]');
    const rep = await text('#brReport');
    check('report head: sample date, time, source, sample type', /Sample taken 12 December 2026, 08:15/.test(rep) && /lab report you added and checked line by line/i.test(rep) && /Serum/.test(rep), rep.slice(0, 200));
    check('exactly one next step', (await p.$$('#brReport #brNext')).length === 1 && /Take this report to your doctor/.test(await text('#brNext')), await text('#brNext'));
    const vd = await text('#brReport [data-br=vitd]');
    check('a row: value in the printed unit, the lab range, the earlier value and direction, the source', /22 ng\/mL/.test(vd) && /Lab range 30 to 100 ng\/mL · below your lab's range/.test(vd) && /Earlier 14 ng\/mL · 10 June 2026 · up/.test(vd) && /Lab report/.test(vd), vd);
    check('direction words only: never better or worse', !/\b(better|worse|improv|worsen)/i.test(rep));
    check('a test with no earlier result says so', /No earlier result/.test(await text('#brReport [data-br=hdl]')));
    check('questions for the doctor are listed', /Questions for your doctor/.test(rep) && /My Vitamin D \(25-OH\) was 22 ng\/mL on 12 December 2026, below the lab's range/.test(await text('#brAsk')), await text('#brAsk'));
    check('other results have a home in the report and on the page', /Widal/.test(await text('#brOther')) && /Other results \(1\)/.test(await text('#brOtherAll')));
    check('a test not on the report is not described; the report says so', /not listed was not on this report; nothing is said about it/.test(rep) && !/Potassium|TSH/.test(rep));
    check('says it is private and not a diagnosis; no reviewed or signed wording', /Private to you/.test(rep) && /not a diagnosis/.test(rep) && !/reviewed by|signed|clinician/i.test(rep));
    await p.$eval('#brReport', el => el.scrollIntoView({ block: 'start' })); await p.screenshot({ path: path.join(SHOTS, '09-report-one-sample.png') });

    /* The PDF */
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), tap('[data-brpdf]')]);
    const file = path.join(OUT, 'sample-blood-report-synthetic.pdf'); await dl.saveAs(file);
    const pdf = fs.readFileSync(file), src = pdf.toString('latin1').replace(/\\([()\\])/g, '$1');
    check('PDF: downloaded on the phone, named for the sample date', dl.suggestedFilename() === 'blood-report-2026-12-12.pdf' && src.startsWith('%PDF-1.4') && pdf.length > 2000, dl.suggestedFilename());
    check('PDF: carries the results, the next step, the questions and page numbers', /\(Vitamin D \(25-OH\)\) Tj/.test(src) && /\(22 ng\/mL\) Tj/.test(src) && /Next step: Take this report to your doctor/.test(src) && /Questions for your doctor/.test(src) && /\(Page 1 of \d+\)/.test(src));
    check('PDF: toast says nothing was sent', /Nothing was sent/.test(await text('#toast')), await text('#toast'));

    /* A detailed copy: explicit, with a recipient preview */
    check('no copy has been made yet', !((await read()).longevity.shareLog || []).length);
    await tap('[data-brshare]');
    check('share step: nothing happens until a recipient is named', await p.isDisabled('[data-brsend]') && /The app does not send it/.test(await text('#brShare')), await text('#brShare'));
    check('share step: shows exactly what the file holds', (await p.$$('#brPreview li')).length === 9 && /Fasting glucose: 92 mg\/dL/.test(await text('#brPreview')) && /Not in the file: your other reports, DNA, mood, cycle/.test(await text('#brShare')));
    await p.fill('#brWho', 'Dr Test (synthetic)'); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(SHOTS, '10-share-recipient-preview.png') });
    const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), tap('[data-brsend]')]);
    const log = (await read()).longevity.shareLog || [];
    check('after the explicit step: a file is made and the copy is logged (who and when, no values)', !!dl2 && log.length === 1 && log[0].recipient === 'Dr Test (synthetic)' && log[0].results === 9 && !/mg\/dL|ng\/mL/.test(JSON.stringify(log)), log);
    check('the log is shown, with the reminder that a sent file cannot be taken back', /Copies you have made \(1\)/.test(await text('#brLog')) && /cannot take back/.test(await text('#brLog')));

    /* Coach sharing: off until switched on, with the date; off again on request */
    check('coach sharing is off by default', !(await p.isChecked('#bdShareCoach')) && /Off\. Your coach sees no blood results/.test(await text('#bdShareNote')), await text('#bdShareNote'));
    await p.check('#bdShareCoach'); await p.waitForTimeout(300);
    let S = await read();
    check('switching it on records the choice and when', S.profile.shareBloods === true && S.profile.shareBloodsAt > 0 && /On since/.test(await text('#bdShareNote')));
    await p.uncheck('#bdShareCoach'); await p.waitForTimeout(300); S = await read();
    check('switching it off is honoured at once', S.profile.shareBloods === false && /Off\./.test(await text('#bdShareNote')));

    /* Small screens and large text */
    for (const [w, fs_] of [[320, '100%'], [390, '135%'], [320, '135%']]) {
      await p.setViewportSize({ width: w, height: 700 }); await p.evaluate(f => { document.documentElement.style.fontSize = f; }, fs_); await p.waitForTimeout(250);
      const over = await p.evaluate(() => { const r = document.querySelector('#brReport') || document.querySelector('#brCard'); const wide = [...r.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.className || e.tagName).slice(0, 4); return { page: document.documentElement.scrollWidth - window.innerWidth, wide }; });
      check(`report fits ${w}px at text size ${fs_} (no sideways scrolling, nothing cut off)`, over.page <= 1 && over.wide.length === 0, over);
    }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { fails++; console.log('FAIL crashed:', e.message.split('\n').slice(0, 4).join(' / ')); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'onephone-report-pdf-ui: all pass'); process.exit(fails ? 1 : 0);
})();
