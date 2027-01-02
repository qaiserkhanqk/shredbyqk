// Training, simple (QK, 1 Jan 2027). Used as a member uses it. Made-up data.
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs'), { foodMember } = require('../tools/simplify/food-member.cjs');
let n = 0, bad = 0; const check = (m, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c ? '' : ' ' + String(x).slice(0, 400)}`); };
(async () => {
  const b = await launch(), base = await foodMember(await eightWeeks(), +new Date(WHEN)), errs = [];
  const open = async S => {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 812 }, hasTouch: true, timezoneId: process.env.TZ || 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
    await serve(c); await c.addInitScript(s => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', s); } catch {} }, JSON.stringify(S));
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(1200); return p;
  };
  const p = await open(base), wait = (t = 700) => p.waitForTimeout(t), txt = s => p.innerText(s).catch(() => ''), top = (q, s) => q.evaluate(s => document.querySelector(s)?.getBoundingClientRect().top, s), back = async () => { await p.click('#rsheet [data-sheetback], #rsheet button'); await wait(); };
  check('three scores, above the week and the workout', (await p.$$('#trainFigs .ts-tile')).length === 3 && await top(p, '#trainFigs') < await top(p, '#st-train') && await top(p, '#st-train') < await top(p, '#nextCard'));
  for (const [id, want] of [['week', /This week/], ['strength', /Strength/], ['steps', /Steps/]]) { await p.click(`[data-ts=${id}]`); await wait(); check(`${id} opens its page`, want.test(await txt('#rsheetBody')), await txt('#rsheetBody')); await back(); }
  check('the three checks come last', (await p.$$('#trainChecks [data-tscheck]')).length === 3 && await top(p, '#trainChecks') > await top(p, '#progHero'));
  await p.click('[data-tscheck=body]'); await wait(); check('Body scan opens its start page', /Start/.test(await txt('#rsheetBody'))); await back();
  for (const [id, scr] of [['move', '#gait'], ['stand', '#scan']]) { await p.click(`[data-tscheck=${id}]`); await wait(); check(`${id} opens its page`, await p.isVisible(scr)); await p.click('.tabs [data-tab=train]'); await wait(); }
  check('a button for pain is in view', /Something hurts/.test(await txt('#painLink')));
  if (await p.isVisible('#stChanged button')) { await p.click('#stChanged button'); await wait(); check('Stop and Help now are there', /Stop/.test(await txt('#rsheetBody')) && /Help now/.test(await txt('#rsheetBody')));
    if (await p.isVisible('[data-chg="answer:rescheduled"]')) { await p.click('[data-chg="answer:rescheduled"]'); await wait(); check('another day: said on the card, with Undo', /another day/i.test(await txt('#planAns')) && /Undo/.test(await txt('#planAns'))); } else await back(); }
  check('nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const q = await open({ ...base, lg: { ...(base.lg || {}), urgentSymptom: true } });
  check('told to see a doctor: that comes before the scores, and nothing starts', /doctor/.test(await q.innerText('#nextCard')) && await top(q, '#nextCard') < await top(q, '#trainFigs') && !(await q.isVisible('#nextBtn')));
  check('no errors', !errs.length, errs.join(' | '));
  console.log(bad ? `train-simple-ui: ${bad} of ${n} FAILED` : `train-simple-ui: all ${n} pass`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.message); process.exit(1); });
