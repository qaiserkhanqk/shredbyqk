// How easy is Shred to get around? Measured, not guessed: taps to each screen and key task, words per screen, and
// screens with no way back. Phone-sized window (390 × 844), fresh install, synthetic person.
//   NODE_PATH=/path/to/node_modules node tools/nav-audit.cjs   → docs/scenarios/six-month/nav-audit.json (+ a table on stdout)
const { launch } = require('../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };

(async () => {
  const b = await launch(), out = { signup: {}, screens: {}, tasks: {}, errors: [] };
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.grantPermissions([]);
  let p; const openPage = async () => { p = await c.newPage(); p.on('pageerror', e => out.errors.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('https://shred.local/'); await p.waitForTimeout(600); };
  await openPage();
  // A few controls close or crash the page (camera screens without a camera). Reopen in the same context: saved state survives.
  const alive = async () => { if (p.isClosed()) { await openPage(); return false; } return true; };
  out.closedBy = [];
  const words = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return { all: 0, fold: 0 };
    const vis = n => { const r = n.getBoundingClientRect(), cs = getComputedStyle(n); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    let all = 0, fold = 0; const w = t => (t.match(/[A-Za-z؀-ۿ0-9']+/g) || []).length;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = walker.nextNode())) { const par = n.parentElement; if (!par || !vis(par) || par.closest('[hidden]')) continue; const k = w(n.textContent); all += k; const r = par.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) fold += k; }
    const btns = [...el.querySelectorAll('button, a, input, select, textarea, [role=button]')].filter(x => vis(x) && !x.closest('[hidden]')).length;
    return { all, fold, buttons: btns, screens: Math.round(el.scrollHeight / innerHeight * 10) / 10 }; }, sel);
  const screenOn = () => p.evaluate(() => document.querySelector('.screen.on')?.id || null);
  let taps = 0; const tap = async (sel, opt = {}) => { await p.click(sel, { timeout: 3000, ...opt }); taps++; await p.waitForTimeout(250); };
  const type = async (sel, v) => { await p.fill(sel, v, { timeout: 3000 }); taps++; };

  /* ---------- Sign-up: the shortest honest path (body details filled in, the rest skipped) ---------- */
  const steps = [];
  const stepWords = async () => { const w = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open], .sheet.on, .ob.on, #welcome, #aboutYou')].find(x => x.offsetParent || x.open); return d ? (d.innerText.match(/[A-Za-z0-9']+/g) || []).length : 0; }); steps.push(w); };
  try {
    await stepWords(); await type('#welcomeName', 'Ayesha'); await tap('#welcomeBtn');
    await stepWords(); await tap('[data-area=physical]');
    await stepWords(); await tap('#aboutYou [data-about=gender]', { strict: false }).catch(async () => { await tap('#aboutYou button >> nth=1'); });
    if (await p.isVisible('#aboutYears').catch(() => false)) { await type('#aboutYears', '29'); await p.dispatchEvent('#aboutYears', 'change'); }
    if (await p.isVisible('#aboutPeriods').catch(() => false)) await tap('#aboutPeriods [data-about=periods]').catch(() => {});
    await tap('#aboutNext');
    await stepWords();
    for (const s of ['#obBodySkip', '#obPostureSkip', '[data-steps=light]', '#obMindSkip']) if (await p.isVisible(s).catch(() => false)) { await tap(s); await stepWords(); }
    // whatever is left before Done (the flow changes as features are added): press the visible primary button until Today
    for (let k = 0; k < 6 && (await screenOn()) !== 'today' && !(await p.isVisible('#obDone').catch(() => false)); k++) { const nx = await p.$('dialog[open] .cta:visible, .ob.on .cta:visible'); if (!nx) break; await nx.click(); taps++; await p.waitForTimeout(250); await stepWords(); }
    if (await p.isVisible('#obDone').catch(() => false)) await tap('#obDone');
    await p.waitForTimeout(700);
    out.signup = { taps, landedOn: await screenOn(), wordsPerStep: steps, steps: steps.length };
  } catch (e) { out.signup = { taps, error: e.message.split('\n')[0], landedOn: await screenOn(), wordsPerStep: steps }; }
  // Close anything left open (first-run tips, sheets)
  for (const s of ['#memCard .x', '.sheet.on .close', 'dialog[open] .close']) if (await p.isVisible(s).catch(() => false)) await p.click(s).catch(() => {});

  /* ---------- Every screen: shortest tap path from Today, by breadth-first search over what is visible ---------- */
  const goHome = async () => { await p.click('.tabs [data-tab=today]').catch(() => {}); await p.waitForTimeout(200); };
  const links = () => p.evaluate(() => [...document.querySelectorAll('.screen.on [data-go], .tabs [data-tab]')].filter(x => x.offsetParent && !x.closest('[hidden]')).map(x => x.dataset.go ? `[data-go=${x.dataset.go}]` : `.tabs [data-tab=${x.dataset.tab}]`));
  const pathTo = {}; pathTo.today = []; const queue = ['today'];
  while (queue.length) {
    const from = queue.shift(); await alive(); await goHome(); for (const s of pathTo[from]) await p.click(`.screen.on ${s}, ${s}`, { timeout: 2000 }).catch(() => {}), await p.waitForTimeout(150);
    if ((await screenOn()) !== from) continue;
    for (const l of [...new Set(await links())]) {
      try {
      await alive(); await goHome(); for (const s of pathTo[from]) await p.click(`.screen.on ${s}, ${s}`, { timeout: 2000 }).catch(() => {}), await p.waitForTimeout(150);
      const el = await p.$(`.screen.on ${l}`) || await p.$(l); if (!el || !(await el.isVisible())) continue;
      await el.scrollIntoViewIfNeeded().catch(() => {}); await el.click().catch(() => {}); await p.waitForTimeout(250);
      const to = await screenOn(); if (to && !(to in pathTo)) { pathTo[to] = [...pathTo[from], l]; queue.push(to); }
      } catch (e) { out.closedBy.push(`${from} → ${l}: ${e.message.split('\n')[0].slice(0, 80)}`); await alive(); }
    }
  }
  const all = await p.evaluate(() => [...document.querySelectorAll('section.screen')].map(s => s.id));
  for (const id of all) {
    if (!(id in pathTo)) { out.screens[id] = { reachable: false }; continue; }
    try {
    await alive(); await goHome(); for (const s of pathTo[id]) await p.click(`.screen.on ${s}, ${s}`, { timeout: 2000 }).catch(() => {}), await p.waitForTimeout(150);
    const w = await words(`#${id}`), back = await p.isVisible(`#${id} .back`).catch(() => false), tabs = await p.isVisible('.tabs').catch(() => false);
    out.screens[id] = { reachable: true, taps: pathTo[id].length, path: pathTo[id], words: w.all, wordsAboveFold: w.fold, controls: w.buttons, phoneScreensTall: w.screens, back, tabsVisible: tabs, deadEnd: !back && !tabs };
    } catch (e) { out.screens[id] = { reachable: true, taps: pathTo[id].length, path: pathTo[id], error: e.message.split('\n')[0].slice(0, 80) }; }
  }

  /* ---------- Key tasks ---------- */
  const task = async (name, fn) => { await alive(); await goHome(); taps = 0; try { const ok = await fn(); out.tasks[name] = { taps, ok: ok !== false }; } catch (e) { out.tasks[name] = { taps, ok: false, error: e.message.split('\n')[0].slice(0, 160) }; } };
  await task('Ask Muhammad a question', async () => { await tap('#chatFab'); await type('#chatText', 'what should I eat tonight'); await p.press('#chatText', 'Enter'); taps++; await p.waitForTimeout(800); return (await p.$$eval('#chatThread > *', x => x.length)) > 1; });
  await p.click('#chatClose').catch(() => {});
  await task('Log a meal by search', async () => { await tap('.tabs [data-tab=food]'); await type('#foodSearch', 'daal chawal'); await p.waitForTimeout(500); const first = await p.$('#food .result button, #food [data-add], #food .food-row button'); if (!first) return false; await first.click(); taps++; await p.waitForTimeout(300); const conf = await p.$('dialog[open] .cta, .sheet.on .cta'); if (conf) { await conf.click(); taps++; } return true; });
  await task('Enter today\'s weight', async () => { await tap('.tabs [data-tab=food]'); if (!(await p.isVisible('#foodWeight').catch(() => false))) return false; await type('#foodWeight', '72.4'); await p.press('#foodWeight', 'Enter'); taps++; return true; });
  await task('Start today\'s workout', async () => { await tap('.tabs [data-tab=train]'); for (const s of ['#planStart', '#startGuided', '#startCam']) if (await p.isVisible(s).catch(() => false)) { await tap(s); return true; } return false; });
  await task('Open rehab', async () => { for (const s of pathTo.rehab || []) await tap(`.screen.on ${s}, ${s}`); return (await screenOn()) === 'rehab'; });
  await task('Open cycle tracking', async () => { for (const s of pathTo.cycle || []) await tap(`.screen.on ${s}, ${s}`); return (await screenOn()) === 'cycle'; });
  out.errors = [...new Set(out.errors)].slice(0, 10);
  fs.mkdirSync(path.join(ROOT, 'docs/scenarios/six-month'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'docs/scenarios/six-month/nav-audit.json'), JSON.stringify(out, null, 1));
  console.log('Sign-up:', JSON.stringify(out.signup));
  console.log('| Screen | Taps from Today | Words | Words above the fold | Controls | Phone screens tall | Back link | Dead end |');
  for (const [id, s] of Object.entries(out.screens)) console.log(`| ${id} | ${s.reachable ? s.taps : 'not reachable'} | ${s.words ?? ''} | ${s.wordsAboveFold ?? ''} | ${s.controls ?? ''} | ${s.phoneScreensTall ?? ''} | ${s.back ? 'yes' : 'no'} | ${s.deadEnd ? 'YES' : ''} |`);
  for (const [k, v] of Object.entries(out.tasks)) console.log(`${k}: ${v.ok ? `${v.taps} taps` : `FAILED after ${v.taps} taps ${v.error || ''}`}`);
  if (out.errors.length) console.log('Page errors:', out.errors);
  await b.close();
})();
