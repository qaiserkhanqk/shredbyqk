// Waist to height in the app (QK, 23 Dec 2026): the tape step on Body composition, the way to it from Me, the gentler
// plan following the waist, and no "BMI" on the changed screens.
// Run: node tests/whtr-ui.cjs   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

(async () => {
  const b = require('./browser.cjs').pinFullSignUp(await chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const patch = async fn => { await p.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); (${fn})(s); localStorage.setItem('shred_qk_v1', JSON.stringify(s)); })()`); await p.reload(); await p.waitForSelector('.screen.on'); await p.waitForTimeout(400); };
  const go = async id => { await p.evaluate(i => { const el = document.createElement('button'); el.dataset.go = i; el.hidden = true; document.body.appendChild(el); el.click(); el.remove(); }, id); await p.waitForTimeout(600); };
  const me = async () => { await go('progress'); await p.evaluate(() => { for (let d = document.querySelector('#profileCard'); d; d = d.parentElement?.closest('details')) d.open = true; }); await p.waitForTimeout(300); };
  const on = () => p.evaluate(() => document.querySelector('.screen.on')?.id);

  await p.goto('https://shred.local/');
  await signUp(p, { goal: 'lose', name: 'Bilal' });
  // 178 cm and 100 kg, no waist on file: the plan rules run on the silent fallback.
  await patch(`s => { Object.assign(s.profile, { weightKg: 100, heightCm: 178, age: 34, sex: 'male', experience: 'some' }); delete s.profile.waistCm; delete s.profile.waistAt; }`);

  /* ---- Me: the way to the tape step ---- */
  await me();
  check('Me opens', (await on()) === 'progress', await on());
  const offer = await p.$('#whtrOffer');
  check('Me, by Height: one line offers the tape step, because a plan rule would use it', !!offer && await offer.isVisible() && /Add your waist once/.test(await offer.textContent()), offer ? await offer.textContent() : 'missing');
  check('…and it is at least 44 px tall', (await offer.boundingBox()).height >= 44, String((await offer.boundingBox()).height));
  check('the joint-friendly switch is offered (the fallback keeps the protection)', await p.isVisible('#pLowImpactWrap') && await p.isChecked('#pLowImpact'));
  await offer.scrollIntoViewIfNeeded(); await offer.click(); await p.waitForSelector('#whtrCard'); await p.waitForTimeout(400);
  check('tapping it opens Body composition with the waist card', (await on()) === 'bodycomp' && await p.isVisible('#whtrCard'), await on());

  /* ---- the tape step ---- */
  check('nothing measured: the card says so and shows the one line', /Not measured yet/.test(await p.textContent('#whtrTitle')) && /Keep your waist under half your height/.test(await p.textContent('#whtrLine')));
  check('the step is open, with the one-line how-to', await p.isVisible('#whtrIn') && /midway between your lowest rib and the top of your hip bone, after breathing out/.test(await p.textContent('#whtrHow')));
  check('one field and one filled button on the card', (await p.$$('#whtrCard input')).length === 1 && (await p.$$('#whtrCard .btn, #whtrCard .cta')).length === 1);
  check('the Save button is at least 44 px tall', (await (await p.$('#whtrSave')).boundingBox()).height >= 44);
  await p.fill('#whtrIn', '9'); await p.click('#whtrSave');
  check('a number that cannot be a waist is refused in plain words, nothing saved', await p.isVisible('#whtrErr') && /40 to 200/.test(await p.textContent('#whtrErr')) && !((await state()).longevity?.tests || []).some(t => t.id === 'waist'));
  await p.fill('#whtrIn', '112'); await p.click('#whtrSave'); await p.waitForTimeout(500);
  let s = await state();
  check('saving 112 cm stores one reading in cm with the Longevity checks', (s.longevity.tests || []).filter(t => t.id === 'waist').length === 1 && s.longevity.tests.find(t => t.id === 'waist').value === 112);
  check('…and copies it to the profile for the plan rules', s.profile.waistCm === 112 && s.profile.waistAt > 0);
  check('the card now shows the ratio (112 ÷ 178 = 0.63) and the line with their own number', (await p.textContent('#whtrRatio')).trim() === '0.63' && /Over half your height/.test(await p.textContent('#whtrTitle')) && /under 89 cm/.test(await p.textContent('#whtrLine')), await p.textContent('#whtrLine'));
  check('the step folds away after a reading ("Measure again")', !(await p.$eval('#whtrStep', d => d.open)) && /Measure again/.test(await p.textContent('#whtrStep summary')));
  check('the Waist tile on the same screen shows the same reading', /112/.test(await p.textContent('#bcRoot')));
  const bcText = await p.evaluate(() => document.querySelector('#bodycomp').innerText);
  check('Body composition: no "BMI", no label for the person, "not a diagnosis" stays', !/\bBMI\b|body mass index|obes|overweight/i.test(bcText) && /not a diagnosis/i.test(bcText), (bcText.match(/.{30}(BMI|obes|overweight).{30}/i) || [])[0]);

  /* ---- a changed screen: Me after a waist is on file ---- */
  await me();
  check('Me: the line now offers an update, not a first measure', /update your waist/i.test(await p.textContent('#whtrOffer')));
  check('waist 0.63 of height: the joint-friendly switch stays on', await p.isVisible('#pLowImpactWrap') && await p.isChecked('#pLowImpact'));
  const meText = await p.evaluate(() => document.querySelector('#progress').innerText);
  check('Me: no "BMI" anywhere', !/\bBMI\b|body mass index/i.test(meText));

  /* ---- the waist decides: 100 kg with a 100 cm waist (0.56) is not on the joint-friendly start ---- */
  await patch(`s => { s.longevity.tests = s.longevity.tests.filter(t => t.id !== 'waist'); s.longevity.tests.push({ id: 'waist', value: 100, at: Date.now() }); s.profile.waistCm = 100; s.profile.waistAt = Date.now(); }`);
  await me();
  // 23 Dec 2026, deliberate change: joint protection now switches on from EITHER measure (js/whtr.js jointLoadHigh:
  // waist level high, or weight for height of 30 or more). 100 kg at this height is over 30, so the switch stays offered
  // even with a 0.56 waist. The old check expected the waist alone to decide. It is not shown once neither measure is high.
  check('waist 0.56 of height at 100 kg: the joint-friendly switch is still offered (weight for height decides)', await p.isVisible('#pLowImpactWrap'));
  await patch(`s => { s.profile.weightKg = 85; }`);
  await me();
  check('waist 0.56 of height at 85 kg: the joint-friendly switch is not shown', !(await p.isVisible('#pLowImpactWrap')));
  await go('bodycomp'); await p.waitForSelector('#whtrCard');
  check('…and the card reads "Just over half your height" with no doctor line', /Just over half your height/.test(await p.textContent('#whtrTitle')) && !/doctor/i.test(await p.textContent('#whtrLine')));

  /* ---- inches ---- */
  await patch(`s => { (s.prefs = s.prefs || {}).tapeUnit = 'in'; }`);
  await go('bodycomp'); await p.waitForSelector('#whtrCard');
  await p.click('#whtrStep summary');
  check('a member who works in inches is asked in inches', /Waist \(inches\)/.test(await p.textContent('#whtrCard')));
  await p.fill('#whtrIn', '34'); await p.click('#whtrSave'); await p.waitForTimeout(500);
  s = await state();
  check('34 in is stored as 86.4 cm and reads as 0.49, "Under half your height"', s.profile.waistCm === 86.4 && (await p.textContent('#whtrRatio')).trim() === '0.49' && /Under half your height/.test(await p.textContent('#whtrTitle')), String(s.profile.waistCm));

  /* ---- pregnancy: no card ---- */
  await patch(`s => { s.profile.pregnant = true; }`);
  await go('bodycomp'); await p.waitForTimeout(600);
  check('in pregnancy there is no waist-to-height card', !(await p.$('#whtrCard')) && (await on()) === 'bodycomp');
  await me();
  check('…and no line to it in Me', !(await p.isVisible('#whtrOffer')));

  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nwhtr-ui: all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
