// 26 Dec 2026 (Mind and Digital Twin brief): real-browser checks at phone size, shipped defaults, synthetic data only.
// Run one part: PART=support|shortcut|focus|tasks|alert node tests/mind-twin-ui.cjs (no PART: all of them).
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
const PARTS = {};

/** A signed-up phone. at: the clock, ticking; paused: the test moves time by hand. */
async function phone(b, { at = '2026-12-23T09:00:00+04:00' } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date(at) });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  p.errs = errs; p.vis = s => p.isVisible(s).catch(() => false);
  p.S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  p.edit = async fn => { await p.evaluate(`(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); (${fn})(S); localStorage.setItem(k, JSON.stringify(S)); })()`); await p.reload(); await p.waitForTimeout(900); };
  p.home = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400); };
  p.done = async () => { check('no page errors', errs.length === 0, errs.join(' | ')); await c.close(); };
  return p;
}

PARTS.support = async b => {
  const p = await phone(b);
  await p.edit(S => { const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    S.moodLog = [4, 3, 2, 1, 0].map(i => { const at = Date.now() - i * 864e5 - 60e3; return { day: day(at), at, mood: 2 }; });
    S.twin = { ...(S.twin || {}), plan: { v: 1, at: Date.now() - 1000, cats: { mind: true }, rev: 1 } }; });
  await p.home();
  check('five low days: the care card is on Home', await p.vis('#moodCareHome'));
  check('…with the ambulance numbers and a route to a person', /998/.test(await p.innerText('#moodCareHome')) && await p.vis('#moodCareHome [data-mood=qk]'));
  const m = await p.evaluate(() => globalThis.__qkDecision?.().departments.mind);
  check('the Twin has Mind permission and says a check-in was recorded, never "No action needed."', m && m.withheld === false && m.line === 'Mood check-in recorded.', JSON.stringify(m));
  // The department list sits in a closed "details", so its words are read from the page, open or not.
  await p.click('#tcWhyToday'); await p.waitForTimeout(300);
  const li = await p.$$eval('#rsheetBody li', xs => xs.map(x => x.textContent.trim()).filter(x => /^Mind/.test(x)));
  check('"Why today?" shows the neutral line for Mind', li.length === 1 && /Mood check-in recorded\./.test(li[0]) && !/No action needed/.test(li[0]), JSON.stringify(li));
  await p.done();
};

(async () => {
  const b = await launch();
  for (const [k, f] of Object.entries(PARTS)) { if (process.env.PART && process.env.PART !== k) continue; console.log(`--- ${k}`); try { await f(b); } catch (e) { check(`${k} ran to the end`, false, e.message); } }
  await b.close(); console.log(fails ? `${fails} FAILED` : 'mind-twin-ui: all pass'); process.exit(fails ? 1 : 0);
})();
