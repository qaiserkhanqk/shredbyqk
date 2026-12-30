// The running screen as a member uses it (29 Dec 2026): today's run with one button, the next runs, the plan as bars, a week with
// its total, moving a run, "Not feeling 100%?" (warning signs first) and "Going on holiday?". Run: node tests/run-plan-ui.cjs
// SHOTS=/some/folder saves a picture of every state (never in the repo).
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); };
const BANNED = /unlock|elevate|revolutioni|game-changer|holistic|guarantee|\bcures?\b|diagnos|accurate|validated|Runna/i;
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s), get = (f, a) => p.evaluate(f, a), tap = async s => { await p.click(s); await p.waitForTimeout(250); };
    const shot = async (n, sel) => { if (!SHOTS) return; if (sel) await get(s => document.querySelector(s)?.scrollIntoView({ block: 'start' }), sel); else await get(() => { document.querySelector('#rsheetBody').parentElement.scrollTop = 0; document.querySelector('#rsheet').scrollTop = 0; }); await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, `${n}.png`) }); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(600);
    const open = async () => { await get(() => document.querySelector('#runBtn').click()); await p.waitForSelector('#rsheet:not([hidden]) #rsheetTitle'); await p.waitForTimeout(300); };
    // A half marathon plan in its second week, with a run today that can move.
    const seed = await get(async () => {
      const S = window.__shred.S, R = await import('/js/running.js'), D = 864e5; S.profile.age = 35; S.profile.pain = []; S.readiness = []; S.runs = []; S.gaits = [];
      S.sessions = (S.sessions || []).filter(s => s.kind !== 'run'); S.run = { test: { at: Date.now() - 5 * D, kind: 5000, distM: 5000, secs: 1500, vdot: 38.3 }, done: {}, log: [], plan: null };
      for (let back = 7; back < 14; back++) for (let w = 0; w < 7; w++) { const wd = new Date().getDay();
        S.run.plan = { id: 'half', days: 4, startedAt: Date.now() - back * D, weeklyKm: 24, longestKm: 10, weekdays: [0, 2, 4, 5].map(i => (wd + i + w) % 7) };
        const it = R.runningDay(S, Date.now()).find(x => x.kind === 'run'); if (it && it.type === 'easy' && R.moveOptions(S, it.key).some(o => !o.why)) { S.run.log = [{ at: Date.now() - 3 * D, km: 10, key: 'x' }]; return { key: it.key, title: it.title, km: it.km }; } }
      return null; });
    check('set up: an easy run today', !!seed); await open();

    // 1. Today: one run, one button; the next runs under it.
    const today = await text('#runToday'); check('today comes first, with its name and steps', today.includes(seed.title) && /Easy \d/.test(today), today);
    check('one main button on it', (await p.$$('#runToday .cta')).length === 1 && await p.isVisible('#runGo'));
    check('easy pace is worded as a limit', /No faster than \d:\d\d \/km/.test(today) && !/Target/.test(today), today);
    check('the next runs are listed below, not today\'s', (await p.$$('#runNext .run-row')).length === 3 && await get(() => document.querySelector('#runToday').getBoundingClientRect().bottom <= document.querySelector('#runNext').getBoundingClientRect().top));
    await shot('1-today');

    // 2. The plan as one picture.
    const bars = await p.$$eval('#runPlanBars .run-wk', l => l.map(x => ({ n: +x.dataset.runweek, label: x.getAttribute('aria-label'), h: x.querySelector('.run-bar').getBoundingClientRect().height, easier: x.classList.contains('easier'), kinds: x.querySelectorAll('i').length })));
    check('one bar a week, each said in words', bars.length === 12 && bars.every(x => /^Week \d+(, this week)?: [\d.]+ km/.test(x.label)), bars.slice(0, 2)); check('easier weeks are marked and lower than the week before', bars[3].easier && bars[3].h < bars[2].h && /easier week/.test(bars[3].label), bars.slice(2, 4));
    check('more than one run colour, each named in the key', bars[5].kinds >= 3 && /Easy[\s\S]*Long[\s\S]*(Steady|Threshold)/.test(await text('.run-key')) && /Easier week/.test(await text('.run-key')));
    check('the bars fit the phone', await get(() => { const r = document.querySelector('#runPlanBars'); return r.scrollWidth <= r.clientWidth + 1 && document.querySelector('#rsheetBody').scrollWidth <= document.querySelector('#rsheetBody').clientWidth + 1; }));
    await shot('2-plan', '#runPlanCard'); await tap('#runPlanBars [data-runweek="6"]');
    check('tapping a week opens it, with its total', /Week 6 of 12/.test(await text('.run-nav')) && /about [\d.]+ km/.test(await text('.run-nav')) && await get(() => document.querySelector('#runPlanBars .on').dataset.runweek === '6'));
    const steps = await text('#runPlanCard'); check('runs show warm up, repeats, rest and cool down', ['Warm up', '×', 'Rest', 'Cool down'].every(x => steps.includes(x)), steps.slice(0, 500)); await shot('3-week6', '.run-nav');
    await tap('#runPlanBars [data-runweek="2"]');

    // 3. Move a run.
    const wk = () => get(k => { const d = document.querySelector(`#runPlanCard .run-sess[data-key="${k}"]`)?.closest('.run-day'); return d?.querySelector('.eyebrow').innerText; }, seed.key), was = await wk(), km = await text('.run-nav');
    await tap(`[data-runmove="${seed.key}"]`); const days = await p.$$eval('[data-runto]', l => l.map(x => x.innerText)); check('Move offers only days that fit', days.length >= 1 && days.length < 7, days); await shot('4-move', `.run-sess[data-key="${seed.key}"]`);
    await tap('[data-runto]'); check('the run moves; the week\'s total does not change', await wk() !== was && await text('.run-nav') === km, [was, await wk()]);
    check('today now says there is no run', /No run today/.test(await text('#runToday')) && !(await p.$('#runGo')));
    check('the training calendar shows the moved day', await get(async k => { const S = window.__shred.S, R = await import('/js/running.js'); return !R.runningDay(S, Date.now()).some(x => x.key === k) && !!S.run.plan.moves[k]; }, seed.key));
    await get(() => { delete window.__shred.S.run.plan.moves; }); await open();

    // 4. Holiday.
    const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    check('two plan buttons', await p.isVisible('[data-rr=ask]') && await p.isVisible('[data-rr=trip]')); await tap('[data-rr=trip]'); await shot('5-holiday', '#runPlanBars');
    await tap('[data-rr=trip-rest]'); check('no end date: it asks, and saves nothing', await p.isVisible('[data-realign=tripAsk]') && await get(() => !window.__shred.S.run.realign));
    await p.fill('[data-rrf=until]', iso(5)); await tap('[data-rr=trip-rest]');
    check('holiday on: no run today, and it says until when', /Away until/.test(await text('[data-realign=trip]')) && /No run today/.test(await text('#runToday')) && !(await p.$('#runGo')), await text('#runToday')); await shot('6-away');
    check('the gym plan is not paused', await get(() => !window.__shred.S.pause && !window.__shred.S.profile.travel)); await tap('[data-rr=trip-end]'); check('"I\'m back" brings the run back', await p.isVisible('#runGo'));

    // 5. Not feeling 100%: warning signs first, then rest or easier.
    await tap('[data-rr=ask]'); check('the warning signs are asked first', /Chest pain, fainting/.test(await text('[data-realign=signs]')) && !(await p.$('[data-rr=rest]'))); await shot('7-signs', '#runPlanBars');
    await tap('[data-rr=nosign]'); await shot('8-unwell', '#runPlanBars'); await tap('[data-rr=ease]');
    check('easier runs: today is shorter', /Easy run, /.test(await text('#runToday')) && await get(k => parseFloat(document.querySelector('#runToday .run-title').innerText.match(/[\d.]+/)[0]) < k, seed.km), await text('#runToday')); await tap('[data-rr=undo]');
    const kept = await get(() => JSON.stringify(window.__shred.S.profile.exSafety || null));
    await tap('[data-rr=ask]'); await tap('[data-rr=sign-exertional]'); await p.waitForTimeout(300);
    check('chest pain or fainting: urgent help opens at once', /emergency/i.test(await text('#rsheet')) && /Chest pain/.test(await text('#rsheet')), await text('#rsheet')); await shot('9-help');
    await tap('#stopOk'); await open(); check('running is on hold after it, said on the page, with no start or move', /see a doctor before training/i.test(await text('#runHeld')) && !(await p.$('#runGo')) && !(await p.$('[data-runmove]')) && !(await p.$('#runNext'))); await shot('10-held');
    await get(k => { const S = window.__shred.S; S.profile.exSafety = JSON.parse(k) || undefined; if (S.lg) { S.lg.exertionalSymptom = false; } delete S.run.realign; }, kept); await open();

    // 6. Times, words, start, done.
    check('the finish time is a range and an estimate', /Estimated half marathon time today: .*–/.test(await text('#runEstimate')), await text('#runEstimate')); await tap('#runPaces > summary'); check('every time in My paces is a range', (await p.$$eval('#runTimes .data', l => l.map(x => x.innerText))).every(x => /–/.test(x)) && /not a promise/.test(await text('#runTimes'))); await shot('11-paces', '#runPaces');
    const all = await text('#rsheet'); check('no banned words', !BANNED.test(all), all.match(BANNED)?.[0]);
    check('every control is named and 44 px tall where it is a main action', await get(() => [...document.querySelectorAll('#rsheet button')].every(x => (x.innerText.trim() || x.getAttribute('aria-label'))) && [...document.querySelectorAll('#runGo, [data-rr], [data-runmove], .run-row')].filter(x => x.offsetParent).every(x => x.getBoundingClientRect().height >= 43.5)));
    let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* optional */ }
    if (AXE && fs.existsSync(AXE)) { await get(() => document.querySelectorAll('#rsheet details').forEach(d => { d.open = true; })); await p.addScriptTag({ path: AXE }); const v = await get(async () => (await axe.run('#rsheet', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.filter(x => ['critical', 'serious'].includes(x.impact)).map(x => `${x.id}: ${x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)); check('no serious accessibility faults (axe)', !v.length, v.join(' ;; ')); } else console.log('note: axe-core not installed, accessibility audit skipped');
    await open(); await tap('#runGo'); await p.waitForTimeout(500); check('Start run opens the recorder', await p.isVisible('#hyRecStart'));
    await get(() => { const S = window.__shred.S; S.sessions.push({ at: Date.now(), ex: 'run', kind: 'run', name: 'Run', runId: 'r1', km: 5, workoutId: 'w1' }); }); await open(); check('after recording, the one button is Done', !(await p.$('#runGo')) && await p.isVisible('#runToday [data-rundone]'));
    await tap('#runToday [data-rundone]'); await tap('[data-runlink]'); check('it links the recorded run and says Done', /Done ✓/.test(await text('#runToday')) && !(await p.$('#runToday button')));
    // 7. The marathon level is what they can do; a small phone.
    await get(() => { const S = window.__shred.S; S.run.plan = null; S.run.injured = true; }); await open(); await p.selectOption('#runPlanId', 'marathon'); await p.waitForTimeout(250); check('levels say what you can do, not a rank', (await p.$$eval('#runLevel option', l => l.map(x => x.textContent))).every(x => /^You run/.test(x))); await shot('12-pick', '#runPicker');
    await p.setViewportSize({ width: 320, height: 640 }); await get(() => { window.__shred.S.run.plan = { id: 'marathon', level: 'advanced', days: 6, startedAt: Date.now(), weeklyKm: 65, longestKm: 24, slower: true }; }); await open(); check('20 weeks fit a 320 px phone', await get(() => document.querySelector('#rsheetBody').scrollWidth <= document.querySelector('#rsheetBody').clientWidth + 1 && document.querySelectorAll('.run-wk').length === 20)); await shot('13-small', '#runPlanCard');
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed: ' + e.message); }
  finally { await b.close(); }
  console.log(fails ? `run-plan-ui: ${fails} failing` : 'run-plan-ui: all pass'); process.exit(fails ? 1 : 0);
})();
