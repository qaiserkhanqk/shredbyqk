// Physio sharing, exports and clinician identity in the real app and on the coach dashboard (comparison doc
// 2026-12-06, Part 1 gaps #6, #3, #1). Run: node tests/rehab-share-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    // Sharing needs the server, so this test runs with a configured (fake, unreachable) cloud: with none, the card is hidden
    // (comparison doc 2026-12-06 fix #14; tests/rehab-reminders-ui.cjs checks that side).
    await c.route('https://shred.local/js/cloud-config.js', r => /coach\.html/.test(r.request().frame()?.url() || '') ? serve(r) : r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript' },
      body: fs.readFileSync(path.join(ROOT, 'js/cloud-config.js'), 'utf8').replace("url: ''", "url: 'https://cloud.invalid'").replace("anonKey: ''", "anonKey: 'test'") }));
    await c.route('https://cloud.invalid/**', r => r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch {} }); // downloads, not the share sheet
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // Short sign-up (2026-12-12): focus first, no posture/activity/food/mind/bloods steps; the name is on the plan screen.
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    await tap('#condList [data-cond=mcl]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);

    // Gap #6, patient side: consent in words, then logged.
    check('the physio view starts not shared', /Not shared/.test(await p.textContent('#shareCard')));
    await tap('#shareBtn');
    const consent = await p.textContent('#rsheetBody');
    check('the consent sheet says who sees what, where it is stored, and that it can be stopped', /coach or physio you joined/.test(consent) && /every measurement/.test(consent) && /server/.test(consent) && /stop at any time/.test(consent));
    await tap('#shYes'); await p.waitForTimeout(200);
    check('sharing is on and the consent is in the programme log', /Shared with your coach or physio since/.test(await p.textContent('#shareCard')) && /agreed to share/.test(await p.textContent('#rehabActive')));

    // Gap #3: clinician mode asks no licence number, and the report never presents the clinician as verified.
    await tap('#clinicianBtn');
    check('PH-7 clinician set-up asks no licence number', !(await p.$('#cLic')));
    await p.fill('#cName', 'Dr Test'); await p.fill('#cPin', '4321'); await p.fill('#cPin2', '4321'); await tap('#cSave'); await p.waitForTimeout(1500);
    await p.selectOption('#clRomT', 'kneeFlexion'); await p.fill('#clRomV', '118'); await tap('#clRomSave'); await p.waitForTimeout(300);
    await tap('#clDone');
    await tap('#shareReport'); await p.waitForTimeout(300);
    check('PH-7 the report lists the clinician as not verified', /Dr Test, Physiotherapist \(entered in clinician mode, not verified by the app\)/.test(await p.textContent('#rsheetBody')));
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click('#rpCsv')]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    check('the patient exports CSV with the clinician\'s reading and how it was taken', /^at,type,item,side,value,method,by,detail/.test(csv) && /measurement,kneeFlexion,L,118,clinician,Dr Test/.test(csv) && /^shred-rehab-mcl-/.test(dl.suggestedFilename()));
    const [dj] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click('#rpJson')]);
    const json = JSON.parse(fs.readFileSync(await dj.path(), 'utf8'));
    check('the JSON export holds the whole record', json.v === 1 && json.cond === 'mcl' && json.tests.length >= 1 && json.log.length >= 2);

    // Gap #1: the accuracy-study CSV from clinician mode.
    await p.evaluate(() => { const a = window.__shred.S.rehab.active; (a.validation ||= []).push({ at: Date.now(), test: 'kneeFlexion', side: 'L', method: 'camera', app: 120, ref: 118, role: 'Physiotherapist' }); });
    await p.evaluate(() => document.querySelector('#rsheetClose, [data-close]')?.click());
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.evaluate(() => window.__shred.renderRehab());
    await tap('#clinicianBtn'); await p.fill('#cPin', '4321'); await tap('#cOpen'); await p.waitForTimeout(1200);
    const [da] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click('#clValCsv')]);
    check('clinician mode exports the app-vs-goniometer pairs for the accuracy study', /pair1,kneeFlexion_camera,120,118/.test(fs.readFileSync(await da.path(), 'utf8')));
    await tap('#clDone');

    // Gap #6, coach side (demo: this phone's own shared programme).
    const cp = await c.newPage(); cp.on('pageerror', e => errs.push('coach: ' + e.message));
    await cp.setViewportSize({ width: 1200, height: 900 });
    await cp.goto('https://shred.local/coach.html'); await cp.waitForTimeout(1200);
    await cp.click('[data-client="this-phone"]'); await cp.waitForTimeout(300);
    const box = await cp.textContent('#cdDetail');
    check('PH-6 the coach dashboard shows the shared programme, its phase and how each reading was taken', /Rehab · shared by the client since/.test(box) && /phase 1 of/.test(box) && /clinician goniometer/.test(box));
    check('it lists the clinician as not verified and says it is read-only', /not verified by the app/.test(box) && /Read-only/.test(box));
    const [dc] = await Promise.all([cp.waitForEvent('download', { timeout: 5000 }), cp.click('[data-rhexport=csv]')]);
    check('the coach exports the record as CSV', /measurement,kneeFlexion,L,118,clinician,Dr Test/.test(fs.readFileSync(await dc.path(), 'utf8')));

    // Stopping sharing removes it from the coach's view.
    await p.bringToFront(); await tap('#shareBtn'); await tap('#shYes'); await p.waitForTimeout(200);
    check('stopping is logged and queued for deletion on the server', /stopped sharing/.test(await p.textContent('#rehabActive')) && (await p.evaluate(() => window.__shred.S.rehab.unshare.length)) === 1);
    await cp.reload(); await cp.waitForTimeout(1200); await cp.click('[data-client="this-phone"]'); await cp.waitForTimeout(300);
    check('the coach no longer sees it', !/Rehab · shared/.test(await cp.textContent('#cdDetail')));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-share-ui: all pass'); process.exit(fails ? 1 : 0);
})();
