// Browser test: the Seated only switch in Me > Profile (js/classes.js SEATED). Saved, kept after reopening,
// and a class played seated lists only chair moves.
// Run: NODE_PATH=<playwright> node tests/seated-ui.cjs  (SHOT=/path/prefix for screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', DAY = 864e5;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await p.evaluate(() => { const el = document.getElementById('pSeated'); el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
    const s1 = await S();
    check('Me > Profile "Seated only" switch saves', s1.profile?.seated === true, JSON.stringify(s1.profile).slice(0, 200));
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    check('switch shows as on after reopening', await p.evaluate(() => document.getElementById('pSeated')?.checked === true));
    const names = await p.evaluate(async () => { const m = await import('./js/classes.js'); const c = m.byId('ignite20'); return m.timeline(c, { seated: true }).segs.filter(x => x.move).map(x => m.MOVES[x.move].name); });
    check('a class played seated lists only chair moves', names.length > 5 && names.every(n => /^Seated|Arm circles|Breath/i.test(n)), names.join(', '));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close(); console.log(fails ? `seated-ui: ${fails} of ${count} FAILED` : `seated-ui: all ${count} pass`); process.exit(fails ? 1 : 0);
})();
