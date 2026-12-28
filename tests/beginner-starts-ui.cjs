// A beginner's first bar lifts start lighter than 20 kg, on screen (28 Dec 2026, QK: "start beginners lighter than 20 kg";
// "dumbbells for beginners"): the plan, the workout, when the bar comes back, and who is left as before.
// Run: node tests/beginner-starts-ui.cjs   (SHOTS=folder also saves pictures)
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
    // day: which session of the Beginner programme (0 Day A, 1 Day B, 2 Day C); sets: earlier sets, oldest first
    const open = async ({ day = 0, sets = [], flags = [], ...prof } = {}) => {
      await p.evaluate(([base, prof, day, sets, flags]) => { const S = JSON.parse(base), now = Date.now(); S.program = { id: 'gainsEngine', start: now, blockStart: now, block: 1, log: [], days: 3, pick: { at: now, day } }; S.sessions = sets.map((s, i) => ({ id: 't' + i, ...s, at: now - s.ago * 864e5 + i * 1000 })); S.prog = {}; S.jointFlags = flags; S.wl = null; S.profile = { ...S.profile, age: 30, sex: 'female', sexGiven: true, trainingAge: 'starting', ...prof }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, prof, day, sets, flags.map(f => ({ ...f, at: Date.now() - 864e5 }))]);
      await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); await tap('#nextBtn');
      return plan();
    };
    const shot = async n => { if (!process.env.SHOTS) return; await p.$eval('#rsheet .sheet', e => { e.scrollTop = 0; }).catch(() => {}); await p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }); };
    const bars = ['squat', 'benchPress', 'bentRow', 'press', 'rdl'], none = r => bars.every(k => !r[k]);
    let r = await open({ day: 0 }); await shot('a');
    check('Day A: goblet squat 8 kg, dumbbell bench 4 kg, dumbbell row 4 kg, all "start light"', none(r) && /8.10 · 8 kg start light/.test(r.gobletSquat) && /8.10 · 4 kg each hand start light/.test(r.dbBench) && /· 4 kg start light/.test(r.dbRow), r);
    await tap('#planStart'); await shot('workout');
    const sets = k => p.$$eval(`.wl-row[data-wlk="${k}"]:not(.ty-W)`, a => a.map(x => x.querySelector('[data-wlf=kg]').value + 'x' + x.querySelector('[data-wlf=reps]').value));
    const gs = await sets('gobletSquat'); check('the workout fills in the same weight, never 20', gs.length === 3 && gs.every(x => /^8x(8|9|10)$/.test(x)), gs);
    const notes = await p.evaluate(() => (document.body.innerText.match(/Each hand\./g) || []).length /* 28 Dec 2026: the line was shortened to "Each hand." when joined into 346 */); check('the workout says it on the bench press only', notes === 1, notes);
    check('nothing off the side of the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    r = await open({ day: 1 }); await shot('b'); check('Day B: dumbbell shoulder press 4 kg, dumbbell deadlift 4 kg', none(r) && !r.deadlift && /4 kg each hand start light/.test(r.dbShoulderPress) && /4 kg each hand start light/.test(r.xStiffLeggedDumbbellDeadlift), r);
    r = await open({ day: 2 }); await shot('c'); check('Day C: the Romanian deadlift is the dumbbell one too', none(r) && /4 kg each hand start light/.test(r.xStiffLeggedDumbbellDeadlift), r);
    check('Day C: the Russian twist starts with no weight', r.russianTwist && !/kg/.test(r.russianTwist), r);
    const tw = ago => [0, 1].map(() => ({ ex: 'russianTwist', reps: 20, ago }));
    r = await open({ day: 2, sets: [...tw(6), ...tw(3)] }); check('after two full days the twist offers 4 kg', /4 kg/.test(r.russianTwist), r);
    r = await open({ day: 2, sets: [...tw(6), ...tw(3)], pain: ['back'] }); check('a sore back: no weight on the twist', !/kg/.test(r.russianTwist || ''), r);
    // the bigger dumbbell step: earned, then the same sets with something that must stop it
    const bench = [6, 3].flatMap(ago => [0, 1, 2].map(() => ({ ex: 'dbBench', kg: 4, reps: 10, rir: 2.5, target: 10, ago })));
    r = await open({ day: 0, sets: bench }); check('two full days at 4 kg: the plan goes to 5 kg', /\b5 kg/.test(r.dbBench), r);
    r = await open({ day: 0, sets: bench, flags: [{ ex: 'dbBench', area: 'shoulder' }] }); check('joint pain flagged on it: stays at 4 kg', !/\b5 kg/.test(r.dbBench || ''), r);
    r = await open({ day: 0, sets: bench, pain: ['shoulder'] }); check('a sore shoulder: no 5 kg', !/\b5 kg/.test(r.dbBench || ''), r);
    r = await open({ day: 0, sets: bench, age: 16, ageBand: 'under18' }); check('under 18: no 5 kg', !/\b5 kg/.test(r.dbBench || ''), r);
    const good = (ago, n = 3) => Array.from({ length: n }, () => ({ ex: 'gobletSquat', kg: 20, reps: 8, rir: 3, target: 8, ago }));
    r = await open({ day: 0, sets: good(3) }); check('one good day with 20 kg: still the goblet squat', r.gobletSquat && !r.squat, r);
    await tap('#planStart'); await tap('.wl-row[data-wlk="gobletSquat"]:not(.ty-W) [data-wltick]');
    const mid = await p.evaluate(() => ({ goblet: document.querySelectorAll('.wl-row[data-wlk="gobletSquat"]:not(.ty-W)').length, bar: document.querySelectorAll('.wl-row[data-wlk="squat"]').length }));
    check('after set 1 of the second good day the exercise and its sets stay', mid.goblet === 3 && mid.bar === 0, mid);
    r = await open({ day: 0, sets: [...good(5), ...good(2)] }); check('two good days: the bar is back for the squat only', r.squat && !r.gobletSquat && r.dbBench && !r.benchPress, r);
    r = await open({ day: 0, sets: [{ ex: 'squat', kg: 20, reps: 5, ago: 2 }] }); check('a bar squat they logged themselves is kept', r.squat && !r.gobletSquat, r);
    r = await open({ day: 0, equip: ['barbell', 'bench'] }); await shot('barbell-only'); check('no dumbbells: bodyweight squat and push-ups, never a blank', none({ ...r, bentRow: 0 }) && r.xBodyweightSquat && Object.values(r).every(x => x.trim().length > 3), r);
    r = await open({ day: 0, pain: ['knee'] }); check('a sore knee: the safety rules still choose; no bar squat comes back', !r.squat, r);
    r = await open({ day: 0, trainingAge: 'advanced' }); await shot('before'); check('not a beginner: the bar lifts as before', r.squat && r.benchPress && r.bentRow && !r.gobletSquat, r);
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'All beginner start screens passed.'); process.exit(fails ? 1 : 0);
})();
