// Three levels at sign-up (QK, 2026-12-06): general; plays a sport (goal plan + sport work inside the days);
// competitive athlete (level + season). And results from lab equipment in the Athlete Combine (CSV or typed in).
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
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); await p.fill('#welcomeName', 'Test'); await p.click('#welcomeBtn'); return { c, p };
  }
  const finish = async p => { await p.click('#obTrainNext'); await p.click('#aboutNext'); await p.click('#obBodySkip'); await p.click('#obPostureSkip'); await p.click('[data-steps=light]'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(900); };
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  try {
    // Level names on the first question.
    { const { c, p } = await fresh();
      const areas = await p.$$eval('#obAreas [data-area] b', bs => bs.map(x => x.textContent.trim()));
      check('main focus offers "Competitive athlete"', areas.includes('Competitive athlete') && !areas.includes('Professional athlete'), areas.join('|'));
      await c.close(); }
    // Level 1: general. No sport picked by default.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.click('#obGoals [data-goal=muscle]'); await p.waitForTimeout(150);
      check('general: "Do you play a sport regularly?" asked in the training step, "No" chosen', await vis(p, '#obPlaysQ') && await p.$eval('#obPlaySports [data-play=none]', x => x.classList.contains('on')));
      check('general: no level or season question', !(await vis(p, '#obLevelQ')) && !(await vis(p, '#obSeasonQ')));
      check('general: no times-a-week until a sport is picked', !(await vis(p, '#obPerWeekQ')));
      await finish(p); const st = await S(p);
      check('general: nothing saved for sport', !st.profile.playsSport && !(st.profile.also || []).includes('sport'));
      await c.close(); }
    // Level 2: plays padel 3 times a week.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=physical]'); await p.click('#obGoals [data-goal=muscle]'); await p.waitForTimeout(150);
      await p.click('#obPlaySports [data-play=yes]'); await p.click('#obPlaySports [data-play=padel]'); await p.waitForTimeout(100); // "Yes" shows the sports (2026-12-09)
      check('plays a sport: times a week appears after picking one', await vis(p, '#obPerWeekQ') && (await p.$$('#obPerWeek [data-perweek]')).length === 4);
      await p.click('#obPerWeek [data-perweek="3"]'); await p.waitForTimeout(100);
      await finish(p); const st = await S(p);
      check('plays a sport: saved as padel, 3 times a week', st.profile.playsSport?.sport === 'padel' && st.profile.playsSport?.perWeek === 3, JSON.stringify(st.profile.playsSport));
      check('plays a sport: the goal programme is kept (not a padel athlete programme)', !String(st.program?.id || '').startsWith('ath-') && !st.athlete, st.program?.id);
      check('plays a sport: "Train for a sport" added, so Performance lab shows', (st.profile.also || []).includes('sport'));
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
      check('plays a sport: Performance lab tools on Training', await vis(p, '#athleteTools'));
      await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
      const prog = await p.evaluate(() => [...document.querySelectorAll('#today, #train, #homeWorkout, #rsheet')].map(x => x.innerText).join(' '));
      check('plays a sport: padel prevention work shows in the programme', /Band External Rotation|Eccentric Wrist Extension/.test(prog), prog.slice(0, 300));
      await c.close(); }
    // Level 3: competitive athlete, club level, in season.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=performance]'); await p.click('#obSports [data-obsport=cricket]'); await p.waitForTimeout(150);
      await p.click('#obRoles [data-obrole=fastSide]'); await p.waitForTimeout(150);
      check('athlete: level and season asked in the training step', await vis(p, '#obLevelQ') && await vis(p, '#obSeasonQ') && (await p.$$('#obLevels [data-level]')).length === 5 && (await p.$$('#obSeason [data-season]')).length === 3);
      check('athlete: pre-season is the default, no sport-player question', await p.$eval('#obSeason [data-season=pre]', x => x.classList.contains('on')) && !(await vis(p, '#obPlaysQ')));
      await p.click('#obLevels [data-level=club]'); await p.click('#obSeason [data-season=in]'); await p.waitForTimeout(100);
      await finish(p); const st = await S(p);
      check('athlete: level and season saved, in-season programme', st.athlete?.level === 'club' && st.athlete?.phase === 'in' && st.program?.id === 'ath-cricket-fastSide-in', JSON.stringify({ a: st.athlete, id: st.program?.id }));
      await c.close(); }
    // Results from lab equipment in the Combine.
    { const { c, p } = await fresh();
      await p.click('#obAreas [data-area=performance]'); await p.click('#obSports [data-obsport=football]'); await p.waitForTimeout(150);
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
