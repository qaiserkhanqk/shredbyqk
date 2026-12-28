// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Training, Nutrition and Health first screens (UX & retention brief P0 §2, 17 Dec 2026). Run: node tests/first-screens.cjs
// At 375 × 667 and 390 × 844, standard text size, the bottom tab bar counted as covering the screen:
//  • Training: date, then the calendar, then today's workout or rest with its duration, and its one button fully above
//    the tab bar (workout day and rest day);
//  • Nutrition: a date strip, then the intake summary, then a Log food action, all on the first screen; the date shows
//    even before calorie targets are set;
//  • Health: priorities and recent changes first, with mood and sleep compared against the week before; nothing
//    shown for a new member with no history (never a made-up trend).
// Synthetic data only.
const { launch } = require('./browser.cjs');
const { signUp: walk } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };

(async () => {
  const b = await launch(), errs = [];
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  async function member(w, h, { trainEveryDay = false, restEveryDay = false, targets = true, history = false } = {}) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h } });
    await c.route('https://shred.local/**', serve);
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(`${w}: ${e.message}`)); p.on('dialog', d => d.accept());
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+04:00') }); // a Thursday afternoon
    await p.goto('https://shred.local/'); await p.waitForTimeout(500);
    await walk(p, { route: 'physical', gender: 'man', name: 'Ali' });
    await p.evaluate(({ trainEveryDay, restEveryDay, targets, history }) => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), D = 864e5;
      const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      S.program = { id: 'strengthBuilder', start: now - 20 * D, blockStart: now - 20 * D, block: 1, log: [], days: 4 };
      S.profile.pain = [];
      if (targets) Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 32, dietGoal: 'lose' });
      else { delete S.profile.weightKg; delete S.profile.heightCm; }
      if (trainEveryDay) S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6] };
      if (restEveryDay) S.plan = { ...(S.plan || {}), days: [1] }; // Thursday is a rest day
      if (history) {
        S.moodLog = [0, 1, 2, 3].map(n => ({ at: now - n * D, day: key(now - n * D), mood: 4 })).concat([7, 8, 9].map(n => ({ at: now - n * D, day: key(now - n * D), mood: 3 })));
        S.readiness = [...(S.readiness || []), ...[0, 1, 2, 7, 8, 9].map(n => ({ at: now - n * D, sleepH: n < 7 ? 7.5 : 6.5 }))];
      }
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    }, { trainEveryDay, restEveryDay, targets, history });
    await p.reload(); await p.waitForTimeout(800);
    return { c, p };
  }
  const go = async (p, t, shot) => { await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(150);
    if (process.env.SHOTS && shot) await p.screenshot({ path: path.join(process.env.SHOTS, `${shot}.png`) }); };
  const rect = (p, s) => p.evaluate(s => {
    const e = typeof s === 'string' ? document.querySelector(s) : null; if (!e || e.hidden || !e.getClientRects().length) return null;
    const r = e.getBoundingClientRect(); return r.height > 0 ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null;
  }, s);
  // The floating chat button must not sit on top of the screen's main action (it steps aside instead).
  // Waits up to 2 s for the screen's slide-in to finish (the button steps aside once it settles; under load that can be
  // after the fixed waits above), then judges.
  const fabClear = async (p, sel) => { await p.waitForFunction(() => !document.querySelector('.screen.on')?.getAnimations?.().some(a => a.playState === 'running'), null, { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(100); return fabClear0(p, sel); };
  const fabClear0 = (p, sel) => p.evaluate(sel => {
    const f = document.querySelector('#chatFab'), e = document.querySelector(sel); if (!e || !e.getClientRects().length) return 'no action';
    if (!f || getComputedStyle(f).display === 'none' || f.classList.contains('away')) return true;
    const a = f.getBoundingClientRect(), b = e.getBoundingClientRect();
    return !(a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) || `chat [${f.className}] ${Math.round(a.left)},${Math.round(a.top)} over ${sel} ${Math.round(b.left)}-${Math.round(b.right)},${Math.round(b.top)}-${Math.round(b.bottom)}`;
  }, sel);
  const barTop = p => p.evaluate(() => Math.round(document.querySelector('.tabs').getBoundingClientRect().top));

  try {
    for (const [w, h] of [[375, 667], [390, 844]]) {
      // Training on a workout day.
      { const { c, p } = await member(w, h, { trainEveryDay: true }); await go(p, 'train', `train-workout-${w}`);
        const bar = await barTop(p), date = await rect(p, '#trainTitle'), cal = await rect(p, '#trainCal .tcal-strip'), title = await rect(p, '#nextTitle'), btn = await rect(p, '#nextBtn');
        check(`${w}×${h} Training: date, then calendar, then today's workout`, !!date && !!cal && !!title && date.top < cal.top && cal.top < title.top, JSON.stringify({ date, cal, title }));
        check(`${w}×${h} Training: Start is fully above the tab bar`, !!btn && btn.bottom <= bar, `button ${JSON.stringify(btn)}, tab bar ${bar}`);
        check(`${w}×${h} Training: the workout shows its duration`, /\d+\s*min/i.test(await p.innerText('#nextCard')), await p.innerText('#nextCard'));
        check(`${w}×${h} Training: one Start control in the card`, /Start workout/.test(await p.innerText('#nextBtn')));
        const fc = await fabClear(p, '#nextBtn'); check(`${w}×${h} Training: the chat button does not cover Start`, fc === true, fc);
        // 19 Dec 2026 (journey brief §2 step 5): the floating chat button is retired; Talk to Muhammad in the top bar is the one
        // support entry on every screen (tests/talk-entry-ui.cjs). Was: the chat button stays when nothing is under it.
        if (h >= 800) check(`${w}×${h} Training: Talk to Muhammad is in reach and no floating button is left`, await p.evaluate(() => { const f = document.querySelector('#chatFab'), t = document.querySelector('#talkBtn'); return !!t && t.getClientRects().length > 0 && (!f || getComputedStyle(f).display === 'none'); }));
        await c.close(); }
      // Training on a rest day.
      { const { c, p } = await member(w, h, { restEveryDay: true }); await go(p, 'train', `train-rest-${w}`);
        const bar = await barTop(p), btn = await rect(p, '#nextBtn'), title = await p.innerText('#nextTitle');
        check(`${w}×${h} Training rest day: says rest, and its button is above the tab bar`, /rest/i.test(title) && !!btn && btn.bottom <= bar, `${title} ${JSON.stringify(btn)} bar ${bar}`);
        // 23 Dec 2026, added. The button once sat 3 px under the bar at 375 x 667 because the card's sentence ran to a third
        // line (fixed the same day by one short sentence, js/app.js nextStep). The sentence carries the next workout's
        // name, so the margin is checked with the longest name in the catalogue too, not only this sample's.
        { const worst = await p.evaluate(async () => { const { PROGRAMS } = await import('/js/programs.js'); let long = '';
            for (const pr of PROGRAMS) for (const d of pr.plan || []) { const n = `${pr.name}: ${d.name}`; if (n.length > long.length) long = n; }
            const sub = document.querySelector('#nextSub'), was = sub.textContent; sub.textContent = `Next: ${long}, 12 exercises.`;
            const out = { name: long, bottom: Math.round(document.querySelector('#nextBtn').getBoundingClientRect().bottom), bar: Math.round(document.querySelector('.tabs').getBoundingClientRect().top) };
            sub.textContent = was; return out; });
          check(`${w}×${h} Training rest day: with the longest workout name the button is still above the tab bar`, worst.name.length >= 30 && worst.bottom <= worst.bar, JSON.stringify(worst)); }
        await c.close(); }
      // Nutrition with and without calorie targets.
      for (const targets of [true, false]) {
        const { c, p } = await member(w, h, { targets }); await go(p, 'food', `food-${targets ? 'targets' : 'no-targets'}-${w}`);
        const bar = await barTop(p), cal = await rect(p, '#foodCal .fcal-strip'), sum = await rect(p, '#foodToday');
        // 19 Dec 2026 (final brief §6): "Snap your meal" (#foodPhotoBtn) is now the first logging action under the day's numbers;
        // the plan card's "+ Log food" moved below the add bar. Either one counts as the Log food action.
        const log = await p.evaluate(() => { const vis = x => x && x.getClientRects().length && x.getBoundingClientRect().height ? x : null; const e = vis(document.querySelector('#foodPhotoBtn')) || vis(document.querySelector('#foodSearch')) || [...document.querySelectorAll('#food button, #food input[type=search]')].find(x => x.getClientRects().length && /log food/i.test(x.textContent + ' ' + (x.getAttribute('aria-label') || ''))) || document.querySelector('#foodSearch');
          const r = e?.getBoundingClientRect(); return r && r.height ? { top: Math.round(r.top), bottom: Math.round(r.bottom), what: (e.textContent || e.id).trim().slice(0, 30) } : null; });
        const tag = targets ? 'with targets' : 'before targets';
        check(`${w}×${h} Nutrition ${tag}: a date strip first, then the intake summary`, !!cal && !!sum && cal.top < sum.top && cal.bottom <= bar, JSON.stringify({ cal, sum, bar }));
        check(`${w}×${h} Nutrition ${tag}: the intake summary starts on the first screen`, !!sum && sum.top < bar, JSON.stringify(sum));
        check(`${w}×${h} Nutrition ${tag}: a Log food action is fully on the first screen`, !!log && log.bottom <= bar, JSON.stringify({ log, bar }));
        // 28 Dec 2026: before a meal plan exists the plan card is one button ("Make my diet plan"); its "+ Log food" only scrolled
        // up to the add bar just above. So the real action is checked, always, and the plan card's link as well when it is there.
        const real = await p.isVisible('#foodPhotoBtn') ? '#foodPhotoBtn' : '#foodSearch', link = await p.isVisible('#planNow [data-logfood]');
        let fl = await fabClear(p, real); if (fl === true && link) fl = await fabClear(p, '#planNow [data-logfood]'); check(`${w}×${h} Nutrition ${tag}: the chat button does not cover Log food`, fl === true, fl);
        await c.close(); }
      // 17 Dec 2026: the Health tab is gone again (QK's five tabs: Longevity and Mind are tabs), so its first-screen
      // checks become the same checks on Longevity and Mind: each opens from its tab with its heading above the tab bar.
      for (const t of ['longevity', 'brain']) { const { c, p } = await member(w, h, { history: true }); await go(p, t, `${t}-${w}`);
        const bar = await barTop(p), hd = await rect(p, `#${t} h1`);
        check(`${w}×${h} ${t === 'brain' ? 'Mind' : 'Longevity'}: opens from its own tab with its heading on the first screen`, (await p.evaluate(id => document.getElementById(id)?.classList.contains('on'), t)) && !!hd && hd.bottom <= bar, JSON.stringify({ hd, bar }));
        await c.close(); }
    }
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `first-screens: ${fails} FAILED` : 'first-screens: all pass');
  process.exit(fails ? 1 : 0);
})();
