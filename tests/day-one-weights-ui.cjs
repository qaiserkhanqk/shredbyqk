// The first workout's weights, on screen (28 Dec 2026): the plan sheet and the set list show the same number, a known
// squat fills in the deadlift, the reps are the plan's own, and people who must start light are never asked or estimated.
// 28 Dec 2026, later: a beginner's two-dumbbell lifts say "each hand", like the split squat (QK approved 4 kg in each hand).
// 28 Dec 2026, evening (QK approved the numbers): someone who is not a beginner, with a body weight, starts from a share of it,
// after build-up sets. The first check now takes the body weight out, because that is when 20 kg is still right.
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
    const open = async (prof, prog = 'engineIron') => {
      await p.evaluate(([base, prof, prog]) => { const S = JSON.parse(base); S.program = { id: prog, start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.sessions = []; S.prog = {}; S.wl = null; S.profile = { ...S.profile, age: 30, sex: 'male', sexGiven: true, trainingAge: 'advanced', ...prof }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, prof, prog]);
      await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); await tap('#nextBtn');
      return { rows: await plan(), ask: await p.$eval('#planKnow', e => !e.hidden).catch(() => false) };
    };
    let r = await open({ weightKg: null });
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
      r = await open({ weightKg: 80, ...prof }); check(`${who}: starts light and is not asked for a big lift`, !r.ask && !/estimate/.test(JSON.stringify(r.rows)) && (who === 'a beginner' ? !r.rows.deadlift && /3 × 8.10 · 4 kg each hand start light/.test(r.rows.xStiffLeggedDumbbellDeadlift || '') : /20 kg start light/.test(r.rows.deadlift || '')), r);
    }
    // From body weight: 80 kg, 30, advanced, no known lift.
    r = await open({ weightKg: 80 });
    check('advanced man, 80 kg: squat 82.5 and deadlift 82.5, both marked "estimate"', /82\.5 kg estimate/.test(r.rows.squat) && /82\.5 kg estimate/.test(r.rows.deadlift) && r.ask, r);
    check('other plans are not asked the one-year question', await p.evaluate(() => !document.querySelector('[data-knowyear]')));
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/est-plan.png' });
    await tap('#planStart');
    const all = k => p.$$eval(`.wl-row[data-wlk="${k}"]`, a => a.map(x => (x.classList.contains('ty-W') ? 'W' : '') + x.querySelector('[data-wlf=kg]').value + 'x' + x.querySelector('[data-wlf=reps]').value + (x.classList.contains('done') ? '*' : '')));
    let sq2 = await all('squat');
    check('two build-up sets first, half then three quarters', sq2[0] === 'W40x5' && sq2[1] === 'W60x5' && sq2[2] === '82.5x5' && !sq2.slice(2).some(x => x[0] === 'W'), sq2);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/est-sets.png' });
    const n0 = sq2.length;
    await tap('.wl-row[data-wlk="squat"] [data-wltick]');
    check('a build-up set asks how it felt', await p.evaluate(() => !!document.querySelector('.wl-row[data-wlk="squat"] [data-wlfeel="1"]')));
    await tap('.wl-row[data-wlk="squat"] [data-wlfeel="1"]'); sq2 = await all('squat');
    check('hard: the rest of today stays at that weight, and the heavier build-up goes', sq2.length === n0 - 1 && sq2[0] === 'W40x5*' && sq2.slice(1).every(x => x === '40x5'), sq2);
    r = await open({ weightKg: 80 }); await tap('#planStart'); await tap('.wl-row[data-wlk="squat"] [data-wltick]'); await tap('.wl-row[data-wlk="squat"] [data-wlfeel="4"]'); sq2 = await all('squat');
    check('easy: nothing changes, and the first weight never goes up because of it', sq2[1] === 'W60x5' && sq2[2] === '82.5x5', sq2);
    await p.waitForTimeout(700); await p.$eval('.wl-row[data-wlk="squat"]:not(.done) [data-wlf=reps]', e => { e.value = '2'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await tap('.wl-row[data-wlk="squat"]:not(.done) [data-wltick]'); sq2 = await all('squat');
    check('missed reps on a build-up set count as hard', sq2.filter(x => !x.includes('*')).every(x => x === '60x5'), sq2);
    // Powerlifting: real numbers first, then the one-year question.
    r = await open({ weightKg: 80 }, 'platformPrep');
    const q = await p.evaluate(() => { const b = document.querySelector('#planKnow'); return { open: b.open, t: b.querySelector('summary').textContent, n: b.querySelectorAll('[data-know]').length, y: b.querySelectorAll('[data-knowyear]').length, h: Math.min(...[...b.querySelectorAll('[data-knowyear]')].map(x => x.getBoundingClientRect().height)), wide: document.documentElement.scrollWidth <= innerWidth }; });
    check('powerlifting: asks for all three lifts and the one-year question, open', q.open && q.n === 3 && q.y === 2 && q.h >= 44 && q.wide && /squat, bench press or deadlift/.test(q.t), q);
    check('until they say a year, the numbers for other members', /82\.5 kg estimate/.test(r.rows.squat), r.rows);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/est-ask.png' });
    await tap('[data-knowyear="1"]'); let pl = await plan();
    check('a year or more: the powerlifting number, 120 kg', /120 kg estimate/.test(pl.squat) && /82\.5 kg estimate/.test(pl.benchPress), pl);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/est-lifter.png' });
    await tap('#planStart'); sq2 = await all('squat');
    check('three build-up sets before it', sq2[0] === 'W60x3' && sq2[1] === 'W90x3' && sq2[2] === 'W107.5x1' && sq2[3] === '120x3', sq2);
    r = await open({ weightKg: 80 }, 'platformPrep'); await p.fill('#planKnow [data-know="squat"] [data-kk]', '260'); await p.fill('#planKnow [data-know="squat"] [data-kr]', '3'); await tap('[data-planknow]'); pl = await plan();
    check('a professional\'s real squat wins over any estimate', +(/([\d.]+) kg from your number/.exec(pl.squat) || [])[1] > 200 && +(/([\d.]+) kg from your number/.exec(pl.squat) || [])[1] < 260, pl);
    r = await open({ weightKg: 80, liftYear: true }, 'powerPump'); check('power building: its own bench press number, 75 kg', /75 kg estimate/.test(r.rows.benchPress), r.rows);
    r = await open({ weightKg: 60, sex: 'female', trainingAge: 'regular' }, 'powerPump'); check('a woman whose first press is under the bar gets dumbbells, 6 kg in each hand', !r.rows.press && /6 kg each hand/.test(r.rows.dbShoulderPress || ''), r.rows);
    for (const [who, prof] of [['a beginner', { trainingAge: 'starting' }], ['back after a break', { trainingAge: 'returning' }], ['under 18', { age: 16, ageBand: 'under18' }], ['pregnant', { pregnant: true, sex: 'female' }], ['a sore shoulder', { pain: ['shoulder'] }]]) {
      r = await open({ weightKg: 80, liftYear: true, ...prof }, 'platformPrep'); check(`${who} on the powerlifting plan: no estimate`, !/estimate/.test(JSON.stringify(r.rows)) && !r.ask, r);
    }
    // Going up during a workout (QK, 28 Dec 2026: "yes, build it with all four rules"), in the real app from start to finish.
    await open({ weightKg: 80 }); await p.reload(); await p.waitForTimeout(900); // opened again with a lift never done in today's plan
    check('the app opens on Home with a never-done lift in the plan', !errs.length && await p.evaluate(() => !!document.querySelector('.tabs [data-tab=train]') && document.querySelectorAll('#home, .screen.on').length > 0), errs);
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); await tap('#nextBtn'); await tap('#planStart');
    const next = '.wl-row[data-wlk="squat"]:not(.done) [data-wltick]', easy = '.wl-row[data-wlk="squat"] [data-wlfeel="4"]', asked = () => p.evaluate(() => !!document.querySelector('.wl-row[data-wlk="squat"] [data-wlfeel="4"]')), offer = () => p.evaluate(() => document.querySelector('#setLoadChoice [data-load=accept]')?.textContent || null);
    const step = async (feel = true) => { await p.waitForTimeout(700); await tap(next); if (feel) { await tap(easy); await p.waitForTimeout(250); } };
    await step(); check('an easy build-up set brings no offer', await offer() === null); await step(); check('nor does the second', await offer() === null);
    await step(); const o1 = await offer(); check('first working set easy: 90 kg is offered, about 10% more', /Accept 90 kg/.test(o1 || ''), o1);
    await p.click('#setLoadChoice [data-load=accept]'); await p.waitForTimeout(300); let up = await all('squat'); check('accepted: the sets still to do move to 90 kg', up.filter(x => !x.includes('*')).every(x => x === '90x5'), up);
    await p.reload(); await p.waitForTimeout(900); if (!await p.isVisible('#wlList').catch(() => false)) { await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); await tap('#nextBtn'); if (!await p.isVisible('#wlList').catch(() => false)) await tap('#planStart'); }
    up = await all('squat'); check('closed and opened again: nothing lost, nothing added', up.filter(x => x[0] === 'W').length === 2 && up.filter(x => !x.includes('*')).every(x => x === '90x5'), up);
    await step(); const o2 = await offer(); check('second easy set: a second offer', /Accept (97\.5|100) kg/.test(o2 || ''), o2); await p.click('#setLoadChoice [data-load=accept]'); await p.waitForTimeout(300);
    await step(false); up = await all('squat'); check('after two rises, a middle set is not asked and nothing is offered', await offer() === null && (!await asked() || !up.some(x => !x.includes('*'))), up);
    for (const area of ['Neck', 'Knee', 'General']) { r = await open({ weightKg: 80, limitation: { area, at: Date.now() } }); check(`${area}, told only at sign-up: no estimate`, !/estimate/.test(JSON.stringify(r.rows)) && !r.ask, r); }
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'All day-one weight screens passed.'); process.exit(fails ? 1 : 0);
})();
