// End-to-end test: runs the real app in Chromium (fake camera) and clicks through every flow.
// Serves the files via request interception, so no web server is needed.
// Run: node tests/e2e.cjs   (needs Playwright + Chromium; not run in CI)
const { launch } = require('./browser.cjs'); // E2E_BROWSER=chromium|firefox|webkit
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } });
  // Service workers are blocked: their script fetch bypasses request interception, which only exists in this test.
  // WebKit has no fake-camera switch: grant camera access the way a person taps "Allow" (Chromium and Firefox do this
  // through their fake-media options above). Without it the app correctly shows "Camera blocked".
  const camPerm = b.browserType().name() === 'webkit' ? { permissions: ['camera', 'microphone'] } : {};
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, acceptDownloads: true, serviceWorkers: 'block', ...camPerm });
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  await ctx.route('https://shred.local/**', serve);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon|fonts\.g/.test(m.text()) && errs.push(m.text()));
  // Centre an element before tapping it, so the fixed tab bar never covers it.
  const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); };
  const go = async id => {
    if (['gait', 'scan', 'rehab'].includes(id)) { await go('body'); await p.click(`[data-go=${id}]`); }
    else await p.click(`.tabs [data-tab=${id}]`);
  };
  await p.goto('https://shred.local/');
  // The pose features need WebGL. Headless Firefox here has none, so in that case the honest message is checked
  // instead, and the log says the pose analysis itself was NOT tested in this browser.
  const webgl = await p.evaluate(() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); });
  if (!webgl) console.log('note: this browser has no WebGL here, so camera and photo pose analysis were NOT tested; the no-WebGL message was checked instead');
  check('welcome: asks for a first name', await p.isVisible('#welcomeName'));
  await p.fill('#welcomeName', 'Sara'); await p.click('#welcomeBtn');
  check('today: greets by name', /Sara/.test(await p.textContent('#hello')));
  check('navigation: 4 tabs', (await p.$$('.tabs button')).length === 4);

  // Profile height enables height-scaled bar speed.
  await go('progress'); await tap('#profileCard summary'); await p.fill('#pHeight', '178'); await p.press('#pHeight', 'Tab'); await go('today');

  // 1. Demo set through the real engine
  await go('train'); await p.click('.ex-card.feature');
  check('setup: weight field shown for a barbell lift', await p.isVisible('#loadWrap'));
  await p.fill('#loadKg', '80'); await p.click('#startDemo');
  await p.waitForSelector('#summary:not([hidden])', { timeout: 60000 });
  check('demo set: 10 reps, 7 clean', (await p.textContent('#sReps')) === '10' && /7 clean/.test(await p.textContent('#sClean')));
  check('demo set: bar speed card shown (hip thrust is horizontal → asks for plate calibration)', await p.isVisible('#vbtCard') && /Calibrate|plate/.test(await p.textContent('#vbtNote')));
  await p.click('#doneBtn');

  // 2. Library + voice-guided hold
  await go('train'); await p.click('[data-muscle=Core]');
  check('library: core filter', /15 exercises/.test(await p.textContent('#exCount')));

  // 3. Live camera form check (fake camera, no person) starts without errors
  await p.click('[data-muscle=All]'); await p.click('[data-train=squat]'); await p.click('#startCam'); await p.waitForTimeout(5000);
  if (webgl) check('camera: live squat session starts', await p.isVisible('#live') && (await p.textContent('#status')) === '');
  else check('camera: no WebGL → says the browser needs graphics acceleration (WebGL)', /WebGL/.test(await p.textContent('#status')), await p.textContent('#status'));
  check('camera: Calibrate button shown for barbell lift', await p.isVisible('#calBtn'));
  await p.click('#calBtn'); await p.click('#viewport', { position: { x: 200, y: 200 } }); await p.click('#viewport', { position: { x: 200, y: 330 } });
  check('calibration: two taps accepted', /Calibrated/.test(await p.textContent('#status')));
  await p.click('#endLive'); await p.click('#doneBtn');

  // 4. Tests tab: gait demo, jump + knee test panels, live test capture starts
  await go('gait'); await p.click('#gaitDemo');
  await p.waitForSelector('#gaitResult:not([hidden])', { timeout: 30000 });
  const gait = await p.textContent('#gaitResult');
  check('gait demo: report with quality badge and hip finding', /Quality 100\/100/.test(gait) && /hip extension \(right/i.test(gait));
  // Diagnostics: shows the last session (the gait demo) and exports it for replay
  await go('progress'); await tap('#diagCard summary'); await p.waitForTimeout(300);
  check('diagnostics: last session listed ', /gait · \d+ frames/.test(await p.textContent('#diagTable')), await p.textContent('#diagTable'));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exportSession')]);
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  check('diagnostics: exported session replayable (meta + frames)', json.meta.kind === 'gait' && json.frames.length > 10 && Array.isArray(json.frames[0].p));

  await tap('#diagCard summary'); await go('gait');
  await p.click('[data-test=jump]');
  check('jump panel shown, demo hidden', await p.isVisible('[data-panel=jump]') && !(await p.isVisible('#gaitDemo')));
  await p.click('[data-test=sls]'); await p.click('#testLive'); await p.waitForTimeout(6000);
  check('knee test: live capture runs (camera granted)', await p.isVisible('#live') && /Single-leg/.test(await p.textContent('#liveEyebrow')) && !/blocked/.test(await p.textContent('#status')));
  await p.click('#endLive'); await p.waitForTimeout(500);
  check('knee test with no person: refuses to give a result', /No result yet/.test(await p.textContent('#gaitResult')));

  // 5. Two-view scan rejects a non-neutral pose (the sample photo is a yoga lunge)
  await go('scan');
  await p.setInputFiles('#scanFront', process.argv[2] || path.join(ROOT, 'tests/pose.jpg')).catch(() => {});
  await p.waitForSelector('#toast:not([hidden])', { timeout: 60000 }).catch(() => {});
  if (webgl) check('two-view scan: lunge photo rejected with advice', /knees|arms|feet|Stand/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  else check('two-view scan: no WebGL → says the browser needs graphics acceleration (WebGL)', /WebGL/.test(await p.textContent('#toast')), await p.textContent('#toast'));

  // 6. Rehab clinic: normal path (knee pain at the front) and an emergency red-flag path (back pain)
  await go('rehab'); await p.click('[data-area=Knee]'); await p.click('[data-cond=pfp]');
  const answerAll = async (yesIndex = -1) => {
    const rows = await p.$$('#flagList .flag-q');
    for (let i = 0; i < rows.length; i++) {
      const isDx = (await rows[i].getAttribute('data-i')) === 'dx';
      await (await rows[i].$(i === yesIndex || isDx ? '[data-v="1"]' : '[data-v="0"]')).click();
    }
  };
  await p.click('#safetyGo');
  check('rehab: safety screen requires every answer', /answer every/.test(await p.textContent('#safetyMsg')));
  await answerAll(); await p.click('#safetyGo');
  check('rehab: assessment step follows the safety check', /Step 2 of 3/.test(await p.textContent('#rsheetBody')));
  await p.fill('#act0', 'Walking downstairs');
  await p.click('#aSettle [data-v=nextDay]'); await p.click('#seePlan');
  const planText = await p.textContent('#rsheetBody');
  check('rehab: plan shows a gentle start for pain lasting to the next day', /Step 3 of 3/.test(planText) && /Gentle start/.test(planText) && /2\/10/.test(planText), planText.slice(0, 200));
  check('rehab: plan never promises a cure and says no clinician checked it', !/cure|guarantee/i.test(planText) && /no clinician has checked it/.test(planText));
  await p.click('#startPlan');
  check('rehab: programme starts at phase 1 with exercises', /phase 1 of 3/i.test(await p.textContent('#rehabActive')) && (await p.$$('#rehabActive [data-train]')).length >= 4);
  check('rehab: gentle start takes a set off (wall sit 5×30 s → 4×30 s)', /4×30 s/.test(await p.textContent('#rehabActive')));
  await p.click('#checkinRehab'); await p.click('#saveCheckin');
  check('rehab: check-in gives a traffic light', /On track|Hold the load|Ease off/.test(await p.textContent('#rehabActive')));
  check("rehab: second check-in the same day updates instead of adding", /Update today's check-in/.test(await p.textContent('#checkinRehab')));
  await p.click('#checkinRehab'); await p.click('#saveCheckin');
  check('rehab: two check-ins in one day count as one day', /1\/3 days checked in/.test(await p.textContent('#rehabActive')));
  check('rehab: programme log records the start', /Start:/.test(await p.textContent('#rehabActive')));
  check('rehab: a diagnosed condition is not held in phase 1', !/stays in phase 1/.test(await p.textContent('#rehabActive')));
  check('rehab: no clinic wording on the programme screen', !/clinic notes|patient file|care plan|treatment/i.test(await p.textContent('#rehabActive')));
  check('rehab: phase criteria listed and not yet met', (await p.$$('#rehabActive .crit')).length >= 3 && !(await p.$('#nextPhase')));
  await p.click('#rehabActive [data-romtest=kneeFlexion]'); await p.click('#rsheetBody [data-side]'); await p.waitForTimeout(6000);
  check('rehab: camera measurement starts', await p.isVisible('#live') && /Knee bend/.test(await p.textContent('#liveEyebrow')));
  await p.click('#endLive'); await p.waitForTimeout(800);
  check('rehab: no-person measurement refused safely', await p.isVisible('#rehabActive'));
  check('rehab: failed measurement asks camera or movement', /Was it the camera, or the movement\?/.test(await p.textContent('#rsheetBody')));
  await p.click('#rfCant');
  check("rehab: \"couldn't do it\" is written to the programme log", /couldn't do the movement/.test(await p.textContent('#rehabActive')));
  await go('today');
  check('today: rehab card shown', await p.isVisible('#rehabToday') && /Rehab · phase 1/.test(await p.textContent('#rehabToday')));
  await p.click('#rehabToday'); await p.click('#endPlan'); await p.click('#endYes');
  // 6b. Camera movement check (knee): every step skipped, so the plan shows what was skipped and starts the general programme.
  await p.click('[data-area=Knee]'); await p.click('[data-screen=Knee]');
  check('movement check: safety screen has no "diagnosed?" question', !(await p.$('#flagList [data-i=dx]')));
  await answerAll(); await p.click('#safetyGo');
  check('movement check: 4 steps', /Step 2 of 4/.test(await p.textContent('#rsheetBody')));
  await p.click('#actHints [data-hint=Stairs]');
  check('movement check: tapping an activity fills it in', (await p.inputValue('#act0')) === 'Stairs');
  await p.click('#seePlan');
  check('movement check: first test is the left knee bend', /1 of 5/.test(await p.textContent('#rsheetBody')) && /Knee bend · left/.test(await p.textContent('#rsheetBody')));
  await p.click('#scrPain'); for (let i = 0; i < 4; i++) await p.click('#scrCant');
  const scrPlan = await p.textContent('#rsheetBody');
  check('movement check: plan lists what could not be done and names no diagnosis', /Step 4 of 4/.test(scrPlan) && /too painful to do/.test(scrPlan) && /couldn't get into position/.test(scrPlan) && !/ACL|meniscus|patellofemoral|tear/i.test(scrPlan));
  check("movement check: tests not done → gentle start and physio advised", /Gentle start/.test(scrPlan) && /See a physio before going further/.test(scrPlan));
  await p.click('#startPlan');
  check('movement check: general knee programme starts', /Knee pain \(movement check\)/.test(await p.textContent('#rehabTitle')) && /phase 1 of 3/i.test(await p.textContent('#rehabActive')));

  check('movement check: held in phase 1 until a physio has assessed', /until a physio has assessed you/.test(await p.textContent('#rehabActive')));

  // Phone on the limb: fake the motion sensor. Thigh flat (90° from vertical), shin 30° behind vertical → 120° knee bend.
  await p.click('#rehabActive [data-romtest=kneeFlexion]');
  check('sensor: phone-on-limb is offered first for the knee bend, with no accuracy claim', await p.isVisible('#romSensor') && /phone on your leg/.test(await p.textContent('#romSensor')) && !/accurate/i.test(await p.textContent('#rsheetBody')));
  // Allow motion sensors the way a person taps "Allow" (Chromium asks before sending devicemotion readings).
  if (b.browserType().name() === 'chromium') await ctx.grantPermissions(['accelerometer', 'gyroscope', 'magnetometer'], { origin: 'https://shred.local' });
  await p.click('#romSensor'); await p.click('#snGo');
  await p.evaluate(async () => {
    const g = 9.81, r = d => d * Math.PI / 180, wait = ms => new Promise(res => setTimeout(res, ms));
    const emit = async (deg, ms, wobble = 0) => { const end = performance.now() + ms; let i = 0; while (performance.now() < end) { const d = deg + (wobble ? Math.sin(i++) * wobble : 0); window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0, y: g * Math.cos(r(d)), z: g * Math.sin(r(d)) } })); await wait(16); } };
    for (let t = 0; t < 3; t++) { await emit(90, 2300); await emit(30, 400, 40); await emit(-30 - t, 2300); await emit(30, 400, 40); }
  });
  await p.waitForTimeout(400);
  const sensorLog = await p.textContent('#rehabActive');
  check('sensor: three tries saved as a phone-on-limb knee bend of about 120°', /Knee bend: 12[0-2](\.\d)? degrees( \(left\))?, phone on limb/.test(sensorLog), (sensorLog.match(/Knee bend:[^.]*\./) || [''])[0] + ' | sheet: ' + (await p.isVisible('#snStatus') ? await p.textContent('#snTry') + ' / ' + await p.textContent('#snStatus') : 'closed'));
  check('sensor: measurement row says phone on limb', /phone on limb/.test(sensorLog));

  // Strength check and overall rating.
  await p.click('#rehabActive [data-strength=slSitToStand]'); await p.fill('#stReps', '8'); await p.click('#stSave');
  check('strength: single-leg sit-to-stand saved for the injured side', /L 8 · R – reps/.test(await p.textContent('#rehabActive')));
  await p.click('#rateOverall'); await p.evaluate(() => { const s = document.querySelector('#sane'); s.value = '60'; s.dispatchEvent(new Event('input')); }); await p.click('#rateSave');
  check('rating: overall rating shows 60% of normal', /60%/.test(await p.textContent('#rehabActive')));

  // Clinician mode: set up a PIN, confirm a diagnosis, check it is logged and on the report.
  await p.click('#clinicianBtn');
  await p.fill('#cName', 'Sara Ahmed'); await p.fill('#cPin', '4829'); await p.fill('#cPin2', '4829'); await p.click('#cSave');
  check('clinician: panel opens after setup', /Clinician mode · Sara Ahmed/.test(await p.textContent('#rsheetBody')));
  await p.fill('#clDynL', '18'); await p.fill('#clDynR', '25'); await p.click('#clDynSave');
  check('clinician: dynamometer reading saved', /Dynamometer reading saved/.test(await p.textContent('#rsheetBody')));
  await p.fill('#clValRef', '118'); await p.click('#clValSave');
  check('clinician: goniometer pair saved; no summary or study export below 5 pairs', /Pair saved/.test(await p.textContent('#rsheetBody')) && /summary appears after 5 pairs/.test(await p.textContent('#rsheetBody')) && !(await p.$('#clValCsv')));
  await p.selectOption('#clCond', 'pfp'); await p.click('#clDx');
  check('clinician: confirming a diagnosis switches the programme', /front of the knee/.test(await p.textContent('#rehabTitle')));
  await p.click('#clPh');
  check('clinician: setting a phase without a reason is refused', /reason/i.test(await p.textContent('#clMsg')));
  await p.click('#clDone');
  check('clinician: programme shows who confirmed it', /confirmed by Sara Ahmed/i.test(await p.textContent('#rehabActive')));
  await p.click('#clinicianBtn'); await p.fill('#cPin', '0000'); await p.click('#cOpen');
  check('clinician: wrong PIN refused', /Wrong PIN/.test(await p.textContent('#cMsg')));
  await p.click('#rsheet', { position: { x: 5, y: 5 } }).catch(() => {});
  await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });
  await p.click('#shareReport');
  const rep = await p.textContent('#rsheetBody');
  check('report: shows the programme, the clinician and the disclaimer', /Progress report/.test(rep) && /Sara Ahmed/.test(rep) && /not a diagnosis/i.test(rep));
  check('report: shows the method and strength, and says accuracy is not yet tested', /phone on limb/.test(rep) && /Strength/.test(rep) && /not yet been tested/.test(rep));
  await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });
  await p.click('#endPlan'); await p.click('#endYes');
  await p.click('[data-area="Lower back"]'); await p.click('[data-cond=lbp]');
  await answerAll(0); await p.click('#safetyGo');
  const alertText = await p.textContent('#rsheetBody');
  check('rehab: cauda equina red flag → emergency advice with the local number', /Get emergency help now/.test(alertText) && /998|999|911/.test(alertText));
  await p.click('#stopOk');

  // 7. Readiness, load and Studio
  await go('today'); await p.click('[data-feel=great]');
  check('readiness: one tap "Great" → train as planned', /Train as planned/.test(await p.textContent('#readyTitle')), await p.textContent('#readyTitle'));
  await p.click('#morningCheck');
  for (const id of ['#rdS', '#rdF', '#rdT', '#rdM']) await p.fill(id, '6');
  await p.fill('#rdH', '5'); await p.click('#rdSave');
  check('readiness: poor check-in → lighter or recovery day', /lighter|Recovery/.test(await p.textContent('#readyTitle')), await p.textContent('#readyTitle'));
  await p.click('#logSession'); await p.fill('#mins', '60'); await p.click('#loadSave');
  await go('progress'); await p.waitForTimeout(300);
  check('load: weekly load shown in Progress', /300 points/.test(await p.textContent('#loadNow')) && !!(await p.$('#loadChart svg')));
  await go('progress'); await tap('#studioCard summary'); await p.waitForTimeout(400);
  check('studio: lists coaching lines', /of \d+ lines recorded/.test(await p.textContent('#studioCount')));
  if (!(await p.evaluate(() => !!window.MediaRecorder))) {
    // Playwright's Linux WebKit build has no MediaRecorder (Safari has had it since 14.1). Recording itself can't be
    // tested in that browser, so check the honest message instead and say so in the log.
    console.log('note studio: this browser build has no MediaRecorder, so recording itself was NOT tested here');
    await tap('#studioList [data-act=rec]'); await p.waitForTimeout(400);
    check('studio: a browser that can\'t record says so (not "allow microphone")', /can't record audio/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  } else {
  await tap('#studioList [data-act=rec]'); await p.waitForTimeout(1200); await tap('#studioList [data-act=rec]'); await p.waitForTimeout(600);
  check('studio: record with the microphone and save a clip', /1 of \d+ lines recorded/.test(await p.textContent('#studioCount')) && /recorded/.test(await p.textContent('#studioList')));
  }

  // 8. Cycle tracking prototype (synthetic data): off by default, consent-gated, encrypted, deletable
  p.on('dialog', d => d.accept());
  const dayStr = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const cy = async (sel, ms = 350) => { await tap(sel); await p.waitForTimeout(ms); };
  await go('body');
  check('cycle: hidden by default (flag off)', !(await p.isVisible('#cycleTile')));
  await go('progress'); await tap('#diagCard summary'); await tap('#flagCycle'); await tap('#diagCard summary');
  await go('body'); check('cycle: tile shown once the prototype flag is on', await p.isVisible('#cycleTile'));
  await p.click('[data-go=cycle]'); await p.waitForSelector('#cyConsent');
  check('cycle: consent screen first, says no sharing and not contraception', /not contraception/.test(await p.textContent('#cyConsent')) && /Nothing is shared/.test(await p.textContent('#cyConsent')));
  await cy('[data-act=consent]');
  check('cycle: consent needs the box ticked', await p.isVisible('#cyConsent'));
  await p.check('#cyAgree'); await cy('[data-act=consent]', 600); await p.waitForSelector('#cyEstimate');
  check('cycle: no history → "not enough data", no range', /Not enough data/.test(await p.textContent('#cyHeadline')) && !(await p.$('.cy-range')));
  for (const n of [-161, -132, -101, -71, -41, -10]) { await p.fill('#cyDate', dayStr(n)); await cy('[data-act=logStart]'); }
  const detail = await p.textContent('#cyDetail');
  check('cycle: 5 cycles → dates from past cycles, explained, never called a prediction interval', /From your past cycles/.test(await p.textContent('#cyHeadline')) && /between 29 and 31 days/.test(detail) && await p.isVisible('.cy-range') && !/Estimated range/.test(await p.textContent('#cyEstimate')), detail);
  check('cycle: "may come earlier or later" is visible without opening any section', await p.isVisible('#cyOutside') && /earlier or later/.test(await p.textContent('#cyOutside')));
  await p.fill('#cyDate', dayStr(-3)); await cy('[data-act=logSpotting]');
  check('cycle: spotting logged without changing the estimate', (await p.textContent('#cyDetail')) === detail);
  await tap('#cyHistory summary');
  await p.$eval('#cyHistory [data-pid] [data-edit=start]', (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, dayStr(-16)); await p.waitForTimeout(500);
  check('cycle: correcting the latest start updates the estimate', /between 25 and 31 days/.test(await p.textContent('#cyDetail')), await p.textContent('#cyDetail'));
  await tap('#cySettings summary'); await cy('#cySettings [data-cat=energy]', 500);
  await p.selectOption('#cyLog [data-sym=energy]', 'low'); await cy('[data-act=saveDay]');
  check('cycle: optional symptom (energy) logged after switching it on', /\(current\)[\s\S]*energy low/.test(await p.textContent('#cyHistory')));
  check('cycle: symptom-pattern findings hidden by default (research flag off)', !(await p.$('#cyPatterns')) && !(await p.$('#cyInsight')));
  await cy('#cySettings [data-flag=patternInsights]', 500);
  check('cycle: research flag on → pattern card shown, labelled unvalidated', /Energy: not enough data/.test(await p.textContent('#cyPatterns')) && /unvalidated/.test(await p.textContent('#cyPatterns')));
  await cy('[data-act=remindersOn]', 500); await cy('[data-act=addRem]', 500);
  check('cycle: reminder added with its next time and reason', (await p.$$('#cyReminders [data-rid]')).length === 1 && /You asked for a daily reminder/.test(await p.textContent('#cyReminders')));
  await cy('#cyReminders [data-act=pauseRem]', 500);
  check('cycle: reminder paused', /Resume/.test(await p.textContent('#cyReminders [data-rid]')));
  await cy('#cyReminders [data-act=delRem]', 500);
  check('cycle: reminder deleted', (await p.$$('#cyReminders [data-rid]')).length === 0);
  await cy('[data-act=wearableOn]', 1500);
  const wtxt = await p.textContent('#cyWearable');
  check('cycle: demo wearable labelled synthetic, skin temp not core temp, DS07 unavailable', /synthetic demo/.test(wtxt) && /°C/.test(wtxt) && /Not core body temperature/.test(wtxt) && /SWL DS07 \(not available\)/.test(wtxt), wtxt.slice(0, 200));
  await cy('#cySettings [data-flag=phaseEducation]', 500);
  check('cycle: phase education (opt-in) has a "not enough data" state, no day-14 assumption', /Not enough data|Menstruation/.test(await p.textContent('#cyPhase')) && !/day 14/i.test(await p.textContent('#cyPhase')));
  // Encrypted record now lives in IndexedDB (transactional store); read it raw, as an attacker with storage access would.
  const rawRecord = pg => pg.evaluate(async () => { const m = await import('/js/cycle/store.js'); return m.indexedDbStorage().snapshot(localStorage.getItem('shred_cycle_uid')); });
  const ls = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
  const rec = await rawRecord(p);
  check('cycle: stored encrypted in IndexedDB (no dates or words in the stored value)', !!rec.text && /AES-GCM/.test(rec.text) && !/20\d\d-|spotting|energy/.test(rec.text));
  check('cycle: no cycle record left in localStorage', !Object.keys(ls).some(k => k.startsWith('shred_cycle_v1:')));
  check('cycle: nothing cycle-related in the main store or error log', !/spotting|period|energy|cycle/i.test((ls.shred_qk_v1 || '') + (ls.shred_errors_v1 || '')));
  const [cdl] = await Promise.all([p.waitForEvent('download'), tap('[data-act=export]')]);
  const exp = JSON.parse(fs.readFileSync(await cdl.path(), 'utf8'));
  check('cycle: export contains the user\'s data', exp.format === 'shred-cycle-export' && exp.data.periods.length === 6);
  await cy('[data-act=deleteAll]', 800);
  const after = await rawRecord(p);
  check('cycle: delete all → data gone and consent asked again', await p.isVisible('#cyConsent') && after.text === null);

  // Two tabs (audit of 9f87b83, findings 1.1 and 1.3): no lost updates, and a deletion can't be undone by another tab
  await p.check('#cyAgree'); await cy('[data-act=consent]', 600);
  const q = await ctx.newPage(); q.on('dialog', d => d.accept()); q.on('pageerror', e => errs.push('tab2: ' + e.message));
  await q.goto('https://shred.local/'); await q.click('#welcomeBtn'); await q.click('.tabs [data-tab=body]'); await q.click('[data-go=cycle]'); await q.waitForSelector('#cyLog');
  await p.fill('#cyDate', dayStr(-40)); await cy('[data-act=logStart]', 500);
  await q.fill('#cyDate', dayStr(-10)); await q.click('[data-act=logStart]'); await q.waitForTimeout(600);
  await p.waitForTimeout(400); if (!(await p.$('#cyHistory[open]'))) await tap('#cyHistory summary');
  const both = await p.$$eval('#cyHistory [data-edit=start]', els => els.map(e => e.value).sort());
  check('two tabs: entries from both tabs are kept (no lost update)', JSON.stringify(both) === JSON.stringify([dayStr(-40), dayStr(-10)].sort()), JSON.stringify(both));
  if (!(await p.$('#cySettings[open]'))) await tap('#cySettings summary');
  await cy('[data-act=deleteAll]', 800);
  await q.waitForTimeout(600);
  check('two tabs: the other tab clears itself after a delete elsewhere', await q.isVisible('#cyConsent'));
  const slotsAfter = (await rawRecord(p)).text === null ? 0 : 1;
  await p.reload(); await p.click('#welcomeBtn'); await p.click('.tabs [data-tab=body]'); await p.click('[data-go=cycle]'); await p.waitForTimeout(700);
  check('two tabs: after delete + reload, nothing comes back and no "can\'t unlock" error', slotsAfter === 0 && await p.isVisible('#cyConsent') && !(await p.$('#cyUnavailable')));
  await q.close();
  // Recovery path (finding 1.4): unreadable data → reset button → consent screen
  await p.evaluate(async () => { // write an unreadable record straight into IndexedDB
    const uid = localStorage.getItem('shred_cycle_uid'), m = await import('/js/cycle/store.js'), snap = await m.indexedDbStorage().snapshot(uid);
    await new Promise((res, rej) => { const r = indexedDB.open('shred_cycle_keys', 2); r.onsuccess = () => { const db = r.result, t = db.transaction('records', 'readwrite');
      t.objectStore('records').put(JSON.stringify({ v: 2, gen: snap.gen, rev: 1, alg: 'AES-GCM-256', iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAAAAAAAAAAAAAAAAAAAA==' }), uid); t.oncomplete = () => { db.close(); res(); }; t.onerror = rej; }; r.onerror = rej; });
  });
  await p.reload(); await p.click('#welcomeBtn'); await p.click('.tabs [data-tab=body]'); await p.click('[data-go=cycle]'); await p.waitForTimeout(700);
  const stuck = await p.isVisible('#cyUnavailable') && await p.isVisible('[data-act=resetStorage]');
  await cy('[data-act=resetStorage]', 800);
  check('unreadable data: a reset button is offered and returns to the consent screen', stuck && await p.isVisible('#cyConsent'));


  // Purge in the real UI (issue 3 reproduced in 0f26696): a mood pattern reminder and its text disappear from the
  // reminders list, the due list and the export when mood history is purged.
  await p.check('#cyAgree'); await cy('[data-act=consent]', 600);
  await p.evaluate(async (d) => {
    const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), R = await import('/js/cycle/reminders.js');
    const uid = localStorage.getItem('shred_cycle_uid');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: uid });
    await repo.update(s => { s.settings.quietHours = { start: '00:00', end: '00:00' }; // no quiet hours, so the 00:00 reminder is due now
      M.setCategory(s, 'mood', true); M.setScopeConsent(s, 'reminders', true); M.logPeriodStart(s, d.start, { today: d.today });
      M.logDay(s, d.yday, { mood: 'irritable' }, { today: d.today });
      R.addReminder(s, { kind: 'pattern', time: '00:00', cycleDay: 3, category: 'mood', origin: 'You logged low, anxious or irritable mood around cycle days 2–4 in 3 of your last 3 recorded cycles.' }); });
  }, { start: dayStr(-2), yday: dayStr(-1), today: dayStr(0) });
  await p.reload(); await p.click('#welcomeBtn'); await p.click('.tabs [data-tab=body]'); await p.click('[data-go=cycle]'); await p.waitForTimeout(800);
  const seeded = /one of your patterns/.test(await p.textContent('#cyReminders')) && await p.isVisible('#cyDue');
  if (!(await p.$('#cySettings[open]'))) await tap('#cySettings summary');
  await cy('#cySettings [data-cat=mood]', 900); // untick → confirm (accepted) = stop and delete
  const remText = await p.textContent('#cyReminders');
  const [pdl] = await Promise.all([p.waitForEvent('download'), tap('[data-act=export]')]);
  const pexp = fs.readFileSync(await pdl.path(), 'utf8');
  check('purge (browser): mood pattern reminder shown before purge, gone from reminders, due list and export after',
    seeded && !/one of your patterns/.test(remText) && !(await p.$('#cyDue')) && !/irritable/.test(pexp) && !/"category":\s*"mood"/.test(pexp), JSON.stringify({ seeded }));

  // Fresh contexts for concurrency tests (synthetic data only)
  const newCtx = async ({ noLocks = false } = {}) => {
    const c = await b.newContext({ viewport: { width: 400, height: 860 }, acceptDownloads: true, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', serve);
    await c.addInitScript(() => localStorage.setItem('shred_flags_v1', JSON.stringify({ cycleTracking: true })));
    if (noLocks) await c.addInitScript(() => Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined, configurable: true }));
    return c;
  };
  const openCycle = async c => { const pg = await c.newPage(); pg.on('dialog', d => d.accept()); pg.on('pageerror', e => errs.push('ctx: ' + e.message));
    await pg.goto('https://shred.local/'); await pg.click('#welcomeBtn'); await pg.click('.tabs [data-tab=body]'); await pg.click('[data-go=cycle]'); await pg.waitForTimeout(500); return pg; };
  const starts = pg => pg.evaluate(async () => { const S = await import('/js/cycle/store.js'); const uid = localStorage.getItem('shred_cycle_uid');
    const r = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: uid }); return r.read().periods.map(x => x.start).sort(); });

  // Simultaneous first opens (issue 2 reproduced in 0f26696): two tabs open cycle tracking for the first time at once
  for (const noLocks of [false, true]) {
    const tag = noLocks ? '(Web Locks removed)' : '(Web Locks available)';
    const c = await newCtx({ noLocks });
    const [A, B] = await Promise.all([openCycle(c), openCycle(c)]);
    const ids = await Promise.all([A, B].map(pg => pg.evaluate(() => localStorage.getItem('shred_cycle_uid'))));
    await A.check('#cyAgree'); await A.click('[data-act=consent]'); await A.waitForTimeout(700);
    await B.waitForSelector('#cyLog', { timeout: 5000 }).catch(() => {});
    await B.fill('#cyDate', dayStr(-20)); await B.click('[data-act=logStart]'); await B.waitForTimeout(600);
    await A.reload(); await A.click('#welcomeBtn'); await A.click('.tabs [data-tab=body]'); await A.click('[data-go=cycle]'); await A.waitForTimeout(700);
    check(`simultaneous first opens ${tag}: one user ID, one key; a save from the second tab decrypts after reload`,
      ids[0] === ids[1] && !(await A.$('#cyUnavailable')) && JSON.stringify(await starts(A)) === JSON.stringify([dayStr(-20)]), JSON.stringify(ids));
    // Simultaneous saves (issue 1): both tabs press "Period started" at the same moment
    await A.fill('#cyDate', dayStr(-80)); await B.fill('#cyDate', dayStr(-50));
    await Promise.all([A.click('[data-act=logStart]'), B.click('[data-act=logStart]')]); await A.waitForTimeout(900);
    const got = await starts(A);
    check(`simultaneous saves ${tag}: neither period is lost`, JSON.stringify(got) === JSON.stringify([dayStr(-80), dayStr(-50), dayStr(-20)].sort()), JSON.stringify(got));
    // A redraw caused by the other tab must not change what this tab has typed but not saved (defect found here)
    await B.fill('#cyDate', dayStr(-95)); await A.fill('#cyDate', dayStr(-3)); await A.click('[data-act=logSpotting]'); await B.waitForTimeout(900);
    check(`other tab saves while this tab is typing ${tag}: the typed date is kept`, (await B.inputValue('#cyDate')) === dayStr(-95), await B.inputValue('#cyDate'));
    // Simultaneous save + delete: deletion wins, nothing written back
    await B.fill('#cyDate', dayStr(-110));
    if (!(await A.$('#cySettings[open]'))) { await A.$eval('#cySettings summary', e => e.scrollIntoView({ block: 'center' })); await A.click('#cySettings summary'); }
    await Promise.all([A.click('[data-act=deleteAll]'), B.click('[data-act=logStart]')]); await A.waitForTimeout(900);
    const rec2 = await rawRecord(A);
    await B.reload(); await B.click('#welcomeBtn'); await B.click('.tabs [data-tab=body]'); await B.click('[data-go=cycle]'); await B.waitForTimeout(700);
    check(`simultaneous save + delete ${tag}: nothing survives, both tabs ask for consent again`, rec2.text === null && await B.isVisible('#cyConsent') && !(await B.$('#cyUnavailable')));
    await c.close();
  }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
