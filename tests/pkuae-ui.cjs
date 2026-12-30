// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Browser test: Pakistan and UAE fit (five-star batch 4, 25 Dec 2026). What a member in Pakistan sees on the real
// screens after the second round: her own city and Friday's name on the prayer line, the Home set-up she named at
// sign-up, the Urdu note beside both language switches, and the waist form's starting choice. Every value is invented
// for the test. Run: NODE_PATH=<playwright> TZ=Asia/Dubai node tests/pkuae-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  const text = s => p.evaluate(s => document.querySelector(s)?.textContent || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  try {
    // Friday 25 Dec 2026, 09:00 on the phone's clock: before Dhuhr everywhere in Pakistan and the UAE.
    await p.clock.install({ time: new Date(2026, 11, 25, 9, 0) });
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // A member in Sukkur who said "Home, nothing" at sign-up and has prayer times on.
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
      S.profile = { ...(S.profile || {}), shopsIn: 'pk', trainPlace: 'none', sex: 'female', age: 34 }; delete S.profile.setup; delete S.profile.setups; delete S.profile.setupToday;
      S.food = { ...(S.food || {}), city: 'Sukkur', lang: 'en' };
      S.prefs = { ...(S.prefs || {}), prayer: { on: true, city: 'Sukkur', method: 'karachi', asr: 'hanafi', offset: 0 } };
      if (S.lg) delete S.lg.metab;
      // A programme, so Training shows the "Training at" row (the same seed tests/train-personal.cjs uses).
      S.program = { id: 'strengthBuilder', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.readiness = []; delete S.checkin; S.checkinLog = []; S.profile.pain = []; S.profile.weightKg = 70; S.profile.equip = [];
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.goto('https://shred.local/'); await p.waitForTimeout(1200);

    /* ---- prayer line: her city's time, Friday's name ---- */
    const line = await text('#prayerLine');
    check('Home shows the next prayer for a member with prayer times on', await vis('#prayerLine') && /\d{1,2}:\d{2}/.test(line), line);
    check('on a Friday morning it reads "Dhuhr (Jumu\'ah)"', /Dhuhr \(Jumu'ah\)/.test(line), line);

    /* ---- Training: the Home set-up she named ---- */
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(900);
    await p.evaluate(() => { const d = document.querySelector('#trainRest'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: simplify Training): where you train, tools and changing programme sit under one "More"
    const chip = await p.evaluate(() => document.querySelector('#setupRow [data-setup].on')?.dataset.setup || null), sum = await text('#setupSum');
    check('Training opens on the Home set-up, not Gym', chip === 'home', chip);
    check('and says bodyweight only (it used to assume dumbbells and bands)', /bodyweight/i.test(sum) && !/dumbbell|band/i.test(sum.split('·')[0]), sum);
    await p.click('#setupRow [data-setup=gym]'); await p.waitForTimeout(500);
    check('one tap on Gym changes it, and the choice is kept', (await p.evaluate(() => document.querySelector('#setupRow [data-setup].on')?.dataset.setup)) === 'gym' && (await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).profile.setup)) === 'gym');

    /* ---- Nutrition: the Urdu note ---- */
    await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(900);
    check('English: no note on Nutrition', !(await vis('#foodLangNote')));
    await p.click('#foodLang'); await p.waitForTimeout(600);
    const note = await text('#foodLangNote');
    check('Urdu chosen: the note says no native reader has read it yet', await vis('#foodLangNote') && /has not yet been read by a native Urdu reader/.test(note), note);
    check('the note stays in English, left to right', (await p.getAttribute('#foodLangNote', 'dir')) === 'ltr' && !/[\u0600-\u06FF]/.test(note));
    check('the same note is beside "App language" in Me', /has not yet been read by a native Urdu reader/.test(await text('#pAppLangNote')) && !(await p.evaluate(() => document.getElementById('pAppLangNote').hidden)));
    await p.click('#foodLang'); await p.waitForTimeout(600);
    check('back to English: the note goes, in both places', !(await vis('#foodLangNote')) && (await p.evaluate(() => document.getElementById('pAppLangNote').hidden)) === true);

    /* ---- Longevity: the waist reference starts on South Asian for Pakistan ---- */
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(900);
    if (await p.$('#lgAssess [data-lgact=met]')) {
      await p.click('#lgAssess [data-lgact=met]'); await p.waitForTimeout(500);
      check('Metabolic Health: the waist reference starts on South Asian', (await p.evaluate(() => document.getElementById('lg4Region')?.value)) === 'south-asian');
      check('one line of form, no extra explanation; the choice is there to change', !(await p.$('#lg4RegionNote')) && (await p.$$('#lg4Region option')).length > 1); // 26 Dec 2026, deliberate (QK: no extra wording)
      check('nothing is saved by opening the form', (await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).lg?.metab?.region)) == null);
      await p.evaluate(() => { document.querySelector('#lg4MetForm').open = true; }); await p.selectOption('#lg4Region', ''); await p.click('[data-lg4met]'); await p.waitForTimeout(500);
      if (await p.isVisible('#lgAssess [data-lgact=met]')) { await p.click('#lgAssess [data-lgact=met]'); await p.waitForTimeout(400); }
      check('a saved "Not sure" is kept: the form does not go back to South Asian', (await p.evaluate(() => document.getElementById('lg4Region')?.value)) === '' && !(await p.$('#lg4RegionNote')), await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).lg?.metab || null)));
    } else check('Metabolic Health tile is on Longevity', false, 'no #lgAssess [data-lgact=met]');

    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('the run finished', false, e.stack || e.message); }
  await b.close();
  console.log(fails ? `\npkuae-ui: ${fails} of ${count} failed` : `\npkuae-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();
