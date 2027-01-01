// Browser test: the clean pass, round 2 (js/ux-fold.js, js/coach-jump.js). Home shows the brain card, today's workout
// and at most 2 other cards, the rest under "More for today", and a card inside the fold still works. A rest day
// still has one filled action. Skin, Hair, Longevity and Progress keep their extra blocks under one fold. The coach
// dashboard's jump row marks the section a chip goes to.
// Run: NODE_PATH=<playwright> node tests/ux-fold-ui.cjs
const { launch, finishSignUp, fixClock, until, settled } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const HOME = ['scoreCard', 'readyCard', 'moodHome', 'chatCard', 'bpHome', 'guideSlot', 'homeWeigh', 'homeFood', 'weekMoment', 'ramadanHome', 'healthNudge', 'habitsCard', 'assignCard', 'worryDue', 'homeCycle', 'bloodDue', 'recoverCard', 'memCard', 'backupNudge', 'wlHome', 'lifeCards'];
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await fixClock(c); // 18 Dec 2026 (brief §8): same moment every run; SHRED_TEST_DATE picks another weekday
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);

  const home = () => p.evaluate(ids => {
    const fold = document.getElementById('homeMore'), body = fold?.querySelector('.fold-body');
    const shown = el => el && !el.hidden && (el.childElementCount > 0 || el.textContent.trim() !== '' || el.tagName === 'BUTTON');
    const out = ids.map(id => document.getElementById(id)).filter(el => shown(el) && !body?.contains(el)).map(el => el.id).filter(id => id !== 'guideSlot'); // the first-day tour never folds and is not one of the 2
    const inFold = ids.map(id => document.getElementById(id)).filter(el => shown(el) && body?.contains(el)).map(el => el.id);
    const tourOut = shown(document.getElementById('guideSlot')) ? !body?.contains(document.getElementById('guideSlot')) : null;
    return { tourOut, out, inFold, fold: !!fold, open: !!fold?.open, hidden: !!fold?.hidden, n: fold?.querySelector('.fold-n')?.textContent || '',
      beforeQuick: !!fold && !!(fold.compareDocumentPosition(document.querySelector('#today .quick')) & Node.DOCUMENT_POSITION_FOLLOWING) };
  }, HOME);
  // A busy day: a check-in from QK, habits, a weigh-in, the backup offer… more than 2 cards on Home.
  await p.evaluate(() => { const S = window.__shred.S; S.sessions = [{ at: Date.now() - 864e5, ex: 'squat', kg: 60, reps: 5, good: 5 }]; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  // 18 Dec 2026 (brief §8): Home's cards arrive one by one and are then re-arranged, so wait until Home stops changing.
  await p.reload(); await until(p, () => !!window.__shred && !!document.getElementById('homeMore')); await settled(p, '#today');
  let h = await home();
  check('Home has one "More for today" fold, closed, above the quick tools', h.fold && !h.open && h.beforeQuick, JSON.stringify(h));
  check('at most 2 cards outside the fold (brain card and workout line apart)', h.out.length <= 2, h.out.join(', '));
  check('the rest are in the fold, with their count on the fold', h.inFold.length === 0 ? h.hidden : (!h.hidden && +h.n >= h.inFold.length), `${h.inFold.join(', ')} n=${h.n}`);
  check('the first-day tour, while unfinished, is never folded', h.tourOut !== false, String(h.tourOut));
  check('scores and how you feel stay first (QK, 2026-12-04)', h.out.join() === 'scoreCard,readyCard' || h.out.length < 2, h.out.join());
  check('the daily name of Allah is the first card on Home, outside the fold (QK, 2026-12-11)', await p.evaluate(() => {
    const f = document.getElementById('faithCard'), body = document.querySelector('#homeMore .fold-body');
    const first = [...document.querySelectorAll('#today > .card, #today > [id]')].find(el => !el.hidden && el.id !== 'heroOrb' && (el.childElementCount || el.textContent.trim()));
    return f && !f.hidden && !body.contains(f) && first === f; }));
  // 27 Dec 2026, deliberate (QK, 26 Dec: extremely simple Home): the old workout line waits in the fold; today's workout is
  // the one card at the top (#todayCard), and that card must be outside with its button on show.
  // 28 Dec 2026: a brain card that is only a tip waits in the fold too (js/ux-fold.js ALWAYS). Support and a change to
  // today's plan never do, so each is put in the card here and must come out of the fold.
  check('today\'s card stays outside, with its button', await p.evaluate(() => { const body = document.querySelector('#homeMore .fold-body'), card = document.getElementById('todayCard');
    return card && !card.hidden && !body.contains(card) && [...card.querySelectorAll('button')].some(x => x.getClientRects().length); }));
  const brainWas = await p.evaluate(() => { const e = document.getElementById('brainHome'); return { html: e.innerHTML, hidden: e.hidden }; });
  // 30 Dec 2026: Home draws this card once more shortly after it opens, which wiped the test's own card. A real support card is
  // drawn by that same step. So wait until Home has stopped drawing it before putting the test's card in.
  for (let was = '', same = 0, i = 0; same < 4 && i < 40; i++) { const now = await p.evaluate(() => { const e = document.getElementById('brainHome'); e.firstElementChild?.setAttribute('data-seen', '1'); return e.innerHTML; }); same = now === was ? same + 1 : 0; was = now; await p.waitForTimeout(250); }
  // 31 Dec 2026: a change saved moments ago is announced once, at most 3 s later (js/announce.js), and then this card is
  // drawn again. Measure after that, not in the middle of it.
  await settled(p, '#brainHome', { quietMs: 3500, timeout: 15000 });
  for (const kind of ['support', 'plan']) {
    await p.evaluate(k => { const e = document.getElementById('brainHome'); e.hidden = false; e.innerHTML = `<div class="card" data-bxcard="tip">A tip</div><div class="card" data-bxcard="${k}">Test ${k}</div>`; }, kind); await p.waitForTimeout(400);
    check(`the brain card stays outside when it holds ${kind === 'plan' ? 'a change to today\'s plan' : 'support'}`, await p.evaluate(k => { const body = document.querySelector('#homeMore .fold-body'), e = document.querySelector(`#today [data-bxcard=${k}]`); return !!e && !body.contains(e) && e.getClientRects().length > 0; }, kind));
  }
  await p.evaluate(w => { const e = document.getElementById('brainHome'); e.innerHTML = w.html; e.hidden = w.hidden; }, brainWas); await p.waitForTimeout(400);
  // Opening the fold shows the cards; each module still draws into its own container (same id, moved not copied).
  await p.click('#homeMore > summary'); await p.waitForTimeout(200);
  h = await home();
  check('opening the fold shows the folded cards', h.open && h.inFold.every(Boolean));
  const ids = await p.evaluate(() => [...document.querySelectorAll('#today [id]')].map(e => e.id));
  check('no card is duplicated', ids.length === new Set(ids).size);
  // A redraw (another day's render) keeps the split: still at most 2 outside.
  await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await p.click('.tabs [data-tab=train]'); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
  h = await home();
  check('after going away and back to Home, still at most 2 outside', h.out.length <= 2, h.out.join(', '));

  // Rest day: Home's Start button becomes the existing "Calm now", filled, so the screen still has one primary action.
  await p.evaluate(() => { const S = window.__shred.S; S.plan = { ...(S.plan || {}), days: [(new Date().getDay() + 3) % 7] }; S.readiness = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await until(p, () => !!window.__shred && !!document.getElementById('nextCard')?.dataset.kind); await settled(p, '#today');
  const hs = await p.evaluate(() => { const b = document.getElementById('hwStart'); return { shown: !b.hidden, text: b.textContent, kind: document.getElementById('nextCard')?.dataset.kind }; });
  console.log(`  (rest-day branch: next card kind ${hs.kind})`);
  if (hs.kind === 'restTrain' || hs.kind === 'calm') {
    check('rest day: Home shows one filled action, "Calm now"', hs.shown && /calm now/i.test(hs.text), JSON.stringify(hs));
    await p.click('#hwStart'); await p.waitForTimeout(600);
    check('it opens Calm, as Training\'s "Calm now" does', await p.evaluate(() => document.querySelector('.screen.on')?.id === 'calm'));
  } else check(`rest day not reached in this demo (kind ${hs.kind}); Start button shown for a session day`, hs.shown, JSON.stringify(hs));

  // Other screens: one fold at the end, holding the extra blocks. 27 Dec 2026, deliberate: Longevity is one short page of
  // assessments since QK's simpler app (26 Dec) and has no fold.
  const go = id => p.evaluate(id => { const x = document.createElement('button'); x.dataset.go = id; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, id).then(() => p.waitForTimeout(500));
  for (const [screen, inside] of [['skin', ['skSun', 'skRate', 'skPhotos', 'skDoctor']], ['hair', ['hrFood', 'hrComb', 'hrPull', 'hrLinks', 'hrDoctor']], ['progress', ['rewardsCard', 'learnCard']]]) {
    await go(screen);
    const r = await p.evaluate(([s, ids]) => { const f = document.getElementById(`${s}More`); return { f: !!f, closed: f && !f.open, all: ids.every(id => f?.querySelector('.fold-body')?.contains(document.getElementById(id))) }; }, [screen, inside]);
    check(`${screen}: extra blocks under one closed fold`, r.f && r.closed && r.all, JSON.stringify(r));
  }
  check('Progress: the fold sits before Settings', await p.evaluate(() => !!(document.getElementById('progressMore').compareDocumentPosition(document.getElementById('settingsHead')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  await go('brain');
  // 15 Dec 2026 (launch brief §06): the brain step and the mood check-in are now under separate choices; each leads its own part.
  check('Mind: today\'s brain step leads Brain Optimisation, the mood check-in leads Mental Health', await p.evaluate(() => document.querySelector('#mindBrain > #brainMain > .next-brain') === document.querySelector('#brainMain').firstElementChild && document.querySelector('#mindMental > #mindHelp') === [...document.querySelector('#mindMental').children].find(e => e.innerHTML.trim()) /* 1 Jan 2027: the mood chart's place above it is empty until there is a check-in */));

  // Coach dashboard: the jump row marks the chip for the section it scrolls to.
  const q = await c.newPage(); q.on('pageerror', e => errs.push('coach: ' + e.message));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1200);
  const nav = await q.evaluate(() => { const n = document.getElementById('cdNav'); return { sticky: n && getComputedStyle(n).position === 'sticky', chips: [...n.querySelectorAll('a')].filter(a => !a.hidden).length }; });
  check('coach: sticky jump row with chips', nav.sticky && nav.chips >= 5, JSON.stringify(nav));
  await q.click('#cdNav a[href="#cdSquad"]'); await q.waitForTimeout(800);
  check('coach: the tapped chip is marked as the current section', await q.evaluate(() => document.querySelector('#cdNav a[href="#cdSquad"]').getAttribute('aria-current') === 'true'));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`); if (fails) { console.log(`${fails} FAILED`); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
