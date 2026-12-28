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
    while (simT >= nextBeat) { prevBeat = nextBeat; lastIbi = 0.9 + 0.04 * Math.sin(nextBeat * 1.3) + (Math.random() - 0.5) * 0.02; nextBeat += lastIbi; (st.ibis ||= []).push(lastIbi * 1000); }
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
      // QK, 28 Dec 2026 ("check hrv as well 1 minute and 2 minute both"): one bump, and a hand that trembles all the way through.
      case 'bumped': { const e = simT - st.startT, k = Math.abs(e - 28) < 0.4 ? 1 + 0.08 * Math.cos((e - 28) * 4) : 1; return { r: (200 - 3 * pulse) * k + noise(), g: (40 - 0.8 * pulse) * k + noise(), b: 25 + noise() }; }
      case 'tremble': { const k = 1 + 0.006 * Math.sin(simT * 34.6 + Math.sin(simT)); return { r: (200 - 3 * pulse) * k + noise(), g: (40 - 0.8 * pulse) * k + noise(), b: 25 + noise() }; }
      case 'lateslip': { const e = simT - st.startT; return e > 52 ? { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() } : { r: 200 - 3 * pulse + noise(), g: 40 - 0.8 * pulse + noise(), b: 25 + noise() }; }
      // QK, 27 Dec 2026: ill with a fast heart, small hand movements, three checks with no number.
      case 'fever': { const e = simT - st.startT, bump = 20 * Math.exp(-(((e % 25) - 14) ** 2) / 0.08); return { r: 200 - 1.2 * fast() + bump + noise(), g: 40 - 0.5 * fast() + 0.4 * bump + noise(), b: 25 + noise() }; }
      case 'slips': { const e = simT - st.startT; return e > 10 && e % 16 < 1.5 ? { r: 120 + noise(), g: 118 + noise(), b: 110 + noise() } : { r: 200 - 3 * fast() + noise(), g: 40 - fast() + noise(), b: 25 + noise() }; }
      case 'wronglens': return { r: 41 + noise(), g: 26 + noise(), b: 13 + noise() }; // his phone's own log, 10 Dec 2026
      // The new plugin (27 Dec 2026): light on, nothing covered for 2 s, finger found, brightness set for 1 s, then ready.
      case 'auto': { const e = simT - st.startT; return e < 2 ? { r: 60 + noise(), g: 55 + noise(), b: 50 + noise() } : { r: (e < 3 ? 60 : 160) * (1 - 0.01 * fast()) + noise() * 0.3, g: -4 + noise(), b: -6 + noise() }; }
      // Finger well placed but no pulse in the picture, as in QK's log (red 40, nothing else).
      case 'nopulse': return { r: 40 + noise(), g: 0, b: 0 };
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
        if (st.kind === 'auto') { d.ready = simT - st.startT > 3; d.lens = 'ultrawide'; }
        cb?.(d);
      }, 1000 / (4 * speed));
      return { fps: 240, torch: true, ...(st.kind === 'auto' && { auto: true, lenses: 3, model: 'iPhone13,4' }) }; },
    async stop() { st.stops++; if (timer) st.took = simT - st.startT; clearInterval(timer); cb = null; },
    async lock() { st.locks++; }, async unlock() { st.unlocks++; },
    async torchLevel(o) { st.dims.push(o.level); return { torchLevel: o.level }; },
    async addListener(ev, fn) { st.listeners++; if (ev !== 'samples') return { remove: async () => {} }; cb = fn; return { remove: async () => { cb = null; } }; },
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
    const out = { got, value: got ? await p.textContent('#mValue') : '', what: got ? await p.textContent('#mWhat') : '', status: await p.textContent('#mStatus'),
      retry: await p.isVisible('#mRetry'), view: await p.evaluate(() => document.querySelector('#mRing').dataset.view), head: await p.textContent('#mHead'), st: await p.evaluate(() => ({ ...window.__pulse })),
      wave: await p.evaluate(() => { const cv = document.querySelector('#mWave'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }) };
    await p.evaluate(() => { const ov = document.querySelector('#measure'); if (!ov.hidden) (document.querySelector('#mResult').hidden ? document.querySelector('#mCancel') : document.querySelector('#mDone')).click(); });
    return out;
  };
  try {
    await p.goto('https://shred.local/'); await finishSignUp(p);
    check('the app sees the native pulse camera', await p.evaluate(() => !!window.Capacitor?.Plugins?.PulseCamera));

    // PART=1, 2, 3 or 4 runs a part of it, so the parts can run side by side; without PART everything runs.
    const part = n => !process.env.PART || process.env.PART === String(n);
    let r;
    if (part(1)) {
    r = await run('good', '#vHrv', 20000);
    check('HRV asks the plugin for 120 fps, not 240 (darker frames at 240; needs trying on the phone)', r.st.fps === 120, `asked ${r.st.fps}`);
    check('a well-lit fingertip keeps the torch at full power', r.st.dims.length === 0, JSON.stringify(r.st.dims));
    check('1-minute HRV with a steady fingertip gives a reading', r.got && /ms/.test(r.value), JSON.stringify({ value: r.value, status: r.status }));
    // 27 Dec 2026 (QK: "it goes to the next screen, it comes back again"): one screen, so the old checks for the guide, the finger chip,
    // the signal bar and the lens circle now check the ring's view and its heading instead.
    check('reading done: the ring was on the reading view', r.view === 'read', r.view);
    check('the pulse wave is drawn while measuring', r.wave > 50, `${r.wave} painted pixels`);
    check('the camera is stopped afterwards', r.st.stops >= 1);
    check('exposure is frozen only once the fingertip is on (the app asks for it)', r.st.locks >= 1, `locks ${r.st.locks}`);

    r = await run('iphone12', '#vHrv', 20000);
    check('iPhone 12 picture (red pinned at 255, flash on): finger detected and an HRV estimate given', r.got && /ms/.test(r.value) && /estimate/i.test(r.what), JSON.stringify({ value: r.value, status: r.status, what: r.what }));
    check('while reading, the heading says so', /Reading your pulse/.test(r.head), r.head);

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
    check('a 2-second slip after 35 s: the reading still finishes', r.got && /ms/.test(r.value), JSON.stringify({ value: r.value, status: r.status}));

    r = await run('lateslip', '#vHrv', 20000);
    check('finger slips off after ~48 s of signal: heart rate only (HRV needs a full minute), and it says so', r.got && /bpm/.test(r.value) && /HRV not shown/.test(r.what) && /minute/.test(r.what) && /estimate/.test(r.what), JSON.stringify({ value: r.value, what: r.what }));
    const lg = await p.evaluate(() => JSON.parse(localStorage.getItem('pulseLog') || 'null'));
    check('what the camera saw is kept on the phone for checking', lg && lg.native && lg.log.some(x => x.what === 'finger lost'), JSON.stringify(lg && { how: lg.how, n: lg.log.length }));

    }
    if (part(2)) {
    // 27 Dec 2026 (QK): movement must not end or restart a reading, and the lens must be plain.
    const watch = () => p.evaluate(() => { window.__w = { views: [], at: new Set(), bars: [], bpm: [], status: new Set() }; clearInterval(window.__wt); window.__wt = setInterval(() => { if (document.querySelector('#measure').hidden || !document.querySelector('#mResult').hidden) return;
      window.__w.bars.push(289 - parseFloat(document.querySelector('#mArc').style.strokeDashoffset || 289)); const b = document.querySelector('#mBpm').textContent; if (b) window.__w.bpm.push(+b); window.__w.status.add(document.querySelector('#mStatus').textContent); const v = document.querySelector('#mRing').dataset.view; if (window.__w.views.at(-1) !== v) window.__w.views.push(v); const q = document.querySelector('#mRing').getBoundingClientRect(); window.__w.at.add(Math.round(q.top) + ',' + Math.round(q.width)); }, 30); });
    const seen = () => p.evaluate(() => ({ drop: window.__w.bars.some((x, i, a) => i && x < a[i - 1] - 0.5), full: Math.max(0, ...window.__w.bars) / 289, views: window.__w.views, at: [...window.__w.at], bpm: window.__w.bpm, status: [...window.__w.status] }));
    for (const [btn, name, ms] of [['#vHr', 'heart rate', 25000], ['#vHrv', '1-minute HRV', 30000], ['#vHrv2', '2-minute HRV', 45000]]) {
      await watch(); r = await run('fever', btn, ms); const w = await seen(), bpm = +(/(\d+) bpm/.exec(r.value + ' ' + r.what) || [])[1];
      check(`fast, faint pulse with bumps, ${name}: heart rate given (118)`, r.got && Math.abs(bpm - 118) <= 4, JSON.stringify({ value: r.value, status: r.status }));
      check(`fast, faint pulse with bumps, ${name}: the bar never drops, the live number is right`, !w.drop && w.bpm.length > 5 && w.bpm.every(b => Math.abs(b - 118) <= 7), JSON.stringify({ drop: w.drop, bpm: [...new Set(w.bpm)] }));
    }
    await watch(); r = await run('slips', '#vHrv', 40000); { const w = await seen();
      check('finger off every 16 seconds: pauses, carries on, finishes', r.got && !w.drop && !w.status.some(x => /No pulse/.test(x)) && w.status.some(x => /Nothing is lost/.test(x)), JSON.stringify({ value: r.value, status: w.status, drop: w.drop })); }
    // QK's log, 27 Dec 2026: finger held still, picture nearly black, no pulse in it. The screen must stay put and say what to do.
    await watch(); await p.evaluate(() => { window.__pulse.kind = 'nopulse'; document.querySelector('#vHrv').click(); }); await p.waitForTimeout(4000); { const w = await seen();
      // "place" lasts 20 ms at this speed, so the watcher may miss it; what matters is that nothing comes after "read".
      check('no pulse in the picture: the screen does not jump back', JSON.stringify(w.views.filter((v, i) => i || v !== 'place')) === '["hold","read"]', JSON.stringify(w.views));
      check('no pulse: says what to do, the bar does not fill, no number', w.full < 0.15 && !w.bpm.length && w.status.some(x => /No pulse yet/.test(x)), JSON.stringify({ full: w.full, status: w.status }));
      check('no pulse: tap-along is offered for HRV too', await p.isVisible('#mTap'));
      await p.evaluate(() => { window.__pulse.kind = 'good'; }); const ok = await p.waitForSelector('#mResult:not([hidden])', { timeout: 25000 }).then(() => true).catch(() => false);
      check('then a pulse appears, same reading: finishes', ok, await p.textContent('#mStatus')); await p.evaluate(() => { const o = document.querySelector('#measure'); if (!o.hidden) (document.querySelector('#mResult').hidden ? document.querySelector('#mCancel') : document.querySelector('#mDone')).click(); }); }
    await p.evaluate(() => { window.__pulse.dims = []; }); // 27 Dec 2026: an earlier part dims the light on purpose; count this reading only
    await watch(); r = await run('auto', '#vHr', 25000); { const w = await seen();
      check('new camera (finds the lens, sets the brightness): 118 read as 118', r.got && Math.abs(parseInt(r.value) - 118) <= 3, JSON.stringify({ value: r.value, status: r.status }));
      check('new camera: cover, hold, read, each once', JSON.stringify(w.views) === '["place","hold","read"]', JSON.stringify(w.views));
      check('the ring never moves or changes size', w.at.length === 1, w.at.join(' | '));
      check('the app never dims or freezes the light itself: the camera part does it', !r.st.dims.length, JSON.stringify(r.st.dims));
      const lg = await p.evaluate(() => JSON.parse(localStorage.getItem('pulseLog'))); check('the log says which lens was used and the rate seen', lg.log.some(x => x.lens === 'ultrawide' && x.bpm), JSON.stringify(lg.log.at(-1))); }

    }
    if (part(3)) {
    r = await run('silent', '#vHrv', 9000);
    check('camera started but sent nothing: the screen says so and offers a retry', !r.got && /camera/i.test(r.status) && r.retry, JSON.stringify({ status: r.status, retry: r.retry }));

    await p.evaluate(() => { window.__pulse.locks = 0; });
    r = await run('uncovered', '#vHrv', 9000);
    check('no fingertip: says to cover the flash and the lens beside it', !r.got && /lens/i.test(r.status) && /flash/i.test(r.status), r.status);
    // 27 Dec 2026 (QK): "Cover the light" put the finger where nothing is read. The camera is the target, in words and drawing.
    check('no fingertip: the heading says what to cover', /Cover this camera/.test(r.head), r.head);
    for (const n of ['below', 'beside']) {
      const d = await p.evaluate(n => { const q = s => document.querySelector('#mRing ' + s), ring = document.querySelector('#mRing'), was = ring.dataset.light; ring.dataset.light = n;
        const ov = document.querySelector('#measure'), live = document.querySelector('#mLive'), hid = [ov.hidden, live.hidden]; ov.hidden = live.hidden = false; // closed after the run: open it to measure
        const f = q('.m-finger'); f.style.animation = 'none'; q('.m-aim').style.animation = 'none';
        const box = e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, l: b.left, r: b.right, t: b.top }; };
        const aim = box(q('.m-aim')), fing = box(f.querySelector('rect')), light = box(q('.m-flash')), lens = [...document.querySelectorAll('#mRing .m-lens')].filter(e => getComputedStyle(e).display !== 'none').map(box);
        f.style.animation = ''; q('.m-aim').style.animation = ''; if (was) ring.dataset.light = was; else delete ring.dataset.light;
        [ov.hidden, live.hidden] = hid;
        return { onLens: Math.min(...lens.map(l => Math.hypot(l.x - aim.x, l.y - aim.y))), inside: aim.x > fing.l && aim.x < fing.r && aim.y > fing.t, light: light.x > fing.l && light.x < fing.r && light.y >= fing.t - 1 }; }, n);
      check(`drawing, camera ${n} the light: the ring sits on a camera, and the finger covers it and touches the light`, d.onLens < 2 && d.inside && d.light, JSON.stringify(d));
    }
    { const m = await p.evaluate(async () => { const { LENS_BELOW_LIGHT: re } = await import('/js/vitals.js'), { hasUrdu } = await import('/js/ur-cards.js');
        const say = w => `Lay a fingertip flat on the camera ${w} the light. Touch the light too.`;
        return { yes: ['iPhone13,4', 'iPhone12,3', 'iPhone17,2'].every(x => re.test(x)), no: ['iPhone18,1', 'iPhone14,5', 'iPhone12,1', 'iPhone13,40', undefined].some(x => re.test(x)),
          noUrdu: ['Cover this camera', 'Cover the back camera', say('just below'), say('next to'), 'Got it. Hold there', 'Reading your pulse', 'Put your finger back', 'Nothing is lost. It carries on.', 'No pulse yet. Press more lightly, and rest your hand.', 'Shaky hands? Rest them in your lap.'].filter(x => !hasUrdu(x)) }; });
      check('"just below the light" only on phones known to have a camera there', m.yes && !m.no, JSON.stringify(m)); check('every guide line has Urdu', !m.noUrdu.length, m.noUrdu.join(' | ')); }
    check('no fingertip: the picture of the phone and its light is showing', r.view === 'place', r.view);
    check('exposure is not frozen while no fingertip is on', r.st.locks === 0, `locks ${r.st.locks}`);

    await p.evaluate(() => { window.__pulse.locks = 0; });
    r = await run('burnt', '#vHrv', 9000);
    check('burnt-out picture: says too bright, keep covered and still', !r.got && /too bright/i.test(r.status), r.status);

    r = await run('dark', '#vHrv', 9000);
    check('too dark: says the flash/light is not reaching the fingertip', !r.got && /(light|flash)/i.test(r.status), r.status);
    }
    // Both HRV lengths through the whole screen, against the true HRV of the made-up beats. Within 5 ms or a fifth [J].
    if (part(4)) for (const [btn, name, secs, ms] of [['#vHrv', '1-minute HRV', 60, 30000], ['#vHrv2', '2-minute HRV', 120, 45000]]) {
      const truth = async () => p.evaluate(() => { const g = window.__pulse.ibis; let q = 0; for (let i = 1; i < g.length; i++) q += (g[i] - g[i - 1]) ** 2; return Math.sqrt(q / (g.length - 1)); });
      for (const kind of ['good', 'bumped']) {
        await p.evaluate(() => { window.__pulse.ibis = []; }); r = await run(kind, btn, ms); const t = await truth(), v = parseFloat(r.value);
        check(`${name}, ${kind === 'good' ? 'still hand' : 'one bump'}: the right HRV`, r.got && /ms/.test(r.value) && Math.abs(v - t) <= Math.max(5, 0.2 * t), `${r.value} against a true ${t.toFixed(1)}. ${r.what.slice(0, 110)}`);
      }
      r = await run('tremble', btn, ms); const took = r.st.took;
      check(`${name}, trembling hand: the heart rate and why, never an HRV`, r.got && /bpm/.test(r.value) && Math.abs(parseFloat(r.value) - 67) <= 4 && /HRV not shown/.test(r.what), `${r.value} ${r.what.slice(0, 160)}`);
      check(`${name}, trembling hand: given as soon as the time is up, no extra waiting`, r.got && took <= secs + 20, `${took?.toFixed(0)} s`);
    }
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
