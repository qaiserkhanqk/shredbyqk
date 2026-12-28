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
      check('supplements show once on the page', (seen.match(/supplement/gi) || []).length === 1, (seen.match(/.{0,30}supplement.{0,30}/gi) || []).join(' | '));
      check('a normal one is its name and one button, nothing more', /^Magnesium\s+Not taken$/.test((await p.innerText('[data-suppitem=a]')).trim()), await p.innerText('[data-suppitem=a]'));
      check('a dose over the limit still warns on the page, once', (await p.$$('[data-suppitem=c] .supp-warn')).length === 1 && /4,000 IU/.test(await p.innerText('[data-suppitem=c]')));
      await p.click('[data-suppitem=a] button'); await wait(p);
      check('one tap: Taken, and saved', /✓ Taken/.test(await p.innerText('[data-suppitem=a]')) && await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('shred_qk_v1')).food.supp.ticks).flat().includes('a')));
      check('ticking does not open the Supplements page', !(await p.$eval('#suppPage', d => d.open)));
      await p.$eval('#suppToday', e => e.scrollIntoView({ block: 'center' })); const y = await p.evaluate(() => scrollY);
      await p.click('#suppToday [data-suppmanage]'); await wait(p);
      check('Edit opens the Supplements page', await vis(p, '#mySupp') && await p.$eval('#suppPage', d => d.open));
      check('suggestions are names only until tapped', (await p.$$('#suppIdeas [data-supp]')).length > 0 && !(await vis(p, '#suppIdeas [data-supptake]')));
      await p.click('#suppIdeas [data-supp] > summary'); await wait(p); const id = await p.$eval('#suppIdeas [data-supp][open]', e => e.dataset.supp);
      check('a tapped one shows its dose with Add beside it', await vis(p, `[data-supp=${id}] [data-supptake]`) && await vis(p, `[data-supp=${id}] .data`));
      await p.click(`[data-supp=${id}] [data-supptake]`); await wait(p);
      check('Add puts it on the list, not marked as taken', await p.evaluate(() => { const f = window.__shred.S.food.supp; return f.mine.length === 3 && !Object.values(f.ticks).flat().includes(f.mine[2].id); }));
      await p.click('#suppPage > summary'); await wait(p);
      check('the cross goes back to the same place, and the new one is in the list', Math.abs(await p.evaluate(() => scrollY) - y) < 60 && (await p.$$('#suppToday .supp-row')).length === 3);
      check('no closed Supplements row left on the page', !(await vis(p, '#suppPage')));
      // The meal maker
      await p.click('#planToday [data-plan=start]'); await wait(p);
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
      await p.click('#planToday [data-fullplan]'); await wait(p); check('Full plan opens the page with the plan\'s meals', await vis(p, '#foodLog [data-planate], #foodLog .planned')); await p.click('#foodLogPage > summary'); await wait(p);
      await p.click('#foodRest > summary'); await wait(p);
      const names = await p.$$eval('#foodRest > .fold-body > details > summary', e => e.map(x => x.innerText.trim()));
      check('the page behind is a short list of names, each once', new Set(names).size === names.length && names.length === 4, names.join());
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
      check('nothing saved: one line with Add', /Add/.test(await p.innerText('#suppToday')) && !(await p.$('.supp-row')));
      // 28 Dec 2026 (QK: "Yes, move it"): Today's food is one row that opens as a page; logging stays on Nutrition.
      check("Today's food is one row with its count, and closed", !(await vis(p, '#foodLog')) && /Today.s food[\s\S]*2/.test(await p.innerText('#foodLogPage > summary')), await p.innerText('#foodLogPage > summary'));
      const N0 = await p.evaluate(() => window.__shred.S.food.log.length); await p.click('#foodIdeas [data-pidea]'); await wait(p);
      check('a protein idea is still one tap on Nutrition, and the count follows', await p.evaluate(() => window.__shred.S.food.log.length) === N0 + 1 && /3/.test(await p.innerText('#foodLogN')));
      await p.click('#foodLogPage > summary'); await wait(p); check('one tap opens the list as a page', await vis(p, '#foodLog [data-edit]') && await p.$eval('#foodLogPage', e => e.getBoundingClientRect().top === 0));
      await p.click('#foodLog [data-del]'); await wait(p); check('a food can be taken off there, and the page stays open', await p.evaluate(() => window.__shred.S.food.log.length) === N0 && await vis(p, '#foodLog'));
      await p.click('#foodLog .meal-empty [data-addmeal]'); await wait(p, 600);
      check('+ Snack closes the page and lands in the search box', !(await vis(p, '#foodLog')) && await p.evaluate(() => { const i = document.querySelector('#foodSearch'), r = i.getBoundingClientRect(); return document.activeElement === i && r.top > 0 && r.bottom < innerHeight; }));
      await p.click('.tabs [data-tab=food]'); await wait(p, 400);
      check('the water buttons stay inside their card', await p.evaluate(() => { const c = document.querySelector('#foodDaily').getBoundingClientRect(), b = [...document.querySelectorAll('#foodDaily [data-water]')].pop().getBoundingClientRect(); return b.right <= c.right - 10; }));
      const h = await p.evaluate(() => document.documentElement.scrollHeight); console.log(`     page height with nothing saved: ${h}`);
      check('the page is shorter than it was (2,033 on 27 Dec; about a screen and a half now)', h < 1500, String(h));
      check('no page errors (none)', !errs.length, errs.join(' | ')); await c.close(); }
  } catch (e) { check('ran without stopping', false, e.message.slice(0, 500)); } finally { await b.close(); }
  console.log(`${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
