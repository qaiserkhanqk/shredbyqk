// Three levels (QK, 2026-12-06): general; plays a sport (goal plan + sport work inside the days); competitive athlete
// (level + season). Since the short sign-up (2026-12-12) the training step asks none of this: the Home card #laterQ
// asks the athlete's level and "Do you play a sport regularly?", and the season starts as pre-season. And results from lab equipment in the Athlete Combine (CSV or typed in).
// The CSV below is a MADE-UP SAMPLE, not a real device export.
// Run: node tests/sport-levels.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh() {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    // 15 Dec 2026: a fixed afternoon clock. Before noon the app first asks "Did you train yesterday?" (one question a day),
    // so the Home question this test expects failed every morning; at 2 pm on a Wednesday that question is not due.
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); return { c, p };
  }
  // complete brief 13 Dec 2026 §2: Welcome → about you (optional name) → height and weight → the route → the usual week
  // come before the route's own questions; after training come food, optional health and bloods (skipped), then the plan.
  const toRoute = async p => { await p.click('#obMake'); await p.fill('#aboutName', 'Test'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await p.click('#obBodySkip'); await p.waitForTimeout(150); };
  const pick = async (p, area) => { await toRoute(p); await p.click(`#obAreas [data-area=${area}]`); await p.click('#obLifeSkip'); await p.waitForTimeout(150); };
  const finish = async p => { await p.click('#obTrainNext'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(900); };
  // The Home card asks one question a day in a fixed order. To reach a later one today, the ones before it are marked
  // answered in localStorage (seeded, not tapped: tapping them would take a day each).
  const askNow = async (p, before) => { await p.evaluate(ids => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); s.profile.laterQ = { done: Object.fromEntries(ids.map(i => [i, Date.now()])) }; for (const k of ['quickStart', 'startedAt', 'signedUpAt']) if (s.profile[k]) s.profile[k] -= 864e5; /* not day one (master brief) */ localStorage.setItem('shred_qk_v1', JSON.stringify(s)); }, before); await p.reload(); await p.waitForTimeout(800); };
  const BEFORE_SPORT = ['activity', 'twin' /* 31 Dec 2026: the Twin question */, 'sleep', 'diet', 'stress', 'posture', 'style'];
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  try {
    // Level names on the first question.
    { const { c, p } = await fresh(); await toRoute(p);
      const areas = await p.$$eval('#obAreas [data-area] b', bs => bs.map(x => x.textContent.trim()));
      // complete brief 13 Dec 2026 §2: the route is now called "Sports performance" (was "Competitive athlete").
      check('the route choice offers "Sports performance"', areas.includes('Sports performance') && !areas.includes('Professional athlete'), areas.join('|'));
      await c.close(); }
    // Level 1: general. Sign-up does not ask about sport; Home does, and "No" saves nothing.
    { const { c, p } = await fresh();
      await pick(p, 'physical'); await p.click('#obGoals [data-goal=muscle]'); await p.waitForTimeout(150);
      check('general: the training step is shown, without the sport question', await vis(p, '#obTrain') && !(await vis(p, '#obPlaysQ')) && !(await vis(p, '#obPerWeekQ')));
      check('general: no level or season question', !(await vis(p, '#obLevelQ')) && !(await vis(p, '#obSeasonQ')));
      await finish(p); let st = await S(p);
      check('general: nothing saved for sport', !st.profile.playsSport && !(st.profile.also || []).includes('sport'));
      await askNow(p, BEFORE_SPORT);
      const opts = await p.$$eval('#laterQ .ob-pick [data-lq]', bs => bs.map(x => x.dataset.lq));
      check('general: Home asks "Do you play a sport regularly?", with No first', /Do you play a sport regularly/.test(await p.textContent('#laterQ')) && opts[0] === 'none' && opts.includes('padel'), opts.join());
      await p.click('#laterQ [data-lq=none]'); await p.waitForTimeout(300); st = await S(p);
      check('general: "No" saves nothing for sport and closes the card', !st.profile.playsSport && !(st.profile.also || []).includes('sport') && !(await vis(p, '#laterQ')));
      await c.close(); }
    // Level 2: plays padel (picked on the Home card, which starts it at 2 times a week).
    { const { c, p } = await fresh();
      await pick(p, 'physical'); await p.click('#obGoals [data-goal=muscle]'); await finish(p);
      await askNow(p, BEFORE_SPORT);
      await p.click('#laterQ [data-lq=padel]'); await p.waitForTimeout(400);
      // Deleted 2026-12-12: "times a week appears after picking one" (#obPerWeekQ) was a row of the sign-up training step,
      // which no longer asks about sport; the Home card saves 2 times a week.
      const st = await S(p);
      check('plays a sport: saved as padel, 2 times a week', st.profile.playsSport?.sport === 'padel' && st.profile.playsSport?.perWeek === 2, JSON.stringify(st.profile.playsSport));
      check('plays a sport: the goal programme is kept (not a padel athlete programme)', !String(st.program?.id || '').startsWith('ath-') && !st.athlete, st.program?.id);
      check('plays a sport: "Train for a sport" added, so Performance lab shows', (st.profile.also || []).includes('sport'));
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
      check('plays a sport: Performance lab tools on Training', await vis(p, '#athleteTools'));
      await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
      const prog = await p.evaluate(() => [...document.querySelectorAll('#today, #train, #homeWorkout, #rsheet')].map(x => x.innerText).join(' '));
      check('plays a sport: padel prevention work shows in the programme', /Band External Rotation|Eccentric Wrist Extension/.test(prog), prog.slice(0, 300));
      await c.close(); }
    // Level 3: competitive athlete.
    // complete brief 13 Dec 2026 §2: level and season are asked once at sign-up, on the training step after sport and
    // position (was: no level or season at sign-up, pre-season assumed, and the level asked later on Home). The Home
    // card no longer needs to ask the level of a new sign-up who answered it.
    { const { c, p } = await fresh();
      await pick(p, 'performance'); await p.click('#obSports [data-obsport=cricket]'); await p.waitForTimeout(150);
      await p.click('#obRoles [data-obrole=fastSide]'); await p.waitForTimeout(150);
      check('athlete: the training step asks level and season, not the sport-player question', await vis(p, '#obTrain') && await vis(p, '#obLevelQ') && await vis(p, '#obSeasonQ') && !(await vis(p, '#obPlaysQ')));
      check('athlete: five levels to choose from', (await p.$$('#obLevels [data-level]')).length === 5, String((await p.$$('#obLevels [data-level]')).length));
      check('athlete: nothing is saved as the athlete before Use my plan', !(await S(p)).athlete);
      await p.click('#obLevels [data-level=club]'); await p.click('#obSeason [data-season=pre]');
      await finish(p); let st = await S(p);
      check('athlete: level and season saved from sign-up, pre-season programme', st.athlete?.phase === 'pre' && st.athlete?.level === 'club' && st.program?.id === 'ath-cricket-fastSide-pre', JSON.stringify({ a: st.athlete, id: st.program?.id }));
      await askNow(p, []); // the next day: no optional question on day one (master brief, 13 Dec 2026)
      check('athlete: Home does not ask the level again', !/What level do you play at/.test(await p.textContent('#laterQ').catch(() => '')), await p.textContent('#laterQ').catch(() => ''));
      st = await S(p);
      check('athlete: level and programme unchanged the next day', st.athlete?.level === 'club' && st.program?.id === 'ath-cricket-fastSide-pre', JSON.stringify({ a: st.athlete, id: st.program?.id }));
      await c.close(); }
    // Results from lab equipment in the Combine.
    { const { c, p } = await fresh();
      await pick(p, 'performance'); await p.click('#obSports [data-obsport=football]'); await p.waitForTimeout(150);
      const role = await p.$eval('#obRoles [data-obrole]', x => x.dataset.obrole); await p.click(`#obRoles [data-obrole="${role}"]`); await p.waitForTimeout(150); await finish(p);
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); Object.assign(S.combine, { ready: true, age: 24, sex: 'm' }); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
      await p.reload(); await p.waitForTimeout(700);
      await p.evaluate(() => document.querySelector('[data-go=combine]')?.click()); await p.waitForTimeout(500);
      check('combine: "Results from lab equipment" card shown', await p.$('#labFold') !== null);
      await p.evaluate(() => { document.querySelector('#labFold').open = true; });
      await p.click('#labFold [data-clabkind=nordbord]'); await p.waitForTimeout(150);
      check('combine: NordBord asks for left and right', await vis(p, '#clabL') && await vis(p, '#clabR'));
      const csv = 'Name,Date,L Max Force (N),R Max Force (N)\nAli Khan,2026-12-01,301,344\nBilal Ahmed,2026-12-01,350,360\n';
      await p.setInputFiles('#labFold [data-clabfile]', { name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await p.waitForTimeout(400);
      check('combine: a squad file asks which athlete', (await p.$$('#labFold [data-clabname]')).length === 2);
      await p.click('#labFold [data-clabname="Ali Khan"]'); await p.waitForTimeout(400);
      let st = await S(p);
      check('combine: NordBord result saved for that athlete, tagged lab', st.combine.results.nordicF?.value === 301 && st.combine.results.nordicF?.source === 'lab' && st.combine.results.nordicF?.device === 'NordBord', JSON.stringify(st.combine.results.nordicF));
      check('combine: shown in the tests with the device', /NordBord hamstring force/.test(await p.innerText('#combineRoot')) && /lab: NordBord/.test(await p.innerText('#combineRoot')));
      await p.evaluate(() => { document.querySelector('#labFold').open = true; });
      await p.click('#labFold [data-clabkind=cmj]'); await p.waitForTimeout(150); await p.fill('#clabV', '43.5'); await p.click('#labFold [data-cact=labsave]'); await p.waitForTimeout(300);
      st = await S(p);
      check('combine: a typed-in jump counts as the jump test, tagged lab', st.combine.results.cmj?.value === 43.5 && st.combine.results.cmj?.source === 'lab' && (st.combine.history.cmj || []).length === 1);
      await c.close(); }
  } catch (e) { fails++; console.log('FAIL crashed', e.message); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `sport-levels: ${fails} failed` : 'sport-levels: all pass'); process.exit(fails ? 1 : 0);
})();
