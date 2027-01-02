// Brain and mood check in the real app, on the SHIPPED defaults (Studio look + short sign-up, no test override).
// 21 Dec 2026, QK 4.7 brief Batch 1 item 1: PHQ-9 item 9 above 0 must make support available at answer time, even with
// the other questions blank or a failed save; no routine reassurance next to it; a saved result keeps it; offline it
// still shows; a different account never sees the open answers. Synthetic person and answers only.
// Browser emulation (headless Chromium), not a device result. This is not a clinical review: a qualified mental-health
// clinician must review the flow before client use (docs/review/qk47/mood-check-clinician-review.md).
process.env.SHRED_DEFAULT_FLAGS = '1'; // the shipped build: no pinned full sign-up or classic look
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.webp': 'image/webp' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const REASSURE = /little low mood|low range|in the low range/i;

(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Karachi' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    // 1 Jan 2027, deliberate (QK: simple pages): members now get one question at a time, behind a tap. "Item 9 first, the rest blank" can only be
    // done on the long form, so this file opens that one. The members' pages are in tests/longevity-simple-ui.cjs: Help now on every question,
    // and a self-harm answer shows help at once, before saving.
    await p.addInitScript(() => { try { localStorage.setItem('qk_meopen', '1'); } catch {} });
    await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { state: 'visible', timeout: 20000 });
    const flags = await p.evaluate(() => localStorage.getItem('shred_launch_flags_v1'));
    check('default build: no launch-switch override stored', flags === null, flags);
    await signUp(p, { route: 'wellbeing', short: true, name: 'Hina' }); await p.waitForTimeout(800);
    check('signed up on the short path', await p.evaluate(() => !!window.__shred.S.profile), '');
    const open = async () => { await p.evaluate(() => window.__shred.tab('braincheck')); await p.waitForSelector('#bcForm', { state: 'visible', timeout: 15000 }); };
    const pickPhq9 = async () => { await p.click('#bcForm [data-bcform=phq9]'); await p.waitForTimeout(150); };
    const answer = async (i, v) => { await p.click(`#bcForm [data-bcans="${i}"][data-v="${v}"]`); await p.waitForTimeout(80); };
    const supp = () => p.evaluate(() => { const e = document.querySelector('#bcSupport'); return e && !e.hidden ? e.textContent : ''; });
    const toast = () => p.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : ''; });

    // 1. Item 9 answered FIRST, every other question blank: support shows at once, nothing saved yet.
    await open(); await pickPhq9();
    check('before any answer: no support box', !(await supp()), await supp());
    await answer(8, 1);
    const s1 = await supp();
    check('item 9 first (others blank): support shows at answer time', /not have to carry this alone/.test(s1), s1);
    check('support has the urgent route with the stored numbers', /998/.test(s1) && /1122/.test(s1), s1);
    check('support has the non-urgent route', /safe right now/.test(s1), s1);
    check('nothing saved before "See my result"', await p.evaluate(() => (window.__shred.S.brainCheck?.mood || []).length) === 0);
    check('support box is announced (role=alert) and has a Help now button', await p.evaluate(() => { const e = document.querySelector('#bcSupport'); return e.getAttribute('role') === 'alert' && !!e.querySelector('[data-bcgo=help]'); }));
    // 2. Edit item 9 back to 0: help is never withdrawn in the same visit.
    await answer(8, 0);
    check('edit back to 0: support stays available', !!(await supp()));

    // 3. Item 9 LAST after eight zeros, then save: no reassuring toast, tile says support, not "Low range".
    for (let i = 0; i < 8; i++) await answer(i, 0);
    await answer(8, 1);
    await p.click('#bcForm [data-bcsave]'); await p.waitForTimeout(250);
    const t3 = await toast();
    check('saved with item 9 last: toast is support-first, no reassurance', !REASSURE.test(t3) && /Help now/.test(t3), t3);
    const res = await p.textContent('#bcResultPlan') + await p.textContent('#bcPlanBox'); // 1 Jan 2027: results lead the page, the plan keeps its place under the check
    check('result tile does not say "Low range"', !/Low range/.test(res) && /Support offered/.test(res), res.slice(0, 300));
    check('plan carries "Talk to someone"', /Talk to someone/.test(res));
    const saved = await p.evaluate(() => window.__shred.S.brainCheck.mood.at(-1));
    check('scoring unchanged: total 1, published band none', saved.score === 1 && saved.band === 'none', JSON.stringify(saved));

    // 4. Reload: the saved result keeps support on screen.
    await p.reload(); await p.waitForTimeout(900); await open();
    check('saved result: support still shown after reload', /not have to carry this alone/.test(await supp()), await supp());

    // 5. Offline: the support words and Help now still work (numbers stored on the phone).
    await c.setOffline(true);
    await p.click('#bcSupport [data-bcgo=help]'); await p.waitForTimeout(400);
    check('offline: Help now opens', await p.isVisible('#help'));
    check('offline: Help now lists the numbers', /998/.test(await p.textContent('#help')) && /1122/.test(await p.textContent('#help')));
    await c.setOffline(false);

    // 6. Failed save: storage refuses the write. Support still shows (decided before saving) and the toast says so.
    await open();
    await p.evaluate(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); }; });
    await pickPhq9();
    for (let i = 0; i < 8; i++) await answer(i, 0);
    await answer(8, 2); await p.click('#bcForm [data-bcsave]'); await p.waitForTimeout(250);
    const t6 = await toast();
    check('failed save: toast says not saved and points to help', /could not be saved/.test(t6) && /Help now/.test(t6), t6);
    check('failed save: support still on screen', !!(await supp()));
    await p.evaluate(() => { Storage.prototype.setItem = window.__realSet; });

    // 7. Interrupted form, then a different account: the open answers and the support box are not theirs.
    await p.click('#bcCheck [data-bcform]'); await p.waitForTimeout(150); await pickPhq9(); await answer(8, 3); await answer(0, 2);
    await p.evaluate(() => { window.__shred.S.ownerUid = 'synthetic-B'; window.__shred.S.brainCheck = { mood: [], speed: [] }; });
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(200); await open();
    check('account B: no support box carried over from A', !(await supp()), await supp());
    check('account B: open answers cleared (form back on the quick check)', await p.evaluate(() => !document.querySelector('#bcForm [data-bcans].on')));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await b.close(); }
  console.log(`braincheck-ui: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
