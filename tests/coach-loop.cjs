// Browser test of the weekly promise, the way back, extra goals and the heavier-client cards on the main page.
// Run: NODE_PATH=<playwright> node tests/coach-loop.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  // Home folds its lower cards behind "More" since the 2026-12 redesign (js/ux-fold.js): open the folds, as the other suites do.
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p, { route: 'physical' }) /* complete brief 13 Dec 2026 stage 3: wellbeing has no programme; this test needs one */; await p.waitForTimeout(500);
  const text = sel => p.evaluate(s => document.querySelector(s)?.innerText || '', sel), has = sel => p.evaluate(s => !!document.querySelector(s), sel);
  const set = async fn => { await p.evaluate(fn); await p.evaluate(() => { const S = window.__shred.S; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await p.reload(); await p.waitForTimeout(700); };
  const noSide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  // The week card left Training (QK, 2026-12-04): the programme card already shows this week's sessions.
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300);
  check('Training has no separate week card; the programme card shows the week', !(await has('#weekCard')) && /\d of \d this week/.test(await text('#progHero')), await text('#progHero'));
  await set(() => { const S = window.__shred.S, now = Date.now(); S.sessions = [{ at: now - 3600e3, ex: 'squat', kg: 60, reps: 5, good: 5 }]; });
  check('a session today: no comeback card', !(await has('#comebackCard')));
  await set(() => { const S = window.__shred.S, now = Date.now(); S.sessions = Array.from({ length: 6 }, (_, i) => ({ at: now - (8 + i * 2) * 864e5, ex: 'squat', kg: 60, reps: 5, good: 5 }));
    // 27 Dec 2026 (client retention brief): one message for one gap, and none that argues with a rest day. The way-back card is for
    // someone who turned optional questions off, on a training day; everyone else gets "What fits this week?" (tests/cr-return-ui.cjs).
    S.prefs = { ...(S.prefs || {}), askNone: true }; S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6] }; });
  check('8 days off: "A week off", 10 minutes, their own session count, a button to Train', /A week off/i.test(await text('#comebackCard')) && /10 minutes/.test(await text('#comebackCard')) && /6 sessions behind you/.test(await text('#comebackCard')), await text('#comebackCard'));
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
  await p.click('#comebackCard [data-life=comeback]'); await p.waitForTimeout(400);
  check('…the button opens Train', await p.evaluate(() => document.querySelector('.tabs [data-tab=train]')?.classList.contains('active') || document.querySelector('#train')?.offsetParent !== null));
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);

  // Extra goals
  await set(() => { const S = window.__shred.S; S.prefs.askNone = false; S.profile.startedAt = Date.now() - 3 * 864e5; S.profile.alsoAsked = false; S.profile.also = []; S.sessions = [{ at: Date.now() - 3600e3, ex: 'squat', kg: 60, reps: 5, good: 5 }]; });
  // "More than one goal?" left Home (QK, 2026-12-04): it is picked in Me > Profile; "Also today" sits in Training.
  check('Home no longer asks about other goals', !(await has('#alsoAsk')) && !(await has('#today #alsoCard')));
  await p.click('#meBtn'); await p.waitForTimeout(300);
  await p.$eval('#pAlso [data-id=mind]', el => { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; el.click(); }); await p.waitForTimeout(250);
  await p.$eval('#pAlso [data-id=rehab]', el => el.click()); await p.waitForTimeout(250);
  check('…Me > Profile picks them and shows both picked', (await p.evaluate(() => [...document.querySelectorAll('#pAlso .mchip.on')].map(x => x.dataset.id).join())) === 'mind,rehab');
  check('…then "Also today" lists one small step for each: calm and rehab', /Also today/.test(await text('#alsoCard')) && /5 minutes of calm/.test(await text('#alsoCard')) && /rehab/i.test(await text('#alsoCard')) && /0 of 2 done/.test(await text('#alsoCard')), await text('#alsoCard'));
  await set(() => { const S = window.__shred.S; (S.calm ||= []).push({ at: Date.now() - 60e3, kind: 'breath', minutes: 5 }); });
  check('a calm session today ticks its step: "1 of 2 done"', /1 of 2 done/.test(await text('#alsoCard')), await text('#alsoCard'));
  check('no sideways scrolling on the main page', await noSide());

  // Heavier client, losing weight
  await set(() => { const S = window.__shred.S; Object.assign(S.profile, { sex: 'male', age: 35, heightCm: 175, weightKg: 118, goal: 'lose', dietGoal: 'lose', doctorAck: 0, lowImpact: undefined }); (S.food ||= {}).hunger = []; });
  check('BMI 38: no "see your doctor first" card (they have already spoken to their doctor)', !(await has('#doctorCard')));
  check('the weekly hunger question shows while losing weight', /How hungry have you been/.test(await text('#hungerCard')));
  await set(() => { const S = window.__shred.S; S.food.hunger = [{ at: Date.now() - 7.5 * 864e5, level: 4 }]; });
  const before = await p.evaluate(() => +window.__shred.S.profile.kcalAdjust || 0);
  await p.click('#hungerCard [data-n="5"]'); await p.waitForTimeout(300);
  check('two hungry weeks in a row: offered 100 kcal more', /Add 100 kcal a day\?/.test(await text('#hungerReply')) && await has('#hungerReply [data-life=hungeryes]'), await text('#hungerReply'));
  await p.click('#hungerReply [data-life=hungeryes]'); await p.waitForTimeout(300);
  check('…accepting adds exactly 100 kcal to the daily target', (await p.evaluate(() => +window.__shred.S.profile.kcalAdjust || 0)) === before + 100);
  await set(() => { const S = window.__shred.S; S.food.dietSince = Date.now() - 90 * 864e5; Object.assign((S.food.adapt ||= {}), { goalSeen: 'lose', dietFrom: Date.now() - 90 * 864e5, cutStart: Date.now() - 90 * 864e5 }); }); // 26 Dec 2026: one count of the weeks (js/diet-phase.js)
  check('after 12 weeks of dieting a 2-week break is offered', /12 weeks of cutting/i.test(await text('#breakOffer')), await text('#breakOffer'));
  await p.click('#breakOffer [data-life=phaseyes]'); await p.waitForTimeout(400);
  check('…starting it shows the break card and puts food at maintenance', /Diet break/.test(await text('#breakCard')) && await p.evaluate(async () => { const N = await import('./js/nutrition.js'); const t = N.targets(window.__shred.S.profile); return Math.abs(t.kcal - t.tdee - (+window.__shred.S.profile.kcalAdjust || 0)) <= 10; }));
  check('…and the hunger question rests during the break', !(await has('#hungerCard')));

  // Settings
  await p.evaluate(() => document.querySelector('.tabs [data-tab=me]')?.click()); await p.waitForTimeout(500);
  check('Me: "Also working on" lists the seven extras (incl. Train for a sport), with the picked ones on', (await p.evaluate(() => document.querySelectorAll('#pAlso .mchip').length)) === 7 && (await p.evaluate(() => [...document.querySelectorAll('#pAlso .mchip.on')].map(x => x.dataset.id).join())) === 'mind,rehab');
  check('Me: the joint-friendly switch shows for this client and is on', await p.evaluate(() => !document.querySelector('#pLowImpactWrap').hidden && document.querySelector('#pLowImpact').checked));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ${count} coach-loop checks passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
