// The Sleep screen in the real app (js/sleep-ui.js; five-star build-out, Sleep and wearables, 22 Dec 2026): open it
// from Home, empty state, add a night in a few taps, a refused entry, a gap that stays a gap, device and typed figures
// side by side, heart readings by day, and the checks every screen gets (one filled button, 44 px targets, no sideways
// scroll, no banned word).
// Run (shared lock): run-browser.sh "$PWD" tests/sleep-ui.cjs Asia/Dubai
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 500) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
(async () => {
  const b = await launch(), errs = [], sent = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    // 24 Dec 2026, deliberate change: the clock is set to 10:00 on today's date. From 18:00 Home puts the evening mood check first
    // (js/homeplan.js homeOrder), so the morning check-in card, and the Sleep link in it, sit under "More for today" and this
    // file failed on any evening run. No check is changed; the day and everything else stay real.
    const p = await c.newPage(); { const d = new Date(); d.setHours(10, 0, 0, 0); await p.clock.install({ time: d }); } p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { const u = r.url(); if (!u.startsWith('https://shred.local/') && !/fonts\.(googleapis|gstatic)\.com/.test(u) && !u.startsWith('data:') && !u.startsWith('blob:')) sent.push(`${r.method()} ${u}`); });
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { name: 'Test', age: 30 }); await p.waitForTimeout(800);
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(300);
    const text = sel => p.evaluate(s => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() || '', sel);
    const row = day => p.evaluate(d => { const li = document.querySelector(`#slList [data-slday="${d}"]`); return li ? { text: li.textContent.replace(/\s+/g, ' ').trim(), src: li.dataset.src, none: li.classList.contains('none') } : null; }, day);
    const days = await p.evaluate(async () => { const D = await import('/js/daily-inputs.js'), t = D.localDay(Date.now()); return Array.from({ length: 14 }, (_, i) => D.addDay(t, -i)); });
    const sentBefore = sent.length;

    // ---------- from Home ----------
    check('Home has one way to Sleep: its ring', (await p.$$('#scoreCard [data-score=sleep]')).length === 1 && !(await p.isVisible('#sleepOpen'))); // 26 Dec 2026, deliberate (QK)
    await tap('#scoreCard [data-score=sleep]'); await p.waitForTimeout(200);
    check('it opens the Sleep screen; Back says Home', await p.evaluate(() => document.querySelector('#sleep').classList.contains('on')) && /Home/.test(await text('#sleep > .back')));

    // ---------- nothing yet ----------
    check('empty state says what to do; no week card, no list, no invented numbers', await p.isVisible('#slEmpty') && !(await p.$('#slWeek')) && !(await p.$('#slNights')) && /Add last night/.test(await text('#slEmpty')));
    check('heart readings: empty state with two ways to start', /No resting heart rate or HRV on this phone yet/.test(await text('#slHeartEmpty')) && await p.isVisible('#slHeart [data-go=vitals]') && await p.isVisible('#slHeart [data-go=progress]'));

    // ---------- add last night: two times and Save ----------
    await p.fill('#slBed', '23:15'); await p.fill('#slWake', '06:45'); await p.waitForTimeout(100);
    check('bed and wake fill in the hours', (await p.inputValue('#slHours')) === '7.5', await p.inputValue('#slHours'));
    await tap('#slSave');
    let r = await row(days[0]);
    check('saved: last night shows 7 h 30 min, typed, with its times', r && /Last night/.test(r.text) && /7 h 30 min/.test(r.text) && /Typed/.test(r.text) && /23:15 to 06:45/.test(r.text) && r.src === 'reported', JSON.stringify(r));
    check('a status line confirms the save', /Saved: 7 h 30 min/.test(await text('#slMsg')));
    check('it is in the saved app data (S.sleepLog) and in storage', await p.evaluate(d => window.__shred.S.sleepLog.nights[d]?.sleepH === 7.5 && /"sleepLog"/.test(localStorage.getItem('shred_qk_v1') || ''), days[0]));
    check('the shared resolver reads it: Home and the Recovery sleep line see the same night', await p.evaluate(async () => { const D = await import('/js/daily-inputs.js'); const w = D.sleepWindow(window.__shred.S, { min: 1 }); return w.h === 7.5 && w.nights === 1; }));
    check('one night: counted, no average yet, the other nights say "No record"', /1 of the last 7 nights/.test(await text('#slLines')) && /An average needs 4 nights/.test(await text('#slLines')) && (await row(days[1])).none && /No record/.test((await row(days[1])).text));

    // 28 Dec 2026 (QK's report): after one saved night Home's ring shows it, also after the app is closed and opened.
    const ring = () => p.evaluate(() => document.querySelector('#scoreCard [data-score=sleep] b')?.textContent);
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(900); check('Home: the Sleep ring shows the one night just saved', (await ring()) === '7.5h', await ring());
    await p.reload(); await p.waitForFunction(() => window.__shred && document.querySelector('#scoreCard [data-score=sleep]')); await p.waitForTimeout(900); check('and still after reopening the app', (await ring()) === '7.5h', await ring());
    await p.evaluate(() => window.__shred.tab('sleep')); await p.waitForTimeout(300); await p.evaluate(() => { const d = document.querySelector('#slEntryFold'); if (d) d.open = true; });

    // ---------- a refused entry ----------
    await p.selectOption('#slDay', days[1]); await p.waitForTimeout(150);
    check('choosing another night prefills the times typed last, and says so', (await p.inputValue('#slBed')) === '23:15' && await p.isVisible('#slPrefill'));
    await p.fill('#slHours', '12'); await tap('#slSave');
    check('more hours than the time in bed is refused, in plain words, and nothing is saved', /more than the 7 h 30 min between/.test(await text('#slMsg')) && await p.evaluate(d => !window.__shred.S.sleepLog.nights[d], days[1]));
    await p.fill('#slHours', '7'); await tap('#slSave');
    check('lowering the hours (awake in bed) is accepted', /7 h 00 min/.test((await row(days[1])).text));

    // ---------- the Add button on an empty night ----------
    await tap(`#slList [data-sladd="${days[3]}"]`);
    check('Add on an empty night picks that night in the form', (await p.inputValue('#slDay')) === days[3]);
    await p.fill('#slBed', ''); await p.fill('#slWake', ''); await p.fill('#slHours', '6'); await tap('#slSave');
    check('hours on their own are enough', /6 h 00 min/.test((await row(days[3])).text) && (await row(days[2])).none);
    await tap(`#slList [data-sldel="${days[3]}"]`);
    check('"Remove what I typed" empties that night again', (await row(days[3])).none && /Removed/.test(await text('#slMsg')));

    // ---------- a watch joins in: device nights, one disagreement, heart readings ----------
    await p.evaluate(ds => { const S = window.__shred.S, mk = (i, h, bedH, bedM) => { const d = new Date(ds[i] + 'T00:00:00'); const start = new Date(d.getTime() - (24 - bedH) * 3600e3 + bedM * 60e3).getTime(), end = start + h * 3600e3; return [ds[i + 1], { asleepMin: Math.round(h * 60), start, end, source: 'w', sourceName: 'Apple Watch' }]; };
      S.health = { data: { nights: Object.fromEntries([mk(1, 6, 23, 30), mk(2, 7, 23, 0), mk(4, 7.25, 22, 50), mk(5, 6.5, 23, 20)]), daily: { resting_hr: {} }, nightly: { hrv_sdnn: {}, hrv_rmssd: {}, breathing_rate: {}, skin_temp: {} } }, asked: {}, granted: null, at: 0, status: null };
      for (let i = 0; i < 20; i++) if (i !== 4) S.health.data.daily.resting_hr[ds[Math.min(i, 13)] && i < 14 ? ds[i] : new Date(Date.parse(ds[13] + 'T12:00:00') - (i - 13) * 864e5).toISOString().slice(0, 10)] = { value: i < 7 ? 57 : 54, source: 'w', sourceName: 'Apple Watch', n: 1 };
      for (let i = 0; i < 5; i++) S.health.data.nightly.hrv_sdnn[ds[i + 1]] = { value: 42 + i, source: 'w', sourceName: 'Apple Watch', n: 4 };
      window.__shred.tab('sleep'); }, days); await p.waitForTimeout(250);
    // (the device nights start one night back, so the test does not depend on the hour it runs at)
    r = await row(days[1]);
    check('device night and typed figure 30+ min apart: both are shown, the device\'s is in use', r.src === 'recorded' && /6 h 00 min/.test(r.text) && /Device 6 h 00 min · you typed 7 h 00 min/.test(r.text) && /Using the device/.test(r.text), JSON.stringify(r));
    await tap(`#slList [data-sluse="mine"][data-day="${days[1]}"]`); r = await row(days[1]);
    check('"Use mine": the typed figure counts for that night, never the two added', r.src === 'corrected' && /^The night before ?7 h 00 min/.test(r.text) && /Corrected by you/.test(r.text) && !/13 h/.test(r.text), JSON.stringify(r));
    await tap(`#slList [data-sluse="device"][data-day="${days[1]}"]`); r = await row(days[1]);
    check('"Use the device\'s": back to the recorded night', r.src === 'recorded' && /Using the device/.test(r.text), JSON.stringify(r));
    r = await row(days[2]);
    check('a device night shows its source and its own bed and wake times', /7 h 00 min/.test(r.text) && /Device · Apple Watch/.test(r.text) && /23:00 to 06:00/.test(r.text), JSON.stringify(r));
    await tap(`#slList [data-sledit="${days[2]}"]`);
    check('Correct on a device night starts from the device\'s figures and explains what saving does', (await p.inputValue('#slBed')) === '23:00' && (await p.inputValue('#slHours')) === '7' && /never added together/.test(await text('#slDevNote')));
    const wk = await text('#slLines');
    check('the week: 5 of 7 nights, an average, times with their spread, the missing nights named', /5 of the last 7 nights/.test(wk) && /Average \d h \d\d min a night/.test(wk) && /Bed time around \d\d:\d\d, give or take \d+ min/.test(wk) && /No record: /.test(wk) && /never guessed/.test(wk), wk);
    check('the week card says it is separate from the Recovery number', /separate from your weekly Recovery number/.test(await text('#slWeek')));
    // 27 Dec 2026: sleep stages, only for a night the device staged.
    check('no stages recorded: no stages card', !(await p.$('#slStages')));
    await p.evaluate(async () => { const S = window.__shred.S, SC = await import('/js/sleep-core.js'); window.__keepNights = JSON.stringify(S.health.data.nights); window.__keepLog = JSON.stringify(S.sleepLog || null);
      const d = new Date(), end = +new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 1), start = end - 7 * 36e5, l = new Date(start - 12 * 36e5), k = `${l.getFullYear()}-${String(l.getMonth() + 1).padStart(2, '0')}-${String(l.getDate()).padStart(2, '0')}`;
      if (S.sleepLog?.nights) for (const x of SC.nights(S).filter(r => r.today)) delete S.sleepLog.nights[x.day];
      S.health.data.nights[k] = { asleepMin: 400, start, end, source: 'w', sourceName: 'Apple Watch', stages: { deep: 60, rem: 100, light: 240 } };
      const U = await import('/js/sleep-ui.js'); U.renderSleep(); });
    check('stages: one bar and three plain lines, called an estimate', await p.evaluate(() => { const e = document.querySelector('#slStages'); return !!e && e.querySelectorAll('.sl-stages i').length === 3 && /Deep 1 h/.test(e.textContent) && /REM 1 h 40 min/.test(e.textContent) && /Light 4 h/.test(e.textContent) && /Estimated by your device/.test(e.textContent); }), await p.evaluate(() => document.querySelector('#slStages')?.textContent || 'no card'));
    await p.evaluate(async () => { const S = window.__shred.S; S.health.data.nights = JSON.parse(window.__keepNights); const l = JSON.parse(window.__keepLog); if (l) S.sleepLog = l; (await import('/js/sleep-ui.js')).renderSleep(); });
    check('chart: one slot per night, empty slots for nights with no record', await p.evaluate(() => document.querySelectorAll('#slNights .sl-bar').length + document.querySelectorAll('#slNights .sl-gap').length === 14 && document.querySelectorAll('#slNights .sl-gap').length === 9));
    const hr = await text('#slRhr'), hv = await text('#slHrv');
    check('resting heart rate: latest, last 7 days against the weeks before, gaps stated', /Latest 57 bpm/.test(hr) && /Last 7 days about 57 bpm; the 3 weeks before, about 54 bpm/.test(hr) && /have no reading and are left empty/.test(hr), hr);
    check('HRV keeps the name of its measure and its source', /HRV \(SDNN\)/.test(hv) && /from Apple Watch/.test(hv), hv);
    check('heart card says who worked the numbers out and that Today is unchanged', /not measured by this app/.test(await text('#slHeart')) && /unchanged/.test(await text('#slHeart')));

    // ---------- every-screen checks ----------
    const shape = await p.evaluate(() => { const s = document.querySelector('#sleep'), vis = e => e.offsetParent !== null;
      return { cta: [...s.querySelectorAll('.cta')].filter(vis).length, small: [...s.querySelectorAll('button, select, input, summary')].filter(vis).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => `${e.id || e.className || e.tagName}:${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    check('one filled button on the screen', shape.cta === 1, shape.cta);
    check('every control is at least 44 px', !shape.small.length, shape.small.join(' '));
    check('no sideways scroll at 390 px', shape.over <= 0, shape.over);
    await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(200);
    check('no sideways scroll at 320 px', await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 0));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => document.querySelector('#slAbout').open = true);
    const all = await text('#sleep');
    check('no banned word anywhere on the screen', !BANNED.test(all), (all.match(BANNED) || [])[0]);
    check('no score out of 100 and no verdict on the person', !/\/100|\bscore\b/i.test(all.replace(/Recovery number/g, '')));
    check('"Where these numbers come from" names its sources and says what stays on the phone', /Watson/.test(all) && /Huang/.test(all) && /stay on this phone/.test(all) && /not a medical check/.test(all));
    check('nothing was sent anywhere while using the screen', sent.length === sentBefore, sent.slice(sentBefore).join(' | '));

    // ---------- back, and a reload keeps it ----------
    await tap('#sleep > .back'); check('Back returns to Home', await p.evaluate(() => document.querySelector('#today').classList.contains('on')));
    await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => window.__shred.tab('sleep')); await p.waitForTimeout(250);
    check('after a reload the typed nights are still there', /7 h 30 min/.test((await row(days[0]))?.text || '') && await p.evaluate(d => !!window.__shred.S.sleepLog?.nights?.[d], days[1]));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'sleep-ui: all pass'); process.exit(fails ? 1 : 0);
})();
