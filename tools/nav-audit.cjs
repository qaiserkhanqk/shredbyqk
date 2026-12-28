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
  const save = () => { fs.mkdirSync(path.join(ROOT, 'docs/scenarios/six-month'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'docs/scenarios/six-month/nav-audit.json'), JSON.stringify(out, null, 1)); };
  let p; const openPage = async () => { p = await c.newPage(); p.on('pageerror', e => out.errors.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('https://shred.local/'); await p.waitForTimeout(600); };
  await openPage();
  // A few controls close or crash the page (camera screens without a camera). Reopen in the same context: saved state survives.
  const alive = async () => { if (p.isClosed()) { await openPage(); return false; } return true; };
  out.closedBy = [];
  const words = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return { all: 0, fold: 0 };
    // Inside a closed fold (<details> without open), only its summary line is on screen: Chromium still gives the hidden
    // content a size, so it was counted as if every fold were open (2026-12-09).
    const folded = n => { for (let d = n.closest('details'); d; d = d.parentElement?.closest('details')) if (!d.open && ![...d.children].some(c => c.tagName === 'SUMMARY' && c.contains(n))) return true; return false; };
    const vis = n => { const r = n.getBoundingClientRect(), cs = getComputedStyle(n); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !folded(n); };
    let all = 0, fold = 0; const w = t => (t.match(/[A-Za-z؀-ۿ0-9']+/g) || []).length;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = walker.nextNode())) { const par = n.parentElement; if (!par || !vis(par) || par.closest('[hidden]')) continue; const k = w(n.textContent); all += k; const r = par.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) fold += k; }
    const btns = [...el.querySelectorAll('button, a, input, select, textarea, [role=button]')].filter(x => vis(x) && !x.closest('[hidden]')).length;
    return { all, fold, buttons: btns, screens: Math.round(document.scrollingElement.scrollHeight / innerHeight * 10) / 10 }; }, sel);
  const screenOn = () => p.evaluate(() => document.querySelector('.screen.on')?.id || null);
  let taps = 0; const tap = async (sel, opt = {}) => { await p.click(sel, { timeout: 10000, ...opt }); taps++; await p.waitForTimeout(400); };
  const type = async (sel, v) => { await p.fill(sel, v, { timeout: 10000 }); taps++; };

  /* ---------- Sign-up: a real person's path (a man of 29). Focus "physical", first goal offered, age, height, weight; optional
     steps (posture photo, sleep and stress) skipped. Each round reads which step is showing and answers it. ---------- */
  const steps = [];
  const visibleStep = () => p.evaluate(() => { const w = document.querySelector('#welcome'); const ob = [...document.querySelectorAll('.ob')].find(x => !x.hidden && x.offsetParent);
    const el = ob || null; return el ? { id: el.id, words: (el.innerText.match(/[A-Za-z0-9']+/g) || []).length } : null; });
  const vis = sel => p.isVisible(sel).catch(() => false);
  const answer = {
    ob1: async () => { if (await vis('#welcomeName')) await type('#welcomeName', 'Ali'); await tap('#welcomeBtn'); },
    ob2: async () => tap('[data-focus=train]'), // 2026-11-28 journey: "what do you want to focus on" (was data-area)
    obTrain: async () => tap('#obTrainNext'),
    obFood: async () => tap('#obFoodSkip'),
    obGoal: async () => tap('#obGoals [data-goal] >> nth=0'),
    obSport: async () => tap('#obSports [data-obsport] >> nth=0'),
    obRole: async () => tap('#obRoles [data-obrole] >> nth=0'),
    obAbout: async () => { const g = await p.$('#aboutYou [data-about=gender][data-val=man]') || await p.$('#aboutYou [data-about=gender]'); if (g) { await g.click(); taps++; }
      if (await vis('#aboutYears')) { await type('#aboutYears', '29'); await p.dispatchEvent('#aboutYears', 'change'); }
      const per = await p.$('#aboutYou [data-about=periods]'); if (per && await per.isVisible()) { await per.click(); taps++; } await tap('#aboutNext'); },
    obBody: async () => { if (await vis('#obHeightCm')) await type('#obHeightCm', '163'); if (await vis('#obWeight')) await type('#obWeight', '72'); await tap('#obBodyNext'); },
    obPosture: async () => tap('#obPostureSkip'),
    obActivity: async () => tap('[data-steps=light]'),
    obMind: async () => tap('#obMindSkip'),
    obHealth: async () => { await tap('#obHealth [data-hpc=none]'); await tap('#obHealth [data-hps=none]'); }, // 23 Dec 2026: the health step
    ob3: async () => tap('#obDone'),
  };
  try {
    // 19 Dec 2026: the short sign-up (#obMake, tests/lib/signup.cjs) replaced the step-by-step one this script answered
    // (it stuck on ob2: no [data-focus] any more), so nothing after sign-up was reachable. Use the shared helper there,
    // counting its clicks, and keep the old path for builds that still have it.
    if (await p.isVisible('#obMake').catch(() => false)) {
      let clicks = 0; const count = () => { clicks++; }; await p.exposeFunction('__navAuditClick', count).catch(() => {});
      await p.evaluate(() => document.addEventListener('click', () => window.__navAuditClick?.(), true));
      await require('../tests/lib/signup.cjs').signUp(p, { route: 'physical', name: 'Ali', tap: 'click' }); await p.waitForTimeout(800);
      taps = clicks; out.signup = { taps, landedOn: await screenOn(), via: 'tests/lib/signup.cjs (short sign-up)', steps: null };
      throw { skip: true };
    }
    let last = null, same = 0;
    for (let k = 0; k < 25; k++) {
      const st = await visibleStep(); if (!st) break;
      same = st.id === last ? same + 1 : 0; if (same > 2) throw new Error(`stuck on sign-up step ${st.id}`);
      if (st.id !== last) steps.push(st); last = st.id;
      const fn = answer[st.id] || (async () => { const b = await p.$(`#${st.id} button:visible`); if (!b) throw new Error(`no button on ${st.id}`); await b.click(); taps++; await p.waitForTimeout(250); });
      await fn(); await p.waitForTimeout(300);
    }
    await p.waitForTimeout(600);
    out.signup = { taps, landedOn: await screenOn(), steps: steps.length, path: steps.map(x => x.id), wordsPerStep: steps.map(x => x.words), totalWords: steps.reduce((a, x) => a + x.words, 0) };
  } catch (e) { if (!e?.skip) out.signup = { taps, error: e.message.split('\n')[0], landedOn: await screenOn(), path: steps.map(x => x.id), wordsPerStep: steps.map(x => x.words) }; }
  save();
  // Close anything left open (first-run tips, sheets)
  for (const s of ['#memCard .x', '.sheet.on .close', 'dialog[open] .close']) if (await p.isVisible(s).catch(() => false)) await p.click(s).catch(() => {});

  /* ---------- Every screen: shortest tap path from Today, by breadth-first search over what is visible ---------- */
  // Home = a fresh load of the app (saved state survives). Tapping the Home tab is not enough: full-screen camera views
  // (body scan, form check) hide the tabs, and one of them would strand every later step.
  const goHome = async () => { await alive();
    await p.goto('https://shred.local/').catch(() => {}); await p.waitForSelector('#today.screen.on', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(400); };
  // Replay a tap path from Home. On a busy machine a tap can land before the screen is drawn: wait for each screen.
  // A link inside a closed "More" fold: open the fold first (that tap is not counted in the path; noted in the report).
  const unfold = sel => p.evaluate(s => { const x = document.querySelector(`.screen.on ${s}`) || document.querySelector(s); for (let d = x?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; }, sel).catch(() => {});
  const replay = async (steps, want) => { for (const st of steps) { await unfold(st); await p.click(`.screen.on ${st}, ${st}`, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500); }
    if (want && (await screenOn()) !== want) { await goHome(); for (const st of steps) { await unfold(st); await p.click(`.screen.on ${st}, ${st}`, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(900); } } };
  const links = () => p.evaluate(() => [...document.querySelectorAll('.screen.on [data-go], .tabs [data-tab], #meBtn')].filter(x => x.offsetParent && !x.closest('[hidden]')).map(x => x.id === 'meBtn' ? '#meBtn' : x.dataset.go ? `[data-go=${x.dataset.go}]` : `.tabs [data-tab=${x.dataset.tab}]`));
  const pathTo = {}; pathTo.today = []; const queue = ['today'];
  while (queue.length) {
    const from = queue.shift(); await alive(); await goHome(); await replay(pathTo[from], from);
    if ((await screenOn()) !== from) continue;
    for (const l of [...new Set(await links())]) {
      try {
      await alive(); await goHome(); await replay(pathTo[from], from);
      await unfold(l); const el = await p.$(`.screen.on ${l}`) || await p.$(l); if (!el || !(await el.isVisible())) continue;
      await el.scrollIntoViewIfNeeded().catch(() => {}); await el.click().catch(() => {}); await p.waitForTimeout(250);
      const to = await screenOn(); if (to && !(to in pathTo)) { pathTo[to] = [...pathTo[from], l]; queue.push(to); }
      } catch (e) { out.closedBy.push(`${from} → ${l}: ${e.message.split('\n')[0].slice(0, 80)}`); await alive(); }
    }
  }
  out.pathTo = pathTo; save();
  const all = await p.evaluate(() => [...document.querySelectorAll('section.screen')].map(s => s.id));
  for (const id of all) {
    if (!(id in pathTo)) { out.screens[id] = { reachable: false }; continue; }
    try {
    await alive(); await goHome(); await replay(pathTo[id], id); if ((await screenOn()) !== id) { out.screens[id] = { reachable: true, taps: pathTo[id].length, path: pathTo[id], error: 'did not open on replay' }; continue; }
    const w = await words(`#${id}`), back = await p.isVisible(`#${id} .back`).catch(() => false), tabs = await p.isVisible('.tabs').catch(() => false);
    out.screens[id] = { reachable: true, taps: pathTo[id].length, path: pathTo[id], words: w.all, wordsAboveFold: w.fold, controls: w.buttons, phoneScreensTall: w.screens, back, tabsVisible: tabs, deadEnd: !back && !tabs };
    } catch (e) { out.screens[id] = { reachable: true, taps: pathTo[id].length, path: pathTo[id], error: e.message.split('\n')[0].slice(0, 80) }; }
  }

  save();
  /* ---------- Key tasks ---------- */
  const task = async (name, fn) => { await alive(); await goHome(); taps = 0; try { const ok = await fn(); out.tasks[name] = { taps, ok: ok !== false }; } catch (e) { out.tasks[name] = { taps, ok: false, error: e.message.split('\n')[0].slice(0, 160) }; } };
  await task('Ask Muhammad a question', async () => { await tap('#chatFab'); await type('#chatText', 'what should I eat tonight'); await p.press('#chatText', 'Enter'); taps++; await p.waitForTimeout(800); return (await p.$$eval('#chatThread > *', x => x.length)) > 1; });
  await p.click('#chatClose').catch(() => {});
  await task('Log a meal by search', async () => { await tap('.tabs [data-tab=food]'); await type('#foodSearch', 'daal chawal'); await p.waitForTimeout(700);
    if (await p.isVisible('#mealAddAll').catch(() => false)) { await tap('#mealAddAll'); return true; }
    const first = await p.$('#foodResults [data-ref]'); if (!first) return false; await first.click(); taps++; await p.waitForTimeout(400);
    const add = p.locator('button:visible', { hasText: /^\s*(Add|Log)/ }).first(); if (!(await add.count())) return false; await add.click(); taps++; return true; });
  await task('Enter today\'s weight', async () => { if (await p.isVisible('#hwKg').catch(() => false)) { await type('#hwKg', '72.4'); await tap('#hwKgSave'); return true; } // Home, on a check-in day
    await tap('.tabs [data-tab=food]'); if (!(await p.$eval('#foodMore', d => d.open).catch(() => true))) await tap('#foodMore > summary'); const k = await p.$('#wkKg'); if (!k) return false; await k.scrollIntoViewIfNeeded(); await type('#wkKg', '72.4'); await tap('#wkSave'); return true; });
  await task('Start today\'s workout', async () => { for (const s of ['#hwStart', '#tcBtn', '#nextBtn', '#heroStart', '#planStart']) if (await p.isVisible(s).catch(() => false)) { await tap(s); return true; }
    await tap('.tabs [data-tab=train]'); for (const s of ['#planStart', '#startGuided', '#startCam']) if (await p.isVisible(s).catch(() => false)) { await tap(s); return true; } return false; });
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
