// Acceptance journey 07 on the screen (23 Dec 2026): camera declined, and two camera sets that stay two.
// Synthetic local profiles; nothing leaves the machine. Run: node tests/journey-07-ui.cjs
//   refusal path  the camera is refused: a plain message, no summary, nothing saved; she carries on by hand and the
//                 typed set is saved as typed (manual), with no form score on it
//   success path  two camera sets (the app's own demo clip through the real rep counter): two sets saved, each with its
//                 own count; the Finish screen's "clean" and "not judged" counts never add up to more than the reps
// Not staged here: a set with hidden joints. A browser's fake camera cannot hide a knee; that wording is proven by
// tests/master12-e-movement.test.mjs (E01 to E18) on the same functions the Finish screen calls.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webm': 'video/webm', '.mp4': 'video/mp4' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); ok ? passes++ : fails++; };
const serve = async c => {
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
};
const sessions = p => p.evaluate(() => (JSON.parse(localStorage.getItem('shred_qk_v1')).sessions || []).filter(s => !s.demo || true).map(s => ({ at: s.at, ex: s.ex, reps: s.reps, manual: !!s.manual, score: s.score ?? null, form: s.form ?? null })));
async function openSquat(p) {
  if (await p.isVisible('#exLibTile').catch(() => false)) await p.click('#exLibTile');
  else { await p.click('.tabs [data-tab=train]'); await p.evaluate(() => document.body.classList.add('ex-open')); }
  await p.waitForTimeout(200);
  if (await p.isVisible('#exOpen').catch(() => false)) await p.click('#exOpen');
  await p.click('[data-muscle=All]'); await p.click('#exGrid [data-train=squat]'); await p.waitForTimeout(300);
}

(async () => {
  /* ---------------- refusal path: the camera is refused ---------------- */
  { const b = await launch();
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: [] });
    await c.addInitScript(() => { const deny = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })); try { Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: deny, enumerateDevices: () => Promise.resolve([]) }, configurable: true }); } catch {} });
    await serve(c);
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    try {
      await p.goto('https://shred.local/'); await p.waitForTimeout(800);
      for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
      const before = await sessions(p);
      await openSquat(p);
      await p.click('#startCam'); await p.waitForTimeout(1500);
      const status = (await p.textContent('#status').catch(() => '')) || '', toastTxt = await p.evaluate(() => document.querySelector('#toast, .toast')?.textContent || '');
      check('camera refused: a plain message says the camera is blocked and how to allow it', /camera/i.test(status + toastTxt) && /blocked|allow/i.test(status + toastTxt), { status, toastTxt });
      check('camera refused: no summary screen, nothing saved', await p.evaluate(() => document.querySelector('#summary')?.hidden !== false) && (await sessions(p)).length === before.length, await sessions(p));
      // She carries on by hand: the workout log, one tick.
      await p.evaluate(() => { document.body.classList.remove('ex-open'); window.__shred.openWorkLog(['squat']); }); await p.waitForTimeout(700);
      check('by hand: the workout log opens with squat sets to tick', await p.evaluate(() => !!document.querySelector('#wlList .wl-row [data-wltick]')), (await p.textContent('#wlList').catch(() => '')).slice(0, 200));
      const row = await p.evaluate(() => { const r = document.querySelector('#wlList .wl-row [data-wltick]').closest('.wl-row'); return [r.dataset.wlk, r.dataset.wln]; });
      await p.evaluate(([k, n]) => document.querySelector(`#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`).click(), row); await p.waitForTimeout(600);
      const after = await sessions(p), mine = after[after.length - 1];
      check('by hand: one set saved, marked as typed', after.length === before.length + 1 && mine?.manual === true && mine.reps > 0, after);
      check('by hand: the typed set carries no form score', mine?.score == null && mine?.form == null, mine);
      check('camera refused: no page errors', errs.length === 0, errs);
    } catch (e) { check('refusal path ran to the end', false, e.stack); }
    await c.close(); await b.close(); }

  /* ---------------- success path: two camera sets stay two ---------------- */
  { const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } });
    const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
    await serve(c);
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    try {
      await p.goto('https://shred.local/?demo'); await p.waitForTimeout(800);
      for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
      const start = (await sessions(p)).length, seen = [];
      for (const n of [1, 2]) {
        await openSquat(p);
        if (await p.isVisible('#loadKg').catch(() => false)) await p.fill('#loadKg', '40');
        await p.click('#startDemo');
        await p.waitForSelector('#summary:not([hidden])', { timeout: 60000 });
        const fin = await p.evaluate(() => ({ reps: document.querySelector('#sReps').textContent.trim(), clean: document.querySelector('#sClean').textContent.trim(), compare: document.querySelector('#sCompare').textContent.trim() }));
        const reps = parseInt(fin.reps, 10), m = fin.clean.match(/^(\d+) clean(?: · (\d+) not judged)?$/), clean = m ? +m[1] : NaN, notJudged = m ? +(m[2] || 0) : NaN;
        check(`set ${n}: the Finish screen shows a rep count`, reps > 0, fin);
        check(`set ${n}: "clean" and "not judged" never add up to more than the reps`, !!m && clean + notJudged <= reps, fin);
        check(`set ${n}: no percentage is shown when no rep was judged`, !(notJudged === reps && /\d+%/.test(fin.compare)), fin);
        await p.click('#doneBtn'); await p.waitForTimeout(700);
        seen.push({ reps });
      }
      const rows = (await sessions(p)).slice(start);
      check('two camera sets are saved as two, not merged into one', rows.length === 2 && rows[0].at !== rows[1].at, rows);
      check('each saved set holds its own count from its own Finish screen', rows.length === 2 && rows[0].reps === seen[0].reps && rows[1].reps === seen[1].reps && rows.every(r => r.manual === false), { rows, seen });
      check('camera sets: no page errors', errs.length === 0, errs);
    } catch (e) { check('success path ran to the end', false, e.stack); }
    await c.close(); await b.close(); }

  console.log(`\njourney-07-ui: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
