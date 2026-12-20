// QK Studio screenshots (Phase 6, 20 Dec 2026): all 37 appendix routes in the Studio look at 320, 375, 390, 402 and
// 430 px wide, plus the coach desk (coach.html) at 1024 and 1280. Browser emulation (headless Chromium), never a device.
// A made-up person (no real data): a meal, a set, a check-in and one blood result with its lab's range, so pages that
// need a record show one; everything else shows its own empty state.
// Writes WebP (cwebp -q 70) to docs/review/studio-2026-12-20/shots/all/<route>-<width>.webp and a contact sheet
// (contact-<width>.webp, one per phone width, plus coach-desktop.webp), then a list (index.json) with what each shot is.
// Usage: NODE_PATH=<playwright> node tools/studio-shots.cjs [widths=320,375,390,402,430] [routes=a,b,...]
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const { launch, fixClock } = require('../tests/browser.cjs');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs/review/studio-2026-12-20/shots/all');
const TMP = fs.mkdtempSync(path.join(process.env.SHOTS_TMP || os.tmpdir(), 'studio-shots-'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ROUTES = ['today', 'train', 'food', 'health', 'brain', 'reader', 'quran', 'report', 'board', 'hybrid', 'perflab', 'lab', 'skin', 'skinroutine', 'skincheck', 'braincheck', 'senses', 'hearing', 'gut', 'hair', 'scalp', 'longevity', 'bloods', 'help', 'talk', 'family', 'bodycomp', 'fitage', 'vitals', 'calm', 'cycle', 'gait', 'combine', 'scan', 'rehab', 'workout', 'progress'];
const WIDTHS = (process.argv[2] || '320,375,390,402,430').split(',').map(Number);
const ONLY = process.argv[3] ? process.argv[3].split(',') : ROUTES;
const HEIGHT = 868; // a tall phone; the shot is the first screen, like a person sees it
const webp = (src, dst, q = 70) => execFileSync('cwebp', ['-quiet', '-q', String(q), src, '-o', dst]);

const SEED = () => {
  const S = window.__shred.S, now = Date.now(), DAY = 864e5, d = new Date(now), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  S.food ||= {}; S.food.log = [...(S.food.log || []), { id: 'shot-meal', at: now - 2 * 36e5, meal: 'Lunch', source: 'search', ref: { t: 'dish', id: '__shot' }, opts: {}, fibre: 2, name: 'Chicken karahi', label: '1 plate', kcal: 610, protein: 38, carbs: 22, fat: 40 }];
  S.sessions = [...(S.sessions || []), { at: now - 3 * DAY, ex: 'squat', name: 'Back squat', reps: 5, kg: 55, manual: true }, { at: now - 36e5, ex: 'squat', name: 'Back squat', reps: 5, kg: 57.5, manual: true }];
  S.moodLog = [...(S.moodLog || []), { day, at: now - 36e5, mood: 4 }];
  S.longevity ||= {}; S.longevity.bloods = [{ id: 'hba1c', si: 5.4, value: 5.4, unit: '%', at: now - 12 * DAY, lo: 4, hi: 5.7 }];
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), index = [], errs = [];
  const ctx = async (w, h) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    return c;
  };
  try {
    // One signed-up made-up person, reused at every width.
    const c0 = await ctx(390, HEIGHT), p0 = await c0.newPage(); p0.on('pageerror', e => errs.push(e.message));
    await p0.goto('https://shred.local/?qkTheme=studio'); await p0.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p0, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await p0.waitForTimeout(800);
    await p0.evaluate(SEED); await p0.evaluate(() => window.__shred.tab('today', 'tab')); await p0.waitForTimeout(400);
    const store = await p0.evaluate(() => { localStorage.setItem('shred_qk_v1', JSON.stringify(window.__shred.S)); return JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))); });
    await c0.close();

    for (const w of WIDTHS) {
      const c = await ctx(w, HEIGHT);
      await c.addInitScript(s => { try { if (!sessionStorage.getItem('__seeded')) { for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } } catch {} }, store);
      const p = await c.newPage(); p.on('pageerror', e => errs.push(`${w}: ${e.message}`));
      await p.goto('https://shred.local/?qkTheme=studio'); await p.waitForFunction(() => window.__shred && document.querySelector('.screen.on'), null, { timeout: 30000 }); await p.waitForTimeout(800);
      const pngs = [];
      for (const id of ONLY) {
        await p.evaluate(i => { window.__shred.tab(i); scrollTo(0, 0); }, id); await p.waitForTimeout(id === 'perflab' || id === 'lab' ? 1200 : 600);
        await p.evaluate(() => scrollTo(0, 0));
        const info = await p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, studio: document.documentElement.getAttribute('data-qk-theme') === 'studio' }));
        const png = path.join(TMP, `${id}-${w}.png`), out = path.join(OUT, `${id}-${w}.webp`);
        await p.screenshot({ path: png }); webp(png, out); pngs.push(png);
        index.push({ route: id, width: w, file: path.relative(path.join(ROOT, 'docs/review/studio-2026-12-20'), out), opened: info.on, sidewaysScrollPx: info.overflow, studio: info.studio });
      }
      // Contact sheet for this width: thumbnails at a third of the size, 8 across.
      const sheet = await c.newPage();
      await sheet.setViewportSize({ width: 8 * Math.round(w / 3) + 9 * 6, height: 400 });
      await sheet.setContent(`<body style="margin:0;background:#060b0f;font:11px system-ui;color:#c9cfcf"><div style="display:grid;grid-template-columns:repeat(8,${Math.round(w / 3)}px);gap:6px;padding:6px">${ONLY.map(id => `<figure style="margin:0"><img src="data:image/png;base64,${fs.readFileSync(path.join(TMP, `${id}-${w}.png`)).toString('base64')}" style="width:${Math.round(w / 3)}px;display:block;border:1px solid #233"><figcaption>${id}</figcaption></figure>`).join('')}</div></body>`);
      const sp = path.join(TMP, `contact-${w}.png`); await sheet.screenshot({ path: sp, fullPage: true }); webp(sp, path.join(OUT, `contact-${w}.webp`), 60);
      await c.close();
    }

    // Coach desk, desktop widths.
    const deskPngs = [];
    for (const w of [1024, 1280]) {
      const c = await ctx(w, 800), p = await c.newPage(); p.on('pageerror', e => errs.push(`coach ${w}: ${e.message}`));
      await p.goto('https://shred.local/coach.html?qkTheme=studio'); await p.waitForTimeout(2000);
      const info = await p.evaluate(() => ({ studio: document.documentElement.getAttribute('data-qk-theme') === 'studio', overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth }));
      const png = path.join(TMP, `coach-${w}.png`); await p.screenshot({ path: png }); webp(png, path.join(OUT, `coach-${w}.webp`)); deskPngs.push(png);
      index.push({ route: 'coach.html', width: w, file: `shots/all/coach-${w}.webp`, studio: info.studio, sidewaysScrollPx: info.overflow });
      await c.close();
    }
    const c = await ctx(1300, 400), sheet = await c.newPage();
    await sheet.setContent(`<body style="margin:0;background:#060b0f"><div style="display:flex;gap:8px;padding:8px">${deskPngs.map(f => `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="width:630px">`).join('')}</div></body>`);
    const dp = path.join(TMP, 'coach-desktop.png'); await sheet.screenshot({ path: dp, fullPage: true }); webp(dp, path.join(OUT, 'coach-desktop.webp'), 60);
    await c.close();
  } finally { await b.close(); }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ made: new Date().toISOString(), note: 'browser emulation (headless Chromium), made-up person', errors: errs, shots: index }, null, 1));
  fs.rmSync(TMP, { recursive: true, force: true });
  const bad = index.filter(x => x.route !== 'coach.html' && (x.opened !== x.route || x.sidewaysScrollPx > 1 || !x.studio));
  console.log(`${index.length} shots → ${path.relative(ROOT, OUT)}; ${bad.length} need a look${bad.length ? ': ' + bad.map(x => `${x.route}@${x.width}${x.opened !== x.route ? ` opened ${x.opened}` : ''}${x.sidewaysScrollPx > 1 ? ` scrolls ${x.sidewaysScrollPx}px` : ''}`).join(', ') : ''}; page errors: ${errs.length}`);
  if (errs.length) console.log(errs.slice(0, 10).join('\n'));
})().catch(e => { console.error(e); process.exit(1); });
