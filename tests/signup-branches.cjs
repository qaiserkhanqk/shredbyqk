// The three ways into the app (QK, 2026-12-02): physical health → goal; professional athlete → sport → position (the
// programme is that sport's); injury rehab → which area (lands on the rehab plan). Plus the five-tab bar.
// Run: node tests/signup-branches.cjs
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
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); await p.fill('#welcomeName', 'Test'); await p.click('#welcomeBtn'); return { c, p };
  }
  const finish = async p => { if (await p.isVisible('#obTrainNext')) await p.click('#obTrainNext'); await p.click('#aboutNext'); await p.click('#obBodySkip'); await p.click('#obPostureSkip'); await p.click('[data-steps=light]'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(900); };
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  try {
    // The choices, in order, with mind last and quieter.
    { const { c, p } = await fresh();
      const areas = await p.$$eval('#obAreas [data-area] b', bs => bs.map(b => b.textContent.trim()));
      check('sign-up: physical health, injury rehab, competitive athlete, hybrid athlete, then mind and sleep', areas.join('|') === 'Physical health|Injury rehab|Competitive athlete|Hybrid athlete|Mainly mind and sleep', areas.join('|'));
      await c.close(); }
    // Losing weight: the food step asks the pace and the check-in day, without adding a screen (QK, 2026-12-05).
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.waitForTimeout(150);
      if (await p.isVisible('#obGoals [data-goal=lose]')) await p.click('#obGoals [data-goal=lose]');
      if (await p.isVisible('#obTrainNext')) await p.click('#obTrainNext');
      await p.click('#aboutNext'); await p.click('#obBodySkip'); await p.click('#obPostureSkip'); await p.click('[data-steps=light]'); await p.waitForTimeout(150);
      check('lose: the food step offers relaxed / steady / faster', await p.isVisible('#obPaceQ') && (await p.$$('#obPace [data-pace]')).length === 3);
      await p.click('#obPace [data-pace=steady]'); await p.click('#obFoodMore summary'); await p.selectOption('#obCheckinDay', '1');
      await p.click('#obFoodNext'); await p.click('#obMindSkip'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(900);
      const st = await S(p);
      check('lose: pace and check-in day saved', st.profile?.pace === 'steady' && st.food?.adapt?.checkinDow === 1, JSON.stringify({ pace: st.profile?.pace, dow: st.food?.adapt?.checkinDow }));
      await c.close(); }
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.waitForTimeout(150);
      if (await p.isVisible('#obGoals [data-goal=muscle]')) await p.click('#obGoals [data-goal=muscle]');
      if (await p.isVisible('#obTrainNext')) await p.click('#obTrainNext');
      await p.click('#aboutNext'); await p.click('#obBodySkip'); await p.click('#obPostureSkip'); await p.click('[data-steps=light]'); await p.waitForTimeout(150);
      check('muscle: no pace question (it only matters on a cut)', !(await p.isVisible('#obPaceQ')));
      await c.close(); }
    // Athlete: sport → position → their sport's programme.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=performance]'); await p.waitForTimeout(150);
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
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=rehab]'); await p.waitForTimeout(150);
      check('rehab: asked where the injury is', await p.isVisible('#obInjury'));
      const first = await p.$eval('#obInjuries [data-obinjury]', b => b.dataset.obinjury);
      await p.click('#obInjuries [data-obinjury]'); await p.waitForTimeout(150); await finish(p); await p.waitForTimeout(800);
      check('rehab: lands on the rehab plan for that area', (await screenOn(p)) === 'rehab' && (await S(p)).profile?.injuryArea === first, `${await screenOn(p)} ${first}`);
      check('rehab: Training is the lit tab', await p.$eval('.tabs [data-tab=train]', b => b.classList.contains('on')));
      await c.close(); }
    // Posture check for everyone (QK, 2026-12-03): offered at sign-up; "check" opens the camera check right after.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.click('#obGoals [data-goal=muscle]'); await p.click('#obTrainNext'); await p.click('#aboutNext'); await p.click('#obBodySkip');
      check('posture: offered at sign-up', await p.isVisible('#obPosture'));
      await p.click('#obPostureGo'); await p.click('[data-steps=light]'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(1200);
      check('posture: "check" opens the posture camera check after sign-up', (await screenOn(p)) === 'scan', await screenOn(p));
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
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.click('#obGoals [data-goal=muscle]');
      await p.click('#obWhere [data-where=home]'); await p.click('#obEquip [data-where=dumbbells]'); await p.click('#obDaysN [data-daysn="3"]'); await finish(p);
      check('home with dumbbells: starts Dumbbell Den', (await S(p)).program?.id === 'dumbbellDen', (await S(p)).program?.id);
      await c.close(); }
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.click('#obGoals [data-goal=muscle]');
      await p.click('#obDaysN [data-daysn="5"]'); await finish(p);
      const st = await S(p);
      check('gym, 5 days: the goal\'s programme on 5 days, 5 training days picked', st.program?.days === 5 && st.plan?.days?.length === 5, JSON.stringify([st.program, st.plan?.days]));
      await c.close(); }
    // Five tabs, Me on Home.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.click('#obGoals [data-goal=lose]'); await finish(p);
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200); /* today's exercises are in the workout overview (Start on Training, 2026-12-04) */
      const todayTxt = await p.evaluate(() => { window.__shred.openOverview(); const t = document.querySelector('#rsheetBody')?.textContent || ''; document.querySelector('#rsheetBack').click(); return t; });
      check('fat loss: today\'s workout ends with 20 min easy cardio', /Easy Cardio · 20 min/.test(todayTxt), todayTxt.slice(0, 300));
      const tabs = await p.$$eval('.tabs button:not([hidden])', bs => bs.map(b => b.textContent.trim()));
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
