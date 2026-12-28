// 3D Lab, two paired phones and camera calibration (js/lab-twophone.js, js/lab3d-calib.js, js/lab-ui.js), end to end
// in a real browser with a stand-in TwoPhone plugin:
//  1. iPhone app: "Start on this phone" records on both phones; both clips are read back and deleted on the phones,
//     the videos are lined up by the phones' clocks (no clap needed) and the report says how the cameras were set up.
//  2. "Join as the second phone" says the video went to the main phone.
//  3. Camera permission refused: a plain message pointing to Settings.
//  4. Web: the Two phones buttons are hidden with a note; the "Print board" link opens the A4 board.
//  5. Calibration from the still pose: two synthetic cameras 64° apart are measured as about 64° apart.
// Run: node tests/lab-twophone.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), FIX = path.join(ROOT, 'tests/fixtures/video');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webm': 'video/webm', '.pdf': 'application/pdf' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

// Stand-in 2D pose model: a still side-on person, enough for a result.
const FAKE = () => {
  const pose = () => { const L = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 })); const put = (i, x, y) => { L[i] = { x, y, z: 0, visibility: 0.95 }; L[i + 1] = { x: x + 0.02, y, z: 0, visibility: 0.95 }; };
    L[0] = { x: 0.55, y: 0.08, z: 0, visibility: 0.95 }; put(7, 0.5, 0.08); put(11, 0.5, 0.2); put(13, 0.5, 0.33); put(15, 0.52, 0.45); put(23, 0.5, 0.47); put(25, 0.53, 0.64); put(27, 0.5, 0.8); put(29, 0.48, 0.83); put(31, 0.56, 0.83); return L; };
  window.__qkFakePose = { detectForVideo: () => ({ landmarks: [pose()], worldLandmarks: [] }) };
};

