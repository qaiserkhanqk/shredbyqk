// The first workout's weights, on screen (28 Dec 2026): the plan sheet and the set list show the same number, a known
// squat fills in the deadlift, the reps are the plan's own, and people who must start light are never asked or estimated.
// 28 Dec 2026, later: a beginner's two-dumbbell lifts say "each hand", like the split squat (QK approved 4 kg in each hand).
// Run: node tests/day-one-weights-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok ? '  — ' + JSON.stringify(d).slice(0, 300) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    const base = await p.evaluate(() => localStorage.getItem('shred_qk_v1'));
    const tap = async s => { await p.$eval(s, e => { e.scrollIntoView({ block: 'center' }); e.click(); }); await p.waitForTimeout(350); };
    const plan = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.plan-row')].map(r => [r.dataset.train, r.querySelector('.tgt').textContent + ' ' + r.querySelector('.chg').textContent])));
    const open = async prof => {
      await p.evaluate(([base, prof]) => { const S = JSON.parse(base); S.program = { id: 'engineIron', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.sessions = []; S.prog = {}; S.wl = null; S.profile = { ...S.profile, age: 30, sex: 'male', sexGiven: true, trainingAge: 'advanced', ...prof }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, prof]);
      await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); await tap('#nextBtn');
      return { rows: await plan(), ask: await p.$eval('#planKnow', e => !e.hidden).catch(() => false) };
    };
    let r = await open({});
    check('before anything is known: a number for every weighted lift, marked "start light"', /20 kg start light/.test(r.rows.squat) && /20 kg start light/.test(r.rows.deadlift), r);
    check('it asks for the squat, above the exercises', r.ask && await p.evaluate(() => !!(document.querySelector('#planKnow').compareDocumentPosition(document.querySelector('#planRows')) & 4)));
    const bar = () => p.evaluate(() => { const s = document.querySelector('#planStart').getBoundingClientRect(), sh = document.querySelector('#rsheet .sheet'); return { in: s.top > 0 && s.bottom <= innerHeight, h: s.height, last: document.querySelector('#ovOther').getBoundingClientRect().bottom, barTop: document.querySelector('#ovStart').getBoundingClientRect().top, max: sh.scrollHeight - sh.clientHeight }; });
    await p.$eval('#rsheet .sheet', e => { e.scrollTop = 0; }); const top = await bar(); await p.$eval('#rsheet .sheet', e => { e.scrollTop = 99999; }); await p.waitForTimeout(200); const end = await bar();
    check('Start stays at the bottom, at the top and the end of the list', top.in && end.in && end.h >= 44, { top, end }); check('the last line scrolls clear of the bar', end.last <= end.barTop + 1, end);
    await p.$eval('#planKnow', d => { d.open = true; }); await p.fill('#planKnow [data-kk]', '100'); await p.fill('#planKnow [data-kr]', '6'); check('the bar never covers the number being typed', await p.$eval('#ovStart', e => getComputedStyle(e).position === 'static')); await tap('[data-planknow]');
    const rows = await plan();
    check('squat: a little below the typed number, and says so; deadlift: an estimate, lighter than the squat', /92\.5 kg from your number/.test(rows.squat) && /80 kg estimate/.test(rows.deadlift), rows);
    await tap('#planStart');
    const sets = k => p.$$eval(`.wl-row[data-wlk="${k}"]:not(.ty-W)`, a => a.map(x => x.querySelector('[data-wlf=kg]').value + 'x' + x.querySelector('[data-wlf=reps]').value));
    const sq = await sets('squat'), dl = await sets('deadlift');
    check('the set list shows the same weights with the PLAN\'s reps (92.5 kg × 5, not × 8)', sq.length && sq.every(x => x === '92.5x5') && dl.length && dl.every(x => x === '80x3'), { sq, dl });
    check('a warm-up set comes first', await p.$eval('.wl-row[data-wlk="squat"]', x => x.classList.contains('ty-W')));
    await tap('.wl-row[data-wlk="squat"] [data-wltick]');
    const rest = await p.evaluate(() => ({ px: parseFloat(getComputedStyle(document.querySelector('#wlRestT')).fontSize), h: Math.min(...['wlRestLess', 'wlRestAdd', 'wlRestSkip'].map(i => document.getElementById(i).getBoundingClientRect().height)), wide: document.documentElement.scrollWidth <= innerWidth }));
    check('the rest time is large, its buttons at least 44 px, nothing off the side', rest.px >= 40 && rest.h >= 44 && rest.wide, rest);
    for (const [who, prof] of [['a beginner', { trainingAge: 'starting' }], ['back after a break', { trainingAge: 'returning' }], ['under 18', { age: 16, ageBand: 'under18' }], ['pregnant', { pregnant: true, sex: 'female' }], ['a sore knee', { pain: ['knee'] }]]) {
      r = await open(prof); check(`${who}: starts light and is not asked for a big lift`, !r.ask && !/estimate/.test(JSON.stringify(r.rows)) && (who === 'a beginner' ? !r.rows.deadlift && /3 × 8.10 · 4 kg each hand start light/.test(r.rows.xStiffLeggedDumbbellDeadlift || '') : /20 kg start light/.test(r.rows.deadlift || '')), r);
    }
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'All day-one weight screens passed.'); process.exit(fails ? 1 : 0);
})();
