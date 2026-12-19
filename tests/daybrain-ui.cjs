// Daily brain on screen (js/brain-today-ui.js): mocked signals (a "feeling ill" check-in, real low ferritin and vitamin D results from
// the bloods adapter) → the Home card "Today's plan was adjusted" with its reasons and Undo → the explain screen with
// every signal and the winning rule (ferritin comes from a real Bloods-page result, not a mock) → the monthly report (collapsed feature cards, tap to expand, share image).
// Run: node tests/daybrain-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), pad = n => String(n).padStart(2, '0');
      const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
      S.moodLog = [{ day: dk(now), at: now, mood: 2, x: { ill: true } }];
      S.sessions = (S.sessions || []).concat([1, 2].map(h => ({ at: now - h * 3600e3, ex: 'squat', name: 'Squat', kg: 60, reps: 5 })));
      S.dayBrain = { reportOpen: dk(now).slice(0, 7) };
      // A real low-ferritin result in the Bloods log: reaches the brain through the providers js/app.js registers.
      S.longevity = { ...(S.longevity || {}), bloods: [{ id: 'ferritin', si: 18, unit: 'µg/L', at: now - 20 * 864e5, lo: 30, hi: 400 }, { id: 'vitd', si: 30, unit: 'nmol/L', at: now - 20 * 864e5, lo: 50, hi: 250 }] }; // a printed lab range: without one a result changes nothing (13 Dec 2026 review, clinical.md missing range)
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.goto('https://shred.local/'); await p.waitForTimeout(1800);
    const card = await text('#brainHome');
    check('Home shows "Today\'s plan was adjusted"', await vis('#bxPlan') && /Today's plan was adjusted/.test(card), card);
    check('the reason uses what they said', /you said you feel ill/i.test(card), card);
    check('illness (safety) changes have no Undo (review 02B, 2026-12-12)', (await p.$$('#bxPlan [data-bx^="undo:"]')).length === 0);
    check('at most 3 brain cards', (await p.$$('#brainHome .bx-card:not([data-bxcard="report"])')).length <= 3);
    check('no cause or diagnosis words on Home', !/caus|cure|treat|diagnos|\bwill\b/i.test(card), card);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).dayBrain);
    const k = Object.keys(st.days || {}).sort().pop();
    check('decision saved for the no-flip rule', st.days?.[k]?.set?.intensity === 'rest', st.days);
    await p.click('#bxWhy'); await p.waitForTimeout(500);
    const ex = await text('#bxExplain');
    check('explain screen opens', await vis('#bxExplain'));
    check('explain lists the signals used (a real vitamin D result reaches it)', /Feeling ill/.test(ex) && /Vitamin D/.test(ex), ex);
    check('explain names the winning rule', /safety\.ill-checkin/.test(ex), ex);
    const exAll = await p.evaluate(() => document.querySelector('#bxExplain').textContent);
    check('a ferritin result never reaches the daily brain (private review only, 12 Dec 2026)', !/ferritin/i.test(exAll), exAll);
    check('the vitamin D rule still applies alongside the illness rule (different setting, no conflict)', /bloods\.vitd-low/.test(exAll), exAll);
    await p.click('#bxPrefsBtn'); await p.waitForTimeout(400);
    check('"What the brain uses" opens with switches', await vis('#bxPrefs') && (await p.$$('#bxPrefs [data-bxsrc]')).length >= 6);
    check('"Anything we should know?" list', /Beta-blockers/.test(await text('#bxPrefs')));
    await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });
    check('the plan card does not offer to undo a safety rest', !/undone/.test(await text('#bxPlan')));
    // Monthly report.
    check('report card on Home', await vis('#bxReportBtn'));
    await p.click('#bxReportBtn'); await p.waitForTimeout(800);
    const rep = await text('#bxReport');
    check('report opens with the summary', await vis('#bxReport') && /sessions/i.test(rep), rep);
    check('feature cards present', (await p.$$('#bxReport details.bx-feat')).length >= 1);
    check('collapsed by default', await p.evaluate(() => [...document.querySelectorAll('#bxReport details.bx-feat')].every(d => !d.open)));
    check('collapsed shows the headline', /Sessions/.test(await p.evaluate(() => document.querySelector('#bxReport details.bx-feat summary').innerText)));
    await p.click('#bxReport details.bx-feat summary'); await p.waitForTimeout(200);
    check('tap expands to the metrics', await p.evaluate(() => document.querySelector('#bxReport details.bx-feat').open) && await vis('#bxReport details.bx-feat table'));
    check('no empty values', !/undefined|NaN|null/.test(await text('#bxReport')));
    const dl = p.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await p.evaluate(() => { navigator.canShare = undefined; });
    // 17 Dec 2026 (UX & retention brief, monthly report P0): Share opens a preview of exactly what is shared first.
    await p.click('#bxShare'); await p.waitForTimeout(200);
    const prev = await text('#bxSharePrev');
    check('share: a preview first, training only by default, nothing private', await vis('#bxSharePrev') && /Training/.test(prev) && !/From your coach|Mind ·|Average mood|Cycle length|Markers in range|Average pain|kcal|Weight/.test(prev.split('What will be shared')[1].split('Share this card')[0].replace(/Mind, sleep, cycle.*?shared card\./, '')), prev);
    const alt = await p.getAttribute('#bxSharePrev .bx-share-preview', 'aria-label');
    check('share: the preview has a text alternative matching its lines', !!alt && alt.startsWith('Shred · '), alt);
    await p.click('[data-bx=sharego]');
    const d = await dl;
    check('share exports an image', !!d && /\.png$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `daybrain-ui: ${fails} FAILED` : 'daybrain-ui: all pass');
  process.exitCode = fails ? 1 : 0;
})();
