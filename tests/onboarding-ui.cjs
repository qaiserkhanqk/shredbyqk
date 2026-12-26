// Browser test of the personalised sign-up (product owner's flow, 2026-11-27). Written BEFORE the screens. Synthetic only.
// Run: node tests/onboarding-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh() {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); return { c, p };
  }
  // 2026-11-28 journey: age is a number box for everyone (the calorie formula needs it); the period rules still use 18.
  const pick = async (p, q, v) => q === 'age' ? (await p.fill('#aboutYears', v === '18+' ? '30' : '16'), await p.dispatchEvent('#aboutYears', 'change'), await p.waitForTimeout(100)) : p.click(`#aboutYou [data-about=${q}][data-val="${v}"]`);
  // complete brief 13 Dec 2026 §2: Welcome ("Make my plan") → About you (optional name, sex, age; no period, pregnancy or
  // contraception question) → height and weight → route (General wellbeing, the old "mainly mind") → usual week →
  // wellbeing questions → optional health, where adult women are offered the private Cycle tools → bloods → plan.
  // finish(p, wait, atHealth): atHealth runs on the optional-health step (to check or answer the Cycle offer).
  const { passLife } = require('./lib/signup.cjs');
  const toAbout = async p => { await p.click('#obMake'); await p.fill('#aboutName', 'Test'); await p.waitForTimeout(200); };
  const finish = async (p, wait = 400, atHealth) => {
    // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. Whatever the case above did not answer is answered here (man, 30).
    if (!(await p.$('#aboutYou [data-about=gender][aria-pressed=true]'))) await p.click('#aboutYou [data-about=gender][data-val=man]');
    if (!(await p.inputValue('#aboutYears'))) await p.fill('#aboutYears', '30');
    for (const sel of ['#aboutNext', '#obBodySkip', '#obAreas [data-area=mental]', '#obLifeSkip', '#obWellNext']) await p.click(sel);
    if (atHealth) await atHealth(); await p.click('#obMindNext'); /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ /* 23 Dec 2026 (female brief, deliberate): an adult woman is shown the optional Cycle & life stage card first; it is skipped here (its own tests: tests/female-signup-ui.cjs) */ await passLife(p); await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); if (p.isMinorCase) { await p.waitForSelector('#obDone', { state: 'visible' }); p.bloodsSeen = await p.isVisible('#obBloodsLater'); } else await p.click('#obBloodsLater'); /* 26 Dec 2026: an under-18 is not shown the blood step (js/bloods-age.js); the case below checks that */ await p.click('#obDone'); await p.waitForTimeout(wait); };
  const offer = p => p.isVisible('#obCycleOffer').catch(() => false);
  const visible = (p, sel) => p.isVisible(sel).catch(() => false);
  // Flags live in shred_flags_v2 (js/cycle/flags.js); v1 is read only when v2 is absent, as the app does. Reading v1
  // alone made every "switched nothing on" check pass whatever the app did (found 13 Dec 2026).
  const flags = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_flags_v2') || localStorage.getItem('shred_flags_v1') || '{}'));
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  try {
    { // Man
      const { c, p } = await fresh();
      await toAbout(p);
      // complete brief 13 Dec 2026 §2: About you comes right after Welcome (was: after the focus question).
      check('first launch: "Which best describes you?" comes right after Make my plan', await visible(p, '#aboutYou') && /describes you/i.test(await p.textContent('#aboutYou')));
      await pick(p, 'gender', 'man');
      check('man: asked his age (for calories) but never the period question', await visible(p, '#aboutAge') && !(await visible(p, '#aboutPeriods')) && !/period/i.test(await p.textContent('#obAbout')));
      let offered = null; await finish(p, 400, async () => { offered = await offer(p); });
      check('man: no Cycle offer on the optional health step', offered === false);
      const f = await flags(p);
      check('man: lands on Today, with no cycle card and no cycle tile', (await screenOn(p)) === 'today' && !(await visible(p, '#homeCycle')) && !(await p.isVisible('.tabs [data-tab=cycle]')) && f.cycleTracking !== true, JSON.stringify(f));
      await p.reload(); await p.waitForTimeout(400);
      check('second launch: the questions are not asked again (returning users skip the sign-up)', !(await visible(p, '#aboutYou')) && !(await visible(p, '#welcome')));
      await c.close();
    }
    { // Woman, 18+, wants to track her cycle
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman');
      check('woman: asked her age', await visible(p, '#aboutAge') && !(await visible(p, '#aboutPeriods')));
      await pick(p, 'age', '18+');
      // complete brief 13 Dec 2026 §2: About you asks no period question (was: "would you like to track your periods?");
      // Cycle is offered privately at the optional-health step to adult women, and nothing is switched on there.
      check('…and is never asked a period, pregnancy or contraception question on About you', !(await visible(p, '#aboutPeriods')) && !/period|pregnan|contracep/i.test(await p.textContent('#obAbout')));
      let offered = null; await finish(p, 1500, async () => { offered = await offer(p); await p.click('#obCycleOffer [data-cyoffer=explore]'); });
      check('adult woman: the private Cycle tools are offered on the optional health step', offered === true);
      check('…choosing it switched nothing on', (await flags(p)).cycleTracking !== true);
      // complete brief 13 Dec 2026 §2: "Explore Cycle" opens Cycle, which asks for consent first (was: a Yes on About you
      // switched tracking on and opened her cycle screen).
      check('Explore Cycle: she lands on Cycle, which asks for her consent first', (await screenOn(p)) === 'cycle' && await visible(p, '#cyAgree'), (await p.textContent('#cycle').catch(() => '')).replace(/\s+/g, ' ').slice(0, 160));
      check('…and exploring switched nothing on before she agrees', (await flags(p)).cycleTracking !== true);
      const hello = await p.textContent('#cyZaraHello').catch(() => '');
      check('Zara introduces herself on screen as her cycle companion (not clinical)', /Zara/.test(hello) && /companion/i.test(hello) && !/clinic/i.test(hello), hello);
      check('…and the consent terms are still there, unchanged', await visible(p, '#cyAgree') && /not clinically validated/i.test(await p.textContent('#cyConsent')));
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(600);
      // complete brief 13 Dec 2026 §2/§7: agreeing in Cycle is what switches tracking on, so the tab appears only now.
      check('…agreeing switched tracking on', (await flags(p)).cycleTracking === true);
      const tops = await p.$$eval('.tabs nav button:not([hidden])', bs => bs.map(x => Math.round(x.getBoundingClientRect().top)));
      /* QK 13 Dec 2026: five tabs for everyone; Cycle opens from the Home card */
      check('…and the bottom bar stays at five tabs on one row', tops.length === 5 && new Set(tops).size === 1, JSON.stringify(tops));
      check('…and the cycle screen has a back link to Home', await visible(p, '#cycle .back'));
      check('after consent, Zara asks when her last period started', await visible(p, '#cyZaraFirst') && /last period/i.test(await p.textContent('#cyZaraFirst')));
      await p.fill('#cyZaraLast', day(-5)); await p.fill('#cyZaraBefore', day(-33)); await p.click('[data-act=zaraFirstSave]'); await p.waitForTimeout(800);
      const est = (await p.textContent('#cyEstimate')).replace(/\s+/g, ' ');
      check('…saving both dates gives her a first, early estimate, and Zara\'s question goes away', !(await p.$('#cyZaraFirst')) && /28 days/.test(est), est.slice(0, 200));
      check('no period answer is stored in the main app data (only her profile answers are)', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); return s.profile?.gender === 'woman' && !/periods|notNow/.test(JSON.stringify(s.profile)); }));
      check('nothing about periods was put in a notification', await p.evaluate(() => !window.__notified));
      await c.close();
    }
    { // Under 18 (minimum age raised from 13 to 18 by the product owner, 2026-11-27)
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman');
      check('age is a number box', await visible(p, '#aboutYears'));
      await pick(p, 'age', 'under18'); p.isMinorCase = true;
      const note = await p.textContent('#aboutNote').catch(() => '');
      check('under 18: no period question, and a kind note (18 and over; a parent or guardian, school nurse or doctor can help)', !(await visible(p, '#aboutPeriods')) && /18/.test(note) && /parent|guardian/i.test(note), note);
      let offered = null; await finish(p, 400, async () => { offered = await offer(p); });
      check('under 18: no Cycle offer on the optional health step', offered === false);
      check('under 18: the optional blood step is not shown, and sign-up still finishes', p.bloodsSeen === false);
      check('…and period tracking stays off', (await flags(p)).cycleTracking !== true && (await p.$eval('#homeCycle', e => e.hidden)));
      await p.click('#meBtn'); await p.waitForTimeout(300);
      if (!(await p.$eval('#profileCard', d => d.open))) await p.click('#profileCard summary');
      const sw = await p.$eval('#profileCycle', x => ({ disabled: x.disabled, why: x.closest('.stack')?.textContent || '' }));
      check('…and the Profile switch can\'t turn it on, with the same note beside it', sw.disabled && /18/.test(sw.why), JSON.stringify(sw).slice(0, 200));
      await c.close();
    }
    { // Adult and Other
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman'); await pick(p, 'age', '18+');
      // complete brief 13 Dec 2026 §2: no period question on About you at any age (was: asked of women 18 or over).
      check('18 or over: still no period question on About you', !(await visible(p, '#aboutPeriods')));
      await pick(p, 'gender', 'other');
      // complete brief 13 Dec 2026 §2: Cycle is offered to adult women only (was: "other" was asked the period question too).
      check('other or prefer not to say: asked the age', await visible(p, '#aboutAge'));
      let offered = null; await finish(p, 400, async () => { offered = await offer(p); });
      check('other or prefer not to say: no Cycle offer at sign-up', offered === false);
      await c.close();
    }
    { // Pregnant: no question at sign-up; pregnancy mode lives in the private Cycle route
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman'); await pick(p, 'age', '18+');
      // complete brief 13 Dec 2026 §2: the "Not right now: pregnant" answer on About you is gone; pregnancy mode is chosen
      // inside Cycle after consent.
      check('sign-up asks no "not right now" or pregnancy question', !(await visible(p, '#aboutNotNow')) && !/pregnan/i.test(await p.textContent('#obAbout')));
      await finish(p, 1500, () => p.click('#obCycleOffer [data-cyoffer=explore]'));
      check('Explore Cycle opens its consent screen', await visible(p, '#cyAgree'));
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(700);
      await p.evaluate(() => { const d = document.querySelector('#cySituation'); if (d) d.open = true; }); await p.waitForTimeout(200);
      check('after consent, Cycle offers the pregnancy mode form', await visible(p, '#cyPregStart'));
      await c.close();
    }
    { // 23 Dec 2026, deliberate change (audit fixes, journey finding 1): About you can no longer be skipped. Before,
      // "Next" with nothing answered went on and the member was treated as an adult man. Now it stays and says what is
      // needed; "Other or prefer not to say" is an answer. (Was: "Skipping keeps the app as it was".)
      const { c, p } = await fresh();
      await toAbout(p); await p.click('#aboutNext'); await p.waitForTimeout(150);
      check('Next with nothing answered stays on About you and says what is needed', await visible(p, '#aboutYou') && await visible(p, '#aboutErr'), await p.textContent('#aboutErr').catch(() => ''));
      await pick(p, 'gender', 'other'); await finish(p);
      check('"prefer not to say": the app starts on Today, Cycle not switched on', (await screenOn(p)) === 'today' && (await flags(p)).cycleTracking !== true);
      await p.reload(); await p.waitForTimeout(400);
      const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').profile || {});
      check('…no sex is assumed, and the Profile switch is there to turn Cycle on later', pr.sexGiven === false && pr.gender === 'other' && !!(await p.$('#profileCycle')), JSON.stringify([pr.sexGiven, pr.gender]));
      await c.close();
    }
    { // Food photo recognition is for adults (Gemini terms; owner, 9 Dec 2026): a 16-year-old never sees Snap
      const { c, p } = await fresh();
      let sent = 0; p.on('request', r => { if (/\/food-(vision|menu|label|text)/.test(r.url())) sent++; });
      await toAbout(p); await pick(p, 'gender', 'man'); await pick(p, 'age', 'under18'); p.isMinorCase = true; await finish(p);
      await p.evaluate(async () => { (await import('/js/foodphoto.js')).PHOTO_CONFIG.endpoint = '/food-vision'; }); // as if the photo server were set up
      await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(200);
      check('16-year-old: no "Snap your meal" button on Nutrition', !(await visible(p, '#foodPhotoBtn')));
      check('…one plain line where it was', await visible(p, '#foodPhotoMinor') && (await p.textContent('#foodPhotoMinor')) === 'Photo food recognition is for adults. Log by search, barcode or voice.');
      check('…search, barcode and voice logging are still there', await visible(p, '#foodSearch') && await visible(p, '#foodScan') && await visible(p, '#foodVoice'));
      await p.setInputFiles('#foodPhoto', path.join(ROOT, 'tests/pose.jpg')); await p.waitForTimeout(300); // reached anyway
      check('…a photo reached anyway is never sent', sent === 0 && !(await visible(p, '#snapUndo')), `requests: ${sent}`);
      await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(150);
      check('…and no "Snap meal" on Today', !(await visible(p, '#snapMeal')));
      // Their age corrected (or they turn 18): it unlocks with no other step.
      await p.$eval('#pAge', el => { el.value = '18'; el.dispatchEvent(new Event('change')); }); // the Profile age box
      await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(200);
      check('age 18 in Profile: the Snap button is back and the line is gone', await visible(p, '#foodPhotoBtn') && !(await visible(p, '#foodPhotoMinor')));
      await c.close();
    }
    { // An adult sees it
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'man'); await pick(p, 'age', '18+'); await finish(p);
      await p.evaluate(async () => { (await import('/js/foodphoto.js')).PHOTO_CONFIG.endpoint = '/food-vision'; });
      await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(200);
      check('30-year-old: "Snap your meal" shown, no adults-only line', await visible(p, '#foodPhotoBtn') && !(await visible(p, '#foodPhotoMinor')));
      await c.close();
    }
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
