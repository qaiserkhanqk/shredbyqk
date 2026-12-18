// Joints, flares and medicines on the Rehab page (js/joints-ui.js), in the real app. Run: node tests/joints-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { try { delete Navigator.prototype.share; } catch {} });
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    const text = sel => p.textContent(sel);
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // Short sign-up (2026-12-12): focus first, no posture/activity/food/mind/bloods steps; the name is on the plan screen.
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    // 18 Dec 2026, deliberate change: Oxford Scores and FRAX wording now ship on (QK confirmed the licences). This test
    // checks the switched-off path first, so it turns both off on this phone; the on path is checked further down.
    await p.evaluate(() => localStorage.setItem('shred_joint_flags_v1', JSON.stringify({ oxfordScores: false, fraxWording: false })));
    await p.evaluate(() => { window.__shred.S.profile.age = 30; window.__shred.S.profile.ageSetAt = Date.now(); });
    const appSrc = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
    check('the joints screens load lazily (no static import in app.js)', !/^import .*joints/m.test(appSrc) && /import\('\.\/joints-ui\.js'\)/.test(appSrc));
    // Sign-up for rehab ends on the Rehab page.
    await p.waitForSelector('#jtCard', { timeout: 5000 }).catch(() => {});
    await tap('[data-jsec=diary]'); // re-render now the age is known
    check('the Rehab page shows the joints card', await p.isVisible('#jtCard'));
    const chips = await p.$$eval('[data-jsec]', a => a.map(x => x.textContent));
    check('adult sees all seven sections', ['Flare diary', 'Joint map', 'Medicines', 'Bone check', 'Knee and hip', 'Ask my physio', 'About this app'].every(x => chips.includes(x)), chips.join(','));

    // 1. Diary
    await p.$eval('#jd_pain', el => { el.value = 6; el.dispatchEvent(new Event('input', { bubbles: true })); });
    check('the slider shows its value', (await text('#jo_pain')) === '6');
    await p.fill('#jdStiff', '45'); await tap('[data-swell="1"]'); await p.fill('#jdNote', 'Stiff hands');
    await tap('#jdSave');
    check('the day is saved', /Saved for/.test(await text('#jdMsg')) && await p.evaluate(() => { const d = Object.values(window.__shred.S.joints.diary)[0]; return d.pain === 6 && d.stiffMin === 45 && d.swelling === true; }));
    await tap('#jdFlareStart');
    check('flare start marked', /Flare marked as started/.test(await text('#jdFlare')) && await p.isVisible('#jdFlareEnd'));
    await p.click('#jdBuild summary');
    check('build-up waits for enough flares and says patterns, not causes', /Needs at least 2 flares/.test(await text('#jdBuild')) && /don't show what causes/.test(await text('#jdBuild')));

    // 2. Joint map
    await tap('[data-jsec=map]');
    check('front view draws the body with joints as buttons', (await p.$$('svg.jt-fig [data-joint][role=button]')).length >= 20);
    await tap('svg.jt-fig [data-joint=knee_L]');
    check('tapping a joint opens its choices', /Left knee/.test(await text('#jmPick')));
    await tap('#jmPick [data-jmark=tender]'); await tap('#jmPick [data-jmark=swollen]');
    check('marks are saved and listed', /Left knee \(tender, swollen\)/.test(await text('#jmToday')));
    await p.focus('svg.jt-fig [data-joint=wrist_R]'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    check('a joint can be chosen with the keyboard', /Right wrist/.test(await text('#jmPick')));
    await tap('[data-jview=back]');
    check('back view has the back joints', !!(await p.$('svg.jt-fig [data-joint=lowerback]')) && !(await p.$('svg.jt-fig [data-joint=jaw_L]')));
    await tap('[data-jmode=heat]');
    check('last 4 weeks view and day-by-day table', /marked on 1 of the last 28 days/.test(await p.getAttribute('svg.jt-fig [data-joint=knee_L]', 'aria-label')) && !!(await p.$('#jmHeat table')));
    check('no disease-activity score on screen', !/DAS|disease activity/i.test(await text('#jointsRoot')));

    // 3. Medicines
    await tap('[data-jsec=meds]');
    check('medicines say no advice', /doesn't check names, doses or interactions/.test(await text('#jointsRoot')));
    await p.fill('#jmName', 'Tablet A'); await p.fill('#jmDose', 'one, as prescribed'); await p.fill('#jmTimes', '00:01, 23:59'); await tap('#jmSave'); await p.waitForTimeout(300);
    check('a reminder is saved with two doses today', await p.evaluate(() => window.__shred.S.joints.meds.length === 1) && (await p.$$('[data-dose][data-st=taken]')).length === 2);
    await tap('[data-dose][data-st=taken]');
    check('a dose is marked taken', await p.evaluate(() => window.__shred.S.joints.doses.some(d => d.status === 'taken')));

    // 4. Bone check
    await tap('[data-jsec=bone]');
    check('bone check uses NICE wording while the FRAX/ROS flag is off', /NICE guidance/.test(await text('#jointsRoot')) && !/FRAX/.test(await text('#jointsRoot')));
    await p.fill('#jbAge', '52'); await tap('[data-bsex=female]');
    for (const id of ['diagnosed', 'fracture50', 'parentHip', 'steroids', 'smoker', 'alcohol', 'ra', 'falls']) await p.click(`[data-bq=${id}][data-v="${id === 'parentHip' ? 1 : 0}"]`);
    await tap('#jbGo');
    const out = await text('#jbOut');
    check('a risk factor gives "worth asking your doctor", with no number', /Worth asking your doctor about a bone-health check/.test(out) && /A parent broke a hip/.test(out) && !/%|\d+ in \d+/.test(out));

    // 6. Knee and hip
    await tap('[data-jsec=fn]');
    check('Oxford scores switched off here, with the licence holder named', /licence confirmed by QK, 18 Dec 2026 \(Oxford University Innovation\)/.test(await text('#jfOxOff')) && !(await p.$('#jfOx')));
    await tap('#jfSave');
    check('function rating saved', /Your last ratings: 5/.test(await text('#jfTrend')));
    await p.evaluate(() => localStorage.setItem('shred_joint_flags_v1', JSON.stringify({ oxfordScores: true })));
    await tap('[data-jsec=fn]');
    check('with the flag on, the 12-question form shows', (await p.$$('#jfOx [data-oxi]')).length === 12);
    for (let i = 0; i < 12; i++) await p.selectOption(`#jfOx [data-oxi="${i}"]`, '3');
    await tap('#jfOxSave');
    check('Oxford total worked out (36 of 48)', /36/.test(await text('#jfOx')));
    await p.evaluate(() => localStorage.setItem('shred_joint_flags_v1', JSON.stringify({ oxfordScores: false, fraxWording: false })));

    // 5. Review request, server off
    await tap('[data-jsec=review]');
    await p.fill('#jrWhy', 'More swelling'); await tap('#jrSend');
    check('review request queued and the person is told it is not sent yet', /waiting to send/.test(await text('#jrStatus')) && /isn't connected/.test(await text('#jrStatus')));
    check('it says not urgent care and gives the ambulance numbers', /not urgent care/.test(await text('#jointsRoot')) && /998/.test(await text('#jointsRoot')));

    // 7. About
    await tap('[data-jsec=about]');
    const about = await text('#jaAbout');
    check('transparency page: maker, funding, evidence, data, contact, not a replacement, licences', ['Who made it', 'Who pays', 'Evidence', 'Your data', 'contact', 'Not a replacement', 'licence confirmed by QK'].every(w => about.includes(w))); // 18 Dec 2026: licences confirmed by QK; was 'needs licence'

    // Export into the rehab report: start a programme, then the CSV holds the diary and joint map.
    await p.evaluate(() => { window.__shred.S.rehab.active = null; });
    await p.evaluate(() => document.querySelector('#condList [data-cond=mcl]')?.click()); await p.waitForTimeout(200);
    if (await p.$('#flagList')) {
      for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
      await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);
      await tap('[data-jsec=diary]'); await tap('#jdSave'); // any save copies the self-log into the programme
      await tap('#shareReport'); await p.waitForTimeout(300);
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click('#rpCsv')]);
      const csv = fs.readFileSync(await dl.path(), 'utf8');
      check('the rehab report CSV includes the diary, flare and joint map, and no medicines', /diary,diary pain,,6,self/.test(csv) && /flare started/.test(csv) && /joint map,Left knee,,tender swollen/.test(csv) && !/Tablet A/.test(csv));
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    } else check('could start a programme for the export check', false);

    // Under 18: medicines and the bone check are hidden, and nothing is scheduled.
    await p.evaluate(() => { window.__shred.S.profile.age = 15; window.__shred.S.profile.ageSetAt = Date.now(); }); await tap('[data-jsec=diary]'); await p.waitForTimeout(200);
    const kid = await p.$$eval('[data-jsec]', a => a.map(x => x.textContent));
    check('under 18: no Medicines or Bone check', !kid.includes('Medicines') && !kid.includes('Bone check') && kid.includes('Flare diary') && /for adults/.test(await text('#jtAdultNote')));
  } catch (e) { check('suite ran without throwing', false, e.stack); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${n}` : `all ${n} passed`);
  process.exit(fails ? 1 : 0);
})();
