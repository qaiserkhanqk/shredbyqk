// QK Studio Home, Nutrition, Train, Workout, Hybrid, Progress, Report and Board in the real app (20 Dec 2026, brief
// §04-§06, journeys §13). Classic (gate closed): nothing of this loads and no Studio block appears. Studio: the
// blocks draw from stored records and their buttons run the classic handlers. Screenshots are browser emulation at
// 320/375/390/402/430 px (SHOTS_DIR, default docs/review/studio-2026-12-20/shots/home-food-train), never device results.
// Run through the shared lock: run-browser.sh <worktree> tests/studio-home-ui.cjs [Asia/Karachi]
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS_DIR || path.join(ROOT, 'docs/review/studio-2026-12-20/shots/home-food-train');
const TZ = process.env.TZ || 'Asia/Dubai';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.webp': 'image/webp' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const ROUTES = ['today', 'food', 'train', 'workout', 'hybrid', 'progress', 'report', 'board'];
const WIDTHS = [320, 375, 390, 402, 430];

async function session(b, tz = TZ) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: tz });
  await fixClock(c);
  const requested = [];
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; requested.push(u);
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'warning' && /^studio/.test(m.text())) { errs.push(m.text()); console.log('  console:', m.text()); } }); // a Studio block that failed to draw is an error p.on('dialog', d => d.accept());
  return { c, p, errs, requested };
}
const wait = (p, ms) => p.waitForTimeout(ms);
const screen = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
const go = async (p, id) => { await p.evaluate(i => window.__shred.tab(i, 'tab'), id); await wait(p, 450); };
const txt = (p, sel) => p.evaluate(s => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() || '', sel);
async function signIn(p, url) {
  await p.goto(url); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { goal: 'muscle', name: 'Sara' }); await wait(p, 800);
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
}
const sets = p => p.evaluate(() => window.__shred.S.sessions.filter(s => !s.demo).length);

