// One-phone brief §5 (QK, 22 Dec 2026) in the real app: the body map's tap-through history and the real owner switch.
//   Tap Heart → lipid trends with dates and sources, and what was logged around that time. Tap Blood sugar → glucose
//   and HbA1c history. Every area with results can be opened. Share view keeps the dates and hides every value.
//   No causes, organ ratings or forecasts. The four Longevity results appear only after the owner's own switch.
//   node tests/onephone-bodymap-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/review/one-phone-2026-12-22/screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0; const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got ?? '')).slice(0, 500)}`}`); if (!ok) fails++; };
const DAY = 864e5;
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: process.env.TZ || 'Asia/Dubai' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const wait = ms => p.waitForTimeout(ms), go = id => p.evaluate(i => window.__shred.tab(i), id);
    const text = sel => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
    await p.goto('https://shred.local/?qkTheme=studio'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { route: 'physical', gender: 'man', age: 41, name: 'Test Patient Alpha' }); await wait(800);
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(DAY => {
      const S = window.__shred.S, now = Date.now(), r = (id, value, unit, ago, x = {}) => ({ id, value, si: value, unit, at: now - ago * DAY, via: 'report', confirmed: true, draw: 'd' + ago, source: 'Synthetic Lab', ...x });
      S.longevity ||= {};
      S.longevity.bloods = [
        r('ldl', 3.9, 'mmol/L', 190, { hi: 3.4 }), r('ldl', 3.1, 'mmol/L', 10, { hi: 3.4, src: { line: 'LDL Cholesterol 3.1 mmol/L < 3.4', raw: '3.1', page: 2 } }), r('hdl', 1.1, 'mmol/L', 10, { lo: 1 }), r('tg', 1.9, 'mmol/L', 10, { hi: 1.7 }),
        r('hba1c', 5.8, '%', 190, { hi: 5.6 }), r('hba1c', 5.6, '%', 10, { hi: 5.6 }), r('glucose', 5.2, 'mmol/L', 10, { lo: 3.9, hi: 5.5 }),
        r('alt', 31, 'U/L', 10, { hi: 41 }), r('creat', 88, 'µmol/L', 10, { lo: 62, hi: 106 }), r('tsh', 2.1, 'mIU/L', 10, { lo: 0.4, hi: 4 }),
        r('vitd', 55, 'nmol/L', 10, { lo: 50, hi: 250, via: 'typed' }), r('k', 4.4, 'mmol/L', 10, { lo: 3.5, hi: 5.1 }), r('crp', 2, 'mg/L', 10, { hi: 5 }),
        r('glucose', 9.9, 'mmol/L', 10, { demo: true, draw: 'demo' }),
      ];
      S.sessions ||= []; for (const [ago, ex, kind, mins] of [[14, 'squat'], [16, 'run', 'run', 30], [20, 'rdl'], [25, 'run', 'run', 25]]) S.sessions.push({ at: now - ago * DAY, ex, name: ex, reps: 8, good: 8, kind, mins });
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    }, DAY);
    await p.reload(); await wait(900); await go('bloods'); await wait(900);

    /* Every area with results can be opened */
    const areas = await p.$$eval('[data-st=areas] [data-region]', xs => xs.map(x => x.dataset.region));
    check('every area with a saved result has its own button (body areas and list-only groups)', ['heart', 'sugar', 'liver', 'kidney', 'thyroid', 'vitamins', 'salts', 'inflammation'].every(a => areas.includes(a)), areas);
    const small = await p.$$eval('[data-st=areas] [data-region]', xs => xs.filter(x => x.getBoundingClientRect().height < 44).length);
    check('each area button is at least 44 px tall', small === 0, small);

    /* Heart */
    await p.click('[data-st=areas] [data-region=heart]'); await wait(300);
    const heart = await text('[data-st=region-history]');
    check('Heart: LDL history with both dates, newest first, and each value', /LDL[^]*2 results[^]*lower than the time before/.test(heart) && /3\.1 mmol\/L[^]*3\.9 mmol\/L/.test(heart), heart);
    check('Heart: HDL and triglycerides say there is no direction yet', (heart.match(/one result so far, so no direction yet/g) || []).length === 2, heart);
    check('Heart: each point shows its source and who confirmed it', /Lab report you added · Confirmed by you · Not reviewed by a clinician/.test(heart), heart);
    check('Heart: a point read from a report shows the line printed on it and its page (22 Dec 2026, Edition 2 §5)', /Printed on your report, page 2: LDL Cholesterol 3\.1 mmol\/L < 3\.4/.test(await text('[data-st=region-history] [data-st=printed]')), await text('[data-st=region-history] [data-st=printed]'));
    const act = await text('[data-st=region-activity]');
    check('Heart: what was logged in the four weeks before the sample (counts only)', /you logged workouts on 4 days, 2 with cardio, 55 minutes timed/.test(act), act);
    check('Heart: says plainly that no cause is claimed and no organ is rated', /does not say that one caused the other/.test(await text('[data-st=region-caution]')) && /does not rate or predict/.test(await text('[data-st=region-caution]')));
    const card = await text('[data-st=region-card]');
    check('Heart: no causal, rating or forecast wording', !/because of|caused by|thanks to|led to|due to your|heart (age|score|health is)|will (be|drop|rise)|on track|risk of/i.test(card.replace('does not say that one caused the other', '')), card);
    check('Heart: the demo result is nowhere', !/9\.9/.test(await text('#bloods > [data-st-health]')));
    await p.$eval('[data-st=region-history]', el => el.scrollIntoView({ block: 'start' })); await wait(200); fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, '11-bodymap-heart-history.png') });

    /* Blood sugar */
    await p.click('[data-st=areas] [data-region=sugar]'); await wait(300);
    const sugar = await text('[data-st=region-history]');
    check('Blood sugar: HbA1c history (two dates) and fasting glucose', /HbA1c[^]*2 results[^]*5\.6 %[^]*5\.8 %/.test(sugar) && /glucose[^]*5\.2 mmol\/L/i.test(sugar), sugar);
    await p.$eval('[data-st=region-history]', el => el.scrollIntoView({ block: 'start' })); await wait(200); await p.screenshot({ path: path.join(SHOTS, '12-bodymap-blood-sugar-history.png') });

    /* A list-only group */
    await p.click('[data-st=areas] [data-region=salts]'); await wait(300);
    check('Salts and minerals (not an organ) opens the same way', /Potassium[^]*4\.4 mmol\/L/.test(await text('[data-st=region-card]')), await text('[data-st=region-card]'));

    /* Share view: dates stay, values go */
    await p.click('[data-st=areas] [data-region=heart]'); await wait(200); await p.click('[data-st=share]'); await wait(300);
    const shared = await text('#bloods > [data-st-health]');
    check('Share view: the history keeps test names and dates and hides every value, unit and direction', /LDL/.test(await text('[data-st=region-history]')) && !/3\.1|3\.9|1\.1|1\.9|mmol|lower than/.test(shared), shared.slice(0, 600));
    check('Share view: the printed line (which holds the value) is hidden too', !(await p.$('[data-st=printed]')));
    check('Share view: accessibility text carries no value either', await p.$$eval('#bloods [aria-label], #bloods [title], #bloods [alt]', xs => !xs.some(x => /\d\.\d\s*(mmol|%)/.test(`${x.getAttribute('aria-label') || ''} ${x.title || ''} ${x.alt || ''}`))));
    await p.click('[data-st=share]'); await wait(200);

    /* No device data: the screen still works and says "not recorded", never zero */
    await p.evaluate(() => { const S = window.__shred.S; S.sessions = []; S.readiness = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await p.reload(); await wait(900); await go('bloods'); await wait(700);
    await p.click('[data-st=areas] [data-region=heart]'); await wait(300);
    check('nothing logged: says not recorded here, not that nothing was done', /Nothing was logged in the app[^]*not recorded here, not that you did nothing/.test(await text('[data-st=region-activity]')), await text('[data-st=region-activity]'));

    /* The real owner switch for the four Longevity results */
    await go('longevity'); await wait(700);
    // 26 Dec 2026: QK switched the four results on for everyone on 22 Dec; this file was in no run list and still expected off.
    check('as shipped (QK, 22 Dec 2026): the four results are on Longevity', !!(await p.$('#lgFour')) /* 27 Dec 2026: the block now holds only the safety line, so it takes no room when there is none */);
    check('…and no switch is stored', await p.evaluate(() => localStorage.getItem('shred_lg_flags_v1')) === null);
    await p.click('#meBtn'); await wait(300); await p.evaluate(() => { const d = document.getElementById('diagCard'); d.open = true; d.scrollIntoView(); }); await p.waitForSelector('#diagTable [data-appver]');
    check('the owner controls are hidden from a member', await p.isHidden('#ownerPreviewCard'));
    for (let i = 0; i < 7; i++) await p.click('#diagTable [data-appver]'); await wait(300);
    if (!(await p.isVisible('#opLgFour').catch(() => false))) { await p.check('#opSwitch').catch(() => {}); await wait(400); }
    check('the owner reaches the switch (7 taps on the app version)', await p.isVisible('#opLgFour'), await text('#ownerPreviewCard'));
    check('the switch shows them as on', await p.isChecked('#opLgFour'));
    await p.uncheck('#opLgFour'); await wait(300);
    check('turning it off is stored for this phone only (not in the member record)', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_lg_flags_v1') || '{}').overview === false && !/lg_flags|"overview"/.test(localStorage.getItem('shred_qk_v1'))));
    await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(() => document.querySelector('#sheet [data-close], #sheetClose')?.click()); await wait(200);
    await p.reload(); await wait(900); await go('longevity'); await wait(900);
    check('switched off: they are gone', !(await p.$('#lgFour')));
    await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('shred_lg_flags_v1')); f.overview = true; localStorage.setItem('shred_lg_flags_v1', JSON.stringify(f)); }); await p.reload(); await wait(900); await go('longevity'); await wait(700);
    check('switched on again: they are back (reversible)', !!(await p.$('#lgFour')) /* 27 Dec 2026: the block now holds only the safety line, so it takes no room when there is none */);
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { fails++; console.log('FAIL crashed:', e.message.split('\n').slice(0, 5).join(' / ')); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'onephone-bodymap-ui: all pass'); process.exit(fails ? 1 : 0);
})();
