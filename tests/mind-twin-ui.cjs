// 26 Dec 2026 (Mind and Digital Twin brief): real-browser checks at phone size, synthetic data only.
// The usual test fixture is used (full sign-up, classic look; tests/browser.cjs); the focus and shortcut parts turn the Studio look on.
// Run one part: PART=support|shortcut|focus|tasks|alert node tests/mind-twin-ui.cjs (no PART: all of them).
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..'); // SHRED_ROOT: run against another copy, to see a check fail on the old code
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
const PARTS = {};

/** A signed-up phone. at: the clock, ticking; paused: the test moves time by hand. */
async function phone(b, { at = '2026-12-23T09:00:00+04:00', studio = false } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date(at) });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  if (studio) { await p.goto('https://shred.local/?qkTheme=studio'); await p.waitForTimeout(900); }
  p.errs = errs; p.vis = s => p.isVisible(s).catch(() => false);
  p.S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  p.edit = async fn => { await p.evaluate(`(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); (${fn})(S); localStorage.setItem(k, JSON.stringify(S)); })()`); await p.reload(); await p.waitForTimeout(900); };
  p.home = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400); };
  p.done = async () => { check('no page errors', errs.length === 0, errs.join(' | ')); await c.close(); };
  return p;
}

PARTS.support = async b => {
  const p = await phone(b);
  await p.edit(S => { const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    S.moodLog = [4, 3, 2, 1, 0].map(i => { const at = Date.now() - i * 864e5 - 60e3; return { day: day(at), at, mood: 2 }; });
    S.twin = { ...(S.twin || {}), plan: { v: 1, at: Date.now() - 1000, cats: { mind: true }, rev: 1 } }; });
  await p.home();
  check('five low days: the care card is on Home', await p.vis('#moodCareHome'));
  check('…with the ambulance numbers and a route to a person', /998/.test(await p.innerText('#moodCareHome')) && await p.vis('#moodCareHome [data-mood=qk]'));
  const m = await p.evaluate(() => globalThis.__qkDecision?.().departments.mind);
  check('the Twin has Mind permission and says a check-in was recorded, never "No action needed."', m && m.withheld === false && m.line === 'Mood check-in recorded.', JSON.stringify(m));
  // The department list sits in a closed "details", so its words are read from the page, open or not.
  await p.click('#tcWhyToday'); await p.waitForTimeout(300);
  const li = await p.$$eval('#rsheetBody li', xs => xs.map(x => x.textContent.trim()).filter(x => /^Mind/.test(x)));
  check('"Why today?" shows the neutral line for Mind', li.length === 1 && /Mood check-in recorded\./.test(li[0]) && !/No action needed/.test(li[0]), JSON.stringify(li));
  await p.done();
};

