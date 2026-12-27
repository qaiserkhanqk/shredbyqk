// QK final brief §3 in the real app (19 Dec 2026). Fictional data, frozen clock (Saturday 19 Dec 2026, 21:00 Dubai).
// Home's score card for a day with only an early-ended calm break and two meals still waiting to be confirmed on a
// no-calorie plan: no mind win, no food win (reproduced on 5a617201: both were counted as completed). Then one finished
// calm break and one confirmed meal plus a second: the wins appear. Screens: docs/review/final-2026-12-19/shots/evidence/.
// Run: NODE_PATH=<playwright> SHOT_TAG=after node tests/evidence-ui.cjs   (SHOT_TAG=before on the old build)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = process.env.SHOT_DIR || path.join(ROOT, 'docs/review/final-2026-12-19/shots/evidence'), TAG = process.env.SHOT_TAG || 'after';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
fs.mkdirSync(OUT, { recursive: true });
const T0 = Date.parse('2026-12-19T21:00:00+04:00'), at = iso => Date.parse(iso);

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: vp, timezoneId: 'Asia/Dubai' });
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(T0 => { const D = Date, start = D.now();
      class FD extends D { constructor(...a) { super(...(a.length ? a : [T0 + (D.now() - start)])); } static now() { return T0 + (D.now() - start); } }
      globalThis.Date = FD; }, T0);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const seed = f => p.evaluate(f).then(() => p.reload()).then(() => p.waitForTimeout(900)).then(() => finishSignUp(p)).then(() => p.waitForTimeout(500));
    const home = async () => { await p.evaluate(() => scrollTo(0, 0)); await p.click('.tabs [data-tab=today]').catch(() => {}); await p.waitForTimeout(500); };
    // 19 Dec 2026 (final brief §4 merge): the wins moved out of the score card into their own box, #homeWins.
    const openWins = async () => { const w = await p.$('#homeWins [data-hs=wins]'); if (w && (await w.getAttribute('aria-expanded')) !== 'true') await w.click(); await p.waitForTimeout(250); };
    const winsText = () => p.evaluate(() => (document.querySelector('#homeWins')?.textContent || '').replace(/\s+/g, ' ').trim());
    const size = `${vp.width}x${vp.height}`;
    try {
      await p.goto('https://shred.local/'); await p.waitForTimeout(600); await finishSignUp(p); await p.waitForTimeout(600);
      await seed(`(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}');
        S.profile = { ...(S.profile || {}), startedAt: ${at('2026-11-01T09:00:00+04:00')}, noCalories: true };
        S.calm = [{ at: ${at('2026-12-19T08:10:00+04:00')}, minutes: 1, planned: 5, early: true, goal: 'calm' }];
        S.food = S.food || {}; S.food.log = [
          { id: 'p1', meal: 'Breakfast', at: ${at('2026-12-19T08:30:00+04:00')}, name: 'Paratha', kcal: 300, protein: 6, status: 'pending' },
          { id: 'p2', meal: 'Lunch', at: ${at('2026-12-19T13:30:00+04:00')}, name: 'Daal chawal', kcal: 520, protein: 18, status: 'pending' }];
        localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`);
      await home(); await openWins();
      let txt = await winsText();
      const ev = await p.evaluate(async () => { const m = await import('/js/evidence.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const k = m.keyOf(Date.now()); const e = m.dayEvidence(S, k); return { mind: e.mind, nutrition: { meals: e.nutrition.meals, met: e.nutrition.met, pending: e.nutrition.pending } }; });
      check(`${size} early calm + two pending meals: mind not met, no meals counted`, ev.mind.met === false && ev.nutrition.meals === 0 && ev.nutrition.met === false, JSON.stringify(ev));
      check(`${size} Home shows no Mind or Food win for them`, !/Mind · You took time/.test(txt) && !/Food · You logged your meals/.test(txt), txt.slice(0, 400));
      await p.locator('#homeWins').screenshot({ path: path.join(OUT, `${TAG}-home-unfinished-${size}.png`) });
      // The genuine version: a finished calm break and both meals confirmed.
      await seed(`(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
        S.calm.push({ at: ${at('2026-12-19T18:00:00+04:00')}, minutes: 5, planned: 5, goal: 'calm' });
        S.food.log.forEach(e => { delete e.status; });
        localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`);
      await home(); await openWins();
      const ev2 = await p.evaluate(async () => { const m = await import('/js/evidence.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const e = m.dayEvidence(S, m.keyOf(Date.now())); return { mind: e.mind.met, finished: e.mind.finished, meals: e.nutrition.meals, met: e.nutrition.met }; });
      check(`${size} finished calm + two confirmed meals: both met`, ev2.mind && ev2.finished === 1 && ev2.meals === 2 && ev2.met, JSON.stringify(ev2));
      txt = await winsText();
      check(`${size} Home now shows the Mind and Food wins`, /Mind · You took time/.test(txt) && /Food · You logged your meals/.test(txt), txt.slice(0, 400));
      await p.locator('#homeWins').screenshot({ path: path.join(OUT, `${TAG}-home-finished-${size}.png`) });
    } catch (e) { check(`${size} run`, false, e.stack); }
    await c.close();
  }
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(`evidence-ui: ${count - fails} of ${count} passed`);
  process.exit(fails ? 1 : 0);
})();