(async () => {
  const b = await launch();
  const clips = { m1: fs.readFileSync(path.join(FIX, 'real-30fps.webm')).toString('base64'), h1: fs.readFileSync(path.join(FIX, 'real-60fps.webm')).toString('base64') };
  const run = async ({ plugin }) => {
    const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(FAKE);
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.evaluate(({ plugin, clips }) => {
      document.body.classList.add('lab-open');
      if (!plugin) return;
      window.__tp = { calls: [] };
      const S = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
      const data = { m1: S(clips.m1), h1: S(clips.h1) };
      const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { TwoPhone: {
        isAvailable: async () => ({ available: true }),
        host: async o => {
          window.__tp.calls.push(`host:${o.myPos}/${o.helperPos}`);
          if (plugin === 'denied') throw new Error('camera-denied');
          return { main: { id: 'm1', tiltDeg: 3, rollDeg: 0.5, seconds: 5, pos: o.myPos }, helper: { id: 'h1', tiltDeg: null, rollDeg: null, seconds: 5, pos: o.helperPos }, lag: 0.04, syncMs: 3 };
        },
        join: async () => { window.__tp.calls.push('join'); return { sent: true }; },
        readFile: async ({ id, offset, length }) => { const u = data[id]; return { size: u.length, data: b64(u.subarray(offset, offset + length)) }; },
        discard: async ({ id }) => { window.__tp.calls.push('discard:' + id); return {}; },
      } } };
    }, { plugin, clips });
    await p.evaluate(async () => { await import('/js/lab-ui.js').then(m => m.initLab && !window.__qkLab && m.initLab({ S: window.__shred.S, persist() {}, toast: t => { window.__toast = t; }, say() {}, cloud: () => null })); });
    await p.waitForFunction(() => !!window.__qkLab, null, { timeout: 15000 });
    await p.waitForTimeout(200);
    return { c, p, errs };
  };
  const waitResult = async p => {
    const t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      const st = await p.evaluate(() => ({ res: !document.querySelector('#labResult').hidden, toast: window.__toast || '' }));
      if (st.res || st.toast) return st;
      await p.waitForTimeout(250);
    }
    return { res: false };
  };

  // 1. Paired recording on the main phone.
  try {
    const { c, p, errs } = await run({ plugin: 'ok' });
    check('pair: the Two phones buttons show in the iPhone app', await p.evaluate(() => !document.querySelector('#labPairBtns').hidden && document.querySelectorAll('#labPairMe option').length === 2));
    await p.evaluate(() => { document.querySelector('#labPairHelper').value = 'back'; });
    await p.evaluate(() => document.querySelector('#labPairHost').click());
    const st = await waitResult(p);
    const r = await p.evaluate(() => ({ sync: document.querySelector('#labSync').textContent, calls: window.__tp.calls, all: document.querySelector('#lab').innerText }));
    check('pair: a 3D result from the two phones\' videos', st.res, st.toast);
    check('pair: this phone side-on, the second behind', r.calls[0] === 'host:sideR/back', r.calls.join());
    check('pair: both clips deleted on the phones after reading', r.calls.includes('discard:m1') && r.calls.includes('discard:h1'), r.calls.join());
    check('pair: lined up by the phones\' clocks, not the clap', /Synced by the two phones' clocks \(to within about 3 ms\)/.test(r.sync) && !/clap/i.test(r.sync), r.sync);
    check('pair: says how the cameras were set up', /Camera set-up/.test(r.sync), r.sync);
    check('pair: no "accurate" or "validated" wording', !/accura|validat/i.test(r.all));
    check('pair: no JavaScript errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('pair run completed', false, e.stack); }

  // 2. Second phone.
  try {
    const { c, p, errs } = await run({ plugin: 'ok' });
    await p.evaluate(() => document.querySelector('#labPairJoin').click());
    await p.waitForFunction(() => !!window.__toast, null, { timeout: 5000 });
    check('join: says the video went to the main phone', /Video sent to the main phone/.test(await p.evaluate(() => window.__toast)));
    check('join: no JavaScript errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('join run completed', false, e.stack); }

  // 3. Camera refused.
  try {
    const { c, p } = await run({ plugin: 'denied' });
    await p.evaluate(() => document.querySelector('#labPairHost').click());
    await p.waitForFunction(() => !!window.__toast, null, { timeout: 5000 });
    check('denied: plain message pointing to Settings', /Settings › Shred › Camera/.test(await p.evaluate(() => window.__toast)));
    check('denied: buttons usable again', await p.evaluate(() => !document.querySelector('#labPairHost').disabled));
    await c.close();
  } catch (e) { check('denied run completed', false, e.stack); }

  // 4 + 5. Web.
  try {
    const { c, p, errs } = await run({ plugin: null });
    const w = await p.evaluate(() => ({ hidden: document.querySelector('#labPairBtns').hidden, note: document.querySelector('#labPairNote').textContent, href: document.querySelector('#labBoardLink')?.getAttribute('href') }));
    check('web: Two phones buttons hidden, with a note about the iPhone app', w.hidden && /Shred iPhone app/.test(w.note), w.note);
    const pdf = await p.evaluate(async href => { const r = await fetch(href); const t = await r.text(); return { ok: r.ok, start: t.slice(0, 5) }; }, w.href);
    check('web: "Print board" opens the A4 board PDF', w.href === 'print/lab-board.pdf' && pdf.ok && pdf.start === '%PDF-', JSON.stringify(pdf));
    // Calibration from the still pose, on synthetic cameras 64° apart (side + back).
    await p.evaluate(async () => {
      const { filmCam } = await import('/js/lab-demo.js');
      const opts = { still: 2, toeOut: 8 };
      const s = filmCam({ az: -96, W: 1920, H: 1080, opts, seed: 3 }), k = filmCam({ az: -160, W: 1080, H: 1920, opts, seed: 5, kind: 'back' });
      await window.__qkLab.analyse([{ pos: 'sideR', ...s }, { pos: 'back', ...k }], { tilts: [s.tilt, k.tilt] });
    });
    const sync = await p.evaluate(() => document.querySelector('#labSync').textContent);
    const deg = +(/about (\d+)° apart/.exec(sync) || [])[1];
    check(`calibration: measured from the body, ${deg}° apart (true 64°)`, /measured from the body/.test(sync) && Math.abs(deg - 64) <= 3, sync);
    check('calibration: called an estimate', /An estimate\./.test(sync), sync);
    check('web: no JavaScript errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('web run completed', false, e.stack); }

  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
