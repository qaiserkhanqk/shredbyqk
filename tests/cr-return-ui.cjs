// Client retention brief, 27 Dec 2026, phases 1, 4 and 8 on the real screens: Home and Training after time away, at
// 360, 390 and 430 px, for a made-up member. One message, never two; none while training is held; the tap asks again; the
// feedback question counts only once it has been in view. Pictures go to docs/client-retention/screens when SHOTS=1.
// Run: node tests/cr-return-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/client-retention/screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(JSON.stringify(got)).slice(0, 500)}`}`); };
const NOW = new Date('2026-12-27T13:00:00+04:00').getTime();
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB', viewport: { width: 390, height: 844 } });
  await c.route('**/*', r => (new URL(r.request().url()).host === 'shred.local' ? serve(r) : r.fulfill({ status: 200, body: '' })));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: new Date(NOW) });
  await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred); await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(500);
  // A made-up member who last trained `days` ago; x is laid over the record.
  const as = async (days, x = {}) => {
    await p.evaluate(({ days, x }) => {
      const S = window.__shred.S, D = 864e5, key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, t = Date.now() - days * D - 3600e3;
      for (const k of ['dayBrain', 'serviceExit', 'membership', 'opps', 'rehab', 'mindShare', 'barrier', 'feedback', 'askLog', 'opportunities', 'holdDays']) delete S[k];
      S.profile.startedAt = Date.now() - 90 * D; S.profile.weeklyGoal = 3; S.plan = { ...(S.plan || {}), days: [1, 3, 5].map(n => (new Date().getDay() + n) % 7).concat(x.training ? new Date().getDay() : []).sort() }; S.memory = { done: {} }; // today is a rest day unless x.training, whatever day this runs
      S.sessions = [0, 2, 4].map(i => ({ at: t - i * D, ex: 'squat', kg: 40, reps: 8, good: 8, workoutId: `w${i}`, workoutDay: key(t - i * D) }));
      S.moodLog = x.ill ? [{ at: Date.now() - 3600e3, day: key(Date.now()), mood: 3, x: { ill: true } }] : []; // as the app saves "I feel ill"; the day's plan is worked out from it at every open
      if (x.stopped) S.rehab = { active: { cond: 'ankleSprain', phase: 0, startedAt: Date.now() - 20 * D, checkins: [], tests: [], strength: [], psfs: [], paused: { where: 'Session stopped', at: Date.now() - D } } };
      if (x.left) S.serviceExit = { at: Date.now() - D };
      S.prefs = { ...(S.prefs || {}), askNone: !!x.quiet };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    }, { days, x });
    await p.reload(); await p.waitForFunction(() => window.__shred); await p.waitForTimeout(700);
  };
  const read = async () => {
    const go = t => p.evaluate(t => document.querySelector(`.tabs [data-tab="${t}"]`)?.click(), t);
    const vis = s => p.evaluate(s => { const e = document.querySelector(s); return !!e && !!e.getClientRects().length; }, s);
    await go('today'); await p.waitForTimeout(150); const card = await vis('#comebackCard'), missed = /We missed you/.test(await p.evaluate(() => document.querySelector('#today')?.innerText || ''));
    await go('train'); await p.waitForTimeout(150); const ask = /What fits this week/.test(await p.evaluate(() => { const e = document.querySelector('#barrierCard'); return e?.getClientRects().length ? e.innerText : ''; })), nudge = await p.evaluate(() => document.querySelector('#nudge')?.textContent || '');
    await go('today'); return { card, missed, ask, nudge };
  };
  const shot = async (name, tab, card) => { if (process.env.SHOTS === '1') { fs.mkdirSync(OUT, { recursive: true }); if (card) { await p.evaluate(t => document.querySelector(`.tabs [data-tab="${t}"]`).click(), tab); await p.waitForTimeout(300); await p.evaluate(c => { const e = document.querySelector(c); for (let d = e.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; e.scrollIntoView({ block: 'center' }); }, card); await p.waitForTimeout(400); } await p.screenshot({ path: path.join(OUT, `${name.split(',')[0].replace(/ /g, '-')}.png`) }); } };
  for (const w of [360, 390, 430]) {
    await p.setViewportSize({ width: w, height: 844 });
    for (const [name, days, x] of [['eight days away', 8, {}], ['eight days away, a training day, optional questions off', 8, { quiet: true, training: true }]]) {
      await as(days, x); const r = await read(); check(`${w}px, ${name}: exactly one return message`, [r.card, r.missed, r.ask].filter(Boolean).length === 1, r); if (w === 390) await shot(...(x.quiet ? ['home-return-card', 'today', '#comebackCard'] : ['training-what-fits', 'train', '#barrierCard'])); }
    for (const [name, x] of [['rest day, optional questions off', { quiet: true }], ['ill today', { ill: true }], ['stopped for safety', { stopped: true }], ['left the service', { left: true }]]) {
      await as(8, x); const r = await read(); check(`${w}px, ${name}: no return message, no push`, !r.card && !r.missed && !r.ask && !/keep that promise|more session|short session/i.test(r.nudge), r); if (w === 390) await shot(`home-${name.replace(/ /g, '-')}`); }
    check(`${w}px: nothing wider than the screen`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), w);
  }
  // The chat and the weekly report ask the gate from the saved record alone: it must already know about the ill day.
  await as(8, { ill: true }); const raw = await p.evaluate(async () => (await import('/js/activity-gate.js')).activityGate(window.__shred.S).reason);
  check('ill today is in the saved record too, for the chat and the weekly report', raw === 'ill', raw);
  // The card was drawn, then she marks today as an ill day: the old button must not open Training.
  await p.setViewportSize({ width: 390, height: 844 }); await as(8, { quiet: true, training: true });
  const tapped = await p.evaluate(() => { const S = window.__shred.S, d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, btn = document.querySelector('#comebackCard [data-life]'); if (!btn) return 'no card'; S.dayBrain = { days: { [k]: { ill: true } } }; btn.click(); return document.querySelector('#train')?.classList.contains('on') ? 'opened Training' : 'stayed'; });
  check('a card gone stale starts nothing', tapped === 'stayed', tapped); check('…and it is gone', !(await p.$('#comebackCard')));
  check('no page errors', !errs.length, errs);
  await b.close(); console.log(fails ? `${fails} of ${n} FAILED` : `cr-return-ui: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
