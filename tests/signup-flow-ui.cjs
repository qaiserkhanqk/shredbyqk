// The new flow with real taps (QK approved it, 27 Dec 2026): one main goal, anything else, one week, one thing today;
// then "+ Add" and "Change goal" on Training. Five people, each in their own browser page, two at a time (Home now draws a 3D body, in software here).
// Run: node tests/signup-flow-ui.cjs
process.env.SHRED_DEFAULT_FLAGS = '1'; // the short sign-up, as clients see it
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 500) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  async function person(name, width, go) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width, height: 844 } });
    await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(`${name}: ${e.message}`));
    await p.clock.install({ time: new Date('2026-12-28T14:00:00+04:00') }); // a Monday
    await p.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} }); // 27 Dec 2026, deliberate (QK: "way too crowded"): + Add, Change goal and "Working around" sit in Training's fold "Plan, history and equipment"
    const t = async (...sel) => { for (const s of sel) { await p.click(s); await p.waitForTimeout(60); const over = await p.evaluate(() => document.querySelector('#welcome').scrollWidth > innerWidth + 1); if (over) check(`${name}: nothing scrolls sideways after ${s}`, false); } };
    const text = s => p.evaluate(s => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') || '', s), S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
    const start = async () => { await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await t('#obMake', '#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await t('#aboutNext'); };
    const health = () => t('#obHealth [data-hpc=none]', '#obHealth [data-hps=none]');
    const use = async () => { await t('#obDone'); await p.waitForTimeout(700); };
    try { await start(); await go({ p, t, text, S, health, use }); } catch (e) { check(`${name}: run`, false, e.message.split('\n')[0]); }
    await c.close();
  }
  const jobs = [
    () => person('no injury', 320, async ({ p, t, text, S, health, use }) => {
      await t('#obAreas [data-main=muscle]', '[data-faddgo]', '#obDaysN [data-daysn="4"]', '#obTrainNext'); await health();
      const plan = await text('#obPlan'); check('no injury: the plan names the goal and the days', /Build muscle/.test(plan) && /4 days a week/.test(plan) && !/working around/i.test(plan), plan);
      await use(); check('no injury: Home says today\'s workout', /today's workout/i.test(await text('#todayCard')), await text('#todayCard'));
      await t('.tabs [data-tab=train]'); const before = await S();
      check('no injury: Training offers "+ Add" and "Change goal", and no "Working around"', await p.isVisible('#flowAdd') && await p.isVisible('#flowGoal') && !(await p.isVisible('#flowAround')));
      await t('#flowAdd', '[data-fadd=play]', '[data-fos="0:football"]', '[data-fod="0:2"]', '[data-fod="0:4"]', '[data-fogo]');
      check('+ Add: the new week is shown before anything changes', /Football/.test(await text('#fwBox')) && JSON.stringify((await S()).plan.days) === JSON.stringify(before.plan.days), await text('#fwBox'));
      await t('[data-fkeepplan]'); check('Keep my plan changes nothing', JSON.stringify((await S()).plan) === JSON.stringify(before.plan) && !(await S()).profile.otherSports);
      await t('#flowAdd', '[data-fadd=play]', '[data-fos="0:football"]', '[data-fod="0:2"]', '[data-fod="0:4"]', '[data-fogo]', '[data-fyes]');
      const s1 = await S(); check('+ Add: gym days leave the football days free; same goal and programme', s1.plan.days.length === 4 && !s1.plan.days.some(d => [2, 4].includes(d)) && s1.profile.goal === 'muscle' && s1.program.id === before.program.id, JSON.stringify([s1.plan.days, s1.profile.goal]));
      await t('#flowGoal', '#fwBox [data-main=sport]', '[data-fsport=hyrox]', '[data-fdate=yes]'); await p.fill('[data-fdatein]', '2027-02-20'); await t('[data-fnext]', '[data-fdays="4"]', '[data-fnext]');
      check('Change goal: says when it starts and that the history stays', /starts tomorrow/.test(await text('#fwBox')) && /history stays/.test(await text('#fwBox')) && (await S()).profile.goal === 'muscle');
      await t('[data-fyes]'); const s2 = await S();
      check('Change goal: one HYROX plan, the race date kept, football still fixed', s2.hybrid?.run?.goal === 'hyrox' && s2.hybrid.race?.date === '2027-02-20' && s2.hybrid.prefs.fixed.length === 2 && s2.profile.goal === 'hybrid', JSON.stringify(s2.hybrid));
      await t('.tabs [data-tab=today]'); await p.waitForTimeout(300); check('Change goal: Home says the new week starts tomorrow', /starts tomorrow/i.test(await text('#todayCard')), await text('#todayCard'));
    }),
    () => person('sore back', 390, async ({ p, t, text, S, health, use }) => {
      await t('#obAreas [data-main=muscle]', '[data-fadd=hurts]', '[data-faddgo]', '[data-fhurt="Lower back"]');
      check('sore back: the safety questions come before the week, with no way to train past them', !(await p.isVisible('#obTrain')) && !(await p.$('#obHurtBox [data-fkeep]')) && (await p.$$('#obHurtBox [data-pcq]')).length >= 5);
      await t('[data-pcnone]'); check('sore back: clear answers say training can go on', /You can still train/.test(await text('#obHurtBox')));
      await t('[data-fkeep]', '#obTrainNext'); await health(); const plan = await text('#obPlan');
      check('sore back: the goal stays and the plan works around the back', /Build muscle/.test(plan) && /working around lower back/i.test(plan), plan);
      await use(); const s = await S(); check('sore back: saved as sore, checked, goal kept', s.profile.pain?.includes('back') && s.profile.painCheck?.['Lower back']?.at && s.profile.goal === 'muscle', JSON.stringify([s.profile.pain, s.profile.painCheck, s.profile.goal]));
      check('sore back: Home goes to the workout; no question asked twice', /today's workout/i.test(await text('#todayCard')), await text('#todayCard'));
      await t('.tabs [data-tab=train]'); // 28 Dec 2026: the line moved up on 27 Dec, from the Add / Change goal row to its own line (#flowAround). Stricter than before: it must be showing, and above that row.
      check('sore back: Training says what it works around', await p.isVisible('#flowAround') && /Working around: lower back/.test(await p.innerText('#flowAround')) && await p.evaluate(() => document.querySelector('#flowAround').getBoundingClientRect().top < document.querySelector('#flowRow').getBoundingClientRect().top), await text('#train'));
    }),
    () => person('warning sign', 390, async ({ p, t, text, S, health, use }) => {
      await t('#obAreas [data-main=lose]', '[data-fadd=hurts]', '[data-faddgo]', '[data-fhurt="Lower back"]', '[data-pcq="1"]');
      check('warning sign: a clear stop and what to do, no Keep training', /Get emergency help now/.test(await text('#obHurtBox')) && !(await p.$('#obHurtBox [data-fkeep]')), await text('#obHurtBox'));
      await t('[data-fgo]', '#obTrainNext'); // the health step's exercise check is already held, so it is answered with Next
      await t('#obHealth [data-hpc=none]'); if (await p.$('#obHealth #hpNext')) await t('#obHealth #hpNext'); else await t('#obHealth [data-hps=none]');
      check('warning sign: the plan puts the check first', /First/.test(await text('#obPlan')) || /check/i.test(await text('#obPlan')), await text('#obPlan'));
      await use(); const home = await text('#todayCard'); check('warning sign: Home holds training', !/today's workout/i.test(home.split('.')[0]) && /checked/i.test(home), home);
      await p.evaluate(() => window.__shred.tab('train')); await p.waitForTimeout(300); check('warning sign: no workout can be started from Training', !(await p.isVisible('#hwStart')) || await p.evaluate(() => { const x = document.querySelector('#hwStart'); return x.disabled || !/start workout/i.test(x.textContent); }), await text('#hwStart'));
    }),
    () => person('rehab only', 390, async ({ p, t, text, S, health, use }) => {
      await t('#obAreas details summary', '#obAreas [data-main=rehab]', '[data-fhurt="Knee"]'); check('rehab only: no gym questions', !(await p.isVisible('#obTrain'))); await health(); await use(); await p.waitForTimeout(700);
      check('rehab only: opens Rehab, on its safety questions', await p.evaluate(() => document.querySelector('.screen.on')?.id) === 'rehab');
      await p.evaluate(() => { try { window.__shred.closeSheet?.(); } catch {} window.__shred.tab('today'); }); await p.waitForTimeout(300); check('rehab only: Home never offers a gym workout', /recovery plan|rehab/i.test(await text('#todayCard')) && !/Mass|Full body/.test(await text('#todayCard')), await text('#todayCard'));
    }),
    () => person('HYROX and football', 390, async ({ p, t, text, S, health, use }) => {
      await t('#obAreas [data-main=sport]', '[data-fsport=hyrox]', '[data-fdiv=pro]', '#obRaceNext', '[data-fadd=play]', '[data-fadd=fat]', '[data-faddgo]', '[data-fos="0:football"]', '[data-fod="0:1"]', '[data-fod="0:3"]', '[data-fod="0:5"]', '[data-fogo]', '#obDaysN [data-daysn="4"]', '#obTrainNext');
      check('too much: says so, with one button that fixes it', /Too much for one week/.test(await text('#obTrainErr')) && await p.isVisible('#obTrain'), await text('#obTrainErr'));
      await t('[data-fdrop]', '#obTrainNext'); await health(); check('HYROX: the plan says HYROX, 3 days', /HYROX, 3 days a week/.test(await text('#obPlan')), await text('#obPlan'));
      await use(); const s = await S();
      check('HYROX: one 12-week plan, three football days fixed, eating for fat loss', s.hybrid.run.goal === 'hyrox' && s.hybrid.run.planWeeks === 12 && s.hybrid.prefs.fixed.length === 3 && s.profile.dietGoal === 'lose', JSON.stringify([s.hybrid, s.profile.dietGoal]));
      check('HYROX: a football day is not called a rest day', /Football today/.test(await text('#todayCard')), await text('#todayCard'));
    }),
    () => person('marathon, distance not known', 390, async ({ p, t, text, S, health, use }) => { // 29 Dec 2026 (QK): half first
      await t('#obAreas [data-main=sport]', '[data-fsport=running]', '[data-frun=half]');
      check('running: a half marathon asks for a race date, with no note', !!(await p.$('#obRaceBox [data-fdate]')) && !(await p.$('#obRaceBox [data-halffirst]')));
      await t('[data-frun=marathon]'); check('marathon: says a half comes first, and asks for no marathon date', /Half marathon first/.test(await text('#obRaceBox')) && !(await p.$('#obRaceBox [data-fdate]')), await text('#obRaceBox'));
      check('marathon: nothing runs off the side of the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
      await t('#obRaceNext', '[data-faddgo]', '#obDaysN [data-daysn="4"]', '#obTrainNext'); await health(); check('marathon: the plan says it too', /Half marathon first/.test(await text('#obPlan')), await text('#obPlan'));
      await use(); const s = await S(); check('marathon: a half marathon plan is saved', s.hybrid?.run?.goal === 'half' && s.hybrid.run.halfFirst === true && !s.hybrid.race, JSON.stringify(s.hybrid));
    }),
  ];
  const lane = async () => { while (jobs.length) await jobs.shift()(); }; await Promise.all([lane(), lane()]);
  check('no page errors', !errs.length, errs.join(' | ')); await b.close();
  console.log(fails ? `signup-flow-ui: ${fails} FAILED` : 'signup-flow-ui: all pass'); process.exit(fails ? 1 : 0);
})();
