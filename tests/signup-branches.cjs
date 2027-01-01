// The three ways into the app (QK, 2026-12-02): physical health → goal; professional athlete → sport → position (the
// programme is that sport's); injury rehab → which area (lands on the rehab plan). Plus the five-tab bar.
// Run: node tests/signup-branches.cjs
const { launch } = require('./browser.cjs');
const { passLife } = require('./lib/signup.cjs');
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
    // so the Home question this test expects failed every morning; at 2 pm on a Wednesday that question is not due.
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); return { c, p }; // short sign-up (2026-12-12): opens on the focus question
  }
  // complete brief 13 Dec 2026 §2: Welcome → about you (optional name) → height and weight → the route → the usual week
  // come first (toRoute, then pick); after the route's own question come training (physical and athletes; onTrain taps
  // things there), food (not rehab), optional health and bloods (all skipped), then the plan.
  const toRoute = async p => { await p.click('#obMake'); await p.fill('#aboutName', 'Test'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await p.click('#obBodySkip'); await p.waitForTimeout(150); };
  const pick = async (p, area) => { await p.click(`#obAreas [data-area=${area}]`); await p.click('#obLifeSkip'); await p.waitForTimeout(150); };
  const finish = async (p, onTrain) => { if (await p.isVisible('#obTrainNext')) { if (onTrain) await onTrain(); await p.click('#obTrainNext'); } if (await p.isVisible('#obFoodSkip')) await p.click('#obFoodSkip'); await p.click('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): health before bloods; an adult woman's optional Cycle & life stage card is skipped here (tested in tests/female-signup-ui.cjs) */ await passLife(p); await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(900); };
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  try {
    // The choices, in order, with mind last and quieter.
    { const { c, p } = await fresh(); await toRoute(p);
      const areas = await p.$$eval('#obAreas [data-area] b', bs => bs.map(b => b.textContent.trim()));
      // complete brief 13 Dec 2026 §2: the five routes were renamed and reordered (sport and Gym + running before rehab).
      check('sign-up: physical health, sports performance, gym + running, injury rehab, then general wellbeing', areas.join('|') === 'Physical health|Sports performance|Gym + running|Injury rehab|General wellbeing', areas.join('|'));
      await c.close(); }
    // Losing weight: the pace is offered on the sign-up food step and can be skipped; the pace and the check-in day can
    // always be set where they live, Nutrition > Your targets.
    { const { c, p } = await fresh(); await toRoute(p);
      await pick(p, 'physical');
      await p.click('#obGoals [data-goal=lose]');
      const paceAtTrain = await p.isVisible('#obPaceQ'); await p.click('#obTrainNext');
      // complete brief 13 Dec 2026 §2: the food step is back (stage 6), so losing weight is offered the pace there,
      // optional (was: no food step, no pace question at sign-up).
      check('lose: the pace is asked on the food step only, and can be skipped', !paceAtTrain && await p.isVisible('#obFood') && await p.isVisible('#obPaceQ') && await p.isVisible('#obFoodSkip'));
      await finish(p);
      await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
      await p.evaluate(() => { document.querySelector('#foodMore').open = true; document.querySelector('#foodTargets').open = true; }); // Your targets sits under Nutrition's "More"
      check('lose: Nutrition > Your targets offers relaxed / steady / faster', (await p.$$eval('#tPace option', os => os.map(o => o.value).filter(Boolean))).join() === 'relaxed,steady,faster', (await p.$$eval('#tPace option', os => os.map(o => o.value))).join());
      await p.selectOption('#tPace', 'steady'); await p.selectOption('#tCheckinDay', '1'); await p.waitForTimeout(200);
      const st = await S(p);
      check('lose: pace and check-in day saved', st.profile?.pace === 'steady' && st.food?.adapt?.checkinDow === 1, JSON.stringify({ pace: st.profile?.pace, dow: st.food?.adapt?.checkinDow }));
      await c.close(); }
    // Deleted 2026-12-12: "muscle: no pace question" checked the sign-up food step, which no longer exists for any goal.
    // Athlete: sport → position → their sport's programme.
    { const { c, p } = await fresh(); await toRoute(p);
      await pick(p, 'performance');
      check('athlete: asked for the sport', await p.isVisible('#obSport'));
      await p.click('#obSports [data-obsport=football]'); await p.waitForTimeout(150);
      const roles = await p.$$eval('#obRoles [data-obrole]', bs => bs.map(b => b.dataset.obrole));
      check('athlete: then the position (football positions)', await p.isVisible('#obRole') && roles.length > 1, roles.join());
      const role = roles.find(r => /mid/i.test(r)) || roles[0];
      await p.click(`#obRoles [data-obrole="${role}"]`); await p.waitForTimeout(150); await finish(p);
      const st = await S(p);
      check('athlete: programme is football for that position (not another sport)', st.athlete?.sport === 'football' && st.athlete?.role === role && String(st.program?.id || '').startsWith(`ath-football-${role}`), JSON.stringify({ a: st.athlete, p: st.program?.id }));
      check('athlete: Performance lab has the same sport and position', st.combine?.sport === 'football' && st.combine?.role === role);
      await c.close(); }
    // Rehab: which area → the rehab plan.
    { const { c, p } = await fresh(); await toRoute(p);
      await pick(p, 'rehab');
      check('rehab: asked where the injury is', await p.isVisible('#obInjury'));
      const first = await p.$eval('#obInjuries [data-obinjury]', b => b.dataset.obinjury);
      await p.click('#obInjuries [data-obinjury]'); await p.waitForTimeout(150); await finish(p); await p.waitForTimeout(800);
      check('rehab: lands on the rehab plan for that area', (await screenOn(p)) === 'rehab' && (await S(p)).profile?.injuryArea === first, `${await screenOn(p)} ${first}`);
      check('rehab: Training is the lit tab', await p.$eval('.tabs [data-tab=train]', b => b.classList.contains('on')));
      await c.close(); }
    // Posture check for everyone (QK, 2026-12-03). Since the short sign-up (2026-12-12) it is not a sign-up step: Home
    // asks it as one of the daily questions (#laterQ). The four questions before it are marked answered here (seeded
    // in localStorage) so the posture one is today's.
    { const { c, p } = await fresh();
      // complete brief 13 Dec 2026 §2: nine stages now; posture is still checked absent after every one of them.
      const seen = []; const note = async () => seen.push(await p.isVisible('#obPosture'));
      // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan.
      for (const sel of ['#obMake', '#aboutYou [data-about=gender][data-val=man]', '#aboutYears', '#aboutNext', '#obBodySkip', '#obAreas [data-area=physical]', '#obLifeSkip', '#obGoals [data-goal=muscle]', '#obTrainNext', '#obFoodSkip', '#obMindSkip', /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ '#obHealth [data-hpc=none]', '#obHealth [data-hps=none]', '#obBloodsLater']) { if (sel === '#aboutYears') await p.fill(sel, '30'); else await p.click(sel); await note(); }
      await p.click('#obDone'); await p.waitForTimeout(1200);
      check('posture: not a sign-up step, and sign-up ends on Home, not the camera', !seen.includes(true) && (await screenOn(p)) === 'today' && (await S(p)).profile.postureNext === undefined, `${seen} ${await screenOn(p)}`);
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); const now = Date.now(); s.profile.laterQ = { done: { activity: now, twin: now /* 31 Dec 2026: the Twin question comes first */, sleep: now, diet: now, stress: now } }; for (const k of ['quickStart', 'startedAt', 'signedUpAt']) if (s.profile[k]) s.profile[k] -= 864e5; /* not day one (master brief) */ localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
      await p.reload(); await p.waitForTimeout(800);
      check('posture: offered on Home as the quick question', await p.isVisible('#laterQ') && /Check how you stand/.test(await p.textContent('#laterQ')), await p.textContent('#laterQ'));
      await p.click('#laterQ [data-lq=go]'); await p.waitForTimeout(800);
      check('posture: "Check how I stand" opens the posture camera check', (await screenOn(p)) === 'scan', await screenOn(p));
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300);
      await p.evaluate(() => { const d = document.querySelector('#trainMore'); if (d) d.open = true; }); // tools sit under Training's "More" (2026-12-09)
      check('posture: a Training tool, not a Home card (QK, 2026-12-04)', await p.isVisible('#postureTile') && /Check how you stand/.test(await p.textContent('#postureTile')) && !(await p.isVisible('#homePosture')));
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); s.posture = { at: Date.now(), findings: ['Rounded shoulders / upper-back lean'], routine: [['bandPullApart', '2×15'], ['proneThoracicExt', '2×10']], physio: false, done: [] }; localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
      await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300);
      check('posture: after the check, Training shows the daily fix', /Posture routine/.test(await p.textContent('#homePosture')) && /Band Pull-apart/.test(await p.textContent('#homePosture')));
      await p.click('#postureDone'); await p.waitForTimeout(200);
      check('posture: "Done today" is saved', /Done today/.test(await p.textContent('#homePosture')) && (await S(p)).posture.done.length === 1);
      await c.close(); }
    // Where you train and days a week (QK, 2026-12-04): home with dumbbells gets the dumbbell programme; 5 days re-packs a gym one.
    { const { c, p } = await fresh(); await toRoute(p);
      await pick(p, 'physical'); await p.click('#obGoals [data-goal=muscle]');
      await finish(p, async () => { await p.click('#obWhere [data-where=home]'); await p.click('#obEquip [data-where=dumbbells]'); await p.click('#obDaysN [data-daysn="3"]'); });
      check('home with dumbbells: starts Dumbbell Den', (await S(p)).program?.id === 'dumbbellDen', (await S(p)).program?.id);
      await c.close(); }
    { const { c, p } = await fresh(); await toRoute(p);
      await pick(p, 'physical'); await p.click('#obGoals [data-goal=muscle]');
      await finish(p, () => p.click('#obDaysN [data-daysn="5"]'));
      const st = await S(p);
      check('gym, 5 days: the goal\'s programme on 5 days, 5 training days picked', st.program?.days === 5 && st.plan?.days?.length === 5, JSON.stringify([st.program, st.plan?.days]));
      await c.close(); }
    // Five tabs, Me on Home.
    { const { c, p } = await fresh(); await toRoute(p);
      await pick(p, 'physical'); await p.click('#obGoals [data-goal=lose]'); await finish(p);
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200); /* today's exercises are in the workout overview (Start on Training, 2026-12-04) */
      // 26 Dec 2026, deliberate change: the overview now waits for today's decision before it opens (js/app.js
      // openOverview hands back a promise), so the test waits for it too. Before, the test read an empty sheet, and the
      // sheet then opened late and covered the tabs. The check itself is unchanged.
      const todayTxt = await p.evaluate(async () => { await window.__shred.openOverview(); const t = document.querySelector('#rsheetBody')?.textContent || ''; document.querySelector('#rsheetBack').click(); return t; });
      check('fat loss: today\'s workout ends with 20 min easy cardio', /Easy Cardio · 20 min/.test(todayTxt), todayTxt.slice(0, 300));
      const tabs = await p.$$eval('.tabs button:not([hidden])', bs => bs.map(b => b.textContent.trim()));
      // 17 Dec 2026: back to QK's five tabs (Home in the middle) after the four-tab change was undone.
      check('five tabs: Training, Nutrition, Home, Longevity, Mind', tabs.join() === 'Training,Nutrition,Home,Longevity,Mind', tabs.join());
      for (const [t, screen] of [['train', 'train'], ['food', 'food'], ['longevity', 'longevity'], ['brain', 'brain'], ['today', 'today']]) {
        await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(250);
        check(`tab ${t} opens ${screen}`, (await screenOn(p)) === screen);
      }
      await p.click('#meBtn'); await p.waitForTimeout(250);
      check('the avatar opens Me (progress, profile, settings)', (await screenOn(p)) === 'progress');
      await c.close(); }
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'signup-branches: all pass'); process.exit(fails ? 1 : 0);
})();
