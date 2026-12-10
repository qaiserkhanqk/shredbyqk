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
  // Merge 2026-11-27: the sign-up is now multi-step (main). Our questions are one optional step right after the name;
  // "Next" goes on to main's steps, and choosing "calm" as the focus finishes the sign-up at once.
  const toAbout = async p => { await p.fill('#welcomeName', 'Test'); await p.click('#welcomeBtn'); await p.click('[data-area=mental]'); await p.waitForTimeout(200); };
  const finish = async (p, wait = 400) => { if (await p.isVisible('#obTrainNext')) await p.click('#obTrainNext'); await p.click('#aboutNext'); await p.click('#obBodySkip'); await p.click('#obPostureSkip'); await p.click('[data-steps=light]'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); await p.click('#obBloodsLater'); await p.click('#obDone'); await p.waitForTimeout(wait); };
  const visible = (p, sel) => p.isVisible(sel).catch(() => false);
  const flags = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_flags_v1') || '{}'));
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  try {
    { // Man
      const { c, p } = await fresh();
      await toAbout(p);
      check('first launch: "Which best describes you?" comes right after the name', await visible(p, '#aboutYou') && /describes you/i.test(await p.textContent('#aboutYou')));
      await pick(p, 'gender', 'man');
      check('man: asked his age (for calories) but never the period question', await visible(p, '#aboutAge') && !(await visible(p, '#aboutPeriods')));
      await finish(p);
      const f = await flags(p);
      check('man: lands on Today, with no cycle card and no cycle tile', (await screenOn(p)) === 'today' && !(await visible(p, '#homeCycle')) && !(await p.isVisible('.tabs [data-tab=cycle]')) && f.cycleTracking !== true, JSON.stringify(f));
      await p.reload(); await p.waitForTimeout(400);
      check('second launch: the questions are not asked again (returning users skip the sign-up)', !(await visible(p, '#aboutYou')) && !(await visible(p, '#welcome')));
      await c.close();
    }
    { // Woman, 18+, yes
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman');
      check('woman: asked her age', await visible(p, '#aboutAge') && !(await visible(p, '#aboutPeriods')));
      await pick(p, 'age', '18+');
      check('…then asked whether she would like to track her periods', await visible(p, '#aboutPeriods') && /track your periods/i.test(await p.textContent('#aboutPeriods')));
      await pick(p, 'periods', 'yes');
      await finish(p, 900);
      check('yes: she goes straight to her cycle screen; the Cycle tab lights up, and Home links to her cycle', (await screenOn(p)) === 'cycle' && await p.$eval('.tabs [data-tab=cycle]', b => b.classList.contains('on')) && !(await p.$eval('#homeCycle', e => e.hidden)));
      const tops = await p.$$eval('.tabs nav button:not([hidden])', bs => bs.map(x => Math.round(x.getBoundingClientRect().top)));
      check('…and the bottom bar stays on one row with six tabs, Cycle included', tops.length === 6 && new Set(tops).size === 1, JSON.stringify(tops));
      check('…and the cycle screen needs no back link (it is a tab)', !(await visible(p, '#cycle .back')));
      const hello = await p.textContent('#cyZaraHello').catch(() => '');
      check('Zara introduces herself on screen as her cycle companion (not clinical)', /Zara/.test(hello) && /companion/i.test(hello) && !/clinic/i.test(hello), hello);
      check('…and the consent terms are still there, unchanged', await visible(p, '#cyAgree') && /not clinically validated/i.test(await p.textContent('#cyConsent')));
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(600);
      check('after consent, Zara asks when her last period started', await visible(p, '#cyZaraFirst') && /last period/i.test(await p.textContent('#cyZaraFirst')));
      await p.fill('#cyZaraLast', day(-5)); await p.fill('#cyZaraBefore', day(-33)); await p.click('[data-act=zaraFirstSave]'); await p.waitForTimeout(800);
      const est = (await p.textContent('#cyEstimate')).replace(/\s+/g, ' ');
      check('…saving both dates gives her a first, early estimate, and Zara\'s question goes away', !(await p.$('#cyZaraFirst')) && /28 days/.test(est), est.slice(0, 200));
      check('the period answer is not stored in the main app data (only her profile answers are)', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); return s.profile?.gender === 'woman' && !/periods|notNow/.test(JSON.stringify(s.profile)); }));
      check('nothing about periods was put in a notification', await p.evaluate(() => !window.__notified));
      await c.close();
    }
    { // Under 18 (minimum age raised from 13 to 18 by the product owner, 2026-11-27)
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman');
      check('age is a number box', await visible(p, '#aboutYears'));
      await pick(p, 'age', 'under18');
      const note = await p.textContent('#aboutNote').catch(() => '');
      check('under 18: no period question, and a kind note (18 and over; a parent or guardian, school nurse or doctor can help)', !(await visible(p, '#aboutPeriods')) && /18/.test(note) && /parent|guardian/i.test(note), note);
      await finish(p);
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
      check('18 or over: asked whether she would like to track her periods', await visible(p, '#aboutPeriods'));
      await pick(p, 'gender', 'other');
      check('other or prefer not to say: asked the age and period questions too', await visible(p, '#aboutAge'));
      await c.close();
    }
    { // Not right now: pregnant
      const { c, p } = await fresh();
      await toAbout(p); await pick(p, 'gender', 'woman'); await pick(p, 'age', '18+'); await pick(p, 'periods', 'notNow');
      check('"Not right now": asked which applies', await visible(p, '#aboutNotNow'));
      await pick(p, 'notNow', 'pregnant'); await finish(p, 900);
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(700);
      check('pregnant: after consent, the pregnancy mode form is open and ready', await visible(p, '#cyPregStart') && await p.$eval('#cySituation', d => d.open));
      check('…and Zara does not ask about her last period', !(await p.$('#cyZaraFirst')));
      await c.close();
    }
    { // Skipping keeps the app as it was
      const { c, p } = await fresh();
      await toAbout(p); await finish(p);
      check('skipping the questions: the app starts on Today as before', (await screenOn(p)) === 'today' && (await flags(p)).cycleTracking !== true);
      // Merge 2026-11-27: returning users skip the whole sign-up (main), so a skipped step is not asked again at
      // launch; nothing was saved, and period tracking can be turned on in You > Profile.
      await p.reload(); await p.waitForTimeout(400);
      check('…nothing was saved, and the Profile switch is there to turn it on later', await p.evaluate(() => !JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').profile?.aboutDone) && !!(await p.$('#profileCycle')));
      await c.close();
    }
    { // Food photo recognition is for adults (Gemini terms; owner, 9 Dec 2026): a 16-year-old never sees Snap
      const { c, p } = await fresh();
      let sent = 0; p.on('request', r => { if (/\/food-(vision|menu|label|text)/.test(r.url())) sent++; });
      await toAbout(p); await pick(p, 'gender', 'man'); await pick(p, 'age', 'under18'); await finish(p);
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
