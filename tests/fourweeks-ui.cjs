// Browser test: "Last four weeks" and "Try this for me" under Your week (js/weekreview.js, js/experiment.js). Confirmed sessions only; planned
// days with no record are shown as unknown, never as missed.
// Run: NODE_PATH=<playwright> node tests/fourweeks-ui.cjs  (SHOT=/path/prefix for screenshots)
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
  const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.textContent || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await setS(`const D=864e5, n=Date.now(); S.plan=S.plan||{}; S.plan.days=[1,3,5]; S.profile.startedAt=n-30*D;
      S.sessions=(S.sessions||[]).filter(x=>x.demo);
      for (let i=1;i<=28;i++){ const t=new Date(n-i*D); t.setHours(7,45,0,0); if([1,3,5].includes(t.getDay()) && i%5) S.sessions.push({at:t.getTime(),ex:'squat',reps:8,kg:30}); }`);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelector('#meBtn')?.click()); await p.waitForTimeout(800);
    const fw = await text('#fourWeeks');
    check('"Last four weeks" is there, folded under Your week', /Last four weeks/.test(fw) && await p.evaluate(() => document.querySelector('#fourWeeks')?.open === false), fw);
    await p.evaluate(() => { document.querySelector('#fourWeeks').open = true; }); await p.evaluate(() => document.querySelector('#fourWeeks')?.scrollIntoView()); await shot('fourweeks').catch(() => {});
    const t = await text('#fourWeeks');
    check('it counts confirmed sessions against planned days and leaves the rest unknown', /\d+ of \d+ planned sessions are confirmed/.test(t) && /left as unknown/.test(t) && !/missed|failed/i.test(t), t);
    // "Try this for me" (js/experiment.js): start a reminder-timing trial, then stop it.
    check('"Try this for me" offers other reminder times', /Try this for me/.test(await text('#tryThis')) && await p.evaluate(() => document.querySelectorAll('#tryThis [data-exp]').length === 3));
    await p.evaluate(() => document.querySelector('#tryThis [data-exp="60"]').click()); await p.waitForTimeout(400);
    const ex = await p.evaluate(async () => { const m = await import('./js/experiment.js'); const S = window.__shred.S; return { st: S.experiment?.status, lead: m.leadNow(S), txt: document.querySelector('#tryThis')?.textContent || '' }; });
    check('starting it: a 2-week trial runs and the reminder moves to 60 minutes before', ex.st === 'running' && ex.lead === 60 && /Still running/.test(ex.txt), JSON.stringify(ex).slice(0, 300));
    await p.evaluate(() => document.querySelector('#tryThis [data-exp="stop"]').click()); await p.waitForTimeout(400);
    check('Stop: the reminder goes back at once', await p.evaluate(async () => { const m = await import('./js/experiment.js'); return m.leadNow(window.__shred.S) === 30 && window.__shred.S.experiment.status === 'stopped'; }));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close(); console.log(fails ? `fourweeks-ui: ${fails} of ${count} FAILED` : `fourweeks-ui: all ${count} pass`); process.exit(fails ? 1 : 0);
})();
