// Nutrition order and inline supplements (15 Dec 2026, launch brief §05). Synthetic data only.
// Order: the date and the day's progress, My diet plan (next meal with Ate it and Swap, the other meals as short rows
// with their status), My supplements (the client's own saved items: Taken, Skip, then the status, time and Undo),
// then logging, the food log and everything else.
// Pass condition: on 390 × 844 with a four-meal plan and six saved supplements, the supplements heading and the first
// item are on screen without scrolling. Tracking needs no fold, sheet or confirmation. A future day shows no ticks.
// Run: node tests/nutrition-layout-1215.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

const SIX = [ // the client's own saved list; creatine at 25 g is above the usual range, so it carries a warning
  { id: 's1', name: 'Creatine monohydrate', dose: '25 g', time: 'morning' }, { id: 's2', name: 'Vitamin D3', dose: '1000 IU', time: 'meal' },
  { id: 's3', name: 'Omega-3 fish oil', dose: '1 g', time: 'meal' }, { id: 's4', name: 'Magnesium glycinate', dose: '200 mg', time: 'evening' },
  { id: 's5', name: 'Whey protein', dose: '30 g', time: 'training' }, { id: 's6', name: 'A very long supplement name from a local pharmacy shelf', dose: '1 tablet', time: '' },
];

async function open(b, { w = 390, h = 844, age = 32, mine = SIX, plan = true } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T11:00:00+04:00') }); // late morning: breakfast logged, lunch next
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(({ age, mine }) => { const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 80, heightCm: 178, age, sex: 'male', dietGoal: 'lose' });
    S.food ||= {}; S.food.supp = { flags: [], confirmedNone: true, mine: mine.map(m => ({ ...m, at: Date.now() - 864e5 })) };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, { age, mine });
  await p.reload(); await p.waitForTimeout(700);
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  if (plan) { // a four-meal plan made through the app's own form
    await p.click('[data-plan=start]'); await p.waitForTimeout(250);
    await p.click('#foodPlan [data-pmeals="4"]'); await p.click('#foodPlan [data-plan=make]'); await p.waitForTimeout(400);
    // breakfast eaten from the plan, so the next meal is lunch
    await p.evaluate(async () => { const S = window.__shred.S, m = S.food.plan.meals.findIndex(x => x.name === 'Breakfast'); if (m >= 0) document.querySelector(`#planToday [data-planate="${m}"]`)?.click(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  }
  return { c, p, errs };
}
const box = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY) } : null; }, s);
const S = p => p.evaluate(() => window.__shred.S.food.supp);

