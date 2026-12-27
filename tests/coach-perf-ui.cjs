// Browser test: the coach dashboard (demo, no server) shows alerts with their numbers, readiness / load / jump /
// Combine chips on client rows, a detail view with 6-week trends, and QK assigns a programme to "this phone": the app
// shows "QK set your programme", the client starts it, and the dashboard then shows it started.
// Run: NODE_PATH=<playwright> node tests/coach-perf-ui.cjs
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
  check('no assignment yet: no programme card on Home', await p.evaluate(() => document.querySelector('#assignCard')?.hidden === true));
  // This phone: a few morning check-ins and a jump, so "this phone" has numbers on the dashboard.
  await p.evaluate(() => { const S = window.__shred.S, now = Date.now(); S.sessions = [{ at: now - 864e5, ex: 'squat', kg: 60, reps: 5, good: 5 }];
    S.readiness = [2, 1, 0].map(d => ({ at: now - d * 864e5 - 60e3, sleepH: 7.5, sleepQ: 3, fatigue: 3, stress: 2, soreness: 3 })); S.jumps = [{ at: now - 864e5, cm: 33.3 }];
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });

  const q = await c.newPage(); q.on('pageerror', e => errs.push('coach: ' + e.message));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1200);
  const alerts = await text(q, '#cdAlertsList');
  check('Alerts card sits at the top, before "Needs you today"', await q.evaluate(() => !!(document.querySelector('#cdAlerts').compareDocumentPosition(document.querySelector('#cdToday')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  check('alert: Bilal\'s readiness below his usual 3 days running, with the numbers', /Bilal Raza · Readiness below their usual 3 days running/.test(alerts) && /Readiness \d+, \d+, \d+ on the last 3 days, against their usual \d+/.test(alerts), alerts);
  check('alert: Omar\'s load jumped, ratio above 1.5', /Omar Khan · Training load jumped/.test(alerts) && /×2\.\d\d \(alert above ×1\.3\)/.test(alerts) && /change in load/i.test(alerts) /* 23 Dec 2026: one load threshold, 1.3 (js/loadone.js); build 2: shown as ×, named a change in load */, alerts);
  check('alert: Omar\'s jump height down vs his last 3', /Omar Khan · Jump height down/.test(alerts) && /mean of their 3 test days before: \d+% lower \(alert at 10%\)/.test(alerts) /* 23 Dec 2026 (build 2): per test day, like with like (js/jump-avg.js) */, alerts);
  check('alerts: Lena\'s missed morning and weekly check-ins', /Lena Fischer · Morning check-ins stopped/.test(alerts) && /Lena Fischer · Weekly check-in missed/.test(alerts), alerts);
  check('count shows 5 alerts', /5 alerts/.test(await text(q, '#cdAlertsCount')), await text(q, '#cdAlertsCount'));
  check('no alert claims a diagnosis or a cause', !/diagnos|injur|caus|risk/i.test(alerts.replace(/not a diagnosis/, '')), alerts);
  const omarRow = await q.evaluate(() => document.querySelector('[data-client=d2]')?.innerText || '');
  check('Omar\'s row: readiness, load ratio, jump, Combine chips', /Ready \d+/.test(omarRow) && /Load ×2\.\d\d/.test(omarRow) && /Jump 35\.6 cm/.test(omarRow) && /Combine \d+/.test(omarRow), omarRow);
  check('the load chip is flagged red', await q.evaluate(() => document.querySelector('[data-client=d2] [data-perfchip=load]')?.classList.contains('low')));
  check('this phone\'s row shows its own readiness and jump', /Ready \d+/.test(await q.evaluate(() => document.querySelector('[data-client=this-phone]')?.innerText || '')) && /Jump 33\.3 cm/.test(await q.evaluate(() => document.querySelector('[data-client=this-phone]')?.innerText || '')));

  await q.click('#cdAlertsList [data-alert=d2]'); await q.waitForTimeout(300);
  const det = await text(q, '.cd-perf');
  check('tapping an alert opens that client', /Omar Khan/.test(await text(q, '#cdDetail h2')));
  check('detail: today\'s readiness and its four contributors', /Readiness today\s+\d+\/100/.test(det) && /Sleep quality/.test(det) && /Tiredness/.test(det) && /Stress/.test(det) && /Muscle soreness/.test(det) && /Hours slept/.test(det), det);
  check('detail: 6-week trends drawn (readiness line, weekly load bars, jump line)', await q.evaluate(() => document.querySelectorAll('.cd-perf svg.pf-chart').length >= 3 && document.querySelectorAll('.cd-perf svg rect').length === 6 && !!document.querySelector('.cd-perf svg rect.hot')));
  // 23 Dec 2026 (build 2), deliberate: the label is "Change in load", shown as ×, never an injury or risk gauge.
  check('detail: change in load and Combine scores with the #1 limiter', /Change in load[^×]*×2\.\d\d · above ×1\.3/.test(det) && !/Acute : chronic/.test(det) && !/injury risk/i.test(det) && /Countermovement jump/.test(det) && /#1 limiter/.test(det), det);
  check('detail says these are patterns, not a diagnosis', /patterns to talk about, not a diagnosis/.test(det));

  // Assign a sport programme to this phone.
  await q.click('[data-client=this-phone]'); await q.waitForTimeout(300);
  await q.selectOption('#apProg', 'ath-cricket-spin'); await q.waitForTimeout(100);
  check('picking a sport position asks for the season phase', await q.evaluate(() => !document.querySelector('#apPhaseWrap').hidden));
  await q.selectOption('#apPhase', 'pre'); await q.fill('#apNote', 'Pre-season starts Monday'); await q.click('[data-apsave]'); await q.waitForTimeout(300);
  check('saved for this phone (demo hand-off) and shown as waiting', await q.evaluate(() => JSON.parse(localStorage.getItem('qk_demo_program')).id === 'ath-cricket-spin-pre') && /waiting for/i.test(await text(q, '.cd-assign')), await text(q, '.cd-assign'));

  // The app: "QK set your programme".
  await p.reload(); await p.waitForTimeout(1200); await finishSignUp(p); await p.waitForTimeout(300);
  const card = await text(p, '#assignCard');
  check('Home shows "QK set your programme" with the name and QK\'s note', /QK set your programme: Cricket: Spin bowler · Pre-season/.test(card) && /Pre-season starts Monday/.test(card), card);
  await p.click('#assignCard [data-asgo]'); await p.waitForTimeout(500);
  check('starting it puts the client on that programme and hides the card', await p.evaluate(() => window.__shred.S.program?.id === 'ath-cricket-spin-pre' && window.__shred.S.athlete?.role === 'spin' && document.querySelector('#assignCard').hidden));
  check('…and tells the dashboard (accepted)', await p.evaluate(() => !!JSON.parse(localStorage.getItem('qk_demo_program')).acceptedAt));
  await p.reload(); await p.waitForTimeout(1000); await finishSignUp(p); await p.waitForTimeout(300);
  check('after a reload the card stays away', await p.evaluate(() => document.querySelector('#assignCard').hidden));
  check('no sideways scrolling on Home', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  await q.reload(); await q.waitForTimeout(1200); await q.click('[data-client=this-phone]'); await q.waitForTimeout(300);
  check('dashboard: "started by" this phone', /started by/i.test(await text(q, '.cd-assign')), await text(q, '.cd-assign'));
  check('no sideways scrolling on the dashboard', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  // 27 Dec 2026: the coach writes the client's programme.
  await q.click('[data-ownew]'); await q.fill('#owName', 'Strength block 1');
  await q.click('[data-owsend]'); check('own programme: an empty day is refused, in plain words', /has no exercises/.test(await text(q, '#owErr')), await text(q, '#owErr'));
  await q.fill('[data-owq="0"]', 'back squat'); await q.click('[data-owres="0"] [data-owpick]'); await q.fill('[data-owf="0|0|1"]', '5'); await q.fill('[data-owf="0|0|2"]', '5');
  await q.click('[data-owadd]'); check('…adding a day keeps what was typed', await q.inputValue('#owName') === 'Strength block 1' && await q.inputValue('[data-owf="0|0|1"]') === '5');
  await q.fill('[data-owq="1"]', 'bench press'); await q.click('[data-owres="1"] [data-owpick]'); await q.fill('#apNote', 'Start light');
  check('…no sideways scrolling in the editor', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  if (process.env.SHOT) { await q.locator('#apOwn').screenshot({ path: process.env.SHOT }); }
  await q.click('[data-owsend]'); await q.waitForTimeout(400);
  check('…sent, and the dashboard names it', /Strength block 1/.test(await text(q, '.cd-assign')), await text(q, '.cd-assign'));
  await p.reload(); await p.waitForTimeout(1200); await finishSignUp(p); await p.waitForTimeout(300);
  const own = await text(p, '#assignCard'); check('…the client sees its name and the note', /QK set your programme: Strength block 1/.test(own) && /Start light/.test(own), own);
  await p.click('#assignCard [data-asgo]'); await p.waitForTimeout(500);
  const run = await p.evaluate(() => { const S = window.__shred.S, pr = (S.customPrograms || []).find(x => x.id === S.program?.id); return { name: pr?.name, days: pr?.plan.length, first: pr?.plan[0].items[0], hidden: document.querySelector('#assignCard').hidden }; });
  check('…one tap starts it: 2 days, 5 sets of 5 squats first', run.name === 'Strength block 1' && run.days === 2 && run.first[1] === 5 && run.first[2] === '5' && run.hidden, JSON.stringify(run));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ${count} coach-perf-ui checks passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
