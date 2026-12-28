// Performance Lab on screen: "My results" inside the Athlete Combine (five-star build-out, 22 Dec 2026).
// The card on the Combine dashboard, the empty state, each test over time with its personal best and the change said
// against the test's own noise, left against right, today's test-conditions note, recordings that were not read, and
// the export (CSV file, copied summary, printed report). Logic: tests/perflab-history.test.mjs. Synthetic data only.
// Run: node tests/perflab-history-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit; AXE_PATH adds the axe-core audit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); if (!ok) fails++; };
const BANNED = /\b(accurate\w*|accuracy|validated|diagnos\w*|treat\w*|cure[sd]?|unlock\w*|elevate\w*|revolutionis\w*|game-changer)\b/i;
const DAY = 86400000;
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* optional here; tests/a11y.cjs is the audit that fails without it */ }

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const setUp = async (combine, extra = {}) => {
    await p.evaluate(([combine, extra]) => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.also = ['sport']; S.combine = { sex: 'm', massKg: 75, ready: true, mode: 'full', results: {}, history: {}, checks: {}, ...combine }; Object.assign(S, extra); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [combine, extra]);
    await p.goto('https://shred.local/?tab=combine', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#combineRoot #combHow', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(600);
  };
  const open = async () => { await p.click('#phEntry [data-ph=open]'); await p.waitForSelector('#phView', { timeout: 10000 }); await p.waitForTimeout(150); };

  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }

  // 1. Before any result: the card and the view both say what to do.
  await setUp({ sport: 'football', role: 'cm', age: 24 });
  check('dashboard: the "My results" card is there before the first test, with the empty line', await vis('#phEntry') && /No saved results yet/.test(await text('#phEntry')), await text('#phEntry'));
  await open();
  check('empty view: says what to do and offers the way back to the tests', await vis('#phEmpty') && /Do one test/.test(await text('#phEmpty')) && !(await p.$('#phExport')));
  check('empty view: "test the same way each time" is shown already', await vis('#phSame') && /Same surface and the same shoes/.test(await text('#phSame')));
  check('the heading takes the focus when the view opens', await p.evaluate(() => document.activeElement?.id === 'phTitle'));
  await p.click('#phEmpty [data-ph=back]'); await p.waitForTimeout(200);
  check('"Go to the tests" returns to the Combine dashboard', await vis('#combHow') && !(await p.$('#phView')));

  // 2. An athlete with two test days.
  // 28 Dec 2026: today's tests are a minute old; an hour ago is yesterday when this runs just after midnight.
  const now = Date.now(), old = now - 44 * DAY, pad = n => String(n).padStart(2, '0'), dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const seeded = { sport: 'football', role: 'cm', age: 24,
    results: { cmj: { value: 39.4, at: now - 60000 }, slHop: { L: 22, R: 25, atL: now - 58000, atR: now - 56000 }, s505: { value: 2.58 } },
    history: { cmj: [{ at: old, v: 36, p: 1, fps: 120 }, { at: old + 120000, v: 37.2, p: 1, fps: 120 }, { at: now - 60000, v: 39.4, p: 1, fps: 120 }],
      slHop: [{ at: old, v: 8, L: 25, R: 23 }, { at: now - 56000, v: 12, L: 22, R: 25 }], s505: [{ at: old, v: 2.52, p: 0.008, fps: 120 }, { at: now - 54000, v: 2.58, p: 0.008, fps: 120 }] },
    conditions: { [dk(old)]: { surface: 'grass', shoes: 'boots' } } };
  const trials = [{ test: 'hops', status: 'failed', reason: 'This video is 30 frames a second. Reactive hops needs slow motion.', at: now - 5000 }, { test: 'hops', status: 'failed', reason: 'This video is 30 frames a second. Reactive hops needs slow motion.', at: now - 4000 },
    { test: 'cmj', status: 'accepted', at: now - 60000 }];
  await setUp(seeded, { trials });
  check('dashboard: the card counts tests, days and personal bests', /3 tests over 2 days · 1 personal best/.test(await text('#phEntry')), await text('#phEntry'));
  await open();
  const cmj = await text('.ph-test[data-test=cmj]'), t505 = await text('.ph-test[data-test=s505]');
  check('jump: latest result, its date line, camera and frame rate', /39\.4 cm/.test(cmj) && /camera · 120 fps/.test(cmj), cmj);
  check('jump: +2.2 cm against a 2 cm noise is called an improvement bigger than the noise', /\+2\.2 cm since last time: an improvement bigger than this test's own noise \(about 2 cm\)/.test(cmj), cmj);
  check('jump: marked as a personal best', /Personal best/i.test(await text('.ph-test[data-test=cmj] .ph-best')) && /A personal best\./.test(cmj));
  check('jump: the same-day spread is shown with the number of days behind it', /differed by about 1\.2 cm \(from 1 day\)/.test(cmj), cmj);
  check('jump: re-test timing says it was tested today', /Tested today/.test(await text('.ph-test[data-test=cmj] .ph-retest')));
  check('5-0-5: a slower time is a drop, and the earlier best is named with its date', /\+0\.06 s since last time: a drop bigger than this test's own noise \(about 0\.02 s\)/.test(t505) && /2\.58 s/.test(t505) && /Personal best: 2\.52 s on /.test(t505) && /Lower is better here/.test(t505) && !(await p.$('.ph-test[data-test=s505] .ph-best')), t505);
  check('a trend picture with a text alternative for each test with two days', await p.evaluate(() => [...document.querySelectorAll('.ph-test')].every(s => { const g = s.querySelector('svg.ph-trend'); return g && g.getAttribute('role') === 'img' && g.getAttribute('aria-label').length > 30 && g.getBoundingClientRect().height > 30; })));
  await p.evaluate(() => { document.querySelector('.ph-test[data-test=cmj] details').open = true; });
  const tbl = await text('.ph-test[data-test=cmj] table');
  check('all test days: newest first, with the readings that day and the conditions noted', /2 \(36 cm to 37\.2 cm\)/.test(tbl) && /Grass, Boots or spikes/.test(tbl) && tbl.indexOf('39.4') < tbl.indexOf('37.2'), tbl);
  const sides = await text('#phSides');
  check('left against right: both legs, the lower one and the gap', /Left 22 cm, right 25 cm: the left is 12% lower\./.test(sides), sides);
  check('…the swap of the lower side is pointed out, with the gap history', /lower side was the other one last time/.test(sides) && /8%/.test(sides) && /right/.test(sides));
  const pend = await text('#phPending');
  check('recordings not read: the test, how many, the reason and one fix after two in a row', /Reactive hops/.test(pend) && /2 recordings not read/.test(pend) && /30 frames a second/.test(pend) && /Try this: Film it in slow motion/.test(pend), pend);

  if (process.env.PH_SHOT) await p.screenshot({ path: process.env.PH_SHOT, fullPage: true }); // optional: a picture of the view for a human to look at
  // 3. Today's test note.
  await p.click('#phSame [data-phc=surface][data-v=gym]'); await p.waitForTimeout(200);
  let st = await S();
  check('test note: a tap stores it on today', st.combine.conditions?.[dk(now)]?.surface === 'gym', JSON.stringify(st.combine.conditions));
  check('…the chip shows as pressed and keeps the focus', await p.evaluate(() => { const b = document.querySelector('#phSame [data-phc=surface][data-v=gym]'); return b.getAttribute('aria-pressed') === 'true' && document.activeElement === b; }));
  check('…and the jump card now says the surface differed from last time', /Tested differently from last time: surface \(grass then, gym floor now\)/.test(await text('.ph-test[data-test=cmj] .ph-diff')), await text('.ph-test[data-test=cmj]'));
  check('…while a result and the programme are untouched', st.combine.results.cmj.value === 39.4 && st.combine.history.cmj.length === 3);
  await p.click('#phSame [data-phc=surface][data-v=gym]'); await p.waitForTimeout(200);
  st = await S();
  check('tapping it again clears the note', !st.combine.conditions?.[dk(now)] && !(await p.$('.ph-test[data-test=cmj] .ph-diff')));

  // 4. Layout and touch.
  const small = await p.evaluate(() => [...document.querySelectorAll('#phView button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).map(b => `${b.innerText.trim().slice(0, 20)} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`));
  check('every button in the view is at least 44 px', !small.length, small.join(' | '));
  await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(250);
  check('320 px wide: nothing pushes the page sideways', await p.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth + 1), await p.evaluate(() => document.scrollingElement.scrollWidth));
  await p.setViewportSize({ width: 390, height: 844 });
  const all = await text('#phView');
  check('the words pass the sign-off list and say readings are estimates', all.length > 800 && !BANNED.test(all) && /estimates/.test(all) && /not been checked against lab equipment/.test(all), (all.match(BANNED) || []).join());
  if (AXE && fs.existsSync(AXE)) {
    await p.addScriptTag({ path: AXE });
    const v = await p.evaluate(() => axe.run(document.querySelector('#phView'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }).then(r => r.violations.map(x => `${x.id}: ${x.nodes.length} (${x.nodes[0]?.target})`)));
    check('axe-core (WCAG 2.1 A and AA) finds nothing in the view', !v.length, v.join(' | '));
  } else console.log('note axe-core not found (set AXE_PATH): the accessibility audit of this view was NOT run');

  // 5. Export.
  await p.evaluate(() => { navigator.canShare = () => false; });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#phExport [data-ph=csv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8'), lines = csv.trim().split('\r\n');
  check('CSV: a dated file name, the header, and one row per saved reading', /^shred-performance-results-\d{4}-\d\d-\d\d\.csv$/.test(dl.suggestedFilename()) && lines[0].startsWith('date,time,type,test,value,unit,source,left,right,gap_pct') && lines.length === 8, `${dl.suggestedFilename()} ${lines.length}`);
  check('CSV: left and right, the personal best and the conditions are in it', /Single-leg jump, left vs right",12,% gap,camera,22,25,12/.test(csv) && /Countermovement jump,39\.4,cm,camera,,,,120,1,yes,yes/.test(csv) && /Grass,Boots or spikes/.test(csv), csv);
  const who = (await S()).profile?.name;
  check('CSV: no name in the file', !who || !csv.includes(who), who);
  await p.evaluate(() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch {} window.__copied = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true }); });
  await p.click('#phExport [data-ph=copy]'); await p.waitForTimeout(300);
  const copied = await p.evaluate(() => window.__copied);
  check('copied summary: each test in a sentence, left against right, and the estimate line', /Countermovement jump: 39\.4 cm on /.test(copied || '') && /Left 22 cm, right 25 cm/.test(copied) && /estimates/.test(copied) && !BANNED.test(copied), copied);
  await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await p.click('#phExport [data-ph=print]'); await p.waitForTimeout(300);
  const printed = await p.evaluate(() => ({ n: window.__printed, html: document.querySelector('#reportPrint').innerText }));
  check('printed report: the Combine report now carries "Results over time" and left against right', printed.n === 1 && /Athlete Combine report/.test(printed.html) && /Results over time/.test(printed.html) && /Left against right/.test(printed.html) && /No change yet|no change yet|bigger than this test's own noise/.test(printed.html), printed.html.slice(0, 600));

  // 6. New results are kept with what the history needs (the thin hooks in js/combine/ui.js).
  await p.click('#phBack'); await p.waitForTimeout(200);
  check('"Back to the tests" returns to the dashboard and puts the focus on the card\'s button', await vis('#combHow') && await p.evaluate(() => document.activeElement?.dataset?.ph === 'open'));
  await p.evaluate(() => { document.querySelector('#cman_sidePlank').closest('details').open = true; });
  await p.fill('#cman_sidePlank', '75'); await p.click('[data-cman=sidePlank]'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('#labFold').open = true; });
  await p.click('#labFold [data-clabkind=nordbord]'); await p.waitForTimeout(200);
  await p.fill('#clabL', '310'); await p.fill('#clabR', '290'); await p.click('#labFold [data-cact=labsave]'); await p.waitForTimeout(300);
  st = await S();
  check('a typed-in result joins the history', st.combine.history.sidePlank?.length === 1 && st.combine.history.sidePlank[0].v === 75);
  check('a lab result with two sides keeps both sides in its history row', st.combine.history.nordicF?.[0]?.L === 310 && st.combine.history.nordicF[0].R === 290 && st.combine.history.nordicF[0].lab === true, JSON.stringify(st.combine.history.nordicF));
  await open();
  check('…and both show in "My results", told apart as typed in and lab equipment', /typed in/.test(await text('.ph-test[data-test=sidePlank]')) && /lab equipment/.test(await text('.ph-test[data-test=nordicF]')) && /Left 310 N, right 290 N: the right is 6\.5% lower/.test(await text('#phSides')));
  check('a first-ever result is not called a personal best', !(await p.$('.ph-test[data-test=sidePlank] .ph-best')) && /Your first test day/.test(await text('.ph-test[data-test=sidePlank]')));

  // 7. Under 16: no band is drawn here for anyone, and the Combine's own rule still stands.
  await setUp({ ...seeded, age: 14 });
  check('under 16: the Combine still says results are not scored against adult bands', /Under 18: your own progress counts/ /* 23 Dec 2026: the line moved from 16 to 18 (audit 02) */.test(await text('#combineRoot')));
  await open();
  const young = await text('#phView');
  check('under 16: their own history and personal best show, with no band word', /Personal best/i.test(young) && /39\.4 cm/.test(young) && !/\b(Elite|Strong|Solid|Developing|Priority)\b/.test(young));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'perflab-history-ui: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
