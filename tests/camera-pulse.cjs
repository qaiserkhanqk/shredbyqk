// Checks the whole camera path in a real browser: fake camera video (tools/make-pulse-video.py) → app → result.
// Usage: node tests/camera-pulse.cjs [VIDEO.y4m] [hr|hrv] [SCREENSHOT.png]   (Chromium only; part of npm run test:e2e)
// With no video it makes its own, 72 beats a minute. 27 Dec 2026: it used to print "NO RESULT" and still exit as a success;
// a missing reading, a rate more than 3 from the video's, or a page error now fails (3: [J], the readings seen were 71 to 73).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const { signUp } = require('./lib/signup.cjs'), { pulseVideo } = require('./lib/pulse-video.cjs');
const ROOT = path.resolve(__dirname, '..'), MODE = process.argv[3] || 'hr', { file: VID, bpm: TRUE_BPM } = MODE === 'hrv' ? pulseVideo(process.argv[2], 80, 60) : pulseVideo(process.argv[2]); // the app gives an HRV only from 60 frames a second
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VID}`] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': T[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://shred.local/'); await signUp(p, { goal: 'lose', name: 'T', short: true }); /* 27 Dec 2026, deliberate: the app opens on the short sign-up (on since 20 Dec), so the helper walks that one; no check changed. */ /* complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper */
  await p.click('.tabs [data-tab=longevity]'); await p.click('#longevity [data-go=vitals]');
  await p.click(MODE === 'hrv' ? '#vHrv' : '#vHr');
  const ok = await p.waitForSelector('#mResult:not([hidden])', { timeout: MODE === 'hrv' ? 90000 : 40000 }).then(() => true).catch(() => false);
  const st = await p.evaluate(() => { const s = window.__shredLastPulse || []; const dt = s.slice(1).map((x, i) => (x.t - s[i].t) * 1000); const dup = s.slice(1).filter((x, i) => x.v === s[i].v).length; dt.sort((a, b) => a - b); return { n: s.length, fps: (s.length / ((s.at(-1)?.t - s[0]?.t) || 1)).toFixed(1), dtMin: dt[0]?.toFixed(1), dtMed: dt[dt.length >> 1]?.toFixed(1), dtMax: dt.at(-1)?.toFixed(1), dup }; }); console.log(JSON.stringify(st)); if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(await p.evaluate(() => window.__shredLastPulse)));
  const value = ok ? (await p.textContent('#mValue')).trim() : '', n = parseFloat(value);
  check(`${MODE}: the reading ends with a result`, ok && n > 0 && (MODE === 'hrv' ? /ms/ : /bpm/).test(value), value ? `${value}. ${(await p.textContent('#mWhat')).trim().slice(0, 220)}` : 'NO RESULT: ' + await p.textContent('#mStatus'));
  if (MODE === 'hr' && TRUE_BPM) check('hr: the number is the video\'s true rate', Math.abs(n - TRUE_BPM) <= 3, `${value}, true ${TRUE_BPM}`);
  check('no page errors', !errs.length, errs.join(' | '));
  if (process.argv[4]) await p.screenshot({ path: process.argv[4] });
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
