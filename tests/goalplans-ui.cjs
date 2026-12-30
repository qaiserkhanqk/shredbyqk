// The Change programme page with the new plans (28 Dec 2026): recommended first, nothing above the member's level, and a
// new home plan opens with the easier push-up kept. Run: node tests/goalplans-ui.cjs
// First run 28 Dec 2026 in Chromium, after build 346 was through: all pass.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok ? '  — ' + JSON.stringify(d).slice(0, 300) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    const base = await p.evaluate(() => localStorage.getItem('shred_qk_v1'));
    const open = async (prof, program = null) => {
      await p.evaluate(([base, prof, program]) => { const S = JSON.parse(base), now = Date.now(); Object.assign(S.profile, prof); S.program = program ? { id: program, start: now, blockStart: now, block: 1, log: [], pick: { at: now, day: 0 } } : null; S.sessions = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, prof, program]);
      await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300);
      return p.$$eval('#progStrip .prog-card', a => a.map(x => ({ id: x.dataset.prog, rec: !!x.querySelector('.rec-tag'), level: x.querySelector('.pgoal').textContent })));
    };
    for (const [goal, trainingAge, id] of [['powerlifting', 'regular', 'bigThreeBuilder'], ['olympic', 'starting', 'liftSchool'], ['powerbuild', 'advanced', 'heavyFive']]) {
      const r = await open({ goal, trainingAge, trainPlace: 'gym', daysPerWeek: 5 }); check(`${goal}, ${trainingAge}: ${id} is first and marked`, r[0]?.id === id && r[0].rec && r.filter(x => x.rec).length === 1, r.slice(0, 3));
      if (trainingAge === 'starting') check('someone starting out sees no advanced plan', r.every(x => !/Advanced|Intermediate/.test(x.level)), r);
    }
    // 29 Dec 2026, QK: an under-18 already on Bar Speed is offered Lift School on Training, once.
    const card = () => p.isVisible('#heroYouthNews'), prog = () => p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return { id: S.program?.id, sets: S.sessions.length }; });
    const teen = { goal: 'olympic', trainingAge: 'advanced', trainPlace: 'gym', age: 16, ageBand: 'under18' };
    const list = await open(teen, 'barSpeed');
    check('under 18: Bar Speed and Full Lifts are not listed, Lift School is', list.some(x => x.id === 'liftSchool') && !list.some(x => ['barSpeed', 'fullLifts'].includes(x.id)), list.map(x => x.id));
    check('under 18 on Bar Speed: the offer shows, and the plan has not changed', await card() && (await prog()).id === 'barSpeed');
    if (process.env.SHOT) { await p.$eval('#heroYouthNews details', d => { d.open = true; }); await p.locator('#heroYouthNews').scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await p.screenshot({ path: process.env.SHOT }); }
    check('the card fits the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click('[data-youthkeep]'); await p.waitForTimeout(200); check('Keep: the card goes, the plan stays', !(await card()) && (await prog()).id === 'barSpeed');
    await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); check('Keep: it does not come back', !(await card()));
    await open(teen, 'barSpeed');
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.sessions = [1, 2, 3].map(i => ({ ex: 'squat', kg: 40, reps: 5, target: 5, at: Date.now() - 2 * 864e5 + i * 1000 })); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300);
    await p.click('[data-youthswitch]'); await p.waitForTimeout(300); const sw = await prog(); check('Switch: now on Lift School, saved workouts kept', sw.id === 'liftSchool' && sw.sets === 3 && !(await card()), sw);
    await open({ ...teen, age: 30, ageBand: '18+' }, 'barSpeed'); check('an adult on Bar Speed sees no offer', !(await card()));
    const h = await open({ goal: 'muscle', trainingAge: 'starting', trainPlace: 'none' }); check('at home with no kit, starting out: Home Start is first', h[0]?.id === 'homeStart' && h[0].rec, h.slice(0, 3));
    await open({ goal: 'muscle', trainingAge: 'starting', trainPlace: 'none', equipment: ['none'] }, 'homeStart');
    await p.$eval('#nextBtn', e => e.click()); await p.waitForTimeout(400);
    const rows = await p.$$eval('.plan-row', a => a.map(x => x.dataset.train)); check('Home Start day A keeps the raised-hands push-up', rows.includes('inclinePushUp') && !rows.includes('deficitPushUp'), rows);
    check('nothing off the side of the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(fails ? `${fails} failed` : 'goalplans-ui: all pass'); process.exit(fails ? 1 : 0);
})();
