// Rehab page region and Brain page sleep date in the real app, on the SHIPPED defaults (Studio + short sign-up).
// 21 Dec 2026, QK 4.7 brief Batch 1 item 5. Knee plan → shoulder plan → knee plan: controls, readings, recordings and
// an open symptom form belong to the plan's region only; Brain: a three-day-old night shows its own date, a corrected
// night says so. Synthetic person and records only. Browser emulation (headless Chromium), not a device result.
// TZ=Asia/Dubai (default) or Asia/Karachi. SHRED_ROOT=<checkout> runs it against another build (before/after).
process.env.SHRED_DEFAULT_FLAGS = '1';
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.webp': 'image/webp' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const TZ = process.env.TZ || 'Asia/Dubai', DAY = 864e5;

(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: TZ });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { state: 'visible', timeout: 20000 });
    await signUp(p, { route: 'physical', short: true, name: 'Omar' }); await p.waitForTimeout(800);
    const go = id => p.evaluate(i => window.__shred.tab(i), id);
    const text = sel => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);
    const has = sel => p.evaluate(s => !!document.querySelector(`#rehab [data-st-health] ${s}`), sel);
    const rehab = async () => { await go('train'); await p.waitForTimeout(250); await go('rehab'); await p.waitForSelector('#rehab [data-st-health] [data-st=rehab-title]', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300); if (!(await p.evaluate(() => document.querySelector('#rehabNotes').open))) { await p.click('#rehabNotes > summary'); await p.waitForTimeout(200); } }; // 28 Dec 2026, deliberate (QK: short pages): the readings are a page of their own
    const plan = (cond, side, extra) => p.evaluate(([cond, side, extra, DAY]) => {
      const S = window.__shred.S, now = Date.now(); S.rehab ||= { history: [] }; S.rehab.history ||= [];
      if (S.rehab.active) S.rehab.history.push({ ...S.rehab.active, endedAt: now });
      S.rehab.active = { cond, startedAt: now - 10 * DAY, phase: 0, phaseStartedAt: now - 10 * DAY, injured: side, postOp: false, diagnosed: true, acts: [], psfs: [],
        usualMorning: 1, checkins: [], tests: [], kneeTests: [], notes: [], painLimit: 3, doseLevel: 1, sessionsPerWeek: 3, lastReassessAt: now - 10 * DAY, ...extra };
      window.__shred.persist?.();
    }, [cond, side, extra, DAY]);

    // 1. Knee plan with a clinician knee reading, a squat recording and a knee symptom.
    await p.evaluate(DAY => { window.__seedNow = Date.now(); }, DAY);
    await plan('pfp', 'L', { tests: [{ at: Date.now() - 3 * DAY, test: 'kneeFlexion', side: 'L', value: 120, method: 'clinician', by: 'Physio' }],
      kneeTests: [{ at: Date.now() - 2 * DAY, L: 8, R: 4, quality: 80 }],
      symptoms: [{ at: Date.now() - DAY, logged: Date.now() - DAY, side: 'L', spot: 'spot2', label: 'Outer side of the knee', pain: 2, soreness: 3, context: 'Stairs', time: 'Yesterday' }] });
    await rehab();
    check('knee plan: title', await text('[data-st=rehab-title]') === 'Left knee', await text('[data-st=rehab-title]'));
    check('knee plan: knee motion and knee bend tile', await has('[data-st=knee-motion]') && await has('[data-st=knee-tile]'));
    check('knee plan: squat recording listed', /Single-leg squat/.test(await text('#rehab [data-st=my-movement]') || ''), await text('#rehab [data-st=my-movement]'));
    // Open the knee symptom for editing and leave it open.
    await p.click('#rehab [data-st-health] [data-fix]'); await p.waitForTimeout(200);
    check('knee plan: edit form open on the knee entry', /Outer side of the knee/.test(await text('#rehab [data-st=symptom-form]') || ''), await text('#rehab [data-st=symptom-form]'));

    // 2. Switch to a shoulder plan. An older app saved a squat recording onto it (kneeTests) — it must not show.
    await plan('cuff', 'R', { kneeTests: [{ at: Date.now() - DAY, L: 9, R: 3, quality: 80 }],
      symptoms: [{ at: Date.now() - DAY, logged: Date.now() - DAY, side: 'R', spot: 'spot0', label: 'Front of the shoulder', pain: 3, soreness: 2, context: 'At rest', time: 'Yesterday' }] });
    await rehab();
    check('shoulder plan: title', await text('[data-st=rehab-title]') === 'Right shoulder', await text('[data-st=rehab-title]'));
    check('shoulder plan: no knee motion control', !(await has('[data-st=knee-motion]')));
    check('shoulder plan: no knee bend tile', !(await has('[data-st=knee-tile]')));
    check('shoulder plan: no single-leg squat recordings', !/Single-leg squat|knee drift/.test(await text('#rehab [data-st=my-movement]') || ''), await text('#rehab [data-st=my-movement]'));
    const form = await p.evaluate(() => { const f = document.querySelector('#rehab [data-st=symptom-form]'); return f && !f.hidden ? f.textContent : ''; });
    check('shoulder plan: the knee edit form does not reopen here', !form, form);
    check('shoulder plan: only shoulder symptom notes', /Front of the shoulder/.test(await text('#rehab [data-st=symptom-list]') || '') && !/knee/i.test(await text('#rehab [data-st=symptom-list]') || ''), await text('#rehab [data-st=symptom-list]'));
    await p.click('#rehab [data-st=log-symptom]'); await p.waitForTimeout(200);
    const spots = await p.$$eval('#rehab [data-st=symptom-form] [data-f=spot]', bs => bs.map(b => b.textContent));
    check('shoulder plan: symptom places are shoulder places', spots.length && spots.every(s => /shoulder|arm/i.test(s)), spots.join());
    await p.click('#rehab [data-st=symptom-form] [data-act=cancel]').catch(() => {});

    // 3. Back to a knee plan: the knee controls return; the shoulder's notes are not carried.
    await plan('pfp', 'L', {});
    await rehab();
    check('back to knee: knee motion and tile return', await has('[data-st=knee-motion]') && await has('[data-st=knee-tile]'));
    check('back to knee: no shoulder notes on the knee plan', !/shoulder/i.test(await text('#rehab [data-st-health]') || ''), '');
    check('history keeps both earlier plans', await p.evaluate(() => window.__shred.S.rehab.history.map(h => h.cond).join()) === 'pfp,cuff');

    // 4. Brain: a device night that woke three days ago, nothing since.
    await p.evaluate(DAY => {
      const S = window.__shred.S, end = new Date(Date.now() - 3 * DAY); end.setHours(7, 0, 0, 0);
      const lab = new Date(end.getTime() - DAY), k = `${lab.getFullYear()}-${String(lab.getMonth() + 1).padStart(2, '0')}-${String(lab.getDate()).padStart(2, '0')}`;
      S.health ||= {}; S.health.data ||= {}; S.health.data.nights = { [k]: { end: end.getTime(), asleepMin: 390, sourceName: 'Apple Watch' } }; S.readiness = [];
    }, DAY);
    await go('brain'); await p.waitForSelector('#brain [data-st=sleep]', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300);
    const s3 = await text('#brain [data-st=sleep]');
    const want = await p.evaluate(DAY => new Date(Date.now() - 3 * DAY).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }), DAY);
    check('brain: a three-day-old night is not called "Last night"', !/Last night/.test(s3 || ''), s3);
    check('brain: it shows its own wake date', (s3 || '').includes(want) && /3 days ago/.test(s3), `${s3} | want ${want}`);
    // 5. Today: the device said 4 h, the person corrected it to 7 h 30 min.
    await p.evaluate(DAY => {
      const S = window.__shred.S, end = new Date(); end.setHours(Math.min(7, end.getHours()), 0, 0, 0);
      const lab = new Date(end.getTime() - DAY), k = `${lab.getFullYear()}-${String(lab.getMonth() + 1).padStart(2, '0')}-${String(lab.getDate()).padStart(2, '0')}`;
      S.health.data.nights[k] = { end: end.getTime(), asleepMin: 240, sourceName: 'Apple Watch' };
      S.readiness = [{ at: end.getTime() + 60e3, sleepH: 7.5, sleepFix: { from: 4, at: end.getTime() + 60e3 } }];
    }, DAY);
    await go('train'); await p.waitForTimeout(200); await go('brain'); await p.waitForTimeout(500);
    const s5 = await text('#brain [data-st=sleep]');
    check('brain: today\'s night is "Last night"', /Last night/.test(s5 || ''), s5);
    check('brain: a corrected night says "Corrected by you", not device-recorded', /Corrected by you/.test(s5 || '') && !/Recorded by your device/.test(s5 || '') && /7 h 30 min/.test(s5), s5);
    check('brain: the device figure is kept beside it', /device recorded 4 h 00 min/.test(s5 || ''), s5);
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.log('FAIL threw', e.message); fails++; } finally { await b.close(); }
  console.log(`\n${fails ? `${fails} FAILED` : 'ALL PASS'} (${n} checks, ${TZ})`);
  process.exit(fails ? 1 : 0);
})();
