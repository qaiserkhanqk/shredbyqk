// Browser test: "Not training today?" on the Training card (js/app.js #planAns, js/personal-model-app.js answerPlan).
// Asked only on a planned day; "Another day" and "Skipping today" are saved to S.oppLog, with Undo.
// Run: NODE_PATH=<playwright> node tests/plan-answer-ui.cjs  (SHOT=/path/prefix for screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', DAY = 864e5;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p, { route: 'physical' }) /* complete brief 13 Dec 2026 stage 3: wellbeing has no programme; this test needs one */; await p.waitForTimeout(800);
    await setS(`S.plan ||= {}; S.plan.days = [new Date().getDay()]; S.plan.time = '18:30';`);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(800);
    if (process.env.DEBUG) console.log(await p.evaluate(() => ({ ans: document.getElementById('planAns')?.outerHTML.slice(0, 200), time: document.getElementById('planTime')?.hidden, card: document.querySelector('#planTime')?.closest('[hidden]')?.id, scr: document.querySelector('.screen.on')?.id })));
    const openAns = () => p.evaluate(() => { const d = document.querySelector('#planAns details'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: "way too crowded"): the two answers wait behind "Not today?"
    check('planned day: "Not today?" is one short line, closed', await vis('#planAns summary') && !(await p.evaluate(() => document.querySelector('#planAns details').open)));
    await openAns(); const a0 = await text('#planAns');
    check('planned day: Today asks "Not today?" with two answers', await vis('#planAns') && /Not today\?/.test(a0) && /Another day/.test(a0) && /Skipping today/.test(a0), a0);
    await shot('ask', '#nextCard');
    await tap('#planAns [data-planans=missed]');
    const s1 = await S();
    check('"Skipping today" is saved as a missed answer for today', s1.oppLog?.length === 1 && s1.oppLog[0].status === 'missed' && s1.oppLog[0].id === 'plan', JSON.stringify(s1.oppLog));
    check('…the card says so, the workout is still there, with Undo', /skipping today/i.test(await text('#planAns')) && await vis('#nextBtn') && await vis('#planAns [data-planans=undo]'));
    check('…and the learning model has today as a miss', (s1.pmodel?.rows?.[Object.keys(s1.pmodel?.rows || {}).sort().pop()]?.opps || []).some(o => o.status === 'missed'), JSON.stringify(s1.pmodel?.rows || {}).slice(-300));
    await shot('noted', '#nextCard');
    await tap('#planAns [data-planans=undo]');
    check('Undo takes it back', !(await S()).oppLog?.length && /Not today\?/.test(await text('#planAns')) && !/skipping today/i.test(await p.$eval('#planAns', e => e.innerText))); // 28 Dec 2026, deliberate: the line now says "Not today?"
    await openAns(); await tap('#planAns [data-planans=rescheduled]');
    check('"Another day" is saved as rescheduled', (await S()).oppLog?.[0]?.status === 'rescheduled' && /another day/i.test(await text('#planAns')));
    await setS(`S.plan.days = [(new Date().getDay() + 1) % 7]; S.oppLog = [];`); await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(800);
    check('not a planned day: no question', !(await vis('#planAns')));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `plan-answer-ui: ${fails} of ${count} FAILED` : `plan-answer-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();

