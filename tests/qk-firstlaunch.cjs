// First automated acceptance test from QK's intelligence brief (12 Dec 2026, section 01): no account, no history, offline.
// Clean store; every request outside the app itself is refused (no network, no cloud AI, no wearable).
//   1. The first screen asks "What would you like help with today?" and is usable without a survey.
//   2. Strength + 20 minutes: Home shows an eligible session of 20 minutes or less, a reason that repeats the input,
//      no invented history, no waiting period.
//   3. Change to 10 minutes: Home, the workout list and the saved plan agree before anything else is tapped.
//      Undo puts back 20 minutes without adding a set or a second card.
//   4. Control account: "A quiet break" gives a different first screen (calm, not a workout).
//   5. Remember on vs off: reopening keeps the first choice only when the person said so.
//   6. Typed: "I have 20 minutes before work" sets the time; Roman Urdu "bas 20 minute hain" too.
//   7. Timings: first usable screen, first choice -> updated plan, first choice -> saved (median and slowest of 5).
// Run on any checkout: ROOT=<checkout> NODE_PATH=<playwright> node tests/qk-firstlaunch.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT ? path.resolve(process.env.ROOT) : path.resolve(__dirname, '..'), K = 'shred_qk_v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0; const timings = { firstScreen: [], choiceToPlan: [], choiceToSaved: [] };
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : null; };
async function page(b) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  let outside = 0;
  await c.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host !== 'shred.local') { outside++; (globalThis.OUT ||= []).push(u.host + u.pathname.slice(0, 40)); return r.abort('internetdisconnected'); } // offline: nothing leaves the phone
    let f = u.pathname === '/' ? '/index.html' : u.pathname; f = path.join(ROOT, f);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  return { c, p, errs, outside: () => outside };
}
(async () => {
  const b = await launch();
  const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const text = (p, s) => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), K);
  const tap = async (p, s) => { await p.evaluate(s => document.querySelector(s)?.click(), s); };
  // complete brief 13 Dec 2026, stage 1: Welcome comes first ("Make my plan" / "Sign in" / "Explore first"); the
  // quick question is behind "Explore first", still with no survey. One tap, counted in the first-screen timing.
  const explore = async p => { await p.waitForSelector('#obExplore', { state: 'visible', timeout: 8000 }).catch(() => {}); await p.evaluate(() => { const b = document.querySelector('#obExplore'); if (b && !b.closest('[hidden]')) b.click(); }); };
  const mins = p => p.evaluate(() => +(/About (\d+) min/.exec(document.querySelector('#planMins')?.textContent || '') || [])[1] || null);
  try {
    // ---- 1–3: strength, 20 minutes, then 10, then Undo -------------------------------------------------------
    for (let run = 0; run < 5; run++) {
      const { c, p, errs, outside } = await page(b);
      const t0 = Date.now();
      await p.goto('https://shred.local/'); await explore(p);
      await p.waitForSelector('#qkStart', { state: 'visible', timeout: 8000 }).catch(() => {});
      timings.firstScreen.push(Date.now() - t0);
      const asks = await vis(p, '#qkStart') && /What would you like help with today\?/.test(await text(p, '#qkStart'));
      if (run === 0) check('first screen asks "What would you like help with today?" (no survey first)', asks, (await text(p, '#welcome')).slice(0, 200));
      if (!asks) { await c.close(); if (run === 0) { check('…(remaining checks need the question)', false); } break; }
      if (run === 0) check('…with Skip and a "remember on this phone" switch, remember off by default', await vis(p, '#qkStartSkip') && (await p.evaluate(() => document.querySelector('#qkRemember')?.checked === false)));
      if (run === 0 || run === 3) await p.evaluate(() => { const r = document.querySelector('#qkRemember'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
      await tap(p, '#qkStart [data-qs-intent=strength]');
      const t1 = Date.now();
      await tap(p, '#qkStart [data-qs-min="20"]');
      // 19 Dec 2026 (journey brief, Home fixture F1): the card now reads "20-minute strength session"; the reason ("you said you
      // have 20 minutes") stays under Why this?, and the minutes sit behind Change. Same facts, shorter card.
      await p.waitForFunction(() => /20[- ]minute/.test(document.querySelector('#qkToday')?.innerText || ''), null, { timeout: 5000 }).catch(() => {});
      timings.choiceToPlan.push(Date.now() - t1);
      await p.waitForFunction(k => JSON.parse(localStorage.getItem(k) || '{}')?.timeCap?.mins === 20, K, { timeout: 5000 }).catch(() => {});
      timings.choiceToSaved.push(Date.now() - t1);
      if (run) { await c.close(); continue; }
      const card = await text(p, '#qkToday');
      check('strength + 20: Home shows the sign-up is not needed first (welcome closed, Home open)', !(await vis(p, '#welcome')) && await vis(p, '#qkToday'), card);
      check('…the reason repeats what she said ("20 minutes")', /20 minutes/.test(await p.evaluate(() => document.querySelector('#qkToday')?.textContent || '')), card);
      check('…no invented history (no "last time", no logged sessions)', !/last time|last session|you usually/i.test(card) && !((await S(p))?.sessions || []).some(x => !x.demo));
      await p.evaluate(() => document.querySelector('.tabs [data-tab=train]')?.click()); await p.waitForTimeout(400);
      const m20 = await mins(p);
      check('…the workout itself fits: 20 minutes or less on Training', m20 != null && m20 <= 20, m20);
      await p.evaluate(() => document.querySelector('.tabs [data-tab=today]')?.click()); await p.waitForTimeout(200);
      const n0 = await p.evaluate(() => document.querySelectorAll('#qkToday').length);
      await tap(p, '#qkToday [data-qk-change]'); await p.waitForTimeout(100); // 19 Dec 2026: the minutes are behind Change
      await tap(p, '#qkToday [data-qk-min="10"]'); await p.waitForTimeout(150);
      const c10 = await text(p, '#qkToday'), s10 = await S(p);
      await p.evaluate(() => document.querySelector('.tabs [data-tab=train]')?.click()); await p.waitForTimeout(400);
      const m10 = await mins(p);
      check('change to 10: Home card, saved plan and workout length agree (fits, or says the shortest safe version and offers a 10-minute alternative)', /10 minutes/.test(c10) && s10?.timeCap?.mins === 10 && m10 != null && (m10 <= 10 || (new RegExp(`about ${m10} min`).test(c10) && /10-minute walk or stretch/.test(c10))), JSON.stringify([c10, s10?.timeCap, m10]));
      await p.evaluate(() => document.querySelector('.tabs [data-tab=today]')?.click()); await p.waitForTimeout(200);
      await tap(p, '#qkToday [data-qk-undo]'); await p.waitForTimeout(150);
      const su = await S(p);
      check('Undo: back to 20 minutes, one card, no sets added', su?.timeCap?.mins === 20 && /20[- ]minute/.test(await text(p, '#qkToday')) && n0 === 1 && (await p.evaluate(() => document.querySelectorAll('#qkToday').length)) === 1 && !(su.sessions || []).some(x => !x.demo));
      // ---- 5a: remember on: reopen offline keeps the choice and the first saved example ----
      await p.reload(); await p.waitForTimeout(1200); await explore(p);
      const sr = await S(p);
      check('remember on: reopened offline, the choice is kept and the first example is saved', /20[- ]minute/.test(await text(p, '#qkToday')) && sr?.prefs?.remember === true && (sr?.firstChoices || []).some(x => x.intent === 'strength' && x.mins === 20 && x.kind === 'stated'), JSON.stringify([sr?.prefs, sr?.firstChoices]));
      // Memory controls: "What you told QK" lists the saved choice; Forget removes it everywhere on this phone.
      await p.evaluate(() => document.querySelector('#meBtn')?.click()); await p.waitForTimeout(500);
      const told = await p.evaluate(() => document.querySelector('#qkTold')?.textContent || 'none');
      const wk = await p.evaluate(() => document.querySelector('#weekReview')?.textContent || 'none');
      check('weekly review: four short lines next to the memory controls, honest about gaps', /Changed/.test(wk) && /Helped/.test(wk) && /Not sure/.test(wk) && /Next/.test(wk) && wk.trim().split(/\s+/).length <= 130, wk);
      check('"What you told QK" shows the saved choice with Forget', /Strength, 20 minutes/.test(told) && await p.evaluate(() => !!document.querySelector('[data-qkforget]')), told);
      await tap(p, '[data-qkforget]'); await p.waitForTimeout(200);
      const sf = await S(p);
      check('Forget: the example is gone from the saved record and today\'s saved choice too', !(sf.firstChoices || []).length && !sf.qkToday, JSON.stringify([sf.firstChoices, sf.qkToday]));
      { const o = globalThis.OUT || [], other = o.filter(x => !/^fonts\.(googleapis|gstatic)\.com/.test(x));
        check('no request except the typeface stylesheet left the phone (no personal data)', other.length === 0, other.join(', '));
        console.log(`note: typeface requests attempted offline: ${o.length - other.length} (fonts.googleapis.com; known gap: self-host the fonts)`); }
      check('no JavaScript errors (strength run)', errs.length === 0, errs.join(' | '));
      await c.close();
    }
    // ---- 4 + 5b: control account, quiet break, remember off ----------------------------------------------------
    {
      const { c, p, errs } = await page(b);
      await p.goto('https://shred.local/'); await p.waitForTimeout(800); await explore(p);
      if (await vis(p, '#qkStart')) {
        await tap(p, '#qkStart [data-qs-intent=quiet]'); await p.waitForTimeout(300);
        const card = await text(p, '#qkToday');
        check('control: "A quiet break" gives a different first screen (calm, no workout)', /quiet|calm|breath/i.test(card) && !/minutes of strength|workout/i.test(card), card);
        const s = await S(p);
        check('remember off: no example saved to the learning record', !(s?.firstChoices || []).length && s?.prefs?.remember !== true, JSON.stringify(s?.firstChoices));
        await p.reload(); await p.waitForTimeout(1200); await explore(p);
        { const t = await text(p, '#qkToday b'); check('remember off: reopened, nothing about the quiet break was kept (neutral, asks again)', !/quiet break:/i.test(t) && /What would you like help with today\?/.test(t), t); }
      } else check('control run needs the question', false);
      check('no JavaScript errors (control run)', errs.length === 0, errs.join(' | '));
      await c.close();
    }
    // ---- 6: typed and Roman Urdu --------------------------------------------------------------------------
    for (const [said, want] of [['I have 20 minutes before work', 20], ['Neend achi nahi hui, bas 20 minute hain', 20], ['only ten minutes today', 10]]) {
      const { c, p } = await page(b);
      await p.goto('https://shred.local/'); await p.waitForTimeout(800); await explore(p);
      if (!(await vis(p, '#qkStartText'))) { check(`typed "${said}"`, false, 'no text box'); await c.close(); continue; }
      await p.fill('#qkStartText', said); await tap(p, '#qkStartGo'); await p.waitForTimeout(300);
      await tap(p, '#qkStart [data-qs-intent=strength]'); await p.waitForTimeout(300);
      const s = await S(p), card = await text(p, '#qkToday');
      check(`typed "${said}": ${want} minutes used at once, and strength after it keeps the time`, s?.timeCap?.mins === want && new RegExp(`${want}[- ]minute`).test(card), JSON.stringify([s?.timeCap, card]));
      await c.close();
    }
  } catch (e) { check('run completed', false, e.message); }
  await b.close();
  const fmt = a => a.length ? `median ${pct(a, 0.5)} ms, slowest ${Math.max(...a)} ms (n=${a.length})` : 'not measured';
  console.log(`timings: first usable screen ${fmt(timings.firstScreen)}; first choice -> updated plan ${fmt(timings.choiceToPlan)}; first choice -> saved ${fmt(timings.choiceToSaved)}`);
  console.log(fails ? `qk-firstlaunch: ${fails} of ${count} FAILED` : `qk-firstlaunch: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();
