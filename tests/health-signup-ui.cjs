// The health question and the pre-exercise safety check, with real taps (audit fixes, 23 Dec 2026).
// Sign-up (short and full path), the About-you rules (both answers; under 13 stops), Me → Health profile, the doctor
// hold on Home, the one-step calorie ask, and Home asking once more after a skip. Synthetic people only.
// Run: node tests/health-signup-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };

(async () => {
  const b = await launch(), errs = [];
  async function open(short) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(s => { if (localStorage.getItem('shred_launch_flags_v1') === null || s) localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: s, studioShell: false })); }, short);
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const step = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob')].filter(x => !x.hidden).map(x => x.id).join());
  const words = p => p.evaluate(() => { const el = [...document.querySelectorAll('#welcome .ob')].find(x => !x.hidden); return (el.innerText.match(/[A-Za-z0-9']+/g) || []).length; });
  const filled = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob:not([hidden]) .cta')].filter(x => x.getBoundingClientRect().height > 0).length);
  const small = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob:not([hidden]) button, #welcome .ob:not([hidden]) input')].filter(x => { const r = x.getBoundingClientRect(); return r.height > 0 && r.height < 43.5; }).map(x => `${x.id || x.textContent.trim().slice(0, 20)} ${Math.round(x.getBoundingClientRect().height)}`));
  const openMe = async p => { await p.evaluate(() => window.__shred?.tab ? window.__shred.tab('progress') : document.querySelector('#meBtn').click()); await p.waitForTimeout(400); await p.evaluate(() => { for (let d = document.querySelector('#hpCard'); d; d = d.parentElement?.closest('details')) d.open = true; }); await p.waitForTimeout(150); };
  try {
    /* About you: both answers; under 13 stops kindly. */
    { const { c, p } = await open(true);
      await p.click('#obMake'); await p.click('#aboutNext'); await p.waitForTimeout(100);
      check('About you: Next with nothing answered stays, and says what is needed', (await step(p)) === 'obAbout' && /Two answers first/.test(await p.textContent('#aboutErr')), await p.textContent('#aboutErr'));
      await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.click('#aboutNext'); await p.waitForTimeout(100);
      check('About you: gender alone is not enough', (await step(p)) === 'obAbout' && /your age/.test(await p.textContent('#aboutErr')), await p.textContent('#aboutErr'));
      await p.fill('#aboutName', 'Zed'); await p.fill('#aboutYears', '11'); await p.dispatchEvent('#aboutYears', 'change'); await p.waitForTimeout(100);
      check('under 13: a kind message as soon as the age is entered', /ages 13 and over/.test(await p.textContent('#aboutErr')) && await p.isVisible('#aboutErr'), await p.textContent('#aboutErr'));
      await p.click('#aboutNext'); await p.waitForTimeout(150);
      const s = await S(p);
      check('under 13: sign-up does not go on', (await step(p)) === 'obAbout');
      check('under 13: nothing from the step was kept (no age, no name, not marked done)', !s.profile?.age && !s.profile?.name && !s.profile?.aboutDone, JSON.stringify([s.profile?.age, s.profile?.name, s.profile?.aboutDone]));
      await c.close(); }

    /* Short path: the health step, its words and taps; a condition and a medicine; the plan says what changed. */
    { const { c, p } = await open(true);
      await p.evaluate(() => { window.__seen = []; new MutationObserver(() => { document.querySelectorAll('#welcome .ob:not([hidden])').forEach(e => { if (!window.__seen.includes(e.id)) window.__seen.push(e.id); }); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] }); });
      await p.click('#obMake'); await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '34'); await p.click('#aboutNext');
      // 27 Dec 2026 (QK approved the new flow): "Something hurts", where, its safety questions, then the week.
      await p.click('#obAreas [data-main=lose]'); await p.click('#obAddsBox [data-fadd=hurts]'); await p.click('#obAddsBox [data-faddgo]');
      await p.click('#obHurtBox [data-fhurt="Knee"]'); await p.click('#obHurtBox [data-pcnone]'); await p.click('#obHurtBox [data-fkeep]'); await p.click('#obTrainNext'); await p.waitForTimeout(200);
      check('short path: the health question comes before the plan', (await step(p)) === 'obHealth', await step(p));
      // 23 Dec 2026 (female brief, deliberate change): for an adult who chose Female the health step now opens with the
      // optional "Cycle & life stage" card. She skips it here; the card itself is tested in tests/female-signup-ui.cjs.
      check('an adult who chose Female sees the Cycle & life stage card first', await p.isVisible('#obHealth [data-lc=skip]'));
      await p.click('#obHealth [data-lc=skip]'); await p.waitForTimeout(150);
      check('the question is the brief\'s own words', /Do you have any medical conditions or take regular medicines\?/.test(await p.textContent('#obHealth h2')));
      const chips = await p.$$eval('#obHealth [data-hpc]', xs => xs.map(x => x.dataset.hpc));
      check('chips: every condition in the brief, and None', ['diabetes', 'bp', 'cardiac', 'kidney', 'thyroid', 'pmos', 'asthma', 'anaemia', 'joint', 'other', 'none'].every(x => chips.includes(x)) && !chips.includes('pregnant') /* 23 Dec 2026: the single "Pregnant or breastfeeding" chip moved to the card, where each is asked separately */, chips.join());
      const w1 = await words(p); check(`view 1 is 40 words or fewer (${w1})`, w1 <= 40, w1);
      check('view 1: one filled button', (await filled(p)) === 1, await filled(p));
      const sm1 = await small(p); check('view 1: every tap target is at least 44 px high', !sm1.length, sm1.join(' | '));
      check('a medicines field and "Stays on this phone"', await p.isVisible('#hpMeds') && /Stays on this phone/.test(await p.textContent('#obHealth')));
      await p.click('#obHealth [data-hpc=diabetes]'); await p.click('#obHealth [data-hpc=bp]'); await p.fill('#hpMeds', 'metformin');
      check('a tapped chip reads as pressed and keeps the typed medicine', (await p.getAttribute('#obHealth [data-hpc=diabetes]', 'aria-pressed')) === 'true' && (await p.inputValue('#hpMeds')) === 'metformin');
      await p.click('#hpNext'); await p.waitForTimeout(150);
      check('then the safety check, in the same step', (await step(p)) === 'obHealth' && /One safety check/.test(await p.textContent('#obHealth h2')));
      const w2 = await words(p); check(`view 2 is 40 words or fewer (${w2})`, w2 <= 40, w2);
      check('view 2: one filled button', (await filled(p)) === 1);
      const sm2 = await small(p); check('view 2: every tap target is at least 44 px high', !sm2.length, sm2.join(' | '));
      const items = await p.$$eval('#obHealth [data-hps]', xs => xs.map(x => x.dataset.hps));
      check('three safety items and "None of these"', items.join() === 'doctorNo,exertional,fever,none', items.join());
      await p.click('#obHealth [data-hps=none]'); await p.waitForTimeout(250);
      check('"None of these" moves on to the plan by itself', (await step(p)) === 'ob3', await step(p));
      const s = await S(p);
      check('saved where every reader looks: profile flags, the older heart id, the Food screen\'s list, the medicine', ['diabetes', 'bp', 'heart', 'meds'].every(x => s.profile.healthFlags.includes(x)) && (s.food?.supp?.flags || []).includes('heart') && (s.food?.supp?.flags || []).includes('meds') && s.profile.meds === 'metformin', JSON.stringify([s.profile.healthFlags, s.food.supp.flags, s.profile.meds]));
      check('…and "None" is not recorded', s.food?.supp?.confirmedNone !== true && s.profile.healthConfirmedNone !== true);
      check('the knee limit is in what the workouts work around', (s.profile.pain || []).includes('knee'), JSON.stringify(s.profile.pain));
      await p.evaluate(() => { const d = document.querySelector('#obMoreWrap'); if (d) d.open = true; });
      const why = await p.textContent('#obWhy');
      check('the plan says what the answers changed (behind "Your week")', /skip moves that load your knee/.test(why) && /adds no extra sets by itself/.test(why), why);
      const w3 = await p.evaluate(() => { document.querySelector('#obMoreWrap').open = false; return (document.querySelector('#ob3').innerText.match(/[A-Za-z0-9']+/g) || []).length; });
      // With a limit AND no weight the plan step was 52 words before this change; it is 45 now. The no-limit plan stays under 40 (tests/ease-ui.cjs).
      check(`the plan step got shorter, not longer (${w3} words; was 52)`, w3 <= 45, `${w3}: ${await p.evaluate(() => document.querySelector('#ob3').innerText.replace(/\s+/g, ' '))}`);
      const seen = await p.evaluate(() => window.__seen);
      check('short path still skips body, food, extras and bloods', !['obBody', 'obFood', 'obMind', 'obBloods'].some(x => seen.includes(x)), seen.join());
      await p.click('#obDone'); await p.waitForTimeout(700);
      check('ends on Home', await p.evaluate(() => document.querySelector('.screen.on')?.id === 'today' && document.querySelector('#welcome').hidden));
      // Me → Health profile shows the same answers and lets them change.
      await openMe(p);
      check('Me: the Health profile card names what was declared', /Diabetes, High blood pressure/.test(await p.textContent('#hpSummary')) && /metformin/.test(await p.textContent('#hpSummary')), await p.textContent('#hpSummary'));
      await p.click('#hpEdit'); await p.waitForTimeout(100);
      check('Me: the editor opens with the answers ticked', (await p.getAttribute('#hpBody [data-hpc=diabetes]', 'aria-pressed')) === 'true' && (await p.inputValue('#hpMeds')) === 'metformin');
      // Training's follow-up answers (coordinator note, 23 Dec 2026): Insulin and Sulfonylurea sit under Diabetes.
      check('Me: Diabetes brings up Insulin and Sulfonylurea; no joint follow-ups without Joint', await p.isVisible('#hpBody [data-hpc=insulin]') && await p.isVisible('#hpBody [data-hpc=sulfonylurea]') && !(await p.$('#hpBody [data-hpc=arthritis]')));
      await p.click('#hpBody [data-hpc=insulin]'); await p.click('#hpBody [data-hpc=joint]'); await p.waitForTimeout(100);
      check('Me: Joint brings up Osteoporosis, Joint replacement and Arthritis', await p.isVisible('#hpBody [data-hpc=osteoporosis]') && await p.isVisible('#hpBody [data-hpc=jointReplacement]') && await p.isVisible('#hpBody [data-hpc=arthritis]'));
      await p.click('#hpBody [data-hpc=arthritis]'); await p.click('#hpSave'); await p.waitForTimeout(250);
      { const f = (await S(p)).profile.healthFlags; check('Me: the follow-ups are saved as flags training reads', ['diabetes', 'insulin', 'joint', 'arthritis'].every(x => f.includes(x)) && !f.includes('exerciseCleared'), f.join()); }
      check('Me: with a condition and no hold, the doctor-clearance record is offered', await p.isVisible('#hpClear') && !(await p.isVisible('#hpHold')));
      await p.click('#hpClear'); await p.waitForTimeout(300); // the confirm dialog is accepted by the test
      check('Me: recording it stores exerciseCleared; a way to remove it shows', (await S(p)).profile.healthFlags.includes('exerciseCleared') && await p.isVisible('#hpUnclear') && !(await p.isVisible('#hpClear')));
      await p.click('#hpUnclear'); await p.waitForTimeout(250);
      check('Me: removing it takes the flag away and keeps the conditions', (f => !f.includes('exerciseCleared') && f.includes('diabetes'))((await S(p)).profile.healthFlags));
      await p.click('#hpEdit'); await p.waitForTimeout(100); await p.click('#hpBody [data-hpc=diabetes]'); await p.waitForTimeout(100);
      check('Me: un-ticking Diabetes takes Insulin away with it', !(await p.$('#hpBody [data-hpc=insulin]')));
      await p.click('#hpBody [data-hpc=diabetes]'); await p.waitForTimeout(100);
      await p.click('#hpBody [data-hpc=diabetes]'); await p.click('#hpBody [data-hpc=asthma]'); await p.click('#hpSave'); await p.waitForTimeout(200);
      const s2 = await S(p);
      check('Me: a change is saved', !s2.profile.healthFlags.includes('diabetes') && s2.profile.healthFlags.includes('asthma') && s2.profile.healthFlags.includes('bp'), JSON.stringify(s2.profile.healthFlags));
      // The Food screen's supplement ticks no longer wipe the other ids.
      check('the "Anything hurting?" chips show the knee', await p.evaluate(() => document.querySelector('#painChips [data-painarea=knee]')?.getAttribute('aria-pressed') === 'true'));
      await c.close(); }

    /* A "yes" on the safety check: the doctor hold. */
    { const { c, p } = await open(true);
      await signUp(p, { route: 'physical', short: true, gender: 'man', age: 41, health: { ids: [], safety: ['exertional'] }, finish: false });
      check('plan preview: "see a doctor" comes first', /First: see a doctor/.test(await p.textContent('#obPlan')), await p.textContent('#obPlan'));
      await p.click('#obDone'); await p.waitForTimeout(800);
      const s = await S(p);
      check('saved: the answer, and Longevity\'s exertional flag', s.profile.exSafety?.exertional === true && s.lg?.exertionalSymptom === true, JSON.stringify([s.profile.exSafety, s.lg]));
      const home = await p.evaluate(() => document.querySelector('#today').innerText);
      check('Home: says see a doctor before training', /see a doctor before training/i.test(home), home.slice(0, 600));
      check('Home: no workout start is offered', !(await p.isVisible('#hwStart')) || !/start/i.test((await p.textContent('#hwStart')) || ''), await p.textContent('#hwStart').catch(() => ''));
      await openMe(p);
      check('Me: the hold is shown with one way to lift it', await p.isVisible('#hpHold') && /A doctor has cleared me to exercise/.test(await p.textContent('#hpClear')));
      await p.click('#hpEdit'); await p.waitForTimeout(100);
      check('Me: the "yes" cannot be un-ticked', (await p.getAttribute('#hpBody [data-hps=exertional]', 'aria-disabled')) === 'true');
      await p.click('#hpBody [data-hps=exertional]', { force: true }); await p.click('#hpBody [data-hps=none]', { force: true }); await p.click('#hpSave'); await p.waitForTimeout(200);
      check('Me: saving "None of these" does not lift the hold', (await S(p)).profile.exSafety.exertional === true && await p.isVisible('#hpHold'));
      await p.click('#hpClear'); await p.waitForTimeout(300); // the confirm dialog is accepted by the test
      const s3 = await S(p);
      check('recording a doctor\'s clearance lifts it, with a time, and stores exerciseCleared', s3.profile.healthFlags.includes('exerciseCleared') && s3.profile.exSafety.exertional === false && s3.profile.exSafety.clearedAt > 0 && s3.lg.exertionalSymptom === false && !(await p.isVisible('#hpHold')), JSON.stringify(s3.profile.exSafety));
      await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
      check('Home: training is back', !/see a doctor before training/i.test(await p.evaluate(() => document.querySelector('#today').innerText)));
      await c.close(); }

    /* Skip is "not answered": doses stay withheld, Home asks once more, then stops. Calorie ask in one step. */
    { const { c, p } = await open(true);
      await signUp(p, { route: 'physical', short: true, gender: 'woman', age: 29, health: 'skip' });
      const s = await S(p);
      check('skip: recorded as skipped, never as "none"', s.profile.healthAsk?.state === 'skipped' && s.food?.supp?.confirmedNone !== true && s.profile.healthConfirmedNone !== true && !(s.profile.healthFlags || []).length, JSON.stringify([s.profile.healthAsk, s.food?.supp]));
      check('skip: the safety check is unanswered, and holds nothing', !s.profile.exSafety?.answeredAt);
      // Nutrition: the calorie target asks for weight and height in one step.
      await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(600);
      const btn = await p.$('#food [data-settargets]');
      check('Nutrition: one button asks for what the calorie target needs', !!btn);
      if (btn) { await btn.scrollIntoViewIfNeeded(); await btn.click(); await p.waitForTimeout(300);
        const asks = await p.$$eval('#bodyAsk input', xs => xs.map(x => x.id));
        check('one step: only weight and height are asked (age is known)', asks.join() === 'ba_weightKg,ba_heightCm', asks.join());
        await p.fill('#ba_weightKg', '64'); await p.fill('#ba_heightCm', '165'); await p.click('#bodyAskSave'); await p.waitForTimeout(500);
        const s4 = await S(p);
        check('saved in one tap, and the calorie target appears', +s4.profile.weightKg === 64 && +s4.profile.heightCm === 165 && !(await p.$('#food [data-settargets]')) && /kcal/.test(await p.evaluate(() => document.querySelector('#food').innerText)), JSON.stringify([s4.profile.weightKg, s4.profile.heightCm])); }
      // Next day: Home asks the health question once more.
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); for (const k of ['quickStart', 'startedAt', 'signedUpAt', 'planAcceptedAt']) if (s.profile[k]) s.profile[k] -= 864e5; localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
      await p.reload(); await p.waitForTimeout(900);
      const lq = await p.textContent('#laterQ').catch(() => '');
      check('next day: Home asks the health question once more, kindly', await p.isVisible('#laterQ') && /Any medical conditions or regular medicines\?/.test(lq) && /stays on this phone/i.test(lq), lq);
      await p.click('#laterQ [data-lq=skip]'); await p.waitForTimeout(300);
      const s5 = await S(p);
      check('"Not now" there: still not "none", and it will not be asked again', s5.profile.healthAsk.n >= 2 && s5.food?.supp?.confirmedNone !== true, JSON.stringify(s5.profile.healthAsk));
      await openMe(p);
      check('Me: the card still says not answered, with a way to answer', /Not answered yet/.test(await p.textContent('#hpSummary')) && await p.isVisible('#hpEdit'));
      await p.click('#hpEdit'); await p.click('#hpBody [data-hpc=none]'); await p.click('#hpBody [data-hps=none]'); await p.click('#hpSave'); await p.waitForTimeout(200);
      const s6 = await S(p);
      check('Me: "None" is recorded only now, as an explicit answer', s6.food?.supp?.confirmedNone === true && s6.profile.healthConfirmedNone === true && s6.profile.exSafety.answeredAt > 0);
      await c.close(); }

    /* Full path: the same step after bloods; a man is not offered the pregnancy chip. */
    { const { c, p } = await open(false);
      await p.evaluate(() => { window.__seen = []; new MutationObserver(() => { document.querySelectorAll('#welcome .ob:not([hidden])').forEach(e => { if (!window.__seen.includes(e.id)) window.__seen.push(e.id); }); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] }); });
      await signUp(p, { route: 'physical', gender: 'man', age: 52, finish: false, health: 'none' });
      const seen = await p.evaluate(() => window.__seen);
      // 23 Dec 2026 (female brief, deliberate change of order): the health answers now come BEFORE the bloods step, so no
      // test is offered before the person has been asked. It was 'obBloods,obHealth,ob3'.
      check('full path: health, then bloods, then the plan', seen.slice(-3).join() === 'obHealth,obBloods,ob3', seen.join());
      const s = await S(p);
      check('"None" then "None of these": two taps, recorded as an explicit none', s.food?.supp?.confirmedNone === true && s.profile.healthConfirmedNone === true && s.profile.exSafety?.answeredAt > 0 && !s.profile.exSafety.doctorNo);
      await p.click('#obBack'); await p.waitForTimeout(150);
      check('Back from the plan returns to the bloods step (new order)', (await step(p)) === 'obBloods', await step(p));
      await p.click('#obBack'); await p.waitForTimeout(150);
      const chips = await p.$$eval('#obHealth [data-hpc]', xs => xs.map(x => x.dataset.hpc));
      check('Back returns to the health step; a man sees no pregnancy or PCOS chip', (await step(p)) === 'obHealth' && !chips.includes('pregnant') && !chips.includes('pmos'), chips.join());
      check('Back: the earlier answer is shown', (await p.getAttribute('#obHealth [data-hpc=none]', 'aria-pressed')) === 'true');
      await c.close(); }
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `health-signup-ui: ${fails} of ${n} failed` : `health-signup-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
