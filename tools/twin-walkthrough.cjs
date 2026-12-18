// Walkthrough videos (QK's laboratory brief §27, 18 Dec 2026): four short screen recordings of the working build with a
// synthetic person (no real data). Usage: NODE_PATH=<playwright> node tools/twin-walkthrough.cjs <app root> <out dir>
// Writes <out>/<name>.webm and, when ffmpeg is installed, <name>.mp4 (H.264, plays on any phone).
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



const { execFileSync } = require('child_process');
(async () => {
  const [ROOT, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const b = await launch();
  const W = 390, H = 844, pause = ms => new Promise(r => setTimeout(r, ms));
  async function clip(name, cond, steps) {
    const t0 = Date.now(); const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: W, height: H }, recordVideo: { dir: OUT, size: { width: W, height: H } } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); await signUp(p, { name: 'Sara' }); await p.waitForTimeout(600);
    await p.evaluate(SEED); await p.evaluate(LAB);
    await p.evaluate(cd => { const S = window.__shred.S, t = Date.now() - 864e6; S.rehab = { history: [], ...(S.rehab || {}), active: { cond: cd, startedAt: t, phase: 0, phaseStartedAt: t, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [], painLimit: 3, doseLevel: 1, sessionsPerWeek: 3, lastReassessAt: t } }; }, cond);
    const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await pause(900); };
    const R = js => p.evaluate(f => new Function('r', f)(document.querySelector('.twin-host').shadowRoot), js);
    const openReview = async () => { await go('progress'); await p.click('[data-twin-entry]'); if (await p.$('.twin-dialog [data-twin="yes"]')) await p.click('.twin-dialog [data-twin="yes"]'); await p.waitForSelector('.twin-host'); await pause(1200); };
    const scrollTo = async id => { await R(`r.getElementById('${id}')?.scrollIntoView({ behavior: 'smooth', block: 'start' })`); await pause(1600); };
    const slide = async (sel, from, to, n = 24) => { for (let i = 0; i <= n; i++) { await R(`const s = r.querySelector('${sel}'); s.value = ${from} + (${to} - ${from}) * ${i} / ${n}; s.dispatchEvent(new Event('input'))`); await pause(70); } };
    await go('today'); await pause(600);
    const skip = ((Date.now() - t0) / 1000 - 0.3).toFixed(2); // the mp4 starts on Home, not on the sign-up
    await steps({ p, go, R, openReview, scrollTo, slide });
    await pause(800); const v = p.video(); await c.close();
    const webm = path.join(OUT, name + '.webm'); fs.renameSync(await v.path(), webm);
    try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', skip, '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(OUT, name + '.mp4')]); } catch { /* ffmpeg missing: webm only */ }
    console.log('recorded', name);
  }
  await clip('1-home-week', 'pfp', async ({ p, go }) => {
    await pause(1500); await p.click('#homeCal .tcal-d.now'); await pause(2000); await go('today'); await pause(800);
  });
  await clip('2-review-my-body', 'pfp', async ({ R, openReview, scrollTo, slide }) => {
    await openReview(); await scrollTo('labStory'); await scrollTo('labWeek');
    await scrollTo('labTime'); await slide('#labTime input[type=range]', 'Number(s.max)', '0'); await slide('#labTime input[type=range]', '0', 'Number(s.max)', 12);
    await scrollTo('labMap'); await R("r.querySelector('#labMap [data-side=back]').click()"); await new Promise(r => setTimeout(r, 1500)); await R("r.querySelector('#labMap [data-side=front]').click()");
    await scrollTo('labKnee'); await slide('#labKnee input', 0, 140, 36); await slide('#labKnee input', 140, 30, 18);
  });
  await clip('3-anatomy-viewer', 'pfp', async ({ p }) => {
    await p.evaluate(async () => { const m = await import('/js/anatomy-viewer-ui.js'); window.__av = m.openAnatomy({ feature: 'rehab', joint: 'Knee', side: 'R' }, { S: window.__shred.S, large: true }); });
    await new Promise(r => setTimeout(r, 2500));
    for (const v of ['side', 'back', 'oblique', 'front']) { await p.click(`[data-av=view][data-view=${v}]`); await new Promise(r => setTimeout(r, 1300)); }
    const cv = await p.$('.av-canvas'), bx = await cv.boundingBox(), cx = bx.x + bx.width * 0.5, cy = bx.y + bx.height * 0.62;
    await p.evaluate(([x, y]) => { const c = document.querySelector('.av-canvas'); const ev = (t, id, px) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: px, clientY: y, bubbles: true, pointerType: 'touch' }));
      ev('pointerdown', 1, x - 20); ev('pointerdown', 2, x + 20); let i = 0; return new Promise(res => { const t = setInterval(() => { i++; ev('pointermove', 1, x - 20 - i * 4); ev('pointermove', 2, x + 20 + i * 4); if (i >= 25) { clearInterval(t); ev('pointerup', 1, x - 120); ev('pointerup', 2, x + 120); res(); } }, 60); }); }, [cx, cy]);
    await new Promise(r => setTimeout(r, 1500));
    await p.evaluate(() => { document.querySelector('.av-tools').open = true; document.querySelector('[data-av=layer][data-layer=combined]')?.click(); }); await new Promise(r => setTimeout(r, 2500));
    await p.click('[data-av=reset]').catch(() => {}); await new Promise(r => setTimeout(r, 1500));
    await p.click('[data-av=report]'); await new Promise(r => setTimeout(r, 2000)); await p.click('[data-av=report]');
    await p.evaluate(() => window.__av.close());
  });
  await clip('4-joints', 'cuff', async ({ openReview, scrollTo, slide, R, go }) => {
    await openReview(); await scrollTo('labJoint'); await slide('#labJoint input', 0, 180, 36); await slide('#labJoint input', 180, 60, 18);
  });
  await b.close();
})();
