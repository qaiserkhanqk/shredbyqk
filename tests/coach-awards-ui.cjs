// Coach dashboard month-end awards (brief §7), demo mode with sample data and a frozen clock.
// Run: NODE_PATH=<playwright> TZ=Asia/Dubai node tests/coach-awards-ui.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function open(time, w = 390) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.clock.install({ time: new Date(time) });
    await p.goto('https://shred.local/coach.html'); await p.waitForTimeout(900);
    return { c, p };
  }
  // Mid-month: December is running, so the panel shows November's awards, and the live list has no Record buttons.
  let { c, p } = await open('2026-12-15T14:00:00+04:00');
  const t1 = await p.textContent('#cbAwards');
  check('mid-month: no Record buttons on the running month', (await p.$$('#cbList [data-award]')).length === 0);
  check('mid-month: the panel is about the month that has closed (November)', /Month-end awards/.test(t1) && /Nov/.test(t1), t1.slice(0, 200));
  await c.close();
  // In the 24-hour grace after the December board closes (Mon 4 Jan 2027): preview, no Confirm yet.
  ({ c, p } = await open('2027-01-04T10:00:00+04:00'));
  const t2 = await p.textContent('#cbAwards');
  check('grace: December shown, waiting for late syncs, nothing to confirm', /Dec/.test(t2) && /late syncs/.test(t2) && (await p.$$('#cbAwards [data-award]')).length === 0, t2.slice(0, 200));
  await c.close();
  // Review: confirm 1st, a second tap does nothing new, then mark given.
  ({ c, p } = await open('2027-01-05T12:00:00+04:00'));
  const t3 = await p.textContent('#cbAwards');
  const btns = await p.$$('#cbAwards [data-award]');
  check('review: proposed places with Confirm buttons', btns.length >= 1 && /ready for your review/.test(t3), t3.slice(0, 300));
  const first = await p.$('#cbAwards [data-award][data-place="1"]');
  const who = first && await first.getAttribute('data-award');
  if (first) { await first.click(); await p.waitForTimeout(300); }
  const t4 = await p.textContent('#cbAwards');
  check('confirm 1st: shown as Confirmed with "Mark given"', /Confirmed/.test(t4) && !!(await p.$('#cbAwards [data-do=fulfil]')), t4.slice(0, 300));
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('qk_demo_rewards') || '[]'));
  check('one award stored for that member and place', saved.filter(r => r.place === 1).length === 1 && saved[0].client_id === who && saved[0].status === 'confirmed', JSON.stringify(saved));
  check('the same member is not offered another place', (await p.$$(`#cbAwards [data-award="${who}"]:not([data-do])`)).length === 0);
  await p.click('#cbAwards [data-do=fulfil]'); await p.waitForTimeout(300);
  check('mark given: Given ✓', /Given ✓/.test(await p.textContent('#cbAwards')));
  await p.reload(); await p.waitForTimeout(900);
  check('after a reload the award is still given, and still one', /Given ✓/.test(await p.textContent('#cbAwards')) && (await p.evaluate(() => JSON.parse(localStorage.getItem('qk_demo_rewards')).length)) === 1);
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(200);
  check('320 px: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await c.close();
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `coach awards: all pass (${count})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
