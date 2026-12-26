// 26 Dec 2026, deliberate (QK: no references on member screens): each test's source is kept in the page for reviewers but not shown.
// Sport depth in the app (2026-12-06): five season phases, movement drills, and "Your sport in detail" on an athlete
// programme (movement needs for the position, what to build, tests with published values and sources, and the
// return-to-play ladder). Run: node tests/sport-depth.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const tap = async sel => { await p.$eval(sel, el => { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) if (!el.closest('summary') || el.closest('summary').parentElement !== d) d.open = true; el.scrollIntoView({ block: 'center' }); }); /* opens folds such as Training's "More" (2026-12-09) */ await p.click(sel); await p.waitForTimeout(350); };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.area = 'physical'; S.profile.also = []; delete S.athlete; S.program = null; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);

  // Football: sport → position → phase. (No programme running, so the 4-week lock doesn't apply.)
  await p.evaluate(() => { const d = document.querySelector('#progSwitch'); if (d) d.open = true; }); await p.evaluate(() => document.querySelector('#perfLabBtn').click()); await p.waitForTimeout(250); await tap('#rsheet [data-perf=sport]'); await tap('#rsheet [data-sport=football]');
  const roles = await p.$$eval('#rsheet [data-role]', bs => bs.map(b => b.dataset.role));
  check('football lists eight positions, incl. box-to-box and number 10', roles.join() === 'gk,cb,fb,cdm,cm,cam,wide,st', roles.join());
  await tap('#rsheet [data-role=cam]');
  const phases = await p.$$eval('#rsheet [data-phase]', bs => bs.map(b => b.dataset.phase));
  check('five phases to pick: off, pre, in, taper/peak, return to play', phases.join() === 'off,pre,in,peak,rtp', phases.join());
  check('…each with what it means for football', /key match or tournament/.test(await text('#rsheet [data-phase=peak]')) && /match minutes/.test(await text('#rsheet [data-phase=rtp]')));
  await tap('#rsheet [data-phase=pre]');
  check('the number 10 pre-season programme opens, with movement drills in it', /Attacking midfielder/.test(await text('#rsheetTitle')) && /45° and 90° Cuts|Shuffle and Crossover|Flying Sprints/.test(await text('#rsheetBody')), await text('#rsheetTitle'));
  // Training level (2026-12-09, QK feedback item 14): recreational / competitive amateur / professional changes the week.
  check('training level: three choices, competitive amateur by default, 4 sessions', (await p.$$('#athTier [data-athtier]')).length === 3 && await p.$eval('#athTier [data-athtier=am]', e => e.classList.contains('on')) && /\b4 days a week/.test(await text('#rsheetBody')));
  await tap('#athTier [data-athtier=pro]');
  check('…professional: 5 sessions with two conditioning days and the push press', (await S()).athlete.tier === 'pro' && /\b5 days a week/.test(await text('#rsheetBody')) && (await text('#rsheetBody')).match(/Conditioning [AB]/g)?.length === 2 && /Push Press/.test(await text('#rsheetBody')), (await text('#rsheetBody')).slice(0, 400));
  await tap('#athTier [data-athtier=am]');
  check('"Your sport in detail" sits on the programme, folded', await vis('#sportDepth') && !(await p.$eval('#sportDepth', e => e.open)));
  await tap('#sportDepth summary');
  if (process.env.SHOTS) { await p.$eval('#rsheet .phase-seg', e => e.scrollIntoView()); await p.screenshot({ path: path.join(process.env.SHOTS, 'depth-1.png') }); await p.$eval('#sportDepth [data-tref=cmj]', e => e.scrollIntoView()); await p.screenshot({ path: path.join(process.env.SHOTS, 'depth-2.png') }); }
  check('…movement: linear, change of direction, lateral, vertical, with how much this position needs each', (await p.$$('#sportDepth [data-dir]')).length === 4 && /Change of direction ●●●/.test(await text('#sportDepth [data-dir=cod]')), await text('#sportDepth [data-dir=cod]'));
  check('…what to build: speed, power, endurance, strength, mobility, sport-specific conditioning', (await p.$$('#sportDepth [data-seg]')).length === 6);
  check('…tests with published values and a source each', (await p.$$('#sportDepth [data-tref]')).length >= 8 && /Haugen/.test(await p.textContent('#sportDepth [data-tref=cmj]')) && /Bangsbo/.test(await p.textContent('#sportDepth [data-tref=yoyo]')) && !/Source:/.test(await p.innerText('#sportDepth')));
  check('…and an honest line that camera tests aren\'t checked against lab kit yet', /aren't checked against those yet/.test(await text('#sportDepth')));
  check('the phase switch shows all five phases and fits the screen', (await p.$$('#rsheet .phase-seg [data-athphase]')).length === 5 && await p.evaluate(() => { const r = document.querySelector('#rsheet .phase-seg').getBoundingClientRect(); return r.right <= innerWidth + 1; }));
  await tap('#rsheet [data-progstart]'); await p.waitForTimeout(400);
  check('starting it saves the number 10, pre-season', (await S()).program?.id === 'ath-football-cam-pre', JSON.stringify((await S()).program) + ' | ' + (await text('#rsheetBody')).slice(0, 300));
  // Switch to return to play from the programme.
  await p.evaluate(() => window.__shred.showProgram('ath-football-cam-pre')); await p.waitForTimeout(300);
  if (await vis('#rsheet [data-athphase=rtp]')) {
    await tap('#rsheet [data-athphase=rtp]');
    const st = await S();
    check('switching to return to play keeps football and the position', st.program?.id === 'ath-football-cam-rtp' && st.athlete?.phase === 'rtp', st.program?.id);
    check('…with a clear note: once a physio or doctor has cleared you', /cleared you to train/.test(await text('#rtpNote')));
    check('…the ladder opens by itself: straight running before cutting, match minutes last', await p.$eval('#sportDepth', e => e.open) && /Straight-line running/.test(await text('#rtpLadder')) && /45, then 60, then 90/.test(await text('#rtpLadder')));
    check('…week 1 movement work is straight running only', /Acceleration Starts/.test(await text('#rsheetBody')) && !/45° and 90° Cuts|Shuffle and Crossover/.test(await text('#rsheetBody')));
    check('…and the season card shows the return-to-play block', /Return to play/.test(await text('#seasonCard')));
  } else check('the phase switch is reachable from the programme', false, await text('#rsheetBody'));
  // Every other sport in full too: team, combat, racket and endurance.
  for (const [id, who, src] of [['ath-hockey-pc-rtp', 'drag-flicker', 'McGill'], ['ath-cricket-fastSide-rtp', 'bowler', 'Pyne'], ['ath-mma-grappler-rtp', 'Grappler', 'James'], ['ath-boxing-out-rtp', 'Out-boxer', 'Chaabene'], ['ath-padel-left-rtp', 'Left side', 'Nimphius'], ['ath-tennis-allcourt-rtp', 'All-court', 'Kovacs'], ['ath-squash-attack-rtp', 'Attacking', 'Timmins'], ['ath-marathon-first-rtp', 'First marathon', 'Seiler'], ['ath-hyrox-pro-rtp', 'Pro', 'Balsalobre'], /* 18 Dec 2026: the four combat sports, opened by id (muayThai once failed to parse) */ ['ath-wrestling-light-rtp', 'Lighter weights', 'Chaabene'], ['ath-bjj-gi-rtp', 'Gi', 'Andreato'], ['ath-taekwondo-attacker-rtp', 'Attacker', 'Bridge'], ['ath-muayThai-kicker-rtp', 'Kicker', 'Crisafulli']]) {
    await p.evaluate(i => window.__shred.showProgram(i), id); await p.waitForTimeout(300);
    if (!(await p.$eval('#sportDepth', e => e.open).catch(() => true))) await tap('#sportDepth summary');
    const t = await text('#sportDepth');
    check(`${id}: four directions, six segments, five or more tests with sources, and the ladder`, new RegExp(who, 'i').test(await text('#rsheetTitle')) && (await p.$$('#sportDepth [data-dir]')).length === 4 && (await p.$$('#sportDepth [data-seg]')).length === 6 && (await p.$$('#sportDepth [data-tref]')).length >= 5 && (await p.textContent('#sportDepth')).includes(src) && !/Source:/.test(t) && (await p.$$('#rtpLadder li')).length >= 4, (await text('#rsheetTitle')) + ' | ' + t.slice(0, 200));
  }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'sport-depth: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
