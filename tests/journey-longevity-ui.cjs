// Browser test, journey brief (19 Dec 2026) Longevity and data sources, through the real screens:
//   18  Home's Sleep tile shows seven recorded nights with source and coverage, no typing
//   19  a hidden Cycle feature leaves Me, the Home card and Longevity; "Hide details on Home" keeps all three
//   20  a saved crown photo makes the Hair record dated, with no value
//   21  one watch and one camera pulse: no heart trend in "What changed"
//   11  a Performance Lab sample says it stayed on the phone, never "Sent to your coach"
// Run: NODE_PATH=<playwright> node tests/journey-longevity-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', serve);
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const wait = ms => p.waitForTimeout(ms);
  const text = s => p.evaluate(q => document.querySelector(q)?.innerText || '', s);
  // Change the saved state, then reload so every screen draws from it (as after a restart).
  const seed = async fn => { await p.evaluate(f => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); (0, eval)(f)(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, fn); await p.reload(); await wait(900); };
  try {
    await p.goto('https://shred.local/'); await wait(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await wait(400); }
    await seed(`S => { S.profile.gender = 'woman'; S.profile.sex = 'female'; S.profile.age = 30; S.profile.ageSetAt = Date.now(); delete S.profile.ageBand; S.prefs = { ...(S.prefs || {}), cycleHidden: false }; }`);

    /* 18 · seven recorded nights */
    await seed(`S => { const nights = {}; for (let i = 0; i < 7; i++) { const w = new Date(); w.setDate(w.getDate() - i); w.setHours(Math.min(7, new Date().getHours()), 0, 0, 0); const end = Math.min(w.getTime(), Date.now() - 60000), d = new Date(end), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); nights[k] = { asleepMin: 450, end, start: end - 450 * 60000, tz: -d.getTimezoneOffset() }; } S.health = { ...(S.health || {}), data: { ...(S.health?.data || {}), nights } }; S.readiness = []; }`);
    await p.click('.tabs [data-tab=today]'); await wait(600);
    const tile = await p.evaluate(() => document.querySelector('#scoreCard [data-score=sleep]')?.textContent.replace(/\s+/g, ' ').trim() || '');
    check('18 Home Sleep tile shows 7.5 h from recorded nights', /7\.5/.test(tile), tile);
    // 20 Dec 2026: Home's eight tiles now sit one tap away under "All scores" (#hsAll, js/scoreview.js); open it first,
    // as tests/food.e2e.cjs does. The check on the tile and its panel is unchanged.
    if (await p.$('#hsAllBtn[aria-expanded=false]')) { await p.click('#hsAllBtn'); await wait(200); }
    await p.click('#scoreCard [data-score=sleep]'); await wait(250);
    const det = await text('#hsTileDetail');
    check('18 the panel names the device source and the coverage', /watch, ring or phone/.test(det) && /7 of the last 7 nights/.test(det) && !/Enter your hours on at least 2/.test(det), det);
    check('18 the panel says how to correct a wrong night without adding', /replaces the device night/.test(det), det);

    /* 19 · Cycle visibility */
    const lgRows = async () => { await p.click('.tabs [data-tab=longevity]'); await wait(500); return p.evaluate(() => [...document.querySelectorAll('#lgBio [data-go]')].map(b => b.dataset.go)); };
    check('19 counterpart: an adult woman has a Cycle row in Longevity', (await lgRows()).includes('cycle'));
    await seed(`S => { S.prefs = { ...(S.prefs || {}), cycleHidden: false }; }`);
    await p.evaluate(() => { localStorage.setItem('qk_cycle_home_discreet', '1'); });
    check('19 hiding details on Home keeps the Longevity row', (await lgRows()).includes('cycle'));
    await seed(`S => { S.prefs = { ...(S.prefs || {}), cycleHidden: true }; }`);
    check('19 a hidden Cycle feature has no Longevity row', !(await lgRows()).includes('cycle'));
    // 20 Dec 2026 (QK decision L): hiding Cycle never locks anyone out of their own records. Me keeps its entry for
    // someone who tracks or has saved periods (where the switch to show it again lives); otherwise there is none.
    check('19 a hidden Cycle feature: Me keeps an entry only for someone with her own Cycle records', await p.evaluate(async () => {
      const F = await import('/js/cycle/flags.js'), S = window.__shred.S, b = document.querySelector('#meCycle');
      const own = !!F.readFlags().cycleTracking || !!S.cycle?.on || !!S.cycle?.periods?.length;
      return own ? !!b && !b.hidden : (!b || b.hidden); }));
    check('19 a hidden Cycle feature has no Home card', await p.evaluate(() => { const b = document.querySelector('#homeCycle'); return !b || b.hidden; }));
    await p.evaluate(() => localStorage.removeItem('qk_cycle_home_discreet'));
    await seed(`S => { S.prefs = { ...(S.prefs || {}), cycleHidden: false }; }`);

    /* 20 · a crown photo is Hair activity */
    await seed(`S => { S.beauty = { ...(S.beauty || {}) }; S.beauty.hair = { ...(S.beauty.hair || {}), counts: [], scalp: { ...(S.beauty.hair?.scalp || {}), scans: [{ id: 'syn1', at: Date.now() - 2 * 864e5, view: 'crown', rv: 4, light: { mean: 120 }, measures: { share: 0.2 } }] } }; }`);
    await lgRows();
    const hairRow = await p.evaluate(() => document.querySelector('#lgBio [data-bio=hair]')?.innerText || '');
    // 26 Dec 2026, deliberate (QK: extremely simple Longevity). A row shows a name, and a value only when there is one.
    check('20 the Hair record claims no value from a crown photo', /Hair/.test(hairRow) && !/Not checked yet/.test(hairRow) && !/hairs|\d/.test(hairRow), hairRow);

    /* 21 · one watch and one camera pulse */
    await seed(`S => { const d = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10); S.vitals = [{ kind: 'hr', at: Date.now() - 60000, bpm: 80, source: 'camera' }]; S.health = { ...(S.health || {}), data: { ...(S.health?.data || {}), daily: { resting_hr: { [d]: { value: 60 } } } } }; }`);
    await lgRows();
    check('21 no heart trend across methods anywhere on the page', await p.evaluate(() => !document.querySelector('#lgBio [data-change], #lgBio .bio-arrow')));

    /* 11 · a Performance Lab sample */
    await p.click('.tabs [data-tab=train]'); await wait(300);
    await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
    const hasPerf = await p.isVisible('#train [data-go=perflab]').catch(() => false);
    if (hasPerf) {
      await p.click('#train [data-go=perflab]'); await p.waitForSelector('#perfRoot .card', { timeout: 8000 });
      if (await p.isVisible('#pfAgree').catch(() => false)) { await p.click('#pfAgree'); await wait(400); }
      if (await p.isVisible('#pfSample').catch(() => false)) {
        await p.click('#pfSample'); await wait(800);
        const st = await text('#pfStatus');
        check('11 after a sample the screen says it stayed on this phone', /not sent to a club coach/.test(st) && !/Sent to your coach/.test(st), st);
      } else check('11 the sample button is reachable', false, await text('#perfRoot'));
    } else check('11 Performance Lab is reachable from Training', false);

    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran to the end', false, e.stack); }
  await b.close();
  console.log(`\njourney-longevity-ui: ${count - fails} passed, ${fails} failed`);
  process.exitCode = fails ? 1 : 0;
})();
