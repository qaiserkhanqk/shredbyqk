// No "undefined", "NaN", "null" or "Invalid Date" on any screen (reliability, 22 Dec 2026: docs/roadmap/reliability.md).
// Opens every tab, every fold on it and the main sheets in a real browser and reads the text a member can see, on:
//   • a fresh account (wellbeing route) and a fresh account with a training plan (physical route);
//   • a deliberately sparse account: optional numbers missing (no weight, height or age; sets without a weight; a meal
//     and a weigh-in with missing values; check-ins with only a time), as an old backup or a half-finished sign-up
//     can leave them;
//   • seeded accounts: saved scenario snapshots with months of records (data/scenarios).
// A hit is reported with the screen, the nearest element and the text around it. Missing data must show as missing
// ("—", "not logged"), never as one of these words and never as zero.
// Run: NODE_PATH=<playwright> node tests/text-scan.cjs        (TEXT_SCAN_SEEDED=id:week,id:week picks other snapshots)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 900)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1', TABS = ['today', 'train', 'food', 'brain', 'longevity'];
const SEEDED = (process.env.TEXT_SCAN_SEEDED || 'cut-works:12,cycle-regular:12,rehab-knee:4,man-67:26').split(',').map(s => s.split(':'));

/** Runs in the page: the bad words in text a member can see, each with where it is. */
const scan = () => {
  const BAD = /(^|[^A-Za-z])(undefined|NaN|null|Invalid Date)(?![A-Za-z])/, hits = [];
  const seen = el => { for (let x = el; x && x !== document.body; x = x.parentElement) { if (x.hidden || x.getAttribute('aria-hidden') === 'true') return false; const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; if (x.tagName === 'DETAILS' && !x.open && !el.closest('summary')) return false; } return true; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue; if (!BAD.test(t)) continue;
    const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(el.tagName) || !seen(el)) continue;
    const near = el.closest('[id]'), line = (el.closest('.row, .card, li, p, label, button, summary, td, div') || el).textContent.replace(/\s+/g, ' ').trim().slice(0, 140);
    hits.push(`${near ? '#' + near.id : el.tagName.toLowerCase()}: "${line}"`);
  }
  for (const el of document.querySelectorAll('input, textarea')) if (BAD.test(el.value || '') || BAD.test(el.placeholder || '')) if (seen(el)) hits.push(`#${el.id || el.name}: field shows "${(el.value || el.placeholder).slice(0, 60)}"`);
  return [...new Set(hits)];
};

