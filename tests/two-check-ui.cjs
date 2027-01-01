// The second check of a joint, camera and phone on the limb (js/two-check.js), in the real app. 31 Dec 2026.
// Run: node tests/two-check-ui.cjs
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
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // Short sign-up (2026-12-12): focus first, no posture/activity/food/mind/bloods steps; the name is on the plan screen.
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Shoulder', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 50; });
    if (await p.$('#areaChips [data-area=Shoulder]')) await tap('#areaChips [data-area=Shoulder]');
    await tap('#condList [data-cond=frozenShoulder]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);
    await p.evaluate(() => { window.__shred.S.rehab.active.injured = 'R'; window.__shred.renderRehab(); });

    const phone = async (thigh, shin) => { // the phone flat on the thigh, then on the shin, three times
      await p.evaluate(() => { if (window.DeviceMotionEvent) DeviceMotionEvent.requestPermission = async () => 'granted'; }); await p.click('#snGo');
      await p.evaluate(async ([thigh, shin]) => {
        const g = 9.81, r = d => d * Math.PI / 180, wait = ms => new Promise(res => setTimeout(res, ms));
        const motion = init => { try { return new DeviceMotionEvent('devicemotion', init); } catch { return Object.assign(new Event('devicemotion'), init); } };
        const emit = async (deg, ms, wobble = 0) => { const end = performance.now() + ms; let i = 0; while (performance.now() < end) { const d = deg + (wobble ? Math.sin(i++) * wobble : 0); window.dispatchEvent(motion({ accelerationIncludingGravity: { x: 0, y: g * Math.cos(r(d)), z: g * Math.sin(r(d)) } })); await wait(30); } };
        for (let t = 0; t < 3; t++) { await emit(thigh, 2300); await emit(40, 400, 40); await emit(shin, 2300); await emit(40, 400, 40); }
      }, [thigh, shin]);
      await p.waitForTimeout(500);
    };
    // 31 Dec 2026: stage 1 (phase 0), because its checks hold the knee-bend goal (120°). It was phase 1, which has no
    // range goal at all. The plan began 3 days ago: readings from before a plan began are rightly not counted.
    // The camera reading is put in as saved one minute ago: this test has no person to film.
    const start = value => p.evaluate(value => { const a = window.__shred.S.rehab.active; a.cond = 'aclNonOp'; a.phase = 0; a.startedAt = a.phaseStartedAt = a.evidenceFrom = Date.now() - 3 * 864e5; a.injured = 'L'; a.tests = value == null ? [] : [{ test: 'kneeFlexion', side: 'L', value, method: 'camera', at: Date.now() - 6e4, quality: 90 }]; window.__shred.renderRehab(); }, value);
    const run = async value => { if (await p.$('#rdDone')) await tap('#rdDone'); await start(value); await p.evaluate(() => document.querySelector('#rehabActive [data-romtest=kneeFlexion]').click()); await p.waitForTimeout(150); await p.click('#romSensor'); await phone(100, 0); };
    const txt = async sel => (await p.$(sel)) ? (await p.textContent(sel)).trim() : null;

    await run(103);
    check('TC-1 close readings: the result says they are close, with both numbers, and asks for nothing more', /^The two checks are close: camera 103°, phone (99|100|101)(\.\d)?°\.$/.test(await txt('#twoCheckMsg') || '') && !(await p.$('#rdTwo')), await txt('#rsheetBody'));
    await run(130);
    check('TC-2 readings 30° apart: it says so and offers both again', /^The two checks are (29|30|31)(\.\d)?° apart: camera 130°, phone (99|100|101)(\.\d)?°\. Do both again\.$/.test(await txt('#twoCheckMsg') || '') && await txt('#rdTwo') === 'Do both again', await txt('#rsheetBody'));
    check('TC-2 the programme log keeps the line', /° apart: camera 130°/.test(await txt('#rehabActive') || ''));
    check('TC-2 the phase check says why it is not met', /disagree: do both again/.test(await txt('#rehabActive') || ''));
    await tap('#rdTwo');
    check('TC-2 "Do both again" starts with the camera, not the phone', !(await p.$('#snGo')) && await p.isVisible('#rsheetBody [data-side=go]'), await txt('#rsheetBody'));
    await run(null);
    check('TC-3 a phone reading alone: the camera is offered as the second check, for the same side', await txt('#twoCheckMsg') === null && await txt('#rdTwo') === 'Check again with the camera', await txt('#rsheetBody'));
    await tap('#rdTwo');
    check('TC-3 the camera sheet opens with the left side already chosen and no phone button', !(await p.$('#romSensor')) && await p.isVisible('#rsheetBody [data-side=go]') && await p.evaluate(() => { const on = document.querySelector('#rsheetBody [aria-pressed=true], #rsheetBody .on, #rsheetBody input:checked'); return /Left/.test(on?.textContent || on?.closest('label')?.textContent || ''); }), await txt('#rsheetBody'));
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); check('TC-4 nothing runs off a 390 px screen', !wide);
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'two-check-ui: all pass'); process.exit(fails ? 1 : 0);
})();
