// Journey brief, 19 Dec 2026 (check 01 through its real UI path): "Something changed?" → Not enough time → Other
// options → "Shorter session, another day or rest" opens today's change sheet, which must offer Move to the next free
// day (it never did: the session carried the display date). Moving makes today a rest day for Home, and Undo restores
// it. Synthetic data only. Run: node tests/journey-plans-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-17T09:00:00+04:00') }); // Thursday morning
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const today = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  // Thursday and Monday are training days, so Friday is the next free day.
  await p.evaluate(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); S.plan = { ...(S.plan || {}), days: [1, 4], setAt: Date.now() - 14 * 864e5 }; S.program = { id: 'strengthBuilder', start: Date.now() - 864e5, blockStart: Date.now() - 864e5, block: 1, log: [] }; S.care = { ...(S.care || {}), pausedUntil: Date.now() + 864e5 }; localStorage.setItem(k, JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);

  await p.click('#tcChange'); await p.waitForTimeout(250);
  await p.click('#rsheetBody [data-chg="pick:time"]'); await p.waitForTimeout(200);
  if (await p.$('#rsheetBody [data-chg="more"]')) { await p.click('#rsheetBody [data-chg="more"]'); await p.waitForTimeout(200); }
  await p.click('#rsheetBody [data-chg="route:todayChange"]'); await p.waitForTimeout(400);
  if (process.env.DEBUG) console.log(await p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, sheet: document.getElementById('rsheetBody')?.innerText.slice(0, 300), S: (s => ({ plan: s.plan, program: s.program && { id: s.program.id, days: s.program.days } }))(JSON.parse(localStorage.getItem('shred_qk_v1'))) })));
  const opts = await p.$$eval('#rsheetBody [data-pc]', l => l.map(b => [b.dataset.pc, b.innerText.trim()]));
  check('the change sheet offers Move, to Friday', opts.some(([o, t]) => o === 'move' && /Friday/.test(t)), JSON.stringify(opts));
  await p.click('#rsheetBody [data-pc="move"]'); await p.waitForTimeout(400);
  const S1 = await state(), ch = Object.values(S1.planChange?.changes || {})[0];
  check('moved: the change carries today\'s date and Friday', ch?.choice === 'move' && ch.day === today && ch.after?.date === '2026-12-18', JSON.stringify(ch));
  check('moved: the record of the move uses the same date form', S1.planChange?.moved?.from === today, JSON.stringify(S1.planChange?.moved));
  const gate = await p.evaluate(async t => { const PC = await import('/js/plan-change.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return PC.dayPlan(S, t); }, today);
  check('Home reads today as a rest day (moved out)', gate.rest === true && !!gate.movedOut, JSON.stringify(gate));
  check('the Today card offers Undo for the change', /Undo/.test(await p.innerText('#tcChange').catch(() => '')), await p.innerText('#tcChange').catch(() => ''));
  await p.click('#tcChange'); await p.waitForTimeout(400);
  const S2 = await state();
  check('Undo removes the change; today is a training day again', !Object.keys(S2.planChange?.changes || {}).length, JSON.stringify(S2.planChange));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `journey-plans-ui: ${fails} failed` : 'journey-plans-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
