// Your lifts: enter a hard set, 12 weeks of weights, the forecast range, and the same weight in the workout (29 Dec 2026).
// Run: node tests/weights-ui.cjs. Made-up member; nothing leaves the test browser.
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
        S.program = { id: o.program, start: now - (o.daysIn || 0) * D, blockStart: now - (o.weeksIn || 0) * 7 * D, block: o.block || 1, log: [], pick: { at: now, day: o.day || 0 }, ...(o.meet != null ? { meet: noon(o.meet) } : {}) };
        S.sessions = (o.sets || []).flatMap(([ex, days, kg, reps, rir]) => [0, 1, 2].map(i => ({ ex, name: ex, at: now - days * D + i * 1000, kg, reps, rir, target: reps, planSets: 3, manual: true }))); delete S.wl; S.prog = { ...(S.prog || {}), skipDrills: true, override: {} }; S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick', units: o.unit || 'kg' };
        localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [base, o]);
      await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
    };
    const page = async () => { await p.click('#progLine'); await p.waitForTimeout(500); const b = p.locator('button:visible', { hasText: 'Your lifts' }).first(); if (!await b.count()) return false; await b.click(); await p.waitForTimeout(500); return p.isVisible('#myLifts'); };
    const put = async (k, kg, r) => { await p.fill(`#myLifts [data-know="${k}"] [data-kk]`, String(kg)); await p.fill(`#myLifts [data-know="${k}"] [data-kr]`, String(r)); };
    const card = () => p.evaluate(() => document.querySelector('#myLifts')?.innerText || '');

    await open({ program: 'strengthBuilder', prof: { sex: 'male', sexGiven: true, weightKg: 80 } });
    check('Your lifts opens from the plan card', await page(), await p.textContent('#planRows'));
    check('it asks for a recent hard set, not a max', /No need to test your max/.test(await card()), await card());
    await p.click('[data-liftssave]'); await p.waitForTimeout(200); check('saving nothing explains itself', /Add a weight/.test(await p.textContent('#toast')), await p.textContent('#toast'));
    await put('squat', 100, 15); await p.click('[data-liftssave]'); await p.waitForTimeout(200); check('15 reps is refused in plain words', /1 to 10 reps/.test(await p.textContent('#toast')), await p.textContent('#toast'));
    await put('squat', 100, 5); await p.click('[data-liftssave]'); await p.waitForTimeout(700);
    const rows = await p.$$eval('#liftWeeks tbody tr', a => a.map(r => r.innerText.replace(/\s+/g, ' '))), col = await p.$$eval('#liftWeeks tbody tr', a => a.map(r => parseFloat(r.querySelector('td')?.innerText)));
    check('12 weeks are filled in, open to read', rows.length === 12 && await p.isVisible('#liftWeeks table') && col.every(n => n > 0), rows);
    check('weeks 1 to 3 climb, week 4 is lighter', col[0] < col[1] && col[1] < col[2] && col[3] < col[0], col);
    check('week 1 sits below the set they told us about', col[0] < 100, col);
    check('the squat shows a range for 12 weeks and says it is not a promise', /Squat: around [\d.]+ to [\d.]+ kg in 12 weeks/i.test(await card()) && /not a promise/.test(await card()), await card());
    check('one graph, for the lift they entered', await p.locator('#myLifts svg').count() === 1, await p.locator('#myLifts svg').count());
    for (const w of [320, 375]) { await p.setViewportSize({ width: w, height: 812 }); await p.waitForTimeout(200); check(`${w} wide: nothing runs off the side`, await p.evaluate(() => { const s = document.querySelector('#myLifts'); return s.scrollWidth <= s.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), await p.evaluate(() => [document.querySelector('#myLifts').scrollWidth, document.querySelector('#myLifts').clientWidth])); }
    if (process.env.SHOT) { await p.locator('#myLifts').scrollIntoViewIfNeeded(); await p.locator('#myLifts').screenshot({ path: process.env.SHOT + '-lifts.png' }); }
    await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    const sq = '#wlList .wl-row[data-wlk="squat"]', kg = await p.$$eval(`${sq}:not(.ty-W) [data-wlf="kg"]`, a => a.map(x => +x.value));
    check('the workout uses the same weight as week 1', kg.length >= 3 && kg.every(x => x === col[0]), { kg, col });
    await p.click(`${sq}:not(.done) [data-wltick]`); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('#setLoadChoice')?.close());
    check('skipping the core work: the next set stays on the squat', await p.$eval('#wlList .wl-next', e => e.dataset.wlk) === 'squat', await p.$eval('#wlList .wl-next', e => e.dataset.wlk));

    for (const [n, prof] of [['pain', { pain: ['knee'] }], ['a shoulder injury named at sign-up', { injuryArea: 'Shoulder' }], ['a limitation', { limitation: 'Ankle & foot' }], ['a beginner', { trainingAge: 'starting', experience: 'new' }], ['under 18', { age: 16, ageBand: 'under18' }], ['no age', { age: null, ageBand: undefined }]]) {
      await open({ program: 'strengthBuilder', prof: { sex: 'male', sexGiven: true, weightKg: 80, ...prof } }); check(`${n}: no build-up card and no forecast`, !(await page()) && !(await p.isVisible('#myLifts')), await card()); }
    // 29 Dec 2026 (independent review): typing slips, and a lift typed before an injury was added.
    await open({ program: 'strengthBuilder', weeksIn: 2, daysIn: 15, prof: { sex: 'male', sexGiven: true, weightKg: 80 } }); await page();
    await put('squat', 100, 5); await put('benchPress', 1000, 5); await p.click('[data-liftssave]'); await p.waitForTimeout(300);
    check('a typing slip is sent back, and nothing is half saved', /check the weight/i.test(await p.textContent('#toast')) && !(await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).prog.override?.squat)), await p.textContent('#toast'));
    await put('benchPress', 80, 5); await p.click('[data-liftssave]'); await p.waitForTimeout(600);
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.injuryArea = 'Shoulder'; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    const hurt = await p.$$eval('#wlList .wl-row[data-wlk="squat"]:not(.ty-W) [data-wlf="kg"]', a => a.map(x => +x.value)); check('typed in the hard week, then an injury: no more than the lightest week', hurt.length > 0 && hurt.every(x => x > 0 && x <= 90), hurt);
    // The first day back after time off one lift, while the others went on (29 Dec 2026, independent review).
    const first = async days => { await open({ program: 'strengthBuilder', prof: { sex: 'male', sexGiven: true, weightKg: 80 }, sets: [['squat', days, 120, 5, 1], ['benchPress', 9, 80, 5, 1], ['benchPress', 2, 80, 5, 1]] });
      await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200); return p.$$eval('#wlList .wl-row[data-wlk="squat"]:not(.ty-W) [data-wlf="kg"]', a => a.map(x => +x.value)); };
    const soon = await first(6), late = await first(30); check('30 days without the squat: about 10 % lighter on the first day back', soon.length > 0 && late.length > 0 && late[0] <= soon[0] * .93 && late[0] >= soon[0] * .85, { soon, late });
    await open({ program: 'strengthBuilder', daysIn: 40, prof: { sex: 'male', sexGiven: true, weightKg: 80 } }); await page(); await put('squat', 100, 5); await p.click('[data-liftssave]'); await p.waitForTimeout(600);
    check('five weeks with nothing logged: no graph, a plain reason instead', await p.locator('#myLifts svg').count() === 0 && /Train a few more weeks/.test(await card()), await card());
    await open({ program: 'strengthBuilder', prof: { sex: null, sexGiven: false, weightKg: 80 } }); await page(); await put('squat', 100, 5); await p.click('[data-liftssave]'); await p.waitForTimeout(600);
    check('sex not given: weights yes, forecast no', await p.locator('#liftWeeks tbody tr').count() === 12 && await p.locator('#myLifts svg').count() === 0, await card());
    check('no page errors', !errs.length, errs);
  } catch (e) { check('ran to the end', false, e.message); }
  await b.close(); console.log(fails ? `weights-ui: ${fails} FAILED` : 'weights-ui: all pass'); process.exit(fails ? 1 : 0);
})();
