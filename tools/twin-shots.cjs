// Before/after screenshots for QK's laboratory brief §27 (18 Dec 2026), from the working build with synthetic records.
// Usage: NODE_PATH=<playwright> node tools/twin-shots.cjs <app root> <out dir> <before|after> [width] [height]
//   before: the app as it is (switches as shipped, Review my body on so there is something to compare).
//   after:  bodyReview, twinLab, kneeModel, homeCalendar and viewerLarge on.
// Then: node tools/twin-shots.cjs --sheet <out dir> builds contact-sheet.html (open it and screenshot, or use the PNG it writes).
const path = require('path'), fs = require('fs');
const { launch } = require(path.join(__dirname, '..', 'tests', 'browser.cjs'));
const { signUp } = require(path.join(__dirname, '..', 'tests', 'lib', 'signup.cjs'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
// Synthetic records: 70 days of steps (gaps), watch sleep, mood, pulse, two waist tapes, two HbA1c lab results,
// workouts with a shoe change, and a reached weight goal. Dates relative to the page's own clock.
const SEED = `(() => {
  const S = window.__shred.S, now = Date.now(), DAY = 864e5, key = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  S.food ||= {}; S.food.steps = {}; for (let i = 1; i <= 70; i++) if (i % 5) S.food.steps[key(now - i * DAY)] = 5200 + (i <= 7 ? 900 : 0) + (i * 37 % 600);
  S.health = { data: { nights: {}, daily: { resting_hr: {} } } };
  for (let i = 1; i <= 30; i++) { const end = now - i * DAY - 3 * 3600e3, label = key(end - 12 * 3600e3); S.health.data.nights[label] = { asleepMin: 380 + (i * 29 % 90), start: end - 7 * 3600e3, end, tz: -new Date().getTimezoneOffset() }; S.health.data.daily.resting_hr[key(now - i * DAY)] = { value: 58 + i % 5 }; }
  S.moodLog = Array.from({ length: 30 }, (_, i) => ({ at: now - (i + 1) * DAY, mood: 2 + (i % 3) }));
  S.scans = [{ at: now - 120 * DAY, waistCm: 91 }, { at: now - 6 * DAY, waistCm: 88.5 }];
  S.longevity ||= {}; S.longevity.bloods = [{ id: 'hba1c', si: 5.8, value: 5.8, unit: '%', at: now - 200 * DAY }, { id: 'hba1c', si: 5.5, value: 5.5, unit: '%', at: now - 9 * DAY }];
  const set = (d, ex, wid) => ({ at: now - d * DAY, ex, reps: 8, kg: 40, workoutId: wid });
  S.sessions = [...S.sessions.filter(s => s.demo), set(9, 'squat', 'w-1'), set(9, 'benchPress', 'w-1'), set(5, 'squat', 'w-2'), set(2, 'deadlift', 'w-3'), set(1, 'squat', 'w-4')];
  S.workouts = [{ day: key(now - 9 * DAY), minutes: 48 }, { day: key(now - 2 * DAY), minutes: 41 }];
  S.workoutContext = { 'w-2': { at: now, sport: 'run', effort: 6, surface: 'road', shoe: 'blue', feel: 'clear' }, 'w-4': { at: now, sport: 'run', effort: 7, surface: 'track', shoe: 'blue', feel: 'sore' } };
})()`;


// Lab extras on top: the last week's nights shorter and mood lower (so the joined-up week shows), and a right-knee rehab plan.
const LAB = `(() => {
  const S = window.__shred.S, now = Date.now(), DAY = 864e5, key = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  for (const [k, n] of Object.entries(S.health.data.nights)) { const age = Math.round((now - n.end) / DAY); n.asleepMin = age <= 7 ? 330 : 450; }
  S.moodLog = Array.from({ length: 30 }, (_, i) => ({ at: now - (i + 1) * DAY, mood: i < 7 ? 2 : 4 }));
})()`;


async function sheet(dir) {
  const files = fs.readdirSync(dir).filter(f => /\.png$/.test(f) && f !== 'contact-sheet.png').sort();
  const html = `<!doctype html><meta charset=utf-8><title>Twin lab contact sheet</title><body style="margin:0;background:#101412;color:#ECEFEA;font:14px system-ui"><h1 style="margin:16px">Twin laboratory: before and after (synthetic person, 18 Dec 2026)</h1><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px">${files.map(f => `<figure style="margin:0"><img src="${f}" style="width:100%;border:1px solid #2C3431;border-radius:8px"><figcaption>${f.replace('.png', '')}</figcaption></figure>`).join('')}</div>`;
  fs.writeFileSync(path.join(dir, 'contact-sheet.html'), html);
  const b = await launch(); const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  await p.goto('file://' + path.join(dir, 'contact-sheet.html')); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(dir, 'contact-sheet.png'), fullPage: true }); await b.close();
}

