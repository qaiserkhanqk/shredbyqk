// 28 Dec 2026 (QK): Ask Muhammad above the tabs on every page, inner pages that open and close, the short rehab page.
// The section folds are NOT held open here (qk_meopen = 0), so this is what a member sees. Run: node tests/pages-ui.cjs
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs');
let n = 0, bad = 0; const check = (m, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c ? '' : ' ' + x}`); };
const TABS = ['today', 'train', 'food', 'longevity', 'brain'];
async function open(b, w, h) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, hasTouch: true, timezoneId: 'Asia/Dubai', locale: 'en-GB', reducedMotion: 'reduce' });
  await serve(c); await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); } catch {} });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await fixClock(p, WHEN).catch(() => {});
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred);
  await p.evaluate(x => localStorage.setItem('shred_qk_v1', x), JSON.stringify(await eightWeeks())); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await p.waitForTimeout(1500);
  return { c, p, errs };
}
const reach = (p, sel) => p.evaluate(s => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); if (!r?.width) return 'not shown'; const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e.contains(x) && r.height >= 44 ? '' : `covered or small: ${x?.className || x?.id} ${Math.round(r.height)}`; }, sel);
const rehab = (p, extra = {}) => p.evaluate(x => { const S = window.__shred.S, now = Date.now(), D = 864e5; S.rehab = { ...(S.rehab || {}), history: [], active: { cond: 'kneeOA', startedAt: now - 3 * D, phase: 0, phaseStartedAt: now - 3 * D, injured: 'L', painLimit: 3, sessionsPerWeek: 3, doseLevel: 'standard', rangeCautious: true, checkins: [{ at: now - D, during: 2, after: 1, nextMorning: 1 }], tests: [], strength: [], psfs: [{ at: now - 2 * D, score: 4 }], kneeTests: [], notes: [], ...x } }; window.__shred.persist?.(); window.__shred.tab('rehab'); }, extra);
async function part(b, w, h) {
  const { c, p, errs } = await open(b, w, h), at = `${w}×${h}`;
  for (const t of TABS) { await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(350); const ask = t === 'food' ? ['[data-dock=chat]', '[data-dock=search]'] : ['#askOpen', '#askMic']; check(`${at} ${t}: Ask Muhammad is in reach`, !(await reach(p, ask[0])) && !(await reach(p, ask[1])), await reach(p, ask[0])); }
  check(`${at}: the last thing on a page clears the bar`, await p.evaluate(() => { scrollTo(0, 1e6); const bar = document.querySelector('.ask-in').getBoundingClientRect().top; return [...document.querySelectorAll('.screen.on > *')].filter(e => e.getClientRects().length).every(e => e.getBoundingClientRect().bottom <= bar + 1); }));
  await p.click('#askOpen'); await p.waitForTimeout(400);
  check(`${at}: one tap opens the chat, with Help now, and the bar steps aside`, await p.isVisible('#chatText') && await p.isVisible('#chatSheet [data-chatgo]') && !(await p.isVisible('#askBar')));
  await p.click('#chatClose'); await p.waitForTimeout(200);
  // Open and close: same place, whole screen, tabs and Ask still there.
  // 1 Jan 2027, deliberate (QK: Nutrition like MacroFactor, js/foodviews.js): settings live under Plan, and Muhammad is the add bar's last button there.
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400); await p.click('[data-fview=plan]'); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector('#foodSettings').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150);
  const y0 = await p.evaluate(() => scrollY); await p.click('#foodSettings > summary'); await p.waitForTimeout(250);
  const box = await p.evaluate(() => { const r = document.querySelector('#foodSettings').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(); });
  check(`${at}: a section opens as a whole page`, box === `0,0,${w},${h}`, box);
  check(`${at}: the Ask bar and tabs stay on an inner page`, !(await reach(p, '[data-dock=chat]')) && !(await reach(p, '.tabs [data-tab=today]')));
  await p.click('#foodTargets > summary'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  check(`${at}: closing the inner one leaves the outer one open`, await p.evaluate(() => !document.querySelector('#foodTargets').open && document.querySelector('#foodSettings').open));
  await p.click('#foodSettings > summary'); await p.waitForTimeout(250); const y1 = await p.evaluate(() => scrollY);
  check(`${at}: the cross goes back to the same place`, Math.abs(y1 - y0) <= 2 && !(await p.evaluate(() => document.querySelector('#foodSettings').open)), `${y0} ${y1}`);
  await p.click('#foodSettings > summary'); await p.waitForTimeout(150); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400);
  check(`${at}: tapping the tab closes its inner page and starts at the top`, await p.evaluate(() => !document.querySelector('#foodSettings').open && scrollY === 0));
  await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(500); await p.click('#lgMore > summary'); await p.waitForTimeout(200); await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(300); await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForTimeout(700);
  check(`${at}: a fresh visit never lands on an old inner page`, !(await p.evaluate(() => document.querySelector('#lgMore').open)));
  // Rehab
  await rehab(p); await p.waitForTimeout(700);
  const r = await p.evaluate(() => { const q = s => document.querySelector(s), top = s => q(s)?.getBoundingClientRect().top ?? 1e9; return { h: document.documentElement.scrollHeight / innerHeight, week: top('#rpWeek') < top('#rsStart') && q('#rehabActive').firstElementChild.id === 'rehabSession', done: document.querySelectorAll('#rpWeek .done').length, stop: !!q('#sessionStop')?.getClientRects().length, help: !!q('#irHelp')?.getClientRects().length, changed: !!q('#irChanged')?.getClientRects().length, limit: q('#irLimit')?.textContent, open: document.querySelectorAll('#rehab details[open]').length, start: q('#rsStart')?.classList.contains('cta') }; });
  check(`${at} rehab: the week, then the session with Start; Stop, help, Something changed and the pain limit in view of it`, r.week && r.start && r.stop && r.help && r.changed && /3/.test(r.limit || ''), JSON.stringify(r));
  check(`${at} rehab: one day done this week, nothing open, a short page`, r.done === 1 && r.open === 0 && r.h < (h > 800 ? 2.4 : 3.2), JSON.stringify(r));
  await p.click('#rpExercises > summary'); await p.waitForTimeout(200); await p.click('#rpBegin'); await p.waitForTimeout(500);
  check(`${at} rehab: Start on the list opens the session, full screen, with Stop and the pain limit`, await p.isVisible('#rxStop') && await p.evaluate(() => document.querySelector('#rsheet .sheet').getBoundingClientRect().height >= innerHeight - 1 && /3\/10/.test(document.querySelector('.rsess').textContent)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await rehab(p, { paused: { at: 1, reason: 'A safety check stopped the programme.' } }); await p.waitForTimeout(600);
  check(`${at} rehab paused: the notice is first and in view, outside every page, and no Start is offered`, await p.evaluate(() => { const e = document.querySelector('#rehabPaused'); return !!e?.getClientRects().length && !e.closest('details') && !document.querySelector('#rsStart') && !document.querySelector('#rpBegin'); }));
  check(`${at}: no page errors`, !errs.length, errs[0]); await c.close();
}
(async () => { const b = await launch(); try { await Promise.all([part(b, 390, 844), part(b, 375, 667)]); } catch (e) { bad++; console.log('STOPPED', e.message.slice(0, 400)); } finally { await b.close(); } console.log(bad ? `${bad} of ${n} failed` : `${n} checks passed`); process.exit(bad ? 1 : 0); })();
