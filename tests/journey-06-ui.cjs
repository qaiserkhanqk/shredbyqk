// Acceptance journey 06 on the screen (23 Dec 2026): oil and sugar corrected in a shared dinner. Real typing and taps on
// a synthetic local profile; nothing leaves the machine.
//   shared dinner logged · "2 cups chai, 1 teaspoon sugar" asks "each cup or in total" and cannot be logged until
//   answered · "karahi mein tel kam tha" changes the logged karahi in place after one tap, never a second entry ·
//   spoons of oil in a shared pot ask "whole pot or my share" · a dish not in the log is not treated as a correction ·
//   "No, this is a new food" · the day's figure and the assistant's figure equal the log.
// Run through the shared browser: run-browser.sh "$PWD" tests/journey-06-ui.cjs Asia/Dubai
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); ok ? passes++ : fails++; };

async function open(b) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts|openai|anthropic/, r => r.fulfill({ status: 404, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-16T20:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 62, heightCm: 163, age: 31, sex: 'female', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 });
    S.food ||= {}; S.food.log = []; S.food.styleAsked = true; S.food.style = 'home';
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(700);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  return { c, p, errs };
}
const say = async (p, text) => { await p.fill('#foodSearch', text); await p.waitForTimeout(450); };
const log = p => p.evaluate(() => window.__shred.S.food.log.map(e => ({ id: e.id, dish: e.ref.id, name: e.name, opts: e.opts, kcal: e.kcal })));
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.log.map(e => ({ id: e.id, dish: e.ref.id, opts: e.opts, kcal: e.kcal })));
const sum = l => l.reduce((a, e) => a + e.kcal, 0);
const has = (v, n) => v != null && (typeof v === 'number' ? Math.abs(v - n) <= 1 : typeof v === 'object' ? Object.values(v).some(x => has(x, n)) : typeof v === 'string' ? v.replace(/,/g, '').includes(String(Math.round(n))) : false);

