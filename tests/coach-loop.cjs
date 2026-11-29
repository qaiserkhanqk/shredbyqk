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
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = sel => p.evaluate(s => document.querySelector(s)?.innerText || '', sel), has = sel => p.evaluate(s => !!document.querySelector(s), sel);
  const set = async fn => { await p.evaluate(fn); await p.evaluate(() => { const S = window.__shred.S; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await p.reload(); await p.waitForTimeout(700); };
  const noSide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  // The weekly promise
  check('a new client is asked how many sessions they promise this week', /promising yourself this week/.test(await text('#commitCard')));
  await p.click('#commitCard [data-n="4"]'); await p.waitForTimeout(300);
  check('…picking 4 shows "This week: 0 of 4" with their standing', /This week: 0 of 4/.test(await text('#weekCard')), await text('#weekCard')); // the line under it depends on the day of the week
  check('…and it is saved', await p.evaluate(() => Object.values(window.__shred.S.commit || {})[0] === 4));
  await p.click('#weekCard [data-life=recommit]'); await p.waitForTimeout(300);
  check('"Change this week\'s number" asks again', await has('#commitCard'));
  await p.click('#commitCard [data-n="3"]'); await p.waitForTimeout(300);

  // Sessions logged → progress and no comeback card; then days off → the way back
  await set(() => { const S = window.__shred.S, now = Date.now(); S.sessions = [{ at: now - 3600e3, ex: 'squat', kg: 60, reps: 5, good: 5 }]; });
  check('a session today counts: "1 of 3", no comeback card', /This week: 1 of 3/.test(await text('#weekCard')) && !(await has('#comebackCard')), await text('#weekCard'));
  await set(() => { const S = window.__shred.S, now = Date.now(); S.sessions = Array.from({ length: 6 }, (_, i) => ({ at: now - (8 + i * 2) * 864e5, ex: 'squat', kg: 60, reps: 5, good: 5 })); });
  check('8 days off: "A week off", 10 minutes, their own session count, a button to Train', /A week off/i.test(await text('#comebackCard')) && /10 minutes/.test(await text('#comebackCard')) && /6 sessions behind you/.test(await text('#comebackCard')), await text('#comebackCard'));
  await p.click('#comebackCard [data-life=gotab]'); await p.waitForTimeout(400);
  check('…the button opens Train', await p.evaluate(() => document.querySelector('.tabs [data-tab=train]')?.classList.contains('active') || document.querySelector('#train')?.offsetParent !== null));
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);

  // Extra goals
  await set(() => { const S = window.__shred.S; S.profile.startedAt = Date.now() - 3 * 864e5; S.profile.alsoAsked = false; S.profile.also = []; S.sessions = [{ at: Date.now() - 3600e3, ex: 'squat', kg: 60, reps: 5, good: 5 }]; });
  check('a few days in, the client is asked about other goals', /Working on anything else/.test(await text('#alsoAsk')));
  await p.click('#alsoAsk [data-id=mind]'); await p.waitForTimeout(250); await p.click('#alsoAsk [data-id=rehab]'); await p.waitForTimeout(250);
  check('…the picker stays open while choosing and shows both picked', (await p.evaluate(() => [...document.querySelectorAll('#alsoAsk .mchip.on')].map(x => x.dataset.id).join())) === 'mind,rehab');
  await p.click('#alsoAsk [data-life=alsodone]'); await p.waitForTimeout(300);
  check('…then "Also today" lists one small step for each: calm and rehab', /Also today/.test(await text('#alsoCard')) && /5 minutes of calm/.test(await text('#alsoCard')) && /rehab/i.test(await text('#alsoCard')) && /0 of 2 done/.test(await text('#alsoCard')), await text('#alsoCard'));
  await set(() => { const S = window.__shred.S; (S.calm ||= []).push({ at: Date.now() - 60e3, kind: 'breath', minutes: 5 }); });
  check('a calm session today ticks its step: "1 of 2 done"', /1 of 2 done/.test(await text('#alsoCard')), await text('#alsoCard'));
  check('no sideways scrolling on the main page', await noSide());

  // Heavier client, losing weight
  await set(() => { const S = window.__shred.S; Object.assign(S.profile, { sex: 'male', age: 35, heightCm: 175, weightKg: 118, goal: 'lose', dietGoal: 'lose', doctorAck: 0, lowImpact: undefined }); (S.food ||= {}).hunger = []; });
  check('BMI 38: "Before you start: see your doctor", with the joint-friendly training note', /see your doctor/.test(await text('#doctorCard')) && /joint-friendly/.test(await text('#doctorCard')), await text('#doctorCard'));
  await p.click('#doctorCard [data-life=docack]'); await p.waitForTimeout(300);
  check('…it goes once they say they have', !(await has('#doctorCard')));
  check('the weekly hunger question shows while losing weight', /How hungry have you been/.test(await text('#hungerCard')));
  await set(() => { const S = window.__shred.S; S.food.hunger = [{ at: Date.now() - 7.5 * 864e5, level: 4 }]; });
  const before = await p.evaluate(() => +window.__shred.S.profile.kcalAdjust || 0);
  await p.click('#hungerCard [data-n="5"]'); await p.waitForTimeout(300);
  check('two hungry weeks in a row: offered 100 kcal more', /Add 100 kcal a day\?/.test(await text('#hungerReply')) && await has('#hungerReply [data-life=hungeryes]'), await text('#hungerReply'));
  await p.click('#hungerReply [data-life=hungeryes]'); await p.waitForTimeout(300);
  check('…accepting adds exactly 100 kcal to the daily target', (await p.evaluate(() => +window.__shred.S.profile.kcalAdjust || 0)) === before + 100);
  await set(() => { const S = window.__shred.S; S.food.dietSince = Date.now() - 90 * 864e5; });
  check('after 12 weeks of dieting a 2-week break is offered', /12 weeks of dieting/i.test(await text('#breakOffer')), await text('#breakOffer'));
  await p.click('#breakOffer [data-life=breakyes]'); await p.waitForTimeout(400);
  check('…starting it shows the break card and puts food at maintenance', /Diet break/.test(await text('#breakCard')) && await p.evaluate(async () => { const N = await import('./js/nutrition.js'); const t = N.targets(window.__shred.S.profile); return Math.abs(t.kcal - t.tdee - (+window.__shred.S.profile.kcalAdjust || 0)) <= 10; }));
  check('…and the hunger question rests during the break', !(await has('#hungerCard')));

  // Settings
  await p.evaluate(() => document.querySelector('.tabs [data-tab=me]')?.click()); await p.waitForTimeout(500);
  check('Me: "Also working on" lists the six extras, with the picked ones on', (await p.evaluate(() => document.querySelectorAll('#pAlso .mchip').length)) === 6 && (await p.evaluate(() => [...document.querySelectorAll('#pAlso .mchip.on')].map(x => x.dataset.id).join())) === 'mind,rehab');
  check('Me: the joint-friendly switch shows for this client and is on', await p.evaluate(() => !document.querySelector('#pLowImpactWrap').hidden && document.querySelector('#pLowImpact').checked));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ${count} coach-loop checks passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
