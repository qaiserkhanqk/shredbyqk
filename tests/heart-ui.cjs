// Beating-heart drawing (prototype) in a real browser with a fake fingertip camera. Not part of npm test (needs a
// generated video, like tests/camera-pulse.cjs). Usage:
//   python3 tools/make-pulse-video.py /tmp/p72.y4m 72 30 40 30 && node tests/heart-ui.cjs /tmp/p72.y4m [SCREENSHOT.png]
// Checks: flag OFF → no heart; flag ON → the 3D BodyParts3D heart (js/heart3d.js) is shown with its label and credit,
// and its picture changes between frames as it beats.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..'), VID = process.argv[2], SHOT = process.argv[3];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
async function run(b, flagOn) {
  const ctx = await b.newContext({ viewport: { width: 428, height: 926 }, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': T[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://shred.local/');
  // The heart is ON by default since 17 Dec 2026, so both runs set the flag explicitly.
  await p.evaluate(on => localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ heartIllustration: on })), !!flagOn);
  await signUp(p, { goal: 'lose', name: 'T' });
  // Five tabs (Longevity is its own tab) or the older four (Longevity inside Health): works with either.
  await p.click('.tabs [data-tab=longevity]');
  await p.click('#longevity [data-go=vitals]');
  await p.click('#vHr'); await p.waitForSelector('#mRing:not([hidden])', { timeout: 30000 }); await p.waitForTimeout(9000);
  const sizes = []; const cv = await p.$('#mHeart canvas.hb-3d');
  for (let i = 0; i < 12; i++) { sizes.push(cv ? require('crypto').createHash('md5').update(await cv.screenshot({ timeout: 3000 }).catch(() => Buffer.from('gone'))).digest('hex').slice(0, 8) : null); await p.waitForTimeout(70); }
  const st = await p.evaluate(() => ({ hidden: document.querySelector('#mHeart')?.hidden, label: document.querySelector('#mHeart .hb-label')?.textContent || '', credit: document.querySelector('#mHeart .hb-credit')?.textContent || '',
    w: document.querySelector('#mHeart canvas.hb-3d')?.getBoundingClientRect().width || 0, phase: document.querySelector('#mHeart .hb-phase')?.textContent || '' }));
  if (flagOn && SHOT) await p.screenshot({ path: SHOT });
  let turned = false, rp = null;
  const bb0 = cv && await cv.boundingBox().catch(() => null);
  const at9 = await p.evaluate(() => ({ live: !document.querySelector('#mLive').hidden, result: !document.querySelector('#mResult').hidden, status: document.querySelector('#mStatus').textContent, value: document.querySelector('#mValue').textContent }));
  if (!bb0) console.log('heart gone after the live checks:', JSON.stringify(at9));
  if (cv && bb0) { // drag to turn: the picture must change even between beats
    const bb = await cv.boundingBox(); const before = await cv.screenshot({ timeout: 3000 }).catch(() => Buffer.alloc(0));
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 90, bb.y + bb.height / 2, { steps: 6 }); await p.mouse.up();
    turned = before.length > 0 && !before.equals(await cv.screenshot({ timeout: 3000 }).catch(() => before));
    // Result screen: the measured beats replayed on a larger heart, with controls.
    await p.waitForSelector('#mResult:not([hidden]) #mHeartReplay .hb-replay:not([hidden])', { timeout: 90000 }).catch(() => {});
    rp = await p.evaluate(() => { const r = document.querySelector('#mHeartReplay'); return r && !r.hidden ? { w: r.querySelector('canvas.hb-3d')?.getBoundingClientRect().width || 0, ctl: !r.querySelector('.hb-replay').hidden, speed: r.querySelector('.hb-speed').textContent } : null; });
    if (!rp) rp = { why: await p.evaluate(() => ({ result: !document.querySelector('#mResult').hidden, value: document.querySelector('#mValue').textContent, status: document.querySelector('#mStatus').textContent, replayHidden: document.querySelector('#mHeartReplay')?.hidden, html: (document.querySelector('#mHeartReplay')?.innerHTML || '').slice(0, 80) })) };
    else { await p.click('#mHeartReplay .hb-speed'); rp.speed2 = await p.textContent('#mHeartReplay .hb-speed'); await p.waitForTimeout(1500); if (SHOT) await p.screenshot({ path: SHOT.replace(/\.png$/, '-replay.png') }); }
  }
  await ctx.close(); return { ...st, sizes, errs, turned, rp };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VID}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
