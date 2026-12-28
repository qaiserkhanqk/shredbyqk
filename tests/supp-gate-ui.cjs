// Browser test: the supplement-dose eligibility gate on the Nutrition screen (QK's final decision, 20 Dec 2026,
// pre-launch brief §4). Synthetic data only. One person, three states:
//   1. adult, health question unanswered → the guide lists items with no number, one plain sentence, one button;
//      their own saved list stays (recorded, not recommended); no Take buttons that would copy a dose.
//   2. they tap "I have no health conditions and take no regular medicines" → doses appear.
//   3. age removed → no number again, and the one action is "Add your age", which opens the profile card.
// Run: node tests/supp-gate-ui.cjs  (SHOT=/path/prefix for screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
const DOSE = /\d[\d,.]*(\s*(–|-|to)\s*\d[\d,.]*)?\s*(mg|g|µg|mcg|iu|IU)\b/;
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  const openGuide = async () => { await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500); await p.evaluate(() => { document.querySelector('#suppPage').open = true; document.querySelectorAll('#suppPage details').forEach(d => { d.open = true; }); /* 28 Dec 2026: each suggestion opens on its own, so all are opened and their dose lines really are read */ document.querySelector('#foodSupp')?.scrollIntoView(); }); await p.waitForTimeout(200); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k));
      Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 32, sex: 'male', dietGoal: 'gain' });
      S.food ||= {}; S.food.supp = { flags: [], mine: [{ id: 's1', name: 'Creatine monohydrate', dose: '5 g', time: 'morning', at: Date.now() - 864e5 }] }; // health question NOT answered
      S.profile.healthConfirmedNone = false; delete S.profile.healthAsk; // 23 Dec 2026: sign-up's "None" now also confirms in the profile, so this person is put back to "never answered"
      localStorage.setItem(k, JSON.stringify(S)); }, K);
    await p.reload(); await p.waitForTimeout(900);
    await openGuide();

    // 1. Unanswered.
    const items1 = await p.$$eval('#foodSupp [data-supp] .data', els => els.map(e => e.innerText));
    check('unanswered: the guide still lists items', items1.length > 0, items1.length);
    check('unanswered: no number in any item\'s dose line', items1.every(t => t.trim() && !DOSE.test(t)), JSON.stringify(items1));
    const gate1 = await text('#suppGate');
    check('unanswered: one plain sentence says why', /haven't told the app yet whether any health condition or regular medicine applies/.test(gate1), gate1);
    check('unanswered: exactly one action, the health question', (await p.$$('#foodSupp [data-suppconfirm]')).length === 1 && !(await p.$('#foodSupp [data-suppage]')));
    check('unanswered: no Take button that would copy a dose', (await p.$$('#foodSupp [data-suppdose]')).length === 0);
    const guideTxt1 = await text('#foodSupp');
    check('unanswered: their own saved creatine is still listed (a record)', /Creatine monohydrate/.test(guideTxt1) && /5 g/.test(guideTxt1), guideTxt1.slice(0, 400));
    // A limit is a warning and stays ("Do not take more than 4,000 IU a day…"); their own typed "5 g" is a record.
    const LIMIT = /(more than|above|over|under|upper (level|limit)( for adults)? is)\s+\d[\d,.]*\s*(mg|g|µg|mcg|iu|IU)\b/g;
    const left1 = guideTxt1.replace(LIMIT, '').replace(/\(5 g\)|\b5 g\b/g, '');
    check('unanswered: no app figure anywhere in the guide (limits and their own typed "5 g" aside)', !DOSE.test(left1), left1.match(new RegExp(DOSE.source, 'g')));
    await shot('1-unanswered', '#foodSupp');

    // 2. They answer.
    await p.click('#foodSupp [data-suppconfirm]'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelectorAll('#suppPage details').forEach(d => { d.open = true; }));
    const items2 = await p.$$eval('#foodSupp [data-supp] .data', els => els.map(e => e.innerText));
    check('answered: doses appear', items2.some(t => DOSE.test(t)), JSON.stringify(items2));
    check('answered: the gate line and the button are gone', !(await p.$('#suppGate')) && !(await p.$('#foodSupp [data-suppconfirm]')));
    check('answered: saved on the phone with a date', await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)).food.supp; return s.confirmedNone === true && s.confirmedNoneAt > 0; }, K));
    await shot('2-answered', '#foodSupp');

    // 3. Age removed: no number again, one action "Add your age", and it opens the profile card.
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); delete S.profile.age; delete S.profile.ageBand; /* 23 Dec 2026: sign-up now always records an age, so the "18+" band (a known adult for this gate since 20 Dec) is removed too */ localStorage.setItem(k, JSON.stringify(S)); }, K);
    await p.reload(); await p.waitForTimeout(900); await openGuide();
    const items3 = await p.$$eval('#foodSupp [data-supp] .data', els => els.map(e => e.innerText));
    check('no age: no number in any dose line', items3.length > 0 && items3.every(t => t.trim() && !DOSE.test(t)), JSON.stringify(items3));
    check('no age: the sentence says the age is missing', /Your age is not on file/.test(await text('#suppGate')), await text('#suppGate'));
    const ageBtn = await p.$('#foodSupp [data-suppage]');
    check('no age: one action, "Add your age"', !!ageBtn && /Add your age/.test(await ageBtn.innerText()) && !(await p.$('#foodSupp [data-suppconfirm]')));
    await shot('3-noage', '#foodSupp');
    if (ageBtn) { await ageBtn.click(); await p.waitForTimeout(800); }
    check('"Add your age" opens Me with the profile card open and the age field there', await p.evaluate(() => document.querySelector('.screen.on')?.id === 'progress' && document.querySelector('#meCard')?.open === true && !!document.querySelector('#pAge')), await p.evaluate(() => document.querySelector('.screen.on')?.id));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack || e.message); }
  await b.close();
  console.log(fails ? `supp-gate-ui: ${count - fails} passed, ${fails} failed` : `supp-gate-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();
