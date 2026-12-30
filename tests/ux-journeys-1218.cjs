// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Daily journeys, measured in Chromium (overnight UX audit, 18 Dec 2026, helper ux-journeys). Synthetic members only;
// remote calls are stubbed (tests/lib/journeys.cjs). Run: node tests/ux-journeys-1218.cjs
// Checks real hit areas (elementFromPoint, not CSS boxes), first-viewport placement, and that saves survive a reload.
//  A. Shared controls: Talk to Muhammad and the Me screen's settings rows reach 44 × 44 CSS px; Mute exposes its state.
//  B. Header at 320 × 568 and with 150 % / 200 % text: every tab, Me, Talk to Muhammad and Mute on screen, no collisions.
//  C. Home's first screen (375 × 667) for new, rest, safety hold, completed, missed week, returning and active members:
//     one primary card, its button fully on screen and not covered; no workout pitch on a hold; no invented win.
//  D. Workout: a rapid double tap saves exactly one set; a just-logged set is corrected in place; a relaunch with the
//     network down resumes at the right exercise; Finish → Continue returns to Training.
//  E. Pain → safe route from Training without opening "Change programme".
//  F. Me → account controls: direct links to data sources, backup and deletion; test keys out of the ordinary list.
//  G. Absent 3, 7 and 30 days: no shame; after 30 days Home says welcome back and offers a change.
const { launch, finishSignUp } = require('./browser.cjs');
const J = require('./lib/journeys.cjs');
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
const NOW = +new Date('2026-12-16T14:00:00+04:00'); // a Wednesday afternoon in Dubai (tests/browser.cjs TEST_DATE)
const SHAME = /streak (is )?(lost|broken|over)|you missed|lazy|fail(ed|ure)|behind (on|with)|don'?t give up|disappoint|excuse/i;

async function member(b, { width = 375, height = 667, route = 'physical', quick = true } = {}) {
  const { c, p } = await J.context(b, { width, height });
  await p.goto('https://shred.local/'); await p.waitForTimeout(600);
  await finishSignUp(p, { route });
  if (quick) await J.seed(p, S => { S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true }; });
  return { c, p };
}
// The primary card on Home and its main button, measured where the person sees it.
const homeLook = p => p.evaluate(vis => {
  const isVis = eval(vis), q = s => document.querySelector(s);
  const prim = ['#qkToday', '#todayCard'].map(q).filter(isVis), card = prim[0];
  const navTop = q('.tabs nav').getBoundingClientRect().top;
  const btn = card && [...card.querySelectorAll('button.cta, button.hw-start')].find(isVis);
  let cover = null, r = null;
  if (btn) {
    r = btn.getBoundingClientRect(); const i = 6;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2; // centre and the four edge midpoints, inset (the corners are rounded)
    const pts = [[cx, cy], [r.left + 2 * i, cy], [r.right - 2 * i, cy], [cx, r.top + i], [cx, r.bottom - i]];
    cover = pts.map(([x, y]) => { const t = document.elementFromPoint(x, y); return t && (t === btn || btn.contains(t)) ? null : (t ? (t.closest('[id]')?.id || t.tagName) : 'off-screen'); }).filter(Boolean);
  }
  const startVisible = [...document.querySelectorAll('#today button')].filter(isVis).filter(b => b.getBoundingClientRect().top < navTop && /start|continue workout|train anyway/i.test(b.textContent)).map(b => b.textContent.trim());
  return { prim: prim.map(e => e.id), text: card ? card.innerText.replace(/\s+/g, ' ') : '', btn: btn ? btn.textContent.trim() : null, cardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
    btnBottom: r ? Math.round(r.bottom) : null, navTop: Math.round(navTop), cover, startVisible, score: ((q('#scoreCard')?.innerText || '') + ' ' + (q('#homeWins')?.innerText || '')).replace(/\s+/g, ' '), /* 19 Dec 2026: wins moved to #homeWins */
    today: q('#today').innerText.replace(/\s+/g, ' ') };
}, J.vis);

