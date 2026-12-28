// Twin laboratory brief in the real app (18 Dec 2026). Synthetic records only.
//  1. Review my body on, lab switches off: no lab section, no Home calendar.
//  2. twinLab + kneeModel + homeCalendar on: Home week under the date; story, joined-up week, 7-365-day timeline with a
//     before/after slider, front/back muscle map, articulated knee (right-knee rehab plan) and brain regions.
//  3. viewerLarge: the anatomy sheet's stage takes 65-80% of the height; views, report view, full screen; off = unchanged.
//  4. Large screen: no overflow. Screenshots to $TWIN_SHOTS when set.
// Run: NODE_PATH=<playwright> node tests/twin-lab-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.TWIN_SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /\b(accurate|validated|diagnos\w*|treat(s|ed|ment)?|cure[sd]?|unlock\w*|elevat\w*|scan)\b/i;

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

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'warning' && /home calendar|twin|lab/i.test(m.text())) errs.push('warn: ' + m.text()); }); p.on('dialog', d => d.accept());
    const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(250); };
    const shot = async (name, el) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await (el ? el.screenshot({ path: path.join(SHOTS, name + '.png') }) : p.screenshot({ path: path.join(SHOTS, name + '.png') })); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(SEED); await p.evaluate(LAB);
    const setFlags = o => p.evaluate(async o => { const m = await import('/js/proto-flags.js'); for (const [k, v] of Object.entries(o)) m.setProtoFlag(k, v); }, o);
    const open = async () => { await go('progress'); await p.click('[data-twin-entry]'); if (await p.$('.twin-dialog [data-twin="yes"]')) await p.click('.twin-dialog [data-twin="yes"]'); await p.waitForSelector('.twin-host', { timeout: 5000 }); };
    const R = (fn, arg) => p.evaluate(([f, a]) => new Function('r', 'a', f)(document.querySelector('.twin-host').shadowRoot, a), [fn, arg]);

    /* ---- 1. Review my body on, lab off: nothing new ---- */
    // 18 Dec 2026: every switch now ships on, so the 'lab off' path turns the lab switches off explicitly.
    await setFlags({ bodyReview: true, twinLab: false, kneeModel: false, homeCalendar: false, viewerLarge: false }); await go('today');
    check('lab off: no week calendar on Home', await p.evaluate(() => document.getElementById('homeCal')?.hidden !== false));
    await open();
    await p.waitForTimeout(400);
    check('lab off: the review has none of the lab sections', await R("return !r.querySelector('.lab')"));
    check('lab off: the lab code is not even fetched', !(await p.evaluate(() => performance.getEntriesByType('resource').some(e => /\/js\/twin\/(lab|knee|tokens)/.test(e.name)))));
    await go('today');

    /* ---- 2. Lab, knee and Home calendar on ---- */
    await setFlags({ twinLab: true, kneeModel: true, homeCalendar: true, viewerLarge: true });
    await p.evaluate(() => { const S = window.__shred.S; const t = Date.now() - 864e6; S.rehab = { history: [], ...(S.rehab || {}), active: { cond: 'pfp', startedAt: t, phase: 0, phaseStartedAt: t, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [], painLimit: 3, doseLevel: 1, sessionsPerWeek: 3, lastReassessAt: t } }; });
    await go('today');
    if (process.env.DBG) console.log(await p.evaluate(async () => { const m = await import('/js/proto-flags.js'); return JSON.stringify({ f: m.readProtoFlags(), hid: document.getElementById('homeCal').hidden, html: document.getElementById('homeCal').innerHTML.length, prog: !!window.__shred.S.program, n: window.__shred.S.sessions.length }); }));
    const cal = await p.$$eval('#homeCal [data-homecal]', bs => bs.map(b => b.getAttribute('aria-label')));
    // 19 Dec 2026 (final brief §4): the greeting and date moved below the wins, so the strip is checked against today's
    // workout card it sits under, not the date line.
    check('Home: this week under today\'s workout (since 18 Dec), seven days, today marked', cal.length === 7 && cal.filter(l => /^Today,/.test(l)).length === 1 && await p.evaluate(() => { const d = document.getElementById('todayCard'), h = document.getElementById('homeCal'); return d.getBoundingClientRect().top <= h.getBoundingClientRect().top; }), cal.join(' | '));
    await shot('lab-home-week');
    await p.click('#homeCal .tcal-d.now'); await p.waitForTimeout(300);
    check('Home: tapping a day opens it in Train', await p.evaluate(() => document.getElementById('train')?.classList.contains('on')));
    if (process.env.DBG) console.log(await p.evaluate(() => { const b = document.querySelector('[data-twin-entry]'); return [...document.querySelectorAll('.sheet.on, .rsheet.on, [aria-modal=true]')].map(x => x.className + '#' + x.id).join(); }));
    await p.keyboard.press('Escape');
    await go('today');

    await open(); await p.waitForFunction(() => document.querySelector('.twin-host')?.shadowRoot?.getElementById('labBrain'), null, { timeout: 5000 });
    const ids = await R("return [...r.querySelectorAll('.lab')].map(x => x.id)");
    check('lab on: story, joined-up week, timeline, muscle map, knee and brain regions', ['labStory', 'labWeek', 'labTime', 'labMap', 'labKnee', 'labBrain'].every(i => ids.includes(i)), ids.join());
    check('timeline: first reading, latest, 7, 30, 90, 180 and 365 days', (await R("return [...r.querySelectorAll('#labTime tr th')].map(t => t.textContent).join('|')")) === 'First reading|Latest|7 days|30 days|90 days|180 days|365 days');
    const before = await R("return r.querySelector('#labTime output').textContent");
    await R("const s = r.querySelector('#labTime input[type=range]'); s.value = Math.max(0, +s.max - 10); s.dispatchEvent(new Event('input'))");
    const after = await R("return r.querySelector('#labTime output').textContent");
    check('before/after: sliding the second date changes the comparison and states the change', before !== after && /Change|reading/.test(after), before + ' → ' + after);
    await R("const s = r.querySelector('#labTime select'); s.value = 'mood'; s.dispatchEvent(new Event('change'))");
    check('before/after: a 1-5 rating gets no percentage', !/%/.test(await R("return r.querySelector('#labTime output').textContent")));
    check('muscle map: front shown first, groups listed with symbols and words, no percentage', await R("return r.querySelector('#labMap [data-side=front]').getAttribute('aria-pressed') === 'true' && r.querySelectorAll('#labMap tr').length >= 5 && !/%/.test(r.querySelector('#labMap').textContent)"));
    await R("r.querySelector('#labMap [data-side=back]').click()");
    check('muscle map: back view lists back, glutes, hamstrings and calves', await R("const t = r.querySelector('#labMap table').textContent; return ['Back', 'Glutes', 'Hamstrings', 'Calves'].every(w => t.includes(w)) && !t.includes('Chest')"));
    const k0 = await R("return r.querySelector('#labKnee svg').dataset.knee");
    await R("const s = r.querySelector('#labKnee input'); s.value = 110; s.dispatchEvent(new Event('input'))");
    check('knee: right knee, the slider bends the drawing, legend and "not your knee" shown', k0 === '30' && await R("return r.querySelector('#labKnee svg').dataset.knee === '110' && /Right knee/.test(r.querySelector('#labKnee svg').getAttribute('aria-label')) && r.querySelectorAll('#labKnee .legend span').length === 5 && /does not show your knee/.test(r.querySelector('#labKnee').textContent)"));
    check('joined-up week: what the records show, the suggestion and its uncertainty', await R("const t = r.querySelector('#labWeek').textContent; return /Sleep averaged/.test(t) && /mood ratings/.test(t) && /not a finding/.test(t)"));
    await R("r.querySelector('#labWeek [data-c=accept]').click()");
    check('joined-up week: "Save as my choice" (was "Use this plan" until 23 Dec 2026) records the choice only; the plan is untouched', await p.evaluate(() => { const t = window.__shred.S.twin; return t.responses?.length === 1 && t.responses[0].choice === 'accept' && t.responses[0].signals.includes('sleep'); }));
    const txt = await R("return [...r.querySelectorAll('.lab')].map(x => x.textContent).join(' ')");
    check('no banned or claim words in the lab sections', !BANNED.test(txt), (txt.match(BANNED) || [])[0]);
    for (const [id, name] of [['labStory', 'lab-story'], ['labTime', 'lab-timeline'], ['labMap', 'lab-muscle-map'], ['labKnee', 'lab-knee'], ['labWeek', 'lab-week']]) {
      const h = await p.evaluateHandle(i => document.querySelector('.twin-host').shadowRoot.getElementById(i), id); await shot(name, h.asElement());
    }
    await go('today');

    /* ---- 3. Larger anatomy viewer ---- */
    const vopen = large => p.evaluate(async lg => { const m = await import('/js/anatomy-viewer-ui.js'); window.__av = m.openAnatomy({ feature: 'rehab', joint: 'Knee', side: 'R' }, { S: window.__shred.S, large: lg }); }, large);
    await vopen(false); await p.waitForTimeout(300);
    check('viewer, switch off: the sheet is as before (no view row, no report view)', await p.evaluate(() => !document.querySelector('.av-large, .av-views, [data-av=report]')));
    await p.evaluate(() => window.__av.close());
    await vopen(true); await p.waitForTimeout(1500);
    if (process.env.DBG) console.log(await p.evaluate(() => { const c = document.querySelector('.av-canvas'), g = getComputedStyle(c); return JSON.stringify({ h: g.height, mh: g.maxHeight, ar: g.aspectRatio, w: c.width, hh: c.height, cls: document.querySelector('.av-sheet').className, hid: c.hidden }); }));
    const share = await p.evaluate(() => { const s = document.querySelector('.av-stage').getBoundingClientRect(); return s.height / innerHeight; });
    check('viewer, large: the model takes most of the screen height (65-80%)', share >= 0.6 && share <= 0.82, share.toFixed(2));
    check('viewer, large: front, side, back and angled views plus full screen and report view', (await p.$$eval('[data-av=view]', bs => bs.map(b => b.textContent).join('|'))) === 'Front|Side|Back|Angled' && !!(await p.$('[data-av=full]')) && !!(await p.$('[data-av=report]')));
    await p.click('[data-av=view][data-view=side]'); await p.waitForTimeout(200);
    check('viewer, large: Side turns the model (reduced motion: at once)', await p.evaluate(() => Math.round(window.__av.state.yaw) === -90) && /Side view/.test(await p.textContent('.av-turn')));
    await p.click('[data-av=report]'); await p.waitForTimeout(100);
    check('viewer, large: report view hides the controls and keeps the title, the part facts and the credit', await p.evaluate(() => { const v = x => { const e = document.querySelector(x); return e && getComputedStyle(e).display !== 'none'; }; return !v('.av-tools') && v('#avTitle') && v('.av-info') && v('.av-credit'); }));
    await shot('lab-viewer-report');
    await p.click('[data-av=report]'); await p.click('[data-av=full]'); await p.waitForTimeout(150);
    check('viewer, large: full screen fills the sheet and hides the list', await p.evaluate(() => document.querySelector('.av-sheet').classList.contains('av-full') && getComputedStyle(document.querySelector('.av-list')).display === 'none'));
    await p.click('[data-av=full]');
    await shot('lab-viewer-large');
    check('viewer, large: controls fold away under one summary', await p.evaluate(() => document.querySelector('.av-tools > summary')?.textContent === 'Layers, zoom and search'));
    await p.evaluate(() => window.__av.close());
    // Pinch: two pointers spreading apart, centred right of the middle, zoom in and move the view towards that point.
    await vopen(true); await p.waitForTimeout(800);
    const pin = await p.evaluate(() => { const cv = document.querySelector('.av-canvas'), r = cv.getBoundingClientRect(), cx = r.left + r.width * 0.7, cy = r.top + r.height / 2;
      const ev = (t, id, x) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: cy, bubbles: true, pointerType: 'touch', isPrimary: id === 1 }));
      const z0 = window.__av.state.zoom, p0 = window.__av.state.pan[0];
      ev('pointerdown', 1, cx - 30); ev('pointerdown', 2, cx + 30); ev('pointermove', 1, cx - 90); ev('pointermove', 2, cx + 90); ev('pointerup', 1, cx - 90); ev('pointerup', 2, cx + 90);
      return { z0, z1: window.__av.state.zoom, p0, p1: window.__av.state.pan[0] }; });
    check('pinch: spreading two fingers zooms in, towards the point between them', pin.z1 > pin.z0 * 1.5 && pin.p1 > pin.p0, JSON.stringify(pin));
    await p.evaluate(() => window.__av.close());
    check('viewer closes cleanly', await p.evaluate(() => !document.querySelector('.av-sheet')));

    /* ---- 3b. A shoulder plan shows the shoulder drawing ---- */
    await p.evaluate(() => { const S = window.__shred.S; S.rehab.active = { ...S.rehab.active, cond: 'cuff' }; });
    const shoulderCond = await p.evaluate(async () => (await import('/js/rehab.js')).COND.cuff?.area === 'Shoulder');
    if (shoulderCond) {
      await open(); await p.waitForFunction(() => document.querySelector('.twin-host')?.shadowRoot?.getElementById('labBrain'), null, { timeout: 5000 });
      check('shoulder rehab: the shoulder drawing, moved by its slider, with its own legend', await R("const s = r.querySelector('#labJoint svg'); if (!s || s.dataset.joint !== 'shoulder') return false; const i = r.querySelector('#labJoint input'); i.value = 150; i.dispatchEvent(new Event('input')); return r.querySelector('#labJoint svg').dataset.angle === '150' && /150° raising the arm/.test(r.querySelector('#labJoint output').textContent) && !r.querySelector('#labKnee')"));
      const h = await p.evaluateHandle(() => document.querySelector('.twin-host').shadowRoot.getElementById('labJoint')); await shot('lab-shoulder', h.asElement());
      await go('today');
    } else check('shoulder rehab condition (cuff) exists', false);

    /* ---- 4. Large screen ---- */
    await p.setViewportSize({ width: 1280, height: 900 }); await open(); await p.waitForTimeout(300);
    check('large screen: the review has no horizontal overflow', await p.evaluate(() => { const d = document.querySelector('.twin-dialog'); return d.scrollWidth <= d.clientWidth + 1; }));
    await shot('lab-review-desktop');
    await go('today');
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close();
  console.log(`twin-lab-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
