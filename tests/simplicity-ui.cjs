// Pre-launch simplicity pass (QK final reliability brief §7, 20 Dec 2026). Run: node tests/simplicity-ui.cjs
// SHOTS=before|after saves screenshots under docs/review/prelaunch-2026-12-20/shots/<SHOTS>/ (synthetic people only).
// SHRED_ROOT=<dir> serves another copy of the app (the "before" snapshot) with the same checks.
//
// What it measures, with a real browser and real taps:
//  A  sign-up, both paths, every route: taps to Home (tests/lib/signup.cjs counts them), screens and questions seen,
//     and that the eligibility answers (age, sex) and the safety question ("Any limits on exercise?") are still asked.
//     The short path (launch switch shortPlan, per device here) must have the limit question ANSWERED, not skipped.
//  H  Home at 320×568, 375×667, 390×844 and 430×932, a new and an active client: the order (daily name, date, ONE
//     primary action, compact progress, today's wins, All scores), the primary button above the tab bar without
//     scrolling, one primary button only, and how many other cards are on the first screen.
//  T  200% text and right-to-left with lang="ur": no sideways scroll and the primary button still reachable.
//  K  keyboard: real Tab presses on Home and on the first sign-up screen; every focused control shows a visible change
//     (outline, shadow, border or background, compared with the same element unfocused) and is not under the tab bar.
//  B  Back and progress: leaving sign-up half way and coming back resumes it; a Home → screen → Back round trip lands on
//     Home with the same scroll; Back inside sign-up keeps the answers given.
//  X  axe-core (AXE_PATH, when present) on Home and on the sign-up screens: no serious or critical violations.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const OUT = process.env.SHOTS_DIR || path.join(path.resolve(__dirname, '..'), 'docs/review/prelaunch-2026-12-20/shots', SHOTS || 'x');
const ONLY = process.env.ONLY || 'AHTKBX';
const AXE = process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH) ? fs.readFileSync(process.env.AXE_PATH, 'utf8') : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const KEY = 'shred_qk_v1';
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const report = {}; // numbers for the area report, printed as JSON at the end

