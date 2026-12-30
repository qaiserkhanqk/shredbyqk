// Set techniques in the workout and the powerlifting meet countdown (29 Dec 2026). Run: node tests/blocks-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); if (!ok) fails++; };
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
    // o: { program, block, weeksIn, meet: days from today, prof }
    const open = async o => {
      await p.evaluate(([base, o]) => { const S = JSON.parse(base), now = Date.now(), D = 864e5, noon = d => { const t = new Date(); t.setHours(12, 0, 0, 0); return t.getTime() + d * D; };
        Object.assign(S.profile, { age: 30, ageBand: undefined, trainingAge: 'advanced', experience: 'advanced', trainPlace: 'gym', daysPerWeek: 5, pain: [] }, o.prof || {});
        S.program = { id: o.program, start: now - 70 * D, blockStart: now - (o.weeksIn || 0) * 7 * D, block: o.block || 1, log: [], pick: { at: now, day: o.day || 0 }, ...(o.meet != null ? { meet: noon(o.meet) } : {}) };
        S.sessions = []; for (const w of [2, 5, 9, 12]) for (const [ex, kg] of [['squat', 140], ['benchPress', 100], ['deadlift', 180], ['cableFly', 20], ['dbBench', 30]]) for (let i = 0; i < 3; i++) S.sessions.push({ at: now - w * D + i * 1000, ex, name: ex, kg, reps: 5, rir: 2, manual: true, target: 5, planSets: 3 });
        localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, o]);
      await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
    };
    const eyebrow = () => p.textContent('#planEyebrow');
    const work = async () => { await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200); return p.evaluate(() => (document.querySelector('#wlList') || {}).innerText || ''); };
    const openAll = () => p.evaluate(() => { document.querySelectorAll('#wlList [data-wltoggle][aria-expanded=false]').forEach(x => x.click()); });

    await open({ program: 'platformPrep', block: 2, weeksIn: 1, meet: 15 });
    check('two weeks out: the plan says Peak and counts the weeks', /Peak · 2 weeks to your meet/.test(await eyebrow()), await eyebrow());
    await p.click('#progLine'); await p.waitForTimeout(500); check('a Meet date button is on the plan card', await p.locator('button[data-prog=platformPrep]:visible', { hasText: 'Meet date' }).count() === 1); await p.locator('button[data-prog=platformPrep]:visible', { hasText: 'Meet date' }).first().click({ timeout: 5000 }); await p.waitForTimeout(500);
    check('the plan page shows the meet date', await p.isVisible('#meetDate'));
    const tries = await p.$$eval('#meetTries li', a => a.map(x => x.textContent)).catch(() => []);
    check('three suggested attempts for each lift, rising', tries.length === 3 && tries.every(t => { const n = (t.match(/[\d.]+/g) || []).map(Number); return n.length === 3 && n[0] < n[1] && n[1] < n[2]; }), tries);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-meet.png' });
    await p.fill('#meetDate', ''); await p.dispatchEvent('#meetDate', 'change'); await p.waitForTimeout(300);
    check('clearing the date goes back to the normal month', /month 2/.test(await eyebrow()), await eyebrow());
    await open({ program: 'platformPrep', meet: 15, prof: { pain: ['knee'] } });
    check('with pain the countdown is off', !/meet/i.test(await eyebrow()), await eyebrow());
    await open({ program: 'platformPrep', meet: 15, prof: { age: 16, ageBand: 'under18' } });
    check('under 18: no countdown', !/meet/i.test(await eyebrow()), await eyebrow());
    await open({ program: 'platformPrep', meet: 1 });
    check('the day before: no lifting', /Meet in 1 day/.test(await eyebrow()) && !/Squat|Bench|Deadlift/.test(await p.textContent('#planRows')), [await eyebrow(), await p.textContent('#planRows')]);

    await open({ program: 'platformPrep', block: 2, weeksIn: 1, meet: 15 });
    let t = await work(); await openAll(); t = await p.evaluate(() => document.querySelector('#wlList')?.innerText || ''); check('the heavy first rep is shown with a weight', /First, 1 rep at \d/.test(t), t.slice(0, 500));
    await open({ program: 'hypertrophyLab', block: 3, weeksIn: 2 });
    await work(); await openAll(); await p.waitForTimeout(200); t = await p.evaluate(() => document.querySelector('#wlList')?.innerText || ''); check('month 3, week 3: a drop set is asked for', /take 20% off/.test(t), t.slice(0, 700));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-drop.png', fullPage: false });
    await open({ program: 'hypertrophyLab', block: 3, weeksIn: 2, prof: { pain: ['knee'] } });
    await work(); await openAll(); t = await p.evaluate(() => document.querySelector('#wlList')?.innerText || ''); check('with pain: no drop set', t.length > 50 && !/take 20% off/.test(t), t.slice(0, 300));
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'blocks-ui: all pass'); process.exit(fails ? 1 : 0);
})();
