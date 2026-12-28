// Performance lab for everyone (QK, 2026-12-06): a gym sign-up can reach the sport tools from a line at the bottom of
// Training, or by picking "Train for a sport" under Me → Profile → Also working on (which shows them on Training).
// Run: node tests/perf-lab.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const tap = async sel => { await p.$eval(sel, el => { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) if (!el.closest('summary') || el.closest('summary').parentElement !== d) d.open = true; el.scrollIntoView({ block: 'center' }); }); /* opens folds such as Training's "More" (2026-12-09) */ await p.click(sel); await p.waitForTimeout(350); };
  const train = async () => { await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400); };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // A gym client: general fitness, a gym programme, no sport picked.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.area = 'physical'; S.profile.also = []; delete S.athlete; S.program = { id: 'strengthBuilder', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await train();

  check('gym client: the sport section is hidden on Training', !(await vis('#athleteTools')));
  await p.evaluate(() => { const d = document.querySelector('#progSwitch'); if (d) d.open = true; }); // under "Other programmes" (QK 2026-12-11)
  check('…and no Performance lab line either: it is for athletes only (QK 2026-12-12)', !(await vis('#perfLabBtn')));
  await p.evaluate(() => document.querySelector('#perfLabBtn').click()); // the sheet itself, still reachable from code
  check('the line opens the Performance lab: sport programme, Combine and 3D Lab', await vis('#rsheet [data-perf=sport]') && await vis('#rsheet [data-perf=combine]') && await vis('#rsheet [data-perf=lab]'));
  check('…every sport the app lists is named', /Cricket/.test(await text('#rsheet [data-perf=sport]')) && /Football/.test(await text('#rsheet [data-perf=sport]')) && /HYROX/.test(await text('#rsheet [data-perf=sport]')));
  await tap('#rsheet [data-perf=sport]');
  check('"Train for your sport" opens the sport picker', await vis('#rsheet .sport-grid [data-sport=football]'));
  await tap('#rsheetBack'); await p.evaluate(() => { const d = document.querySelector('#progSwitch'); if (d) d.open = true; }); await p.evaluate(() => document.querySelector('#perfLabBtn').click()); await p.waitForTimeout(250); await tap('#rsheet [data-perf=combine]');
  check('"Athlete Combine" opens the Combine', await p.evaluate(() => document.querySelector('#combine')?.classList.contains('on')) && await p.evaluate(() => document.querySelector('#rsheet').hidden));
  await train(); await p.evaluate(() => { const d = document.querySelector('#progSwitch'); if (d) d.open = true; }); await p.evaluate(() => document.querySelector('#perfLabBtn').click()); await p.waitForTimeout(250); await tap('#rsheet [data-perf=pin]');
  check('"Show these on Training" adds "Train for a sport" to Also working on', ((await S()).profile.also || []).includes('sport') && /Shown on Training/.test(await text('#rsheet [data-perf=pin]')));
  await tap('#rsheetBack');
  check('…and the sport section now shows on Training, after a reload too', await vis('#athleteTools') && await (async () => { await p.reload(); await p.waitForTimeout(700); await train(); return vis('#athleteTools'); })());
  // Me → Profile → Also working on: the chip turns it off and on again.
  const chip = '#pAlso [data-id=sport]';
  check('Me → Profile → Also working on lists "Train for a sport", switched on', await p.evaluate(s => { const e = document.querySelector(s); return !!e && /Train for a sport/.test(e.textContent) && e.getAttribute('aria-pressed') === 'true'; }, chip));
  await p.evaluate(s => document.querySelector(s).click(), chip); await p.waitForTimeout(300);
  check('…tapping it off hides the sport section again', !((await S()).profile.also || []).includes('sport') && !(await vis('#athleteTools')));
  await p.evaluate(s => document.querySelector(s).click(), chip); await p.waitForTimeout(300); await train();
  check('…and on shows it, with Home\'s "Also today" step pointing to the Combine', await vis('#athleteTools') && await p.evaluate(() => !!document.querySelector('#alsoCard [data-go=combine]')));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'perf-lab: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
