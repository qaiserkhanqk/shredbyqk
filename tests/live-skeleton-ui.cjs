// The live skeleton in the real app, in a browser (live skeleton brief, 26 Dec 2026). The camera is Chromium's fake one
// and the points come from a made-up body (tests/fixtures/live-body.mjs), on a clock the test moves by hand, so the same
// set can be done twice, with the layer on and off. It checks the wiring; it says nothing about real people or phones.
// Run: node tests/live-skeleton-ui.cjs [set|trouble|places|compare]   (no word: all four; LOOK=folder saves pictures)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, d = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700) : ''}`); };
const shot = async (p, n) => { if (process.env.LOOK) await (await p.$('#viewport')).screenshot({ path: path.join(process.env.LOOK, n + '.png') }); };

const init = flags => {
  localStorage.setItem('shred_live_skeleton_v1', JSON.stringify(flags)); localStorage.removeItem('shred_live_layer');
  // A clock moved by hand once `hold` is on. Without requestVideoFrameCallback the app times frames by this clock.
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  const C = window.__c = { hold: false, t: 0, q: new Map(), id: 1e6, drawn: new Set() };
  performance.now = () => (C.hold ? C.t : now());
  window.requestAnimationFrame = f => { if (!C.hold) return raf(f); C.q.set(++C.id, f); return C.id; };
  window.cancelAnimationFrame = i => { C.q.delete(i); caf(i); };
  delete HTMLVideoElement.prototype.requestVideoFrameCallback;
  const di = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (s, ...a) { if (s?.id && !C.peek) C.drawn.add(s.id); return di.call(this, s, ...a); };
  window.__qkFakePose = { detectForVideo: v => { const b = window.__body, T = C.hold ? C.t : now(); if (!b) return { landmarks: [], worldLandmarks: [] }; const px = b(T, v.videoWidth, v.videoHeight); return { landmarks: [px.map(q => ({ x: q.x / v.videoWidth, y: q.y / v.videoHeight, z: 0, visibility: q.v }))], worldLandmarks: [px.world] }; } };
  window.__step = (n, ms = 1000 / 30) => { for (let i = 0; i < n; i++) { C.t += ms; const q = [...C.q.values()]; C.q.clear(); q.forEach(f => f(C.t)); } };
  // What is on a canvas now: how many pixels are lit, and where their middle is (share of the picture).
  window.__lit = sel => { const c = document.querySelector(sel); if (!c || !c.width || c.style.visibility === 'hidden') return { n: 0 }; const o = document.createElement('canvas'); o.width = 160; o.height = Math.round(160 * c.height / c.width); const x = o.getContext('2d'); C.peek = true; x.drawImage(c, 0, 0, o.width, o.height); C.peek = false; const d = x.getImageData(0, 0, o.width, o.height).data; let n = 0, sx = 0, sy = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 12) { n++; sx += (i >> 2) % o.width; sy += Math.floor((i >> 2) / o.width); } return { n, x: sx / n / o.width, y: sy / n / o.height }; };
};
async function openSquat(p) {
  if (await p.isVisible('#exLibTile').catch(() => false)) await p.click('#exLibTile'); else { await p.click('.tabs [data-tab=train]'); await p.evaluate(() => document.body.classList.add('ex-open')); }
  await p.waitForTimeout(200); if (await p.isVisible('#exOpen').catch(() => false)) await p.click('#exOpen');
  await p.click('[data-muscle=All]'); await p.click('#exGrid [data-train=squat]');
}
async function page(b, flags) {
  const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let q = new URL(r.request().url()).pathname; if (q === '/') q = '/index.html'; const f = path.join(ROOT, q); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\./, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(init, flags);
  const p = await c.newPage(); p.errs = []; p.asked = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /\[cam\]/.test(m.text())) p.errs.push(m.text()); }); p.on('request', r => p.asked.push(new URL(r.url()).pathname));
  await p.goto('https://shred.local/'); await finishSignUp(p); p.early = p.asked.filter(x => /live-skeleton(-ui|-gl)?\.js|models\/skeleton/.test(x));
  await p.evaluate(async () => { const F = await import('/tests/fixtures/live-body.mjs'); F.setSeed(3); let t0 = null; window.__restart = () => { t0 = null; };
    window.__body = (t, w, h) => { t0 ??= t; const k = Math.max(0, (t - t0) / 1000 - 2.6); return F.film(F.MOVES[window.__move || 'squat'](k, { yaw: window.__yaw ?? 90, at: [window.__at || 0, null, 0] }), { w, h, f: 1.3, dist: 3.6, noise: 0.6 }); }; });
  return { c, p };
}
// Asked from outside: the page's own animation clock is held, and Playwright's waits use it.
const until = async (p, f, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.evaluate(f)) return; await new Promise(r => setTimeout(r, 100)); } throw new Error('waited too long for ' + f); };
const start = async (p, on) => {
  await openSquat(p); if (await p.isVisible('#loadKg')) await p.fill('#loadKg', '60');
  await p.evaluate(() => { __c.t = 100000; __c.hold = true; __restart(); document.querySelector('#startCam').click(); });
  await until(p, () => !document.querySelector('#live').hidden && document.querySelector('#video').videoWidth > 0 && __c.q.size > 0);
  if (on) { await until(p, () => !!document.querySelector('#liveLayerBtn')); await p.waitForTimeout(1500); }
};
const result = p => p.evaluate(() => { const S = Object.values(localStorage).map(v => { try { return JSON.parse(v); } catch { return null; } }).find(v => v?.sessions?.length); const x = { ...(S?.sessions.at(-1) || {}) }; delete x.at; delete x.id; return { set: x, reps: document.querySelector('#sReps').textContent, clean: document.querySelector('#sClean').textContent, ring: document.querySelector('#scoreRing')?.textContent.trim(), table: document.querySelector('#sTable')?.innerText }; });

