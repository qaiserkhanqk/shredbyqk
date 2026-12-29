// The question before an urgent blood result changes (js/blood-guard.js, 28 Dec 2026), in the real page: it names the
// number, "Keep it" changes nothing, "Go on" saves, and Undo names it. Run: node tests/blood-guard-ui.cjs
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs');
let bad = 0; const check = (m, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${m}${ok ? '' : ' ' + JSON.stringify(d).slice(0, 420)}`); };
const HEAD = n => [`Patient Name: ${n}`, 'Collected: 10/12/2026'];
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
    const st = () => p.evaluate(() => { const L = window.__shred.S.longevity; return { live: L.bloods.filter(e => !e.deletedAt && !e.removedAt && !e.superseded && !e.deleted).map(e => ({ id: e.id, v: e.value, auto: e.auto, confirmed: e.confirmed, draw: e.draw })), reports: (L.reports || []).length, all: JSON.stringify(L.bloods), ask: document.querySelector('#bloodAsk')?.innerText.replace(/\s+/g, ' ').trim() || '', urgent: !!document.querySelector('#bdAlerts [data-ba=urgent]'), disk: (JSON.parse(localStorage.getItem('shred_qk_v1'))?.longevity?.bloods || []).filter(e => !e.deletedAt && !e.superseded).map(e => e.value).sort().join(), draft: !!L.importDraft, review: document.querySelector('#lgReview')?.innerText || '', saved: document.querySelector('#biSaved')?.innerText || '' }; });

    const SHOTS = process.env.SHOTS, shot = n => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null), tap = async sel => { await p.$eval(sel, e => e.click()); await wait(500); };
    const vals = x => x.live.map(e => e.v).sort().join(), press = async sel => { await p.tap(`#bloodAsk ${sel}`); await wait(500); };
    const type = async (id, v, day = '2026-12-10') => { await p.evaluate(([id, v, day]) => { const set = (q, x) => { const e = document.querySelector(q); e.value = x; e.dispatchEvent(new Event('change', { bubbles: true })); }; set('#lgbId', id); document.querySelector('#lgbId').dispatchEvent(new Event('input', { bubbles: true })); set('#lgbUnit', 'mmol/L'); set('#lgbDate', day); set('#lgbVal', String(v)); document.querySelector('[data-lgbadd]').click(); }, [id, v, day]); await wait(500); };
    const DAY = HEAD('Omar Test Khan');

    // typing a second number beside an urgent one
    await fresh('Omar Test Khan'); await type('k', 7.4); let s = await st(); check('the first urgent result is saved with no question', vals(s) === '7.4' && !s.ask && s.urgent, s);
    await type('k', 4.4); s = await st(); check('a second number that day: the question names 7.4 and its day', /Potassium 7\.4 mmol\/L/.test(s.ask) && /10 Dec 2026/.test(s.ask) && vals(s) === '7.4', s);
    for (const width of [390, 320]) { await p.setViewportSize({ width, height: 700 }); await wait(200); const g = await p.evaluate(() => { const d = document.querySelector('#bloodAsk'), r = d.getBoundingClientRect(); return { open: d.open, l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight, side: d.scrollWidth - d.clientWidth, btn: [...d.querySelectorAll('button')].map(b => b.getBoundingClientRect().height), words: d.innerText.trim().split(/\s+/).length, top: d.contains(document.elementFromPoint(innerWidth / 2, (r.top + r.bottom) / 2)) }; });
      check(`it fits a ${width} px screen, on top, with buttons a thumb can hit`, g.open && g.top && g.l >= 0 && g.r <= g.w && g.t >= 0 && g.b <= g.h && g.side <= 0 && g.btn.length === 2 && g.btn.every(h => h >= 44) && g.words < 20, g); await shot(`ask-${width}`); }
    await p.setViewportSize({ width: 390, height: 844 });
    const before = s.all; await press('[data-bgkeep]'); s = await st(); check('"Keep it" changes nothing, and the warning stays', s.all === before && !s.ask && s.urgent && s.disk === '7.4', s);
    await type('k', 4.4); await p.keyboard.press('Escape'); await wait(400); s = await st(); check('the back key keeps it too', s.all === before && !s.ask, s);
    await type('k', 4.4); await press('[data-bgout]'); s = await st(); check('"Go on" saves both, on the phone too', vals(s) === '4.4,7.4' && s.disk === '4.4,7.4' && !s.ask, s);
    check('and she is asked which is right', await p.evaluate(() => document.querySelectorAll('#bdAlerts [data-bakeep]').length === 2));
    await tap('#bdAlerts [data-bakeep]'); s = await st(); check('the banner shows both numbers, so its answer is not asked about again', s.live.length === 1 && !s.ask, s);

    // Undo of an upload that holds an urgent result
    await fresh('Omar Test Khan'); await upload([...DAY, 'Ferritin   40   ug/L   30 - 400', 'Potassium   7.4   mmol/L   3.5 - 5.1']); await tap('[data-biyes]'); s = await st(); check('an upload with 7.4 is saved', vals(s) === '40,7.4', s);
    await tap('[data-biundo]'); s = await st(); check('Undo names 7.4 first', /Potassium 7\.4/.test(s.ask) && vals(s) === '40,7.4', s); await press('[data-bgkeep]'); s = await st(); check('"Keep it": nothing is taken back, Undo is still there', vals(s) === '40,7.4' && !!s.saved && s.urgent, s);
    await tap('[data-biundo]'); await press('[data-bgout]'); s = await st(); check('"Go on": the whole upload is taken back', !s.live.length && !s.disk && !s.saved, s);

    // an ordinary upload and Undo are never asked about
    await upload([...DAY, 'Ferritin   40   ug/L   30 - 400']); await tap('[data-biundo]'); s = await st(); check('with nothing urgent, no question', !s.ask && !s.live.length, s);

    // editing a normal result onto the day of an urgent one: "Go on" leaves one row, not two
    await fresh('Omar Test Khan'); await type('k', 7.4); await type('k', 4.4, '2026-12-08'); const id = await p.evaluate(() => window.__shred.S.longevity.bloods.find(e => e.value === 4.4).resultId);
    if (!await p.$(`[data-lgedit="${id}"]`)) await tap('[data-lghist="k"]'); await tap(`[data-lgedit="${id}"]`); await p.evaluate(() => { document.querySelector('#lgeDate').value = '2026-12-10'; }); await tap('[data-lgesave]'); s = await st(); check('moving it beside 7.4 names 7.4', /7\.4/.test(s.ask), s);
    await press('[data-bgout]'); s = await st(); check('"Go on" moves it, and leaves no second copy', vals(s) === '4.4,7.4' && s.disk === '4.4,7.4', s);

    // putting a removed result back beside an urgent one is saved after "Go on"
    await fresh('Omar Test Khan'); await type('k', 4.4); const gone = await p.evaluate(() => window.__shred.S.longevity.bloods.find(e => e.value === 4.4).resultId);
    if (!await p.$(`[data-lgdel="${gone}"]`)) await tap('[data-lghist="k"]'); await tap(`[data-lgdel="${gone}"]`); await type('k', 7.4); await tap('[data-bdundo]'); s = await st(); check('putting 4.4 back names 7.4', /7\.4/.test(s.ask) && vals(s) === '7.4', s);
    await press('[data-bgout]'); s = await st(); check('"Go on" puts it back, on the phone too', vals(s) === '4.4,7.4' && s.disk === '4.4,7.4', s);

    // "Keep it" on one row of a report never blocks another urgent row
    await fresh('Omar Test Khan'); await type('k', 7.4); await upload([DAY[0], 'Collected: 10/12/2026 17:45', 'Potassium   4.4   mmol/L   3.5 - 5.1']); await tap('[data-bisecond]');
    await upload([DAY[0], 'Collected: 10/12/2026 08:30', 'Potassium   7.4   mmol/L   3.5 - 5.1', 'Fasting glucose   2.2   mmol/L   3.9 - 5.5']); const row = n => p.evaluate(n => [...document.querySelectorAll('[data-birow]')].find(e => e.innerText.includes(n))?.querySelector('[data-biyes]')?.click(), n).then(() => wait(500));
    await row('Potassium'); s = await st(); check('the row that would change 7.4 asks', /7\.4/.test(s.ask), s); await press('[data-bgkeep]'); await row('glucose'); s = await st();
    check('the other urgent row is still saved, with no question', s.live.some(e => e.v === 2.2) && s.live.some(e => e.v === 7.4) && !s.ask && /Potassium/.test(s.review), s);

    // restoring an older backup names the urgent result it does not hold (js/backup-ui.js)
    await fresh('Omar Test Khan'); const older = await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('shred_qk_v1')); delete o.cloud; return JSON.stringify(o); }); await type('k', 7.4);
    const pick = async text => { await p.setInputFiles('#restoreFile', { name: 'older.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await p.waitForSelector('#bkDoRestore', { state: 'attached' }); await wait(200); return p.evaluate(() => ({ named: document.querySelector('#bkUrgent')?.innerText || document.querySelector('#bkUrgent')?.textContent || '', first: document.querySelector('#bkKeep')?.className })); };
    let r = await pick(older); check('an older backup: 7.4 is named, and saving a fresh backup is the main button', /Potassium 7\.4/.test(r.named) && r.first === 'cta', r);
    await p.$eval('#bkCancel', e => e.click()); s = await st(); check('Cancel changes nothing', vals(s) === '7.4' && s.disk === '7.4', s);
    r = await pick(await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('shred_qk_v1')); delete o.cloud; return JSON.stringify(o); })); check('a backup that holds it names nothing', !r.named && r.first === 'ghost', r); await p.$eval('#bkCancel', e => e.click());
    // the box is open, then an urgent result is saved: Restore names it first (js/backup-ui.js)
    await fresh('Omar Test Khan'); r = await pick(older); await type('k', 7.4); await p.$eval('#bkDoRestore', e => e.click()); await wait(300); s = await st(); const named = await p.evaluate(() => document.querySelector('#bkUrgent')?.textContent || '');
    check('a result saved while the restore box is open is named, and nothing is restored yet', /Potassium 7\.4/.test(named) && s.disk === '7.4', { named, s }); await p.$eval('#bkCancel', e => e.click());

    // a new report while one is unfinished (js/bloodimport-ui.js inPlace): asked first, by paste, by file and by two uploads close together
    const pageOf = lines => `<pre style="font:14px monospace">${lines.join('\n').replace(/</g, '&lt;')}</pre>`, B1 = [...DAY, 'Ferritin   40.5   ug/L   30 - 400'], A1 = [...DAY, 'Potassium   7.4   mmol/L   3.5 - 5.1'];
    const maker = await b.newPage(); await maker.setContent(pageOf(B1)); const pdf = await maker.pdf({ format: 'A4' }); await maker.close();
    const pasteIn = async lines => { if (!(await p.isVisible('#biPasteText'))) { await p.evaluate(() => { if (document.querySelector('#bdAdd')?.hidden) document.querySelector('[data-bdup]').click(); }); await wait(300); if (!(await p.$('#biPasteText'))) await tap('[data-bipaste]'); } await p.$eval('#biPasteText', (e, t) => { e.value = t; }, lines.join('\n')); await tap('[data-bipastego]'); };
    const waits = () => p.evaluate(() => (window.__shred.S.longevity.importDraft?.collections || []).flatMap(c => c.rows.map(r => r.value)).join()), ASKS = /Finish the report you started, or discard it\?/;
    await fresh('Omar Test Khan'); await pasteIn(A1); check('a pasted report with 7.4 waits', (await waits()) === '7.4', await waits());
    await pasteIn(B1); s = await st(); check('by paste: asked first, naming 7.4', ASKS.test(s.ask) && /Potassium 7\.4/.test(s.ask) && (await waits()) === '7.4', s); await shot('ask-report');
    await press('[data-bgkeep]'); s = await st(); check('"Finish it": the first report is still there and nothing is saved', !s.ask && (await waits()) === '7.4' && !s.live.length, s);
    if (await p.$('#bdPdf')) { await p.setInputFiles('#bdPdf', { name: 'second.pdf', mimeType: 'application/pdf', buffer: pdf }); await p.waitForSelector('#bloodAsk', { timeout: 20000 }); s = await st(); check('by file (PDF): asked first, naming 7.4', ASKS.test(s.ask) && /Potassium 7\.4/.test(s.ask) && (await waits()) === '7.4', s);
      await press('[data-bgout]'); await wait(600); s = await st(); check('"Discard it": the second report takes its place', !s.ask && (vals(s) === '40.5' || (await waits()) === '40.5'), { s, w: await waits() }); }
    else check('the PDF way in is on the page', false);
    await fresh('Omar Test Khan'); await pasteIn([...DAY, 'Potassium   4.4   mmol/L   3.5 - 5.1']); await pasteIn(B1); s = await st(); check('an ordinary unfinished report is asked about too, with no number named', ASKS.test(s.ask) && !/Potassium/.test(s.ask), s); await press('[data-bgkeep]');
    await fresh('Omar Test Khan'); await p.evaluate(([a, b]) => { const q = [[a, 300], [b, 900]]; globalThis.Capacitor = { ...(globalThis.Capacitor || {}), Plugins: { ...(globalThis.Capacitor?.Plugins || {}), TextScan: { addListener: async () => ({ remove() {} }), scan: () => { const [lines, ms] = q.shift(); return new Promise(r => setTimeout(() => r({ lines, pages: 1, pageCount: 1, truncated: false, textPages: 1, ocrPages: 0 }), ms)); } } } }; document.querySelector('[data-bdup]').click(); document.querySelector('[data-bdup]').click(); }, [A1, B1]);
    await wait(1600); s = await st(); check('two uploads close together: 7.4 is still there, or named', (await waits()) === '7.4' && (!s.ask || /Potassium 7\.4/.test(s.ask)), { s, w: await waits() });

    // an urgent value that is read keeps its warning until it is saved, or named and dropped (30 Dec 2026)
    const K74 = 'Potassium   7.4   mmol/L   3.5 - 5.1', warn = () => p.evaluate(() => /Potassium 7\.4/.test(document.querySelector('#bdAlerts')?.innerText || '')), again = async () => { await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await wait(500); await open(); };
    await fresh('Omar Test Khan'); await upload([...DAY, K74, 'Ferritin   40   ug/L   30 - 400']); await tap('[data-biundo]'); s = await st(); check('Undo with 7.4 waiting: the saved one goes, 7.4 waits and warns', !s.ask && !s.live.length && (await waits()) === '7.4' && await warn(), { s, w: await waits() }); await shot('undo-waits'); await again(); check('and after the app is closed', await warn());
    await tap('[data-lgbdrop]'); s = await st(); check('Discard names 7.4', /Potassium 7\.4/.test(s.ask), s); await shot('discard-names'); await press('[data-bgkeep]'); check('"Keep it": it still warns', await warn()); await tap('[data-lgbdrop]'); await press('[data-bgout]'); s = await st(); check('"Go on": it is gone', !s.draft && !(await warn()), s);
    await fresh('Omar Test Khan'); await pasteIn([...DAY, K74, 'Ferritin   40   ug/L   30 - 400']); await tap('[data-lgball]'); check('ticked is not saved: it still warns', await warn()); await tap('[data-bilater]'); await again(); check('Finish later, app closed: it still warns', await warn());
    await fresh('Omar Test Khan'); await upload([...DAY, K74, K74.replace('7.4', '7.2')]); check('printed twice: it warns and both can be tapped', await warn() && await p.$$eval('[data-bipick]', x => x.length) === 2, await p.innerText('#bdAlerts').catch(() => '')); await shot('printed-twice');
    await fresh('Omar Test Khan'); await p.evaluate(lines => { globalThis.Capacitor = { ...(globalThis.Capacitor || {}), Plugins: { ...(globalThis.Capacitor?.Plugins || {}), TextScan: { scan: async () => ({ lines }) } } }; const o = document.querySelector('#obBloods'); for (let e = o; e && e !== document.body; e = e.parentElement) { e.hidden = false; if (e.tagName === 'DIALOG' && !e.open) e.showModal(); } o.querySelector('[data-obchoice=now]').click(); }, [...DAY, K74, 'Ferritin   40   ug/L   30 - 400']); await wait(300); await p.$eval('[data-obb=scan]', e => e.click()); await wait(500);
    const su = await p.evaluate(() => { const u = document.querySelector('#obBloodsUp'), a = u.querySelector('.alert.urgent'), r = a?.getBoundingClientRect(); return { words: a?.innerText || '', save: !!u.querySelector('[data-obb=save]:disabled'), w: r?.width, h: r?.height, side: u.scrollWidth - u.clientWidth }; }); check('sign-up: the warning is there before Save', /Potassium 7\.4/.test(su.words) && su.save && su.w > 200 && su.h > 40 && su.side <= 0, su); await p.$eval('#obBloodsUp', e => e.scrollIntoView({ block: 'start' })); await shot('signup-warns');
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(bad ? `${bad} FAILED` : 'All blood-guard page checks passed.'); process.exit(bad ? 1 : 0);
})();
