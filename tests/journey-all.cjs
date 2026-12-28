// One person's day across every tab, with all of December's additions switched on together: past training, a joint-pain
// flag, Home/Gym setups, the training calendar panel, day tags, the check-in note, habits, and the coach dashboard
// reading it all back. Catches features that pass alone but break each other.
// Run: NODE_PATH=<playwright> node tests/journey-all.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  const text = (pg, sel) => pg.evaluate(s => document.querySelector(s)?.innerText || '', sel);
  const vis = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p, { route: 'physical' }) /* complete brief 13 Dec 2026 stage 3: wellbeing has no programme; this test needs one */; await p.waitForTimeout(500);

  // A week of history: bench on two earlier days, an elbow flag yesterday, food logged, a tag, a check-in note.
  await p.evaluate(() => {
    const S = window.__shred.S, D = 864e5, noon = new Date().setHours(12, 0, 0, 0);
    for (const d of [3, 1]) for (let i = 0; i < 3; i++) S.sessions.push({ ex: 'benchPress', name: 'Bench Press', at: noon - d * D + i * 6e4, kg: 60, reps: 8, rir: 2, manual: true });
    S.jointFlags = [{ at: noon - D + 4e5, ex: 'benchPress', area: 'elbow' }];
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(900); await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(300);
  check('Home opens with no errors', errs.length === 0, errs.join(' | '));

  // Training: setups, calendar panel, the swap offer for the flagged exercise.
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('#trainRest'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: simplify Training): where you train, tools and changing programme sit under one "More"
  check('Training: "Training at" Gym / Home / Travel row', await vis(p, '#setupRow') && (await p.$$('#setupRow [data-setup]')).length === 3, await text(p, '#setupRow'));
  await p.click('#setupRow [data-setup=home]'); await p.waitForTimeout(300);
  check('switching to Home keeps Training working', await p.$eval('#setupRow [data-setup=home]', x => x.classList.contains('on')) && errs.length === 0, errs.join(' | '));
  await p.click('#setupRow [data-setup=gym]'); await p.waitForTimeout(300);
  await p.click('#trainCal [data-tcal="-1"]'); await p.waitForTimeout(300);
  check('calendar: yesterday opens its panel with Bench Press 60 kg × 8, not History', await vis(p, '#trainDay') && /Bench Press/.test(await text(p, '#trainDay')) && /60 ?kg × 8/.test(await text(p, '#trainDay')) && !(await vis(p, '#histDayBox')), await text(p, '#trainDay'));
  await p.click('#trainDay [data-tdayclose]').catch(() => {}); await p.waitForTimeout(200);
  await p.evaluate(() => { const d = document.querySelector('#trainRest'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: "way too crowded"): History sits in "Plan, history and equipment"
  check('History line still shows on Training', await vis(p, '#histLine'), await text(p, '#histLine'));

  // Nutrition: day tags and the weekly check-in note.
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  // The folded line's hint now reads 'Optional: dawat, fasting, travel…' (not 'late dinner'); the chips are checked once opened below.
  await p.evaluate(() => { const d = document.querySelector('#foodRest'); if (d) d.open = true; }); // 27 Dec 2026: the day tags sit under Nutrition's "More", which no longer opens by itself
  check('Nutrition: day tag row is there', await vis(p, '#foodTags') && /Anything different/i.test(await text(p, '#foodTags')) && /dawat/i.test(await text(p, '#foodTags')), await text(p, '#foodTags'));
  // UX sweep 2026-12-05: the tags are folded to one line until opened (they filled a screen on every visit).
  check('…folded to one line until opened', !(await p.$eval('#tagFold', d => d.open)) && !(await p.isVisible('#foodTags [data-daytag="late-dinner"]')));
  await p.click('#tagFold > summary'); await p.waitForTimeout(150);
  await p.click('#foodTags [data-daytag="late-dinner"]'); await p.waitForTimeout(150);
  check('…stays open with a tag set, after the page redraws', await p.$eval('#tagFold', d => d.open));
  check('…a tag tap is saved for today', await p.evaluate(() => Object.values(window.__shred.S.food?.dayTags || {}).some(t => t.includes('late-dinner'))));
  await p.evaluate(() => { const S = window.__shred.S; ((S.food ||= {}).adapt ||= {}).note = { reasons: ['travel'], text: 'Lahore trip', at: Date.now() }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  check('Nutrition still has no errors after tags and a note', errs.length === 0, errs.join(' | '));

  // Coach dashboard (demo): this phone's summary reads the flag and the note.
  const q = await c.newPage(); q.on('pageerror', e => errs.push('coach: ' + e.message + ' @ ' + (e.stack||'').split('\n').slice(0,4).join(' < ')));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1300);
  const week = await text(q, '#cdWeekList');
  check('coach "This week": this phone shows the elbow pain flag', /Pain flagged[^\n]*elbow/i.test(week), week);
  check('coach "This week": the bench sessions count as training', /Trained/.test(week), week);
  await q.click('[data-client=this-phone]'); await q.waitForTimeout(300);
  check('coach detail opens for this phone with a habits section', await vis(q, '.cd-habits'), await text(q, '.cd-habits'));

  // Back in the app: every tab once more.
  for (const t of ['today', 'train', 'food']) { await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(250); }
  check('no sideways scrolling on any tab', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  check('no page errors anywhere in the journey', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `journey-all: ${fails} failed` : 'journey-all: all pass');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