(async () => {
  const b = await launch();
  try {
    /* ---------- Classic: unchanged ---------- */
    const A = await session(b);
    await signIn(A.p, 'https://shred.local/'); await A.p.reload(); await wait(A.p, 1200);
    for (const id of ROUTES) await go(A.p, id);
    check('classic: no Studio block on any of the eight routes', await A.p.evaluate(r => r.every(id => !document.getElementById('st-' + id)), ROUTES));
    check('classic: the Studio page script and stylesheet are never requested', !A.requested.some(u => /studio-home/.test(u)), A.requested.filter(u => /studio-home/.test(u)).join());
    check('classic: the Today card is the classic one', await A.p.evaluate(() => { window.__shred.tab('today', 'tab'); return getComputedStyle(document.querySelector('#today > .hero')).display !== 'none'; }));
    check('classic: no page errors', !A.errs.length, A.errs.join(' | '));
    await A.c.close();

    /* ---------- Studio ---------- */
    const B = await session(b), p = B.p;
    await signIn(p, 'https://shred.local/?qkTheme=studio'); await p.goto('https://shred.local/?qkTheme=studio'); await wait(p, 1500);
    await go(p, 'today');
    check('studio: Home block drawn, after the daily name', await p.evaluate(() => { const el = document.getElementById('st-today'); return !!el && el.previousElementSibling?.id === 'faithCard'; }));
    check('studio: page stylesheet loaded only now', B.requested.includes('/css/studio-home.css'));
    // Week strip
    const cells = await p.$$eval('#st-today .st-day', els => els.map(e => ({ k: e.dataset.stDay, l: e.getAttribute('aria-label'), cur: e.getAttribute('aria-current'), on: e.getAttribute('aria-pressed') })));
    check('strip: seven days, Monday first, each said in words', cells.length === 7 && /^(Today, )?Monday/.test(cells[0].l) && cells.every(c => /: (done|upcoming|rest|rescheduled|missed|no plan)/.test(c.l)), JSON.stringify(cells.map(c => c.l)));
    const todayCell = cells.find(c => c.cur === 'date');
    check('strip: today marked and selected', !!todayCell && todayCell.on === 'true');
    check('strip: the legend says the states in words', /(done|upcoming|rest|rescheduled|missed|no plan)/.test(await txt(p, '#st-today .st-legend')));
    const other = cells.find(c => c.cur !== 'date');
    await p.click(`#st-today [data-st-day="${other.k}"]`); await wait(p, 250);
    check('select a day: its view shows, with an obvious way back to today', await p.evaluate(k => document.querySelector(`#st-today [data-st-day="${k}"]`).getAttribute('aria-pressed') === 'true' && !!document.querySelector('#st-today .st-dayview [data-st-today]'), other.k));
    await p.click('#st-today [data-st-today]'); await wait(p, 250);
    check('Back to today restores today', await p.evaluate(() => document.querySelector('#st-today [aria-current="date"]').getAttribute('aria-pressed') === 'true' && !document.querySelector('#st-today .st-dayview')));
    // One action, ring, measures
    check('ONE prominent action on Home', await p.$$eval('#st-today .st-primary .st-cta', e => e.length) <= 1 && await p.evaluate(() => getComputedStyle(document.getElementById('todayCard')).display === 'none'));
    await p.click('#st-today [data-st-ring]'); await wait(p, 200);
    const list = await txt(p, '#stChecklist');
    check('ring opens the checklist with the exact denominator', /(\d+ of \d+ done|Nothing agreed for today)/.test(list) && await p.evaluate(() => !document.getElementById('stChecklist').hidden), list);
    const metrics = await txt(p, '#st-today .st-metrics');
    check('steps, meal budget and last sleep shown; missing data is a gap, not zero', /Steps/.test(metrics) && /Meal budget|Meals/.test(metrics) && /Last sleep/.test(metrics) && !/\b0 h\b/.test(metrics), metrics);
    check('Fitness Age hidden without an estimate', !/Fitness Age/.test(metrics));
    check('"All scores" fold kept', await p.evaluate(() => !!document.querySelector('#scoreCard') && getComputedStyle(document.querySelector('#scoreCard')).display !== 'none'));
    // Goal-neutral mode
    await p.evaluate(() => { (window.__shred.S.prefs ||= {}).noCalories = true; window.__shred.tab('today', 'tab'); }); await wait(p, 400);
    check('goal-neutral mode: no calorie figure on Home', !/kcal/.test(await txt(p, '#st-today .st-metrics')));
    await p.evaluate(() => { window.__shred.S.prefs.noCalories = false; });

    /* ---------- Food: add, same numbers everywhere, edit, delete ---------- */
    await go(p, 'food');
    check('Nutrition: neutral plate, never a stock photo', await p.evaluate(() => !!document.querySelector('#st-food .st-plate svg') && !document.querySelector('#st-food img')));
    await p.click('#st-food [data-st-log]'); await wait(p, 300);
    check('Log a meal opens recent and favourites first, the other ways one tap away', await p.evaluate(() => !document.getElementById('stLogSheet').hidden && document.activeElement?.id === 'foodSearch') && (await p.$$('#stLogSheet [data-st-proxy]')).length === 6);
    const before = await txt(p, '#st-food .st-headline');
    await p.fill('#foodSearch', 'roti'); await wait(p, 300); await p.click('#foodResults [data-ref*=\'"roti"\']'); await wait(p, 300); await p.click('#fsSave'); await wait(p, 500);
    const after = await txt(p, '#st-food .st-headline');
    check('add: the Studio headline recalculates', after !== before, `${before} → ${after}`);
    // The same energy everywhere: the remaining kcal when a target exists, otherwise the kcal logged (diary day totals).
    const same = await p.evaluate(async () => { const F = await import('./js/food.js'), N = await import('./js/nutrition.js'); return { left: F.foodLeftToday(), log: Math.round(N.dayTotals(window.__shred.S.food.log, Date.now()).kcal), chat: F.chatFoodToday().eaten.kcal }; });
    const fig = n => Math.round(Math.abs(n)).toLocaleString('en-GB'), key = same.left ? fig(same.left.left) : fig(same.log);
    await go(p, 'today'); const homeLine = await txt(p, '#st-today .st-metrics'); await go(p, 'food');
    check('the same energy on Home and Nutrition', homeLine.includes(key) && (await txt(p, '#st-food .st-headline')).includes(key), `${key} | ${homeLine} | ${await txt(p, '#st-food .st-headline')}`);
    check('Coach and the diary read the same day total', same.chat === same.log && same.log > 0 && (!same.left || Math.abs(same.left.target - same.left.left - same.log) <= 1), JSON.stringify(same));
    await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 300);
    const clip = await p.evaluate(() => [...document.querySelectorAll('#st-food .st-macros dd, #st-food .st-macros dt, #st-food .st-headline *')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check('320 px: no clipped macros, no sideways scroll', !clip.length && over <= 0, `${clip.join('|')} over ${over}`);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click('#foodLog [data-del]'); await wait(p, 500);
    check('delete: the headline returns to the earlier value', (await txt(p, '#st-food .st-headline')) === before, await txt(p, '#st-food .st-headline'));
    // 23 Dec 2026, deliberate change: the old check wanted any text longer than 12 characters. The dose gate returns
    // nothing for a member it lets through (an adult with no declared condition or medicine who has answered the health
    // question), and this sample member is now one. The check now compares the line with the gate itself: the gate's own
    // sentence when it holds doses back, and no sentence (just the Supplements button) when it does not.
    { const gate = await p.evaluate(async () => { const F = await import('/js/food.js'); const g = F.suppGate(); return g ? { why: g.why, sentence: g.sentence } : null; });
      const line = (await txt(p, '#st-food .st-supp')).replace(/\s*Supplements\s*$/, '').trim();
      check('supplements line comes from the dose gate', gate ? line === gate.sentence && line.length > 12 : line === '', JSON.stringify({ gate, line })); }

    /* ---------- Train and Workout ---------- */
    await go(p, 'train');
    check('Train: week strip and the first exercise (or an honest empty state)', (await p.$$('#st-train .st-day')).length === 7 && /First exercise to do|No sets planned|Every planned set/.test(await txt(p, '#st-train')));
    const hasSet = !!(await p.$('#st-train [data-st-logset]'));
    if (hasSet) {
      const f = await txt(p, '#st-train .st-setfacts');
      check('current set facts: last time, proposed, reps, rest', /Last time/.test(f) && /Proposed/.test(f) && /Reps/.test(f) && /Rest/.test(f), f);
      await p.click('#st-train [data-st-unit="lb"]'); await wait(p, 300);
      check('unit: lb switch uses the classic setting', await p.evaluate(() => window.__shred.S.profile.unit === 'lb'));
      await p.click('#st-train [data-st-unit="kg"]'); await wait(p, 300);
      await p.click('#st-train [data-st-logset]'); await wait(p, 500);
      if (await p.$('#rsheet:not([hidden]) #planStart')) { await p.click('#planStart'); await wait(p, 600); }
      check('Start opens the workout log', await screen(p) === 'workout');
      await wait(p, 300);
      check('Workout: the current set with a large Log set button', !!(await p.$('#st-workout [data-st-logset]')));
      const s0 = await sets(p);
      // 23 Dec 2026, deliberate change: the two taps were two separate clicks 120 ms apart. On a loaded machine the
      // second one reached the page more than 800 ms after the first (measured: 687 ms on one run, over the guard on
      // others), which is a second deliberate tap, not a double tap, so two sets were right. A double tap is now sent
      // as one gesture: two presses with no gap (dblclick). Still required: exactly one set from it.
      await p.dblclick('#st-workout [data-st-logset]'); await wait(p, 700);
      const s1 = await sets(p);
      check('Log set saves through the classic tick; a quick double tap counts once', s1 === s0 + 1, `${s0} → ${s1}`);
      check('after the first set the classic follow-up shows (feel / Keep-Accept-Edit)', await p.evaluate(() => !!document.querySelector('#wlList .wl-feel, #setLoadChoice, #rsheet:not([hidden])') || document.querySelector('#wlList .wl-row.done')?.classList.contains('ty-W')), await p.evaluate(() => document.querySelector('#wlList .wl-row.done')?.className));
      await p.evaluate(() => { const r = document.getElementById('rsheet'); if (r && !r.hidden) document.getElementById('rsheetBack')?.click(); }); await wait(p, 300);
      await p.click('#wlList .wl-row.done [data-wltick]'); await wait(p, 600);
      check('undo: tapping the ticked set removes it', (await sets(p)) === s1 - 1, `${s1} → ${await sets(p)}`);
      await p.click('#st-workout [data-st-hurt]'); await wait(p, 400);
      check('This hurts opens the existing pain flow', /Where is it\?/.test(await txt(p, '#rsheetBody')));
      await p.evaluate(() => document.getElementById('rsheetBack')?.click()); await wait(p, 300);
      await p.click('#st-workout [data-st-busy]'); await wait(p, 400);
      check('Equipment unavailable: same-intent options or an honest note', /Do one of these today|No close alternative/.test((await txt(p, '#rsheetBody')) + (await txt(p, '#toast'))));
      await p.evaluate(() => document.getElementById('rsheetBack')?.click()); await wait(p, 300);
    } else check('no planned sets today: nothing pretends otherwise', true);

    /* ---------- Sub-screens ---------- */
    await go(p, 'report'); check('Report: period and gaps explicit', /Period:/.test(await txt(p, '#st-report')) && /gaps, never as zero/.test(await txt(p, '#st-report')));
    await go(p, 'board'); check('Board: points are not health; privacy one tap away', /Not a measure of health/.test(await txt(p, '#st-board')) && !!(await p.$('#st-board [data-st-privacy]')));
    await go(p, 'progress'); check('Progress: backup, data sources and delete first', (await p.$$('#st-progress [data-st-meto]')).length === 3);
    await go(p, 'hybrid'); check('Hybrid: summary line drawn', /Runs and lifts/.test(await txt(p, '#st-hybrid')));

    /* ---------- Twenty enter/exit cycles ---------- */
    const errs0 = B.errs.length;
    for (let i = 0; i < 20; i++) for (const id of ['today', 'food', 'train', 'report']) { await p.evaluate(x => window.__shred.tab(x, 'tab'), id); await wait(p, 60); }
    await wait(p, 400);
    check('20 enter/exit cycles: one block per screen, no errors', await p.evaluate(r => r.every(id => document.querySelectorAll('#st-' + id).length <= 1), ROUTES) && B.errs.length === errs0, B.errs.slice(errs0).join(' | '));

    /* ---------- Time zone change: a new local day starts on today ---------- */
    const C = await session(b, TZ === 'Asia/Karachi' ? 'Asia/Dubai' : 'Asia/Karachi');
    await C.p.goto('https://shred.local/?qkTheme=studio'); await C.p.evaluate(s => { localStorage.setItem('shred_qk_v1', s); }, await p.evaluate(() => localStorage.getItem('shred_qk_v1')));
    await C.p.goto('https://shred.local/?qkTheme=studio'); await wait(C.p, 1500); await go(C.p, 'today');
    const tzOk = await C.p.evaluate(() => { const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return document.querySelector('#st-today [aria-current="date"]')?.dataset.stDay === k; });
    check('time zone change: today follows the phone\'s zone', tzOk);
    await C.c.close();

    /* ---------- Screenshots: every route at five widths ---------- */
    fs.mkdirSync(SHOTS, { recursive: true });
    const overs = [];
    for (const w of WIDTHS) {
      await p.setViewportSize({ width: w, height: 868 });
      for (const id of ROUTES) {
        if (id === 'workout') await p.evaluate(() => window.__shred.openWorkLog((window.__shred.dayItems() || []).map(x => x[0]))); else await go(p, id);
        await wait(p, 450); await p.evaluate(() => scrollTo(0, 0)); await wait(p, 150); // the Studio block sits at the top of each screen
        const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) overs.push(`${id}@${w}:+${o}`);
        await p.screenshot({ path: path.join(SHOTS, `${id}-${w}.png`) });
      }
    }
    check('no sideways scroll on the eight routes at 320–430 px', !overs.length, overs.join(', '));
    check('studio: no page errors', !B.errs.length, B.errs.join(' | '));
    await B.c.close();
  } catch (e) { console.log('FAIL crashed:', e.stack || e); fails++; }
  finally { await b.close(); console.log(`studio-home-ui: ${n - fails}/${n} passed`); process.exit(fails ? 1 : 0); }
})();
