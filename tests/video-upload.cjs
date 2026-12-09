// Uploaded test videos, end to end in a real browser (QK's iPhone 12, 2026-12-09):
//  1. Jump uploads were refused ("needs 50 fps", "recording quality too low"), slow-motion clips weren't read. Uploads
//     are now read frame by frame (js/videostep.js), so the frame rate measured is the video's own, not the pose model's.
//  2. Performance lab: two videos stuck at 96% and the screen stopped responding. Every seek now has a time limit.
// Real webm files at 30/60 fps and a slowed 240 fps slow-motion clip (tests/fixtures/video, made with ffmpeg testsrc),
// with a stand-in pose model that returns a side-on jump timed by the frame the video is showing.
// Run: node tests/video-upload.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), FIX = path.join(ROOT, 'tests/fixtures/video');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webm': 'video/webm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

// Stand-in pose model. Real time = the frame's place in the file ÷ __qkFake.slow. A 1.75 m person side-on (left side
// to the camera), standing, then one jump with a 0.5 s flight (30.7 cm) from real time __qkFake.t0.
const FAKE = () => {
  const G = 9.81;
  window.__qkFake = { slow: 1, t0: 1.0, T: 0.5, arms: false };
  const pose = t => {
    const f = window.__qkFake, s = t - f.t0, v0 = G * f.T / 2;
    const liftM = s > 0 && s < f.T ? v0 * s - G * s * s / 2 : 0, PER_M = 0.44, lift = liftM * PER_M;
    const sh = 0.2 - lift, an = 0.8 - lift, hip = 0.47 - lift, kn = 0.64 - lift, arm = f.arms ? 0.1 * Math.sin(t * 6) : 0;
    const L = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.3 }));
    const put = (i, x, y) => { L[i] = { x, y, z: 0, visibility: 0.95 }; L[i + 1] = { x: x + 0.01, y: y + 0.005, z: 0, visibility: 0.3 }; };
    L[0] = { x: 0.55, y: sh - 0.12, z: 0, visibility: 0.95 }; L[7] = { x: 0.5, y: sh - 0.12, z: 0, visibility: 0.95 };
    put(11, 0.5, sh); put(13, 0.5 + arm, sh + 0.13); put(15, 0.52 + arm, sh + 0.25); put(23, 0.5, hip); put(25, 0.53, kn); put(27, 0.5, an); put(29, 0.48, an + 0.03); put(31, 0.56, an + 0.03);
    return L;
  };
  window.__qkFakePose = { detectForVideo: v => { window.__qkFakeReads = (window.__qkFakeReads || 0) + 1; return { landmarks: [pose(v.currentTime / window.__qkFake.slow)], worldLandmarks: [] }; } };
};

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(FAKE);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const camErrs = []; p.on('console', m => { if (m.type() === 'error' && /\[cam\]/.test(m.text())) camErrs.push(m.text()); });
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.heightCm = 175; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(700);

    const jumpUpload = async (file, { slowSetting = '1', fake = {} } = {}) => {
      await p.evaluate(({ slowSetting, fake }) => {
        Object.assign(window.__qkFake, { slow: 1, t0: 1.0, T: 0.5 }, fake); window.__qkFakeReads = 0;
        document.querySelector('[data-test=jump]').click(); document.querySelector('#gaitSlow').value = slowSetting;
      }, { slowSetting, fake });
      await p.setInputFiles('#gaitFile', path.join(FIX, file));
      await p.waitForFunction(() => { const r = document.querySelector('#gaitResult'); return r && !r.hidden && r.textContent.trim().length > 0; }, null, { timeout: 90000 });
      return p.evaluate(() => ({ text: document.querySelector('#gaitResult').innerText, reads: window.__qkFakeReads }));
    };
    const cm = t => +((/(\d+(?:\.\d+)?)\s*cm/.exec(t) || [])[1]);

    // 30 fps, normal speed (the iPhone 12 front camera): a result, labelled lower precision, about ±4–5 cm.
    let r = await jumpUpload('real-30fps.webm');
    check('30 fps upload: a jump result, not "needs 50 fps" or "quality too low"', !/too low|needs 50|50\+/.test(r.text) && Math.abs(cm(r.text) - 30.7) <= 5, r.text);
    check('30 fps upload: labelled lower precision, ±33 ms a frame, the height uncertainty in cm', /Lower precision/.test(r.text) && /33 ms/.test(r.text) && /±\d(\.\d)? cm/.test(r.text), r.text);
    check('30 fps upload: every frame of the file was read (about 90 in 3 s)', r.reads >= 80, r.reads);
    check('30 fps upload: the back camera at 60 fps or slow-motion is suggested', /back camera at 60 fps/.test(r.text), r.text);

    r = await jumpUpload('real-60fps.webm');
    check('60 fps upload: about 30.7 cm, read at 60 fps, not labelled lower precision', Math.abs(cm(r.text) - 30.7) <= 2.5 && /60 fps/.test(r.text) && !/Lower precision/.test(r.text), r.text);

    // A 240 fps slow-motion clip stored slowed ×8 (30 fps of playback, 8 s for 1 s of real time).
    r = await jumpUpload('slowmo-x8-30fps.webm', { slowSetting: '8', fake: { slow: 8, t0: 0.3 } });
    check('slow-motion ×8 with the 240 fps setting: read at about 240 fps, about 30.7 cm', /24\d fps/.test(r.text) && Math.abs(cm(r.text) - 30.7) <= 1.5, r.text);
    r = await jumpUpload('slowmo-x8-30fps.webm', { slowSetting: '1', fake: { slow: 8, t0: 0.3 } });
    check('slow-motion ×8 uploaded with "normal speed": gravity corrects the clock and says so, about 30.7 cm', /corrected to match gravity/.test(r.text) && Math.abs(cm(r.text) - 30.7) <= 1.5, r.text);

    // Performance lab: two videos, and the browser never answers a seek in the last 0.4 s of a file (as WebKit can).
    await p.evaluate(() => {
      window.__qkFake.arms = true; window.__qkFake.slow = 1;
      const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
      Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { configurable: true, get() { return d.get.call(this); }, set(v) { if (this.duration && v > this.duration - 0.4 && !this.isConnected) return; d.set.call(this, v); } });
      document.body.classList.add('lab-open');
    });
    // The lab's code loads the first time the lab opens (speed change, 2026-12-09): wait until it has wired #labGo.
    await p.evaluate(async () => { await import('/js/lab-ui.js').then(m => m.initLab && !window.__qkLab && m.initLab({ S: window.__shred.S, persist() {}, toast() {}, say() {}, cloud: () => null })); });
    await p.waitForFunction(() => !!window.__qkLab, null, { timeout: 15000 });
    await p.setInputFiles('#labCamSideR', path.join(FIX, 'real-30fps.webm'));
    await p.setInputFiles('#labCamFront', path.join(FIX, 'real-60fps.webm'));
    const statuses = new Set();
    await p.evaluate(() => document.querySelector('#labGo').click());
    const t0 = Date.now(); let done = false;
    while (Date.now() - t0 < 90000) {
      const st = await p.evaluate(() => ({ s: document.querySelector('#labStatus')?.textContent || '', res: !document.querySelector('#labResult')?.hidden, go: !document.querySelector('#labGo').disabled }));
      if (st.s) statuses.add(st.s);
      if (st.res || (st.go && /Couldn't/.test(st.s))) { done = true; break; }
      await p.waitForTimeout(250);
    }
    const all = [...statuses].join(' | ');
    check('lab, two videos with seeks unanswered near the end: finishes instead of hanging at 96%', done, all.slice(-400));
    check('lab: progress names which video it is on ("Video 2 of 2")', /Video 2 of 2/.test(all), all.slice(0, 400));
    check('lab: both videos analysed in 3D', await p.evaluate(() => !document.querySelector('#labResult').hidden && /2 cameras/.test(document.querySelector('#labSync').textContent)), await p.evaluate(() => document.querySelector('#labStatus')?.textContent));
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  check('the camera loop logged no frame or tracker errors', camErrs.length === 0, camErrs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
