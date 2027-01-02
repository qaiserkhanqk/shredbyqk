// 28 Dec 2026 (QK: "still way too long… supplements come twice… it should be just magnesium, taken, not taken… keep the
// meal maker more interactive and more simple"). What a member sees: folds are not held open (qk_meopen = 0).
// Made-up data. Run: node tests/nutrition-simple-ui.cjs
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs');
let n = 0, bad = 0; const check = (m, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c ? '' : ' ' + x}`); };
const MINE = [{ id: 'a', name: 'Magnesium', dose: '200 mg', time: '', at: 1 }, { id: 'c', name: 'Vitamin D3', dose: '9000 IU', time: '', at: 1 }];
async function open(b, supp, h = 844) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: h < 700 ? 375 : 390, height: h }, hasTouch: true, timezoneId: 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
  await serve(c); await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); } catch {} });
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred);
  const S = JSON.parse(JSON.stringify(await eightWeeks())); S.food.supp = supp;
  await p.evaluate(x => localStorage.setItem('shred_qk_v1', x), JSON.stringify(S)); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await p.waitForTimeout(1200);
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(600); return { c, p, errs };
}
const wait = (p, t = 250) => p.waitForTimeout(t), vis = (p, s) => p.isVisible(s).catch(() => false);
(async () => {
  const b = await launch();
  try {
    { const { c, p, errs } = await open(b, { flags: [], confirmedNone: true, mine: MINE });
      const seen = await p.evaluate(() => document.querySelector('#food').innerText);
      // 1 Jan 2027, deliberate (QK: supplements "clean, taken, not taken, with quantity", the recommended ones under them, and a way to
      // add more; js/supptoday-ui.js). So the card has its heading and one Add button, and a row has its amount between name and button.
      check('supplements show once on the page: the heading and the Add button, nothing else', (seen.match(/.*supplement.*/gi) || []).map(x => x.trim()).join('|') === 'Supplements|+ Add supplement', (seen.match(/.{0,30}supplement.{0,30}/gi) || []).join(' | '));
      check('a normal one is its name, its amount and Not taken, nothing more', /^Magnesium\s+200 mg\s+Not taken$/.test((await p.innerText('[data-suppitem=a]')).trim()), await p.innerText('[data-suppitem=a]'));
      check('a dose over the limit still warns on the page, once', (await p.$$('[data-suppitem=c] .supp-warn')).length === 1 && /4,000 IU/.test(await p.innerText('[data-suppitem=c]')));
      await p.click('[data-suppitem=a] [data-suppmark]'); await wait(p);
      check('one tap: Taken, and saved', /✓ Taken/.test(await p.innerText('[data-suppitem=a]')) && await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('shred_qk_v1')).food.supp.ticks).flat().includes('a')));
      check('ticking does not open the Supplements page', !(await p.$eval('#suppPage', d => d.open)));
      await p.$eval('#suppToday [data-suppmanage]', e => e.scrollIntoView({ block: 'center' })); /* 1 Jan 2027: the card is taller than half a screen now, so Edit itself is brought into view; before, the tap scrolled first and y was read too early */ const y = await p.evaluate(() => scrollY);
      await p.click('#suppToday [data-suppmanage]'); await wait(p);
      check('Edit opens the Supplements page', await vis(p, '#mySupp') && await p.$eval('#suppPage', d => d.open));
      check('suggestions are names only until tapped', (await p.$$('#suppIdeas [data-supp]')).length > 0 && !(await vis(p, '#suppIdeas [data-supptake]')));
      await p.click('#suppIdeas [data-supp] > summary'); await wait(p); const id = await p.$eval('#suppIdeas [data-supp][open]', e => e.dataset.supp);
      check('a tapped one shows its dose with Add beside it', await vis(p, `[data-supp=${id}] [data-supptake]`) && await vis(p, `[data-supp=${id}] .data`));
      await p.click(`[data-supp=${id}] [data-supptake]`); await wait(p);
      check('Add puts it on the list, not marked as taken', await p.evaluate(() => { const f = window.__shred.S.food.supp; return f.mine.length === 3 && !Object.values(f.ticks).flat().includes(f.mine[2].id); }));
      await p.click('#suppPage > summary'); await wait(p);
      check('the cross goes back to the same place, and the new one is in the list', Math.abs(await p.evaluate(() => scrollY) - y) < 60 && (await p.$$('#suppToday [data-suppitem]')).length === 3 /* the saved ones; suggestions are rows too since 1 Jan 2027 */);
      check('no closed Supplements row left on the page', !(await vis(p, '#suppPage')));
      // The meal maker
      // 1 Jan 2027, deliberate (QK: Nutrition like MacroFactor, js/foodviews.js): the meal maker is under Plan.
      await p.click('[data-fview=plan]'); await wait(p); await p.click('#planToday [data-plan=start]'); await wait(p);
      const q = () => p.$$eval('#foodPlan .plan-q', e => e.map(x => x.dataset.pq).join());
      check('the meal maker asks one question at a time', await q() === 'diet', await q());
      await p.click('[data-pdiet=nobeef]'); await wait(p);
      check('one tap moves on to what they can\'t eat, and no plan can be made before that', await q() === 'avoid' && !(await vis(p, '#foodPlan [data-plan=make]')), await q());
      await p.click('[data-pavoid]:nth-child(3)'); await wait(p); const av = await p.evaluate(() => document.querySelector('[data-pavoid][aria-pressed=true]')?.dataset.pavoid);
      await p.click('[data-pgo="1"]'); await wait(p); check('then meals a day, and the plan can be made from here', await q() === 'meals' && await vis(p, '.plan-now-btn'), await q());
      await p.click('[data-pgo="-1"]'); await wait(p); check('Back keeps the answers', await q() === 'avoid' && await p.getAttribute(`[data-pavoid=${av}]`, 'aria-pressed') === 'true');
      await p.click('[data-pgo="1"]'); await wait(p); await p.click('[data-pmeals="3"]'); await wait(p); await p.click('.plan-now-btn'); await wait(p, 600);
      const pl = await p.evaluate(() => ({ m: window.__shred.S.food.plan?.meals.length, a: window.__shred.S.food.planAnswers, beef: /Beef/.test(JSON.stringify(window.__shred.S.food.plan)), open: document.querySelectorAll('#food details.fold-more[open]').length }));
      check('the plan follows the answers, and the page closes onto the next meal', pl.m === 3 && !pl.beef && pl.a.avoid.includes(av) && pl.a.diet === 'nobeef' && pl.open === 0 && await vis(p, '#planToday .pt-next'), JSON.stringify(pl));
      await p.click('#planToday [data-fullplan]'); await wait(p); check('Full plan shows the plan\'s meals with today\'s food', await vis(p, '#foodLog [data-planate], #foodLog .planned') && await p.$eval('#food', e => e.dataset.view) === 'today');
      await p.click('[data-fview=plan]'); await wait(p);
      const names = (await p.$$eval('#food > details > summary', e => e.filter(x => x.offsetHeight).map(x => x.innerText.trim())));
      check('under Plan: a short list of names, each once', new Set(names).size === names.length && names.length >= 3 && names.length <= 5, names.join());
      check('Training days stays in Me', await p.evaluate(() => !document.querySelector('#food #planCard') && !!document.querySelector('#progress #planCard')));
      check('no page errors', !errs.length, errs.join(' | ')); await c.close(); }
    { const { c, p, errs } = await open(b, { flags: ['meds'], mine: [MINE[0]] }, 667);
      check('a regular medicine: the pharmacist or doctor line stays on the page', /pharmacist or doctor/.test(await p.innerText('#suppToday')), await p.innerText('#suppToday'));
      await p.click('#suppToday [data-suppmanage]'); await wait(p); check('…and nothing can be added from the suggestions', !(await p.$('#suppIdeas [data-supptake]')) && /pharmacist or doctor/.test(await p.innerText('#suppGate')));
      check('no page errors (medicine)', !errs.length, errs.join(' | ')); await c.close(); }
    { const { c, p, errs } = await open(b, { flags: ['pregnant'], mine: [MINE[0]] });
      check('pregnant: the doctor or midwife line shows with the list', /doctor or midwife/.test(await p.innerText('#suppToday')), await p.innerText('#suppToday'));
      check('no page errors (pregnant)', !errs.length, errs.join(' | ')); await c.close(); }
    { const { c, p, errs } = await open(b, { flags: [], confirmedNone: true, mine: [] });
      check('nothing saved: Add is there, and nothing is shown as theirs', await vis(p, '#suppToday [data-suppadd]') && !(await p.$('[data-suppitem]')) && !/✓ Taken/.test(await p.innerText('#suppToday')));
      // 1 Jan 2027, deliberate (QK: Nutrition like MacroFactor, js/foodviews.js): the day's food is on the page itself again, under the numbers, as MacroFactor shows it.
      check("Today's food is on the page, with nothing to open", await vis(p, '#foodLog [data-edit]') && await p.$$eval('#foodLog [data-edit]', e => e.length) === 2);
      const N0 = await p.evaluate(() => window.__shred.S.food.log.length); // 1 Jan 2027, stricter (QK: ask food allergies once): no food idea before the answer.
      check('no food idea is offered before the allergy question is answered', !(await p.$('#foodIdeas [data-pidea]')) && await vis(p, '#foodAllergy [data-alg=none]')); await p.click('#foodAllergy [data-alg=none]'); await wait(p);
      // 1 Jan 2027, deliberate (the page is back under its limit): water, quick protein and the day's tags open from one row, which shows the water so far.
      check('the row says how much water, and is closed', /Water and more\s+0 L \/ [\d.]+ L/.test((await p.innerText('#foodExtra > summary')).trim()) && !(await vis(p, '#foodDaily')) && !(await vis(p, '#foodIdeas')), await p.innerText('#foodExtra > summary'));
      await p.click('#foodExtra > summary'); await wait(p); await p.click('#foodIdeas [data-pidea]'); await wait(p);
      check('a protein idea is one tap on that page, and the list follows', await p.evaluate(() => window.__shred.S.food.log.length) === N0 + 1 && await p.$$eval('#foodLog [data-edit]', e => e.length) === 3);
      check('the water buttons stay inside their card', await p.evaluate(() => { const c = document.querySelector('#foodDaily').getBoundingClientRect(), b = [...document.querySelectorAll('#foodDaily [data-water]')].pop().getBoundingClientRect(); return b.width > 0 && b.right <= c.right - 10; }));
      await p.click('#foodExtra > summary'); await wait(p);
      await p.click('#foodLog [data-del]'); await wait(p); check('a food can be taken off there, and the page stays open', await p.evaluate(() => window.__shred.S.food.log.length) === N0 && await vis(p, '#foodLog'));
      await p.click('#foodLog .meal-empty [data-addmeal]'); await wait(p, 600);
      check('+ Snack lands in the search box', await vis(p, '#foodAddPage') && await p.evaluate(() => { const i = document.querySelector('#foodSearch'), r = i.getBoundingClientRect(); return document.activeElement === i && r.top > 0 && r.bottom < innerHeight; }));
      await p.click('.tabs [data-tab=food]'); await wait(p, 400);
      const h = await p.evaluate(() => document.documentElement.scrollHeight); console.log(`     page height with nothing saved: ${h}`); console.log('     ' + await p.evaluate(() => [...document.querySelectorAll('#food > *')].filter(e => e.checkVisibility()).map(e => `${e.id || e.className} ${Math.round(e.getBoundingClientRect().height)}`).join(' | ')));
      check('the page is shorter than it was (2,033 on 27 Dec; about a screen and a half now)', h < 1600, String(h)); // 2 Jan 2027, deliberate: was 1500. QK saw the page at about 1,572 and said "keep the Nutrition page as it is"
      check('a doctor\'s fluid limit keeps the water card, with its line, on the page', await p.evaluate(async () => { const S = window.__shred.S, W = await import('/js/water.js'); S.profile.healthFlags = ['kidney']; window.__shred.tab('today'); window.__shred.tab('food'); await new Promise(r => setTimeout(r, 500)); const d = document.querySelector('#foodDaily'); return d.checkVisibility() && !d.closest('#foodExtra') && d.innerText.includes(W.waterPlan(S).text); }) === true);
      check('no page errors (none)', !errs.length, errs.join(' | ')); await c.close(); }
  } catch (e) { check('ran without stopping', false, e.message.slice(0, 500)); } finally { await b.close(); }
  console.log(`${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
