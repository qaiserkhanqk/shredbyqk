// Training fitted to the day (2026-12-05): equipment setups (Gym / Home / Travel) and outside workouts read from
// Apple Health (a fake Health plugin stands in for HealthKit here).
// Run: node tests/train-personal.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const shot = n => process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null;
  const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(350); };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.readiness = []; delete S.checkin; S.checkinLog = []; S.program = { id: 'strengthBuilder', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.prefs.logMode = 'quick'; S.profile.pain = []; S.profile.weightKg = 80; S.profile.equip = []; delete S.profile.setup; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700);
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);

  /* ---------- Equipment setups ---------- */
  const lib = await p.evaluate(async () => { const { LIB } = await import('./js/library.js'); return Object.fromEntries(Object.values(LIB).map(x => [x.id, { eq: x.equipment, m: (x.muscles || [])[0] }])); });
  const gymItems = await p.evaluate(() => window.__shred.dayItems().map(x => x[0]));
  await p.evaluate(() => { const d = document.querySelector('#trainRest'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: simplify Training): where you train, tools and changing programme sit under one "More"
  check('Training shows "Training at" with Gym picked by default', await vis('#setupRow') && /Training at/i.test(await text('#setupRow')) && await p.$eval('#setupRow [data-setup=gym]', b => b.classList.contains('on')) && /Full gym/.test(await text('#setupSum')), await text('#setupRow'));
  check('…Gym by default: today has barbell work as before', gymItems.some(id => lib[id]?.eq === 'Barbell'), gymItems.join());
  await shot('setup-gym');
  await tap('#setupRow [data-setup=travel]');
  const travelItems = await p.evaluate(() => window.__shred.dayItems().map(x => x[0]));
  check('Travel (bodyweight only): no exercise today needs equipment', travelItems.every(id => ['Bodyweight', 'No equipment', 'None', 'Wall', 'Mat', 'Chair', 'Towel', 'Table', 'Ab wheel', 'Dowel', 'Foam roller', 'Ball', 'Exercise ball', 'Medicine ball', 'Sandbag', 'Slant board'].includes(lib[id]?.eq)), travelItems.map(id => `${id}:${lib[id]?.eq}`).join());
  check('…the setup is remembered', (await S()).profile.setup === 'travel');
  check('…and the line says exercises were swapped for the same muscles', /Bodyweight only/.test(await text('#setupSum')) && /swapped for this equipment, same muscles/.test(await text('#setupSum')), await text('#setupSum'));
  await tap('#setupRow [data-setup=home]');
  await tap('#setupRow [data-setupedit]');
  check('Edit equipment opens the Home setup with its items', await vis('#setupItems') && /Home setup/.test(await text('#rsheetTitle')) && (await p.$$('#setupItems [data-setupitem]')).length === 8);
  if (await p.$eval('#setupItems [data-setupitem=bands]', b => b.classList.contains('on'))) await tap('#setupItems [data-setupitem=bands]');
  await tap('#setupItems [data-setupitem=bench]');
  await p.fill('#setupDb', '20'); await p.dispatchEvent('#setupDb', 'change'); await p.waitForTimeout(250);
  check('…ticking items and the heaviest dumbbells is saved for Home', JSON.stringify((await S()).profile.setups?.home) === JSON.stringify({ equip: ['dumbbells', 'bench'], dbMax: 20 }) && /Dumbbells up to 20 kg, Bench/.test(await text('#setupEditSum')), JSON.stringify((await S()).profile.setups));
  await shot('setup-edit');
  await tap('#rsheetBack');
  const homeItems = await p.evaluate(() => window.__shred.dayItems().map(x => x[0]));
  check('Home (dumbbells + bench): no barbell, cable or machine exercise today', homeItems.every(id => !['Barbell', 'Cable', 'Machine', 'EZ bar'].includes(lib[id]?.eq)), homeItems.map(id => `${id}:${lib[id]?.eq}`).join());
  await tap('#setupRow [data-setup=gym]');
  check('back to Gym: today\'s session is the usual one again', JSON.stringify(await p.evaluate(() => window.__shred.dayItems().map(x => x[0]))) === JSON.stringify(gymItems));
  check('…the Gym list was never touched', (await S()).profile.equip.length === 0);

  /* ---------- Outside workouts from Apple Health (fake Health plugin on a fake iPhone) ---------- */
  await p.addInitScript(() => {
    const y = new Date(); y.setDate(y.getDate() - 1); y.setHours(12, 0, 0, 0);
    const fs = y.getTime(), now = Date.now();
    window.__fakeWorkouts = [
      { activity: 'football', start: fs, end: fs + 60 * 60e3, mins: 60, kcal: 540, sourceName: 'Apple Watch', bundleId: 'com.apple.health.x', mine: false },
      { activity: 'strength', start: now - 3 * 3600e3, end: now - 2 * 3600e3, mins: 60, kcal: 300, sourceName: 'Shred', bundleId: 'qk.shred', mine: true },
      { activity: 'walking', start: now - 31 * 60e3, end: now - 60e3, mins: 30, kcal: 0, sourceName: 'iPhone', bundleId: 'com.apple.health.y', mine: false },
    ];
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Health: {
      isAvailable: async () => ({ available: true }), requestAuthorization: async () => ({ granted: null }),
      read: async () => ({ samples: [] }), saveWorkout: async () => ({ saved: false }),
      readWorkouts: async () => { window.__readWorkoutsCalls = (window.__readWorkoutsCalls || 0) + 1; return { workouts: window.__fakeWorkouts }; },
    } } };
  });
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.health = { data: {}, asked: { workout: true }, granted: null, at: 0, status: null }; S.sessions = S.sessions.filter(s => s.demo); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
  const out = (await S()).outside || [];
  check('Apple Health workouts from other apps are read in (football, walk)', out.length === 2 && out.some(w => w.activity === 'football' && w.kcal === 540) && out.some(w => w.activity === 'walking'), JSON.stringify(out));
  check('…the workout this app saved itself is left out', !out.some(w => w.activity === 'strength'));
  const rec = await p.evaluate(() => window.__shred.recoveryNow());
  check('yesterday\'s football shows on the recovery dots: legs recently worked, chest rested', rec.Quads < 0.95 && rec.Hamstrings < 0.95 && rec.Chest === 1, JSON.stringify(rec));
  check('…a 30-minute walk alone moves nothing else (shoulders rested)', rec.Shoulders === 1);
  const yCell = await p.$eval('#trainCal [data-tcal="-1"]', b => ({ txt: b.querySelector('.tcal-s').textContent, out: b.classList.contains('out'), aria: b.getAttribute('aria-label') }));
  check('the training calendar marks yesterday with "Football"', yCell.txt === 'Football' && yCell.out && /Football from Apple Health/.test(yCell.aria), JSON.stringify(yCell));
  await shot('outside-cal');
  await tap('#trainCal [data-tcal="-1"]');
  const body = await text('#trainDay'); // 2 Jan 2027: one row per activity now (js/activities-ui.js): name, start time, calories and minutes; no source line.
  check('yesterday\'s panel under the calendar lists the football with minutes and calories', await vis('#trainDay') && /Football/.test(body) && /about 540 kcal/.test(body) && /60 min/.test(body), body.slice(0, 200));
  await shot('outside-day');

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `train-personal: ${fails} FAILED` : 'train-personal: all pass'); process.exit(fails ? 1 : 0);
})();
