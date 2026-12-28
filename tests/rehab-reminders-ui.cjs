// Rehab reminders and typed-in readings in the real app (comparison doc 2026-12-06, Part 1 gaps #7 and #10).
// Run: node tests/rehab-reminders-ui.cjs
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
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    await tap('#condList [data-cond=mcl]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);
    await p.evaluate(() => { const a = window.__shred.S.rehab.active; a.injured = 'L'; window.__shred.renderRehab(); });

    // Gap #10: the phase-1 check offers a measurement and a typed-in reading.
    check('an unmet knee-bend check offers Measure and Enter a reading', await p.isVisible('#rehabActive [data-enter=kneeFlexion]') && await p.isVisible('#rehabActive .crit [data-romtest=kneeFlexion]'));
    await tap('#rehabActive [data-enter=kneeFlexion]');
    await p.fill('#rdVal', '400'); await tap('#rdSave');
    check('an impossible angle is refused with the range', /−30 to 200/.test(await p.textContent('#rdMsg')));
    await p.fill('#rdVal', '125'); await tap('#rdSave'); await p.waitForTimeout(200);
    const t = await p.evaluate(() => window.__shred.S.rehab.active.tests.slice(-1)[0]);
    check('the reading is stored as entered by the patient, on the injured side', t?.method === 'entered' && t.value === 125 && t.side === 'L', JSON.stringify(t));
    check('the knee-bend check is now met and its buttons are gone', !(await p.isVisible('#rehabActive [data-enter=kneeFlexion]')));
    check('the measurement row says it was entered by the patient', /entered by you/.test(await p.textContent('#rehabActive')));
    check('the log says it was not measured by the app', /Not measured by the app/.test(await p.textContent('#rehabActive')));

    check('no server set up: the physio share card is hidden (it would go nowhere)', !(await p.$('#shareCard')));
    // Gap #7: reminders.
    check('the reminders card starts on, Mon, Wed, Fri at 18:00', /Mon, Wed, Fri at 18:00/.test(await p.textContent('#remindCard')));
    await tap('#remindBtn');
    check('three sessions a week default to Mon, Wed, Fri', (await p.$$eval('[data-rmday].on', bs => bs.map(x => x.textContent))).join() === 'Mon,Wed,Fri');
    for (const d of ['1', '3', '5']) await tap(`[data-rmday="${d}"]`);
    await tap('#rmSave');
    check('saving with no day is refused', /at least one day/.test(await p.textContent('#rmMsg')));
    await tap('[data-rmday="2"]'); await tap('[data-rmday="4"]'); await p.fill('#rmTime', '07:15'); await tap('#rmSave'); await p.waitForTimeout(300);
    check('the card reads back the days and time', /Tue, Thu at 07:15/.test(await p.textContent('#remindCard')));
    const list = await p.evaluate(() => window.__shred.rehabReminders());
    const sess = list.filter(r => r.kind === 'session');
    check('reminders are scheduled on those days at that time', sess.length >= 3 && sess.every(r => { const d = new Date(r.at); return [2, 4].includes(d.getDay()) && d.getHours() === 7 && d.getMinutes() === 15; }));
    check('the programme log records the change', /Reminders on: Tue, Thu at 07:15/.test(await p.textContent('#rehabActive')));
    await p.evaluate(() => { window.__shred.S.rehab.active.paused = { at: Date.now(), level: 'urgent', reason: 'test' }; window.__shred.renderRehab(); });
    check('a paused programme has no reminders, and the card says so', (await p.evaluate(() => window.__shred.rehabReminders())).length === 0 && /Off while the programme is paused/.test(await p.textContent('#remindCard')));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-reminders-ui: all pass'); process.exit(fails ? 1 : 0);
})();
