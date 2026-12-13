// The short sign-up (QK, 2026-12-12): six screens at most, no typing needed, a Back link, a name that is optional, and
// the dropped questions asked one a day on Home (js/laterq.js). Run: node tests/signup-short.cjs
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
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const shown = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob')].filter(x => !x.hidden).map(x => x.id).join());
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  const about = async p => { await p.click('#aboutYou [data-gender=man]').catch(() => {}); await p.click('#aboutNext'); };
  try {
    // Physical health, man: focus, goal, about, body, training, plan = 6 screens, no typing.
    { const { c, p } = await fresh(); const seen = [await shown(p)];
      check('sign-up opens on the focus question, not a name box', seen[0] === 'ob2', seen[0]);
      check('…with no Back on the first screen', !(await p.isVisible('#obBack')));
      await p.click('#obAreas [data-area=physical]'); seen.push(await shown(p));
      await p.click('#obGoals [data-goal]'); seen.push(await shown(p));
      check('Back is offered after the first screen', await p.isVisible('#obBack'));
      await p.click('#obBack'); check('Back returns to the goal', (await shown(p)) === 'obGoal', await shown(p));
      await p.click('#obGoals [data-goal]');
      await about(p); seen.push(await shown(p));
      await p.click('#obBodySkip'); seen.push(await shown(p));
      const trainQs = await p.$$eval('#obTrain .about-q', qs => qs.filter(q => !q.hidden).map(q => q.querySelector('b').textContent));
      check('training asks only where and how many days', trainQs.join('|') === 'Where?|How many days a week?', trainQs.join('|'));
      await p.click('#obTrainNext'); seen.push(await shown(p));
      check('physical health is six screens', seen.join(' > ') === 'ob2 > obGoal > obAbout > obBody > obTrain > ob3', seen.join(' > '));
      check('the plan marks the calories as approximate', /About [\d,]+ kcal|Add your height/.test(await p.textContent('#obPlan')), await p.textContent('#obPlan'));
      await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p);
      check('finishing without a name lands on Home', (await screenOn(p)) === 'today' && !(await p.isVisible('#welcome')));
      check('…and is saved as signed up with safe defaults', s.profile.signedUp === true && !s.profile.name && s.profile.stepsBand === 'light' && s.profile.dietStyle === 'balanced', JSON.stringify([s.profile.signedUp, s.profile.stepsBand, s.profile.dietStyle]));
      // Master brief (13 Dec 2026): no optional question on the day they start; from the next day, one at most.
      check('day one: Home shows no optional question', !(await p.isVisible('#laterQ')));
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); for (const k of ['quickStart', 'startedAt', 'signedUpAt']) if (s.profile[k]) s.profile[k] -= 864e5; localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
      await p.reload(); await p.waitForTimeout(600);
      check('next day: Home shows one quick question', await p.isVisible('#laterQ') && /How active is a normal day/.test(await p.textContent('#laterQ')));
      await p.click('#laterQ [data-lq=active]').catch(() => p.click('#laterQ .ob-pick [data-lq]'));
      await p.waitForTimeout(300);
      check('answering it closes the card for today', !(await p.isVisible('#laterQ')));
      await p.reload(); await p.waitForTimeout(600);
      check('a reload does not show sign-up again (no name needed)', !(await p.isVisible('#welcome')));
      await c.close(); }
    // Rehab: focus, injury, about, body, plan (no training question); lands on rehab.
    { const { c, p } = await fresh(); const seen = [await shown(p)];
      await p.click('#obAreas [data-area=rehab]'); seen.push(await shown(p));
      await p.click('#obInjuries [data-obinjury]'); seen.push(await shown(p));
      await about(p); seen.push(await shown(p)); await p.click('#obBodySkip'); seen.push(await shown(p));
      check('rehab is five screens', seen.join(' > ') === 'ob2 > obInjury > obAbout > obBody > ob3', seen.join(' > '));
      await p.fill('#welcomeName', 'Sana'); await p.click('#obDone'); await p.waitForTimeout(1200);
      check('rehab lands on the rehab plan, name saved from the plan screen', (await screenOn(p)) === 'rehab' && (await S(p)).profile.name === 'Sana', await screenOn(p));
      await c.close(); }
    // Athlete then a change of mind: Back to focus, pick hybrid; the sport is dropped.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=performance]'); await p.click('#obSports [data-obsport]'); await p.click('#obRoles [data-obrole]');
      check('athlete goes sport, position, then about you', (await shown(p)) === 'obAbout', await shown(p));
      await p.click('#obBack'); await p.click('#obBack'); await p.click('#obBack');
      check('three Backs return to the focus question', (await shown(p)) === 'ob2', await shown(p));
      await p.click('#obHybrid'); await about(p); await p.click('#obBodySkip'); await p.click('#obTrainNext'); await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p);
      check('hybrid after a change of mind: no sport left behind', s.profile.goal === 'hybrid' && !s.athlete, JSON.stringify([s.profile.goal, !!s.athlete]));
      await c.close(); }
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'signup-short: all pass'); process.exit(fails ? 1 : 0);
})();