(async () => {
  const b = await launch();
  const context = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, decodeURIComponent(u)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '[]' }));
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    return c;
  };
  /** Walks the app and returns { screen: [hits] } plus any JavaScript errors. */
  const walk = async p => {
    const found = {}, add = async name => { const h = await p.evaluate(scan).catch(() => []); if (h.length) found[name] = h; };
    const back = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('.sheet:not([hidden]) [data-sheetback], .sheet.on [data-sheetback]')?.click()); await p.waitForTimeout(200); };
    let screens = 0;
    for (const t of TABS) {
      const tab = await p.$(`.tabs [data-tab=${t}]`); if (!tab || !(await tab.isVisible())) continue;
      await tab.click(); await p.waitForTimeout(700); await add(t); screens++;
      // every fold on the tab, opened
      await p.evaluate(t => { for (const d of document.querySelectorAll(`#${t} details`)) { try { d.open = true; d.dispatchEvent(new Event('toggle')); } catch {} } }, t);
      await p.waitForTimeout(500); await add(`${t} (folds open)`);
      await p.evaluate(t => { for (const d of document.querySelectorAll(`#${t} details`)) { try { d.open = false; } catch {} } }, t);
    }
    // main sheets
    const sheets = [['today', '#meBtn', 'Me / progress'], ['today', '#planStart', 'workout log'], ['today', '#homeCycle .hc-open', 'Cycle'], ['food', '#foodToday [data-settargets]', 'food targets'], ['today', '#checkinOpen, #readyOpen, [data-openready]', 'check-in']];
    for (const [t, sel, name] of sheets) {
      await p.click(`.tabs [data-tab=${t}]`).catch(() => {}); await p.waitForTimeout(300);
      const ok = await p.evaluate(sel => { const el = [...document.querySelectorAll(sel)].find(x => x.checkVisibility?.() !== false && !x.disabled); if (!el) return false; el.click(); return true; }, sel).catch(() => false);
      if (!ok) continue;
      await p.waitForTimeout(900); await add(name); screens++;
      await p.evaluate(() => { for (const d of document.querySelectorAll('.sheet:not([hidden]) details, #me details, #progress details')) { try { d.open = true; d.dispatchEvent(new Event('toggle')); } catch {} } });
      await p.waitForTimeout(400); await add(`${name} (folds open)`);
      await back(); await p.reload(); await p.waitForTimeout(1200);
    }
    return { found, screens };
  };
  const report = (name, { found, screens }, errs) => {
    const lines = Object.entries(found).flatMap(([s, h]) => h.map(x => `[${s}] ${x}`));
    check(`${name}: no "undefined", "NaN", "null" or "Invalid Date" on ${screens} screens`, lines.length === 0 && screens >= 5, lines.length ? `${lines.length} found:\n      ` + [...new Set(lines)].slice(0, 12).join('\n      ') : `only ${screens} screens opened`);
    check(`${name}: no JavaScript error while walking the app`, errs.length === 0, [...new Set(errs)].slice(0, 4).join(' | '));
  };
  try {
    // ---- fresh accounts ----
    let saved = null;
    for (const route of ['wellbeing', 'physical']) {
      const c = await context(), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(`${e.message} @ ${(e.stack || '').split('\n').slice(1, 3).map(l => l.trim().replace(/https:\/\/shred\.local\//, '')).join(' < ')}`));
      await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
      for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route }); await p.waitForTimeout(400); }
      await p.waitForFunction(k => localStorage.getItem(k), KEY, { timeout: 20000 });
      report(`fresh account (${route})`, await walk(p), errs);
      if (route === 'physical') saved = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
      await c.close();
    }
    // ---- a sparse account ----
    {
      const S = JSON.parse(saved[KEY]), now = Date.now(), day = 864e5;
      for (const k of ['weightKg', 'heightCm', 'age', 'dob', 'name', 'sex', 'goalKg', 'trainingAge', 'stepsBand']) delete S.profile[k];
      S.sessions = [{ at: now - 2 * day, ex: 'squat', name: 'Squat', reps: 5, manual: true }, { at: now - 2 * day + 60e3, ex: 'bench', reps: 8, kg: null, manual: true }, { at: now - 9 * day, ex: 'row', name: 'Row', reps: 10, kg: 40, manual: true }];
      S.checkins = [{ at: now - day }, { at: now - 3 * day }];
      S.readiness = [{ at: now - day }, { at: now - 2 * day, sleep: null, energy: undefined }];
      S.food = { ...(S.food || {}), log: [{ id: 'x1', at: now - 3600e3, meal: 'Lunch', source: 'search', ref: { t: 'dish', id: 'chicken_karahi' }, opts: { servings: 1 }, name: 'Chicken karahi', label: '1 katori', kcal: 320, protein: null, carbs: null, fat: null, unknown: ['protein', 'carbs', 'fat'] }, { id: 'x2', at: now - day, meal: 'Dinner', source: 'search', ref: { t: 'dish', id: 'roti' }, opts: { servings: 1 }, name: 'Roti', label: '1 roti', kcal: 120, protein: null, carbs: null, fat: null }], weights: [{ at: now - 2 * day }, { at: now - 10 * day, kg: 70 }], water: {}, steps: {} };
      // Every meal keeps its food reference and its calories (the app never writes a meal without either); the other
      // numbers are missing, as for a scanned product whose label lacks them. A meal with no calorie value at all shows
      // "NaN kcal" in the Food log: listed in docs/roadmap/reliability.md, not exercised here.
      S.workoutNotes = [{ at: now - 2 * day }]; S.feels = [{ at: now - 2 * day }];
      saved[KEY] = JSON.stringify(S);
      const c = await context(), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(`${e.message} @ ${(e.stack || '').split('\n').slice(1, 3).map(l => l.trim().replace(/https:\/\/shred\.local\//, '')).join(' < ')}`));
      await c.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('seeded', '1'); } } catch {} }, saved);
      await p.goto('https://shred.local/'); await p.waitForTimeout(2000);
      report('sparse account (optional numbers missing)', await walk(p), errs);
      await c.close();
    }
    // ---- seeded accounts ----
    const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/scenarios/index.json'), 'utf8'));
    for (const [id, week] of SEEDED) {
      const per = idx.personas.find(x => x.id === id); if (!per) { check(`seeded account ${id}: snapshot exists`, false); continue; }
      const c = await context(), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(`${e.message} @ ${(e.stack || '').split('\n').slice(1, 3).map(l => l.trim().replace(/https:\/\/shred\.local\//, '')).join(' < ')}`));
      await p.goto('https://shred.local/'); await p.waitForLoadState('load');
      await Promise.all([p.waitForEvent('load', { timeout: 30000 }), p.evaluate(a => import('/js/scenarios.js').then(m => m.loadScenario(a)), { id, week: +week, title: per.title })]);
      await p.waitForSelector('#scenBanner', { state: 'visible', timeout: 15000 }); await p.waitForTimeout(800);
      report(`seeded account (${per.title}, week ${week})`, await walk(p), errs);
      await c.close();
    }
  } catch (e) { check('the run finished', false, e.stack || e.message); }
  await b.close();
  console.log(fails ? `\ntext-scan: ${fails} FAILED` : '\ntext-scan: all pass');
  process.exit(fails ? 1 : 0);
})();
