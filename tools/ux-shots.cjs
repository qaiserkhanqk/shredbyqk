// UX screenshots of every main screen at 390×844 (iPhone) and 320 wide, with demo data in a throwaway profile.
// For layout reviews (docs/ux-clean-2026-12-11.md); not a test. Never QK's phone data.
// Run: NODE_PATH=$PWD/node_modules node tools/ux-shots.cjs <out-dir>     e.g. docs/screenshots/ux-after
const { launch } = require('../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs/screenshots/ux-shots'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/json' };
const DAY = 864e5;
const FLAGS = { cycleTracking: true, phaseEducation: true, patternInsights: true, symptomForecast: true, quickSuggestions: true, sensorPrompts: true, comfortSuggestions: true };
const SIZES = [['390', { width: 390, height: 844 }], ['320', { width: 320, height: 640 }]];


// Optional contrast scan (CONTRAST=1): every visible text element against the colour behind it (solid backgrounds
// composited up the tree; elements over a gradient or image are listed as "unsure"). WCAG AA: 4.5, or 3 for large text.
const SCAN = () => {
  const rgba = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const over = (top, bot) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + bot[i] * (1 - a)).concat(1); };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    let fg = rgba(cs.color), op = 1, unsure = false, stack = [];
    for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); op *= +s.opacity; if (s.backgroundImage !== 'none' && !stack.length) unsure = true; const b = rgba(s.backgroundColor); if (b && b[3] > 0) { stack.push(b); if (b[3] >= 1) break; } }
    let bg = [6, 7, 8, 1]; for (const b of stack.reverse()) bg = over(b, bg);
    fg = over([fg[0], fg[1], fg[2], fg[3] * op], bg);
    const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
    const k = ratio(fg, bg); if (k < (big ? 3 : 4.5)) out.push({ text: el.textContent.trim().slice(0, 40), cls: `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].join('.') : ''}`, color: cs.color, ratio: +k.toFixed(2), unsure });
  }
  return out;
};
const CONTRAST = {};
async function run(b, tag, viewport) {
  const dir = path.join(OUT, tag); fs.mkdirSync(dir, { recursive: true });
  const c = await b.newContext({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  await c.addInitScript(f => localStorage.setItem('shred_flags_v1', JSON.stringify(f)), FLAGS);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const wait = ms => p.waitForTimeout(ms);
  const shot = async (name, { full = true, sel } = {}) => {
    await wait(350);
    const sw = await p.evaluate(() => document.scrollingElement.scrollWidth);
    if (sw > viewport.width + 1) console.log(`  ${tag}/${name}: ${sw - viewport.width}px wider than the screen`);
    try {
      if (sel) { const el = await p.$(sel); if (el && await el.isVisible()) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(dir, name + '.png') }); return; } }
      await p.evaluate(() => window.scrollTo(0, 0));
      const h = await p.evaluate(() => document.scrollingElement.scrollHeight);
      await p.screenshot({ path: path.join(dir, name + '.png'), fullPage: full, clip: full && h > 5000 ? { x: 0, y: 0, width: viewport.width, height: 5000 } : undefined });
    } catch (e) { console.log(`  ${tag}/${name}: ${e.message.split('\n')[0]}`); }
    if (process.env.CONTRAST && tag === '390') CONTRAST[name] = await p.evaluate(SCAN).catch(e => [{ error: e.message }]);
  };
  const go = id => p.evaluate(id => { const x = document.createElement('button'); x.dataset.go = id; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, id).then(() => wait(700));
  const tab = id => p.evaluate(id => document.querySelector(`.tabs [data-tab=${id}]`)?.click(), id).then(() => wait(600));
  const click = sel => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent) || document.querySelector(s); e?.click(); return !!e; }, sel).then(async ok => { await wait(600); return ok; });

  await p.goto('https://shred.local/'); await wait(1000);
  // Sign-up, one screenshot per step (physical path: fat loss).
  for (let i = 1; i <= 16 && await p.isVisible('#welcome').catch(() => false); i++) {
    const id = await p.evaluate(() => [...document.querySelectorAll('#welcome .ob')].find(o => !o.hidden && o.offsetParent)?.id);
    if (!id) break;
    await shot(`01-signup-${String(i).padStart(2, '0')}-${id}`);
    if (id === 'ob1') { await p.fill('#welcomeName', 'Sara'); await click('#welcomeBtn'); continue; }
    if (id === 'ob2') { await click('#obAreas [data-area=physical]'); continue; }
    if (id === 'obGoal') { await click('#obGoals [data-goal=lose]'); continue; }
    if (id === 'obBody') { await p.fill('#obHeightCm', '165'); await p.fill('#obWeight', '68'); await click('#obBodyNext'); continue; }
    if (id === 'obPosture') { await click('#obPostureSkip'); continue; }
    if (id === 'obBloods') { await click('#obBloodsLater'); continue; }
    if (id === 'obHealth') { await click('#obHealth [data-hpc=none]'); await click('#obHealth [data-hps=none]'); continue; } // 23 Dec 2026: the health step
    if (id === 'ob3') { await click('#obDone'); continue; }
    const picked = await p.evaluate(id => { const o = document.getElementById(id); const cta = [...o.querySelectorAll('.cta')].find(x => x.offsetParent && !x.dataset.obchoice);
      // Answer every single-choice group first, then press Next.
      for (const g of o.querySelectorAll('.ob-pick, .ob-scale')) { if (!g.offsetParent || g.querySelector('.on,[aria-pressed=true]')) continue; g.querySelector('button')?.click(); }
      if (cta) { cta.click(); return 'next'; } return 'pick'; }, id);
    await wait(600); void picked;
  }
  if (await p.isVisible('#welcome').catch(() => false)) console.log(`  ${tag}: sign-up did not finish`);
  // Demo person: female, 29, a plan, a few sessions, bloods, mood, supplements.
  await p.evaluate(DAY => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'), now = Date.now(), pad = n => String(n).padStart(2, '0');
    const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    Object.assign(S.profile ||= {}, { name: 'Sara', sex: 'female', age: 29, heightCm: 165, weightKg: 68 });
    S.longevity = { ...(S.longevity || {}), bloods: [
      { id: 'ferritin', si: 22, unit: 'µg/L', at: now - 70 * DAY, lo: 30, hi: 400 }, { id: 'ferritin', si: 18, unit: 'µg/L', at: now - 6 * DAY, lo: 30, hi: 400 },
      { id: 'vitd', si: 42, unit: 'nmol/L', at: now - 6 * DAY, lo: 50, hi: 150 }, { id: 'b12', si: 310, unit: 'pmol/L', at: now - 6 * DAY }] };
    S.moodLog = [0, 1, 2, 3, 5, 8].map(d => ({ day: dk(now - d * DAY), at: now - d * DAY, mood: d ? 4 : 3, x: {} }));
    S.sessions = (S.sessions || []).concat([2, 4, 7, 9, 11].flatMap(d => [0, 1, 2].map(i => ({ at: now - d * DAY - i * 600e3, ex: 'squat', name: 'Squat', kg: 40 + d, reps: 8 }))));
    S.food ||= {}; (S.food.supp ||= {}).mine = [{ id: 'vitd', name: 'Vitamin D3', dose: 1000, unit: 'IU' }, { id: 'iron', name: 'Iron', dose: 14, unit: 'mg' }];
    S.dayBrain = { ...(S.dayBrain || {}), reportOpen: dk(now).slice(0, 7) };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, DAY);
  await p.goto('https://shred.local/'); await wait(1800);

  const closeSheets = () => p.evaluate(() => { for (const w of document.querySelectorAll('.sheet-wrap:not([hidden])')) w.querySelector('.sheet-back, [data-close], .close')?.click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }).then(() => wait(400));
  await shot('02-home');
  await shot('02-home-top', { full: false });
  if (await click('#brainHome [data-bx=explain]')) await shot('03-home-why', { full: false });
  if (await click('#bxPrefsBtn')) await shot('24-what-the-brain-uses', { full: false });
  await closeSheets();
  await tab('today'); await p.evaluate(() => { const m = document.getElementById('homeMore'); if (m) m.open = true; }); if (await click('#brainHome [data-bx=report], #brainHomeMore [data-bx=report]')) await shot('04-monthly-report', { full: false });
  await closeSheets();
  await tab('train'); await shot('05-training'); await shot('05-training-top', { full: false });
  await p.evaluate(() => window.__shred.openWorkLog(window.__shred.dayItems().map(x => x[0]))); await wait(800); await shot('06-session'); await closeSheets();
  await tab('train'); await go('scan'); await shot('07-camera-entry', { full: false });
  await tab('food'); await shot('08-nutrition'); await shot('08-nutrition-top', { full: false });
  await tab('food'); await p.fill('#foodSearch', 'chicken').catch(() => {}); await wait(500); await shot('09-food-search', { full: false });
  await p.fill('#foodSearch', '').catch(() => {});
  await tab('food'); await shot('10-my-supplements', { sel: '#mySupp' });
  await tab('food'); if (await click('#foodVoice')) await shot('11-food-voice', { full: false });
  await closeSheets();
  await tab('longevity'); await shot('12-longevity');
  await go('bloods'); await shot('13-bloods');
  await shot('14-hormones', { sel: '#bdHormones' });
  await p.evaluate(() => { const d = document.getElementById('bdWhat'); if (d) d.open = true; }); await shot('15-tests-to-request', { sel: '#bdLabCard' });
  await go('skin'); await shot('16-skin');
  await go('hair'); await shot('17-hair');
  await tab('cycle'); await shot('18-cycle');
  await tab('brain'); await shot('19-mind');
  await go('rehab'); await shot('20-rehab');
  await go('perflab'); await shot('21-performance-lab');
  await p.evaluate(() => document.querySelector('#meBtn')?.click()); await wait(700); await shot('22-progress-settings');
  await p.evaluate(() => document.querySelector('#settingsHead')?.scrollIntoView()); await wait(300); await p.screenshot({ path: path.join(dir, '23-settings.png') });

  const cp = await c.newPage(); await cp.goto('https://shred.local/coach.html'); await cp.waitForTimeout(1500);
  await cp.screenshot({ path: path.join(dir, '25-coach-dashboard.png'), fullPage: true }); await cp.close();
  console.log(`${tag}: ${fs.readdirSync(dir).length} screenshots${errs.length ? `; page errors: ${[...new Set(errs)].slice(0, 4).join(' | ')}` : ''}`);
  await c.close();
}

(async () => {
  const b = await launch();
  for (const [tag, vp] of SIZES) await run(b, tag, vp);
  await b.close();
  if (process.env.CONTRAST) fs.writeFileSync(path.join(OUT, "contrast-390.json"), JSON.stringify(CONTRAST, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
