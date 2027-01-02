// One page to add, change and remove a food (28 Dec 2026): results straight under the search box, a typed amount with the
// number pad open, Add / Save / Remove always in view, and the diet plan at the day's own calories. Made-up data.
// Run: node tests/food-page-ui.cjs
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs');
let bad = 0; const check = (m, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${m}${ok ? '' : ' ' + JSON.stringify(d).slice(0, 300)}`); };
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 667 }, hasTouch: true, timezoneId: 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
    await serve(c); await c.addInitScript(() => { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); });
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred);
    await p.evaluate(x => localStorage.setItem('shred_qk_v1', x), JSON.stringify(await eightWeeks())); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await p.waitForTimeout(900);
    const wait = (t = 350) => p.waitForTimeout(t), box = s => p.evaluate(s => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r && r.height ? { top: r.top, bottom: r.bottom } : null; }, s);
    const st = () => p.evaluate(() => ({ amount: document.querySelector('#fsAmount')?.value, serve: document.querySelector('#fsServe')?.textContent, kcal: +document.querySelector('.fs-kcal .num')?.textContent.replace(/[^\d]/g, ''), focus: document.activeElement?.id }));
    const log = () => p.evaluate(() => window.__shred.S.food.log.map(e => ({ id: e.id, name: e.name, servings: e.opts?.servings, kcal: Math.round(e.kcal) })));
    await p.click('.tabs [data-tab=food]'); await wait();
    await p.tap('[data-dock=search]'); await wait(); // 1 Jan 2027, deliberate (QK: Nutrition like MacroFactor): the search box is on the add page, one tap from the bar
    check('the search box is ready to type in', await p.evaluate(() => document.activeElement.id) === 'foodSearch');
    const last = (await p.evaluate(() => [...window.__shred.S.food.log].sort((a, z) => z.at - a.at)[0].name));
    check('recent foods show under the box, the last one logged first', (await p.innerText('#foodAdd [data-pick^="rec:0"] b')) === last, last);
    await p.type('#foodSearch', 'roti', { delay: 20 }); await wait();
    const hit = await box('#foodResults .food-hit');
    check('the first result shows above an open keyboard (on a small iPhone)', hit && hit.top > 0 && hit.top < 667 - 300, hit);
    const n0 = (await log()).length;
    await p.tap('#foodResults .food-hit[data-ref]'); await wait();
    let s = await st(); const one = s.kcal; check('the amount is ready to type over', s.focus === 'fsAmount' && s.amount === '1', s);
    await p.keyboard.type('3'); await wait(100); s = await st();
    check('typing 3 replaces the 1 and triples the calories', s.amount === '3' && /^3 /.test(s.serve) && Math.abs(s.kcal - 3 * one) <= 2, { s, one });
    await p.fill('#fsAmount', '99'); await p.$eval('#fsAmount', e => e.blur()); check('99 shows as the 20 that is counted', (await st()).amount === '20', await st());
    await p.fill('#fsAmount', ''); check('an empty box counts the last amount, never zero', (await st()).kcal > 0);
    await p.fill('#fsAmount', '3'); await p.tap('#foodSheetBody [data-step="-0.5"]'); check('− moves the same number', (await st()).amount === '2.5', await st());
    const add = await box('#fsSave'); check('Add is in view without scrolling, and there is no Remove on a new food', add && add.bottom <= 667 && !(await p.$('#fsRemove')), add);
    await p.tap('.fs-more > summary'); await p.fill('#fsAmount', '2'); check('More stays open while the amount changes', await p.$eval('.fs-more', d => d.open));
    await p.tap('#fsSave'); await wait(600);
    let L = await log(); const e = L[L.length - 1]; check('added once, with the typed amount', L.length === n0 + 1 && e.servings === 2, e);
    const openIt = async () => { await p.evaluate(id => { document.querySelector('#foodLogPage').open = true; document.querySelector(`[data-edit="${id}"]`).click(); }, e.id); await wait(); };
    await openIt(); await p.fill('#fsAmount', '1.5'); await p.tap('#fsSave'); await wait(600);
    L = await log(); check('changing it keeps one entry', L.length === n0 + 1 && L.find(x => x.id === e.id)?.servings === 1.5, L.slice(-1));
    await openIt(); await p.tap('#fsRemove'); await wait(500); check('Remove takes it off', !(await log()).some(x => x.id === e.id));
    await p.getByText('Undo', { exact: true }).last().click(); await wait(); check('Undo puts it back', (await log()).some(x => x.id === e.id));
    // The diet plan follows the target.
    const planNow = () => p.evaluate(() => { const S = window.__shred.S, t = S.food.plan?.target; return t && { target: t.kcal, day: Math.round(S.food.plan.day.kcal), titles: S.food.plan.meals.map(m => m.options[0]?.title) }; });
    await p.evaluate(() => { document.querySelector('#planToday [data-plan=start]')?.click(); }); await wait();
    for (let i = 0; i < 14 && !(await planNow()); i++) { await p.evaluate(() => { const m = document.querySelector('[data-plan=make]'), nx = document.querySelector('[data-plan=next], [data-planstep=next]'); (m || nx || document.querySelector('#foodPlan .cta'))?.click(); }); await wait(200); }
    const before = await planNow(); check('a plan was made', !!before, await p.evaluate(() => document.querySelector('#foodPlan')?.innerText.slice(0, 300)));
    if (before) {
      const redraw = () => p.evaluate(() => { [...document.querySelectorAll('.tabs [data-tab]')].find(b => b.dataset.tab !== 'food').click(); document.querySelector('.tabs [data-tab=food]').click(); });
      await p.evaluate(k => { window.__shred.S.profile.kcalAdjust = (+window.__shred.S.profile.kcalAdjust || 0) - 200; }, 0); await redraw(); await wait(600);
      const after = await planNow(); check('the target drops: the plan drops with it, no button to find', after.target < before.target && Math.abs(after.day - after.target) / after.target < 0.1, { before, after });
      await p.evaluate(() => { window.__shred.S.food.plan.byCoach = true; window.__shred.S.profile.kcalAdjust -= 100; }); await redraw(); await wait(600);
      check('a plan the coach edited is left alone', (await planNow()).target === after.target, await planNow());
    }
    check('no page errors', !errs.length, errs);
  } finally { await b.close(); }
  console.log(bad ? `${bad} FAILED` : 'All food page checks passed.'); process.exit(bad ? 1 : 0);
})();