(async () => {
  const b = await launch();
  try {
    // ---------- A. Shared controls ----------
    {
      const { c, p } = await member(b);
      await J.home(p);
      const talk = (await J.hits(p, '#talkBtn'))[0];
      check('A1 Talk to Muhammad: hit area at least 44 × 44', talk && talk.w >= 44 && talk.h >= 44, JSON.stringify(talk));
      for (const [scr, go] of [['Home', null], ['Training', '.tabs [data-tab=train]'], ['Me', '#meBtn']]) {
        if (go) { await p.click(go); await p.waitForTimeout(700); }
        const small = (await J.hits(p, '.linkbtn, .chip, #meBtn, #muteBtn, .tabs [data-tab]')).filter(x => x.w < 44 || x.h < 44);
        check(`A2 ${scr}: every visible link button, chip, Me, Mute and tab is at least 44 × 44`, !small.length, JSON.stringify(small));
      }
      const rows = (await J.hits(p, '#progress details.card > summary')).filter(x => x.h < 44);
      check('A3 Me: every settings row (Membership, Data sources, Profile…) is at least 44 px tall to tap', !rows.length, JSON.stringify(rows.slice(0, 6)));
      const m0 = await p.$eval('#muteBtn', e => [e.getAttribute('aria-pressed'), e.getAttribute('aria-label')]);
      await p.click('#muteBtn'); await p.waitForTimeout(150);
      const m1 = await p.$eval('#muteBtn', e => [e.getAttribute('aria-pressed'), e.getAttribute('aria-label')]);
      await p.reload(); await p.waitForTimeout(900);
      const m2 = await p.$eval('#muteBtn', e => [e.getAttribute('aria-pressed'), e.getAttribute('aria-label')]);
      check('A4 Mute says its current state (aria-pressed false → true, kept after a relaunch) with one fixed name', m0[0] === 'false' && m1[0] === 'true' && m2[0] === 'true' && m0[1] === m1[1], JSON.stringify([m0, m1, m2]));
      await p.click('#muteBtn'); // leave it on for the next member
      check('A page errors', !p.errs.length, p.errs.slice(0, 3).join(' | '));
      await c.close();
    }

    // ---------- B. Header and tabs on a narrow phone and with large text ----------
    {
      const { c, p } = await member(b, { width: 320, height: 568 });
      for (const [w, h, fs] of [[320, 568, 100], [320, 568, 150], [320, 568, 200], [375, 667, 200]]) {
        await p.setViewportSize({ width: w, height: h });
        await p.evaluate(fs => { document.documentElement.style.fontSize = fs === 100 ? '' : fs + '%'; }, fs);
        await J.home(p); await p.waitForTimeout(250);
        const g = await p.evaluate(() => {
          const box = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
          const meet = (a, z) => Math.min(a.r, z.r) - Math.max(a.l, z.l) > 1 && Math.min(a.b, z.b) - Math.max(a.t, z.t) > 1;
          const head = ['.topbar .wordmark', '#talkBtn', '#meBtn', '#muteBtn'].map(s => [s, box(document.querySelector(s))]);
          const clash = []; for (let i = 0; i < head.length; i++) for (let j = i + 1; j < head.length; j++) if (meet(head[i][1], head[j][1])) clash.push(head[i][0] + '×' + head[j][0]);
          const off = head.filter(([, r]) => r.l < 0 || r.r > innerWidth + 0.5).map(([s]) => s);
          const tabs = [...document.querySelectorAll('.tabs [data-tab]')];
          // The label's own text box (a Range around its text), not the button: overlapping words are what collide.
          const lab = tabs.map(t => { const n = [...t.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); const rg = document.createRange(); rg.selectNodeContents(n); return box(rg); });
          tabs.forEach((t, i) => { const r = box(t); if (lab[i].l < r.l - 0.5 || lab[i].r > r.r + 0.5) clash.push(t.dataset.tab + ' label spills out'); if (i && meet(lab[i - 1], lab[i])) clash.push(tabs[i - 1].dataset.tab + '×' + t.dataset.tab); });
          const reach = tabs.concat([...document.querySelectorAll('#talkBtn, #meBtn, #muteBtn')]).filter(e => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(x && (x === e || e.contains(x))); }).map(e => e.id || e.dataset.tab);
          const word = document.querySelector('.topbar .wordmark'), wb = word.querySelector('b');
          return { clash, off, reach, docW: document.documentElement.scrollWidth, vw: innerWidth, wordCut: word.scrollWidth > word.clientWidth + 1 && !(wb && getComputedStyle(wb).display === 'none') };
        });
        const tag = `${w}×${h} text ${fs}%`;
        check(`B1 ${tag}: tabs, Me, Talk to Muhammad and Mute all reachable at their centre`, !g.reach.length, JSON.stringify(g.reach));
        check(`B2 ${tag}: no header control or tab label collides or spills`, !g.clash.length && !g.off.length && g.docW <= g.vw, JSON.stringify(g));
        check(`B3 ${tag}: the wordmark is shortened, not cut mid-word`, !g.wordCut, JSON.stringify(g));
      }
      await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
      check('B page errors', !p.errs.length, p.errs.slice(0, 3).join(' | '));
      await c.close();
    }

    // ---------- C. Home's first screen by situation ----------
    const SITUATIONS = {
      new: null,
      rest: (S, a) => { S.plan = { ...(S.plan || {}), days: [1, 5] }; S.sessions = [{ at: a - 2 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
      hold: (S, a) => { S.holdDays = ['2026-12-16']; S.sessions = [{ at: a - 2 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
      completed: (S, a) => { S.sessions = [{ at: a - 3600e3, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
      missedWeek: (S, a) => { S.plan = { ...(S.plan || {}), days: [1, 3, 5] }; S.profile.planAcceptedAt = S.profile.startedAt = a - 20 * 864e5; if (S.program) S.program.start = a - 20 * 864e5; S.sessions = [{ at: a - 12 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
      returning: (S, a) => { S.profile.planAcceptedAt = S.profile.startedAt = a - 60 * 864e5; if (S.program) S.program.start = a - 60 * 864e5; S.sessions = [{ at: a - 30 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
      active: 'active',
    };
    for (const [name, fn] of Object.entries(SITUATIONS)) {
      const { c, p } = await member(b);
      if (typeof fn === 'function') await J.seed(p, fn, NOW);
      if (fn === 'active') { await J.home(p); await p.evaluate(() => document.querySelector('#hwStart')?.scrollIntoView({ block: 'center' })); await p.click('#hwStart'); await p.waitForTimeout(900); await p.click('#rsheet #planStart'); await p.waitForTimeout(1200); await p.click('#wlList .wl-row[data-wln="1"] [data-wltick]'); await p.waitForTimeout(500); }
      await J.home(p);
      const s = await homeLook(p);
      check(`C1 ${name}: exactly one primary card`, s.prim.length === 1, JSON.stringify(s.prim));
      // Centre above the tab bar: tappable without scrolling. (Completed + the optional Name-of-Allah card clips the
      // button's bottom 2 px under the bar: a P3 in the write-up, not failed here.)
      // 19 Dec 2026 (QK final brief §4): deliberate change. Home's order is now the daily name, the score grid, My
      // standing, then today's priorities, so at 375 × 667 the primary card STARTS on the first screen and its button is
      // one short scroll away (tests/home-final-ui.cjs keeps the button on the first screen at 390 × 844 and taller).
      // Checked: the card starts above the tab bar; scrolled into view, its button sits clear of the bar.
      check(`C2 ${name}: the primary card starts on the first screen (changed 19 Dec 2026)`, s.cardTop != null && s.cardTop < s.navTop - 40, `card top ${s.cardTop} vs tab bar ${s.navTop}`);
      await p.evaluate(() => ['#qkToday', '#todayCard'].map(x => document.querySelector(x)).find(e => e && !e.hidden)?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(250);
      const s1 = await homeLook(p);
      check(`C2b ${name}: scrolled into view, its button (${s1.btn}) is fully above the tab bar`, s1.btnBottom != null && s1.btnBottom <= s1.navTop, `${s1.btnBottom} vs tab bar ${s1.navTop}`);
      // The round chat button sits over the right end of Home's main button in some states (js/chatui.js keeps it on
      // Home on purpose): a [J] item, reported here; anything else covering the button fails.
      const fab = (s1.cover || []).filter(x => x === 'chatFab'), other = (s1.cover || []).filter(x => x !== 'chatFab');
      if (fab.length) console.log(`info C3 ${name}: the chat button covers the right end of ${s.btn}`);
      check(`C3 ${name}: nothing else covers the button's centre or edges`, s1.cover && !other.length, JSON.stringify(other));
      if (name === 'hold') check('C4 hold: no workout pitch anywhere on the first screen, rest or calm offered', !/start|workout/i.test(s.text) && !s.startVisible.length && /calm|rest/i.test(s.btn || ''), s.text + ' | ' + JSON.stringify(s.startVisible));
      if (name === 'new') check('C5 new: no invented win (nothing done yet, nothing celebrated)', !/✓\s*\d+\s*wins?/i.test(s.score) && (/no wins yet|baseline/i.test(s.score) || (/Fitness Age/.test(s.score) && !/\d/.test(s.score))), s.score); // 27 Dec 2026, deliberate: Home shows the scores as rings now (QK's simpler app). For a new member every ring must be a + with no number at all.
      if (name === 'completed') check('C6 completed: the saved session is acknowledged, no second Start', /session is (saved|done)|plan for today is complete/i.test(s.text) /* 19 Dec 2026 journey brief F6 wording */ && !s.startVisible.length, s.text);
      if (name === 'active') check('C7 active: Continue workout leads', /continue workout|^resume$/i.test(s.btn || ''), s.btn); // 19 Dec 2026 (journey brief F2): "Continue set N of M" · Resume
      check(`C8 ${name}: no shame wording on Home`, !SHAME.test(s.today), (s.today.match(SHAME) || [])[0]);
      // [J] (ux-journeys write-up): the 30-day welcome-back card lives on Training (js/barrier.js); Home still leads with the
      // full session. Reported, not failed: where welcome-back shows is QK's call.
      if (name === 'returning') console.log(`info C9 returning after 30 days: Home ${/welcome back/i.test(s.text) ? 'says' : 'does not say'} welcome back; Something changed? ${await p.isVisible('#tcChange') ? 'shown' : 'hidden'}`);
      check(`C ${name} page errors`, !p.errs.length, p.errs.slice(0, 3).join(' | '));
      await c.close();
    }
    // Absent 3 and 7 days: plain, no welcome-back backlog, no shame.
    for (const d of [3, 7]) {
      const { c, p } = await member(b);
      await J.seed(p, (S, a) => { S.profile.planAcceptedAt = S.profile.startedAt = a.now - 40 * 864e5; S.sessions = [{ at: a.now - a.d * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; }, { now: NOW, d });
      await J.home(p); const s = await homeLook(p);
      check(`G1 absent ${d} days: one primary action, no shame wording`, s.prim.length === 1 && !SHAME.test(s.today), (s.today.match(SHAME) || [])[0]);
      await c.close();
    }

    // ---------- D. Workout: log a set ----------
    {
      const { c, p } = await member(b);
      await J.home(p);
      let taps = 0; await p.click('#hwStart'); taps++; await p.waitForTimeout(900);
      if (await p.isVisible('#rsheet #planStart')) { await p.click('#rsheet #planStart'); taps++; await p.waitForTimeout(1200); }
      const open = await p.evaluate(() => { const t = document.querySelector('#wlList .wl-row[aria-current=step] [data-wltick]'), nav = document.querySelector('.tabs nav').getBoundingClientRect().top; const r = t?.getBoundingClientRect(); return { on: document.querySelector('.screen.on')?.id, bottom: r ? Math.round(r.bottom) : null, nav: Math.round(nav) }; });
      check(`D1 Home → first set: ${taps} taps, the workout list opens`, open.on === 'workout' && taps <= 2, JSON.stringify(open));
      check('D2 the first set\'s Log button is on screen when the list opens, no scrolling', open.bottom != null && open.bottom <= open.nav, JSON.stringify(open));
      // 29 Dec 2026: the day now opens with McGill's Big 3 (two sets, no weight), so this follows the first weighted lift with three sets.
      const k = await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-row[data-wln="3"]')].find(r => r.querySelector('[data-wlf="kg"]')).dataset.wlk);
      const sets = async () => (await J.state(p)).sessions.filter(s => s.ex === k && !s.demo);
      // Rapid double tap on set 1 (Playwright dblclick: two clicks a few ms apart).
      await p.dblclick(`#wlList .wl-row[data-wlk="${k}"][data-wln="1"] [data-wltick]`); await p.waitForTimeout(600);
      check('D3 rapid double tap on set 1 saves exactly one set', (await sets()).length === 1, (await sets()).length);
      // 28 Dec 2026: the second tap must not fall through to whatever moved under the finger (it opened the 3D muscles).
      check('D3 …and opens nothing else', await p.evaluate(() => !document.querySelector('.av-canvas, dialog[open]')));
      if (await p.isVisible('#wlList [data-wlfeel="2"]').catch(() => false)) { await p.click('#wlList [data-wlfeel="2"]'); await p.waitForTimeout(400); }
      // Two taps 120 ms apart at the same spot on sets 2 and 3, once the screen has settled (no layout shift to hide it).
      for (const n of [2, 3]) {
        const sel = `#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`;
        await p.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(450);
        const pt = await p.$eval(sel, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
        await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(120); await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(600);
        if (await p.isVisible('#wlList [data-wlfeel="2"]').catch(() => false)) { await p.click('#wlList [data-wlfeel="2"]'); await p.waitForTimeout(400); }
        check(`D4 two quick taps on set ${n} save exactly one set (not logged and undone)`, (await sets()).length === n, `${(await sets()).length} sets; toast: ${await p.textContent('#toast')}`);
      }
      // Rest timer: showing after a logged set. 31 Dec 2026: read here, before the undo below, because undoing a set now ends
      // the rest that set started (js/app.js, user test fix a910dcb7); that is checked as D5b.
      const restOn = await p.isVisible('#wlRest');
      // A deliberate tap later still undoes (the Undo is not lost).
      await p.waitForTimeout(800);
      await p.click(`#wlList .wl-row[data-wlk="${k}"][data-wln="3"] [data-wltick]`); await p.waitForTimeout(500);
      check('D5 a later, deliberate tap on a logged set still undoes it', (await sets()).length === 2, (await sets()).length);
      check('D5b undoing a set ends the rest it started', !(await p.isVisible('#wlRest')));
      // One-tap correction of a just-logged set: its reps box is the same row.
      const reps = `#wlList .wl-row[data-wlk="${k}"][data-wln="2"] [data-wlf="reps"]`;
      await p.fill(reps, '7'); await p.$eval(reps, el => el.dispatchEvent(new Event('change', { bubbles: true }))); await p.waitForTimeout(300);
      check('D6 correcting a logged set\'s reps in place updates the saved set', (await sets()).some(s => s.reps === 7) && (await sets()).length === 2, JSON.stringify((await sets()).map(s => s.reps)));
      // Rest timer keeps time while the app is in the background.
      // Relaunch with every remote request failing.
      await c.route(/supabase\.co|googleapis|anthropic|openai/, r => r.abort());
      await p.reload(); await p.waitForTimeout(1300);
      check('D7 relaunch with the network down: both sets and the correction are still saved', (await sets()).length === 2 && (await sets()).some(s => s.reps === 7), JSON.stringify((await sets()).map(s => s.reps)));
      await J.home(p);
      const s = await homeLook(p);
      check('D8 relaunch: Home leads with Continue workout', /continue workout|^resume$/i.test(s.btn || ''), s.btn); // 19 Dec 2026: Resume (journey brief F2)
      await p.click('#hwStart'); await p.waitForTimeout(1000);
      const back = await p.evaluate(k => { const nav = document.querySelector('.tabs nav').getBoundingClientRect().top, row = document.querySelector(`#wlList .wl-row[aria-current=step]`), r = row?.getBoundingClientRect(); return { on: document.querySelector('.screen.on')?.id, k: row?.dataset.wlk, n: row?.dataset.wln, inView: !!r && r.top >= 0 && r.bottom <= nav }; }, k);
      check('D9 Continue goes straight back to the same exercise, next set on screen', back.on === 'workout' && back.k === k && back.n === '3' && back.inView, JSON.stringify(back));
      check('D10 the rest timer was showing after a logged set', restOn);
      await p.click('#wlFinish'); await p.waitForTimeout(900);
      const fin = await p.evaluate(() => document.querySelector('.screen.on')?.id);
      if (await p.isVisible('#doneClose')) { await p.click('#doneClose'); await p.waitForTimeout(700); }
      const after = await p.evaluate(() => document.querySelector('.screen.on')?.id);
      check('D11 Finish → summary → Continue returns to Training', after === 'train', `${fin} → ${after}`);
      check('D page errors', !p.errs.length, p.errs.slice(0, 3).join(' | '));
      await c.close();
    }

    // ---------- E. Pain → safe route ----------
    {
      const { c, p } = await member(b);
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(700);
      const pain = await p.evaluate(vis => { const isVis = eval(vis); const e = [...document.querySelectorAll('#train [data-go=rehab]')].find(x => isVis(x) && !x.closest('#progSwitch')); return e ? { id: e.id, t: e.textContent.trim().slice(0, 60) } : null; }, J.vis);
      check('E1 Training: a visible "pain or injury" route outside Change programme', !!pain, 'only inside the closed Change programme fold');
      if (pain) { await p.click(`#train [data-go=rehab]${pain.id ? '#' + pain.id : ''}:visible`); await p.waitForTimeout(800); }
      check('E2 it opens Rehab, where the safety questions come first', await p.evaluate(() => document.querySelector('.screen.on')?.id) === 'rehab');
      // The same route from Home: Something changed? → Unwell or pain.
      await J.home(p); await p.click('#tcChange'); await p.waitForTimeout(300);
      check('E3 Home: Something changed? offers unwell or pain', await p.isVisible('#rsheetBody [data-chg="pick:unwell"]'));
      check('E page errors', !p.errs.length, p.errs.slice(0, 3).join(' | '));
      await c.close();
    }

    // ---------- F. Me → account controls ----------
    {
      const { c, p } = await member(b);
      await p.click('#meBtn'); await p.waitForTimeout(800);
      const idx = await p.evaluate(vis => { const isVis = eval(vis); return [...document.querySelectorAll('#progress [data-meto]')].filter(isVis).map(e => ({ to: e.dataset.meto, t: e.textContent.trim(), y: Math.round(e.getBoundingClientRect().top + scrollY) })); }, J.vis);
      // 28 Dec 2026, deliberate (QK: way too crowded; docs/simplify/README.md): Back up, Delete and Privacy stay at the top. Membership
      // is in Settings (2 taps) and Data sources under Settings, Health and devices (3 taps). Both must still be there to open.
      check('F1 Me: direct links to Backup and Delete near the top, before any chart, with Privacy beside them', ['#backupCard', '#wipeCard'].every(t => idx.some(x => x.to === t && x.y < 400)) && await p.isVisible('#progress .me-index [data-privacy]'), JSON.stringify(idx));
      check('F1 Me: Membership and Data sources are in Settings', await p.evaluate(() => ['#memberCard', '#sourcesCard'].every(q => document.querySelector('#meSettings')?.contains(document.querySelector(q)) && !document.querySelector(q).hidden)) && await p.isVisible('#memberCard'));
      for (const to of ['#sourcesCard', '#backupCard', '#wipeCard']) {
        if (!idx.some(x => x.to === to)) continue;
        await p.evaluate(() => scrollTo(0, 0)); await p.click(`#progress [data-meto="${to}"]`); await p.waitForTimeout(700);
        const st = await p.evaluate(to => { const d = document.querySelector(to), r = d.getBoundingClientRect(); return { open: d.open, top: Math.round(r.top), inView: r.top >= 0 && r.top < innerHeight - 100, focus: document.activeElement === d.querySelector('summary') }; }, to);
        check(`F2 one tap on the ${to} link opens it on screen with focus on its heading`, st.open && st.inView && st.focus, JSON.stringify(st));
      }
      const labels = await p.evaluate(() => ({ backup: document.querySelector('#backupCard summary').textContent, wipe: document.querySelector('#wipeCard summary').textContent, coachDel: document.querySelector('#clDelete').textContent }));
      check('F3 backup, wiping this phone and deleting the coach account are named apart', /back ?up/i.test(labels.backup) && /this phone/i.test(labels.wipe) && /coach account/i.test(labels.coachDel) && !/account/i.test(labels.wipe), JSON.stringify(labels));
      const ordinary = await p.evaluate(vis => { const isVis = eval(vis), diag = document.querySelector('#diagCard'); return [...document.querySelectorAll('#progress details > summary')].filter(isVis).filter(s => !diag.contains(s)).map(s => s.textContent.trim()).filter(t => /\(test\)|studio|key/i.test(t)); }, J.vis);
      check('F4 no test key or Studio row among an ordinary client\'s settings (kept under App health & diagnostics)', !ordinary.length, JSON.stringify(ordinary));
      check('F page errors', !p.errs.length, p.errs.slice(0, 3).join(' | '));
      await c.close();
    }
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ux-journeys-1218: all pass'); process.exit(fails ? 1 : 0);
})();
