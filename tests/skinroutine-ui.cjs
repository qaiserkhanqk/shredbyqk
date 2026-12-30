// Your skin routine in the real app: questionnaire → routine → tracker on the Skin page, the clash checker, and the
// weak-link loop with Undo (two seeded skin checks with T-zone shine). Run: node tests/skinroutine-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageBand = '18+'; S.profile.healthFlags = []; });
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300);
    await p.click('#longevity [data-go="skin"]'); await p.waitForSelector('#srStart', { state: 'visible', timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
    check('Skin page: default routine with "Make it yours"', await p.isVisible('#srStart') && /Today's routine/.test(await p.textContent('#skRoutine')));
    await p.click('#srStart'); await p.waitForTimeout(400);
    check('routine screen opens on the questions, back goes to Skin', await p.isVisible('#srQs [data-srq]') && (await p.getAttribute('#skinroutine .back', 'data-back')) === 'skin');
    await p.click('#srSave'); await p.waitForTimeout(150);
    check('saving with questions missing keeps the questions', await p.isVisible('#srSave'));
    for (const a of ['type|oily', 'sensitive|no', 'concerns|breakouts', 'concerns|pores', 'preg|no', 'rx|none']) await p.click(`[data-srq="${a}"]`);
    await p.click('#srSave'); await p.waitForTimeout(400);
    // 27 Dec 2026: deliberate change. The first screen is today's ticks and the safety lines; the full steps are behind More.
    await p.evaluate(() => { document.querySelector('#srMore').open = true; });
    const plan = await p.textContent('#srPlan') + await p.textContent('#srSteps');
    check('routine: morning cleanse → treat → moisturise → SPF, in order', await p.evaluate(() => [...document.querySelectorAll('#srAm [data-step]')].map(x => x.dataset.step).join()) === 'cleanse,niacinamide,moisturise,spf');
    // 23 Dec 2026: deliberate change (audit 04 fix 3). No medicine is suggested: was a benzoyl peroxide wash and adapalene.
    check('routine: no medicine named; a pharmacist or dermatologist line instead', !/benzoyl|adapalene|azelaic/i.test(plan) && /A pharmacist or dermatologist can advise on/.test(await p.textContent('#srPlan [data-srask]')), plan.slice(0, 200));
    check('more ingredients: medicines are not listed', !(await p.$('#srIngr [data-guide=bpo]')) && !(await p.$('#srIngr [data-guide=azelaic]')));
    check('routine: retinoid "3 nights a week to start" and a week strip', /3 nights a week to start/.test(plan) && (await p.$$('#srWeek .sr-night')).length === 7);
    check('about: Oily · Breakouts, Large-looking pores', /Oily · Breakouts, Large-looking pores/.test(await p.textContent('#srAbout')));
    check('how to use: retinoid fold with pea-sized amount, dry skin, sandwich, SPF', await p.evaluate(() => { const d = document.querySelector('[data-guide=retinoid]'); return !!d && /pea-sized/.test(d.textContent) && /completely dry/.test(d.textContent) && /Sandwich/.test(d.textContent) && /Sunscreen every morning/.test(d.textContent); }));
    check('skin type shared with the skin check', (await p.evaluate(() => window.__shred.S.beauty.skin.chosen?.type)) === 'oily');
    const txt = await p.textContent('#skinroutine');
    check('no evidence labels; one footer; doctor fold closed', !/evidence/i.test(txt) && /Cosmetic guidance, not a diagnosis\./.test(await p.textContent('#srFooter')) && await p.evaluate(() => document.querySelector('#srDoctorFold').tagName === 'DETAILS' && !document.querySelector('#srDoctorFold').open));

    // Clash checker with the user's own products
// 29 Dec 2026: deliberate change. One way to add by hand: name, what it is, ingredients. The app works out morning or evening.
    const addOwn = async (name, text) => { await p.click('#srMine [data-sr=byhand]'); await p.waitForSelector('#spName'); await p.fill('#spName', name); await p.click('[data-sp=kind][data-k=serum]'); await p.fill('#spText', text); await p.click('[data-sp=save]'); await p.waitForTimeout(200); await p.click('[data-sp=close]'); await p.waitForTimeout(150); };
    await addOwn('Night serum', 'Aqua, Retinol, Niacinamide'); await addOwn('Peel toner', 'glycolic acid 7%');
    const cl = await p.textContent('#srClash');
    // 29 Dec 2026: deliberate change (was: a "Change" stays under More). Clash warnings are always open on the page.
    check('a clash is on the first screen, marked Change, not Stop', /Change: Night serum \+ Peel toner/.test(await p.textContent('#srPlan [data-srwarn]')) && !(await p.$('#srPlan [data-srstop]')));
    check('clash: retinol + glycolic acid on the same evening, and no sunscreen', /Change: Night serum \+ Peel toner/.test(cl) && /acid on other nights/.test(cl) && /add a broad-spectrum SPF 30\+/.test(cl), cl);
    check('detected actives shown per product', /retinol, niacinamide/.test(await p.textContent('[data-prod]')));

    // Tracker on the Skin page
    await p.click('#skinroutine > .back'); await p.waitForTimeout(400);
    const card = await p.textContent('#skRoutine');
    check('Skin page: personal routine with today\'s steps and "How is your skin today?"', /Sunscreen \(SPF 30\+\)/.test(card) && /Niacinamide/.test(card) && /How is your skin today\?/.test(card) && !(await p.$('#srStart')));
    await p.check('#skRoutine [data-skstep="am|Sunscreen (SPF 30+)"]'); await p.waitForTimeout(200);
    check('tick saved in the day log (and the sunscreen count sees it)', /Sunscreen on 1 of the last 7 days/.test(await p.textContent('#skSun')) || (await p.evaluate(() => Object.values(window.__shred.S.skin.done).some(d => d.am.includes('Sunscreen (SPF 30+)')))));
    await p.click('[data-srfeel="2"]'); await p.waitForTimeout(150); await p.click('[data-srtag="irritated"]'); await p.waitForTimeout(150);
    check('"Not great" + "Red or stinging" saved for today', await p.evaluate(() => { const f = window.__shred.S.skin.feel; const d = Object.values(f)[0]; return d.v === 2 && d.tags.includes('irritated'); }));

    // Weak-link loop: two good-light checks with T-zone shine
    await p.evaluate(() => {
      const S = window.__shred.S, DAY = 864e5, z = { forehead: { scores: { shine: 75, spots: 10, tone: 10, redness: 10 }, counts: {} }, nose: { scores: { shine: 80, spots: 10, tone: 10, redness: 10 }, counts: {} }, cheekL: { scores: { shine: 15, spots: 10, tone: 10, redness: 10 }, counts: {} }, cheekR: { scores: { shine: 15, spots: 10, tone: 10, redness: 10 }, counts: {} }, chin: { scores: { shine: 10, spots: 10, tone: 10, redness: 10 }, counts: { breakouts: 0 } } };
      S.skinCheck = { checks: [{ id: 1, at: Date.now() - 10 * DAY, lightOk: true, zones: z }, { id: 2, at: Date.now() - DAY, lightOk: true, zones: z }], keepPhotos: false, worries: {} };
    });
    await p.click('#srOpen'); await p.waitForTimeout(400); await p.click('#skinroutine > .back'); await p.waitForTimeout(400);
    // 23 Dec 2026: deliberate change (audit 04 fix 4). Photos alone no longer change the routine: the member is asked first.
    // 23 Dec 2026: the ranked summary card on the Skin page (js/skin-summary.js).
    await p.waitForSelector('#skSummary:not([hidden])', { timeout: 5000 }).catch(() => {});
    const sum = await p.textContent('#skSummary').catch(() => '');
    check('Skin page: "Your skin, in short" with what we see, may be contributing, try for 4 weeks, re-check and dermatologist fold', /Your skin, in short/.test(sum) && /What we see/.test(sum) && /Visible shine/.test(sum) && /What may be contributing/.test(sum) && /Try for 4 weeks/.test(sum) && /Sunscreen every morning/.test(sum) && /Next photo|Time for a new one/.test(await p.textContent('#sksRecheck')) && !!(await p.$('#sksDoctor')) && /not a diagnosis/.test(await p.textContent('#sksFooter')), sum.slice(0, 300));
    check('the summary is one tap away, and when to see a dermatologist is outside it', await p.evaluate(() => { const d = document.querySelector('#sksFold'); return !d.open && !d.querySelector('#sksDoctor') && document.querySelector('#sksDoctor > summary').checkVisibility(); })); // 30 Dec 2026: the Skin front is kept to the scan, routine and history
    check('summary: names no medicine and no condition', !/benzoyl|adapalene|azelaic|acne|rosacea|eczema|melasma/i.test(sum), (sum.match(/benzoyl|adapalene|azelaic|acne|rosacea|eczema|melasma/i) || [])[0]);
    check('with a summary, today\'s focus sits behind one fold', await p.evaluate(() => { const d = document.querySelector('#skFocusFold'); return !d || !d.open; }));
    const offer = await p.textContent('#srAdjustOffer').catch(() => '');
    check('loop: an offer on the Skin page, nothing added yet', /Your last 2 checks showed shine on your T-zone/.test(offer) && /Try salicylic acid/.test(offer) && await p.isVisible('[data-srofferyes]') && await p.isVisible('[data-srofferno]') && (await p.evaluate(() => window.__shred.S.beauty.skin.routine.adjust.length)) === 0, offer);
    await p.click('[data-srofferyes]'); await p.waitForTimeout(300);
    const line = await p.textContent('#srAdjust').catch(() => '');
    check('loop: after "Try it", one line with Undo', /Added: salicylic acid on your T-zone/.test(line) && await p.isVisible('#srAdjust [data-srundo]') && !(await p.$('#srAdjustOffer')), line);
    await p.click('#srOpen'); await p.waitForTimeout(400);
    check('loop: salicylic acid on the T-zone now in the evening routine', /Salicylic acid.*on your T-zone/.test(await p.textContent('#srPm')));
    await p.click('#skinroutine > .back'); await p.waitForTimeout(300);
    await p.click('#srAdjust [data-srundo]'); await p.waitForTimeout(300);
    check('Undo: line gone, adjustment marked undone', !(await p.$('#srAdjust')) && (await p.evaluate(() => window.__shred.S.beauty.skin.routine.adjust.every(a => a.undone))));
    await p.click('#srOpen'); await p.waitForTimeout(300); await p.click('#skinroutine > .back'); await p.waitForTimeout(300);
    check('Undo holds: not added straight back', (await p.evaluate(() => window.__shred.S.beauty.skin.routine.adjust.length)) === 1);

    // Pregnancy answer removes the retinoid
    await p.click('#srOpen'); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelector('#srMore').open = true; }); await p.click('[data-sr=edit]'); await p.waitForTimeout(150);
    await p.click('[data-srq="preg|pregnant"]'); await p.click('#srSave'); await p.waitForTimeout(300);
    const pp = await p.textContent('#srPlan');
    // 23 Dec 2026: deliberate change. Azelaic acid is a medicine in the UAE and is no longer offered; a doctor or pharmacist line shows.
    check('pregnant: no retinoid, says why, no medicine named, "ask your doctor or pharmacist" line', !/Retinoid:/.test(pp) && /Retinoids are left out/.test(pp) && !/Azelaic|Benzoyl|adapalene/i.test(pp) && /ask your doctor or pharmacist/i.test(pp), pp.slice(0, 300));
    check('pregnant: the "Stop" shows on the first screen, not folded away', /Stop: Night serum/.test(await p.textContent('#srPlan [data-srstop]')));
    check('pregnant: the retinol serum is now a "Stop"', /Stop: Night serum/.test(await p.textContent('#srClash')));
    await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/skin-routine.png'), fullPage: true });
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL exception', e.message); } finally { await b.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