(async () => {
  const part = process.argv[2], want = x => !part || part === x;
  const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [])] }); let on, off;
  try {
    /* A set with the layer on */
    if (want('set')) {
    const A = await page(b, { workout: true, running: true }), p = A.p;
    check('nothing of the layer loads with the app', p.early.length === 0, p.early);
    await start(p, true);
    const a = await p.evaluate(() => { __step(24); const el = document.querySelector('.media'); return { order: [...el.children].map(x => x.id).join(), lit: __lit('#liveAnatomy'), btn: document.querySelector('#liveLayerBtn').textContent, label: document.querySelector('#liveAnatLabel').textContent, hidden: document.querySelector('#liveAnatLabel').hidden, sticks: __lit('#overlay').n }; });
    check('the bones are on the picture, under the corrections, with the label', a.order === 'video,liveAnatomy,overlay' && a.lit.n > 100 && a.btn === 'Muscles' && a.label === 'Illustrative anatomy' && !a.hidden, a);
    const g = await p.evaluate(() => { const v = document.querySelector('#video').getBoundingClientRect(), s = document.querySelector('#liveAnatomy').getBoundingClientRect(), o = document.querySelector('#overlay'), c = document.querySelector('#liveAnatomy'); return { same: Math.abs(v.x - s.x) + Math.abs(v.y - s.y) + Math.abs(v.width - s.width) + Math.abs(v.height - s.height), ar: Math.abs(c.width / c.height - o.width / o.height), fit: getComputedStyle(c).objectFit, mirror: document.querySelector('#viewport').classList.contains('mirror') === new DOMMatrix(getComputedStyle(c.parentElement).transform).a < 0, own: getComputedStyle(c).transform, hit: getComputedStyle(c).pointerEvents }; });
    check('it has the camera picture\'s own box, fit and single mirror, and takes no taps', g.same < 0.5 && g.ar < 0.01 && g.fit === 'contain' && g.own === 'none' && g.hit === 'none', g);
    // While the app maps the person the line says so; it goes once they are found. Stepped on the picture's own clock, 3 s at most.
    const finding = await p.evaluate(() => { const t = document.querySelector('#trackChip'), box = t.getBoundingClientRect(), l = document.querySelector('#repLbl').getBoundingClientRect(); const o = { on: t.classList.contains('on'), text: t.textContent, seen: getComputedStyle(t).visibility, apart: box.top >= l.bottom }; let n = 0; while (!t.classList.contains('on') && n < 90) { __step(1); n++; } return { ...o, n }; });
    check('while it maps the person the line says "Finding you…", clear of the rep count', !finding.on && finding.seen === 'visible' && finding.text === 'Finding you…' && finding.apart, finding);
    const clear = await p.evaluate(() => { const v = document.querySelector('#viewport').getBoundingClientRect(), t = document.querySelector('#trackChip'); return { under: ['.privacy-chip', '#liveAnatLabel'].every(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.width && r.top >= v.bottom && r.right <= innerWidth; }), track: getComputedStyle(t).visibility, on: t.classList.contains('on') }; });
    check('the small labels are under the picture, and the tracking line is gone once found', clear.under && clear.on && clear.track === 'hidden', clear);
    const over = await p.evaluate(() => { const L = document.querySelector('#liveAnatLabel'), a = L.getBoundingClientRect(), v = document.querySelector('#viewport'), box = v.getBoundingClientRect(); return { inside: a.left >= box.left && a.right <= box.right, hits: [...v.querySelectorAll('*')].filter(e => e !== L && e.id !== 'liveLayerBtn' && !e.contains(L) && !e.closest('.media') && getComputedStyle(e).visibility !== 'hidden' && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; }).map(e => e.id || e.className) }; });
    check('the label covers no other words on the live screen', over.inside && !over.hits.length, over);
    const reach = []; for (const w of [400, 390]) { await p.setViewportSize({ width: w, height: 844 }); reach.push(...await p.evaluate(() => { __step(1); return ['#endLive', '#flipCam', '#anglesBtn', '#liveLayerBtn'].filter(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 40 && (hit === e || e.contains(hit))); }).map(q => innerWidth + q); })); }
    await p.setViewportSize({ width: 400, height: 860 }); check('End set, Flip, Angles and the layer button can all be tapped', !reach.length, reach);
    check('the bottom row holds only its own buttons', await p.evaluate(() => [...document.querySelector('#live .live-actions').children].map(x => x.id).join()) === 'flipCam,calBtn,anglesBtn,endLive');
    const mv = await p.evaluate(() => { const at = x => { window.__at = x; __step(2); const l = __lit('#liveAnatomy').x; return l; }; const l0 = at(0), l1 = at(0.12), l2 = at(0.24); window.__at = 0; __step(1); return [l0, l1, l2]; });
    check('it moves with the person across the picture', mv[1] > mv[0] + 0.01 && mv[2] > mv[1] + 0.01, mv); await shot(p, 'squat-stand');
    await p.evaluate(() => { __step(1); }); await p.evaluate(() => { document.querySelector('#endLive').click(); __c.hold = false; }); await p.waitForTimeout(400);
    check('ending the set takes the layer away and lets the camera go', await p.evaluate(() => !document.querySelector('#liveAnatomy') && !document.querySelector('#liveLayerBtn') && !document.querySelector('#liveAnatLabel') && document.querySelector('#live').hidden && (document.querySelector('#video').srcObject?.getTracks() || []).every(t => t.readyState === 'ended')));

    /* The same set, on and off, on the same clock */
    const go = async (q, layer) => { await q.reload(); await q.waitForTimeout(600); await q.evaluate(async () => { const F = await import('/tests/fixtures/live-body.mjs'); F.setSeed(3); let t0 = null; window.__restart = () => { t0 = null; }; window.__F = F; window.__body = (t, w, h) => { t0 ??= t; return F.film(F.MOVES[window.__move || 'squat'](Math.max(0, (t - t0) / 1000 - 2.6), { yaw: 90 }), { w, h, f: 1.3, dist: 3.6, noise: 0.6 }); }; });
      await start(q, layer); const mid = await q.evaluate(() => { __step(108); return { lit: __lit('#liveAnatomy').n, drawn: [...__c.drawn] }; }); if (layer) await shot(q, 'squat-deep'); await q.evaluate(() => __step(230)); const live = await q.evaluate(() => ({ n: document.querySelector('#repNum').textContent, line: document.querySelector('#repLine').textContent, clean: document.querySelector('#cleanCt').textContent }));
      await q.evaluate(() => { document.querySelector('#endLive').click(); __c.hold = false; }); await q.waitForSelector('#summary:not([hidden])', { timeout: 20000 }); await q.waitForTimeout(300); return { mid, live, end: await result(q) }; };
    on = await go(p, true); check('the recorded video is never given the skeleton', !on.mid.drawn.includes('liveAnatomy'), on.mid.drawn);
    check('no errors with the layer on', p.errs.length === 0, p.errs); await A.c.close();
    const B = await page(b, { workout: false, rehab: false, running: false, sport: false, replay: false /* it loads on the summary once the recording is ready */ }); off = await go(B.p, false);
    check('with the switch off nothing of the layer is loaded or drawn', off.mid.lit === 0 && !B.p.asked.some(x => /live-skeleton-(ui|gl|replay)\.js|models\/skeleton/.test(x)), B.p.asked.filter(x => /skeleton/.test(x)));
    check('reps, clean reps, score, range and the saved set are identical with the layer on and off', on.mid.lit > 100 && +on.live.n >= 3 && JSON.stringify([on.live, on.end]) === JSON.stringify([off.live, off.end]), { on: [on.live, on.end], off: [off.live, off.end] });
    check('no errors with the layer off', B.p.errs.length === 0, B.p.errs); await B.c.close();

    }
    /* Things going wrong in the middle of a set */
    if (want('trouble')) {
    const X = await page(b, { workout: true, running: true }), q = X.p; await start(q, true);
    { const t0 = Date.now(); let n = 0; while (Date.now() - t0 < 30000 && !(n = await q.evaluate(() => { __step(1); return __lit('#liveAnatomy').n; }))) await new Promise(r => setTimeout(r, 50)); console.log(`     bones first drawn ${Date.now() - t0} ms after the camera settled`); }
    const seen = await q.evaluate(() => { __step(12); return __lit('#liveAnatomy').n; }); // read in the same step: a shown WebGL canvas reads back empty
    const vis = () => q.evaluate(() => document.querySelector('#liveAnatomy').style.visibility); const before = await vis(); await q.evaluate(() => { __c.t += 400; }); await q.waitForTimeout(300);
    check('the camera freezing clears the bones although no new frame comes', seen > 100 && before === 'visible' && await vis() === 'hidden' && await q.evaluate(() => document.querySelector('#liveAnatLabel').hidden), [seen, before]);
    const back = await q.evaluate(() => { __step(20); return __lit('#liveAnatomy').n; }); const gone = await q.evaluate(() => { const k = window.__body; window.__body = null; __step(1); const n = document.querySelector('#liveAnatomy').style.visibility === 'hidden' ? 0 : 1; window.__body = k; return n; });
    check('they come back, and go on the very frame the person is not found', back > 100 && gone === 0, [back, gone]);
    const mus = await q.evaluate(() => { __step(20); return document.querySelector('#liveLayerBtn').textContent; }); check('a workout opens on the working muscles', mus === 'Muscles', mus); await shot(q, 'squat-muscles');
    const offBtn = await q.evaluate(() => { document.querySelector('#liveLayerBtn').click(); __step(2); return { lit: __lit('#liveAnatomy').n, sticks: __lit('#overlay').n, btn: document.querySelector('#liveLayerBtn').textContent }; }); check('Off brings the plain lines back', offBtn.lit === 0 && offBtn.sticks > 100 && offBtn.btn === 'Body layer off', offBtn);
    await q.evaluate(() => { document.querySelector('#liveLayerBtn').click(); __step(12); document.querySelector('#liveAnatomy').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }); await q.waitForTimeout(300);
    const lost = await q.evaluate(() => { const r0 = document.querySelector('#status').textContent; __step(150); return { btn: document.querySelector('#liveLayerBtn').textContent, chip: document.querySelector('#liveAnatLabel').textContent, reps: +document.querySelector('#repNum').textContent, sticks: __lit('#overlay').n, r0 }; });
    check('losing the graphics stops only the layer: it says so, the lines return and reps still count', lost.btn === 'Skeleton off' && /carries on/.test(lost.chip) && lost.reps >= 1 && lost.sticks > 100, lost);
    await q.evaluate(() => { document.querySelector('#flipCam').click(); __c.hold = false; }); check('flipping the camera takes the old layer away at once', await q.evaluate(() => !document.querySelector('#liveAnatomy')));
    await q.waitForTimeout(1500); await q.evaluate(() => document.querySelector('#endLive').click()); await q.waitForTimeout(500); check('and the set can still be ended', await q.evaluate(() => document.querySelector('#live').hidden));
    check('no errors while things went wrong', q.errs.length === 0, q.errs); await X.c.close();

    }
    /* The other two places: Performance Lab and Injury Rehab, on the ordinary clock, with the switches as they ship */
    if (want('places')) {
    const bodyIn = (q, move) => q.evaluate(async m => { const F = await import('/tests/fixtures/live-body.mjs'); F.setSeed(3); window.__body = (t, w, h) => F.film(F.MOVES[m](t / 1000, { yaw: 0 }), { w, h, f: 1.3, dist: 3.6, noise: 0.6 }); }, move);
    const seenOn = async (q, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await q.evaluate(() => document.querySelector('#liveAnatomy')?.style.visibility === 'visible')) return true; await q.waitForTimeout(150); } return false; };
    const L = await page(b, {}), lab = L.p; await bodyIn(lab, 'landing');
    for (const mode of ['land', 'gait']) {
      await lab.evaluate(() => { const t = document.querySelector('#athleteTools'); if (t) t.hidden = false; }); await lab.evaluate(m => { document.querySelector('.tabs [data-tab=train]')?.click(); window.__shred.tab?.('gait'); document.querySelector(`[data-test=${m}]`).click(); }, mode); await lab.waitForTimeout(300);
      await lab.evaluate(m => (m === 'gait' ? document.querySelector('#gaitLive') || document.querySelector('#testLive') : document.querySelector('#testLive')).click(), mode);
      check(`Performance Lab (${mode}): the bones are on the person`, await seenOn(lab)); await shot(lab, 'lab-' + mode);
      await lab.evaluate(() => document.querySelector('#endLive').click()); await lab.waitForTimeout(900); check(`Performance Lab (${mode}): ending takes them away`, await lab.evaluate(() => !document.querySelector('#liveAnatomy')));
    }
    check('no errors in the Performance Lab', L.p.errs.length === 0, L.p.errs);
    // A knee programme, started the way the app does it, then its knee-bend measurement.
    const made = await lab.evaluate(() => { const S = window.__shred.S; const now = Date.now(); S.rehab ||= {}; S.rehab.active = { cond: 'pfp', startedAt: now, phase: 0, phaseStartedAt: now, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [], usualMorning: 2, checkins: [], tests: [], kneeTests: [], notes: [], strength: [], selfChecks: [], painLimit: 3, doseLevel: 'gentle', sessionsPerWeek: 3, lastReassessAt: now }; window.__shred.tab('rehab'); window.__shred.renderRehab(); return [...document.querySelectorAll('#rehabActive [data-romtest]')].map(x => x.dataset.romtest); });
    await bodyIn(lab, 'squat'); await lab.evaluate(() => document.querySelector('#rehabActive [data-romtest=kneeFlexion]')?.click()); await lab.waitForTimeout(400); await lab.evaluate(() => document.querySelector('#rsheetBody [data-side=go]')?.click());
    check('Injury Rehab (knee bend): the bones are on the person', await seenOn(lab), made); await shot(lab, 'rehab-knee');
    const focus = await lab.evaluate(async () => { const b = document.querySelector('#liveLayerBtn'); await new Promise(r => setTimeout(r, 900)); return { btn: b.textContent, mask: document.querySelector('#liveAnatomy').style.maskImage, vis: document.querySelector('#liveAnatomy').style.visibility }; });
    check('Focus: a soft round window on the knee being tested', focus.btn === 'Focus' && /radial-gradient/.test(focus.mask) && focus.vis === 'visible', focus); await shot(lab, 'rehab-focus');
    const rh = await lab.evaluate(() => ({ stop: !!document.querySelector('#endLive').getClientRects().length, label: document.querySelector('#liveAnatLabel')?.textContent })); check('with its End button and label', rh.stop && rh.label === 'Illustrative anatomy', rh);
    await lab.evaluate(() => document.querySelector('#endLive').click()); await lab.waitForTimeout(700); check('ending the measurement takes them away', await lab.evaluate(() => !document.querySelector('#liveAnatomy')));
    check('no errors in rehab', lab.errs.length === 0, lab.errs);
    await L.c.close(); }
    /* Hold to compare on the summary of a real-time set */
    if (want('compare')) { const L = await page(b, {}), lab = L.p; const end0 = Date.now() + 20000;
    await lab.evaluate(async () => { const F = await import('/tests/fixtures/live-body.mjs'); F.setSeed(3); window.__body = (t, w, h) => F.film(F.MOVES.squat(t / 1000, { yaw: 45 }), { w, h, f: 1.3, dist: 3.6, noise: 0.6 }); });
    await openSquat(lab); if (await lab.isVisible('#loadKg')) await lab.fill('#loadKg', '60'); await lab.click('#startCam'); while (Date.now() < end0 && !(await lab.evaluate(() => document.querySelector('#liveAnatomy')?.style.visibility === 'visible'))) await lab.waitForTimeout(150); await lab.waitForTimeout(6000);
    await lab.evaluate(() => document.querySelector('#endLive').click()); const until2 = Date.now() + 8000; while (Date.now() < until2 && !(await lab.$('#cmpHold'))) await lab.waitForTimeout(150);
    const cmp = await lab.evaluate(async () => { const b = document.querySelector('#cmpHold'), v = document.querySelector('#playback'); if (!b) return null; await new Promise(r => { v.onseeked = r; v.currentTime = 4.5; setTimeout(r, 2500); }); const at = v.currentTime, vis = () => document.querySelector('.cmp-bones').style.visibility; b.scrollIntoView({ block: 'center' });
      window.__press = performance.now(); b.dispatchEvent(new PointerEvent('pointerdown')); for (let i = 0; i < 60 && vis() !== 'visible' && !document.querySelector('#cmpNote').textContent; i++) await new Promise(r => setTimeout(r, 100)); const c = document.querySelector('.cmp-bones').getBoundingClientRect(), q = v.getBoundingClientRect(); return { at, now: v.currentTime, paused: v.paused, vis: vis(), note: document.querySelector('#cmpNote').textContent, off: Math.abs(c.x - q.x) + Math.abs(c.y - q.y) + Math.abs(c.width - q.width) }; });
    check('holding the button lays the bones over the same paused picture', cmp && cmp.vis === 'visible' && cmp.paused && cmp.now === cmp.at && cmp.off < 1.5, cmp); if (process.env.LOOK) { const e = await lab.$('#playback'); const bb = await e.boundingBox(); await lab.screenshot({ path: path.join(process.env.LOOK, 'compare-on.png'), clip: bb }); }
    // 29 Dec 2026, on purpose: a press shorter than 250 ms is now a tap, which keeps the bones for anyone who cannot hold
    // (js/live-skeleton-replay.js TAP_MS). This check is about holding, so it holds for longer than that before letting go,
    // still with the bones showing; the tap has its own two checks.
    const up = await lab.evaluate(async () => { const b = document.querySelector('#cmpHold'), vis = () => document.querySelector('.cmp-bones').style.visibility, was = Math.round(performance.now() - window.__press); await new Promise(r => setTimeout(r, Math.max(0, 600 - was)));
      const before = vis(); b.dispatchEvent(new PointerEvent('pointerup')); return { before, after: vis(), shownAfterMs: was, heldMs: Math.round(performance.now() - window.__press) }; });
    console.log(`     bones showing ${up.shownAfterMs} ms after the press, let go at ${up.heldMs} ms`);
    check('letting go shows the picture without them', up.before === 'visible' && up.after === 'hidden', up);
    const tapped = await lab.evaluate(async () => { const b = document.querySelector('#cmpHold'), vis = () => document.querySelector('.cmp-bones').style.visibility; b.dispatchEvent(new PointerEvent('pointerdown')); b.dispatchEvent(new PointerEvent('pointerup')); for (let i = 0; i < 40 && vis() !== 'visible'; i++) await new Promise(r => setTimeout(r, 100));
      const kept = vis(); b.dispatchEvent(new PointerEvent('pointerdown')); b.dispatchEvent(new PointerEvent('pointerup')); await new Promise(r => setTimeout(r, 300)); return { kept, next: vis() }; });
    check('a tap keeps them', tapped.kept === 'visible', tapped); check('...and the next tap takes them away', tapped.next === 'hidden', tapped);
    await lab.evaluate(() => document.querySelector('#doneBtn').click()); check('leaving the summary removes it', await lab.evaluate(() => !document.querySelector('.cmp-bones') && !document.querySelector('#cmpHold'))); check('no errors in the comparison', lab.errs.length === 0, lab.errs); await L.c.close(); }
  } catch (e) { check('run completed', false, e.stack); }
  await b.close(); console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
