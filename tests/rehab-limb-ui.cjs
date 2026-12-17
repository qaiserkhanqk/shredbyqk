// Phone-on-limb shoulder rotation in the real app, with a faked motion sensor (comparison doc 2026-12-06, gap #9).
// Run: node tests/rehab-limb-ui.cjs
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

    check('LB-1 frozen shoulder lists shoulder turn out and turn in', /Shoulder turn out/.test(await p.textContent('#rehabActive')) && /Shoulder turn in/.test(await p.textContent('#rehabActive')));
    await tap('#rehabActive [data-romtest=shoulderER]');
    const sheet = await p.textContent('#rsheetBody');
    check('LB-1 it offers the phone on the forearm, and no camera or video upload', await p.isVisible('#romSensor') && /phone on your forearm/.test(sheet) && !(await p.$('#rsheetBody [data-side]')) && !(await p.$('#romFile')) && /camera can't see this movement/.test(sheet));
    await p.evaluate(() => { if (window.DeviceMotionEvent) DeviceMotionEvent.requestPermission = async () => 'granted'; });
    await p.click('#romSensor'); await p.click('#snGo');
    await p.evaluate(async () => {
      const g = 9.81, r = d => d * Math.PI / 180, wait = ms => new Promise(res => setTimeout(res, ms));
      const motion = init => { try { return new DeviceMotionEvent('devicemotion', init); } catch { return Object.assign(new Event('devicemotion'), init); } };
      const emit = async (deg, ms, wobble = 0) => { const end = performance.now() + ms; let i = 0; while (performance.now() < end) { const d = deg + (wobble ? Math.sin(i++) * wobble : 0); window.dispatchEvent(motion({ accelerationIncludingGravity: { x: 0, y: g * Math.cos(r(d)), z: g * Math.sin(r(d)) } })); await wait(16); } };
      // Forearm pointing at the ceiling (0°), then turned back 70–72°, three times.
      for (let t = 0; t < 3; t++) { await emit(0, 2300); await emit(30, 400, 40); await emit(70 + t, 2300); await emit(30, 400, 40); }
    });
    await p.waitForTimeout(500);
    const log = await p.textContent('#rehabActive');
    check('LB-2 three tries saved as a phone-on-limb shoulder turn-out of about 71°', /Shoulder turn out[^:]*: 7[01](\.\d)? degrees \(right\), phone on limb/.test(log), (log.match(/Shoulder turn out[^.]*\./) || [''])[0]);
    const t = await p.evaluate(() => window.__shred.S.rehab.active.tests.slice(-1)[0]);
    check('LB-2 stored with the sensor method and the right side', t?.test === 'shoulderER' && t.method === 'sensor' && t.side === 'R', JSON.stringify(t));

    // LB-5 knee straightening in the real app: "past straight" only when more than 5° past straight, with the physio line.
    // Signed off by QK, 12 Dec 2026 (physio-approved).
    const kneeRun = async past => {
      if (await p.$('#rdDone')) await tap('#rdDone');
      await p.evaluate(() => { window.__shred.S.rehab.active.cond = 'aclNonOp'; window.__shred.S.rehab.active.phase = 0; window.__shred.renderRehab(); });
      await p.evaluate(() => document.querySelector('#rehabActive [data-romtest=kneeExtension]').click()); await p.waitForTimeout(150); await p.click('#romSensor'); await p.click('#snGo');
      await p.evaluate(async past => {
        const g = 9.81, r = d => d * Math.PI / 180, wait = ms => new Promise(res => setTimeout(res, ms));
        const motion = init => { try { return new DeviceMotionEvent('devicemotion', init); } catch { return Object.assign(new Event('devicemotion'), init); } };
        const emit = async (deg, ms, wobble = 0) => { const end = performance.now() + ms; let i = 0; while (performance.now() < end) { const d = deg + (wobble ? Math.sin(i++) * wobble : 0); window.dispatchEvent(motion({ accelerationIncludingGravity: { x: 0, y: g * Math.cos(r(d)), z: g * Math.sin(r(d)) } })); await wait(16); } };
        // Thigh flat (90°), then the shin `past`° past straight, three times.
        for (let t = 0; t < 3; t++) { await emit(90, 2300); await emit(40, 400, 40); await emit(90 - past, 2300); await emit(40, 400, 40); }
      }, past);
      await p.waitForTimeout(500);
      return { sheet: await p.textContent('#rsheetBody'), msg: await p.$('#pastStraightMsg') ? await p.textContent('#pastStraightMsg') : '', rec: await p.evaluate(() => window.__shred.S.rehab.active.tests.slice(-1)[0]) };
    };
    const k3 = await kneeRun(3);
    check('LB-5 knee 3° past straight: shown as straight (0°), no "past straight" and no physio line', k3.rec?.test === 'kneeExtension' && k3.rec.value === 0 && !k3.rec.pastStraight && !k3.msg && !/past straight|physio/i.test(k3.sheet), JSON.stringify(k3));
    const k7 = await kneeRun(7);
    check('LB-5 knee 7° past straight: shown as past straight, with "Check with your physio if this says past straight."', k7.rec?.value === 0 && k7.rec.pastStraight === 7 && k7.msg === 'The phone read about 7° past straight. Check with your physio if this says past straight.', JSON.stringify(k7));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-limb-ui: all pass'); process.exit(fails ? 1 : 0);
})();
