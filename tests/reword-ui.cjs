// Browser test: the optional "Reword with Muhammad" toggle on the coach dashboard's "This week" card.
// Off by default (no calls made); on, reworded lines show only when every number survived; a reply that changes a
// number keeps the lines as built. The chat server is faked (cloud-config.js is served with a CHAT endpoint).
// Run: NODE_PATH=<playwright> node tests/reword-ui.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [], calls = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', r => {
    const u = new URL(r.request().url()); let p = u.pathname; if (p === '/') p = '/index.html';
    if (p === '/chat') {
      const q = JSON.parse(r.request().postData() || '{}'); calls.push(q);
      // Bilal's lines (he marked a sore knee) come back with a changed number; everyone else's are faithful.
      // Sore areas are never sent for rewording now (13 Dec 2026 review, coach.md C2), so Bilal is told apart by his short
      // nights (dash.js demo: 5.9 h). 14 Dec 2026: skipped days depend on the weekday (on a Monday Sara also skips upper-body
      // days), so they no longer pick him out.
      const tamper = q.lines.some(l => /5\.9 h a night/.test(l));
      const lines = q.lines.map(l => tamper ? l.replace(/\d+/, n => String(+n + 1)) : `Summary: ${l}`);
      return r.fulfill({ status: 200, body: JSON.stringify({ lines }), headers: { 'content-type': 'application/json' } });
    }
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(f);
    if (p === '/js/cloud-config.js') body = String(body).replace(/export const CHAT = \{\s*endpoint: '',/, "export const CHAT = {\n  endpoint: 'https://shred.local/chat',");
    r.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const q = await c.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1200);
  const text = sel => q.evaluate(s => document.querySelector(s)?.textContent || '', sel);
  check('toggle is there and off by default', await q.evaluate(() => { const x = document.querySelector('#wsReword'); return !!x && !x.checked && !x.disabled; }));
  check('off: no calls to Muhammad, lines as built', calls.length === 0 && !/Summary:/.test(await text('#cdWeekList')));
  await q.check('#wsReword'); await q.waitForTimeout(800);
  // 27 Dec 2026, deliberate: the client's id goes too, so the server can check they are this coach's client and said yes to AI.
  // "In short:" became "Summary:" in the fake reply: "short" now counts as a side of a target (js/summary-reword.js KINDS).
  check('on: one call per client with only the lines and whose they are', calls.length >= 3 && calls.every(x => x.task === 'reword-summary' && Array.isArray(x.lines) && typeof x.client === 'string' && Object.keys(x).sort().join() === 'client,lines,task'), JSON.stringify(calls[0]));
  check('on: the note says what happens to a changed number', /changes or leaves out a number is shown as built/.test(await text('#wsRewordNote')), await text('#wsRewordNote'));
  const sara = () => q.evaluate(() => [...document.querySelectorAll('.ws-client')].find(x => /Sara/.test(x.innerText))?.innerText || '');
  const bilal = () => q.evaluate(() => [...document.querySelectorAll('.ws-client')].find(x => /Bilal/.test(x.innerText))?.innerText || '');
  check('faithful reply: Sara\'s lines reworded and tagged', /reworded by Muhammad/.test(await sara()) && /Summary:/.test(await q.evaluate(() => [...document.querySelectorAll('.ws-client')].find(x => /Sara/.test(x.innerText)).querySelector('.ws-lines').textContent)), await sara());
  check('…the original line is kept behind each reworded line', await q.evaluate(() => { const d = [...document.querySelectorAll('.ws-client')].find(x => /Sara/.test(x.innerText)); d.open = true; const l = d.querySelector('.ws-line'); l.open = true; return /Original line/.test(l.innerText); }));
  check('changed number: Bilal\'s lines stay as built, not tagged', !/reworded by Muhammad/.test(await bilal()) && await q.evaluate(() => !/Summary:/.test([...document.querySelectorAll('.ws-client')].find(x => /Bilal/.test(x.innerText)).textContent)), await bilal());
  await q.uncheck('#wsReword'); await q.waitForTimeout(300);
  check('off again: lines as built for everyone, choice remembered', !/Summary:/.test(await text('#cdWeekList')) && await q.evaluate(() => localStorage.getItem('qk_ws_reword') === '0'));
  const banned = /accurate|validated|approved|unlock|elevate|revolutionis|game-changer/i;
  check('no banned words on the card', !banned.test(await text('#cdWeek')));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `reword-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
