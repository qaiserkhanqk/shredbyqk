// Browser test, 14 Dec 2026 5/5 work (training): "Update your paces?" on the running sheet (Update, Undo, Not now),
// the check against logged runs on the running and hybrid weeks, the habit suggestion on Home, and the coach dashboard's
// step size / suggestions-off inputs and the client's own change.
// Run: NODE_PATH=<playwright> node tests/training-5of5-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = sel => p.evaluate(s => document.querySelector(s)?.innerText || '', sel);

  // A 25:00 5 km test 40 days ago, a running plan, and one clearly faster 5 km run 3 days ago (the longest in 30 days).
  await p.evaluate(() => {
    const S = window.__shred.S, D = 864e5;
    S.profile.age = 35;
    S.run = { test: { at: Date.now() - 40 * D, kind: 5000, distM: 5000, secs: 1500, vdot: 38.3 }, plan: { id: 'k10', days: 3, startedAt: Date.now() - 2 * D, weeklyKm: 30, longestKm: 12 }, done: {}, log: [] };
    S.runs = [{ id: 'rA', at: Date.now() - 3 * D, title: 'Parkrun', distM: 5000, movingSec: 23 * 60, rpe: 9 }];
  });
  const openRun = async () => { await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForSelector('#rsheet:not([hidden]) #runTestSave', { state: 'attached' /* 29 Dec 2026: with a plan the paces fold under My paces */, timeout: 5000 }); await p.waitForTimeout(200); };
  await openRun();
  check('running sheet: "Update your paces?" names the run and its time', /Update your paces\?/.test(await text('#runPaceOffer')) && /Parkrun/.test(await text('#runPaceOffer')) && /23:00/.test(await text('#runPaceOffer')), await text('#runPaceOffer'));
  check('…and nothing changed yet', await p.evaluate(() => window.__shred.S.run.test.vdot === 38.3));
  check('the week says the planned runs are longer than the runs logged lately allow', /longest run in the last 30 days is 5 km/.test(await text('#runLogCheck')), await text('#runLogCheck'));
  await p.evaluate(() => document.querySelector('#runPaceYes').click()); await p.waitForTimeout(300);
  check('Update: new paces from the run, Undo offered', await p.evaluate(() => window.__shred.S.run.test.vdot > 40 && window.__shred.S.run.test.source === 'run') && /Undo/.test(await text('#runPaceUndoCard')) && !(await p.$('#runPaceOffer')));
  await p.evaluate(() => document.querySelector('#runPaceUndo').click()); await p.waitForTimeout(300);
  check('Undo: back to the earlier paces, and no new offer for 3 weeks', await p.evaluate(() => window.__shred.S.run.test.vdot === 38.3) && !(await p.$('#runPaceOffer')));
  await p.evaluate(() => { delete window.__shred.S.run.paceOfferAt; }); await openRun();
  await p.evaluate(() => document.querySelector('#runPaceNo').click()); await p.waitForTimeout(300);
  check('Not now: paces kept, offer gone', await p.evaluate(() => window.__shred.S.run.test.vdot === 38.3 && window.__shred.S.run.paceOfferAt > 0) && !(await p.$('#runPaceOffer')));
  await p.evaluate(() => document.querySelector('#rsheetClose, [data-close]')?.click());

  // Hybrid week: the same check and offer.
  await p.evaluate(async () => {
    const S = window.__shred.S; delete S.run.paceOfferAt;
    S.hybrid = { startedAt: Date.now() - 864e5, run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2, practiceDays: [1, 3], matchDay: 5 }, priority: 'balanced' };
    const m = await window.__shred.hybrid(); m.renderHybrid('week');
  });
  await p.waitForTimeout(400);
  check('hybrid week: shows the check against logged runs', /longest run in the last 30 days is 5 km/.test(await text('#hyLogCheck')), await text('#hyWeekCard'));
  check('hybrid week: shows "Update your paces?"', /Update your paces\?/.test(await text('#hyPaceOffer')));
  await p.evaluate(() => document.querySelector('#hyPaceYes').click()); await p.waitForTimeout(300);
  check('hybrid Update changes the paces', await p.evaluate(() => window.__shred.S.run.test.vdot > 40));

  // Habit suggestion on Home, then the coach sees the client's choice.
  await p.evaluate(() => {
    const S = window.__shred.S, k = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const log = {}; for (let n = 1; n <= 14; n++) log[k(n)] = { w: true };
    S.habits = { list: [{ id: 'w', kind: 'water', target: 2.5, since: k(20) }], log, at: new Date(Date.now() - 20 * 864e5).toISOString(), note: '', remind: { on: false, time: '20:00' } };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(1500);
  check('Home: a suggestion, said to be a suggestion the coach can change', await p.isVisible('[data-hboffer]') && /suggestion/.test(await text('[data-hboffer]')) && /coach/.test(await text('[data-hboffer]')), await text('#habitsCard'));
  check('…nothing changed before the tap', await p.evaluate(() => window.__shred.S.habits.list[0].target === 2.5));
  await p.click('[data-hbstep][data-hbans=yes]'); await p.waitForTimeout(300);
  check('Try it: the target changes and is marked as the client\'s choice', await p.evaluate(() => window.__shred.S.habits.list[0].target === 2.75 && window.__shred.S.habits.list[0].changed.by === 'client') && !(await p.$('[data-hboffer]')));

  // The coach had set 2.5 litres (demo store on this device).
  await p.evaluate(() => localStorage.setItem('qk_coach_habits', JSON.stringify({ 'this-phone': { habits: [{ id: 'w', kind: 'water', target: 2.5 }], note: '', at: new Date(Date.now() - 20 * 864e5).toISOString() } })));
  const q = await c.newPage(); q.on('pageerror', e => errs.push('coach: ' + e.message));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1200);
  await q.click('[data-client=this-phone]'); await q.waitForTimeout(300);
  check('coach: sees the client chose 2.75 litres, with "Keep their target"', /chose drink 2\.75 litres/i.test(await q.evaluate(() => document.querySelector('[data-hbchanged]')?.innerText || '')) && !!(await q.$('[data-hbtake]')), await q.evaluate(() => document.querySelector('.cd-habits')?.innerText));
  await q.click('[data-hbtake]'); await q.waitForTimeout(200);
  check('Keep their target: the draft takes 2.75 litres', /Drink 2\.75 litres/.test(await q.evaluate(() => document.querySelector('.cd-habits')?.innerText)) && /unsaved/i.test(await q.evaluate(() => document.querySelector('.cd-habits')?.innerText)));
  await q.click('[data-hbadapt="0"]'); await q.waitForTimeout(200);
  check('coach can turn suggestions off for a habit', /Suggestions off/.test(await q.evaluate(() => document.querySelector('.cd-habits')?.innerText)));
  await q.fill('#hbTarget', '9000'); await q.fill('#hbStep', '500'); await q.click('[data-hbadd]'); await q.waitForTimeout(200);
  check('coach adds a habit with its own step size', /Suggests steps of 500 steps/.test(await q.evaluate(() => document.querySelector('.cd-habits')?.innerText)));
  await q.click('[data-hbsave]'); await q.waitForTimeout(300);
  const saved = await q.evaluate(() => JSON.parse(localStorage.getItem('qk_demo_habits')).habits);
  check('saved: their target kept, suggestions off, step 500 sent to the phone', saved[0].target === 2.75 && saved[0].adapt === false && saved[1].step === 500, JSON.stringify(saved));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `training-5of5-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();