// Item 2: both alertness checks on the real screens. Short runs (the tests' own seconds switch), real taps.
PARTS.alert = async b => {
  const p = await phone(b), games = async () => (await p.S()).brain?.games?.filter(g => g.game === 'pvt') || [];
  await p.edit(S => { S.brain = { ...(S.brain || {}), games: [2, 1].map(d => ({ game: 'pvt', at: Date.now() - d * 864e5, median: 100, n: 9, lapses: 0, score: 800, secs: 3, protocol: 'mind-alertness.2' })) }; });
  const hide = v => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  const open = async () => { await p.evaluate(() => { window.__shredLabMaxWait = 200; window.__shredPvtSeconds = 3; }); await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(500);
    await p.evaluate(() => { document.querySelector('.mind-seg [data-mindview=brain]').click(); document.querySelector('[data-brain=pvt]').click(); }); await p.waitForSelector('[data-pv]'); await p.click('[data-pv="180"]'); };
  await open(); await p.waitForFunction(() => document.querySelector('#pvEnd')?.textContent, null, { timeout: 60000 });
  check('Mind: nobody taps → "No clean taps", nothing saved, and a quiet retry', /No clean taps/.test(await p.innerText('#pvEnd')) && (await games()).length === 2 && await p.vis('#pvAgain'), await p.innerText('#pvEnd'));
  await p.click('#pvFin'); await open(); await p.waitForTimeout(300); await hide(true); await p.waitForTimeout(200); await hide(false);
  check('Mind: leaving the app stops the check and saves nothing', /Check stopped/.test(await p.innerText('#pvEnd')) && (await games()).length === 2, await p.innerText('#pvEnd'));
  await p.click('#pvFin'); await open();
  for (const end = Date.now() + 30000; Date.now() < end && !(await p.textContent('#pvEnd'));) { /* 28 Dec 2026: was 40 looks, which ran out before the check ended on a quick Mac */ if (await p.evaluate(() => document.querySelector('#pvPad').classList.contains('sig'))) { await p.waitForTimeout(150); await p.click('#pvPad', { timeout: 1500 }).catch(() => {}); } await p.waitForTimeout(60); }
  const txt = await p.innerText('#pvEnd'), rec = (await games()).at(-1);
  check('Mind: a real run is saved with its version, length, day and counts', rec?.protocol === 'mind-alertness.2' && rec.secs === 3 && rec.day === '2026-12-23' && rec.tzMin === 240 && rec.n > 0 && rec.missed === 0, JSON.stringify(rec));
  check('Mind: with two earlier days the spread is not claimed as known', /slower than your usual so far/.test(txt) && !/more than your normal day-to-day spread/.test(txt) && /Not enough days yet/.test(txt), txt.slice(0, 500));
  await p.click('#pvFin');
  const vit = async () => ((await p.S()).vitals || []).filter(v => v.kind === 'pvt');
  await p.evaluate(() => { window.__shredPvtSeconds = 6; location.hash = ''; document.querySelector('#vPvt').click(); }); await p.click('#pvtStart'); await p.waitForTimeout(500); await hide(true); await p.waitForTimeout(150); await hide(false);
  check('Body check: leaving the app stops the test and saves nothing', !(await p.vis('#pvt')) && (await vit()).length === 0);
  await p.evaluate(() => document.querySelector('#vPvt').click()); await p.click('#pvtStart');
  for (let i = 0; i < 400 && !(await p.vis('#pvtResult')); i++) { if (await p.evaluate(() => document.querySelector('#pvtArea').classList.contains('go'))) { await p.waitForTimeout(120); await p.click('#pvtArea', { timeout: 1500 }).catch(() => {}); } await p.waitForTimeout(50); }
  const v = (await vit()).at(-1);
  check('Body check: the touch test is saved as touch, with its own version', v?.source === 'touch' && v.protocol === 'vitals-alertness.2' && v.secs === 6 && v.missed === 0, JSON.stringify(v));
  check('Body check: the result gives no cause', !/sleep/i.test(await p.innerText('#pvtSummary')), await p.innerText('#pvtSummary'));
  await p.done();
};

// Item 3: Symbol Match and Sequence Memory on the real screen. The page clock is moved by hand, so nothing waits 60 seconds.
PARTS.tasks = async b => {
  const p = await phone(b), runs = async () => (await p.S()).brainCheck?.speed || [], toast = () => p.textContent('#toast');
  const start = async k => { await p.evaluate(() => window.__shred.tab('braincheck')); await p.waitForSelector(`[data-bctask=${k}]`); await p.evaluate(x => { document.querySelector(`[data-bctask=${x}]`).click(); document.querySelector('[data-bcready]').click(); }, k); /* 30 Dec 2026, deliberate: Start comes first */ await p.waitForTimeout(150); };
  const right = () => p.evaluate(() => { const sy = document.querySelector('#bcSym').textContent, i = [...document.querySelectorAll('.bc-key b')].findIndex(x => x.textContent === sy); document.querySelector(`[data-bcsym="${i + 1}"]`).click(); });
  const hide = v => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await start('symbol'); await right(); await right();
  // A busy phone: 92 seconds pass and the tap arrives before any timer has run.
  await p.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => real() + 92000; const sy = document.querySelector('#bcSym').textContent, i = [...document.querySelectorAll('.bc-key b')].findIndex(x => x.textContent === sy), btn = document.querySelector(`[data-bcsym="${i + 1}"]`); btn.click(); btn.click(); });
  await p.waitForTimeout(300); let r = await runs();
  check('Symbol Match: a tap at 92 s earns nothing, and the run is saved once with 2', r.length === 1 && r[0].symbol === 2 && r[0].wrong === 0 && r[0].v === 2 && r[0].day === '2026-12-23', JSON.stringify(r));
  check('the result shows its errors and its date', /in 60 s, 0 wrong/.test(await p.textContent('#bcResultPlan')) && /Your latest results/.test(await p.textContent('#bcResultPlan')), (await p.textContent('#bcResultPlan')).slice(0, 300));
  await start('symbol'); await p.clock.fastForward(61000); await p.waitForTimeout(400);
  check('Symbol Match: nobody taps → nothing saved, and it says so', (await runs()).length === 1 && /nothing was saved/.test(await toast()) && !(await p.vis('#bcTask')), await toast());
  await start('symbol'); await right(); await hide(true); await p.waitForTimeout(100); await hide(false);
  check('Symbol Match: leaving the app stops the run and saves nothing', (await runs()).length === 1 && !(await p.vis('#bcTask')) && /stopped/.test(await toast()), await toast());
  await start('span'); await p.waitForSelector('#bcSpanIn', { timeout: 20000 });
  await p.click('[data-bcspan]'); await p.waitForTimeout(100);
  check('Sequence Memory: an empty box is not a miss', await p.vis('#bcSpanIn') && /3 digits/.test(await p.textContent('#bcTask')) && /Type the digits first/.test(await toast()), await toast());
  await hide(true); await hide(false);
  check('Sequence Memory: leaving the app stops the run and saves nothing', (await runs()).length === 1 && !(await p.vis('#bcTask')));
  check('no result names a cause', !/commonest reason/.test(await p.textContent('#bcResultPlan')));
  await p.done();
};

