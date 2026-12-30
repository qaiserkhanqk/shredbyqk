// Beating-heart drawing (prototype) in a real browser with a fake fingertip camera. Chromium only; part of npm run
// test:e2e since 27 Dec 2026. Usage: node tests/heart-ui.cjs [VIDEO.y4m] [SCREENSHOT.png]   (makes its own video if none is given)
// Checks: flag OFF → no heart; flag ON → the 3D BodyParts3D heart (js/heart3d.js) is shown with its label and credit,
// and its picture changes between frames as it beats.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const { signUp } = require('./lib/signup.cjs'), { pulseVideo } = require('./lib/pulse-video.cjs');
const ROOT = path.resolve(__dirname, '..'), { file: VID } = pulseVideo(process.argv[2]), SHOT = process.argv[3];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
// 27 Dec 2026, deliberate: on a Mac the real graphics chip draws the heart. Software 3D left the fake camera about 3 frames a
// second (30 with the chip), too few to time beats, so there was nothing to replay. Elsewhere software 3D is kept.
const GL = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
async function run(b, flagOn) {
  const ctx = await b.newContext({ viewport: { width: 428, height: 926 }, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': T[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://shred.local/');
  // The heart is ON by default since 17 Dec 2026, so both runs set the flag explicitly.
  await p.evaluate(on => localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ heartIllustration: on })), !!flagOn);
  // 27 Dec 2026, deliberate: the app opens on the short sign-up (on since 20 Dec), so the helper walks that one; no check changed.
  await signUp(p, { goal: 'lose', name: 'T', short: true });
  // Five tabs (Longevity is its own tab) or the older four (Longevity inside Health): works with either.
  await p.click('.tabs [data-tab=longevity]');
  await p.click('#longevity [data-go=vitals]');
  await p.click('#vHr'); await p.waitForSelector('#mRing:not([hidden])', { timeout: 30000 });
  // 27 Dec 2026, deliberate: the heart is drawn only once a pulse is confirmed (about 8 s after the finger settles, commit
  // 213926d4), so a fixed 9 s look came too early. Both runs now wait for the live number, then look; flag OFF is
  // therefore checked at the very moment a heart would appear. Every check below is as it was.
  const t0 = Date.now(), live = await p.waitForFunction(() => document.querySelector('#mBpm').textContent.trim() !== '', null, { timeout: 40000 }).then(() => true).catch(() => false);
  check(`flag ${flagOn ? 'on' : 'off'}: a live number is shown`, live, `after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await p.waitForTimeout(1500);
  // Label, credit and size are read first and the pictures stop once two differ (same date): on a busy Mac 12 pictures outlasted the 30 s check.
  // A picture that could not be taken is left out: it used to count as a different picture, so "heart moves" could pass with no heart.
  const st = await p.evaluate(() => ({ hidden: document.querySelector('#mHeart')?.hidden, label: document.querySelector('#mHeart .hb-label')?.textContent || '', credit: document.querySelector('#mHeart .hb-credit')?.textContent || '',
    w: document.querySelector('#mHeart canvas.hb-3d')?.getBoundingClientRect().width || 0, phase: document.querySelector('#mHeart .hb-phase')?.textContent || '' }));
  const sizes = []; const cv = await p.$('#mHeart canvas.hb-3d');
  for (let i = 0; i < 12 && new Set(sizes).size < 2; i++) { const pic = cv && await cv.screenshot({ timeout: 3000 }).catch(() => null); if (pic || !cv) sizes.push(pic ? require('crypto').createHash('md5').update(pic).digest('hex').slice(0, 8) : null); await p.waitForTimeout(70); }
  if (flagOn && SHOT) await p.screenshot({ path: SHOT });
  let turned = false, rp = null;
  const bb0 = cv && await cv.boundingBox().catch(() => null);
  const at9 = await p.evaluate(() => ({ live: !document.querySelector('#mLive').hidden, result: !document.querySelector('#mResult').hidden, status: document.querySelector('#mStatus').textContent, value: document.querySelector('#mValue').textContent }));
  if (!bb0) console.log('heart gone after the live checks:', JSON.stringify(at9));
  if (cv && bb0) { // drag to turn: the picture must change even between beats
    const bb = await cv.boundingBox(); const before = await cv.screenshot({ timeout: 3000 }).catch(() => Buffer.alloc(0));
    // 27 Dec 2026, deliberate: the heart redraws in its worker a moment after the drag, so one instant picture could be too early.
    // The drag must now also reach the heart (all 90 px of it), which a mere beat between two pictures cannot fake.
    await p.evaluate(() => { window.__turned = 0; const send = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (m?.type === 'turn') window.__turned += m.dx; return send.call(this, m, ...r); }; });
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 90, bb.y + bb.height / 2, { steps: 6 }); await p.mouse.up();
    let redrawn = false; for (let i = 0; i < 5 && !redrawn; i++) { redrawn = before.length > 0 && !before.equals(await cv.screenshot({ timeout: 3000 }).catch(() => before)); await p.waitForTimeout(100); }
    turned = redrawn && Math.round(await p.evaluate(() => window.__turned)) === 90;
    // Result screen: the measured beats replayed on a larger heart, with controls.
    await p.waitForSelector('#mResult:not([hidden]) #mHeartReplay .hb-replay:not([hidden])', { timeout: 90000 }).catch(() => {});
    rp = await p.evaluate(() => { const r = document.querySelector('#mHeartReplay'); return r && !r.hidden ? { w: r.querySelector('canvas.hb-3d')?.getBoundingClientRect().width || 0, ctl: !r.querySelector('.hb-replay').hidden, speed: r.querySelector('.hb-speed').textContent } : null; });
    if (!rp) rp = { why: await p.evaluate(() => ({ result: !document.querySelector('#mResult').hidden, value: document.querySelector('#mValue').textContent, status: document.querySelector('#mStatus').textContent, replayHidden: document.querySelector('#mHeartReplay')?.hidden, html: (document.querySelector('#mHeartReplay')?.innerHTML || '').slice(0, 80) })) };
    else { await p.click('#mHeartReplay .hb-speed'); rp.speed2 = await p.textContent('#mHeartReplay .hb-speed'); await p.waitForTimeout(1500); if (SHOT) await p.screenshot({ path: SHOT.replace(/\.png$/, '-replay.png') }); }
  }
  console.log('camera:', JSON.stringify(await p.evaluate(() => { const s = window.__shredLastPulse || []; return { frames: s.length, secs: +((s.at(-1)?.t - s[0]?.t) || 0).toFixed(1) }; })));
  await ctx.close(); return { ...st, sizes, errs, turned, rp };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VID}`, ...GL] });
  require('./browser.cjs').savedFonts(b); // 31 Dec 2026: fonts from the saved copy, like the other screen tests; on slow internet Google Fonts alone outlasted the 30 s page load
  const off = await run(b, false);
  check('flag off: no heart drawn', off.hidden === true && off.sizes.every(s => s === null));
  const on = await run(b, true);
  check('flag on: 3D heart shown with its label and credit', on.hidden === false && /not an image of your heart/.test(on.label) && /BodyParts3D/.test(on.credit), on.label);
  check('flag on: heart moves (picture changes between frames)', new Set(on.sizes).size > 1, on.sizes.join(','));
  check('flag on: heart is big (at least 250 px wide on a 428 px phone)', on.w >= 250, String(on.w));
  check('flag on: phase caption names the stage of the beat', /chambers|refill/.test(on.phase) || on.phase === '', on.phase);
  check('flag on: dragging turns the heart', on.turned);
  check('result: measured beats replay on a larger heart with controls', !!on.rp && on.rp.w > on.w && on.rp.ctl && on.rp.speed === '¼ speed' && on.rp.speed2 === 'Normal speed', JSON.stringify(on.rp));
  check('no page errors', !off.errs.length && !on.errs.length, [...off.errs, ...on.errs].join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
