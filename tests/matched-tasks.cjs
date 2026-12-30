// The master brief's matched workout tasks (section 10), Shred phone side only, measured in a browser at 400 × 860.
// Start a routine, three sets, change a weight, swap a lift, interruption (reload), finish, then a second workout with
// the same lift. Counts taps (a fill of a field counts as one tap plus typing) and checks nothing is lost or doubled.
// This is NOT a comparison with Hevy: Hevy cannot run here. Machine time is not human time. Run: NODE_PATH=... node tests/matched-tasks.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const change = el => el.dispatchEvent(new Event('change', { bubbles: true }));
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const T = { taps: 0, steps: [] };
  const tap = async (sel, how = 'click') => { T.taps++; if (how === 'js') await p.evaluate(s => document.querySelector(s).click(), sel); else await p.click(sel); await p.waitForTimeout(350); };
  const mark = name => { T.steps.push({ name, taps: T.taps }); };
  const toToday = async () => { await p.reload(); await p.waitForTimeout(1500); await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400); };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = Date.now() - 5 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await toToday();
    await tap('#planStart', 'js'); mark('start the routine');
    check('1. the routine opens', await p.isVisible('#workout'));
    // 29 Dec 2026: the day now opens with McGill's Big 3 (two sets, no weight), so this follows the first weighted lift with three sets.
    const k = await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-row[data-wln="3"]')].find(r => r.querySelector('[data-wlf="kg"]')).dataset.wlk);
    for (const n of [1, 2, 3]) await tap(`#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`);
    mark('three sets');
    let S = await state(); check('2. three sets logged, none doubled', S.sessions.filter(s => s.ex === k).length === 3, S.sessions.length);
    const row1 = `#wlList .wl-row[data-wlk="${k}"][data-wln="1"] [data-wlf="kg"]`, kg0 = +(await p.$eval(row1, el => el.value));
    T.taps++; await p.fill(row1, String(kg0 + 2.5)); await p.$eval(row1, change); await p.waitForTimeout(300); mark('change a weight');
    S = await state(); check('3. the weight change is saved on that set', S.sessions.filter(s => s.ex === k).some(s => Math.abs(s.kg - (kg0 + 2.5)) < 0.3));
    const sw = await p.$$eval('#wlList [data-wlswap]', els => els.map(e => e.dataset.wlswap));
    const target = sw.find(x => x !== k);
    if (target) { await tap(`#wlList [data-wlswap="${target}"]`, 'js'); const opt = await p.$('[data-busyto], [data-swapto]'); if (opt) { T.taps++; await opt.click(); await p.waitForTimeout(500); } }
    mark('swap a lift');
    S = await state(); const swappedTo = S.todaySwap?.map?.[target];
    check('4. the swap is saved for today (the original comes back next time)', !!target && !!swappedTo, JSON.stringify(S.todaySwap));
    await toToday();
    await tap('#planStart', 'js'); mark('resume after an interruption (reload)');
    S = await state();
    check('4b. after the reload the list shows the replacement, not the swapped lift', !(await p.$(`#wlList .wl-row[data-wlk="${target}"]`)) && !!(await p.$(`#wlList .wl-row[data-wlk="${swappedTo}"]`)), `${target} -> ${swappedTo}`);
    check('5. after a reload the three sets are still there, not doubled', S.sessions.filter(s => s.ex === k).length === 3 && (await p.$$(`#wlList .wl-row[data-wlk="${k}"].done`)).length === 3);
    await tap('#wlFinish'); mark('finish');
    check('6. finish shows the workout-complete screen', await p.isVisible('#done'));
    const total1 = (await state()).sessions.length;
    // Next day, the same lift.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); for (const s of S.sessions) s.at -= 864e5; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await toToday();
    const t1 = T.taps; await tap('#planStart', 'js');
    const here = await p.$(`#wlList .wl-row[data-wlk="${k}"][data-wln="1"] [data-wltick]`);
    if (here) await tap(`#wlList .wl-row[data-wlk="${k}"][data-wln="1"] [data-wltick]`);
    mark('second workout, same lift: one set');
    S = await state();
    check('7. the second workout starts clean (only today\'s new set is ticked)', (await p.$$('#wlList .wl-row.done')).length <= 1);
    check('8. yesterday\'s sets are untouched and today\'s set is new', S.sessions.length === total1 + (here ? 1 : 0), `${S.sessions.length} vs ${total1}`);
    check('no page errors', !errs.length, errs.join(' | '));
    console.log('\nSHRED PHONE (machine run, 400x860), cumulative taps:');
    for (const s of T.steps) console.log(`  ${s.name.padEnd(42)} ${String(s.taps).padStart(2)}`);
    console.log(`  second workout: ${T.taps - t1} taps to start and log its first set`);
  } catch (e) { fails++; console.log('FAIL crashed:', e.message); }
  await b.close(); console.log(fails ? `matched-tasks: ${fails} FAILED` : 'matched-tasks: all pass'); process.exit(fails ? 1 : 0);
})();
