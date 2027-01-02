// Nutrition laid out as MacroFactor is (QK, 1 Jan 2027; js/foodviews.js): Today, Progress, Plan, and the add-food bar.
// Used as a member uses it: nothing opened in place. Made-up data. Run: node tests/foodviews-ui.cjs
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs'), { foodMember } = require('../tools/simplify/food-member.cjs');
let n = 0, bad = 0; const check = (m, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c ? '' : ' ' + String(x).slice(0, 400)}`); };
(async () => {
  const b = await launch(), base = await foodMember(await eightWeeks(), +new Date(WHEN)), errs = [];
  // Each member gets a browser of their own, so the parts run side by side.
  const open = async S => {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 812 }, hasTouch: true, timezoneId: process.env.TZ || 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
    await serve(c); await c.addInitScript(s => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', s); } catch {} }, JSON.stringify(S));
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /food views/.test(m.text()) && errs.push(m.text())); await fixClock(p, WHEN).catch(() => {});
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.evaluate(() => window.__shred.tab('food')); await p.waitForTimeout(900);
    const wait = (t = 300) => p.waitForTimeout(t), vis = s => p.isVisible(s).catch(() => false), txt = s => p.innerText(s).catch(() => ''), view = v => p.click(`[data-fview=${v}]`).then(() => wait());
    return { p, wait, vis, txt, view, top: s => p.evaluate(s => document.querySelector(s).getBoundingClientRect().top, s) };
  };
  await Promise.all([(async () => { const { p, wait, vis, txt, view, top } = await open(base);
  check('opens on Today', await p.evaluate(() => document.querySelector('#food').dataset.view) === 'today');
  check('the allergy question is asked once, above the food', await vis('#foodAllergy [data-alg=none]')); await p.click('#foodAllergy [data-alg=none]'); await wait(); check('answered: it is gone', !(await vis('#foodAllergy'))); // 1 Jan 2027 (QK: ask once); the limit below is unchanged
  check('days, then numbers, then the food itself, with no fold to open', await top('#foodCal') < await top('#foodToday') && await top('#foodToday') < await top('#foodLog') && await top('#foodLog') < 560 && /Omelette/.test(await txt('#foodLog')), await top('#foodLog'));
  check('graphs and plan are not on Today', !(await vis('#foodGrid')) && !(await vis('#foodGoal')) && !(await vis('#foodRest')));
  check('the add-food bar is there, in place of the Ask bar', await vis('#foodDock') && !(await vis('#askBar')));
  check('the add bar sits above the tabs', await p.evaluate(() => document.querySelector('#foodDock .ask-in').getBoundingClientRect().bottom <= document.querySelector('.tabs nav').getBoundingClientRect().top + 1));
  await view('progress'); check('Progress: the week first, then burn and weight', await vis('#foodGrid') && await vis('#foodTrend [data-num=burn]') && await vis('#foodHabits') && !(await vis('#foodLog')) && await top('#foodGrid') < 260);
  await p.click('#foodTrend [data-num=weight]'); await wait(); check('a number opens its graph', await vis('#numBody svg')); await p.click('#numPage > summary'); await wait(); await p.click('#foodTrend [data-num=burn]'); await wait(); check('the burn page says how it was worked out; Progress does not', /likely between/.test(await txt('#numBody .burn')) && !(await vis('#foodWeight .burn'))); await p.click('#numPage > summary'); await wait(); check('and returns to Progress', await vis('#foodGrid'));
  await view('plan'); check('Plan: goal, then this week by day', await vis('#foodGoal') && await p.locator('#foodProgram .fb-pday').count() === 7 && await vis('#foodSettings'));
  { const t = await p.evaluate(async () => { const F = await import('/js/food-target.js'), P = await import('/js/foodplus.js'), x = F.targetOn(window.__shred.S, P.dayKey(Date.now())); return [x.kcal, x.protein, x.fat, x.carbs].map(Math.round); }), s = (await txt('#foodProgram .fb-pday.on')).replace(/,/g, ''); check('today\'s column says today\'s targets', t.every(v => s.includes(String(v))), JSON.stringify([t, s])); }
  check('nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // adding food, and back to the day
  const logged = () => p.evaluate(() => window.__shred.S.food.log.length), n0 = await logged();
  await p.click('[data-dock=search]'); await wait(); check('the bar opens the add page, ready to type', await vis('#foodAddPage #foodSearch') && await p.evaluate(() => document.activeElement.id) === 'foodSearch' && !(await vis('#foodDock')));
  check('recent foods are there', await p.locator('#foodAdd [data-now]').count() > 2); await p.click('#foodAdd [data-now]'); await wait(); check('+ on a recent food adds it and stays', await logged() === n0 + 1 && await vis('#foodAddPage #foodSearch'));
  await p.fill('#foodSearch', '2 roti, daal'); await wait(900); await p.locator('#foodResults button', { hasText: /^Log it/ }).first().click(); await wait(600);
  check('logging returns to Today with the food on it', await logged() === n0 + 3 && !(await vis('#foodAddPage')) && await vis('#foodLog') && /Daal/.test(await txt('#foodLog')), [await logged(), n0]);
  await p.click('#foodLog [data-addmeal=Dinner]'); await wait(); check('+ on a meal opens the add page for that meal', await vis('#foodAddPage #foodSearch') && /Dinner/.test(await txt('#foodAdd'))); await p.click('#foodAddPage > summary'); await wait(); check('closing it forgets the meal', await p.evaluate(() => !document.querySelector('#foodLog .add-btn.on')));
  // links from elsewhere, a fresh visit, Muhammad
  await view('progress'); await p.evaluate(() => { const d = document.querySelector('#foodSettings'); d.open = true; }); await wait(); check('a setting opened from elsewhere is shown', await vis('#foodSettings') && await p.evaluate(() => document.querySelector('#food').dataset.view) === 'plan');
  await p.evaluate(() => window.__shred.tab('today')); await wait(); check('the Ask bar is back on other pages', await vis('#askBar') && !(await vis('#foodDock'))); await p.evaluate(() => window.__shred.tab('food')); await wait(600); check('a fresh visit starts at Today', await p.evaluate(() => document.querySelector('#food').dataset.view) === 'today');
  await p.click('[data-dock=chat]'); await wait(600); check('Muhammad opens from the bar', await p.evaluate(() => [...document.querySelectorAll('[role=dialog],.sheet-wrap,.chat-wrap,#chat')].some(e => e.offsetHeight > 200 && !e.hidden)));
  })()]); await Promise.all([(async () => { const { vis, view, txt } = await open({ ...base, profile: { ...base.profile, healthFlags: ['eating disorder'] } });
    await view('plan'); check('an eating problem: no week of calories', !(await vis('#foodProgram')), await txt('#foodProgram'));
  })(), (async () => { const { p, wait, vis, view, txt } = await open(base);
    await view('plan'); await p.click('#foodSettings > summary'); await wait(); await p.evaluate(() => { const t = document.querySelector('#foodTargets'); if (t) t.open = true; }); await wait(); await p.evaluate(() => document.querySelector('#tNoCal').click()); await wait(500); await p.evaluate(() => { window.__shred.tab('today'); window.__shred.tab('food'); }); await wait(500); await view('plan');
    check('calories hidden: no week of calories', !(await vis('#foodProgram')), await txt('#foodProgram'));
  })(), (async () => { const { p, wait, vis, view } = await open({ ...base, profile: { ...base.profile, weightKg: '', heightCm: '' }, food: { ...base.food, log: [], weights: [] }, scans: [] });
    check('a new member: set my targets, and the meals to add to', await vis('[data-settargets]') && await vis('#foodLog [data-addmeal]'));
    await view('progress'); check('Progress is never a blank page', (await p.evaluate(() => document.querySelector('#food').innerText.trim().length)) > 60);
    await view('today'); await p.click('[data-settargets]'); await wait(); check('Set my targets asks what is missing', await p.evaluate(() => [...document.querySelectorAll('input')].some(i => i.offsetHeight && /height|weight/i.test((i.closest('label')?.innerText || '') + i.id + (i.getAttribute('aria-label') || '')))));
  })(), (async () => { const { p, wait, vis, txt, top } = await open({ ...base, food: { ...base.food, supp: { flags: [] } } }); // 1 Jan 2027 (QK): numbers, diet plan, supplements
    const num = () => p.evaluate(async () => { const N = await import('/js/nutrition.js'), d = N.dayTotals(window.__shred.S.food.log, Date.now()); return [Math.round(d.kcal), Math.round(d.protein)]; }), card = '#suppToday ';
    check('the order is numbers, plan, supplements', await top('#foodToday') < await top('#foodLogPage') && await top('#foodLogPage') < await top('#suppToday') && await top('#suppToday') < await top('#foodExtra'));
    check('before the health question: no suggestion, and the question is asked', !(await vis(card + '[data-suppsug]')) && await vis(card + '[data-suppconfirm]'));
    await p.click(card + '[data-suppconfirm]'); await wait(); check('None: suggestions with their amount', await vis(card + '[data-suppsug=creatine]') && /3–5 g/.test(await txt('#suppToday')), await txt('#suppToday'));
    await p.click(card + '[data-suppsug=creatine]'); await wait(); check('a suggestion shows its caution before it can be marked', /water/.test(await txt('#suppToday')) && await p.evaluate(() => !(window.__shred.S.food.supp.mine || []).length));
    await p.click(card + '[data-suppsugok=creatine]'); await wait(); check('I took it: on the list, taken', /✓ Taken/.test(await txt('#suppToday')));
    const a = await num(); await p.click(card + '[data-suppadd]'); await p.fill('#suppQ', 'whey'); await p.click(card + '[data-supppick="Whey protein"]'); await p.click(card + '[data-suppnew]'); await wait();
    const W = card + '.supp-row:has-text("Whey") '; await p.click(W + '[data-suppn$="|1"]'); await wait(); check('not taken yet: nothing counted', String(await num()) === String(a) && /2 scoops/.test(await txt('#suppToday')));
    await p.click(W + '[data-suppmark$="|taken"]'); await wait(); let c = await num(); check('two scoops taken: 48 g protein and 240 kcal in the day', c[1] - a[1] === 48 && c[0] - a[0] === 240, [a, c]);
    await p.click(W + '[data-suppn$="|-1"]'); await wait(); c = await num(); check('one scoop: half of it', c[1] - a[1] === 24 && c[0] - a[0] === 120, [a, c]);
    await wait(800); await p.click(W + '[data-suppmark$="|undo"]'); await wait(); check('not taken: back to where it was', String(await num()) === String(a));
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#foodLog [data-plan=start]'); await wait(600); check('Make my diet plan opens the questions', await vis('#foodPlan button'));
  })()]);
  check('no errors', !errs.length, errs.join(' | '));
  console.log(bad ? `foodviews-ui: ${bad} of ${n} FAILED` : `foodviews-ui: all ${n} pass`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.message); process.exit(1); });
