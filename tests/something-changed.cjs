// "Something changed?" on the Today card (QK master prompt rev 3, 17 Dec 2026, "one decision at the point of need").
// Synthetic data only. Run: node tests/something-changed.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-17T09:00:00+04:00') }); // Thursday morning
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  // Every day is a training day, 60 minutes, so today has a session to change.
  await p.evaluate(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6], minutes: 60, setAt: Date.now() - 14 * 864e5 }; S.care = { ...(S.care || {}), pausedUntil: Date.now() + 864e5 }; localStorage.setItem(k, JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
  check('Today card: a quiet "Something changed?" link next to the main action', await vis('#tcChange') && (await p.innerText('#tcChange')).trim() === 'Something changed?', await p.innerText('#tcChange').catch(() => ''));
  const before = JSON.stringify((await state()).plan);
  await p.click('#tcChange'); await p.waitForTimeout(300);
  const menu = await p.innerText('#rsheetBody');
  check('opens: time, equipment, unwell or pain, just today or going forward', ['Time is short', 'No equipment', 'Feeling unwell or pain', 'Just today or going forward?'].every(t => menu.includes(t)), menu);
  check('Stop and Help now are one tap away', await vis('#rsheetBody [data-chg=stop]') && await vis('#rsheetBody [data-chg=help]'));
  await p.click('#rsheetBody [data-chg="pick:time"]'); await p.waitForTimeout(200);
  const rec = await p.innerText('#rsheetBody');
  check('time is short → one recommendation for today, other options behind a tap', /my recommendation/i.test(rec) && /30-minute version/.test(rec) && await vis('#rsheetBody [data-chg=more]') && !(await vis('#rsheetBody [data-chg="route:todayChange"]')), rec);
  check('…says plainly a shorter session is not the same work', /isn't the same work as the full one/.test(rec));
  check('Stop and Help now still there', await vis('#rsheetBody [data-chg=stop]') && await vis('#rsheetBody [data-chg=help]'));
  await p.click('#rsheetBody [data-chg=accept]'); await p.waitForTimeout(400);
  const S1 = await state(), key = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  check('accept: today only; the weekly plan is untouched', JSON.stringify(S1.plan) === before && S1.timeCap?.mins === 30 && S1.opps?.ex?.[key]?.kind === 'time', JSON.stringify({ plan: S1.plan, cap: S1.timeCap, ex: S1.opps?.ex }));
  check('the link now offers Undo', /Undo/.test(await p.innerText('#tcChange')));
  await p.click('#tcChange'); await p.waitForTimeout(300);
  const S2 = await state();
  check('Undo removes today\'s change', !S2.timeCap && !S2.opps?.ex?.[key] && (await p.innerText('#tcChange')).trim() === 'Something changed?');
  // Pain goes to the existing pain flow.
  await p.click('#tcChange'); await p.waitForTimeout(200); await p.click('#rsheetBody [data-chg="pick:unwell"]'); await p.waitForTimeout(200);
  check('feeling unwell or pain → "Tell the app what hurts", never a harder session', await vis('#rsheetBody [data-chg="route:pain"]') && /doctor or physio/.test(await p.innerText('#rsheetBody')));
  // 31 Dec 2026: "I'm ill today" sits beside it (before, only pain could be said here).
  check('unwell: "I\'m ill today" is offered beside it', (await p.innerText('#rsheetBody [data-chg=ill]').catch(() => '')) === "I'm ill today");
  await p.click('#rsheetBody [data-chg="route:pain"]'); await p.waitForTimeout(400);
  check('…opens Rehab', await vis('#rehab'));
  // Going forward: a before and after on Training, nothing changed until Accept.
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300); await p.click('#tcChange'); await p.waitForTimeout(200);
  await p.click('#rsheetBody [data-chg="pick:scope"]'); await p.waitForTimeout(200); await p.click('#rsheetBody [data-chg=forward]'); await p.waitForTimeout(200);
  check('going forward → a choice of weekly changes, each previewed first', await vis('#rsheetBody [data-chg="review:time"]'));
  await p.click('#rsheetBody [data-chg="review:time"]'); await p.waitForTimeout(500);
  check('…the preview shows before and after, and nothing has changed', await vis('#barrierCard') && /Now: about 60 min/.test(await p.innerText('#barrierCard')) && /After: about 30 min/.test(await p.innerText('#barrierCard')) && JSON.stringify((await state()).plan) === before, await p.innerText('#barrierCard').catch(() => ''));
  await p.click('#barrierCard [data-barrier=keep]'); await p.waitForTimeout(200);
  check('"Keep my plan" leaves it alone', JSON.stringify((await state()).plan) === before);
  // Preference: alternatives shown straight away; safety the same.
  await p.evaluate(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); S.profile.choiceMode = 'alternatives'; localStorage.setItem(k, JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400);
  await p.click('#tcChange'); await p.waitForTimeout(200); await p.click('#rsheetBody [data-chg="pick:time"]'); await p.waitForTimeout(200);
  check('"Show me alternatives too": other options shown at once, same recommendation and safety', await vis('#rsheetBody [data-chg="route:todayChange"]') && /30-minute version/.test(await p.innerText('#rsheetBody')) && await vis('#rsheetBody [data-chg=help]'));
  await p.click('#rsheetBody [data-chg=help]'); await p.waitForTimeout(400);
  check('Help now opens Help', await vis('#help'));
  check('Settings offers the two choices', await p.$$eval('#choiceModeSetting [data-choicemode]', bs => bs.map(b => b.textContent).join('|')) === 'Give me your recommendation|Show me alternatives too');
  // 320 px: sheet buttons fit and stay 44 px tall.
  await p.setViewportSize({ width: 320, height: 568 }); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300); await p.click('#tcChange'); await p.waitForTimeout(300);
  const box = await p.$eval('#rsheetBody', e => ({ over: e.scrollWidth > e.clientWidth + 1, wide: [...e.querySelectorAll('*')].filter(x => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).map(x => x.tagName + '.' + x.className + ':' + (x.innerText || '').slice(0, 30)).slice(0, 4), small: [...e.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).map(b => b.innerText) }));
  check('320 px: no overflow, every button at least 44 px tall', !box.over && !box.small.length, JSON.stringify(box));
  if (process.env.AXE_PATH) { await p.addScriptTag({ path: process.env.AXE_PATH }); const v = await p.evaluate(async () => (await axe.run('#rsheet', { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => x.id)); check('axe: no WCAG A/AA problems in the sheet', !v.length, v.join()); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(fails ? 1 : 0);
})();
