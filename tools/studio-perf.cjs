// QK Studio performance check (brief §12, 20 Dec 2026). Headless Chromium BROWSER EMULATION on this computer, never a
// device result. Files are served by a real local HTTP server (so network throttling applies), phone viewport 390×844,
// CPU slowed 4× and the network set to "slow 4G" (150 ms round trip, 1.6 Mb/s down, 750 kb/s up).
//
// Measures, against the proposed budgets (2.5 s first useful action, 100 ms tap feedback, 30 fps rotation):
//   first useful action   navigation start → the opened screen is on and its first real control (not Back) is visible
//                         and enabled, with the app ready (window.__shred). Cold start of Home in Studio and classic,
//                         then every one of the 37 appendix routes opened in Studio (warm app, route code loaded on demand).
//   tap feedback          pointer down on a tab-bar button → the second animation frame after it (the frame that shows
//                         the change), and the Event Timing duration of the same tap; the larger is reported.
//   rotation fps          animation frames per second while the shared anatomy viewer (js/move-ui.js) is dragged round
//                         for 3 s. move-preview.html is used (a made-up squat) because no Studio page on this branch
//                         mounts a viewer without a recording; any merged page that shows a viewer canvas is tried too.
// And checks: heavy assets (3D models, video, pose models, wasm, Studio photos) are not fetched before they are asked
// for; the service worker updates in both looks (a changed sw.js replaces the old cache and the page still opens);
// classic start-up compared with the base build (BASE_ROOT) under the same conditions.
//
// Usage: NODE_PATH=<playwright> node tools/studio-perf.cjs [out.json]   env: RUNS=3, BASE_ROOT=<a checkout of the base>
//
// 23 Dec 2026 (Codex regression follow-up):
//   • the sign-up walk follows the build as it ships. The short sign-up has been on by default since 21 Dec, and this
//     tool starts its own browser (it does not use tests/browser.cjs, which pins the long sign-up for older tests), so
//     the long walk waited for a body step that is no longer shown and no timing was ever taken;
//   • ONLY=startup measures start-up alone: RUNS cold opens (nothing stored on the phone, slow 4G) and RUNS return
//     visits (app shell held by the service worker), in both looks, with every raw value, the median and the worst;
//   • the computer's load average is written into the result at the start and the end. A timing taken while the
//     computer is busy is not a result: read `load` before the numbers.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const { chromium } = require('playwright');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const BASE_ROOT = process.env.BASE_ROOT || null;
const RUNS = Number(process.env.RUNS) || 3;
const OUT = process.argv[2] || null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4' };
// 25 Dec 2026: NET=4g times the same opens on an ordinary 4G link, so a record can say what most people get as well
// as the slow case. The 4G figures (9 Mb/s down, 1.5 Mb/s up, 60 ms) are a judgement [J], not a measured network.
const NET = process.env.NET === '4g' ? '4g' : 'slow4g';
// 25 Dec 2026: H2=1 serves the app the way the live site does: HTTPS and HTTP/2, one connection carrying every file
// (tests/lib/slow-server.cjs, which holds the speed and the delay itself). Without it this tool's own server speaks
// HTTP/1.1, six files at a time, and that waits far longer on an app made of hundreds of small files than the live
// site does. Start-up only (ONLY=startup); the other sections still use the old server.
const H2 = process.env.H2 === '1';
const SLOW4G = NET === '4g' ? { offline: false, latency: 60, downloadThroughput: 9000000 / 8, uploadThroughput: 1500000 / 8 }
  : { offline: false, latency: 150, downloadThroughput: 1638400 / 8, uploadThroughput: 768000 / 8 };
const BUDGET = { firstActionMs: 2500, tapMs: 100, fps: 30 };
const SCREENS = ['today', 'train', 'food', 'health', 'brain', 'reader', 'quran', 'report', 'board', 'hybrid', 'perflab', 'lab', 'skin', 'skinroutine', 'skincheck', 'braincheck', 'senses', 'hearing', 'gut', 'hair', 'scalp', 'longevity', 'bloods', 'help', 'talk', 'family', 'bodycomp', 'fitage', 'vitals', 'calm', 'cycle', 'gait', 'combine', 'scan', 'rehab', 'workout', 'progress'];
const HEAVY = /\/(models|media|vendor)\/|\.(glb|gltf|mp4|webm|task|wasm)$|\/img\/studio\/.+\.(webp|jpe?g|png)$/i;
const worst = xs => { const s = xs.filter(Number.isFinite); return s.length ? Math.max(...s) : null; };
const loadNow = () => os.loadavg().map(x => +x.toFixed(2));
const STARTUP_ONLY = process.env.ONLY === 'startup';
const RAW = process.env.RAW === '1';
// 23 Dec 2026: Studio is the default look since 21 Dec, so a bare address is no longer the classic app. Classic is asked
// for by name; otherwise the "classic" rows would be a second set of Studio timings under the wrong label.
const CLASSIC_Q = '?qkTheme=classic';
const med = xs => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