(async () => {
  const b = await launch();
  { const { c, p, errs } = await open(b);
    // 19 Dec 2026, deliberate change (QK final brief §6): "Snap your meal" (the add bar) comes right under the date and
    // the day's numbers, before the plan and supplements. Was: date, progress, plan, supplements, then the add bar.
    const order = await p.evaluate(() => ['#foodCal', '#foodToday', '#foodAddBar', '#planToday', '#suppToday', '#foodLog', '#foodSupp'].map(s => { const e = document.querySelector(s); return e ? [...document.querySelectorAll('#food *')].indexOf(e) : -1; }));
    check('order: date, progress, Snap and the other ways to add, diet plan, supplements, the food log and Manage supplements', order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), JSON.stringify(order));
    check('no card between the diet plan and supplements', await p.evaluate(() => document.querySelector('#planToday').parentElement === document.querySelector('#suppToday').parentElement));
    // The tab bar is fixed over the bottom of the screen, so "on screen" means above it, not above 844.
    const head = await box(p, '#suppToday .card-head'), first = await box(p, '#suppToday .supp-row'), bar = await p.evaluate(() => Math.round(document.querySelector('.tabs')?.getBoundingClientRect().top || innerHeight));
    // 19 Dec 2026, deliberate change (QK final brief §6 puts "Snap your meal" right under the date and the day's numbers,
    // then the plan and supplements): Snap is now the thing on screen without scrolling; the supplements follow the plan
    // with no card between them and are reached with one short scroll. Was: supplements heading and first item above
    // the tab bar without scrolling (15 Dec 2026, launch brief §05), which the newer order cannot also meet at 390 × 844.
    // (This test has no photo server, so the Snap button itself is hidden; its row is the top of the add bar.)
    const snapBox = await box(p, '#foodAddBar');
    check('390×844, four meals, six supplements: the add bar where Snap your meal sits starts on screen without scrolling', !!snapBox && snapBox.top + 72 <= bar, JSON.stringify({ snapBox, bar }));
    check('…and the supplements heading and first item are within one more screen', !!head && !!first && first.bottom <= bar + 844, JSON.stringify({ head, first, bar }));
    const pt = await p.innerText('#planToday');
    check('diet plan: the next meal is lunch, with Ate it and Swap', /Next/i.test(pt) && /lunch/i.test(pt) && !!(await p.$('#planToday .pt-next [data-planate]')) && !!(await p.$('#planToday .pt-next [data-planswap]')), pt.slice(0, 200));
    // Four meals: the next one, then the other three on one line with their status (brief: "a compact meal summary").
    check('diet plan: the other meals on one line with their status (breakfast logged)', (await p.$$('#planToday .pt-sum [data-meal]')).length === 3 && !!(await p.$('#planToday .pt-chip.done[data-meal=Breakfast]')), pt);
    check('one obvious Log food control near the top', !!(await p.$('#planToday [data-logfood]')));
    check('supplements: six saved items, each with Taken and Skip', (await p.$$('#suppToday .supp-row')).length === 6 && (await p.$$('#suppToday [data-suppmark$="|taken"]')).length === 6 && (await p.$$('#suppToday [data-suppmark$="|skip"]')).length === 6);
    check('supplements: the creatine dose above the usual range is flagged at the item', /above|usual/i.test(await p.innerText('#suppToday [data-suppitem=s1]')), await p.innerText('#suppToday [data-suppitem=s1]'));
    check('supplements: the long name wraps without hiding the buttons', await p.isVisible('#suppToday [data-suppitem=s6] [data-suppmark="s6|taken"]'));
    // Taken: one tap, status with a time and Undo, saved; no fold opened, no sheet.
    await p.$eval('#suppToday [data-suppitem=s2]', e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(100);
    const y0 = await p.evaluate(() => scrollY);
    await p.click('#suppToday [data-suppmark="s2|taken"]'); await p.waitForTimeout(150);
    let row = await p.innerText('#suppToday [data-suppitem=s2]'), st = await S(p);
    check('Taken: one tap shows Taken, the time and Undo', /Taken/.test(row) && /\d{2}:\d{2}/.test(row) && !!(await p.$('#suppToday [data-suppmark="s2|undo"]')), row);
    check('Taken: saved for today (ticks and the timed mark)', (st.ticks?.['2026-12-15'] || []).includes('s2') && st.marks?.['2026-12-15']?.s2?.s === 'taken' && st.marks['2026-12-15'].s2.at > 0, JSON.stringify(st.marks));
    check('Taken: the page did not jump and no sheet opened', Math.abs(await p.evaluate(() => scrollY) - y0) < 4 && !(await p.isVisible('#rsheet').catch(() => false)));
    check('Taken: focus lands on Undo for the same item', await p.evaluate(() => document.activeElement?.dataset?.suppmark) === 's2|undo');
    await p.click('#suppToday [data-suppmark="s2|taken"]').catch(() => {}); // a retried tap: the button is gone, nothing doubles
    st = await S(p); check('a retried tap does not double the record', (st.ticks['2026-12-15'] || []).filter(x => x === 's2').length === 1);
    // Skip is not "not yet", and is not taken.
    await p.click('#suppToday [data-suppmark="s3|skip"]'); await p.waitForTimeout(150);
    row = await p.innerText('#suppToday [data-suppitem=s3]'); st = await S(p);
    check('Skip: shows Skipped with Undo, not taken', /Skipped/.test(row) && !(st.ticks['2026-12-15'] || []).includes('s3') && st.marks['2026-12-15'].s3.s === 'skip', row);
    check('not yet marked is not shown as skipped', !/Skipped/.test(await p.innerText('#suppToday [data-suppitem=s4]')));
    // 19 Dec 2026: the UX audit's double-tap guard (ux-food) ignores a second tap on the same supplement within 700 ms, so a Skip
    // can no longer be undone by the same accidental double tap. A deliberate Undo comes later: wait past the guard.
    await p.waitForTimeout(750);
    await p.click('#suppToday [data-suppmark="s3|undo"]'); await p.waitForTimeout(150);
    st = await S(p); check('Undo: back to not marked, the record removed', !st.marks?.['2026-12-15']?.s3 && !!(await p.$('#suppToday [data-suppmark="s3|taken"]')));
    // The guide's own list stays in step (same store).
    check('Manage supplements opens the guide and list', !!(await p.$('#suppToday [data-suppmanage]')));
    await p.click('#suppToday [data-suppmanage]'); await p.waitForTimeout(200);
    check('…the guide is open', await p.$eval('#suppDet', d => d.open));
    // One tap logs the planned meal at its portions, with Undo that takes exactly those entries back off.
    { await p.evaluate(() => window.scrollTo(0, 0));
      const n0 = await p.evaluate(() => window.__shred.S.food.log.length);
      await p.click('#planToday .pt-next [data-planate]'); await p.waitForTimeout(200);
      const n1 = await p.evaluate(() => window.__shred.S.food.log.length);
      check('Ate it: one tap logs the planned meal', n1 > n0, `${n0} → ${n1}`);
      check('…and offers Undo right away', await p.isVisible('#toast .toast-act'));
      await p.click('#toast .toast-act'); await p.waitForTimeout(200);
      check('Undo: exactly those entries come off the log', await p.evaluate(() => window.__shred.S.food.log.length) === n0); }
    // A coming day: meals planned, no ticks.
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#foodCal [data-calday="-1"]').catch(() => {}); await p.waitForTimeout(250);
    const fut = await p.evaluate(() => ({ marks: document.querySelectorAll('#suppToday [data-suppmark]').length, ate: document.querySelectorAll('#planToday [data-planate]').length, txt: document.querySelector('#suppToday')?.innerText || '' }));
    check('a coming day: no Taken, Skip or Ate it buttons', fut.marks === 0 && fut.ate === 0, JSON.stringify(fut));
    check('no JavaScript errors', !errs.length, errs.join(' | '));
    if (process.env.SHOTS) { await p.click('#foodCal [data-calday="0"]').catch(() => {}); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200); await p.screenshot({ path: path.join(process.env.SHOTS, 'nutrition-390.png') }); await (await p.$('#planNow')).screenshot({ path: path.join(process.env.SHOTS, 'nutrition-plannow.png') }); }
    await c.close(); }
  { // Old ticks from before 15 Dec have no time: shown as Taken without inventing one.
    const { c, p, errs } = await open(b, { plan: false });
    await p.evaluate(async () => { const S = window.__shred.S; S.food.supp.ticks = { '2026-12-15': ['s1'] }; (await import('/js/food.js')).renderFood(); });
    await p.waitForTimeout(150);
    const row = await p.innerText('#suppToday [data-suppitem=s1]');
    check('legacy tick: Taken, no made-up time, Undo works', /Taken/.test(row) && !/\d{2}:\d{2}/.test(row) && !!(await p.$('#suppToday [data-suppmark="s1|undo"]')), row);
    check('no diet plan: a compact setup line, supplements still there', !!(await p.$('#planToday [data-plan=start]')) && (await p.$$('#suppToday .supp-row')).length === 6);
    check('no JavaScript errors (no plan)', !errs.length, errs.join(' | '));
    await c.close(); }
  { const { c, p, errs } = await open(b, { plan: false, mine: [] });
    // 27 Dec 2026, deliberate (QK: "way too crowded"): with nothing saved the card says nothing on the page; adding one is in the fold.
    check('nothing saved: no card and no made-up list; the supplements part is still there to add one', !(await p.isVisible('#suppToday')) && (await p.$$('#suppToday .supp-row')).length === 0 && !!(await p.$('#foodSupp')));
    check('no JavaScript errors (none saved)', !errs.length, errs.join(' | '));
    await c.close(); }
  { const { c, p, errs } = await open(b, { plan: false, age: 16 });
    check('under 18: no supplement tracking shown', !(await p.isVisible('#suppToday')) || !(await p.$('#suppToday .supp-row')));
    check('no JavaScript errors (under 18)', !errs.length, errs.join(' | '));
    await c.close(); }
  await b.close();
  console.log(fails ? `nutrition-layout-1215: ${fails} failed` : 'nutrition-layout-1215: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL run', e.message); process.exit(1); });