// Item 4: the focus rating belongs to the day of the tap, to the member who is signed in, and a past day shows its own night.
PARTS.focus = async b => {
  const p = await phone(b, { at: '2026-12-23T23:20:00+04:00', studio: true }), focus = async () => Object.fromEntries(((await p.S()).brainCheck?.focus || []).map(x => [x.day, x.v]));
  await p.edit(S => { S.brainCheck = { ...(S.brainCheck || {}), focus: [{ day: '2026-12-23', at: Date.now() - 36e5, v: 4 }] };
    S.moodLog = [{ day: '2026-12-23', at: Date.now() - 36e5, mood: 4 }]; });
  const open = async () => { await p.evaluate(() => window.__shred.tab('brain')); await p.waitForSelector('#brain [data-focus="7"]', { state: 'attached', timeout: 20000 }); };
  const tap = v => p.evaluate(x => document.querySelector(`#brain [data-focus="${x}"]`).click(), v);
  await p.clock.pauseAt(new Date('2026-12-23T23:59:20+04:00')); await p.clock.resume(); await open(); await p.clock.pauseAt(new Date('2026-12-23T23:59:57+04:00'));
  // The page is still yesterday's: the tap comes at 00:00:03, before the page's own midnight timer has run.
  await p.evaluate(() => { const real = Date.now.bind(Date); window.__realNow = Date.now; Date.now = () => real() + 6000; }); await tap(7);
  let f = await focus();
  check('opened 23:59:57, tapped 00:00:03: saved to the new day, yesterday kept', f['2026-12-24'] === 7 && f['2026-12-23'] === 4, JSON.stringify(f));
  await p.evaluate(() => { Date.now = window.__realNow; });
  await p.edit(S => { S.brainCheck.focus = S.brainCheck.focus.filter(x => x.day === '2026-12-23'); });
  await open(); check('before midnight the page shows 4 for today', /You rated focus 4/.test(await p.textContent('#brain [data-st=focus]')), await p.textContent('#brain [data-st=focus]'));
  await p.clock.runFor(5000); await p.waitForTimeout(300);
  check('at midnight the open page moves to the new day by itself', /Not rated today/.test(await p.textContent('#brain [data-st=focus]')), await p.textContent('#brain [data-st=focus]'));
  await p.clock.resume();
  await p.evaluate(() => { window.__shred.S.ownerUid = 'synthetic-B'; }); await tap(9); f = await p.evaluate(() => window.__shred.S.brainCheck.focus.map(x => x.v));
  check('another member signed in under an open page: the tap saves nothing', JSON.stringify(f) === '[4]', JSON.stringify(f));
  await p.evaluate(() => { delete window.__shred.S.ownerUid; }); await p.evaluate(() => window.__shred.tab('today')); await open();
  await p.evaluate(() => document.querySelector('#brain [data-st=view-week]').click()); await p.evaluate(() => document.querySelector('#brain [data-day="2026-12-22"]').click()); await p.waitForTimeout(150);
  check('a past day with no night says so, and never borrows the latest one', /No sleep saved for that night/.test(await p.textContent('#brain [data-st=sleep]')), await p.textContent('#brain [data-st=sleep]'));
  await p.done();
};

