// Movement-brief screens inside the real app (15 Dec 2026), each with its switch ON (per-device override), and the
// same paths with switches OFF showing nothing new:
//  1. anatomyViewer: a demo set keeps its skeleton frames in memory only; "Watch replay" on the set summary opens the
//     replay; leaving the summary drops the frames; nothing is written to storage.
//  2. rehabResults: a knee movement check with every step skipped shows "What could we check?" first, Try again
//     re-runs that step, then "See my plan" opens the usual plan.
//  3. athleteReceipt: Performance Lab shows "Your coach is reviewing your assessment." until the coach approves on
//     coach.html, then a plain-words receipt with no degrees.
// Synthetic data only. Run: node tests/move-app.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const FLAGS = on => JSON.stringify({ anatomyViewer: on, rehabResults: on, athleteReceipt: on });

async function context(b, on) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', serve);
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(f => { try { localStorage.setItem('qk_demo', '1'); localStorage.setItem('shred_move_flags_v1', f); } catch {} }, FLAGS(on));
  return c;
}
const answer = async p => { for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; const id = await rows[i].getAttribute('data-i'); await (await rows[i].$(id === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); } };

async function run(b, on) {
  const tag = on ? 'ON' : 'OFF', c = await context(b, on), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(500);
  await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__shred.S.profile.age = 30; window.__shred.S.profile.ageSetAt = Date.now(); });

  // 1. Replay from the real set summary (demo lifter through the real rep engine).
  const webgl = await p.evaluate(() => { const cv = document.createElement('canvas'); return !!(cv.getContext('webgl2') || cv.getContext('webgl')); });
  await p.evaluate(() => window.__shred.openSetup('squat')); await p.waitForTimeout(300);
  if (!(await p.isVisible('#startDemo'))) { await p.evaluate(() => window.__shred.openSetup('hipThrust')); await p.waitForTimeout(300); }
  await p.click('#startDemo');
  await p.waitForSelector('#summary:not([hidden])', { timeout: 60000 });
  const box = await p.isVisible('#sReplayBox');
  if (!on) check(`${tag}: set summary shows no replay button`, !box);
  else {
    check(`${tag}: set summary offers "Watch replay"`, box && /Watch replay/.test(await p.textContent('#sReplayBtn')), webgl ? '' : 'no WebGL');
    check(`${tag}: frames kept in memory only, none in storage`, await p.evaluate(() => !Object.keys(localStorage).some(k => /"px"|visibility/.test(localStorage.getItem(k) || ''))));
    await p.click('#sReplayBtn'); await p.waitForSelector('#sReplay .mv-canvas', { timeout: 8000 });
    check(`${tag}: replay opens with the recorded view label`, /Recorded view/.test(await p.textContent('#sReplay .mv-label')));
    const three = !!(await p.$('#sReplay .mv-canvas3d'));
    console.log(`info ${tag}: replay drew ${three ? 'the anatomical 3D skeleton' : 'the 2D skeleton (no WebGL2)'}`);
    check(`${tag}: 3D replay carries the BodyParts3D credit`, !three || /BodyParts3D, © The Database Center for Life Science/.test(await p.textContent('#sReplay .mv-note')));
    // The replay auto-plays; go back to the start (scrubbing pauses it) so one frame step is checked, not playback time.
    await p.$eval('#sReplay [data-act="scrub"]', el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.click('#sReplay [data-act="fwd"]');
    const tStep = await p.textContent('#sReplay .mv-time');
    check(`${tag}: replay steps through the set's own frames`, /0\.\d\d s/.test(tStep) && tStep !== '0.00 s', tStep);
    await p.click('#doneBtn'); await p.waitForTimeout(200);
    check(`${tag}: leaving the summary drops the replay`, !(await p.isVisible('#sReplayBox')) && (await p.$$('#sReplay .mv-canvas')).length === 0);
  }
  if (await p.isVisible('#summary')) { await p.click('#doneBtn').catch(() => {}); await p.waitForTimeout(200); }

  // 2. Rehab movement check, every step skipped.
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200);
  await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
  await p.click('#train [data-go=rehab]').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-area=Knee]'); await p.click('[data-screen=Knee]'); await p.waitForTimeout(200);
  await answer(p); await p.click('#safetyGo'); await p.click('#seePlan'); await p.waitForTimeout(200);
  await p.click('#scrPain'); for (let i = 0; i < 4; i++) { await p.click('#scrCant'); await p.waitForTimeout(80); }
  await p.waitForTimeout(400);
  const sheet = await p.textContent('#rsheetBody');
  if (!on) check(`${tag}: rehab check goes straight to the plan`, /Step 4 of 4/.test(sheet) && !/What could we check\?/.test(sheet));
  else {
    check(`${tag}: rehab results page first, three questions`, /What could we check\?/.test(sheet) && /What's my next step\?/.test(sheet) && /When do I check again\?/.test(sheet), sheet);
    check(`${tag}: skipped steps say Not checked with the reason`, /Not checked\. Too painful to do today\./.test(sheet) && /Not checked\. You couldn’t get into position\./.test(sheet));
    check(`${tag}: next check named as the weekly check-in`, /at your weekly check-in/.test(sheet));
    check(`${tag}: no diagnosis words`, !/ACL|meniscus|tear|diagnos/i.test(sheet));
    await p.click('#rsheetBody [data-retry]'); await p.waitForTimeout(200);
    check(`${tag}: Try again re-opens that test`, /Knee bend · left/.test(await p.textContent('#rsheetBody')), await p.textContent('#rsheetBody'));
    await p.click('#scrCant'); await p.waitForTimeout(300);
    check(`${tag}: after the retry the results page returns`, /What could we check\?/.test(await p.textContent('#rsheetBody')));
    await p.click('#rsheetBody [data-skip]');
    check(`${tag}: Skip this check hides its buttons`, (await p.$$eval('#rsheetBody li', ls => ls[0].querySelectorAll('button:not([hidden])').length)) === 0);
    await p.click('#rrPlan'); await p.waitForTimeout(300);
    check(`${tag}: See my plan opens the usual plan`, /Step 4 of 4/.test(await p.textContent('#rsheetBody')) && await p.isVisible('#startPlan'));
  }
  await p.evaluate(() => document.querySelector('#rsheetBack')?.click()); await p.waitForTimeout(150);

  // 3. Athlete receipt in Performance Lab.
  await p.evaluate(() => { document.getElementById('rsheet').hidden = true; });
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200);
  await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
  await p.click('#train [data-go=perflab]'); await p.waitForSelector('#perfRoot .card', { timeout: 8000 });
  if (await p.isVisible('#pfAgree')) { await p.click('#pfAgree'); await p.waitForTimeout(300); }
  await p.click('#pfSample'); await p.waitForSelector('#pfWaiting', { timeout: 15000 });
  const before = (await p.textContent('#perfRoot')) || '';
  if (!on) check(`${tag}: no receipt card`, !(await p.$('#pfReceipt')));
  else check(`${tag}: before approval the receipt says only that the coach is reviewing`, /Your coach is reviewing your assessment\./.test(await p.textContent('#pfReceipt')) && !/Your assessment</.test(await p.innerHTML('#pfReceipt')), before);
  // The coach approves on coach.html (same device, demo club).
  await p.goto('https://shred.local/coach.html');
  await p.waitForSelector('#pfCoachRoot [data-pf-ath="ath-me"]', { timeout: 10000 });
  await p.click('#pfCoachRoot [data-pf-ath="ath-me"]'); await p.waitForSelector('#pfApprove');
  await p.click('#pfApprove'); await p.waitForSelector('#pfSent', { timeout: 8000 });
  await p.goto('https://shred.local/'); await p.waitForTimeout(600);
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200);
  await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
  await p.click('#train [data-go=perflab]'); await p.waitForSelector('#perfRoot .card', { timeout: 8000 });
  if (!on) check(`${tag}: still no receipt card after approval`, !(await p.$('#pfReceipt')));
  else {
    const r = (await p.textContent('#pfReceipt')) || '';
    check(`${tag}: after approval a receipt with the athlete's lines`, /Your assessment/.test(r) && (await p.$$('#pfReceipt .mv-list li')).length >= 1, r);
    check(`${tag}: receipt shows no degrees`, !/\d\s*°|degrees/.test(r), r);
    check(`${tag}: receipt gives the next check date`, /Next check:/.test(r), r);
    check(`${tag}: reviewing line gone once nothing waits`, !/coach is reviewing/.test(r));
  }
  check(`${tag}: no page errors`, errs.length === 0, errs.slice(0, 3).join(' | '));
  await c.close();
}

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); // software WebGL2 for the 3D replay
  // 27 Dec 2026: software 3D takes 10 to 30 s to start on this browser's first page (the same on version 338); start it once
  // here, so that the app's own page load keeps its normal limit.
  { const w = await b.newPage(); w.setDefaultTimeout(120000); await w.setContent('<canvas></canvas>'); await w.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl2'); if (g) { g.clear(g.COLOR_BUFFER_BIT); g.finish(); } }); await w.close(); }
  try { await run(b, true); await run(b, false); }
  catch (e) { fails++; console.log('FAIL crashed:', e.message); }
  finally { await b.close(); }
  console.log(fails ? `${fails} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})();
