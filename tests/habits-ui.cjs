// Browser test: QK assigns habits on the coach dashboard (demo, "this phone"), the client sees them on Home as a
// tick list, ticks one, sets a reminder; the dashboard then shows the 7-day rate and the weekly summary line.
// Run: NODE_PATH=<playwright> node tests/habits-ui.cjs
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
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = (pg, sel) => pg.evaluate(s => document.querySelector(s)?.innerText || '', sel);
  check('no habits yet: no habits card on Home', await p.evaluate(() => document.querySelector('#habitsCard')?.hidden === true));
  await p.evaluate(() => { const S = window.__shred.S; S.sessions = [{ at: Date.now() - 864e5, ex: 'squat', kg: 60, reps: 5, good: 5 }]; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });

  // Coach dashboard (demo): this phone is the first client.
  const q = await c.newPage(); q.on('pageerror', e => errs.push('coach: ' + e.message));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1200);
  check('dashboard shows "This week" summaries', /Trained|No training/.test(await text(q, '#cdWeekList')), await text(q, '#cdWeekList'));
  check('sample client Sara shows a habits chip', /Habits \d+%/.test(await q.evaluate(() => document.querySelector('[data-client=d1]')?.innerText || '')));
  await q.click('[data-client=this-phone]'); await q.waitForTimeout(300);
  check('this phone has no habits yet', /No habits yet/.test(await text(q, '.cd-habits')), await text(q, '.cd-habits'));
  await q.fill('#hbTarget', '7000'); await q.click('[data-hbadd]'); await q.waitForTimeout(200);
  await q.selectOption('#hbKind', 'custom'); await q.fill('#hbLabel', 'Stretch 5 minutes'); await q.click('[data-hbadd]'); await q.waitForTimeout(200);
  check('two habits in the draft, unsaved', /Walk 7,000 steps/.test(await text(q, '.cd-habits')) && /Stretch 5 minutes/.test(await text(q, '.cd-habits')) && /unsaved/i.test(await text(q, '.cd-habits')), await text(q, '.cd-habits'));
  await q.fill('#hbNote', 'Small daily wins'); await q.click('[data-hbsave]'); await q.waitForTimeout(300);
  check('saved for this phone (demo hand-off)', await q.evaluate(() => JSON.parse(localStorage.getItem('qk_demo_habits')).habits.length === 2));

  // Client app: habits arrive on Home.
  await p.reload(); await p.waitForTimeout(1200); await finishSignUp(p); await p.waitForTimeout(300);
  check('Home shows "Habits from QK", 0 of 2 done, and QK\'s note', /Habits from QK/i.test(await text(p, '#habitsCard')) && /Today: 0 of 2 done/.test(await text(p, '#habitsCard')) && /Small daily wins/.test(await text(p, '#habitsCard')), await text(p, '#habitsCard'));
  check('steps habit shows today\'s steps', /0 steps today/.test(await text(p, '#habitsCard')));
  await p.click('#habitsCard .hb-item:nth-child(2)'); await p.waitForTimeout(200);
  check('ticking the custom habit: 1 of 2 done', /Today: 1 of 2 done/.test(await text(p, '#habitsCard')) && await p.evaluate(() => document.querySelector('#habitsCard .hb-item:nth-child(2)').getAttribute('aria-pressed') === 'true'));
  await p.evaluate(() => { const S = window.__shred.S, d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; ((S.food ||= {}).steps ||= {})[k] = 7400; });
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
  check('7,400 steps: the steps habit ticks itself ("ticked by the app")', /Today: 2 of 2 done/.test(await text(p, '#habitsCard')) && /ticked by the app/.test(await text(p, '#habitsCard')), await text(p, '#habitsCard'));
  await p.click('#habitsCard .hb-item:nth-child(1)'); await p.waitForTimeout(200);
  check('…and can\'t be unticked by tapping', /Today: 2 of 2 done/.test(await text(p, '#habitsCard')));
  await p.check('#hbRemind'); await p.waitForTimeout(200);
  await p.fill('#hbTime', '07:45'); await p.dispatchEvent('#hbTime', 'change'); await p.waitForTimeout(200);
  check('reminder on at the chosen time, saved', await p.evaluate(() => { const r = window.__shred.S.habits.remind; return r.on === true && r.time === '07:45'; }));
  check('no sideways scrolling on Home', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  // Back on the dashboard: the ticks show.
  await q.reload(); await q.waitForTimeout(1200);
  check('list row shows this phone\'s habits rate', /Habits 100%/.test(await q.evaluate(() => document.querySelector('[data-client=this-phone]')?.innerText || '')), await q.evaluate(() => document.querySelector('[data-client=this-phone]')?.innerText || ''));
  await q.click('[data-client=this-phone]'); await q.waitForTimeout(300);
  check('detail: 2 of 2 done in the last 7 days, per habit counts', /2 of 2/.test(await text(q, '.cd-habits')) && /set by you/i.test(await text(q, '.cd-habits')), await text(q, '.cd-habits'));
  check('weekly summary has the habits line with its numbers', /Habits done 2 of 2 \(100%\)/.test(await text(q, '.ws-detail')), await text(q, '.ws-detail'));
  await q.click('.ws-detail .ws-line:last-child summary').catch(() => {});
  const lines = await q.evaluate(() => [...document.querySelectorAll('.ws-detail .ws-line')].map(x => x.querySelector('summary').innerText));
  check('summary line opens to the numbers behind it', await q.evaluate(() => { const d = [...document.querySelectorAll('.ws-detail .ws-line')].find(x => /Habits done/.test(x.innerText)); d.open = true; return /Walk 7,000 steps/.test(d.innerText) && /1 of 1/.test(d.innerText); }), lines.join(' | '));
  // Removing a habit and saving clears it from the app.
  await q.click('[data-hbdel="1"]'); await q.waitForTimeout(150); await q.click('[data-hbsave]'); await q.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(1200);
  check('removed on the dashboard → gone from Home (1 habit left)', /of 1 done/.test(await text(p, '#habitsCard')) && !/Stretch/.test(await text(p, '#habitsCard')), await text(p, '#habitsCard'));
  // Protein habit: ticks itself from the food log; a tap still works below the target.
  await q.selectOption('#hbKind', 'protein'); await q.fill('#hbTarget', '100'); await q.click('[data-hbadd]'); await q.waitForTimeout(150); await q.click('[data-hbsave]'); await q.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(1200);
  const meal = g => p.evaluate(g => { const S = window.__shred.S; ((S.food ||= {}).log ||= []).push({ at: Date.now(), meal: 'Lunch', name: 'Test meal', kcal: 500, protein: g, carbs: 40, fat: 15, low: 450, high: 550 }); }, g);
  const proteinText = () => p.evaluate(() => [...document.querySelectorAll('#habitsCard .hb-item')].find(x => /protein/i.test(x.innerText))?.innerText || '');
  check('protein habit arrives with its target', /Hit 100 g of protein/.test(await text(p, '#habitsCard')), await text(p, '#habitsCard'));
  await meal(60); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
  check('60 g logged: shows "60 of 100 g", not ticked yet', /60 of 100 g logged today/.test(await proteinText()) && /ticks itself when your food log reaches it/.test(await proteinText()), await proteinText());
  await p.evaluate(() => [...document.querySelectorAll('#habitsCard .hb-item')].find(x => /protein/i.test(x.innerText)).click()); await p.waitForTimeout(200);
  check('a tap still ticks it below the target ("ticked by you")', /ticked by you/.test(await proteinText()), await proteinText());
  await p.evaluate(() => [...document.querySelectorAll('#habitsCard .hb-item')].find(x => /protein/i.test(x.innerText)).click()); await p.waitForTimeout(200);
  await meal(45); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
  check('105 g logged: ticked by the app from your food log', /105 of 100 g logged today · ticked by the app from your food log/.test(await proteinText()) && await p.evaluate(() => { const S = window.__shred.S, d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return Object.values(S.habits.log[k] || {}).includes('food'); }), await proteinText());
  const banned = /accurate|validated|approved|unlock|elevate|revolutionis|game-changer/i;
  check('no banned words on Home habits or the dashboard summary', !banned.test(await text(p, '#habitsCard')) && !banned.test(await text(q, '#cdWeekList')));
  // Travel pause (review 12 Dec 2026): earlier days kept, streak waits, no reminders; resume ends it.
  await p.evaluate(() => document.querySelector('#hbPause')?.click()); await p.waitForTimeout(300);
  const pz = await p.evaluate(() => ({ pauses: window.__shred.S.habits?.pauses, label: document.querySelector('#hbPause')?.textContent }));
  check('Pause (travel, ill) saves a pause from today and the button offers resume', pz.pauses?.length === 1 && /resume/i.test(pz.label), JSON.stringify(pz));
  await p.evaluate(() => document.querySelector('#hbPause')?.click()); await p.waitForTimeout(300);
  check('Resume on the same day removes the pause', await p.evaluate(() => !(window.__shred.S.habits?.pauses || []).length));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `habits-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