(async () => {
  const b = await launch();
  const { c, p, errs } = await open(b);

  // ---- Given: a shared dinner, logged
  await say(p, 'hum 4 the, chicken karahi aur 2 roti');
  check('the shared dinner is read as two foods', await p.locator('.meal-item').count() === 2, await p.locator('#foodResults').innerText().catch(() => ''));
  await p.click('#mealAddAll'); await p.waitForTimeout(400);
  let l = await log(p);
  check('two entries saved, the karahi divided by four', l.length === 2 && l.find(e => e.dish === 'chicken_karahi')?.opts.sharedBy === 4, l);

  // ---- Sugar for two cups is asked, and cannot be logged until answered
  await say(p, '2 cups chai with 1 teaspoon sugar');
  check('the sugar question is on the card', await p.locator('.meal-ask').count() === 1 && /each cup/i.test(await p.locator('.meal-ask').innerText()), await p.locator('#foodResults').innerText().catch(() => ''));
  check('no "Log it" while the question is open', await p.locator('#mealAddAll').count() === 0 && await p.locator('#mealWait').count() === 1);
  check('"sugar" is not also listed as "didn\'t catch"', !/Didn.t catch[^\n]*sugar/i.test(await p.locator('#foodResults').innerText()));
  check('nothing was saved by asking', (await log(p)).length === 2);
  const fits = await p.evaluate(() => { const r = document.querySelector('.meal-ask').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; });
  check('the question fits the screen', fits);
  await p.click('[data-sugarask$=":each"]'); await p.waitForTimeout(300);
  check('answered: the question goes and "Log it" comes back', await p.locator('.meal-ask').count() === 0 && await p.locator('#mealAddAll').count() === 1);
  await p.click('#mealAddAll'); await p.waitForTimeout(400);
  l = await log(p);
  const chai = l.find(e => e.dish === 'chai');
  check('the chai is saved once with one spoon a cup', l.length === 3 && !!chai && Math.abs(chai.opts.sugarTotal - 8.4) < 1e-6, chai);
  const plain = await p.evaluate(async () => (await import('/js/nutrition.js')).estimate({ t: 'dish', id: 'chai' }, { servings: 2, style: 'home' }).kcal);
  check('it counts less than the recipe\'s own sugar would', chai.kcal < plain, { chai: chai.kcal, plain });

  // ---- The oil is corrected: shown first, changed in place on one tap
  const before = await log(p), karahiWas = before.find(e => e.dish === 'chicken_karahi');
  await say(p, 'karahi mein tel kam tha');
  check('the correction card shows, not a new meal', await p.locator('#fixCard').count() === 1 && await p.locator('.meal-item').count() === 0, await p.locator('#foodResults').innerText().catch(() => ''));
  check('it names the karahi and "less oil"', /karahi/i.test(await p.locator('#fixCard').innerText()) && /less oil/i.test(await p.locator('#fixCard').innerText()));
  check('nothing changes before the tap', JSON.stringify(await log(p)) === JSON.stringify(before));
  await p.click('#fixApply'); await p.waitForTimeout(400);
  l = await log(p);
  const karahi = l.find(e => e.dish === 'chicken_karahi');
  check('still three entries with the same ids', l.length === 3 && l.map(e => e.id).join() === before.map(e => e.id).join(), l.map(e => e.id));
  check('the karahi is marked less oil, still her quarter, and counts less', karahi.opts.oil === 'less' && karahi.opts.sharedBy === 4 && karahi.kcal < karahiWas.kcal, karahi);
  check('the rotis and the chai did not move', ['roti', 'chai'].every(d => l.find(e => e.dish === d).kcal === before.find(e => e.dish === d).kcal));
  check('the change is saved to the phone', JSON.stringify((await stored(p)).find(e => e.dish === 'chicken_karahi').opts) === JSON.stringify(karahi.opts));
  check('the box is cleared after the change', (await p.inputValue('#foodSearch')) === '');

  // ---- Spoons of oil in a shared pot: asked, not guessed
  await say(p, 'karahi mein sirf 2 chammach tel tha');
  check('"whole pot or your share" is asked', await p.locator('#fixAsk').count() === 1 && /pot/i.test(await p.locator('#fixAsk').innerText()) && await p.locator('#fixApply').count() === 0, await p.locator('#foodResults').innerText().catch(() => ''));
  check('nothing changes while it is asked', JSON.stringify(await log(p)) === JSON.stringify(l));
  await p.click('[data-fixanswer=pot]'); await p.waitForTimeout(300);
  check('answered: "Change it" appears', await p.locator('#fixApply').count() === 1);
  await p.click('#fixApply'); await p.waitForTimeout(400);
  const l2 = await log(p), k2 = l2.find(e => e.dish === 'chicken_karahi');
  check('her quarter of the two spoons is saved, in the same entry', l2.length === 3 && Math.abs(k2.opts.fatTotal - 14 / 4) < 1e-6 && k2.id === karahi.id, k2);

  // ---- Refusals
  await say(p, 'the biryani had less oil');
  check('a dish that is not in the log is not offered as a correction', await p.locator('#fixCard').count() === 0);
  await say(p, 'the roti had less oil');
  check('a dish without cooking oil says so and offers no change', await p.locator('#fixRefuse').count() === 1 && await p.locator('#fixApply').count() === 0, await p.locator('#foodResults').innerText().catch(() => ''));
  await say(p, 'karahi was oily');
  check('a correction is offered', await p.locator('#fixCard').count() === 1);
  await p.click('#fixNew'); await p.waitForTimeout(300);
  check('"No, this is a new food" leaves the log alone and reads the words as a meal', await p.locator('#fixCard').count() === 0 && JSON.stringify(await log(p)) === JSON.stringify(l2));
  await say(p, '');

  // ---- One total everywhere
  const figs = await p.evaluate(async () => { const F = await import('/js/food.js'); const d = new Date(), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // dayFigures needs the day asked for (the first draft of this test passed none, so it read no day)
    return { day: F.dayFigures?.(key), chat: F.chatFoodToday?.() }; });
  const total = sum(l2);
  check('the day\'s figure equals the log', has(figs.day, total), { total, day: figs.day });
  check('the assistant\'s figure equals the log', has(figs.chat, total), { total, chat: figs.chat });
  await p.click('.tabs [data-tab=home]').catch(() => {}); await p.waitForTimeout(400);
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400);
  check('after leaving and coming back the log is the same three entries', JSON.stringify(await log(p)) === JSON.stringify(l2));
  check('no page errors', errs.length === 0, errs);

  await c.close(); await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
