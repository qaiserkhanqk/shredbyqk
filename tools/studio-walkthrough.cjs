// QK Studio walkthrough video (Phase 6, 20 Dec 2026): one phone-size recording (390×844, Playwright video) of the six
// journeys in the brief, with a made-up person. Browser emulation, not a device recording.
//   1. Home → log food → Home updated          4. Rehab → pause and rotate → symptoms
//   2. a set adjustment                        5. report → organ → source
//   3. Brain → week → check-in                 6. Ask QK from an item → back to the original task
// Steps that belong to pages other helpers are still building run once those pages are merged: every step is tried,
// and the script reports which ran, which were skipped and why. Nothing is faked to make a step "run".
// Usage: NODE_PATH=<playwright> node tools/studio-walkthrough.cjs [out dir=docs/review/studio-2026-12-20/walkthrough]
// Writes <out>/studio-walkthrough.webm and steps.json. A video over 5 MB is moved to BIG_DIR (outside git) when set.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('../tests/browser.cjs');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs/review/studio-2026-12-20/walkthrough'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const steps = [];
let lastTapError = ''; // the last click Playwright could not make, reported in a skipped step's note
const pause = (p, ms = 900) => p.waitForTimeout(ms);
const on = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
/** Click the first visible element among the selectors (or with the text); returns the selector that worked or null. */
async function tapAny(p, sels, { text } = {}) {
  for (const s of sels) {
    const loc = text ? p.locator(s, { hasText: text }) : p.locator(s);
    const n = await loc.count().catch(() => 0);
    for (let i = 0; i < n; i++) { const el = loc.nth(i); if (await el.isVisible().catch(() => false)) { await el.scrollIntoViewIfNeeded().catch(() => {}); lastTapError = ''; await el.click({ timeout: 3000 }).catch(e => { lastTapError = [e.message.split('\n')[0], ...e.message.split('\n').filter(l => /intercepts|not visible|not stable|outside/.test(l)).slice(-1)].join(' / ').replace(/\s+/g, ' '); }); return s; } }
  }
  return null;
}
let page = null;
/** A sheet a step opened (e.g. a Rehab condition sheet) is closed with its own Back button before the next step. */
async function closeSheets(p) {
  for (let i = 0; i < 3; i++) {
    const b = p.locator('.sheet-wrap:not([hidden]) .sheet-back').first();
    if (!(await b.isVisible().catch(() => false))) return;
    await b.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(400);
  }
}
async function step(name, fn) {
  if (page) await closeSheets(page);
  try { const r = await fn(); steps.push({ step: name, ran: r.ran, note: r.note || '' }); }
  catch (e) { steps.push({ step: name, ran: false, note: `stopped: ${e.message.split('\n')[0]}` }); }
  console.log(`${steps.at(-1).ran ? 'ran ' : 'SKIP'} ${name}${steps.at(-1).note ? ' — ' + steps.at(-1).note : ''}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch();
  const tmpVid = path.join(OUT, '.raw'); fs.mkdirSync(tmpVid, { recursive: true });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', recordVideo: { dir: tmpVid, size: { width: 390, height: 844 } } });
  await fixClock(c);
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; page = p; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/?qkTheme=studio'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await pause(p, 800);
  // Made-up history so the pages have something of the person's own: a set, a check-in, one blood result with its range.
  await p.evaluate(() => {
    const S = window.__shred.S, now = Date.now(), DAY = 864e5, d = new Date(now), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    S.sessions = [...(S.sessions || []), { at: now - 3 * DAY, ex: 'squat', name: 'Back squat', reps: 5, kg: 55, manual: true }];
    S.moodLog = [...(S.moodLog || []), { day, at: now - 2 * DAY, mood: 3 }];
    S.longevity ||= {}; S.longevity.bloods = [{ id: 'hba1c', si: 5.4, value: 5.4, unit: '%', at: now - 12 * DAY, lo: 4, hi: 5.7 }];
  });

  await step('1. Home → food → updated Home', async () => {
    await p.evaluate(() => window.__shred.tab('today', 'tab')); await pause(p);
    const before = await p.evaluate(() => (window.__shred.S.food?.log || []).length);
    await p.evaluate(() => window.__shred.tab('food', 'tab')); await pause(p);
    await p.fill('#foodSearch', 'chai'); await pause(p, 1400);
    const added = await tapAny(p, ['#foodResults [data-add]', '#foodResults button.cta', '#foodResults button', '#foodResults li']);
    await pause(p, 900); await tapAny(p, ['[data-fconfirm]', '#foodConfirm', '.sheet .cta', 'dialog .cta']); await pause(p, 700);
    const after = await p.evaluate(() => (window.__shred.S.food?.log || []).length);
    await p.evaluate(() => window.__shred.tab('today', 'tab')); await pause(p, 1400);
    return after > before ? { ran: true, note: 'logged through the food search' } : { ran: false, note: `no meal was logged (search result control ${added || 'not found'})` };
  });

  await step('2. a set adjustment', async () => {
    await p.evaluate(() => window.__shred.tab('train', 'tab')); await pause(p);
    const hit = await tapAny(p, ['[data-set-adjust]', '[data-setadj]', '.st-set-adjust', '[data-adjust]']);
    await pause(p, 1200);
    return hit ? { ran: true, note: `via ${hit}` } : { ran: false, note: 'Train page set-adjustment control not on this branch yet (Home/Food/Train helper)' };
  });

  await step('3. Brain → week → check-in', async () => {
    await p.evaluate(() => window.__shred.tab('brain', 'tab')); await pause(p);
    const wk = await tapAny(p, ['#brain [data-week]', '#brain .st-day', '#brain button'], { text: /week/i });
    await pause(p, 900);
    const ci = await tapAny(p, ['#brain [data-mood]', '#brain [data-checkin]', '#brain button'], { text: /check-?in/i });
    await pause(p, 1200);
    return wk && ci ? { ran: true, note: `${wk} then ${ci}` } : { ran: !!ci, note: `${wk ? 'week opened' : 'no week control'}; ${ci ? 'check-in opened' : 'no check-in control'} (Health/Brain helper)` };
  });

  await step('4. Rehab → pause and rotate → symptoms', async () => {
    await p.evaluate(() => window.__shred.tab('rehab', 'tab')); await pause(p);
    const ps = await tapAny(p, ['#rehab [data-pause]', '#rehab button[aria-label*="Pause"]', '#rehab .st-pause']);
    const cv = await p.$('#rehab canvas');
    if (cv) { const bx = await cv.boundingBox(); if (bx) { await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.move(bx.x + bx.width * 0.8, bx.y + bx.height / 2, { steps: 20 }); await p.mouse.up(); } }
    await pause(p, 800);
    const sy = await tapAny(p, ['#rehab [data-symptoms]', '#rehab button'], { text: /symptom|pain|how does it feel/i });
    await pause(p, 1200);
    return ps && cv && sy ? { ran: true } : { ran: false, note: `${ps ? '' : 'no pause control; '}${cv ? '' : 'no 3D canvas; '}${sy ? '' : 'no symptoms control'} (Rehab helper)` };
  });

  await step('5. report → organ → source', async () => {
    await p.evaluate(() => window.__shred.tab('report')); await pause(p);
    const org = await tapAny(p, ['#report [data-organ]', '#report .st-hotspot', '#report [data-hotspot]']);
    await pause(p, 900);
    const src = await tapAny(p, ['#report [data-source]', '#report a[href*="pubmed"]', '#report button'], { text: /source/i });
    await pause(p, 1200);
    return org && src ? { ran: true } : { ran: false, note: `${org ? '' : 'no organ control; '}${src ? '' : 'no source control'} (Health/Bloods helper)` };
  });

  await step('6. Ask QK → original task', async () => {
    await p.evaluate(() => window.__shred.tab('food', 'tab')); await pause(p);
    await p.fill('#foodSearch', 'roti'); await pause(p, 700);
    let from = await tapAny(p, ['#food [data-askqk]']);
    if (!from) { await p.evaluate(() => window.__shred.tab('talk', 'tab')); await pause(p); from = await tapAny(p, ['#stDayQs [data-askqk^="meal:"]', '#stDayQs [data-askqk]']); }
    await pause(p, 1500);
    const answered = await p.evaluate(() => !!document.getElementById('askRecord') || !!document.getElementById('askPerm'));
    await p.evaluate(() => document.getElementById('askQK')?.scrollIntoView({ block: 'start' })); await pause(p, 1500);
    await tapAny(p, ['#askBack']); await pause(p, 1400);
    const back = await on(p), typed = await p.inputValue('#foodSearch').catch(() => '');
    return answered ? { ran: true, note: `${from === '#food [data-askqk]' ? 'from a meal on Nutrition' : 'from "About your day" on Coach (Nutrition has no Ask QK button on this branch yet)'}; back on ${back}${back === 'food' ? `, search text "${typed}" kept` : ''}` } : { ran: false, note: `no Ask QK entry found (${await p.evaluate(() => { const S = window.__shred.S, n = Date.now(), l = (S.food?.log || []).slice(-3).map(e => `${e.id ? 'id' : 'no id'}, ${Math.round((e.at - n) / 60000)} min from now`); return `on ${document.querySelector('.screen.on')?.id}; answer ${document.getElementById('askQK')?.dataset.status || 'not open'}; day questions ${document.querySelectorAll('#stDayQs [data-askqk]').length}; last entries: ${l.join('; ') || 'none'}`; })}; tapped ${from || 'nothing'}${lastTapError ? `; click error: ${lastTapError}` : ''})` };
  });

  const vid = await p.video()?.path();
  await c.close(); await b.close();
  const dest = path.join(OUT, 'studio-walkthrough.webm');
  if (vid && fs.existsSync(vid)) fs.renameSync(vid, dest);
  fs.rmSync(tmpVid, { recursive: true, force: true });
  let where = dest, size = fs.existsSync(dest) ? fs.statSync(dest).size : 0;
  if (size > 5 * 1024 * 1024 && process.env.BIG_DIR) { fs.mkdirSync(process.env.BIG_DIR, { recursive: true }); where = path.join(process.env.BIG_DIR, 'studio-walkthrough.webm'); fs.renameSync(dest, where); }
  fs.writeFileSync(path.join(OUT, 'steps.json'), JSON.stringify({ made: new Date().toISOString(), note: 'browser emulation (headless Chromium), made-up person', video: path.relative(ROOT, where).startsWith('..') ? where : path.relative(ROOT, where), bytes: size, pageErrors: errs, steps }, null, 1));
  console.log(`\nvideo: ${where} (${(size / 1048576).toFixed(1)} MB); ${steps.filter(s => s.ran).length}/${steps.length} steps ran; page errors: ${errs.length}`);
})().catch(e => { console.error(e); process.exit(1); });