(async () => {
  if (process.argv[2] === '--sheet') return sheet(process.argv[3]);
  const [ROOT, OUT, MODE = 'after', W = '390', H = '844'] = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true });
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const b = await launch();
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: +W, height: +H }, reducedMotion: 'reduce' }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('dialog', d => d.accept());
  const name = s => path.join(OUT, `${MODE}-${W}-${s}.png`);
  const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(300); };
  await p.goto('https://shred.local/'); await p.waitForTimeout(400); await signUp(p, { name: 'Sara' }); await p.waitForTimeout(800);
  await p.evaluate(SEED); await p.evaluate(LAB);
  const flags = MODE === 'after' ? { bodyReview: true, twinLab: true, kneeModel: true, homeCalendar: true, viewerLarge: true } : { bodyReview: true };
  await p.evaluate(async o => { const m = await import('/js/proto-flags.js'); for (const [k, v] of Object.entries(o)) m.setProtoFlag(k, v); }, flags);
  await p.evaluate(() => { const S = window.__shred.S, t = Date.now() - 864e6; S.rehab = { history: [], ...(S.rehab || {}), active: { cond: 'pfp', startedAt: t, phase: 0, phaseStartedAt: t, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [], painLimit: 3, doseLevel: 1, sessionsPerWeek: 3, lastReassessAt: t } }; });
  await go('today'); await p.screenshot({ path: name('home') });
  await go('progress'); await p.click('[data-twin-entry]'); if (await p.$('.twin-dialog [data-twin="yes"]')) await p.click('.twin-dialog [data-twin="yes"]');
  await p.waitForSelector('.twin-host'); await p.waitForTimeout(800);
  await p.screenshot({ path: name('review-top') });
  for (const [id, s] of [['labStory', 'review-story'], ['labTime', 'review-timeline'], ['labMap', 'review-muscles'], ['labKnee', 'review-knee'], ['labWeek', 'review-week']]) {
    const ok = await p.evaluate(i => { const e = document.querySelector('.twin-host').shadowRoot.getElementById(i); if (!e) return false; e.scrollIntoView({ block: 'start' }); return true; }, id);
    if (ok) { await p.waitForTimeout(150); await p.screenshot({ path: name(s) }); }
  }
  await go('today');
  await p.evaluate(async () => { const m = await import('/js/anatomy-viewer-ui.js'); const lg = (await import('/js/proto-flags.js')).readProtoFlags().viewerLarge === true; window.__av = m.openAnatomy({ feature: 'rehab', joint: 'Knee', side: 'R' }, { S: window.__shred.S, large: lg }); });
  await p.waitForTimeout(2500); await p.screenshot({ path: name('anatomy-knee') });
  if (await p.$('.av-tools')) await p.evaluate(() => { document.querySelector('.av-tools').open = true; });
  await p.evaluate(() => document.querySelector('[data-av=layer][data-layer=combined]')?.click()); await p.waitForTimeout(2500);
  await p.screenshot({ path: name('anatomy-muscles') });
  await p.evaluate(() => window.__av.close());
  await go('brain'); await p.waitForTimeout(300); await p.screenshot({ path: name('mind') });
  await b.close();
  console.log('shots in', OUT);
})();
