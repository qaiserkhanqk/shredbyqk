// Clinician review mode (QK, 2026-12-06): one switch in Me › Settings shows every feature for a doctor's review,
// and switching it off puts the person's own settings back. Synthetic only.
// Run: node tests/review-mode-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await finishSignUp(p);
  const vis = sel => p.isVisible(sel).catch(() => false);

  // A man who chose calm at sign-up: no Cycle tab, no rehab or Performance Lab tiles.
  await p.evaluate(() => { window.__shred.S.profile.gender = 'man'; });
  check('before: no Cycle tab and no banner', !(await vis('.tabs [data-tab=cycle]')) && !(await vis('#reviewBanner')));

  await p.click('#meBtn'); await p.waitForTimeout(300);
  await p.check('#reviewMode'); await p.waitForTimeout(400);
  check('on: the banner says every feature is on and wording awaits review', (await vis('#reviewBanner')) && /awaiting clinician review/.test(await p.textContent('#reviewBanner')));
  check('on: the Cycle tab shows, even for a man', await vis('.tabs [data-tab=cycle]'));
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  check('on: Training shows the rehab and Performance Lab tools', !(await p.$eval('#rehabTools', e => e.hidden)) && !(await p.$eval('#athleteTools', e => e.hidden)));
  await p.click('.tabs [data-tab=cycle]'); await p.waitForTimeout(400);
  check('on: the cycle screen opens', await p.$eval('#cycle', e => e.classList.contains('on')));
  check('on: every cycle feature flag is on', await p.evaluate(async () => { const m = await import('./js/cycle/flags.js'); return Object.values(m.readFlags()).every(Boolean); }));
  await p.reload(); await p.waitForTimeout(800);
  check('on: it survives a reload', await vis('#reviewBanner') && await vis('.tabs [data-tab=cycle]'));

  await p.click('#meBtn'); await p.waitForTimeout(300);
  await p.uncheck('#reviewMode'); await p.waitForTimeout(400);
  check('off: banner and Cycle tab gone', !(await vis('#reviewBanner')) && !(await vis('.tabs [data-tab=cycle]')));
  check('off: his own flags are back (all off)', await p.evaluate(async () => { const m = await import('./js/cycle/flags.js'); return !Object.values(m.readFlags()).some(Boolean); }));
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  check('off: rehab and Performance Lab tiles hidden again', (await p.$eval('#rehabTools', e => e.hidden)) && (await p.$eval('#athleteTools', e => e.hidden)));

  check('no JavaScript errors', !errs.length, errs.join(' | '));
  console.log(fails ? `${fails} of ${count} FAILED` : `ALL PASS (${count})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
