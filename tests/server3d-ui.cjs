// Server 3D analysis card in the 3D Lab, in a real browser: hidden while the feature flag is off; adults only;
// consent before anything is sent; upload → polling → result with the engine name. The server is faked by routing.
// Run: node tests/server3d-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
// 23 Dec 2026 (build 2, backend), deliberate: the pretend 3D server's address changed from srv.test to srv-test.modal.run.
// index.html now has a Content-Security-Policy and the app may only send to hosts it lists; a made-up host outside the
// list is refused by the browser before the test's stand-in can answer. Nothing else in this file changed.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
const RESULT = { engine: { name: 'SAM 3D Body + OpenSim (server)' }, summary: { preset: 'Squat / landing', key: { label: 'Deepest point' }, rows: [{ k: 'kneeL', name: 'Knee bend, left', min: 1, max: 98, range: 97, at: 97.6 }], flags: [], notes: ['Estimate from one camera, processed on the app’s server.'] } };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const calls = []; let polls = 0;
  await c.route('https://srv-test.modal.run/**', r => {
    const req = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS' };
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    calls.push({ method: req.method(), url: req.url(), size: (req.postDataBuffer() || Buffer.alloc(0)).length });
    if (req.method() === 'POST') return r.fulfill({ status: 202, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'f'.repeat(32), status: 'queued' }) });
    if (req.method() === 'DELETE') return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: '{}' });
    polls++;
    return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(polls < 2 ? { id: 'x', status: 'running', progress: 0.4 } : { id: 'x', status: 'done', progress: 1, result: RESULT }) });
  });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const setAge = async age => { await p.evaluate(a => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.age = a; S.profile.ageSetAt = Date.now(); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, age); await p.reload(); await p.waitForTimeout(700); };
  const openLab = async () => {
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200);
    await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
    await p.click('#train .train-tools [data-go=lab]'); await p.waitForTimeout(300);
  };
  const flag = on => p.evaluate(async on => { const m = await import('/js/server3d.js'); m.SERVER3D_CONFIG.feature = on; m.SERVER3D_CONFIG.endpoint = on ? 'https://srv-test.modal.run/body3d/jobs' : ''; m.SERVER3D_CONFIG.pollMs = 50; }, on);
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await setAge(30);
    await openLab();
    await p.click('#labDemo'); await p.waitForTimeout(900);
    check('flag off (default): lab result shown, no server card', await p.isVisible('#labResult') && !(await p.isVisible('#labServer3d')));

    await flag(true);
    await p.click('#labDemo'); await p.waitForTimeout(900);
    const consent = await p.textContent('#labServer3d');
    check('flag on, adult: consent asked first, with the upload/process/delete line', await p.isVisible('#s3dAgree') && /uploaded to the app's server, processed and deleted/.test(consent) && !(await p.isVisible('#s3dGo')), consent);
    check('nothing sent before consent', calls.length === 0);
    await p.click('#s3dAgree'); await p.waitForTimeout(200);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).labServer3d);
    check('consent saved with time and wording version', saved?.on === true && saved.consentAt > 0 && saved.consentVersion === 1, JSON.stringify(saved));
    check('demo has no video: asks for a side-on video', /Add a side-on video/.test(await p.textContent('#labServer3d')) && !(await p.isVisible('#s3dGo')));

    // A real analysis path: give the card a side-on video file (bytes only; the server is faked).
    await p.evaluate(async () => {
      const ui = await import('/js/server3d-ui.js');
      const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
      window.__s3dCtx = { S, persist: () => localStorage.setItem('shred_qk_v1', JSON.stringify(window.__s3dCtx.S)), cloud: () => ({ session: { access_token: 'tok-123' } }) };
      ui.offerServer3D(window.__s3dCtx, { file: new File([new Uint8Array(2048)], 'side.mp4', { type: 'video/mp4' }), preset: 'squat', heightCm: 178, athlete: 'Test', arm: 'R' });
    });
    check('with a side video: the analyse button shows', await p.isVisible('#s3dGo'));
    await p.click('#s3dGo');
    await p.waitForFunction(() => /Engine:/.test(document.querySelector('#s3dOut')?.textContent || ''), null, { timeout: 15000 });
    const out = await p.textContent('#s3dOut');
    check('result shown with the engine name and "about" angles', /SAM 3D Body \+ OpenSim \(server\)/.test(out) && /about 98°/.test(out), out);
    const post = calls.find(x => x.method === 'POST');
    check('upload went to the configured endpoint with the video and options', post && post.url.startsWith('https://srv-test.modal.run/body3d/jobs?') && /preset=squat/.test(post.url) && post.size === 2048, JSON.stringify(calls));
    check('polled, then the result was deleted from the server', calls.some(x => x.method === 'GET') && calls.some(x => x.method === 'DELETE'));
    check('history keeps the summary with the engine, no video', await p.evaluate(() => { const h = window.__s3dCtx.S.lab.at(-1); return h.engine === 'SAM 3D Body + OpenSim (server)' && h.rows[0].k === 'kneeL' && !('series' in h); }));

    // Under-18: never offered, even with the flag on and earlier consent.
    await setAge(16); await flag(true); await openLab();
    await p.click('#labDemo'); await p.waitForTimeout(900);
    check('under-18: no server card even with the flag on and consent saved', !(await p.isVisible('#labServer3d')));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('suite ran', false, e.stack); }
  await b.close();
  console.log(`\n${count - fails}/${count} server 3D UI checks passed`);
  process.exit(fails ? 1 : 0);
})();
