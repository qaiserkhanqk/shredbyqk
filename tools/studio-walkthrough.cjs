// QK Studio walkthrough video (Phase 6, 20 Dec 2026): one phone-size recording (390×844, Playwright video) of the six
// journeys in the brief, with a made-up person. Browser emulation, not a device recording.
//   1. Home → log food → Home updated          4. Rehab → pause and rotate → symptoms
//   2. a set adjustment                        5. report → organ → source
//   3. Brain → week → check-in                 6. Ask QK from an item → back to the original task
// Steps that belong to pages other helpers are still building run once those pages are merged: every step is tried,
// and the script reports which ran, which were skipped and why. Nothing is faked to make a step "run".
// Usage: NODE_PATH=<playwright> node tools/studio-walkthrough.cjs [out dir=docs/review/studio-2026-12-20/walkthrough]
// Writes <out>/studio-walkthrough.webm and steps.json. A video over 5 MB is moved to BIG_DIR (outside git) when set.
// 20 Dec 2026: the committed video was re-encoded (ffmpeg libvpx-vp9 -crf 42, no audio) to stay under 5 MB.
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
    // 20 Dec 2026 (area gaps): a made-up rehab plan, same shape as tests/studio-gaps-ui.cjs, so Rehab has its knee view.
    S.rehab ||= {}; S.rehab.active = { cond: 'hamstring', startedAt: now - 26 * DAY, phase: 1, phaseStartedAt: now - 20 * DAY, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [{ at: now - 26 * DAY, score: 5, ratings: [5] }],
      usualMorning: 2, checkins: [], tests: [], kneeTests: [], notes: [], consult: null, painLimit: 3, doseLevel: 1, sessionsPerWeek: 2, lastReassessAt: now - 26 * DAY };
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

  // 20 Dec 2026 (area gaps): steps 2, 4 and 5 now use the controls the merged Studio pages actually have; the old
  // selectors were guesses written before those pages existed. A step still reports "skipped" if its control is missing.
  await step('2. a set adjustment', async () => {
    await p.evaluate(() => window.__shred.tab('train', 'tab')); await pause(p);
    const start = await tapAny(p, ['#st-train [data-st-logset]']); await pause(p, 1200);
    await tapAny(p, ['#rsheet #planStart']); await pause(p, 1400); // the classic "today's workout" overview opens first
    // The quick workout list (classic) is where a set is adjusted: change the next set's weight, then tick it.
    const k = await p.evaluate(() => { const r = [...document.querySelectorAll('#wlList .wl-row:not(.done)')].find(x => x.querySelector('[data-wlf="kg"]') && x.querySelector('[data-wltick]')); return r ? [r.dataset.wlk, r.dataset.wln] : null; });
    const row = k ? `#wlList .wl-row[data-wlk="${k[0]}"][data-wln="${k[1]}"]` : '#wlList .wl-row.wl-next';
    const kg = await p.$(`${row} [data-wlf="kg"]`);
    if (!start || !kg) return { ran: false, note: `${start ? '' : 'no Start control on Studio Train; '}${kg ? '' : 'no weight field on the next set'}` };
    const before = Number(await kg.inputValue().catch(() => '')) || 0, to = before ? before + 2.5 : 20;
    await kg.scrollIntoViewIfNeeded(); await kg.fill(String(to)); await kg.dispatchEvent('change'); await pause(p, 900);
    const n0 = await p.evaluate(() => window.__shred.S.sessions.length);
    await tapAny(p, [`${row} [data-wltick]`]); await pause(p, 1200);
    const last = await p.evaluate(() => window.__shred.S.sessions.at(-1));
    const ok = (await p.evaluate(() => window.__shred.S.sessions.length)) === n0 + 1 && last?.kg === to;
    return ok ? { ran: true, note: `next set changed from ${before || 'empty'} to ${to} kg, then logged` } : { ran: false, note: `the adjusted set was not logged as ${to} kg` };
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
    const open = await tapAny(p, ['#rehab [data-st=knee-motion]']); await pause(p, 1800);
    const ps = await tapAny(p, ['#rehab [data-4d=play]']); await pause(p, 900); // pause midway
    const cv = await p.$('#rehab .st4d-cv');
    if (cv) { const bx = await cv.boundingBox(); if (bx) { await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.move(bx.x + bx.width * 0.8, bx.y + bx.height / 2, { steps: 20 }); await p.mouse.up(); } }
    await pause(p, 800);
    await tapAny(p, ['#rehab [data-4d=play]']); await pause(p, 900); // resume
    const sy = await tapAny(p, ['#rehab [data-st=log-symptom]']); await pause(p, 1200);
    const form = await p.$('#rehab [data-st=symptom-form]:not([hidden])');
    return open && ps && cv && sy && form ? { ran: true, note: 'knee motion paused, rotated, resumed; symptom form open' } : { ran: false, note: `${open ? '' : 'no knee motion control; '}${ps ? '' : 'no pause control; '}${cv ? '' : 'no 3D canvas; '}${sy && form ? '' : 'no symptoms form'}` };
  });

  await step('5. report → organ → source', async () => {
    await p.evaluate(() => window.__shred.tab('bloods', 'tab')); await pause(p);
    const org = await tapAny(p, ['#bloods .st-callout[data-region]:not(.st-muted)']); await pause(p, 900);
    // The region card lists each result with its reference interval, date and where it came from.
    const src = await p.$('#bloods [data-st=region-rows] .st-result');
    if (src) { await src.scrollIntoViewIfNeeded(); await pause(p, 1500); }
    const txt = src ? (await src.textContent()).replace(/\s+/g, ' ') : '';
    return org && /Reference/.test(txt) ? { ran: true, note: `organ ${org}; the result shows its reference interval and source` } : { ran: false, note: `${org ? '' : 'no organ control; '}${src ? '' : 'no result row with its source'}` };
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
