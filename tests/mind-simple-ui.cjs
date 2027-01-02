// Mind, simple (QK, 1 Jan 2027). Used as a member uses it. Made-up data.
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs'), { foodMember } = require('../tools/simplify/food-member.cjs');
let n = 0, bad = 0; const check = (m, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c ? '' : ' ' + String(x).slice(0, 400)}`); };
(async () => {
  const b = await launch(), base = await foodMember(await eightWeeks(), +new Date(WHEN)), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 812 }, hasTouch: true, timezoneId: process.env.TZ || 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
  await serve(c); await c.addInitScript(s => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', s); } catch {} }, JSON.stringify({ ...base, readiness: [] }));
  const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.evaluate(() => window.__shred.tab('brain')); await p.waitForTimeout(1200);
  const wait = (t = 500) => p.waitForTimeout(t), vis = s => p.isVisible(s).catch(() => false), txt = s => p.innerText(s).catch(() => ''), top = s => p.evaluate(s => document.querySelector(s).getBoundingClientRect().top + scrollY, s);
  const home = async v => { await p.click('.tabs [data-tab=brain]'); await wait(700); if (v) await p.click(`#mindHub [data-mindview=${v}]`); await wait(600); };
  await home(); check('front page: two scores, four buttons, the faces', (await p.$$('#mindHub .mdh-score')).length === 2 && (await p.$$('#mindTiles .mdh-tile')).length === 4 && await vis('#mindFace3') && !(await vis('#mhCard')));
  await p.click('.t-peace'); await wait(); check('Peace: one tap to the first question', await vis('#cBefore')); await p.click('#calmSheet [data-sheetback]');
  await home(); await p.click('.t-quran'); await wait(900); check('Quran: Listen is first', await vis('#rdListen'));
  await home(); await p.click('.t-write'); await wait(); check('Write opens the journal', /JOURNAL/i.test(await txt('#brainPlay'))); await p.evaluate(() => document.querySelector('#brainPlay button').click());
  await home('mental'); check('Help now in view at the top', await vis('#brain .mind-quick [data-go=help]'));
  await p.click('#mindFace4'); await wait(); check('one tap saves, and the mood bars lead', /Saved/.test(await txt('#moodCard')) && (await top('#moodChartCard')) < (await top('#moodCard')) && (await top('#moodCard')) < (await top('#mhCard')));
  check('the note waits under Add more', !(await vis('#moodNote'))); await p.click('#moodMore summary'); check('...one tap away', await vis('#moodNote'));
  await p.click('#mindFace2'); await wait(); check('Add more stays open after another tap', await vis('#moodNote')); await p.fill('#moodNote', 'I want to end my life'); await p.click('#moodCard [data-mood=note]'); await wait(); check('a note that sounds unsafe brings the help card at once', await vis('#moodNoteSupport [data-go=help]') && /998/.test(await txt('#moodNoteSupport')));
  check('both ways to reach a person are in view', await vis('#mhCard [data-mhopen=help]') && await vis('#mhCard [data-mhopen=person]'));
  await p.click('#mhMore > summary'); check('what the coach sees is under More', await vis('#mhShare'));
  await home('brain'); check('Brain: score, practice, one row', (await top('#brainTop')) < (await top('.next-brain')) && (await top('.next-brain')) < (await top('#brainRest')) && !(await vis('#gamesFold'))); check('Brain: "See a doctor" in view', /See a doctor/.test(await txt('#brainMain')));
  await p.click('#brainRest > summary'); await wait(); check('everything else is in that row', await vis('#brainProgramme') && await vis('[data-brain=quran]') && await vis('#gamesFold') && await vis('#labFold') && await vis('#lessonFold'));
  await p.evaluate(() => window.__shred.tab('calm')); await wait(800); check('Peace: Calm now and Need support in view', await vis('#calmNow') && await vis('#calm [data-support]'));
  check('nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); check('no errors', !errs.length, errs.join(' | '));
  console.log(bad ? `mind-simple-ui: ${bad} of ${n} FAILED` : `mind-simple-ui: all ${n} pass`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.message); process.exit(1); });
