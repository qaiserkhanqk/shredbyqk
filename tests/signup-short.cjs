// The short sign-up (QK, 2026-12-12), reordered into nine stages by QK's complete brief (13 Dec 2026, section 2): no
// typing needed, a Back link, a name that is optional, and the dropped questions asked one a day on Home (js/laterq.js).
// Run: node tests/signup-short.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh() {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    // 15 Dec 2026: a fixed afternoon clock. Before noon the app first asks "Did you train yesterday?" (one question a day),
    // so this test failed every morning; at 2 pm on a Wednesday that question is not due and the Home question is.
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const shown = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob')].filter(x => !x.hidden).map(x => x.id).join());
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan.
  // (The old selector [data-gender=man] matched nothing, so no gender was ever chosen here; "no typing needed" is now
  // "one number typed": the age.)
  const about = async p => { await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); };
  const health = async p => { await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); };
  try {
    // complete brief 13 Dec 2026 §2: the six-screen short sign-up became nine stages: Welcome, About you (optional name),
    // height and weight, the route, the usual week, the route's questions, food, optional health (+ bloods), then the plan.
    // Still no typing needed, Back on every step after the first, and the dropped questions asked one a day on Home.
    // Physical health, man: every optional step skipped.
    { const { c, p } = await fresh(); const seen = [await shown(p)];
      // complete brief 13 Dec 2026 §2: Welcome ("Make my plan") comes first, not the focus question; still no name box.
      check('sign-up opens on Welcome (Make my plan), not a name box', seen[0] === 'ob2' && await p.isVisible('#obMake') && !(await p.isVisible('#aboutName')) && !(await p.isVisible('#welcomeName')), seen[0]);
      check('…with no Back on the first screen', !(await p.isVisible('#obBack')));
      await p.click('#obMake'); seen.push(await shown(p));
      check('Back is offered after the first screen', await p.isVisible('#obBack'));
      await about(p); seen.push(await shown(p));
      await p.click('#obBodySkip'); seen.push(await shown(p));
      await p.click('#obAreas [data-area=physical]'); seen.push(await shown(p));
      await p.click('#obLifeSkip'); seen.push(await shown(p));
      await p.click('#obGoals [data-goal]'); seen.push(await shown(p));
      await p.click('#obBack'); check('Back returns to the goal', (await shown(p)) === 'obGoal', await shown(p));
      await p.click('#obGoals [data-goal]');
      const trainQs = await p.$$eval('#obTrain .about-q', qs => qs.filter(q => !q.hidden).map(q => q.querySelector('b').textContent));
      check('training asks only where and how many days', trainQs.join('|') === 'Where?|How many days a week?', trainQs.join('|'));
      await p.click('#obTrainNext'); seen.push(await shown(p));
      await p.click('#obFoodSkip'); seen.push(await shown(p));
      await p.click('#obMindSkip'); seen.push(await shown(p));
      // 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods, so no blood-test screen shows before the health answers.
      check('the health question: None is one tap, then one tap on the safety check', /medical conditions or take regular medicines/.test(await p.textContent('#obHealth')));
      await health(p); seen.push(await shown(p));
      await p.click('#obBloodsLater'); seen.push(await shown(p));
      // complete brief 13 Dec 2026 §2: order changed (welcome, about you and body before the route; usual week, food,
      // optional health and bloods are sign-up steps again, each skippable).
      check('physical health: welcome, about you, body, route, week, goal, training, food, health, health question, bloods, plan', seen.join(' > ') === 'ob2 > obAbout > obBody > obRoute > obLife > obGoal > obTrain > obFood > obMind > obHealth > obBloods > ob3', seen.join(' > '));
      // complete brief 13 Dec 2026 §2: weight is optional and a calorie target is never made up without it (was: "About N kcal").
      const plan = await p.textContent('#obPlan');
      check('the plan makes up no calorie number without a weight, and says how to get one', !/kcal/.test(plan) && /add your weight/i.test(plan), plan);
      await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p);
      check('finishing without a name lands on Home', (await screenOn(p)) === 'today' && !(await p.isVisible('#welcome')));
      check('…and is saved as signed up with safe defaults', s.profile.signedUp === true && !s.profile.name && s.profile.stepsBand === 'light' && s.profile.dietStyle === 'balanced', JSON.stringify([s.profile.signedUp, s.profile.stepsBand, s.profile.dietStyle]));
      // Master brief (13 Dec 2026): no optional question on the day they start; from the next day, one at most.
      check('day one: Home shows no optional question', !(await p.isVisible('#laterQ')));
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); for (const k of ['quickStart', 'startedAt', 'signedUpAt']) if (s.profile[k]) s.profile[k] -= 864e5; localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
      await p.reload(); await p.waitForTimeout(600);
      check('next day: Home shows one quick question (the skipped usual week is asked later)', await p.isVisible('#laterQ') && /How active is a normal day/.test(await p.textContent('#laterQ')), await p.textContent('#laterQ').catch(() => ''));
      await p.click('#laterQ [data-lq=active]').catch(() => p.click('#laterQ .ob-pick [data-lq]'));
      await p.waitForTimeout(300);
      check('answering it closes the card for today', !(await p.isVisible('#laterQ')));
      await p.reload(); await p.waitForTimeout(600);
      check('a reload does not show sign-up again (no name needed)', !(await p.isVisible('#welcome')));
      await c.close(); }
    // Rehab: no training or food step; lands on rehab.
    { const { c, p } = await fresh(); const seen = [await shown(p)];
      await p.click('#obMake'); seen.push(await shown(p));
      // complete brief 13 Dec 2026 §2: the optional name is asked on About you (was: on the plan screen).
      await p.fill('#aboutName', 'Sana'); await about(p); seen.push(await shown(p)); await p.click('#obBodySkip'); seen.push(await shown(p));
      await p.click('#obAreas [data-area=rehab]'); seen.push(await shown(p)); await p.click('#obLifeSkip'); seen.push(await shown(p));
      await p.click('#obInjuries [data-obinjury]'); seen.push(await shown(p));
      await p.click('#obMindSkip'); seen.push(await shown(p)); await health(p); seen.push(await shown(p)); await p.click('#obBloodsLater'); seen.push(await shown(p));
      // complete brief 13 Dec 2026 §2: new order; rehab still has no training (and no food) step.
      check('rehab: welcome, about you, body, route, week, injury, health, health question, bloods, plan (no training or food step)', seen.join(' > ') === 'ob2 > obAbout > obBody > obRoute > obLife > obInjury > obMind > obHealth > obBloods > ob3', seen.join(' > '));
      await p.click('#obDone'); await p.waitForTimeout(1200);
      check('rehab lands on the rehab plan, name saved from About you', (await screenOn(p)) === 'rehab' && (await S(p)).profile.name === 'Sana', await screenOn(p));
      await c.close(); }
    // Athlete then a change of mind: Back to the route, pick Gym + running; the sport is dropped.
    { const { c, p } = await fresh();
      await p.click('#obMake'); await about(p); await p.click('#obBodySkip');
      await p.click('#obAreas [data-area=performance]'); await p.click('#obLifeSkip'); await p.click('#obSports [data-obsport]'); await p.click('#obRoles [data-obrole]');
      // complete brief 13 Dec 2026 §2: after sport and position comes the training step with level and season (was: about you).
      check('athlete goes sport, position, then training (with level and season)', (await shown(p)) === 'obTrain' && await p.isVisible('#obLevelQ') && await p.isVisible('#obSeasonQ'), await shown(p));
      for (let i = 0; i < 4; i++) await p.click('#obBack');
      check('four Backs return to the route question', (await shown(p)) === 'obRoute', await shown(p));
      await p.click('#obHybrid'); await p.click('#obLifeSkip'); await p.click('#obHybridNext'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); await health(p); await p.click('#obBloodsLater');
      await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p);
      check('hybrid after a change of mind: no sport left behind', s.profile.goal === 'hybrid' && !s.athlete, JSON.stringify([s.profile.goal, !!s.athlete]));
      await c.close(); }
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'signup-short: all pass'); process.exit(fails ? 1 : 0);
})();
