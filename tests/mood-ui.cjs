// Daily mood check-in in the real app (js/moodui.js): one tap on Mind, edit the same day, energy and note, the 7/30-day
// chart, patterns hidden below 14 days and shown after, the low-mood care card with the crisis numbers, the evening
// prompt on Home, the backup file and "Delete all my data".
// Run: node tests/mood-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5;
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    // A fixed evening, so the Home prompt is predictable (20:30 local time).
    const evening = new Date(); evening.setHours(20, 30, 0, 0);
    await p.clock.install({ time: evening });
    const K = 'shred_qk_v1';
    const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const setS = async src => { await p.evaluate(([k, s]) => { const S = JSON.parse(localStorage.getItem(k) || '{}'); new Function('S', s)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, src]); await p.goto('https://shred.local/'); await p.waitForTimeout(700); };
    const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(250); };
    const mind = async () => { await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(400); };
    const home = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400); };

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // Short sign-up (2026-12-12): focus, goal, about, body, training, plan; the name is on the plan screen.
    for (const s of ['#obAreas [data-area=physical]', '#obGoals [data-goal=muscle]', '#aboutNext', '#obBodySkip', '#obTrainNext']) { await p.click(s); await p.waitForTimeout(150); }
    await p.fill('#welcomeName', 'Sara'); await p.click('#obDone'); await p.waitForTimeout(150);
    check('signed up', (await read()).profile?.name === 'Sara');

    // 1. Home in the evening: the one-tap prompt; tapping a face saves today.
    await home();
    check('home: evening check-in shown when today is not logged', await p.isVisible('#moodHome') && /How was your mood today/.test(await p.textContent('#moodHome')));
    await tap('#homeFace4');
    check('home: one tap saves today (Good)', (await read()).moodLog?.length === 1 && (await read()).moodLog[0].mood === 4);
    check('home: shows it was saved, not the faces again', /Saved: Good/.test(await p.textContent('#moodHome')) && !(await p.$('#homeFace4')));

    // 2. Mind: the check-in card shows today's choice; change it the same day (still one entry), add energy and a note.
    await mind();
    check('mind: today\'s face is selected', (await p.getAttribute('#mindFace4', 'aria-pressed')) === 'true');
    await tap('#mindFace2');
    await tap('#moodCard [data-mood="energy:1"]');
    await p.fill('#moodNote', 'Long day at work'); await tap('#moodCard [data-mood=note]');
    { const st = await read(); check('mind: edit the same day → one entry with mood, energy and note', st.moodLog.length === 1 && st.moodLog[0].mood === 2 && st.moodLog[0].energy === 1 && st.moodLog[0].note === 'Long day at work', JSON.stringify(st.moodLog)); }
    check('mind: the note box keeps the note and is limited to 120 characters', (await p.inputValue('#moodNote')) === 'Long day at work' && (await p.getAttribute('#moodNote', 'maxlength')) === '120');

    // 3. Chart: 7 days by default, 30 days on tap; patterns hidden below 14 days.
    check('chart: 7 days, one bar for today', (await p.$$('#moodChartCard .mood-chart rect')).length === 1 && /1 of 7 days logged/.test(await p.textContent('#moodAvg')));
    await tap('#moodChartCard [data-mood="range:30"]');
    check('chart: 30-day view', /of 30 days logged/.test(await p.textContent('#moodAvg')) && (await p.$$('#moodChartCard .mood-chart circle')).length === 29);
    check('patterns: hidden below 14 days', !(await p.$('#moodPatterns')) && /after 14 days of check-ins \(1 so far\)/.test(await p.textContent('#moodChartCard')));

    // 4. 20 days logged with training and sleep → the patterns card, worded as patterns with the days behind them.
    await setS(`const D = ${DAY}, now = Date.now(), k = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      S.moodLog = []; S.sessions = (S.sessions || []).filter(s => s.demo); S.readiness = [];
      for (let i = 19; i >= 0; i--) { const t = now - i * D, tr = i % 2 === 0; S.moodLog.push({ day: k(t), at: t, mood: tr ? 4 : 2 }); if (tr) S.sessions.push({ at: t - 3600e3, ex: 'squat', reps: 5, good: 5, kg: 40 }); S.readiness.push({ at: t - 12 * 3600e3, sleepH: tr ? 7.5 : 5 }); }`);
    await mind(); await tap('#moodChartCard [data-mood="range:30"]');
    { const t = (await p.textContent('#moodPatterns').catch(() => '')) || '';
      check('patterns: shown from 14 days, with the days behind each line', /from 20 days you logged/.test(t) && /On the 10 days you trained, your mood averaged 4 out of 5; on the 10 days you didn't, 2/.test(t) && /under 6 hours' sleep/.test(t), t);
      check('patterns: says patterns, not causes', /patterns in your own log, not causes/.test(t) && !/because|caused by|makes you/i.test(t)); }
    check('chart: 30-day bars for the logged days', (await p.$$('#moodChartCard .mood-chart rect')).length === 20);

    // 5. Three lowest days in a row → Muhammad's care card with the crisis numbers (from js/safety.js) and Message QK.
    await setS(`const D = ${DAY}, now = Date.now(), k = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      S.moodLog = [0, 1, 2].map(i => ({ day: k(now - i * D), at: now - i * D, mood: 1, note: 'very private' })).reverse(); S.moodCare = null;`);
    await mind();
    { const t = (await p.textContent('#moodCare').catch(() => '')) || '';
      check('care: card from Muhammad after 3 lowest days', /Muhammad/.test(t) && /last 3 days have felt really low/.test(t), t);
      check('care: crisis numbers shown (UAE 998/999, Pakistan 1122/15)', /998/.test(t) && /999/.test(t) && /1122/.test(t) && /\b15\b/.test(t), t);
      check('care: no coach link → no "QK can see" line', !/QK can see/.test(t)); }
    await home();
    check('care: also on Home', await p.isVisible('#moodCareHome'));
    await tap('#moodCareHome [data-mood=qk]');
    check('care: "Message QK" opens the chat', await p.isVisible('#chatSheet'));
    await p.click('#chatClose'); await p.waitForTimeout(200);
    await tap('#moodCareHome [data-mood=close]');
    check('care: "Thanks" closes it for this run of low days', !(await p.$('#moodCareHome')) && (await read()).moodCare?.closed);

    // 6. Backup file has the mood log; Delete all my data removes it.
    await p.click('.tabs [data-tab=progress]').catch(() => {}); await p.waitForTimeout(300);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.$eval('#backupBtn', el => el.click())]);
    const backup = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    check('backup: the file has the mood log', Array.isArray(backup.moodLog) && backup.moodLog.length === 3 && backup.moodLog[0].mood === 1);
    // The wipe box sits in a folded section of a settings screen: type into it the way the page would see it.
    await p.$eval('#wipeConfirm', el => { el.value = 'DELETE'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.$eval('#wipeBtn', el => el.click()); await p.waitForTimeout(2000);
    check('delete all my data: the mood log is gone', !(await p.evaluate(k => localStorage.getItem(k) || '', K)).includes('moodLog'));
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