/** A static server for one checkout; `swOverride` replaces sw.js when set (service-worker update check). */
function serve(root) {
  const st = { requested: [], swOverride: null, gz: new Map() };
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    st.requested.push(p);
    if (p === '/sw.js' && st.swOverride) { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(st.swOverride); }
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    const type = TYPES[path.extname(f)] || 'application/octet-stream';
    // 25 Dec 2026: the live site (GitHub Pages) sends text files compressed, and slow 4G is a limit on bytes sent. This
    // server sent them uncompressed, so every start-up time taken before today counted about three times the real
    // download. Text is now compressed as the live site does it (gzip), once per file and before any clock starts.
    // RAW=1 gives the old behaviour for comparing with old records.
    if (!RAW && /^(text\/|application\/(javascript|json|manifest\+json)|image\/svg)/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      let z = st.gz.get(f); if (!z) { z = zlib.gzipSync(fs.readFileSync(f), { level: 6 }); st.gz.set(f, z); }
      res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', 'content-length': z.length, 'cache-control': 'no-store' });
      return res.end(z);
    }
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, 'localhost', () => r({ srv, st, origin: `http://localhost:${srv.address().port}` })));
}

// Runs in the page from the first byte: records the first moment a usable control is on the opened screen, long tasks,
// and Event Timing entries for taps.
const PROBE = () => {
  window.__perf = { fua: null, long: [], events: [] };
  const usable = () => {
    const sc = document.querySelector('.screen.on'); if (!sc || !window.__shred) return false;
    return [...sc.querySelectorAll('button, a[href], input, select, summary')].some(e => !e.closest('[hidden]') && !e.classList.contains('back') && !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  };
  const tick = () => { if (window.__perf.fua == null && usable()) window.__perf.fua = performance.now(); if (window.__perf.fua == null) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.events.push({ name: e.name, dur: e.duration }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch {}
};

async function throttled(c, p, { cpu = 4, net = SLOW4G } = {}) {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await cdp.send('Network.enable'); if (net && !H2) await cdp.send('Network.emulateNetworkConditions', net); // H2: the server holds the speed
  return cdp;
}
async function phone(b, extra = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', ...extra });
  await c.addInitScript(PROBE);
  return c;
}
async function signedUp(b, origin) {
  const c = await phone(b), p = await c.newPage();
  await p.goto(origin + '/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 30000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana', short: true }); // the sign-up as shipped (see the note at the top) await p.waitForTimeout(800);
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
  const store = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  await c.close();
  return store;
}
async function contextWith(b, store, extra) {
  const c = await phone(b, extra);
  await c.addInitScript(s => { try { if (!sessionStorage.getItem('__seeded')) { for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } } catch {} }, store);
  return c;
}
/**
 * A new person's first open (25 Dec 2026): nothing saved on the phone and nothing cached. Three times, each from the
 * moment the address is asked for: when the Welcome buttons first answer (the small start file js/first-open.js, or
 * the app itself where that file is absent, as in older copies); how long "Build my plan" then takes to show the
 * first question (a real tap, timed in the page); and when the whole app has arrived.
 */
async function newPersonOpen(b, origin, query) {
  const c = await phone(b), p = await c.newPage(); await throttled(c, p);
  await c.addInitScript(() => {
    window.__np = { welcome: null, app: null };
    const tick = () => { const n = window.__np;
      if (n.app == null && window.__shred) n.app = performance.now();
      if (n.welcome == null && (window.__firstOpen?.state().active || window.__shred) && document.querySelector('#welcome') && !document.querySelector('#welcome').hidden && document.querySelector('#obMake')?.getClientRects().length) n.welcome = performance.now();
      if (n.app == null || n.welcome == null) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await p.goto(origin + '/' + query, { waitUntil: 'commit', timeout: 90000 });
  await p.waitForFunction(() => window.__np?.welcome != null, null, { timeout: 90000 });
  const tap = await p.evaluate(() => new Promise(res => { const t0 = performance.now(), appThere = !!window.__shred; document.querySelector('#obMake').click();
    const look = () => { const q = document.querySelector('#obAbout'); if (q && !q.hidden && document.querySelector('#aboutYou [data-about]')) return res({ ms: Math.round(performance.now() - t0), appThere }); if (performance.now() - t0 > 60000) return res({ ms: null, appThere }); requestAnimationFrame(look); };
    look(); }));
  await p.waitForFunction(() => window.__np?.app != null, null, { timeout: 90000 });
  const r = await p.evaluate(() => ({ welcome: Math.round(window.__np.welcome), app: Math.round(window.__np.app), startFile: !!window.__firstOpen }));
  await c.close();
  return { welcomeWorksMs: r.welcome, tapToQuestionMs: tap.ms, questionBeforeApp: !tap.appThere, appReadyMs: r.app, startFile: r.startFile };
}
/** Cold open: first useful action and "interactive" (no long task for 500 ms after it). */
async function coldOpen(b, origin, store, query, { cpu = 4, net = SLOW4G } = {}) {
  const c = await contextWith(b, store), p = await c.newPage(); await throttled(c, p, { cpu, net });
  await p.goto(origin + '/' + query, { waitUntil: 'load', timeout: 90000 });
  await p.waitForFunction(() => window.__perf?.fua != null, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const fua = window.__perf.fua, long = window.__perf.long;
    let end = fua; for (const [s, d] of long.sort((a, b) => a[0] - b[0])) if (s + d > end && s < end + 500) end = s + d;
    return { fua: Math.round(fua), interactive: Math.round(end), longTaskMs: Math.round(long.reduce((t, [, d]) => t + d, 0)), screen: document.querySelector('.screen.on')?.id, studio: document.documentElement.getAttribute('data-qk-theme') === 'studio' };
  });
  await c.close();
  return r;
}

/** Frames drawn per second on move-preview.html's viewer while it is dragged (or left idle), at a CPU slow-down. */
async function rotationFps(b, origin, cpu, drag) {
  const c = await phone(b), p = await c.newPage(); await throttled(c, p, { cpu, net: null });
  try {
    await p.goto(origin + '/move-preview.html', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    const box = await p.evaluate(() => { const cv = document.querySelector('#viewer canvas'); if (!cv) return null; const r = cv.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
    if (!box) return { where: 'move-preview.html', fps: null, note: 'no viewer canvas found' };
    const gl = await p.evaluate(() => { try { const g = document.createElement('canvas').getContext('webgl'); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); } catch { return null; } });
    await p.evaluate(() => { window.__fr = 0; window.__go = true; const f = () => { if (!window.__go) return; window.__fr++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const t0 = Date.now();
    if (drag) { await p.mouse.move(box.x - box.w * 0.3, box.y); await p.mouse.down(); let i = 0; while (Date.now() - t0 < 3000) { await p.mouse.move(box.x + Math.sin(i / 10) * box.w * 0.3, box.y + Math.cos(i / 13) * 20, { steps: 2 }); i++; } await p.mouse.up(); }
    else await p.waitForTimeout(3000);
    const secs = (Date.now() - t0) / 1000, frames = await p.evaluate(() => { window.__go = false; return window.__fr; });
    return { where: 'move-preview.html (shared anatomy viewer, js/move-ui.js, made-up squat)', fps: Math.round(frames / secs), seconds: +secs.toFixed(1), cpu: `${cpu}×`, drag, webgl: gl };
  } finally { await c.close(); }
}

(async () => {
  if (H2 && !STARTUP_ONLY) { console.error('H2=1 is for start-up timing: add ONLY=startup'); process.exit(1); }
  const b = await chromium.launch(H2 ? { args: ['--ignore-certificate-errors'] } : {});
  const out = { when: new Date().toISOString(), browser: `chromium ${b.version()}`, conditions: `headless browser emulation, 390×844, CPU 4× slower, ${NET === '4g' ? 'ordinary 4G (60 ms RTT, 9 Mb/s down; figures are a judgement)' : 'slow 4G (150 ms RTT, 1.6 Mb/s down)'}, text files ${RAW ? 'sent uncompressed (RAW=1, as records before 25 Dec 2026)' : 'compressed with gzip as the live site sends them'}, ${H2 ? 'HTTPS and HTTP/2 on one connection, as the live site (the server holds the speed and the delay)' : 'HTTP/1.1 (the live site uses HTTP/2, which waits less between files)'}`, root: ROOT, budget: BUDGET, runs: RUNS, load: { cores: os.cpus().length, atStart: loadNow() } };
  let S;
  if (H2) { const h = await require('../tests/lib/slow-server.cjs').start({ root: ROOT, latencyMs: SLOW4G.latency, kbps: SLOW4G.downloadThroughput * 8 / 1000 }); S = { srv: { close: () => h.close() }, st: { requested: [], swOverride: null }, origin: h.url.replace(/\/$/, '') }; }
  else S = await serve(ROOT);
  try {
    if (process.env.ONLY === 'rotation') { out.rotation = await rotationFps(b, S.origin, 4, true); out.rotationDetail = [await rotationFps(b, S.origin, 1, true), await rotationFps(b, S.origin, 4, false), await rotationFps(b, S.origin, 1, false)]; throw Object.assign(new Error('only rotation'), { only: true }); }
    const store = await signedUp(b, S.origin);

    /* 1. Cold start: Home, Studio and classic. */
    const cold = { studio: [], classic: [] };
    for (let i = 0; i < RUNS; i++) { cold.studio.push(await coldOpen(b, S.origin, store, '?qkTheme=studio')); cold.classic.push(await coldOpen(b, S.origin, store, CLASSIC_Q)); }
    out.coldStart = Object.fromEntries(Object.entries(cold).map(([k, xs]) => [k, { firstActionMs: med(xs.map(x => x.fua)), worstFirstActionMs: worst(xs.map(x => x.fua)), rawFirstActionMs: xs.map(x => x.fua), interactiveMs: med(xs.map(x => x.interactive)), worstInteractiveMs: worst(xs.map(x => x.interactive)), longTaskMs: med(xs.map(x => x.longTaskMs)), screen: xs[0]?.screen, studio: xs[0]?.studio, runs: xs }]));
    /* 1b. A new person's first open: Welcome, with nothing saved and nothing cached. */
    const np = []; for (let i = 0; i < RUNS; i++) np.push(await newPersonOpen(b, S.origin, '?qkTheme=studio'));
    out.newPerson = { welcomeWorksMs: med(np.map(x => x.welcomeWorksMs)), worstWelcomeWorksMs: worst(np.map(x => x.welcomeWorksMs)), rawWelcomeWorksMs: np.map(x => x.welcomeWorksMs),
      tapToQuestionMs: med(np.map(x => x.tapToQuestionMs)), worstTapToQuestionMs: worst(np.map(x => x.tapToQuestionMs)), rawTapToQuestionMs: np.map(x => x.tapToQuestionMs),
      appReadyMs: med(np.map(x => x.appReadyMs)), worstAppReadyMs: worst(np.map(x => x.appReadyMs)), rawAppReadyMs: np.map(x => x.appReadyMs), questionBeforeApp: np.every(x => x.questionBeforeApp), startFile: np[0]?.startFile };
    if (!STARTUP_ONLY) {
    // Classic start-up without throttling, to compare with the earlier ~0.5 s figure (same machine, same method), and the
    // base build when BASE_ROOT is given.
    const plain = []; for (let i = 0; i < RUNS; i++) plain.push(await coldOpen(b, S.origin, store, CLASSIC_Q, { cpu: 1, net: null }));
    out.classicUnthrottled = { firstActionMs: med(plain.map(x => x.fua)), interactiveMs: med(plain.map(x => x.interactive)), runs: plain };
    if (BASE_ROOT) {
      const B = await serve(path.resolve(BASE_ROOT));
      try {
        const bstore = await signedUp(b, B.origin), base = [], baseT = [];
        for (let i = 0; i < RUNS; i++) { base.push(await coldOpen(b, B.origin, bstore, '', { cpu: 1, net: null })); baseT.push(await coldOpen(b, B.origin, bstore, '')); }
        out.classicBase = { root: BASE_ROOT, unthrottled: { firstActionMs: med(base.map(x => x.fua)), interactiveMs: med(base.map(x => x.interactive)) }, throttled: { firstActionMs: med(baseT.map(x => x.fua)), interactiveMs: med(baseT.map(x => x.interactive)) } };
      } finally { B.srv.close(); }
    }

    /* 2. Heavy assets on a Studio cold open (nothing heavy before it is asked for). */
    S.st.requested.length = 0;
    await coldOpen(b, S.origin, store, '?qkTheme=studio', { cpu: 1, net: null });
    const req = [...S.st.requested];
    out.heavyOnStart = { requests: req.length, heavy: req.filter(u => HEAVY.test(u)), studioCss: req.filter(u => /studio/.test(u) && /\.css$/.test(u)) };

    /* 3. Every appendix route in Studio: first useful action after opening it (warm app, throttled). */
    {
      const c = await contextWith(b, store), p = await c.newPage(); await throttled(c, p);
      await p.goto(S.origin + '/?qkTheme=studio', { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => window.__perf?.fua != null, null, { timeout: 60000 });
      out.routes = [];
      for (const id of SCREENS) {
        const r = await p.evaluate(async id => {
          window.__perf.fua = null; const t0 = performance.now();
          window.__shred.tab(id);
          const usable = () => { const sc = document.querySelector('.screen.on'); return sc && sc.id && [...sc.querySelectorAll('button, a[href], input, select, summary')].some(e => !e.closest('[hidden]') && !e.classList.contains('back') && !e.disabled && e.getClientRects().length); };
          const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          await frame(); const firstFrame = performance.now() - t0;
          while (!usable() && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 16));
          return { id, on: document.querySelector('.screen.on')?.id, firstFrameMs: Math.round(firstFrame), firstActionMs: usable() ? Math.round(performance.now() - t0) : null };
        }, id);
        out.routes.push(r);
        await p.waitForTimeout(150);
      }
      /* 4. Tap feedback: the five Studio tab-bar buttons, three times each. */
      await p.evaluate(() => { window.__taps = []; addEventListener('pointerdown', e => { const t = e.timeStamp; requestAnimationFrame(() => requestAnimationFrame(() => window.__taps.push(performance.now() - t))); }, true); window.__perf.events.length = 0; });
      for (let k = 0; k < 3; k++) for (const t of ['train', 'food', 'longevity', 'talk', 'today']) { await p.tap(`.tabs nav [data-tab="${t}"]`).catch(() => p.click(`.tabs nav [data-tab="${t}"]`)); await p.waitForTimeout(350); }
      const taps = await p.evaluate(() => ({ frames: window.__taps.map(Math.round), events: window.__perf.events.filter(e => /pointer|click|touch/.test(e.name)).map(e => Math.round(e.dur)) }));
      out.tapFeedback = { medianMs: med(taps.frames), worstMs: Math.max(...taps.frames), eventTimingWorstMs: taps.events.length ? Math.max(...taps.events) : null, n: taps.frames.length };
      await c.close();
    }

    /* 5. Rotation fps: the shared anatomy viewer, dragged for 3 s at CPU 4× (the budget figure), plus CPU 1× and idle
       (no drag) for context, and the WebGL renderer: headless Chromium draws with software GL, not a phone GPU. */
    out.rotation = await rotationFps(b, S.origin, 4, true);
    out.rotationDetail = [await rotationFps(b, S.origin, 1, true), await rotationFps(b, S.origin, 4, false), await rotationFps(b, S.origin, 1, false)];

    } // !STARTUP_ONLY

    /* 5b. Return visit (20 Dec 2026): the service worker has the app shell, so files come from the phone, not the network.
       Same throttling. Home in both looks, then the routes that missed the budget on a cold network. */
    out.warmStart = { studio: [], classic: [], routes: [] };
    for (const [look, q] of [['studio', '?qkTheme=studio'], ['classic', CLASSIC_Q]]) {
      const c = await contextWith(b, store, { serviceWorkers: 'allow' });
      try {
        const p0 = await c.newPage();
        await p0.goto(S.origin + '/' + q, { waitUntil: 'load', timeout: 90000 });
        await p0.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
        await p0.close();
        for (let i = 0; i < RUNS; i++) {
          const p = await c.newPage(); await throttled(c, p);
          await p.goto(S.origin + '/' + q, { waitUntil: 'load', timeout: 90000 });
          await p.waitForFunction(() => window.__perf?.fua != null, null, { timeout: 60000 });
          const r = await p.evaluate(() => ({ fua: Math.round(window.__perf.fua), sw: !!navigator.serviceWorker.controller }));
          if (!STARTUP_ONLY && look === 'studio' && i === RUNS - 1) for (const id of ['reader', 'perflab', 'talk', 'help']) {
            out.warmStart.routes.push(await p.evaluate(async id => {
              const t0 = performance.now(); window.__shred.tab(id);
              const usable = () => { const sc = document.querySelector('.screen.on'); return sc && [...sc.querySelectorAll('button, a[href], input, select, summary')].some(e => !e.closest('[hidden]') && !e.classList.contains('back') && !e.disabled && e.getClientRects().length); };
              while (!usable() && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 16));
              return { id, firstActionMs: usable() ? Math.round(performance.now() - t0) : null };
            }, id));
            await p.waitForTimeout(150);
          }
          out.warmStart[look].push(r); await p.close();
        }
      } catch (e) { out.warmStart.error = e.message; }
      await c.close();
    }
    out.warmStart.studioMedian = med(out.warmStart.studio.map(x => x.fua)); out.warmStart.classicMedian = med(out.warmStart.classic.map(x => x.fua));
    out.warmStart.studioWorst = worst(out.warmStart.studio.map(x => x.fua)); out.warmStart.classicWorst = worst(out.warmStart.classic.map(x => x.fua));
    out.warmStart.rawStudio = out.warmStart.studio.map(x => x.fua); out.warmStart.rawClassic = out.warmStart.classic.map(x => x.fua);
    out.warmStart.servedByServiceWorker = [...out.warmStart.studio, ...out.warmStart.classic].every(x => x.sw);

    if (!STARTUP_ONLY) {
    /* 6. Service-worker update in both looks (unthrottled: the shell is ~500 files). */
    out.swUpdate = {};
    for (const [look, q] of [['classic', CLASSIC_Q], ['studio', '?qkTheme=studio']]) {
      S.st.swOverride = null;
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
      await c.addInitScript(s => { try { if (!sessionStorage.getItem('__seeded')) { for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } } catch {} }, store);
      const p = await c.newPage();
      try {
        await p.goto(S.origin + '/' + q, { waitUntil: 'load' });
        const first = await p.evaluate(async () => { const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); return { keys: await caches.keys() }; });
        const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), m = src.match(/const CACHE = '([^']+)'/);
        S.st.swOverride = src.replace(m[0], `const CACHE = '${m[1]}-update-check'`);
        const after = await p.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration(); const changed = new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true }));
          await reg.update(); const ok = await Promise.race([changed, new Promise(r => setTimeout(() => r(false), 60000))]);
          await new Promise(r => setTimeout(r, 1500)); return { changed: ok, keys: await caches.keys() };
        });
        await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__shred && document.querySelector('.screen.on'), null, { timeout: 30000 });
        const reopened = await p.evaluate(() => ({ screen: document.querySelector('.screen.on')?.id, studio: document.documentElement.getAttribute('data-qk-theme') === 'studio', coachCss: !!document.querySelector('link[data-st-page="css/studio-coach.css"]') }));
        out.swUpdate[look] = { before: first.keys, after: after.keys, controllerChanged: after.changed, oldCacheGone: !after.keys.includes(m[1]) && after.keys.includes(`${m[1]}-update-check`), reopened, ok: after.changed && !after.keys.includes(m[1]) && !!reopened.screen && reopened.studio === (look === 'studio') };
      } catch (e) { out.swUpdate[look] = { ok: false, error: e.message }; }
      await c.close();
    }
    S.st.swOverride = null;

    /* Verdicts against the budgets (emulation numbers). */
    const routesOver = out.routes.filter(r => r.firstActionMs == null || r.firstActionMs > BUDGET.firstActionMs);
    out.verdict = {
      coldStartStudio: out.coldStart.studio.firstActionMs <= BUDGET.firstActionMs,
      returnVisitStudio: out.warmStart.studioMedian != null && out.warmStart.studioMedian <= BUDGET.firstActionMs,
      routesWithinBudget: `${out.routes.length - routesOver.length}/${out.routes.length}`, routesOver: routesOver.map(r => `${r.id}: ${r.firstActionMs ?? 'no usable control'}`),
      tap: out.tapFeedback.worstMs <= BUDGET.tapMs && (out.tapFeedback.eventTimingWorstMs == null || out.tapFeedback.eventTimingWorstMs <= BUDGET.tapMs),
      rotation: out.rotation.fps != null && out.rotation.fps >= BUDGET.fps,
      heavyDeferred: out.heavyOnStart.heavy.length === 0,
      swUpdate: Object.values(out.swUpdate).every(x => x.ok),
    };
    } // !STARTUP_ONLY
  } catch (e) { if (!e.only) out.error = e.stack; }
  finally { S.srv.close(); await b.close(); }
  out.load.atEnd = loadNow();
  const txt = JSON.stringify(out, null, 2);
  if (OUT) fs.writeFileSync(OUT, txt);
  console.log(txt);
  process.exit(out.error ? 1 : 0);
})();
