// QK Studio health · brain · rehab pages in the real app (20 Dec 2026, QK Wellness Lab brief §02, §07–§10, §13).
// Browser emulation (headless Chromium, software WebGL), not a device result.
//   Classic: the gate closed loads no Studio module, stylesheet or 4D code.
//   Rehab: one record for "9 of 12" and "75 %"; nothing on the page changes the plan (old scan switches on, rules
//   unsigned); symptom entry with review, correction and a location that persists; a clinician value labelled apart
//   from an estimate; no measurement, no angle; a poor recording offers a retake; Back returns to Training.
//   Brain: rate focus, edit today, select a prior day and return; a missing day stays empty; ratings never change the
//   drawing; Help now without AI; an interrupted task stays incomplete.
//   Bloods: qualifier, units, reference text, dates and provenance kept; mismatched unit, missing range, stale file,
//   deletion; Lungs not assessed; the share view and the URL hold no value; offline the records still show.
//   Time and graphics: pause at 50 %, turn 90°, resume (rendered pixels compared), scrub release stays still, lost
//   context shows the labelled still, reduced motion starts still, 20 repeated entries leave no player behind, frame
//   rate while turning (emulation). Screenshots of every route at five widths: SHOTS_DIR=<dir>.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS_DIR || null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const ROUTES = ['longevity', 'bloods', 'brain', 'braincheck', 'rehab', 'calm', 'cycle', 'fitage', 'vitals', 'bodycomp', 'gut', 'skin', 'skinroutine', 'skincheck', 'hair', 'scalp', 'senses', 'hearing', 'family'];
const WIDTHS = [320, 375, 390, 402, 430];
const DAY = 864e5;