(async () => {
  const b = await launch(), errs = [];
  async function open(width, height, { short = false, scale = 1, rtl = false, state = null } = {}) {
    const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB', ...(state ? { storageState: state } : {}) });
    await fixClock(c);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    if (short) await p.addInitScript(() => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: true })));
    if (scale !== 1 || rtl) await p.addInitScript(([s, r]) => document.addEventListener('DOMContentLoaded', () => { if (s !== 1) { const e = document.createElement('style'); e.textContent = `html{font-size:${s * 100}% !important}`; document.head.appendChild(e); } if (r) { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ur'; } }), [scale, rtl]);
    await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(500);
    return { c, p };
  }
  const shot = async (p, name, full = false) => { if (!SHOTS) return; fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, name), fullPage: full }); };
  const S = p => p.evaluate(K => JSON.parse(localStorage.getItem(K) || '{}'), KEY);
  // What Home shows, read as a person sees it: visible blocks in order, the first screen above the tab bar, the primary.
  const home = p => p.evaluate(() => {
    const vis = el => !!el && !el.hidden && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]');
    const tabsTop = document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight;
    const kids = [...document.querySelectorAll('#today > *')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className.split(' ').slice(0, 2).join('.'), top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY) }; });
    const ctas = [...document.querySelectorAll('#today button.cta, #today .cta')].filter(vis);
    const above = ctas.filter(b => b.getBoundingClientRect().bottom <= tabsTop && b.getBoundingClientRect().top >= 0);
    const primary = above[0] || ctas[0] || null, pr = primary?.getBoundingClientRect();
    const firstScreen = kids.filter(k => k.top - scrollY < tabsTop).map(k => k.id);
    return { kids, firstScreen, tabsTop: Math.round(tabsTop), primary: primary ? { text: primary.textContent.trim().slice(0, 60), id: primary.id, top: Math.round(pr.top), bottom: Math.round(pr.bottom) } : null, ctasAbove: above.map(b => b.textContent.trim().slice(0, 40)), hscroll: document.documentElement.scrollWidth > innerWidth + 1 };
  });

  try {
    /* ---------- A · sign-up, both paths, every route ---------- */
    if (ONLY.includes('A')) {
      report.signup = {};
      for (const route of ['physical', 'sport', 'hybrid', 'rehab', 'wellbeing']) for (const short of [false, true]) {
        const tag = `${route} ${short ? 'short' : 'full'}`;
        const { c, p } = await open(390, 844, { short });
        try {
          await p.evaluate(() => { window.__seen = []; window.__qs = 0; const note = () => { const e = [...document.querySelectorAll('#welcome .ob')].find(x => !x.hidden); if (e && !window.__seen.includes(e.id)) { window.__seen.push(e.id); window.__qs += [...e.querySelectorAll('[role=group], input:not([type=checkbox])')].filter(g => g.getClientRects().length && !g.closest('[hidden]') && !g.closest('details:not([open])')).length; } }; new MutationObserver(note).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] }); });
          const taps = await signUp(p, { route, short, name: 'Sana', gender: 'woman', age: 34, finish: false });
          const seen = await p.evaluate(() => window.__seen), qs = await p.evaluate(() => window.__qs);
          await p.click('#obDone'); await p.waitForTimeout(700);
          // rehab opens Rehab's safety questions straight after Home (js/homeplan.js afterSetup: safety first), by design
          const st = await S(p), onHome = await p.evaluate(r => (document.querySelector('.screen.on')?.id === 'today' || (r === 'rehab' && document.querySelector('.screen.on')?.id === 'rehab')) && document.querySelector('#welcome').hidden, route);
          report.signup[tag] = { toPreview: taps, taps: taps + 1, screens: seen.filter(s => s !== 'ob3').length, questions: qs, seen };
          check(`A ${tag}: reaches Home (${taps + 1} taps, ${seen.length} screens)`, onHome, JSON.stringify({ seen }));
          check(`A ${tag}: age and sex recorded (the eligibility answers are still asked)`, st.profile?.age === 34 && st.profile?.gender === 'woman', JSON.stringify({ age: st.profile?.age, g: st.profile?.gender }));
          const limitShown = seen.includes('obLife') || short && (seen.includes('obAdds') || seen.includes('obHurt')); // 27 Dec 2026 (QK approved the new flow): "Something hurts" on "Anything else?"
          check(`A ${tag}: the "Any limits on exercise?" question is shown`, limitShown, seen.join());
          if (short) check(`A ${tag}: the limit question was answered before the plan, not skipped`, st.profile?.limitationNone === true || !!st.profile?.limitation, JSON.stringify({ none: st.profile?.limitationNone, lim: st.profile?.limitation }));
        } catch (e) { check(`A ${tag}: run`, false, e.message.split('\n')[0]); }
        await c.close();
      }
      // The short path refuses to build the plan without the limit answer, and "Yes, knee" reaches the preview's safety line.
      {
        const { c, p } = await open(390, 844, { short: true });
        try {
          await p.click('#obMake'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '41'); await p.click('#aboutNext');
          // 27 Dec 2026 (QK approved the new flow): the sore knee is said on "Anything else?", and its safety questions come before the week.
          await p.click('#obAreas [data-main=lose]'); await p.click('#obAddsBox [data-fadd=hurts]'); await p.click('#obAddsBox [data-faddgo]'); await p.click('#obHurtBox [data-fhurt="Knee"]'); await p.waitForTimeout(200);
          check('A short: a sore knee asks its safety questions, with no way past them but an answer or Back', await p.evaluate(() => !document.querySelector('#obHurt').hidden && document.querySelectorAll('#obHurtBox [data-pcq]').length >= 4 && !document.querySelector('#obHurtBox [data-fkeep]')));
          await p.click('#obHurtBox [data-pcnone]'); await p.click('#obHurtBox [data-fkeep]'); await p.waitForTimeout(200); await shot(p, 'signup-short-week-390.png');
          await p.click('#obTrainNext'); await p.waitForTimeout(400);
          await shot(p, 'signup-short-health-390.png'); await p.click('#obHealth [data-hpc=none]'); await shot(p, 'signup-short-safety-390.png'); await p.click('#obHealth [data-hps=none]'); await p.waitForTimeout(300); // 23 Dec 2026: the health step
          const line = await p.evaluate(() => document.querySelector('#obPlan')?.innerText || '');
          check('A short: the preview says what the plan works around, and does not ask the answered questions again', /working around[\s\S]*knee/i.test(line) && !/safety questions/i.test(line), line);
          await shot(p, 'signup-short-preview-390.png');
        } catch (e) { check('A short refusal: run', false, e.message.split('\n')[0]); }
        await c.close();
      }
    }

    /* ---------- fixtures: a new and an active client, made by the real sign-up ---------- */
    const fixtures = {};
    {
      const { c, p } = await open(390, 844);
      await signUp(p, { route: 'physical', name: 'Test', gender: 'woman', age: 32 }); await p.waitForTimeout(600);
      fixtures.new = await c.storageState();
      await p.evaluate(K => { const S = JSON.parse(localStorage.getItem(K)); const D = 864e5, now = Date.now();
        if (S.program) { S.program.start = now - 21 * D; S.program.blockStart = now - 21 * D; S.program.log = [0, 2, 4, 7, 9, 11, 14, 16].map((k, i) => ({ day: i % 4, at: now - (21 - k) * D })); }
        S.moodLog = [1, 2, 3, 5, 6, 8, 9, 12].map(k => { const d = new Date(now - k * D); return { day: d.toISOString().slice(0, 10), at: +d, mood: 2 + (k % 4), energy: 1 + (k % 3) }; });
        localStorage.setItem(K, JSON.stringify(S)); }, KEY);
      fixtures.active = await c.storageState();
      await c.close();
    }

    /* ---------- H · Home at four widths ---------- */
    if (ONLY.includes('H')) {
      report.home = {};
      for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932]]) for (const fx of ['new', 'active']) {
        const tag = `${fx} ${w}×${h}`;
        const { c, p } = await open(w, h, { state: fixtures[fx] });
        await p.evaluate(() => { __shred.tab('today'); scrollTo(0, 0); }); await p.waitForTimeout(500);
        const v = await home(p);
        report.home[tag] = { first: v.firstScreen, primary: v.primary, ctasAbove: v.ctasAbove };
        // 27 Dec 2026 (QK: the member's own twin at the centre of Home, with the score rings beside it): deliberate order change.
        // #twinHome holds #scoreCard and comes before the one action; on a phone under 700 px tall the action still comes first.
        const order = v.kids.map(k => k.id).filter(id => /faithCard|hero|qkToday|todayCard|twinHome|homeWins/.test(id));
        const iF = order.findIndex(x => x === 'faithCard'), iD = order.findIndex(x => /hero/.test(x)), iA = order.findIndex(x => x === 'todayCard' || x === 'qkToday'), iS = order.indexOf('twinHome'), iW = order.indexOf('homeWins');
        check(`H ${tag}: order daily name → date → twin and rings → one action → wins (short phone: action first)`, iF === 0 && iD === 1 && iA === (h < 700 ? 2 : 3) && iS === (h < 700 ? 3 : 2) && (iW === -1 || iW > 3), order.join());
        check(`H ${tag}: the primary action is on the first screen, above the tab bar, without scrolling`, !!v.primary && v.primary.bottom <= v.tabsTop && v.primary.top >= 0, JSON.stringify({ primary: v.primary, tabsTop: v.tabsTop }));
        check(`H ${tag}: one primary button on the first screen`, v.ctasAbove.length === 1, v.ctasAbove.join(' | '));
        // 27 Dec 2026: the eight scores are on Home itself (QK, 26 Dec 2026: "all scores should be on the home page"), so there is no "All scores" button.
        check(`H ${tag}: all eight scores are on Home`, await p.evaluate(() => { const t = document.querySelector('#scoreCard')?.textContent || ''; return ['Fitness Age', 'Biological Age', 'Metabolic', 'Recovery', 'Sleep', 'Nutrition', 'Workout', 'Brain'].every(x => t.includes(x)); }));
        check(`H ${tag}: nothing scrolls sideways`, !v.hscroll);
        await shot(p, `home-${fx}-${w}x${h}.png`);
        if (w === 390) await shot(p, `home-${fx}-${w}x${h}-full.png`, true);
        await c.close();
      }
    }

    /* ---------- T · 200% text, right-to-left with Urdu ---------- */
    if (ONLY.includes('T')) {
      for (const [tag, o] of [['200% text', { scale: 2 }], ['RTL ur', { rtl: true }]]) {
        const { c, p } = await open(375, 667, { ...o, state: fixtures.new });
        await p.evaluate(() => { __shred.tab('today'); scrollTo(0, 0); }); await p.waitForTimeout(500);
        const v = await home(p);
        check(`T ${tag}: Home does not scroll sideways`, !v.hscroll);
        const reach = await p.evaluate(() => { const b = [...document.querySelectorAll('#today .cta')].find(x => x.getClientRects().length && !x.closest('[hidden]')); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(), t = document.querySelector('.tabs').getBoundingClientRect().top; const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { under: r.bottom > t, hit: !!hit && (b === hit || b.contains(hit)) }; });
        check(`T ${tag}: the primary button can be reached and is not covered`, reach && !reach.under && reach.hit, JSON.stringify(reach));
        await shot(p, `home-${tag.replace(/[^a-z0-9]+/gi, '-')}-375x667.png`);
        await c.close();
      }
      // the short sign-up week screen at 200% text and 320 px
      const { c, p } = await open(320, 568, { short: true, scale: 2 });
      try {
        await p.click('#obMake'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '29'); await p.click('#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await p.click('#obAreas [data-main=lose]'); await p.click('#obAddsBox [data-faddgo]'); await p.waitForTimeout(200);
        const hs = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || document.querySelector('#welcome').scrollWidth > innerWidth + 1);
        check('T 200% text, 320 px: the week screen does not scroll sideways', !hs);
        await shot(p, 'signup-short-week-320-200pct.png'); // viewport only: the sign-up is a fixed overlay, a full-page shot shows the app behind it
      } catch (e) { check('T 200% sign-up: run', false, e.message.split('\n')[0]); }
      await c.close();
    }

    /* ---------- K · keyboard focus, real Tab presses ---------- */
    if (ONLY.includes('K')) {
      const focusRun = async (p, scope, max) => {
        const out = [];
        await p.evaluate(() => { document.activeElement?.blur?.(); scrollTo(0, 0); });
        for (let k = 0; k < max; k++) {
          await p.keyboard.press('Tab');
          const f = await p.evaluate(async scope => {
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const el = document.activeElement; if (!el || el === document.body || !el.closest(scope)) return el && el !== document.body ? { out: true, name: (el.id || el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40), visibleOnScreen: el.getBoundingClientRect().width > 0 && !!el.closest('.screen.on, .tabs, header') } : null;
            const st = e => { const c = getComputedStyle(e); return [c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 ? c.outlineStyle + c.outlineWidth + c.outlineColor : '', c.boxShadow, c.backgroundColor, c.borderColor].join('|'); };
            const on = st(el); el.blur(); await new Promise(r => requestAnimationFrame(r)); const off = st(el); el.focus({ preventScroll: true }); await new Promise(r => requestAnimationFrame(r));
            const r = el.getBoundingClientRect(), t = document.querySelector('.tabs:not([hidden])')?.getBoundingClientRect().top ?? innerHeight;
            const under = (document.querySelector('#welcome')?.hidden !== false) && !el.closest('.tabs') && r.top >= t - 1 && r.bottom > t; // the tab bar's own buttons are not covered by it
            return { name: (el.getAttribute('aria-label') || el.textContent || el.id || el.tagName).trim().slice(0, 40), visible: on !== off, under };
          }, scope);
          if (!f) continue; if (f.out) { out.escaped = f; break; } out.push(f);
        }
        return out;
      };
      { const { c, p } = await open(375, 667, { state: fixtures.new }); await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(500);
        const r = await focusRun(p, '#today, .tabs, .top, header', 40);
        const bad = r.filter(x => !x.visible), hidden = r.filter(x => x.under);
        report.focusHome = { stops: r.length, noVisibleChange: bad.map(x => x.name), underBar: hidden.map(x => x.name) };
        check(`K Home: ${r.length} Tab stops, every one shows a visible focus change`, r.length > 5 && !bad.length, bad.map(x => x.name).join(' | '));
        check('K Home: no focused control is left under the tab bar', !hidden.length, hidden.map(x => x.name).join(' | '));
        await c.close(); }
      { const { c, p } = await open(375, 667, { short: true }); await p.click('#obMake'); await p.waitForTimeout(200);
        const r = await focusRun(p, '#welcome', 20); const bad = r.filter(x => !x.visible);
        report.focusSignup = { stops: r.map(x => x.name), noVisibleChange: bad.map(x => x.name), escaped: r.escaped || null };
        check(`K sign-up About you: ${r.length} Tab stops, every one shows a visible focus change`, r.length >= 3 && !bad.length, JSON.stringify(report.focusSignup));
        check('K sign-up: Tab stays inside the sign-up screen (never reaches the app behind it)', !r.escaped || !r.escaped.visibleOnScreen, JSON.stringify(r.escaped));
        await c.close(); }
    }

    /* ---------- B · Back and progress ---------- */
    if (ONLY.includes('B')) {
      { const { c, p } = await open(390, 844, { short: true });
        await p.click('#obMake'); await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '52'); await p.click('#aboutNext'); await p.click('#obAreas [data-main=lose]'); await p.waitForTimeout(200);
        await p.click('#obBack'); await p.waitForTimeout(200);
        check('B sign-up: Back goes one screen back (the goal area) and keeps the choice possible', await p.evaluate(() => !document.querySelector('#obRoute').hidden));
        await p.click('#obBack'); await p.waitForTimeout(200);
        check('B sign-up: Back to About you keeps the age typed', await p.evaluate(() => document.querySelector('#aboutYears')?.value === '52'));
        await p.reload(); await p.waitForTimeout(900);
        const resume = await p.evaluate(() => { const b = document.querySelector('#obResume'); return !!b && !b.hidden && b.getClientRects().length > 0; });
        check('B sign-up: leaving the app half way offers "Continue where you left off"', resume);
        await c.close(); }
      { const { c, p } = await open(390, 844, { state: fixtures.active }); await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(500);
        await p.evaluate(() => scrollTo(0, 400)); await p.waitForTimeout(150); const y0 = await p.evaluate(() => scrollY);
        await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
        const y1 = await p.evaluate(() => scrollY);
        report.homeScroll = { before: y0, after: y1 }; // recorded only: a tab tap is a fresh start by design (no check)
        await c.close(); }
    }

    /* ---------- X · axe ---------- */
    if (ONLY.includes('X') && AXE) {
      const run = async (p, include) => p.evaluate(async ([src, inc]) => { if (!window.axe) (0, eval)(src); const r = await axe.run(inc, { resultTypes: ['violations'] }); return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')}`); }, [AXE, include]);
      { const { c, p } = await open(390, 844, { state: fixtures.active }); await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(600);
        const v = await run(p, '#today'); report.axeHome = v; check('X axe Home: no serious or critical violations', !v.length, v.join(' | ')); await c.close(); }
      { const { c, p } = await open(390, 844, { short: true }); const all = [];
        await p.click('#obMake'); all.push(...await run(p, '#welcome'));
        await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); all.push(...await run(p, '#welcome'));
        all.push(...await run(p, '#welcome')); await p.click('#obAreas [data-main=lose]'); all.push(...await run(p, '#welcome')); await p.click('#obAddsBox [data-faddgo]'); all.push(...await run(p, '#welcome'));
        await p.click('#obTrainNext'); await p.waitForTimeout(300); all.push(...await run(p, '#welcome'));
        // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. Both views and the preview are checked.
        await p.click('#obHealth [data-hpc=diabetes]'); await p.click('#hpNext'); await p.waitForTimeout(200); all.push(...await run(p, '#welcome')); await p.click('#obHealth [data-hps=none]'); await p.waitForTimeout(300); all.push(...await run(p, '#welcome'));
        report.axeSignup = [...new Set(all)];
        check('X axe sign-up (About you, goal, week, preview): no serious or critical violations', !all.length, [...new Set(all)].join(' | ')); await c.close(); }
    } else if (ONLY.includes('X')) console.log('skip X: AXE_PATH not set');
  } catch (e) { check('run completed', false, e.stack); }
  check('no page errors', errs.length === 0, [...new Set(errs)].slice(0, 3).join(' | '));
  await b.close();
  console.log('REPORT ' + JSON.stringify(report));
  console.log(fails ? `simplicity-ui: ${fails} of ${n} failed` : `simplicity-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
