// "Build my plan": the short path, measured with real taps (QK client-journey brief §2 step 6, 19 Dec 2026).
// Run: node tests/plan-short-path-ui.cjs
// Full sign-up (shipped default): every screen, counted by tests/lib/signup.cjs (baseline 11 taps on the physical route).
// Short path (launch switch shortPlan, per-device override here): About you, the goal, Lifestyle (it keeps the injury or
// limitation question, a constraint that changes today's action), the training questions, then the editable plan
// preview. Body measurements, food targets, health extras and blood results are not asked; each is asked later where
// it is used (Nutrition asks for weight and height before setting a food target). Synthetic people only.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

(async () => {
  const b = await launch(), errs = [], counts = {};
  async function open(short) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    if (short) await p.addInitScript(() => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: true })));
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    return { c, p };
  }
  try {
    for (const short of [false, true]) {
      const tag = short ? 'short' : 'full';
      const { c, p } = await open(short);
      // Which screens the person sees on the way (recorded as each one opens).
      await p.evaluate(() => { window.__seen = []; new MutationObserver(() => { document.querySelectorAll('#welcome .ob:not([hidden])').forEach(e => { if (!window.__seen.includes(e.id)) window.__seen.push(e.id); }); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] }); });
      // Only the taps the route needs (a name and age are typed, not tapped; no optional choices), as the baseline of 11 was counted.
      const toPreview = await signUp(p, { route: 'physical', age: 35, name: 'Bilal', short, finish: false });
      const seen = await p.evaluate(() => window.__seen);
      const preview = await p.evaluate(() => { const e = [...document.querySelectorAll('#welcome .ob')].find(x => !x.hidden); return { id: e?.id, edit: !!e?.querySelector('button:not(#obDone):not(#obLater), input, select') }; });
      check(`${tag}: reaches the plan preview, which can be edited before saying yes`, !!preview.id && preview.edit, JSON.stringify(preview));
      await p.click('#obDone'); await p.waitForTimeout(800);
      counts[tag] = toPreview + 1;
      check(`${tag}: ends on Home with the plan`, await p.evaluate(() => document.querySelector('.screen.on')?.id === 'today' && document.querySelector('#welcome').hidden));
      if (short) {
        // 20 Dec 2026 (pre-launch simplicity pass): the physical route no longer opens the Lifestyle screen in the short
        // path; its safety question ("Any limits on exercise?") moved onto the week screen and must be answered there.
        // The check is the same safety guarantee, stricter: the question was shown AND answered (not skipped).
        const S0 = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
        check('short: the limitation question is still asked, and answered before the plan', seen.includes('obTrain') && (S0.profile?.limitationNone === true || !!S0.profile?.limitation), JSON.stringify({ seen, none: S0.profile?.limitationNone, lim: S0.profile?.limitation }));
        check('short: the health question is asked before the plan', seen.includes('obHealth') && seen.indexOf('obHealth') === seen.indexOf('ob3') - 1, seen.join());
        check('short: body measurements, food, health extras and blood results are not asked now', !['obBody', 'obFood', 'obMind', 'obBloods'].some(id => seen.includes(id)), seen.join());
        const S = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
        check('short: nothing was invented for what was not asked (no weight, height or food target)', !S.profile?.weightKg && !S.profile?.heightCm, JSON.stringify({ w: S.profile?.weightKg, h: S.profile?.heightCm }));
        await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(600);
        check('short: Nutrition still works and asks for the body facts before a food target', await p.isVisible('#foodSearch') && /weight|height|age/i.test(await p.evaluate(() => (document.querySelector('#foodToday')?.innerText || '') + ' ' + (document.querySelector('#food')?.innerText || '').slice(0, 2000))));
      }
      await c.close();
    }
    console.log(`taps to Home: full sign-up ${counts.full}, short path ${counts.short}`);
    // 23 Dec 2026, deliberate change (audit fixes, docs/audit/2026-12-22/fixes-journey.md): three more taps on both
    // paths. Gender must be answered (it could be skipped before, which left the member treated as an adult man), and
    // the health question and the safety check are one tap each ("None", "None of these"). Was 11 and 7.
    check('the full sign-up: 14 taps on the physical route (11 + gender, health, safety)', counts.full === 14, counts.full);
    // 20 Dec 2026: still 7 taps, now with the limit answered instead of skipped: start, About you, goal area, goal,
    // "No limits", the week's Next, Done (one screen fewer: Lifestyle's work, experience and shifts are not asked).
    check('the short path is shorter (9 taps: start, gender, About you, main goal, "No, that\'s all", week, health, safety, Done; 27 Dec 2026, was 10)', counts.short === 9 && counts.short < counts.full, counts.short);
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `plan-short-path-ui: ${fails} of ${n} failed` : `plan-short-path-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