async function session(b, { reduced = false, width = 390 } = {}) {
  const c = await b.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await c.addInitScript(() => { try { localStorage.setItem('shred_imaging_flags_v1', JSON.stringify({ imagingReport: true, scanRules: true })); } catch {} }); // the old switches, on
  await fixClock(c);
  const requested = [];
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; requested.push(u);
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  return { c, p, errs, requested };
}
const wait = (p, ms) => p.waitForTimeout(ms);
async function signIn(p, url) {
  await p.goto(url); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: 'man', age: 34, name: 'Omar' }); await wait(p, 800);
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
}
// Records a person could have saved. Built in the page so times follow the page clock.
async function seed(p) {
  await p.evaluate(DAY => {
    const S = window.__shred.S, now = Date.now(), day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const start = now - 26 * DAY;
    S.rehab ||= {};
    S.rehab.active = { cond: 'hamstring', startedAt: start, phase: 1, phaseStartedAt: now - 20 * DAY, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [{ at: start, score: 5, ratings: [5] }],
      usualMorning: 2, checkins: Array.from({ length: 9 }, (_, i) => ({ at: start + (i * 2 + 1) * DAY, during: 2, after: 2 })).concat([{ at: start + 3 * DAY + 3600e3, during: 3, after: 2 }]),
      tests: [{ at: now - 5 * DAY, test: 'kneeFlexion', side: 'R', value: 112, method: 'clinician', by: 'Physio' }, { at: now - 9 * DAY, test: 'kneeFlexion', side: 'R', value: 98, method: 'camera' }],
      kneeTests: [{ at: now - 2 * DAY, L: null, R: null, quality: 22 }], notes: [], consult: null, painLimit: 3, doseLevel: 1, sessionsPerWeek: 2, lastReassessAt: start };
    S.rehab.imaging = [{ id: 'im1', at: now - 10 * DAY, ticks: { weightBearing: true }, words: 'Careful.', consent: true }];
    // Blood results: ldl (lab range, two dates), alt with "<", hba1c with a unit that doesn't match its value, tsh with no
    // range, a stale ferritin, a deleted creatinine.
    S.longevity ||= {};
    S.longevity.bloods = [
      { id: 'ldl', si: 3.6, value: 3.6, unit: 'mmol/L', at: now - 40 * DAY, lo: null, hi: 3, via: 'report', confirmed: true, source: 'City Lab' },
      { id: 'ldl', si: 3.1, value: 3.1, unit: 'mmol/L', at: now - 3 * DAY, lo: null, hi: 3, via: 'typed', confirmed: true },
      { id: 'hdl', si: 1.4, value: 1.4, unit: 'mmol/L', at: now - 3 * DAY, via: 'typed', confirmed: true },
      { id: 'alt', si: 5, value: 5, unit: 'U/L', q: '<', at: now - 3 * DAY, lo: 7, hi: 40, via: 'report', confirmed: true },
      { id: 'hba1c', si: 5.7, value: 5.7, unit: 'mmol/mol', at: now - 3 * DAY, via: 'typed', confirmed: true },
      { id: 'tsh', si: 2.1, value: 2.1, unit: 'mIU/L', at: now - 3 * DAY, via: 'typed', confirmed: true },
      { id: 'ferritin', si: 80, value: 80, unit: 'µg/L', at: now - 500 * DAY, via: 'typed', confirmed: true },
      { id: 'creat', si: 88, value: 88, unit: 'µmol/L', at: now - 3 * DAY, via: 'typed', confirmed: true, deleted: true },
    ];
    // Brain: focus on two of the last seven days (a gap in between), energy on one, sleep reported on one.
    S.brainCheck ||= {}; S.brainCheck.focus = [{ day: day(now - 3 * DAY), at: now - 3 * DAY, v: 7 }, { day: day(now - DAY), at: now - DAY, v: 5 }];
    S.moodLog = [{ day: day(now - DAY), at: now - DAY, mood: 4, energy: 2 }];
    S.readiness = [...(S.readiness || []), { at: now - 8 * 3600e3, sleepH: 7.5 }];
  }, DAY);
}
const go = (p, id, how) => p.evaluate(([i, h]) => window.__shred.tab(i, h), [id, how]);
const screen = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
const text = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);
const plan = p => p.evaluate(() => { const a = { ...window.__shred.S.rehab.active }; delete a.symptoms; return JSON.stringify(a); });
const st4d = (p, s) => p.evaluate(sel => document.querySelector(sel)?._st4d?.state() || null, s);
// Mean absolute difference (0–255) of two PNG data URLs, decoded in the page.
const diff = (p, a, b) => p.evaluate(async ([a, b]) => {
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
  const [x, y] = await Promise.all([img(a), img(b)]); const w = Math.min(x.width, 400), h = Math.min(x.height, 400);
  const get = i => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(i, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const A = get(x), B = get(y); let s = 0; for (let k = 0; k < A.length; k += 4) s += Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]); return s / (w * h * 3);
}, [a, b]);
const frame = (p, sel) => p.$eval(sel + ' .st4d-cv', c => c.toDataURL('image/png'));
const elShot = async (p, sel) => 'data:image/png;base64,' + (await (await p.$(sel + ' .st4d-cv')).screenshot()).toString('base64');
async function scrubTo(p, sel, f) { await p.$eval(sel + ' [data-4d=scrub]', (r, v) => { r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }, Math.round(f * 1000)); await wait(p, 120); }

