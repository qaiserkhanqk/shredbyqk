// Browser test: "What I've learned about you" on Progress (js/learn-ui.js + js/personal-model.js). An invented person
// whose short nights go with low energy; the insight shows its evidence and can be marked "Not right"; the model is
// never in the coach copy. Run: NODE_PATH=<playwright> node tests/personal-model-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await p.evaluate(async () => {
      const PM = await import('/js/personal-model.js'), S = window.__shred.S, M = PM.newModel(null);
      let n = 11; const r = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
      const now = Date.now();
      for (let t = 120; t >= 1; t--) { const k = new Date(now - t * 864e5).toISOString().slice(0, 10), short = r() < 0.3; PM.observe(M, k, { sleep: short ? 5 : 7.5, energy: r() < (short ? 0.85 : 0.15) ? 1 : 2 }); }
      PM.noteDecision(M, { day: new Date(now - 2 * 864e5).toISOString().slice(0, 10), changes: [{ setting: 'intensity', value: 'rest', rule: 'safety.ill-checkin', text: 'Rest today: no weights' }], hold: true });
      S.pmodel = M; S.sessions = [{ at: now - 864e5, ex: 'squat', kg: 60, reps: 5 }]; localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.reload(); await p.waitForTimeout(1200);
    await p.evaluate(() => { const x = document.createElement('button'); x.dataset.go = 'progress'; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); });
    await p.waitForTimeout(700);
    await p.evaluate(() => { const f = document.getElementById('progressMore'); if (f) f.open = true; });
    const t = await p.evaluate(() => document.getElementById('learnCard')?.textContent || '');
    check('"What I\'ve learned about you" is on Progress', /What I've learned about you/.test(t), t.slice(0, 200));
    check('the insight is in plain words', /energy is usually lower after nights under 6 hours/.test(t), t.slice(0, 300));
    check('…with its evidence (counts and window)', /of \d+ short nights were followed by low energy/.test(t));
    check('"How your plan has evolved" lists the safety rest day', /How your plan has evolved/.test(t) && /Rest today: no weights \(rest day for safety\)/.test(t));
    check('says it is learned on the phone and is not medical advice', /Learned on this phone/.test(t) && /not medical advice/.test(t));
    check('no banned or clinical words', !/diagnos|cure|treat|unlock|elevate|game-changer|accurate|validated/i.test(t));
    await p.click('[data-pmfb="sleep-energy:reject"]'); await p.waitForTimeout(500);
    const t2 = await p.evaluate(() => document.getElementById('learnCard')?.textContent || '');
    check('"Not right" removes it from the screen', !/energy is usually lower after nights under 6 hours/.test(t2));
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).pmodel?.feedback?.['sleep-energy']?.verdict);
    check('…and the answer is saved on the phone', saved === 'reject', saved);
    const sync = await p.evaluate(async () => { const BT = await import('/js/brain-today.js'); return JSON.stringify(BT.forSync(window.__shred.S, BT.decideToday(window.__shred.S, {})) || {}); });
    check('the personal model is never in the coach copy', !/pmodel|sleep-energy|short nights/.test(sync), sync.slice(0, 200));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `personal-model-ui: ${fails} FAILED` : 'personal-model-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
