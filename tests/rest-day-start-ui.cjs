// QK, Monday 28 Dec 2026: "it says today is rest day, and I am not able to work out". A planned rest day never blocks a
// workout the member asks for; a safety stop still does. Real app, made-up account.
//   node tests/rest-day-start-ui.cjs   (NODE_PATH as for the other browser tests)
const { launch } = require('./browser.cjs'); const { signUp } = require('./lib/signup.cjs'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', DAY = '[data-st-day="2026-12-28"]';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + String(d).slice(0, 300)}`); };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
    await c.route('**/*', r => {
      const u = r.request().url();
      if (u.startsWith('https://shred.local/')) { let p = new URL(u).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); }
      if (/^(blob|data):/.test(u)) return r.continue();
      r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } });
    });
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-28T12:15:00+04:00') });
    const wait = async ms => { await p.clock.runFor(ms); await p.waitForTimeout(150); };
    const sheet = () => p.innerText('#rsheetBody').then(t => t.replace(/\s+/g, ' ').trim()).catch(() => '');
    const started = async () => /Start workout/.test(await sheet()) && await p.isVisible('#rsheetBody #ovStart');
    await p.goto('https://shred.local/'); await wait(500); await signUp(p, { goal: 'muscle', name: 'Test' }); await wait(400);
    const open = async stopped => {
      await p.evaluate(([k, stopped]) => {
        const S = JSON.parse(localStorage.getItem(k)), at = Date.now() - 8 * 864e5;
        S.program = { id: 'shredCircuit', start: at, blockStart: at, block: 1, log: [] }; S.plan.days = [2, 3, 5, 6]; delete S.profile.planFrom;
        if (stopped) S.rehab = { ...(S.rehab || {}), active: { cond: 'ankleSprain', phase: 0, startedAt: at, checkins: [], tests: [], strength: [], psfs: [], paused: { where: 'Session stopped', at: Date.now() } } };
        localStorage.setItem(k, JSON.stringify(S)); localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ studioShell: true, shortPlan: true }));
      }, [K, stopped]);
      await p.goto('https://shred.local/'); await wait(1500); await p.evaluate(() => window.__shred.tab('train')); await wait(900);
    };
    await open(false);
    check('Monday is not one of the set days', (await p.getAttribute(DAY, 'data-state')) === 'rest');
    await p.click(DAY); await wait(600);
    check('tapping today opens the next workout, with its Start button', /Shred Circuit · session/i.test(await sheet()) && await p.isVisible('[data-daystart]'), await sheet());
    await p.click('[data-daystart]'); await wait(2500);
    check('Start opens the workout', await started(), await sheet());
    await open(false); await p.click('#progLine'); await wait(700);
    const rows = await p.$$('#rsheetBody [data-daygo], #rsheetBody [data-pday], #rsheetBody [data-dayopen], #rsheetBody [data-day]');
    await rows[2].click(); await wait(500); const chosen = await sheet(); await p.click('[data-daystart]'); await wait(2500);
    check('another workout from the list starts on a rest day too', await started(), `${chosen.slice(0, 90)} → ${await sheet()}`);
    await open(true); await p.click(DAY); await wait(600);
    if (await p.$('[data-daystart]')) { await p.click('[data-daystart]'); await wait(2500); }
    check('a safety stop still blocks the start', !(await started()), await sheet());
    // A blood result past the "see a doctor soon" line (made up). QK, 28 Dec 2026: "it still show rest day", with no reason and
    // no way out: the card named nothing, and "I've seen a doctor" did not lift it.
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)), t = Date.parse('2026-10-06T08:00:00+04:00'); S.rehab = {}; S.profile.exSafety = null; S.plan.days = [1, 2, 4, 5]; (S.longevity ||= {}).bloods = [{ id: 'crp', value: 14, si: 14, unit: 'mg/L', at: t, drawDate: '2026-10-06', draw: 'r1', drawConfirmed: true, confirmed: true, via: 'report', resultId: 'x1' }]; localStorage.setItem(k, JSON.stringify(S)); }, K);
    const load = async () => { await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await wait(2500); await p.evaluate(() => window.__shred.tab('train')); await wait(900); };
    const card = () => p.innerText('#nextCard').then(t => t.replace(/\s+/g, ' ').trim());
    await load();
    check('the card names the blood result that holds the day', /Rest today/.test(await card()) && /needs a doctor first: CRP/.test(await card()), await card());
    check('Training offers no Calm now', !/Calm now/.test(await p.innerText('#train')), await card());
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'hold-training.png') });
    await p.evaluate(() => window.__shred.tab('today')); await wait(700); const home = (await p.innerText('#todayCard')).replace(/\s+/g, ' ');
    check('Home says the same, with the same button', /blood result needs a doctor first/i.test(home) && /See my result/.test(home), home);
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'hold-home.png') });
    await p.evaluate(() => window.__shred.tab('train')); await wait(500); await p.click('#nextBtn'); await wait(1500);
    const seen = await p.$('[data-bp="resolve"]'); check('the button opens the results, where "I\'ve seen a doctor" is', !!seen);
    if (seen) { await seen.evaluate(e => { for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; e.click(); }); await wait(2500); }
    await p.evaluate(() => window.__shred.tab('train')); await wait(900);
    check('after "I\'ve seen a doctor" today\'s workout is back', /Start workout/.test(await card()), await card());
    await load(); check('and it stays back after closing the app', /Start workout/.test(await card()), await card());
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); S.longevity.bloods.push({ ...S.longevity.bloods[0], value: 20, si: 20, at: Date.parse('2026-12-27T08:00:00+04:00'), drawDate: '2026-12-27', draw: 'r2', resultId: 'x2' }); localStorage.setItem(k, JSON.stringify(S)); }, K);
    await load(); check('a newer result past the line holds the day again', /Rest today/.test(await card()), await card());
  } catch (e) { check('ran to the end', false, e.message); }
  check('no page errors', !errs.length, errs); console.log(`\n${n - fails} passed, ${fails} failed`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