// 26 Dec 2026, deliberate (QK: extremely simple Mind): ratings, week and the nerve cell sit in one closed "Focus and energy" fold on the Brain side. Opened here by the same two taps a member makes.
const brainFold = async p => {
  await p.click('.mind-seg [data-mindview=brain]'); await wait(p, 400);
  if (!(await p.$eval('#brain .st-brain-more', d => d.open))) { await p.click('#brain .st-brain-more > summary'); await wait(p, 300); }
};

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const stats = {};
  try {
    /* ---------- Classic: gate closed ---------- */
    const A = await session(b);
    await signIn(A.p, 'https://shred.local/'); await seed(A.p);
    for (const id of ['rehab', 'brain', 'bloods', 'longevity']) { await go(A.p, id); await wait(A.p, 300); }
    check('classic: no Studio panel on any of these screens', await A.p.evaluate(() => !document.querySelector('[data-st-health]')));
    check('classic: no Studio health module, stylesheet, 4D code or images requested', !A.requested.some(u => /studio-health|studio-4d|studio-neuron|css\/studio|img\/studio/.test(u)), A.requested.filter(u => /studio/.test(u)).join());
    check('classic: no page errors', !A.errs.length, A.errs.join(' | '));
    await A.c.close();

    /* ---------- Studio ---------- */
    const B = await session(b), p = B.p;
    await signIn(p, 'https://shred.local/?qkTheme=studio'); await seed(p);
    await go(p, 'train', 'tab'); await wait(p, 300); await go(p, 'rehab'); await wait(p, 700);
    const before = await plan(p), exBefore = await p.$$eval('#rehabActive [data-train]', bs => bs.map(x => x.dataset.train));
    check('rehab: the plan first, the readings in a page of their own (28 Dec 2026, deliberate: QK, short pages)', await p.evaluate(() => !!document.querySelector('#rehabNotesBody > [data-st-health] [data-st=rehab-hero]') && !!document.querySelector('#rehabActive')));
    check('rehab: side and region', await text(p, '[data-st=rehab-title]') === 'Right hamstring', await text(p, '[data-st=rehab-title]'));
    check('rehab: week and phase', /Week 3 · Phase 2 of 3: Lengthening strength/.test(await text(p, '[data-st=rehab-hero] .st-sub')), await text(p, '[data-st=rehab-hero] .st-sub'));
    const pct = await text(p, '[data-st=plan-pct]'), ses = await text(p, '[data-st=sessions]');
    check('rehab: "9 of 12" and "75 %" come from the same record', pct === '75%' && /^Sessions done\s*9\/12\s*9 of 12 planned at 2 a week/.test(ses), `${pct} | ${ses}`);
    check('rehab: nine of twelve is completion only', /not healing/.test(ses), ses);
    check('rehab: a clinician value is labelled as a clinician\'s', /^Recorded by a clinician/.test(await text(p, '[data-st=knee-source]') || ''), await text(p, '[data-st=knee-source]'));
    check('rehab: poor recording offers a retake, with no angle', /No angle/.test(await text(p, '[data-st=my-movement]')) && !!(await p.$('[data-st=my-movement] [data-retake]')), await text(p, '[data-st=my-movement]'));
    // Symptom entry: tap the upper point, confirm every field, review, change, save.
    await p.click('[data-spot=upper]'); await wait(p, 150);
    check('symptom: the tapped point is preselected, side from the plan', await p.$eval('[data-f=spot][data-v=upper]', e => e.getAttribute('aria-pressed')) === 'true' && await p.$eval('[data-f=side][data-v=R]', e => e.getAttribute('aria-pressed')) === 'true');
    check('symptom: Review waits until every field is chosen', await p.$eval('[data-act=review]', e => e.disabled));
    for (const [f, v] of [['pain', '2'], ['soreness', '3'], ['context', 'Walking'], ['time', 'Now']]) { await p.click(`[data-f=${f}][data-v="${v}"]`); await wait(p, 60); }
    await p.click('[data-act=review]'); await wait(p, 100);
    check('symptom: review shows what will be saved', /Right · Upper hamstring · pain 2\/10 · soreness 3\/10 · Walking · Now/.test(await text(p, '[data-st=review]') || ''), await text(p, '[data-st=review]'));
    await p.click('[data-act=change]'); await wait(p, 80); await p.click('[data-f=spot][data-v=middle]'); await p.click('[data-act=review]'); await p.click('[data-act=save]'); await wait(p, 300);
    const sy = await p.evaluate(() => window.__shred.S.rehab.active.symptoms);
    check('symptom: saved with the corrected location', sy?.length === 1 && sy[0].spot === 'middle' && sy[0].pain === 2 && sy[0].context === 'Walking', JSON.stringify(sy));
    check('symptom: no diagnosis words on the page', !/diagnos|treat|cure|you have a|tear/i.test(await text(p, '#rehabNotesBody > [data-st-health]')), '');
    await p.click('[data-fix="0"]'); await wait(p, 100); await p.click('[data-f=pain][data-v="4"]'); await p.click('[data-act=review]');
    check('symptom: pain above the plan limit says what to do, plan unchanged', /above your plan's pain limit of 3\/10/.test(await text(p, '[data-st=symptom-form]')), await text(p, '[data-st=symptom-form]'));
    await p.click('[data-act=save]'); await wait(p, 300);
    const fixed = await p.evaluate(() => window.__shred.S.rehab.active.symptoms[0]);
    check('symptom: a correction keeps the old values beside it', fixed.pain === 4 && fixed.edited && fixed.was?.[0]?.pain === 2, JSON.stringify(fixed));
    // Everything on the page, tapped: the plan is unchanged.
    await p.click('[data-st=knee-motion]'); await wait(p, 200);
    for (const s of ['[data-spot=lower]', '[data-act=cancel]']) { await p.click(s).catch(() => {}); await wait(p, 80); }
    await go(p, 'rehab'); await wait(p, 400);
    check('rehab: old scan switches on, rules unsigned, Studio taps: zero plan changes', await plan(p) === before, '');
    check('rehab: exercises unchanged', JSON.stringify(await p.$$eval('#rehabActive [data-train]', bs => bs.map(x => x.dataset.train))) === JSON.stringify(exBefore), '');
    // Reopen: the location persists.
    await p.reload(); await wait(p, 1500); await go(p, 'train', 'tab'); await wait(p, 300); await go(p, 'rehab'); await wait(p, 700);
    check('symptom: location persists after reopening', /Middle hamstring/.test(await text(p, '[data-st=symptom-list]') || ''), await text(p, '[data-st=symptom-list]'));
    await p.click('#rehab > .back'); await wait(p, 400);
    check('rehab: Back returns to Training', await screen(p) === 'train', await screen(p));

    /* ---------- Knee 4D: time and camera ---------- */
    await go(p, 'rehab'); await wait(p, 500);
    await p.click('[data-st=knee-motion]');
    const K = '[data-st4d=knee]';
    await p.waitForFunction(() => { const s = document.querySelector('[data-st4d=knee]')?._st4d; return s && (s.frames() > 0 || s.state().failed); }, null, { timeout: 30000 }).catch(() => {});
    const k0 = await st4d(p, K);
    check('knee 4D: loads on request and draws (WebGL 2 in emulation)', k0 && !k0.failed, JSON.stringify(k0));
    check('knee 4D: "Illustrative motion" label and a text description', /Illustrative motion/.test(await text(p, K + ' .st4d-tag')) && /12°/.test(await p.$eval(K + ' .st4d-text p', e => e.textContent)));
    if (k0 && !k0.failed) {
      // A choppy model is worse than a still one: after about a second of playback the player either keeps up (≥ 15 frames
      // a second) or pauses on its frame and says so. Software WebGL in headless Chromium is usually the slow case.
      const pf0 = await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.frames()), pt0 = Date.now(); await wait(p, 2500);
      const pFps = (await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.frames()) - pf0) / ((Date.now() - pt0) / 1000);
      // 28 Dec 2026: the player needs two drawn frames to judge its speed. On a busy Mac (0.6 frames a second) that took longer than
      // 2.5 s, so the state was read just before the pause and the note just after it. A slow player must still pause and say so:
      // it gets up to 10 s more to do it, and then the state is read before the note.
      if (pFps < 12) await p.waitForFunction(() => document.querySelector('[data-st4d=knee]')._st4d.state().slowPaused, null, { timeout: 10000 }).catch(() => {});
      const pS = await st4d(p, K), pMsg = await text(p, K + ' .st4d-msg');
      stats.kneePlayFps = +pFps.toFixed(1); stats.kneeSlowPaused = pS.slowPaused;
      check(`slow playback is shown still, with a note (emulated ${stats.kneePlayFps} fps while playing)`, pS.slowPaused ? (!pS.playing && /draws the motion slowly/.test(pMsg || '')) : (pS.playing && pFps >= 12), JSON.stringify({ pS, pFps, pMsg }));
      await scrubTo(p, K, 0.5); const a50 = await frame(p, K), s50 = await st4d(p, K);
      check('scrub: pauses at 50 %', !s50.playing && Math.abs(s50.t - 0.5) < 0.002, JSON.stringify(s50));
      await wait(p, 400); const still = await frame(p, K);
      check('release: the frame stays still', await diff(p, a50, still) === 0, String(await diff(p, a50, still)));
      await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.turn(90)); await wait(p, 150);
      const turned = await frame(p, K), sT = await st4d(p, K);
      check('turn 90°: the picture changes, time does not', await diff(p, a50, turned) > 1 && Math.abs(sT.t - 0.5) < 0.002 && !sT.playing, `${await diff(p, a50, turned)} ${JSON.stringify(sT)}`);
      await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.turn(-90)); await wait(p, 150);
      check('turn back: the 50 % frame is drawn again exactly (camera separate from time)', await diff(p, a50, await frame(p, K)) < 0.01, String(await diff(p, a50, await frame(p, K))));
      await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.turn(90)); await wait(p, 100);
      await scrubTo(p, K, 0.75); const a75 = await frame(p, K); await scrubTo(p, K, 0.5); await wait(p, 100);
      // 20 Dec 2026: Play then Pause on the next drawn frame, in the page, so test-driver latency is not counted as playback.
      await p.click(K + ' [data-4d=slow]');
      await p.evaluate(() => new Promise(r => { const f = document.querySelector('[data-st4d=knee]'), b = f.querySelector('[data-4d=play]'); b.click(); requestAnimationFrame(() => requestAnimationFrame(() => { b.click(); r(); })); }));
      await wait(p, 200);
      const resumed = await frame(p, K), sR = await st4d(p, K), dJump = await diff(p, turned, resumed), dFar = await diff(p, turned, a75);
      stats.resume = { tAfter: +sR.t.toFixed(4), diffToPaused: +dJump.toFixed(3), diffTo75: +dFar.toFixed(3) };
      check('resume after pause at 50 % and a 90° turn: no jump (rendered pixels)', sR.t >= 0.5 && sR.t < 0.53 && dJump < dFar / 3, JSON.stringify(stats.resume));
      // The picture is a function of time and camera only: scrubbing to the resumed time draws the same pixels.
      await scrubTo(p, K, sR.t); const same = await frame(p, K);
      check('the resumed frame equals the frame drawn for its time (no hidden state)', await diff(p, resumed, same) < 0.6, String(await diff(p, resumed, same)));
      // Frame rate while turning (emulation): 60 drag steps over about two seconds.
      await p.click(K + ' [data-4d=play]').catch(() => {}); await p.click(K + ' [data-4d=play]'); // paused
      const box = await (await p.$(K + ' .st4d-cv')).boundingBox(), f0 = await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.frames()), t0 = Date.now();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down();
      for (let i = 0; i < 60; i++) { await p.mouse.move(box.x + box.width / 2 + Math.sin(i / 6) * 80, box.y + box.height / 2); await wait(p, 30); }
      await p.mouse.up();
      const f1 = await p.evaluate(() => document.querySelector('[data-st4d=knee]')._st4d.frames()), secs = (Date.now() - t0) / 1000;
      stats.kneeFps = +((f1 - f0) / secs).toFixed(1);
      check(`turning redraws (emulated ${stats.kneeFps} frames a second)`, f1 - f0 > 10, `${f1 - f0} frames in ${secs}s`);
      // Lost context: the still image and its label, time kept.
      const sBefore = await st4d(p, K);
      await p.$eval(K + ' .st4d-cv', c => c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()); await wait(p, 300);
      const sLost = await st4d(p, K);
      check('lost context: labelled still image, message, time kept', sLost.failed && await p.$eval(K + ' .st4d-still', e => !e.hidden && /Not your leg/.test(e.alt)) && /graphics memory/.test(await text(p, K + ' .st4d-msg')) && Math.abs(sLost.t - sBefore.t) < 1e-9, JSON.stringify(sLost));
    }
    // 20 repeated entries: each exit disposes the player.
    await p.evaluate(() => { window.__stHealthLog = []; });
    for (let i = 0; i < 20; i++) { await go(p, 'rehab'); await wait(p, 120); await p.click('[data-st=knee-motion]'); await wait(p, 150); await go(p, 'train', 'tab'); await wait(p, 80); }
    const left = await p.evaluate(async () => ({ dom: [...document.querySelectorAll('.st4d')].map(f => f.closest('section')?.id + ':' + f.dataset.st4d), open: (await import('./js/studio-health.js')).playersOpen(), routes: (window.__stHealthLog || []).slice(-4), screen: document.querySelector('.screen.on')?.id }));
    check('20 entries and exits: no player or canvas left behind', !left.dom.length && left.open === 0, JSON.stringify(left));

    /* ---------- Brain ---------- */
    await go(p, 'brain', 'tab'); await p.waitForSelector('#brain > [data-st-health] [data-st=focus-said]', { timeout: 15000 }).catch(() => {});
    check('brain: "Not rated today" before a rating', /Not rated today/.test(await text(p, '[data-st=focus-said]')), await text(p, '[data-st=focus-said]'));
    await brainFold(p);
    const heroBefore = await p.$eval('[data-st=brain-hero]', e => e.innerHTML);
    await p.click('[data-focus="8"]'); await wait(p, 200);
    check('brain: "You rated focus 8"', await text(p, '[data-st=focus-said]') === 'You rated focus 8', await text(p, '[data-st=focus-said]'));
    await p.click('[data-focus="6"]'); await wait(p, 200);
    const fl = await p.evaluate(() => window.__shred.S.brainCheck.focus);
    check('brain: edit today keeps one entry for today', /You rated focus 6/.test(await text(p, '[data-st=focus-said]')) && fl.length === 3, JSON.stringify(fl));
    check('brain: ratings never change the drawing', await p.$eval('[data-st=brain-hero]', e => e.innerHTML) === heroBefore);
    check('brain: last sleep and mental energy, units kept apart', /7 h 30 min/.test(await text(p, '[data-st=sleep]')) && /You reported/.test(await text(p, '[data-st=sleep]')), await text(p, '[data-st=sleep]'));
    await p.click('[data-st=view-week]'); await wait(p, 200);
    const days = await p.$$eval('[data-st=week] [data-day]', bs => bs.map(x => [x.dataset.state, x.querySelector('b').textContent]));
    check('brain week: seven days, missing days stay empty', days.length === 7 && days.filter(d => d[0] === 'missing').length === 4 && days.filter(d => d[0] === 'missing').every(d => d[1] === '–'), JSON.stringify(days));
    check('brain week: the line breaks at a gap', (await p.$eval('[data-st=week] .st-spark path', e => e.getAttribute('d'))).split('M').length - 1 >= 2);
    // 20 Dec 2026: the page says in words that nothing is turned into a score or grade, so look for a shown figure instead.
    check('brain: no combined grade or score shown', !/\b(brain|cognition|cognitive|focus) (score|grade|age)\b|score:?\s*\d|\d+\s*\/\s*100|grade:?\s*[A-F]\b/i.test(await text(p, '#brain > [data-st-health]')), await text(p, '#brain > [data-st-health]'));
    const prior = await p.$$eval('[data-st=week] [data-day]', bs => bs[2].dataset.day);
    await p.click(`[data-st=week] [data-day="${prior}"]`); await wait(p, 200);
    check('brain: a prior day opens read-only, missing stays "Not rated"', /Not rated that day/.test(await text(p, '[data-st=focus]')) && !(await p.$('[data-st=rate]')), await text(p, '[data-st=focus]'));
    await p.click('[data-st=back-today]'); await wait(p, 200);
    check('brain: back to today', /You rated focus 6/.test(await text(p, '[data-st=focus-said]')));
    check('brain: Help now is on the page and opens without AI', !!(await p.$('#brain > [data-st-health] [data-stgo=help]')));
    await p.click('#brain > [data-st-health] [data-stgo=help]'); await wait(p, 300);
    check('brain: Help now opens the help screen', await screen(p) === 'help', await screen(p));
    // Neuron: never driven by ratings.
    await go(p, 'brain', 'tab'); await wait(p, 400); await brainFold(p); await p.click('[data-st=neuron]'); await wait(p, 900);
    const N = '[data-st4d=neuron]';
    await scrubTo(p, N, 0.3); const n1 = await frame(p, N);
    await p.click('[data-focus="2"]').catch(() => {}); await wait(p, 300);
    if (!(await p.$(N))) { await p.click('[data-st=neuron]'); await wait(p, 900); }
    await scrubTo(p, N, 0.3); const n2 = await frame(p, N);
    check('neuron: illustrative, the same frame after a different rating', await diff(p, n1, n2) < 0.01 && /Illustrative motion/.test(await text(p, N + ' .st4d-tag')), String(await diff(p, n1, n2)));
    // Interrupted task stays incomplete.
    const speedBefore = await p.evaluate(() => (window.__shred.S.brainCheck.speed || []).length);
    await go(p, 'braincheck'); await wait(p, 500);
    await p.evaluate(() => [...document.querySelectorAll('#braincheck button')].find(x => /start|begin/i.test(x.textContent) && x.offsetParent)?.click()); await wait(p, 300);
    await go(p, 'today', 'tab'); await wait(p, 300);
    check('braincheck: a task left part-way stays incomplete', await p.evaluate(() => (window.__shred.S.brainCheck.speed || []).length) === speedBefore);

    /* ---------- Bloods ---------- */
    await go(p, 'bloods'); await wait(p, 700);
    const callouts = await p.$$eval('[data-st=body] [data-region]', bs => bs.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    check('bloods: 2–4 callouts with a list equivalent', callouts.length >= 2 && callouts.length <= 4 && !!(await p.$('[data-st=all-results]')), JSON.stringify(callouts));
    check('bloods: "Lung function not assessed" with no lung test', callouts.some(c => /Lungs\s*Lung function not assessed/.test(c)), JSON.stringify(callouts));
    check('bloods: callouts carry no values', !callouts.some(c => /\d+(\.\d+)?\s*(mmol|U\/L|%|mU)/.test(c)), JSON.stringify(callouts));
    const all = await text(p, '[data-st=all-results]');
    check('bloods: qualifier and unit kept ("< 5 U/L")', /< 5 U\/L/.test(all), all);
    check('bloods: reference text and provenance', /Reference: up to 3 \(your lab\)/.test(all) /* 28 Dec 2026, deliberate: was "–3" */ && /Confirmed by you · Not reviewed by a clinician · Typed in by you/.test(all) && /From a report you checked/.test(all), all);
    check('bloods: "Confirmed by you" is separate from "Reviewed by a clinician"', /Confirmed by you · Not reviewed by a clinician/.test(all), all);
    check('bloods: missing range said, not judged', /TSH.*No reference range saved/.test(all), all);
    check('bloods: stale result dated and marked', /Ferritin.*older than a year/.test(all), all);
    check('bloods: mismatched unit goes to "Needs checking"', /Needs checking\s*HbA1c\s*The unit saved \(mmol\/mol\) doesn't match/.test(all), all);
    check('bloods: deleted result is gone', !/Creatinine/.test(all), all);
    check('bloods: no organ damage, scores or "younger"', !/damage|score|younger|grade|healthy/i.test(await text(p, '#bloods > [data-st-health]')));
    await p.click('[data-st=body] [data-region=heart]'); await wait(p, 200);
    const rc = await text(p, '[data-st=region-card]');
    check('bloods: region → records, latest LDL first', /LDL[^]*3\.1 mmol\/L/.test(rc), rc);
    await p.$eval('[data-st=scrub]', r => { r.value = '0'; r.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(p, 150);
    check('bloods: time scrubber shows the earlier report', /3\.6 mmol\/L/.test(await text(p, '[data-st=region-rows]')), await text(p, '[data-st=region-rows]'));
    await p.click('[data-st=body] [data-region=lungs]'); await wait(p, 150);
    check('bloods: Lungs → not assessed', /Lung function not assessed/.test(await text(p, '[data-st=lungs]')));
    await p.click('[data-st=share]'); await wait(p, 200);
    const shared = await text(p, '#bloods > [data-st-health]');
    check('bloods: the share view holds no value, unit or range', !/3\.1|3\.6|< 5|mmol|U\/L|Reference/.test(shared) && /Share view hides every value/.test(shared), shared);
    check('bloods: no value ever in the URL', !/3\.1|3\.6|ldl|hba1c/i.test(p.url()), p.url());
    check('bloods: values never drawn on a canvas', await p.evaluate(() => !document.querySelector('#bloods > [data-st-health] canvas:not(.st4d-cv)')));
    await p.click('[data-st=share]'); await wait(p, 150);
    // Heart: illustrative, independent of any pulse.
    await p.click('[data-st=body] [data-region=heart]'); await wait(p, 150); await p.click('[data-st=heart-motion]');
    await p.waitForFunction(() => { const s = document.querySelector('[data-st4d=heart]')?._st4d; return s && (s.frames() > 0 || s.state().failed); }, null, { timeout: 30000 }).catch(() => {});
    const H = '[data-st4d=heart]', h0 = await st4d(p, H);
    if (h0 && !h0.failed) {
      // 20 Dec 2026: the heart is drawn in a worker (its canvas is transferred), so the worker reads back its own pixels.
      const probe = () => p.evaluate(() => document.querySelector('[data-st4d=heart]')._st4d.probe());
      await scrubTo(p, H, 0.3); const hA = await probe(); await wait(p, 600); const hB = await probe();
      await scrubTo(p, H, 0.6); const hC = await probe(); // 0.3 and 0.4 are both mid-squeeze in heart3d.js cycle()
      check('heart 4D: draws, is still when paused, and moves only with its own time (no pulse)', hA?.lit > 50 && hA.sum === hB?.sum && hA.sum !== hC?.sum, JSON.stringify([hA, hB, hC]));
    } else check('heart 4D: falls back to its labelled still', !!h0?.failed && await p.$eval(H + ' .st4d-still', e => !e.hidden), JSON.stringify(h0));
    // Offline: the saved records still show.
    await B.c.setOffline(true); await go(p, 'longevity', 'tab'); await wait(p, 300); await go(p, 'bloods'); await wait(p, 400);
    check('offline: blood results still shown from the phone', /LDL/.test(await text(p, '[data-st=all-results]') || ''));
    await B.c.setOffline(false);
    // My Health: "My check-up" first.
    await go(p, 'longevity', 'tab'); await wait(p, 500);
    // 26 Dec 2026, deliberate (QK: extremely simple): no check-up card; the page's own assessments are the page.
    // 27 Dec 2026, deliberate (QK: way too crowded): nine in view, the rest in the row "More checks".
    check('Longevity: the assessments are the page, Studio adds no card', await p.evaluate(() => !document.querySelector('[data-st=checkup]') && document.querySelectorAll('#lgAssess .lg-as').length >= 9 && document.querySelectorAll('#lgBio .lg-as').length >= 10));
    check('Studio: no page errors', !B.errs.length, B.errs.join(' | '));
    await B.c.close();

    /* ---------- Reduced motion ---------- */
    const R = await session(b, { reduced: true });
    await signIn(R.p, 'https://shred.local/?qkTheme=studio'); await seed(R.p);
    await go(R.p, 'rehab'); await wait(R.p, 600); await R.p.click('[data-st=knee-motion]');
    await R.p.waitForFunction(() => { const s = document.querySelector('[data-st4d=knee]')?._st4d; return s && (s.frames() > 0 || s.state().failed); }, null, { timeout: 30000 }).catch(() => {});
    const r1 = await st4d(R.p, '[data-st4d=knee]'); await wait(R.p, 600); const r2 = await st4d(R.p, '[data-st4d=knee]');
    check('reduced motion: starts paused on a still frame, nothing moves', r1 && !r1.playing && r1.t === r2.t, JSON.stringify([r1, r2]));
    check('reduced motion: no page errors', !R.errs.length, R.errs.join(' | '));
    await R.c.close();

    /* ---------- Every route at five widths ---------- */
    const W = await session(b);
    await signIn(W.p, 'https://shred.local/?qkTheme=studio'); await seed(W.p);
    const over = [];
    for (const w of WIDTHS) {
      await W.p.setViewportSize({ width: w, height: 844 });
      for (const id of ROUTES) {
        await go(W.p, id, 'tab'); await wait(W.p, 350);
        const o = await W.p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
        if (o > 0) over.push(`${id}@${w}:${o}`);
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await W.p.screenshot({ path: path.join(SHOTS, `${id}-${w}.png`) }); }
      }
    }
    check('every route at 320–430 px: no sideways scroll', !over.length, over.join(' '));
    const missing = []; // 28 Dec 2026: rehab's panel is in its own page now (#rehabNotes), and must be there, not at the top of the screen
    for (const id of ROUTES) { await go(W.p, id, 'tab'); await wait(W.p, 250); const on = await screen(W.p); if (!(await W.p.evaluate(i => !!document.querySelector(i === 'rehab' ? '#rehab #rehabNotesBody > [data-st-health=rehab]' : `#${i} > [data-st-health]`), on))) missing.push(`${id}→${on}`); }
    check('every route has its Studio panel (on the screen it opens)', !missing.length, missing.join(' '));
    check('widths: no page errors', !W.errs.length, W.errs.join(' | '));
    await W.c.close();
  } catch (e) { fails++; console.log('FAIL test crashed —', e && e.stack || e); } finally { await b.close(); }
  console.log('stats (browser emulation):', JSON.stringify(stats));
  console.log(fails ? `\n${fails} of ${n} failed` : `\nall ${n} passed`);
  process.exit(fails ? 1 : 0);
})();
