// Performance Lab, coach first, in a real browser with a mocked server result:
// athlete agrees → films → "Sent to your coach for review" (no report shown) → the coach dashboard shows the full
// report and the app's draft (findings, drills, why lines) → light edit (swap and remove a drill) → Approve & send →
// the athlete sees only the approved findings and programme. Nothing reaches the athlete before approval.
// Run: node tests/perflab-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
// 23 Dec 2026 (build 2, backend), deliberate: the pretend 3D server's address changed from srv.test to srv-test.modal.run.
// index.html now has a Content-Security-Policy and the app may only send to hosts it lists; a made-up host outside the
// list is refused by the browser before the test's stand-in can answer. Nothing else in this file changed.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const P = await import('../js/perflab.js');
  // Known problems: left knee bends 14° less than the right; left knee moves in 14° at the bottom.
  const RESULT = P.sampleResult('squat', { kneeL: 86, kneeR: 100, hipAddL: 20 });
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 1100, height: 900 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const calls = []; let polls = 0;
  await c.route('https://srv-test.modal.run/**', r => {
    const req = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS' };
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    calls.push({ method: req.method(), url: req.url() });
    if (req.method() === 'POST') return r.fulfill({ status: 202, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'job1', status: 'queued' }) });
    if (req.method() === 'DELETE') return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: '{}' });
    polls++;
    return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(polls < 2 ? { id: 'job1', status: 'running', progress: 0.5 } : { id: 'job1', status: 'done', progress: 1, result: RESULT }) });
  });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const flag = () => p.evaluate(async () => { const m = await import('/js/server3d.js'); m.SERVER3D_CONFIG.feature = true; m.SERVER3D_CONFIG.endpoint = 'https://srv-test.modal.run/body3d/jobs'; m.SERVER3D_CONFIG.pollMs = 50; });
  const openPerf = async () => {
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200);
    await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
    await p.click('#train [data-go=perflab]'); await p.waitForSelector('#perfRoot .card', { timeout: 8000 });
  };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.age = 30; S.profile.ageSetAt = Date.now(); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(700);
    await flag();
    await openPerf();
    check('adult: consent asked first, nothing sent', await p.isVisible('#pfAgree') && /deleted straight away/.test(await p.textContent('#perfRoot')) && calls.length === 0);
    await p.click('#pfAgree'); await p.waitForSelector('#pfSend');
    await p.setInputFiles('#pfFile', { name: 'side.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(4096) });
    await p.click('#pfSend');
    await p.waitForSelector('#pfWaiting', { timeout: 15000 });
    const athleteText = await p.textContent('#perfRoot');
    // 23 Dec 2026, deliberate (audit 02 finding 6): this athlete is not signed in to a club, so the test is kept on this
    // phone and no coach receives it. The screen now says so instead of "Sent to your coach for review".
    check('not in a club: says saved on this phone, never "sent"', /Saved on this phone\. It has not been sent to a coach/.test(athleteText) && !/Sent to your coach/.test(athleteText), athleteText);
    check('athlete sees no report, numbers, findings or drills before approval', !/Knee bend|Bulgarian|bent about|Why|rule:/i.test(athleteText), athleteText);
    check('upload went to the server, polled, then deleted there', calls.some(x => x.method === 'POST' && /preset=squat/.test(x.url)) && calls.some(x => x.method === 'DELETE'));
    const before = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_perflab_v1')));
    check('stored: test waiting for review with a draft; no release for the athlete yet', before.tests.some(t => t.athleteId === 'ath-me' && t.status === 'review' && t.draft.findings.length >= 3) && !before.releases.some(r => r.athleteId === 'ath-me'));
    check('no video kept by the app', !JSON.stringify(before).includes('side.mp4') && (await p.inputValue('#pfFile').catch(() => '')) === '');

    // Coach dashboard (demo mode, same device).
    await p.goto('https://shred.local/coach.html');
    await p.waitForSelector('#pfCoachRoot [data-pf-ath="ath-me"]', { timeout: 10000 });
    await p.click('#pfCoachRoot [data-pf-ath="ath-me"]');
    await p.waitForSelector('#pfDraft');
    const draft = await p.textContent('#pfDraft'), texts = await p.$$eval('#pfDraft textarea', a => a.map(x => x.value));
    check('coach sees the draft written by the app: knee difference first', /left knee bent about 14° less than your right/.test(texts[0]), texts.join(' | '));
    check('draft includes the left knee moving in, with its drills', texts.some(t => /left knee moved in/.test(t)) && /Banded Lateral Walk/.test(draft) && /Bulgarian Split Squat/.test(draft), draft);
    check('why line shows the triggering numbers', /left about 86°, right about 100°/.test(draft));
    check('full report: rows, left/right and curves', /Knee bend, left/.test(await p.textContent('#pfReport')) && await p.isVisible('#pfReport svg') && /Left \/ right/i.test(await p.textContent('#pfReport')));
    check('retest date filled in', /^\d{4}-\d{2}-\d{2}$/.test(await p.inputValue('#pfRetest')));
    check('Approve & send is the main button', (await p.getAttribute('#pfApprove', 'class')).includes('cta'));
    // Light edits: swap the first drill, remove one from the knee-in finding.
    await p.selectOption('[data-pf-swap="0:0"]', 'xDumbbellSplitSquat');
    const rmCount = await p.$$eval('[data-pf-rm^="1:"]', a => a.length);
    await p.click('[data-pf-rm="1:2"]');
    check('swap and remove applied in the draft', /Dumbbell Split Squat/.test(await p.textContent('#pfDraft')) && (await p.$$eval('[data-pf-rm^="1:"]', a => a.length)) === rmCount - 1);
    const pre = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_perflab_v1')).releases.some(r => r.athleteId === 'ath-me'));
    check('still nothing sent before Approve & send', !pre);
    await p.click('#pfApprove');
    await p.waitForSelector('#pfSent');
    check('after approval: shown as sent', /Sent to the athlete/.test(await p.textContent('#pfSent')));

    // Back to the athlete.
    await p.goto('https://shred.local/'); await p.waitForTimeout(700);
    await openPerf();
    await p.waitForSelector('.pf-report');
    const rep = await p.textContent('#pfReports');
    check('athlete sees the approved findings and programme', /left knee bent about 14° less/.test(rep) && /Dumbbell Split Squat/.test(rep) && /3 × /.test(rep) && /Retest around/.test(rep), rep);
    check('athlete sees no why lines, rule thresholds, flags or raw report', !/rule:|Why|Worth checking|Knee bend, left/.test(rep), rep);
    check('nothing waiting any more', !(await p.isVisible('#pfWaiting')));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('suite ran', false, e.stack); }
  await b.close();
  console.log(`\n${count - fails}/${count} Performance Lab UI checks passed`);
  process.exit(fails ? 1 : 0);
})();
