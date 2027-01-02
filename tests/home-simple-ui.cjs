// Home, simple (QK, 1 Jan 2027; js/ux-fold.js simpleMore). Used as a member uses it: nothing opened in place. Made-up data.
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs'), { foodMember } = require('../tools/simplify/food-member.cjs');
let n = 0, bad = 0; const check = (m, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c ? '' : ' ' + String(x).slice(0, 400)}`); };
(async () => {
  const b = await launch(), base = await foodMember(await eightWeeks(), +new Date(WHEN)), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 812 }, hasTouch: true, timezoneId: process.env.TZ || 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
  await serve(c); await c.addInitScript(s => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', s); } catch {} }, JSON.stringify({ ...base, readiness: [] }));
  const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(1200);
  const wait = (t = 500) => p.waitForTimeout(t), vis = s => p.isVisible(s).catch(() => false), txt = s => p.innerText(s).catch(() => ''), top = s => p.evaluate(s => document.querySelector(s).getBoundingClientRect().top + scrollY, s);
  check('no workout on Home', !(await vis('#today .st-primary')) && !/Start today/.test(await txt('#today')));
  check('the leaderboard shows her points and no made-up rank', /\d+ points/.test((await txt('.hb')).replace(/\s+/g, ' ')) && !/#\d/.test(await txt('.hb')), await txt('.hb'));
  const order = () => p.evaluate(() => { const y = q => document.querySelector(q).getBoundingClientRect().top; return y('#twinHome') < y('#homeBoard') && y('#homeBoard') < y('#readyCard'); });
  check('the twin, then the leaderboard, then the check-in', await order());
  await p.setViewportSize({ width: 375, height: 620 }); await p.evaluate(() => { window.__shred.tab('train'); window.__shred.tab('today'); }); await wait(900); check('the same on a short phone', await order());
  await p.setViewportSize({ width: 375, height: 812 });
  check('every empty ring says what fills it', await p.evaluate(() => [...document.querySelectorAll('#scoreCard .hs-metric.empty, #scoreCard .hs-metric.next')].every(e => e.querySelector('.hs-word')?.textContent)));
  await p.click('#readyCard [data-feel=great]'); await wait(900);
  check('a good day: one line, no reasons', /Train as planned/.test(await txt('#readyResult')) && !(await vis('#readyReasons li')) && !(await vis('#readyCard .eyebrow')), await txt('#readyCard'));
  check('HRV is not in the check-in card', !(await p.evaluate(() => document.querySelector('#readyCard').contains(document.querySelector('#readyHrv')))));
  check('Change and "Not now" never overlap', await p.evaluate(() => { const r = q => document.querySelector(q)?.getBoundingClientRect(), a = r('#readyChange'), b = r('#mfLater'); return !b?.height || b.top >= a.bottom; }));
  await p.click('#readyChange'); await p.click('#readyCard [data-feel=rough]'); await wait(900);
  check('a low day still says why, and offers an easier session', await vis('#readyReasons li') && /easier/i.test(await txt('#readyOffer')), await txt('#readyCard'));
  const cards = () => p.evaluate(() => [...document.querySelectorAll('#homeMore .fold-body > *')].filter(e => e.offsetHeight > 0).map(e => e.id));
  const first = await cards(); check('one card at a time', first.length === 1, first); check('last week leads', first[0] === 'weekMoment', first);
  const seen = new Set(first); for (let i = 0; i < 10 && await vis('#homeNext'); i++) { await p.click('#homeNext'); await wait(150); const c = await cards(); if (c.length !== 1) check('still one card', false, c); c.forEach(x => seen.add(x)); }
  check('Show another reaches the rest', seen.size > 2 && !seen.has('homeWorkout') && !seen.has('homeFood'), [...seen]);
  await p.click('[data-hb=open]'); await wait(900); check('the card opens the leaderboard, with her wins on it', await vis('#board') && await vis('#homeWins'));
  await p.evaluate(() => window.__shred.tab('train')); await wait(900); check('Training has the workout and "Something changed?"', await vis('#nextCard') && /Something changed/.test(await txt('#stChanged')));
  // 2 Jan 2027: on a day the early illness offer shows, it takes the one extra place first, alone; help and warnings stay above it.
  await p.evaluate(() => { const S = window.__shred.S, pad = n => String(n).padStart(2, '0'), key = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }, nights = {}, hr = {}, v = {}, t = {};
    for (let i = 1; i <= 40; i++) { const w = (i % 3) - 1, on = i <= 2 ? 1 : 0, source = 'w', sourceName = 'Apple Watch', end = new Date(key(i - 1) + 'T07:00:00').getTime(); nights[key(i)] = { asleepMin: 450 + w * 15, start: end - 8 * 3600e3, end, source, sourceName }; hr[key(i - 1)] = { value: 55 + w + on * 4, source, sourceName }; v[key(i)] = { value: 60 + w * 4, source, sourceName }; t[key(i)] = { value: 34 + w * 0.1 + on * 0.4, source, sourceName }; }
    const C = JSON.parse(JSON.stringify(S)); C.readiness = []; delete C.dayBrain; C.health = { ...(C.health || {}), data: { nights, daily: { resting_hr: hr, vo2max: {} }, nightly: { hrv_sdnn: {}, hrv_rmssd: v, breathing_rate: {}, skin_temp: t, spo2: {} } } }; window.__early = JSON.stringify(C); });
  const sick = await p.evaluate(() => window.__early), q = await c.newPage(); q.on('pageerror', e => errs.push(e.message)); await fixClock(q, WHEN).catch(() => {});
  await q.addInitScript(s => { try { localStorage.setItem('shred_qk_v1', s); } catch {} }, sick);
  await q.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await q.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await q.evaluate(() => window.__shred.tab('today')); await q.waitForTimeout(2200);
  const up = await q.evaluate(() => [...document.querySelectorAll('#homeMore .fold-body > *')].filter(e => e.offsetHeight > 0).map(e => `${e.id}:${e.querySelectorAll('.bx-card').length}`));
  check('the illness offer is the one extra card, by itself', up.join() === 'brainEarly:1' && await q.isVisible('[data-bxcard="recovery.early-signal"]'), up);
  if (await q.isVisible('#homeNext')) { await q.click('#homeNext'); await q.waitForTimeout(200); check('Show another moves on from it', !(await q.isVisible('#brainEarly')) && (await q.evaluate(() => [...document.querySelectorAll('#homeMore .fold-body > *')].filter(e => e.offsetHeight > 0).length)) === 1); }
  await q.close();
  check('nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); check('no errors', !errs.length, errs.join(' | '));
  console.log(bad ? `home-simple-ui: ${bad} of ${n} FAILED` : `home-simple-ui: all ${n} pass`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.message); process.exit(1); });
