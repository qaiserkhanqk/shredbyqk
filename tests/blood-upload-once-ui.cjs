// Upload once and it saves (QK, 28 Dec 2026), and Blood on one page. The iPhone's reader is stood in for by a stub that
// returns made-up report lines. Run: node tests/blood-upload-once-ui.cjs
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs');
let bad = 0; const check = (m, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${m}${ok ? '' : ' ' + JSON.stringify(d).slice(0, 420)}`); };
const HEAD = n => [`Patient Name: ${n}`, 'Collected: 10/12/2026'];
const ROWS = ['Ferritin   18   ug/L   30 - 400', 'HbA1c   5.9   %   4.0 - 5.6', 'TSH   2.1   mIU/L   0.4 - 4.2', 'ALT   24   U/L   0 - 41', 'Vitamin B12   420   pmol/L   200 - 900', 'LDL Cholesterol   3.6   mmol/L   0 - 3.0', 'HDL Cholesterol   1.3   mmol/L   1.0 - 2.2'];
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true, timezoneId: 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
    await serve(c); await c.addInitScript(() => { localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_meopen', 'qk_openfolds', 'qk_unfold']) localStorage.setItem(k, '0'); });
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(45000); p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred);
    const base = JSON.stringify(await eightWeeks()), wait = (t = 400) => p.waitForTimeout(t);
    const fresh = async name => { await p.evaluate(([x, name]) => { const S = JSON.parse(x); S.profile.name = name; S.longevity = { ...(S.longevity || {}), bloods: [], reports: [], reportNames: [], importDraft: null }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, name]);
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await wait(500); await open(); };
    const open = async () => { await p.evaluate(() => window.__shred.tab('bloods')); await p.waitForSelector('#bdHead'); await wait(300); };
    const upload = async (lines, ocrPages = 0) => { await p.evaluate(([lines, ocrPages]) => { globalThis.Capacitor = { ...(globalThis.Capacitor || {}), Plugins: { ...(globalThis.Capacitor?.Plugins || {}), TextScan: { addListener: async () => ({ remove() {} }), scan: async () => ({ lines, pages: 1, pageCount: 1, truncated: false, textPages: ocrPages ? 0 : 1, ocrPages }) } } }; }, [lines, ocrPages]);
      await p.$eval('[data-bdup]', e => e.click()); await wait(600); };
    const st = () => p.evaluate(() => { const L = window.__shred.S.longevity; return { live: L.bloods.filter(e => !e.deletedAt && !e.removedAt && !e.superseded && !e.deleted).map(e => ({ id: e.id, v: e.value, auto: e.auto, confirmed: e.confirmed, draw: e.draw })), reports: (L.reports || []).length, draft: !!L.importDraft, review: document.querySelector('#lgReview')?.innerText || '', saved: document.querySelector('#biSaved')?.innerText || '' }; });

    await fresh('Omar Test Khan'); await upload([...HEAD('Omar Test Khan'), ...ROWS]);
    let s = await st();
    check('your name on the report: one tap, seven results saved, nothing asked', s.live.length === 7 && !s.review && !s.draft && /7 results saved/.test(s.saved), s);
    check('saved as read by the app, never as confirmed by you', s.live.every(e => e.auto === true && e.confirmed === undefined), s.live);
    const h = await p.evaluate(() => ({ h: document.querySelector('#lgBloods').scrollHeight, open: [...document.querySelectorAll('#bloods details.fold-more[open]')].map(d => d.id), need: [...document.querySelectorAll('#bdNeed .bd-row')].map(e => e.innerText.replace(/\s+/g, ' ')), side: document.documentElement.scrollWidth - innerWidth }));
    check('the page is short (it was about 14 screens) and no page opens by itself', h.h < 844 * 1.5 && !h.open.length && h.side <= 0, h);
    check('what needs attention comes first, once', h.need.length === 3 && h.need.every(x => /(Low|High)/.test(x)), h.need);
    await p.tap('#bdNeed .bd-row'); await wait(); check('a tap opens the result in place', await p.isVisible('#bdDetail'));
    await p.tap('#bdPlanPage > summary'); await wait(); check('Your plan opens as a page', await p.isVisible('#bpPlan'));
    await p.evaluate(() => { document.querySelector('#bdPlanPage').open = false; }); await wait();
    await p.$eval('[data-biundo]', e => e.click()); await wait(); s = await st(); check('Undo takes the whole upload back', s.live.length === 0 && s.reports === 0, s);

    await upload([...HEAD('Omar Test Khan'), ...ROWS]); await upload([...HEAD('Omar Test Khan'), ...ROWS]); s = await st();
    check('the same report again adds nothing', s.live.length === 7, s);

    await fresh('Omar'); await upload([...HEAD('Omar Test Khan'), ...ROWS]); s = await st();
    check('another spelling of the name: one question, nothing saved yet', /Is this your report\?/.test(s.review) && s.live.length === 0, s);
    await p.$eval('[data-bime]', e => e.click()); await wait(500); s = await st(); check('"Yes, it\'s mine" saves it all', s.live.length === 7 && !s.review, s);
    await upload([`Patient Name: Omar Test Khan`, 'Collected: 14/12/2026', 'Ferritin   30   ug/L   30 - 400']); s = await st();
    check('the next report with that name asks nothing', s.live.filter(e => e.id === 'ferritin').length === 2 && !s.review, s);

    await fresh('Omar Test Khan'); await upload(['Collected: 10/12/2026', ...ROWS]); s = await st();
    check('no name printed: it asks before saving', /Is this your report\?/.test(s.review) && s.live.length === 0, s);

    await fresh('Omar Test Khan'); await upload(['Patient Name: Omar Test Khan', ...ROWS]); s = await st();
    check('no date: it asks for the day only', /When was the blood taken/.test(s.review) && s.live.length === 0, s);
    await p.fill('#lgbRDate', '2026-12-09'); await p.$eval('#lgbRDate', e => e.dispatchEvent(new Event('change', { bubbles: true }))); await wait(); await p.$eval('[data-bidayok]', e => e.click()); await wait(500); s = await st();
    check('then it saves', s.live.length === 7 && !s.review, s);

    await fresh('Omar Test Khan'); await upload([...HEAD('Omar Test Khan'), ...ROWS, 'Potassium   7.4   mmol/L   3.5 - 5.1']); s = await st();
    check('a value that would need urgent care waits for one look; the rest is saved', s.live.length === 7 && /One result to check/.test(s.review) && /7\.4/.test(s.review), s);
    await p.$eval('[data-biyes]', e => e.click()); await wait(500); s = await st();
    const k = s.live.find(e => e.v === 7.4); check('"Yes, that\'s right" saves it as confirmed, in the same sample and report', k?.confirmed === true && !k.auto && new Set(s.live.map(e => e.draw)).size === 1 && s.reports === 1, s);
    check('and the urgent warning is open on the page', await p.isVisible('#bdAlerts [data-ba=urgent]'));

    await fresh('Omar Test Khan'); await upload([...HEAD('Omar Test Khan'), 'TSH   2.1   mIU/L   0.4 - 4.2', 'ALT   240   U/L   0 - 41'], 1); s = await st();
    check('from a photo, a number far past the range waits (a lost decimal point)', s.live.length === 1 && /decimal point/.test(s.review), s);
    await fresh('Omar Test Khan'); await upload(['Patient Name: Omar Test Khan', 'Collected: 10/12/2026', 'TSH   2.1   mIU/L   0.4 - 4.2', 'Patient Name: Sana Other Malik', 'Collected: 11/12/2026', 'Ferritin   12   ug/L   30 - 400']); s = await st();
    check('a file with two people: only yours can be saved', !s.live.some(e => e.id === 'ferritin'), s);
    // 28 Dec 2026 (independent check): the first question names ferritin only, so its answer must not replace the urgent potassium.
    const tap = sel => p.$eval(sel, e => e.click()).then(() => wait(500)), DAY = HEAD('Omar Test Khan');
    await fresh('Omar Test Khan'); await upload([...DAY, 'Ferritin   40   ug/L   30 - 400', 'Potassium   7.4   mmol/L   3.5 - 5.1']); await tap('[data-biyes]');
    await upload([...DAY, 'Ferritin   81   ug/L   30 - 400', 'Potassium   4,9   mmol/L   3.5 - 5.1']); s = await st();
    check('a second report for that day asks about ferritin, not yet potassium', /81/.test(s.review) && !/7\.4/.test(s.review), s);
    await tap('[data-bimatchcorr]'); await tap('[data-biyes]'); s = await st();
    check('the urgent potassium is still saved, and is now named on the screen', s.live.some(e => e.v === 7.4) && /7\.4/.test(s.review), s);
    check('its warning is still there', await p.evaluate(() => !!document.querySelector('#bdAlerts [data-ba=urgent]')));
    await tap('[data-bimatchcorr]'); s = await st(); check('only then does "Use this report" replace it', !s.live.some(e => e.v === 7.4) && s.live.some(e => e.id === 'k' && e.v === 4.9), s);
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(bad ? `${bad} FAILED` : 'All upload-once checks passed.'); process.exit(bad ? 1 : 0);
})();
