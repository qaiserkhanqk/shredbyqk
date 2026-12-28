// Home's first screen around one decision (UX & retention brief P0 §2, 16 Dec 2026). Run: node tests/home-first-screen.cjs
// Checks, at 375 × 667 and 390 × 844 with standard text size:
//  • exactly one primary "what now" card (quick-start card OR Today card, never both with two Start buttons);
//  • the first-day tour and any setup question sit BELOW the primary action, never above it;
//  • the primary button is on the first screen without scrolling;
//  • the action carries a short reason; the score card shows even with no data and never shows 0 for unknown;
//  • at most one compact secondary update outside "More for today".
const { launch, finishSignUp } = require('./browser.cjs');
const { signUp: walk } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const SECONDARY = ['moodHome', 'chatCard', 'bpHome', 'readyCard', 'homeWeigh', 'weekMoment', 'homeFood', 'ramadanHome', 'healthNudge', 'habitsCard', 'assignCard', 'worryDue', 'bloodDue', 'recoverCard', 'memCard', 'backupNudge', 'wlHome', 'lifeCards'];

(async () => {
  const b = await launch(), errs = [];
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  async function page(width, height, hour) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width, height } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(h => { Date.prototype.getHours = function () { return h; }; }, hour);
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    return { c, p };
  }
  const look = (p, SEC) => p.evaluate(SEC => {
    const q = s => document.querySelector(s);
    const vis = el => !!el && !el.hidden && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0 && !el.closest('details:not([open]) > :not(summary)');
    const before = (a, b) => !!(a.compareDocumentPosition(b) & 4); // b follows a
    const qk = q('#qkToday'), tc = q('#todayCard'), primaries = [qk, tc].filter(vis);
    const prim = primaries[0] || null;
    const btn = prim && [...prim.querySelectorAll('button.cta, button.hw-start')].find(vis);
    const above = ['#guideSlot', '#laterQ', '#weekMoment', '#readyCard', '#qkToday'].map(s => q(s)).filter(el => vis(el) && el !== prim && prim && before(el, prim)).map(el => el.id);
    const fold = q('#homeMore') || q('details.fold-more');
    const sec = SEC.map(id => q('#' + id)).filter(el => vis(el) && !(fold && fold.contains(el))).map(el => el.id);
    return {
      primaries: primaries.map(e => e.id), above, primTop: prim ? Math.round(prim.getBoundingClientRect().top + scrollY) : null, btnBottom: btn ? Math.round(btn.getBoundingClientRect().bottom + scrollY) : null,
      btnText: btn?.textContent.trim() || null, why: (q('#tcWhy')?.textContent || '').trim(), whyShown: vis(q('#tcWhy')) || /rest day/i.test(q('#tcEyebrow')?.textContent || ''), rest: q('#tcLine')?.textContent.trim() || '', // 27 Dec 2026: on a rest day the heading and line already say it, so it is not said twice
     
      score: (q('#scoreCard')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160), scoreShown: vis(q('#scoreCard')), sec,
    };
  }, SEC);

  try {
    for (const [w, h] of [[375, 667], [390, 844]]) {
      // A. New member, full sign-up, morning (first-day tour on): one primary action, nothing stacked above it.
      {
        const { c, p } = await page(w, h, 9);
        await walk(p, { route: 'physical', gender: 'man', name: 'Ali' });
        await p.evaluate(() => scrollTo(0, 0)); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(600); await p.evaluate(() => scrollTo(0, 0));
        const s = await look(p, SECONDARY);
        check(`${w}×${h} new member: exactly one primary card`, s.primaries.length === 1, JSON.stringify(s.primaries));
        check(`${w}×${h} new member: no tour, question or report above the primary action`, s.above.length === 0, JSON.stringify(s.above));
        // 19 Dec 2026 (QK final brief §4): deliberate change. Home is now daily name → score grid → My standing → today's
        // priorities. At 390 × 844 the primary button stays on the first screen; at 375 × 667 its card starts there and
        // the button is one short scroll away.
        if (h >= 800) check(`${w}×${h} new member: the primary button is on the first screen`, s.btnBottom != null && s.btnBottom <= h - 56, `${s.btnText} bottom ${s.btnBottom}`); // 56: tab bar
        else check(`${w}×${h} new member: the primary card starts on the first screen (changed 19 Dec 2026)`, s.primTop != null && s.primTop <= h - 96, `${s.btnText} card top ${s.primTop}`);
        check(`${w}×${h} new member: the action says why`, s.whyShown && (s.why.length > 5 || s.rest.length > 5), s.why);
        check(`${w}×${h} new member: every score is on Home, "+" for unknown, never a 0`, s.scoreShown && ['Fitness Age', 'Biological Age', 'Metabolic', 'Recovery', 'Sleep', 'Nutrition', 'Workout', 'Brain'].every(x => s.score.includes(x)) && !/\b0\b/.test(s.score), s.score); // 26 Dec 2026, deliberate (QK: all scores on the home page)
        check(`${w}×${h} new member: at most one secondary update outside "More for today"`, s.sec.length <= 1, JSON.stringify(s.sec));
        await c.close();
      }
      // B. Quick-start member before full setup, with a saved setup question and last week's report waiting.
      {
        const { c, p } = await page(w, h, 15);
        await walk(p, { route: 'physical', gender: 'woman', name: 'Sara' });
        await p.evaluate(() => {
          const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k));
          S.profile.quickStart = Date.now(); delete S.profile.fullSetup; S.qkToday = null;
          localStorage.setItem(k, JSON.stringify(S));
        });
        await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => scrollTo(0, 0));
        const s = await look(p, SECONDARY);
        check(`${w}×${h} quick start: one primary card, not two Start buttons`, s.primaries.length === 1, JSON.stringify(s.primaries));
        check(`${w}×${h} quick start: nothing stacked above it`, s.above.length === 0, JSON.stringify(s.above));
        check(`${w}×${h} quick start: at most one secondary update outside the fold`, s.sec.length <= 1, JSON.stringify(s.sec));
        await c.close();
      }
    }
    // C. Onboarding (brief: validate every field, the optional email included, BEFORE the plan is committed).
    {
      const { c, p } = await page(390, 844, 10);
      await walk(p, { route: 'physical', gender: 'man', name: 'Omar', finish: false });
      await p.evaluate(() => { const d = document.querySelector('#obMoreWrap'); if (d) d.open = true; }); await p.click('#obExtras summary');
      await p.fill('#welcomeEmail', 'omar@'); await p.click('#obDone'); await p.waitForTimeout(500);
      const st = await p.evaluate(() => { const S = window.__shred.S; /* live state, not only what was saved */ return { program: S.program?.id || null, accepted: S.profile?.planAcceptedAt || null, err: !document.querySelector('#welcomeErr').hidden }; });
      check('onboarding: a mistyped email stops the plan from being committed', st.err && !st.program && !st.accepted, JSON.stringify(st));
      await p.fill('#welcomeEmail', 'omar@example.com'); await p.click('#obDone'); await p.waitForTimeout(800);
      const ok2 = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); return !!S.program?.id && !!S.profile?.planAcceptedAt && S.profile.email === 'omar@example.com'; });
      check('onboarding: fixed email → plan committed once, email kept', ok2);
      await c.close();
    }
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'home-first-screen: all pass'); process.exit(fails ? 1 : 0);
})();
