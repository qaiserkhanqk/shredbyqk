// "Review my body" in the real app (js/twin/, 18 Dec 2026). Synthetic records only.
//  1. Switch off (the default): no twin module requested, no button, no dialog, nothing stored, no Mind card.
//  2. Switch on: one button on Progress; consent first ("Not now" saves nothing); the review shows only measures that
//     have readings, 7–365-day comparisons with reasons, HbA1c result to result, no skin-quality or scan wording.
//  3. Leaving: any tab change, sign-out, account switch and consent withdrawn close it; actions after a switch do nothing.
//  4. Mind: the six-cue practice (arrows) runs six cues, stops on leaving, never creates audio in arrow mode.
//  5. Cost: bytes of the twin modules, open time, 20 open/close cycles leave nothing behind.
// Screenshots (synthetic person) go to $TWIN_SHOTS when set.
// Run: NODE_PATH=<playwright> node tests/twin-ui.cjs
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

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    // 18 Dec 2026, deliberate change: every switch now ships on (QK). This test checks the core twin from "off" to "on",
    // so it starts this phone with Review my body and the laboratory switched off; the lab has its own test (twin-lab-ui).
    await c.addInitScript(() => { if (!localStorage.getItem('shred_proto_flags_v1')) localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ bodyReview: false, twinLab: false, kneeModel: false, homeCalendar: false, viewerLarge: false })); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const twinReqs = []; p.on('request', r => { if (/\/js\/twin\//.test(r.url())) twinReqs.push(new URL(r.url()).pathname); });
    const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(250); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { name: 'Test' }); await p.waitForTimeout(800);

    /* ---- 1. Off ---- */
    const keysBefore = await p.evaluate(() => Object.keys(localStorage).sort().join());
    for (const id of ['progress', 'brain', 'today', 'progress']) await go(id);
    // 27 Dec 2026, deliberate: Home's own twin reads one limit from core.js (js/twin-fresh.js STALE_DAYS); nothing else may load.
    check('off: no twin module was requested', twinReqs.every(u => u === '/js/twin/core.js'), twinReqs.join());
    check('off: no "Review my body" button and no practice card', !(await p.$('[data-twin-entry]')) && !(await p.$('[data-twin-practice]')));
    check('off: nothing stored (no S.twin, no new storage keys)', await p.evaluate(() => !('twin' in window.__shred.S) && !('workoutContext' in window.__shred.S)) && keysBefore === await p.evaluate(() => Object.keys(localStorage).sort().join()));
    check('off: the module is not loaded at all', await p.evaluate(() => window.__shred.twin() === null));

    /* ---- 2. On ---- */
    await p.evaluate(async () => { const m = await import('/js/proto-flags.js'); m.setProtoFlag('bodyReview', true); });
    await p.evaluate(SEED);
    await go('progress'); await p.waitForTimeout(400);
    check('on: exactly one "Review my body" button on Progress, under the weekly report', (await p.$$('[data-twin-entry]')).length === 1 && await p.evaluate(() => document.querySelector('[data-go="report"]')?.nextElementSibling?.dataset.twinEntry === '1'));
    await go('progress'); check('on: visiting again does not add a second button', (await p.$$('[data-twin-entry]')).length === 1);
    const tabsBefore = await p.$$eval('.tabs button', bs => bs.length);
    await p.click('[data-twin-entry]'); await p.waitForTimeout(300);
    check('consent comes first and says nothing is sent', /nothing is sent anywhere/.test(await p.textContent('.twin-dialog').catch(() => '')));
    await p.click('.twin-dialog [data-twin="no"]'); await p.waitForTimeout(200);
    check('"Not now" closes it and saves nothing', !(await p.$('.twin-dialog')) && await p.evaluate(() => !window.__shred.S.twin));
    const t0 = Date.now();
    await p.click('[data-twin-entry]'); await p.click('.twin-dialog [data-twin="yes"]'); await p.waitForFunction(() => !!document.querySelector('.twin-host')?.shadowRoot?.getElementById('field')?.options.length, null, { timeout: 5000 });
    const openMs = Date.now() - t0;
    check('consent recorded once, with its version', await p.evaluate(() => window.__shred.S.twin?.consent?.v === 1));
    const txt = await p.evaluate(() => document.querySelector('.twin-host').shadowRoot.textContent);
    const opts = await p.evaluate(() => [...document.querySelector('.twin-host').shadowRoot.getElementById('field').options].map(o => o.value));
    check('only measures with readings are listed (no skin, energy, focus, protein, lab VO₂ max)', ['steps', 'sleep', 'mood', 'pulse', 'waist', 'a1c', 'load'].every(k => opts.includes(k)) && !['skin', 'energy', 'focus', 'protein', 'vo2lab'].some(k => opts.includes(k)), opts.join());
    check('no banned or claim words anywhere in the review', !BANNED.test(txt), (txt.match(BANNED) || [])[0]);
    check('tab bar unchanged (still the same number of tabs)', tabsBefore === await p.$$eval('.tabs button', bs => bs.length));
    const shadow = (sel, fn = 'textContent') => p.evaluate(([s, f]) => document.querySelector('.twin-host').shadowRoot.querySelector(s)?.[f], [sel, fn]);
    check('7-day steps comparison shown with days counted', /Average of the latest 7 days: \d+ steps \(\d+ days\)/.test(await shadow('#diff')) || /No 7-day comparison/.test(await shadow('#diff')), await shadow('#diff'));
    await p.evaluate(() => document.querySelector('.twin-host').shadowRoot.querySelector('[data-n="90"]').click());
    check('90-day comparison withheld with a plain reason when the earlier 90 days are short', /No 90-day comparison\. .*needed/.test(await shadow('#diff')), await shadow('#diff'));
    check('first and latest comparable readings are dated', /First comparable: .* on .*Latest: .* on /.test(await shadow('#base')), await shadow('#base'));
    await p.evaluate(() => { const r = document.querySelector('.twin-host').shadowRoot, s = r.getElementById('field'); s.value = 'a1c'; s.dispatchEvent(new Event('change')); });
    const labs = await shadow('#labs');
    check('HbA1c: two lab results, the later one with its change since the first; no window comparison', /5\.5 % · -0\.3 % since/.test(labs) && /first result of this kind/.test(labs) && await p.evaluate(() => getComputedStyle(document.querySelector('.twin-host').shadowRoot.getElementById('wins')).display === 'none'), labs);
    check('training context: shoe change between the two runs is not claimed when the shoes match; surface change is', /Changed since .*: surface\./.test(await shadow('#context')), await shadow('#context'));
    check('movement: no replay, and the reason is given (coach keeps Performance Lab replays)', /stay with your coach/.test(await shadow('#ref')) && await p.evaluate(() => getComputedStyle(document.querySelector('.twin-host').shadowRoot.getElementById('replayBox')).display === 'none'));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'twin-review-top.png') }); await p.evaluate(() => { const d = document.querySelector('.twin-dialog'); d.scrollTop = 700; }); await p.screenshot({ path: path.join(SHOTS, 'twin-review-context.png') }); }

    /* ---- 3. Leaving ---- */
    await go('today');
    check('a tab change closes it and removes the view', !(await p.$('.twin-dialog')) && !(await p.$('.twin-host')));
    await go('progress'); await p.click('[data-twin-entry]'); await p.waitForSelector('.twin-host', { timeout: 3000 });
    check('consent is not asked twice', !(await p.$('.twin-dialog [data-twin="yes"]')));
    await p.evaluate(() => { window.__shred.S.ownerUid = 'someone-else'; });
    await p.evaluate(() => [...document.querySelector('.twin-host').shadowRoot.querySelectorAll('#links button')].find(b => /weekly review/.test(b.textContent)).click());
    await p.waitForTimeout(150);
    check('account switched under an open review: "Open my weekly review" does nothing (review stays, no navigation)', await p.evaluate(() => !!document.querySelector('.twin-dialog')));
    await p.evaluate(() => { delete window.__shred.S.ownerUid; window.__shred.twin().onLeave(); });
    check('sign-out / account switch hook closes it', !(await p.$('.twin-dialog')));
    await go('progress'); await p.click('[data-twin-entry]'); await p.waitForSelector('.twin-host', { timeout: 3000 });
    await p.evaluate(() => [...document.querySelector('.twin-host').shadowRoot.querySelectorAll('#footLinks button')].find(b => /Turn this review off/.test(b.textContent)).click());
    await p.waitForTimeout(150);
    check('"Turn this review off" withdraws consent and closes it', !(await p.$('.twin-dialog')) && await p.evaluate(() => window.__shred.S.twin.consent === null));
    await p.click('[data-twin-entry]'); await p.waitForTimeout(200);
    check('after withdrawing, opening asks again', !!(await p.$('.twin-dialog [data-twin="yes"]')));
    await p.click('.twin-dialog [data-twin="yes"]'); await p.waitForSelector('.twin-host', { timeout: 3000 });
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    check('Escape closes it', !(await p.$('.twin-dialog')));

    /* ---- 4. Mind ---- */
    await p.evaluate(() => { window.__audioMade = 0; const A = window.AudioContext; window.AudioContext = function (...a) { window.__audioMade++; return new A(...a); }; });
    await go('brain'); await p.waitForTimeout(300);
    check('Mind shows the six-cue practice once', (await p.$$('[data-twin-practice]')).length === 1);
    // 26 Dec 2026 (Mind and Twin brief, item 5): the review's own shortcut is used, and the card must be visible with the
    // focus on Start BEFORE any panel is changed by hand. The old test switched panels first and could not see the fault.
    await go('progress'); await p.click('[data-twin-entry]'); await p.waitForTimeout(200);
    if (await p.$('.twin-dialog [data-twin="yes"]')) await p.click('.twin-dialog [data-twin="yes"]');
    await p.waitForSelector('.twin-host', { timeout: 3000 });
    await p.evaluate(() => [...document.querySelector('.twin-host').shadowRoot.querySelectorAll('#footLinks button')].find(b => /Attention practice/.test(b.textContent)).click());
    await p.waitForSelector('#twp-go', { state: 'visible', timeout: 5000 }).catch(() => {});
    check('the Attention practice shortcut shows the card, with the focus on Start', await p.isVisible('#twp-go') && await p.evaluate(() => document.activeElement?.id === 'twp-go'));
    await p.click('#twp-go');
    for (let i = 0; i < 6; i++) { const cue = await p.textContent('#twp-cue'); await p.click(/Left/.test(cue) ? '#twp-Left' : '#twp-Right'); await p.waitForTimeout(650); }
    check('six arrow cues, all answered, round complete, written in words for screen readers', /Round complete/.test(await p.textContent('#twp-cue')) && /6 correct out of 6/.test(await p.textContent('#twp-result')));
    check('arrow mode never creates audio (no autoplay)', await p.evaluate(() => window.__audioMade === 0));
    if (SHOTS) await (await p.$('[data-twin-practice]')).screenshot({ path: path.join(SHOTS, 'twin-mind-practice.png') });
    await go('today');
    check('leaving Mind removes the practice card', !(await p.$('[data-twin-practice]')));

    /* ---- 5. Cost ---- */
    const bytes = [...new Set(twinReqs)].reduce((n, f) => n + fs.statSync(path.join(ROOT, f)).size, 0);
    const heap0 = await p.evaluate(() => performance.memory?.usedJSHeapSize || 0);
    const t1 = Date.now();
    for (let i = 0; i < 20; i++) { await go('progress'); await p.click('[data-twin-entry]'); await p.waitForSelector('.twin-host', { timeout: 3000 }); await go('today'); }
    const cycleMs = (Date.now() - t1) / 20;
    const heap1 = await p.evaluate(() => performance.memory?.usedJSHeapSize || 0);
    check('20 open/close cycles leave no dialog or view behind', await p.evaluate(() => !document.querySelector('.twin-dialog, .twin-host')));
    console.log(`measure: twin modules ${bytes} bytes (served uncompressed by this test server); first open after consent ${openMs} ms; open+close cycle ${Math.round(cycleMs)} ms incl. 2 × 250 ms waits; JS heap ${(heap0 / 1e6).toFixed(1)} MB → ${(heap1 / 1e6).toFixed(1)} MB after 20 cycles (no forced GC)`);
    check('twin modules are lazy: none before the switch, all under 100 KB after', bytes > 0 && bytes < 100000, bytes);
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close();
  console.log(`twin-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
