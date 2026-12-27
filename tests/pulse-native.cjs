// Body check inside the iPhone app: the native PulseCamera plugin, faked in Chromium.
// QK, 2026-12-04: on his iPhone the 1- and 2-minute HRV tests never gave a reading. The plugin streams colour averages
// timed by the camera clock (seconds since the phone started), in batches every ~100 ms, at up to 240 fps.
// This fake does the same, ten times faster than real time, so a 2-minute reading takes about 13 seconds.
// Checks: a good fingertip gives a reading; and when no usable signal arrives, the screen says what to fix
// instead of waiting for ever.
// Run: NODE_PATH=…/node_modules node tests/pulse-native.cjs   (Chromium; not part of npm test)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); };

// Runs inside the page before the app loads. window.__pulse.kind picks what the "camera" sees.
function fakeNative() {
  const speed = 10, fps = 240, t0 = 512345.678; // camera clock: seconds since boot, as on an iPhone
  const st = window.__pulse = { kind: 'good', starts: 0, stops: 0, locks: 0, unlocks: 0, listeners: 0, dims: [] };
  let timer = 0, cb = null, simT = t0, lastIbi = 0.9, nextBeat = t0 + 0.5, prevBeat = t0;
  const sample = () => {
    simT += 1 / fps;
    while (simT >= nextBeat) { prevBeat = nextBeat; lastIbi = 0.9 + 0.04 * Math.sin(nextBeat * 1.3) + (Math.random() - 0.5) * 0.02; nextBeat += lastIbi; }
    const ph = (simT - prevBeat) / lastIbi, pulse = Math.exp(-((ph - 0.15) ** 2) / 0.01) + 0.4 * Math.exp(-((ph - 0.45) ** 2) / 0.02);
    const noise = () => (Math.random() - 0.5) * 0.3;
    const fast = () => { const q = ((simT - t0) * 118 / 60) % 1; return Math.exp(-((q - 0.2) ** 2) / 0.012) + 0.35 * Math.exp(-((q - 0.5) ** 2) / 0.02); }; // 118 a minute
    switch (st.kind) {
      case 'good': return { r: 200 - 3 * pulse + noise(), g: 40 - 0.8 * pulse + noise(), b: 25 + noise() };
      // Exposure frozen on the room before the finger arrived (the old plugin did this 1.5 s after starting):
      // the torch-lit fingertip burns out every colour.
      case 'burnt': return { r: 255, g: 252, b: 246 };
      // QK, 2026-12-04: ~35 s of good signal, a shake lifts the finger for 2 s, then it goes back on.
      case 'slip': { const e = simT - st.startT; return e > 38 && e < 40 ? { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() } : { r: 200 - 3 * pulse + noise(), g: 40 - 0.8 * pulse + noise(), b: 25 + noise() }; }
      case 'lateslip': { const e = simT - st.startT; return e > 52 ? { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() } : { r: 200 - 3 * pulse + noise(), g: 40 - 0.8 * pulse + noise(), b: 25 + noise() }; }
      // QK, 27 Dec 2026: ill with a fast heart, small hand movements, three checks with no number.
      case 'fever': { const e = simT - st.startT, bump = 20 * Math.exp(-(((e % 25) - 14) ** 2) / 0.08); return { r: 200 - 1.2 * fast() + bump + noise(), g: 40 - 0.5 * fast() + 0.4 * bump + noise(), b: 25 + noise() }; }
      case 'slips': { const e = simT - st.startT; return e > 10 && e % 16 < 1.5 ? { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() } : { r: 200 - 3 * fast() + noise(), g: 40 - fast() + noise(), b: 25 + noise() }; }
      case 'wronglens': return { r: 41 + noise(), g: 26 + noise(), b: 13 + noise() }; // his phone's own log, 10 Dec 2026
      case 'uncovered': return { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() };
      case 'dark': return { r: 6 + noise(), g: 3, b: 3 };
      // QK's iPhone 12, 2026-12-09: flash on, automatic exposure and white balance pin red at 255 and lift green and blue.
      // The old finger check (red at least 1.3 × green) never accepted this, so no reading ever started.
      case 'iphone12': return { r: 255, g: 212 - 6 * pulse + noise(), b: 188 - 2 * pulse + noise() };
      // Finger sliding on and off the lens every ~0.3 s.
      case 'moving': return Math.floor(simT / 0.3) % 2 ? { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() } : { r: 200 - 3 * pulse + noise(), g: 40 + noise(), b: 25 + noise() };
    }
  };
  const PulseCamera = {
    async start(o) { st.starts++; st.startT = simT; st.fps = o.fps; if (st.kind === 'silent') return { fps: 240, torch: true };
      clearInterval(timer); timer = setInterval(() => { // every 25 ms real = 250 ms of camera time
        const d = { t: [], r: [], g: [], b: [] };
        for (let i = 0; i < fps / 4; i++) { const s = sample(); d.t.push(simT); d.r.push(s.r); d.g.push(s.g); d.b.push(s.b); }
        cb?.(d);
      }, 1000 / (4 * speed));
      return { fps: 240, torch: true }; },
    async stop() { st.stops++; clearInterval(timer); cb = null; },
    async lock() { st.locks++; }, async unlock() { st.unlocks++; },
    async torchLevel(o) { st.dims.push(o.level); return { torchLevel: o.level }; },
    async addListener(ev, fn) { st.listeners++; cb = fn; return { remove: async () => { cb = null; } }; },
    async removeAllListeners() { cb = null; },
  };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { PulseCamera } };
}

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(fakeNative);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const run = async (kind, btn, ms) => {
    await p.evaluate(k => { window.__pulse.kind = k; }, kind);
    await p.evaluate(s => document.querySelector(s).click(), btn);
    const got = await p.waitForSelector('#mResult:not([hidden])', { timeout: ms }).then(() => true).catch(() => false);
    const out = { got, value: got ? await p.textContent('#mValue') : '', what: got ? await p.textContent('#mWhat') : '', chip: await p.textContent('#mFinger'), bar: await p.evaluate(() => parseFloat(document.querySelector('#mQBar')?.style.getPropertyValue('--q')) || 0), status: await p.textContent('#mStatus'), quality: await p.textContent('#mQuality'),
      retry: await p.isVisible('#mRetry'), guide: await p.isVisible('#mGuide'), found: await p.textContent('#mFound'), st: await p.evaluate(() => ({ ...window.__pulse })),
      wave: await p.evaluate(() => { const cv = document.querySelector('#mWave'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }) };
    await p.evaluate(() => { const ov = document.querySelector('#measure'); if (!ov.hidden) (document.querySelector('#mResult').hidden ? document.querySelector('#mCancel') : document.querySelector('#mDone')).click(); });
    return out;
  };
  try {
    await p.goto('https://shred.local/'); await finishSignUp(p);
    check('the app sees the native pulse camera', await p.evaluate(() => !!window.Capacitor?.Plugins?.PulseCamera));

    // PART=1, 2 or 3 runs a third of it, so the parts can run side by side; without PART everything runs.
    const part = n => !process.env.PART || process.env.PART === String(n);
    let r;
    if (part(1)) {
    r = await run('good', '#vHrv', 20000);
    check('HRV asks the plugin for 120 fps, not 240 (darker frames at 240; needs trying on the phone)', r.st.fps === 120, `asked ${r.st.fps}`);
    check('a well-lit fingertip keeps the torch at full power', r.st.dims.length === 0, JSON.stringify(r.st.dims));
    check('1-minute HRV with a steady fingertip gives a reading', r.got && /ms/.test(r.value), JSON.stringify({ value: r.value, status: r.status }));
    check('reading done: the guide is out of the way', !r.guide);
    check('the pulse wave is drawn while measuring', r.wave > 50, `${r.wave} painted pixels`);
    check('the camera is stopped afterwards', r.st.stops >= 1);
    check('exposure is frozen only once the fingertip is on (the app asks for it)', r.st.locks >= 1, `locks ${r.st.locks}`);

    r = await run('iphone12', '#vHrv', 20000);
    check('iPhone 12 picture (red pinned at 255, flash on): finger detected and an HRV estimate given', r.got && /ms/.test(r.value) && /estimate/i.test(r.what), JSON.stringify({ value: r.value, status: r.status, what: r.what }));
    check('finger chip and signal-quality bar are on screen', /Finger detected/.test(r.chip) && r.bar > 50, JSON.stringify({ chip: r.chip, bar: r.bar }));

    check('red pinned at 255: the torch is dimmed once, slightly below full power', r.st.dims.length === 1 && r.st.dims[0] > 0.5 && r.st.dims[0] < 1, JSON.stringify(r.st.dims));
    await p.evaluate(() => { window.__pulse.dims = []; });
    r = await run('iphone12', '#vHr', 15000);
    check('heart rate asks for 60 fps', r.st.fps === 60, `asked ${r.st.fps}`);
    check('iPhone 12 picture: 30-second heart rate given', r.got && /bpm/.test(r.value), JSON.stringify({ value: r.value, status: r.status }));

    r = await run('moving', '#vHrv', 9000);
    check('finger moving on and off: says it is moving, keep still', !r.got && /moving/i.test(r.status) && /still/i.test(r.status), r.status);

    r = await run('good', '#vHrv2', 30000);
    check('2-minute HRV gives a reading', r.got && /ms/.test(r.value), JSON.stringify({ value: r.value, status: r.status }));

    r = await run('slip', '#vHrv', 30000);
    check('a 2-second slip after 35 s: the reading still finishes', r.got && /ms/.test(r.value), JSON.stringify({ value: r.value, status: r.status, quality: r.quality }));

    r = await run('lateslip', '#vHrv', 20000);
    check('finger slips off after ~48 s of signal: heart rate only (HRV needs a full minute), and it says so', r.got && /bpm/.test(r.value) && /HRV not shown/.test(r.what) && /minute/.test(r.what) && /estimate/.test(r.what), JSON.stringify({ value: r.value, what: r.what }));
    const lg = await p.evaluate(() => JSON.parse(localStorage.getItem('pulseLog') || 'null'));
    check('what the camera saw is kept on the phone for checking', lg && lg.native && lg.log.some(x => x.what === 'finger lost'), JSON.stringify(lg && { how: lg.how, n: lg.log.length }));

    }
    if (part(2)) {
    // 27 Dec 2026 (QK): movement must not end or restart a reading, and the lens must be plain.
    const watch = () => p.evaluate(() => { window.__w = { bars: [], bpm: [], status: new Set() }; clearInterval(window.__wt); window.__wt = setInterval(() => { if (document.querySelector('#measure').hidden || !document.querySelector('#mResult').hidden) return;
      window.__w.bars.push(251 - parseFloat(document.querySelector('#mArc').style.strokeDashoffset || 251)); const b = document.querySelector('#mBpm').textContent; if (b) window.__w.bpm.push(+b); window.__w.status.add(document.querySelector('#mStatus').textContent); }, 30); });
    const seen = () => p.evaluate(() => ({ drop: window.__w.bars.some((x, i, a) => i && x < a[i - 1] - 0.5), full: Math.max(0, ...window.__w.bars) / 251, bpm: window.__w.bpm, status: [...window.__w.status] }));
    for (const [btn, name, ms] of [['#vHr', 'heart rate', 25000], ['#vHrv', '1-minute HRV', 30000], ['#vHrv2', '2-minute HRV', 45000]]) {
      await watch(); r = await run('fever', btn, ms); const w = await seen(), bpm = +(/(\d+) bpm/.exec(r.value + ' ' + r.what) || [])[1];
      check(`fast, faint pulse with bumps, ${name}: heart rate given (118)`, r.got && Math.abs(bpm - 118) <= 4, JSON.stringify({ value: r.value, status: r.status }));
      check(`fast, faint pulse with bumps, ${name}: the bar never drops, the live number is right`, !w.drop && w.bpm.length > 5 && w.bpm.every(b => Math.abs(b - 118) <= 7), JSON.stringify({ drop: w.drop, bpm: [...new Set(w.bpm)] }));
    }
    await watch(); r = await run('slips', '#vHrv', 40000); { const w = await seen();
      check('finger off every 16 seconds: pauses, carries on, finishes', r.got && !w.drop && !w.status.some(x => /No pulse/.test(x)) && w.status.some(x => /Paused/.test(x)), JSON.stringify({ value: r.value, status: w.status, drop: w.drop })); }
    await watch(); await p.evaluate(() => { window.__pulse.kind = 'wronglens'; document.querySelector('#vHrv').click(); }); await p.waitForTimeout(4000); { const w = await seen(), word = await p.textContent('#mSeeWord'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-wrong.png' });
      const red = await p.evaluate(() => +(/\d+/.exec(getComputedStyle(document.querySelector('#mSee')).backgroundColor) || [255])[0]);
      check('wrong lens: the circle shows what that lens sees (dark), not red', red < 80, `red ${red}`);
      check('finger on the wrong lens: says so, the picture stays up and the bar does not fill', /Wrong lens/.test(word) && await p.isVisible('#mGuide') && w.full < 0.15, JSON.stringify({ word, full: w.full, status: w.status }));
      check('no pulse: tap-along is offered for HRV too', await p.isVisible('#mTap'));
      await p.evaluate(() => { window.__pulse.kind = 'good'; }); await p.waitForTimeout(process.env.SHOT ? 2500 : 300); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-right.png' });
      const ok = await p.waitForSelector('#mResult:not([hidden])', { timeout: 25000 }).then(() => true).catch(() => false); check('then onto the right lens, same reading: finishes', ok, await p.textContent('#mStatus')); await p.evaluate(() => { const o = document.querySelector('#measure'); if (!o.hidden) (document.querySelector('#mResult').hidden ? document.querySelector('#mCancel') : document.querySelector('#mDone')).click(); }); }

    }
    if (part(3)) {
    r = await run('silent', '#vHrv', 9000);
    check('camera started but sent nothing: the screen says so and offers a retry', !r.got && /camera/i.test(r.status) && r.retry, JSON.stringify({ status: r.status, retry: r.retry }));

    await p.evaluate(() => { window.__pulse.locks = 0; });
    r = await run('uncovered', '#vHrv', 9000);
    check('no fingertip: says to cover the flash and the lens beside it', !r.got && /lens/i.test(r.status) && /flash/i.test(r.status), r.status);
    check('no fingertip: the chip says no finger', /No finger/.test(r.chip), r.chip);
    check('no fingertip: the placement guide is showing', r.guide && /Looking/.test(r.found), JSON.stringify({ guide: r.guide, found: r.found }));
    check('exposure is not frozen while no fingertip is on', r.st.locks === 0, `locks ${r.st.locks}`);

    await p.evaluate(() => { window.__pulse.locks = 0; });
    r = await run('burnt', '#vHrv', 9000);
    check('burnt-out picture: says too bright, keep covered and still', !r.got && /too bright/i.test(r.status), r.status);

    r = await run('dark', '#vHrv', 9000);
    check('too dark: says the flash/light is not reaching the fingertip', !r.got && /(light|flash)/i.test(r.status), r.status);
    }
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
