// Training screen order (15 Dec 2026, launch brief §04): date and Today at the top, the week, the selected day's workout /
// steps / calories, then the plan and its one action. Pass condition: on 390 × 844 at default text size, all of these are
// visible without scrolling; on 320 × 568 the calendar, figures and plan heading come first. Specialist check tools are
// folded under "More training tools". Synthetic data only.
// Run: node tests/train-layout-1215.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

async function open(b, w, h) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T14:00:00+04:00') }); // afternoon: Home's one question isn't "Did you train yesterday?"
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // A returning everyday client: a programme, 6,420 steps today, one meal logged.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), k = new Date(now - new Date(now).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    S.program = { id: 'strengthBuilder', start: now - 20 * 864e5, blockStart: now - 20 * 864e5, block: 1, log: [], days: 4 }; S.profile.weightKg = 80; S.profile.heightCm = 178; S.profile.age = 32; S.profile.dietGoal = 'lose'; S.profile.pain = [];
    S.food ||= {}; S.food.steps = { ...(S.food.steps || {}), [k]: 6420 }; S.food.log = [...(S.food.log || []), { id: 'tl1', at: now - 3 * 36e5, ref: { t: 'dish', id: 'chai' }, opts: { servings: 1 }, fibre: 0, /* 28 Dec 2026: a real logged meal always has its food reference; Nutrition is opened below */ name: 'Chai', kcal: 140, protein: 4, carbs: 18, fat: 5, meal: 'Breakfast', label: '1 cup' }];
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700);
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  return { c, p, errs };
}
const box = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { top: r.top, bottom: r.bottom } : null; }, s);

(async () => {
  const b = await launch();
  { const { c, p, errs } = await open(b, 390, 844);
    const order = await p.evaluate(() => ['#trainTitle', '#trainCal', '#trainFigs', '#nextCard', '#progHero', '#trainMore'].map(s => { const e = document.querySelector(s); return e ? [...document.querySelectorAll('#train *')].indexOf(e) : -1; }));
    check('DOM order: date, week, figures, plan card, programme, more tools', order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), JSON.stringify(order));
    for (const [name, s] of [['date', '#trainTitle'], ['week', '#trainCal .tcal-strip'], ['figures', '#trainFigs'], ['plan title', '#nextTitle'], ['primary action', '#nextBtn']]) {
      const r = await box(p, s); check(`390×844: ${name} visible without scrolling`, !!r && r.top >= 0 && r.bottom <= 844, JSON.stringify(r)); }
    const figs = await p.innerText('#trainFigs');
    // 28 Dec 2026: since 27 Dec (QK: "way too crowded") each of today's figures is said once: steps here with a bar, the
    // workout on its own card just below, calories on Nutrition. All three are still checked, each where it now is.
    check('figures: steps against goal', /6,420 \/ [\d,]+/.test(figs), figs);
    check('today\'s workout state is on its card', await p.isVisible('#nextTitle') && (await p.innerText('#nextTitle')).trim() !== '' && await p.isVisible('#nextBtn'), await p.innerText('#nextCard'));
    const bar = await p.evaluate(() => { const g = +document.querySelector('#trainFigs').innerText.replace(/,/g, '').match(/6420 \/ (\d+)/)?.[1], i = document.querySelector('#trainFigs .lg-bar-track i'); return { w: parseFloat(i?.style.width), want: Math.min(100, Math.round(6420 / g * 100)) }; });
    check('figures: the bar shows how far today\'s steps have come', bar.w === bar.want, JSON.stringify(bar));
    await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500); const food = (await p.innerText('#foodToday')).replace(/\s+/g, ' ');
    check('calories eaten and left are on Nutrition', /\b140\b/.test(food) && /kcal/i.test(food) && /left/i.test(food), food);
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    check('date line says Today', /Today/.test(await p.innerText('#trainTitle')));
    check('specialist check tools are folded away', !(await p.isVisible('#bodyMapTile')) && !!(await p.$('#trainMore #bodyMapTile')));
    // A past day: eaten only, never today's target; the Today control appears and brings it back.
    const past = await p.$('#trainCal .tcal-d[data-tcal="-2"]');
    if (past) { await past.click(); await p.waitForTimeout(400);
      const pf = await p.innerText('#trainFigs');
      check('past day: no calorie target applied to it', !/ \/ [\d,]+ kcal/.test(pf), pf);
      check('past day: Today control shows', await p.isVisible('#trainTodayBtn'));
      await p.click('#trainTodayBtn'); await p.waitForTimeout(300);
      check('Today control returns to today', /Today/.test(await p.innerText('#trainTitle')) && !(await p.isVisible('#trainTodayBtn'))); }
    else check('past day cell exists', false);
    check('no JavaScript errors (390)', !errs.length, errs.join(' | '));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'train-390.png') });
    await c.close(); }
  { const { c, p, errs } = await open(b, 320, 568);
    const cal = await box(p, '#trainCal .tcal-strip'), figs = await box(p, '#trainFigs'), head = await box(p, '#nextTitle'), btn = await box(p, '#nextBtn');
    check('320×568: calendar and figures first, inside the screen', !!cal && !!figs && cal.bottom <= 568 && figs.top < 568, JSON.stringify({ cal, figs }));
    check('320×568: plan heading starts within the first screen', !!head && head.top < 568, JSON.stringify(head));
    check('320×568: action within one short scroll', !!btn && btn.bottom <= 568 * 1.6, JSON.stringify(btn));
    check('no JavaScript errors (320)', !errs.length, errs.join(' | '));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'train-320.png') });
    await c.close(); }
  await b.close();
  console.log(fails ? `train-layout-1215: ${fails} failed` : 'train-layout-1215: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL run', e.message); process.exit(1); });
