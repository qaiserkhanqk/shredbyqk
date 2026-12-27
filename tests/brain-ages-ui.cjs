// The age comparison for the brain tasks (js/brain-ages.js) in the real app: a member sees none of it. The drawing is
// checked on a loose element with made-up people, never through the member's screen. Run: node tests/brain-ages-ui.cjs
process.env.SHRED_DEFAULT_FLAGS = '1';
const path = require('path'), fs = require('fs'); const { launch } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    await c.addInitScript(() => { if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', JSON.stringify({ profile: { name: 'Hina', gender: 'woman', sex: 'female', sexGiven: true, age: 35, signedUp: true, signedUpAt: Date.now() - 9 * 864e5 }, sessions: [] })); }); // a saved made-up member: this file is not about sign-up
    c.setDefaultTimeout(60000); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/', { timeout: 60000 }); await p.waitForFunction(() => !!window.__shred?.S); await p.evaluate(() => { document.querySelector('#welcome').hidden = true; });
    await p.evaluate(() => { const S = window.__shred.S, D = Date.now(); S.brainCheck = { mood: [], speed: [30, 32, 34, 36, 37].map((x, i) => ({ at: D - (9 - i) * 864e5, symbol: x, wrong: 1, attempted: x + 1, v: 2 })) }; window.__shred.tab('braincheck'); });
    await p.waitForSelector('#bcResultPlan .card', { timeout: 60000 });
    const t = await p.textContent('#braincheck');
    check('five runs saved: the result shows her own trend', /Symbol match/.test(t) && /own normal/.test(t), t.slice(0, 200));
    check('no comparison with other people anywhere on the page', !(await p.$('#bcAges')) && !/people your age|percentile/i.test(t), t.match(/.{40}people your age.{20}/i));
    check('no saved setting can turn it on', await p.evaluate(async () => { for (const k of ['shred_flags_v2', 'shred_launch_flags_v1', 'shred_proto_flags']) localStorage.setItem(k, JSON.stringify({ brainAges: true, BRAIN_AGES: { on: true } })); const A = await import('/js/brain-ages.js'); try { A.BRAIN_AGES.on = true; } catch { /* frozen */ } return A.memberView(window.__shred.S).length === 0; }));
    const draw = await p.evaluate(async () => { const A = await import('/js/brain-ages.js'), rows = Array.from({ length: 200 }, (_, i) => ({ person: i, age: 30 + i % 10, sex: i % 2 ? 'male' : 'female', task: 'symbol', value: 25 + i % 21 }));
      const d = document.createElement('div'); d.innerHTML = A.agesHTML([A.compare(50, 35, 'symbol', A.buildTable(rows, { source: 'made-up' }))]); document.querySelector('#braincheck').append(d);
      const bar = d.querySelector('.bar').getBoundingClientRect(), band = d.querySelector('.bar i').getBoundingClientRect(), mark = d.querySelector('.bar span').getBoundingClientRect(); const r = { text: d.textContent, inside: mark.left >= bar.left - 3 && mark.right <= bar.right + 3 && band.right <= bar.right + 1, right: mark.left > band.right, wide: d.scrollWidth <= 390, tall: mark.height }; d.remove(); return r; });
    check('made-up people, off-screen check: the mark sits above the middle band and inside the bar', draw.inside && draw.right && draw.wide && draw.tall > 0 && /Above most people your age/.test(draw.text), JSON.stringify(draw));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.message); }
  await b.close(); console.log(fails ? `brain-ages-ui: ${fails} FAILED of ${n}` : `brain-ages-ui: all pass (${n})`); process.exit(fails ? 1 : 0);
})();