// Item 5: "Review my body" → "Attention practice (in Mind)" lands on the practice card, ready to start, and changes no preference.
PARTS.shortcut = async b => {
  const p = await phone(b), KEY = 'shred-mind-view', view = () => p.evaluate(k => localStorage.getItem(k), KEY);
  await p.edit(S => { S.food = S.food || {}; S.food.steps = {}; for (let i = 1; i <= 20; i++) { const d = new Date(Date.now() - i * 864e5); S.food.steps[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] = 5000 + i * 40; } }); // with no records at all the review has nothing to show
  await p.evaluate(() => { window.__audioMade = 0; const A = window.AudioContext; window.AudioContext = function (...a) { window.__audioMade++; return new A(...a); }; });
  const review = async () => { await p.evaluate(() => window.__shred.tab('progress')); await p.waitForSelector('[data-twin-entry]', { state: 'attached', timeout: 15000 }); await p.evaluate(() => document.querySelector('[data-twin-entry]').click()); await p.waitForTimeout(300); };
  const go = async () => { await review(); if (await p.$('.twin-dialog [data-twin="yes"]')) await p.click('.twin-dialog [data-twin="yes"]');
    await p.waitForFunction(() => document.querySelector('.twin-host')?.shadowRoot?.querySelector('#footLinks button'), null, { timeout: 15000 });
    await p.evaluate(() => [...document.querySelector('.twin-host').shadowRoot.querySelectorAll('#footLinks button')].find(x => /Attention practice/.test(x.textContent)).click());
    await p.waitForSelector('[data-twin-practice]', { state: 'attached', timeout: 15000 }); await p.waitForTimeout(1200); };
  const landed = () => p.evaluate(() => { const s = document.querySelector('#twp-go'), r = s?.getBoundingClientRect(); return { shown: !!s?.checkVisibility?.() && r.height > 0, inView: !!r && r.top >= 0 && r.bottom <= innerHeight, focus: document.activeElement === s, cue: document.querySelector('#twp-cue')?.textContent, pressed: document.querySelector('.mind-seg [aria-pressed=true]')?.dataset.mindview }; });
  const good = x => x.shown && x.inView && x.focus && x.cue === 'Ready for six cues' && x.pressed === 'brain';
  await review(); check('consent not given: no practice shortcut is offered, only the question', !!(await p.$('.twin-dialog [data-twin="yes"]')) && !(await p.$('.twin-host')));
  await p.click('.twin-dialog [data-twin="no"]');
  check('the test starts as a first visit (no remembered view)', (await view()) === null, await view());
  await go(); let x = await landed();
  check('first visit: the card is on screen, Start has the focus, nothing started', good(x), JSON.stringify(x));
  check('…no sound was made and no view was remembered', (await p.evaluate(() => window.__audioMade)) === 0 && (await view()) === null, await view());
  await p.keyboard.press('Enter'); await p.waitForTimeout(150); check('Enter starts it', /Left|Right/.test(await p.textContent('#twp-cue')), await p.textContent('#twp-cue'));
  await p.evaluate(() => window.__shred.tab('today')); await p.evaluate(() => window.__shred.tab('brain')); await p.waitForTimeout(900); x = await landed();
  check('the next ordinary visit opens the usual view, with no jump to Start', x.pressed === 'mental' && !x.focus, JSON.stringify(x));
  for (const v of ['mental', 'brain']) {
    await p.evaluate(() => window.__shred.tab('brain')); await p.click(`.mind-seg [data-mindview=${v}]`); await go(); x = await landed();
    check(`after ${v === 'mental' ? 'Mental Health' : 'Brain Optimisation'}: same landing, and that choice is still the remembered one`, good(x) && (await view()) === v, JSON.stringify([x, await view()]));
  }
  await p.context().setOffline(true); await p.click('.mind-seg [data-mindview=mental]'); await go(); x = await landed(); check('offline: same landing', good(x), JSON.stringify(x)); await p.context().setOffline(false);
  const back = await p.evaluate(() => { const e = [...document.querySelectorAll('#brain .back, #brain [data-back]')].find(n => n.checkVisibility()); e?.click(); return !!e; }); if (!back) await p.goBack().catch(() => {});
  await p.waitForTimeout(400); check('Back leaves Mind and the card with it', !(await p.$('[data-twin-practice]')) && !(await p.evaluate(() => document.querySelector('#brain').classList.contains('on'))), String(back));
  await p.evaluate(() => { window.__shred.S.profile.ageBand = 'under18'; window.__shred.S.profile.age = 15; window.__shred.tab('today'); window.__shred.tab('progress'); }); await p.waitForTimeout(500);
  check('under 18: the review and its shortcut are not offered', !(await p.$('[data-twin-entry]')));
  await p.done();
};

(async () => {
  const b = await launch();
  for (const [k, f] of Object.entries(PARTS)) { if (process.env.PART && process.env.PART !== k) continue; console.log(`--- ${k}`); try { await f(b); } catch (e) { check(`${k} ran to the end`, false, e.message); } }
  await b.close(); console.log(fails ? `${fails} FAILED` : 'mind-twin-ui: all pass'); process.exit(fails ? 1 : 0);
})();
