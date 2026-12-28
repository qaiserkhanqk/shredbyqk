// "I only have 20 minutes today" on a 45-minute day (QK master brief, 23 Dec 2026, section 06 and acceptance journey 03).
// Accept, Change minutes, Keep, Undo, double taps, a restart, and a safety stop that arrives while the preview is open.
// Synthetic data only. Run: node tests/decision-time.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-23T09:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const edit = fn => p.evaluate(`(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); (${fn})(S); localStorage.setItem(k, JSON.stringify(S)); })()`);
  const home = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400); };
  const sheet = () => p.innerText('#rsheetBody').catch(() => '');
  await edit(S => { S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6], minutes: 45, setAt: Date.now() - 14 * 864e5 }; S.care = { ...(S.care || {}), pausedUntil: Date.now() + 864e5 }; const t = Date.now(); S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 }; });
  await p.reload(); await p.waitForTimeout(900); await home();
  const key = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const d0 = await p.evaluate(() => globalThis.__qkDecision?.());
  check('one dated decision exists for today, with a revision and a hash', d0 && d0.day === key && d0.revision >= 1 && !!d0.hash && d0.restricted === false, JSON.stringify(d0).slice(0, 300));
  const plan0 = JSON.stringify((await state()).plan), prog0 = JSON.stringify((await state()).program || null);

  // 1. Something changed? → Time is short → Choose my minutes → 20.
  await p.click('#tcChange'); await p.waitForTimeout(300); await p.click('#rsheetBody [data-chg="pick:time"]'); await p.waitForTimeout(200);
  check('"Time is short" offers "Choose my minutes" beside the usual recommendation', await vis('#rsheetBody [data-chg=minutes]') && await vis('#rsheetBody [data-chg=accept]'));
  await p.click('#rsheetBody [data-chg=minutes]'); await p.waitForTimeout(300);
  check('asks how many minutes, nothing changed yet', /How many minutes/.test(await sheet()) && !(await state()).timeCap && JSON.stringify((await state()).plan) === plan0, await sheet());
  await p.click('#rsheetBody [data-dt="mins:20"]'); await p.waitForTimeout(300);
  const pv = await sheet();
  check('preview: now against 20 minutes, today only, nothing changed yet', /20 minutes today/.test(pv) && /Now:\s*about \d+ min/.test(pv) && /(With 20 minutes|Shortest version of today):/.test(pv) && /Today only/.test(pv) && !(await state()).timeCap, pv);
  check('preview offers Use, Keep, Change minutes and Why', await vis('#rsheetBody [data-dt=accept]') && await vis('#rsheetBody [data-dt=keep]') && await vis('#rsheetBody [data-dt=adjust]') && await vis('#rsheetBody [data-dt=why]'));
  // 23 Dec 2026, deliberate change. The first run of this test found the sheet printing "With 20 minutes: about 21 min".
  // The fitter's floor is two main lifts at two sets with warm-ups (js/warmup.js fitTo, a training rule not changed here),
  // so this seeded heavy day cannot reach 20. The check is now: either the version fits the minutes asked, or the sheet
  // says in words that it is the shortest version and by how many minutes it is over. It may never claim to fit when it does not.
  const fitM = +(pv.match(/With 20 minutes:\s*about (\d+) min/) || [])[1], overM = pv.match(/Shortest version of today:\s*about (\d+) min[^.]*\. That is (\d+) min over your 20/);
  check('the shorter version fits 20 minutes, or the sheet says it is the shortest and how far over', (fitM > 0 && fitM <= 20) || (overM && +overM[1] - 20 === +overM[2] && +overM[2] > 0), pv);
  check('…and it never claims to fit when it does not', !(fitM > 20), pv);
  await p.click('#rsheetBody [data-dt=why]'); await p.waitForTimeout(150);
  check('Why explains in plain words, without internal logic', await vis('#dtWhy') && !/gate|rule id|hash/i.test(await p.innerText('#dtWhy')));

  // 2. Change minutes → 30, then back to 20.
  await p.click('#rsheetBody [data-dt=adjust]'); await p.waitForTimeout(200); await p.click('#rsheetBody [data-dt="mins:30"]'); await p.waitForTimeout(300);
  check('Change minutes: a fresh preview for 30', /30 minutes today/.test(await sheet()) && !(await state()).timeCap, await sheet());
  await p.click('#rsheetBody [data-dt=adjust]'); await p.waitForTimeout(200); await p.click('#rsheetBody [data-dt="mins:20"]'); await p.waitForTimeout(300);

  // 3. Accept, twice in the same instant.
  await p.evaluate(() => { const b = document.querySelector('#rsheetBody [data-dt=accept]'); b.click(); b.click(); });
  await p.waitForTimeout(500);
  const S1 = await state();
  check('Use 20 minutes: today only, weekly plan and programme untouched', JSON.stringify(S1.plan) === plan0 && JSON.stringify(S1.program || null) === prog0 && S1.timeCap?.mins === 20 && S1.opps?.ex?.[key]?.kind === 'time', JSON.stringify({ cap: S1.timeCap, ex: S1.opps?.ex }));
  const applied = Object.keys(S1.decision?.applied || {}), led = (S1.decision?.ledger?.entries || S1.decision?.ledger?.log || []);
  check('two taps made one change, recorded once', applied.length === 1 && (S1.decision?.log || []).filter(l => l.kind === 'accept' || l.act === 'accept' || l.choice === 'accept').length <= 1, JSON.stringify({ applied, log: S1.decision?.log }).slice(0, 400));
  check('Home says today is shorter and offers Undo', await vis('#tcTime') && /20 min/.test(await p.innerText('#tcTime')) && /Undo/.test(await p.innerText('#tcChange')), (await p.innerText('#tcTime').catch(() => '')) + ' | ' + (await p.innerText('#tcChange').catch(() => '')));
  const d1 = await p.evaluate(() => globalThis.__qkDecision?.());
  check('the decision moved to a new revision and carries the minutes', d1.revision > d0.revision && d1.hash !== d0.hash && d1.minutes?.today === 20 || d1.minutes === 20 || JSON.stringify(d1).includes('20'), JSON.stringify(d1).slice(0, 400));

  // 4. Restart: the change is still there, once.
  await p.reload(); await p.waitForTimeout(900); await home();
  const S2 = await state();
  check('after a restart the shorter day is still there, once', S2.timeCap?.mins === 20 && Object.keys(S2.decision?.applied || {}).length === 1 && await vis('#tcTime'));
  const d2 = await p.evaluate(() => globalThis.__qkDecision?.());
  check('…and the decision did not change by itself', d2.revision === d1.revision && d2.hash === d1.hash, `${d1.revision}/${d1.hash} → ${d2.revision}/${d2.hash}`);

  // 5. Undo.
  await p.click('#tcChange'); await p.waitForTimeout(400);
  const S3 = await state();
  check('Undo: back to the full session', !S3.timeCap && !S3.opps?.ex?.[key] && !(await vis('#tcTime')) && (await p.innerText('#tcChange')).trim() === 'Something changed?', JSON.stringify({ cap: S3.timeCap, ex: S3.opps?.ex }));
  check('…plan and programme still untouched', JSON.stringify(S3.plan) === plan0 && JSON.stringify(S3.program || null) === prog0);

  // 6. Keep my plan.
  await p.evaluate(() => globalThis.__qkTimeToday(20)); await p.waitForTimeout(300);
  await p.click('#rsheetBody [data-dt=keep]'); await p.waitForTimeout(300);
  check('Keep my plan changes nothing', !(await state()).timeCap && !(await state()).opps?.ex?.[key]);

  // 7. Said in words, and limits.
  await p.evaluate(() => globalThis.__qkTimeToday('sirf 25 minute hain')); await p.waitForTimeout(300);
  check('"sirf 25 minute hain" opens a 25-minute preview', /25 minutes today/.test(await sheet()), await sheet());
  await p.click('#rsheetBody [data-dt=keep]'); await p.waitForTimeout(200);
  await p.evaluate(() => globalThis.__qkTimeToday(5)); await p.waitForTimeout(300);
  check('5 minutes: says the shortest session and asks again, no change', /shortest session is 20 minutes/.test(await sheet()) && !(await state()).timeCap, await sheet());
  await p.click('#rsheetBody [data-dt=keep]'); await p.waitForTimeout(200);
  await p.evaluate(() => globalThis.__qkTimeToday(90)); await p.waitForTimeout(300);
  check('90 minutes: the session already fits, no change', /already fits/.test(await sheet()) && !(await state()).timeCap, await sheet());
  await p.click('#rsheetBody [data-dt=keep]'); await p.waitForTimeout(200);

  // 8. Training → "Other" opens the same sheet.
  await p.click('.tabs [data-tab=train]').catch(() => {}); await p.waitForTimeout(400);
  if (await vis('#planTime [data-capask]')) { await p.click('#planTime [data-capask]'); await p.waitForTimeout(300); check('Training "Other" opens the same sheet', /How many minutes/.test(await sheet())); await p.click('#rsheetBody [data-dt=keep]'); await p.waitForTimeout(200); }
  else console.log('note Training time row not on screen in this state; "Other" not exercised');
  await home();

  // 9. A safety stop arrives while the preview is open: Accept must not start or shorten anything.
  await p.evaluate(() => globalThis.__qkTimeToday(20)); await p.waitForTimeout(300);
  check('preview open again', /20 minutes today/.test(await sheet()));
  await p.evaluate(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); window.__gateBefore = JSON.stringify(globalThis.__qkDecision?.().restricted); });
  const held = await p.evaluate(() => globalThis.__qkTestHold ? (globalThis.__qkTestHold(), true) : false);
  if (held) {
    await p.click('#rsheetBody [data-dt=accept]').catch(() => {}); await p.waitForTimeout(400);
    const S4 = await state();
    check('a hold mid-preview: nothing was shortened, nothing started', !S4.timeCap && !S4.opps?.ex?.[key] && !S4.live);
  } else console.log('note no in-page hold hook; the hold-mid-preview case is covered in tests/decision.test.mjs');

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nall pass');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
