// Browser test: mid-session "Short on time?" (js/app.js #timeLeftBtn, js/sessioncap.js fitRest). Part of the workout
// done, then 20 minutes left: done sets stay, main lifts stay, extras trimmed, and the workout list, the plan and the
// exercise screen agree. "Back to the full workout" undoes it. Run: NODE_PATH=<playwright> node tests/fitrest-ui.cjs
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
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await setS(`S.program = { id: 'strengthBuilder', start: Date.now() - 864e5, blockStart: Date.now() - 864e5, block: 1, log: [] }; S.plan ||= {}; S.plan.days = [new Date().getDay()];`);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(800);
    const list = () => p.evaluate(() => [...document.querySelectorAll('#todayList [data-train]')].map(b => [b.dataset.train, b.innerText.replace(/\s+/g, ' ')]));
    const l0 = await list();
    check('a workout with several exercises today', l0.length >= 4, JSON.stringify(l0));
    // 29 Dec 2026: the day now opens with McGill's Big 3, so the finished lift and the next one are the first two barbell lifts, not the first two rows.
    const main = l0.findIndex(x => /squat|benchPress|deadlift|press/i.test(x[0]));
    const ids = [l0[main][0], l0[main + 1][0]], planned = t => +(/(\d+)\s*[×x]/.exec(t) || [])[1];
    // Log every set of the first exercise and one of the second (as if 25 minutes in).
    const plan = await p.evaluate(() => [...document.querySelectorAll('#todayList [data-train]')].map(b => b.innerText));
    await setS(`const t = Date.now() - 25 * 60e3; S.sessions ||= []; for (let i = 0; i < ${planned(l0[main][1])}; i++) S.sessions.push({ at: t + i * 120e3, ex: '${ids[0]}', reps: 8, good: 8, kg: 40 }); S.sessions.push({ at: t + 600e3, ex: '${ids[1]}', reps: 8, good: 8, kg: 30 });`);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(800);
    const lMid = await list(); // the full workout, with sets already logged
    await p.evaluate(id => { const b = document.createElement('button'); b.dataset.train = id; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, ids[1]); await p.waitForTimeout(500);
    check('in the workout: "Short on time?" is on the exercise screen', await vis('#timeLeftBtn'));
    await tap('#timeLeftBtn'); await p.waitForTimeout(300);
    const sheet = await text('#rsheetBody');
    check('it asks how long is left: 10, 15, 20, 30 minutes', /How long have you got left\?/.test(sheet) && ['10', '15', '20', '30'].every(m => sheet.includes(`${m} minutes`)), sheet);
    await shot('sheet', '#rsheetBody');
    await tap('#rsheetBody [data-leftmin="20"]'); await p.waitForTimeout(500);
    const s1 = await S(), sets = s1.timeCap?.sets || {};
    check('20 minutes: the plan for today is saved per exercise', s1.timeCap?.left === 20 && Object.keys(sets).length >= 4, JSON.stringify(s1.timeCap));
    check('…the finished exercise keeps its sets, the main lifts are not cut', sets[ids[0]] === planned(l0[main][1]) && sets[ids[1]] === planned(l0[main + 1][1]), JSON.stringify([l0, sets]));
    const l1 = await list();
    check('…extras trimmed: the workout list is shorter or has fewer sets', JSON.stringify(l1) !== JSON.stringify(lMid), JSON.stringify(l1));
    check('…the list matches the saved plan (no exercise left out still listed)', l1.every(([id]) => !(id in sets) || sets[id] > 0) && Object.entries(sets).filter(([, n]) => n > 0).every(([id]) => l1.some(x => x[0] === id)), JSON.stringify([l1, sets]));
    check('…and the list shows the trimmed set counts', l1.every(([id, t]) => !(id in sets) || new RegExp(`\\b${sets[id]}\\s*[×x]`).test(t)), JSON.stringify(l1));
    const grp = s1.timeCap?.groups || {};
    check('…extras paired for the time left are shown as pairs (A1, A2…) in the list', Object.keys(grp).every(id => /\b[A-Z][1-9]\b/.test((l1.find(x => x[0] === id) || [, ''])[1])), JSON.stringify([grp, l1]));
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(800);
    check('after a restart the trimmed workout is the same', JSON.stringify(await list()) === JSON.stringify(l1));
    await p.evaluate(id => { const b = document.createElement('button'); b.dataset.train = id; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, ids[1]); await p.waitForTimeout(500);
    await tap('#timeLeftBtn'); await p.waitForTimeout(300);
    await tap('#rsheetBody [data-leftmin="0"]'); await p.waitForTimeout(500);
    check('"Back to the full workout" restores it', !(await S()).timeCap?.sets && JSON.stringify(await list()) === JSON.stringify(lMid), JSON.stringify(await list()));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `fitrest-ui: ${fails} of ${count} FAILED` : `fitrest-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();

