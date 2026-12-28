// The after-dinner walk slice in the real app (Connected coaching brief §1, 17 Dec 2026). Fictional data, frozen clock
// 19 Dec 2026 (QK final brief §4): today's wins and their history moved from the score card into #homeWins under the
// priorities; selectors read #homeWins (the score rings stay in #scoreCard). Behaviour checked is unchanged.
// (Thursday 17 Dec 2026, 21:00 Dubai). Checks: Home keeps its ring and shows the computed sentence; a late watch copy
// changes nothing and does not replay praise; a corrected date moves the walk to the right week; the monthly report
// opens on the story from the same records. Screens: docs/coach-wins/.
// Run: NODE_PATH=<playwright> node tests/walk-wins-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/coach-wins');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
fs.mkdirSync(OUT, { recursive: true });
const T0 = Date.parse('2026-12-17T21:00:00+04:00'), at = iso => Date.parse(iso);

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(T0 => { // frozen calendar day, clock still ticking
    const D = Date, start = D.now();
    class FD extends D { constructor(...a) { super(...(a.length ? a : [T0 + (D.now() - start)])); } static now() { return T0 + (D.now() - start); } }
    globalThis.Date = FD;
  }, T0);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const seed = f => p.evaluate(f).then(() => p.reload()).then(() => p.waitForTimeout(900)).then(() => finishSignUp(p)).then(() => p.waitForTimeout(500));
  const home = async () => { await p.evaluate(() => scrollTo(0, 0)); await p.click('.tabs [data-tab=today]').catch(() => {}); await p.waitForTimeout(500); };
  const card = () => p.evaluate(() => (document.querySelector('#homeWins')?.textContent || '').replace(/\s+/g, ' ').trim());
  // 26 Dec 2026, deliberate (QK: extremely simple Home): the wins line sits in "More for today", so that is opened first.
  const openWins = async () => { await p.evaluate(() => { for (let d = document.querySelector('#homeWins')?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; }); await p.waitForTimeout(150); if ((await p.getAttribute('#homeWins [data-hs=wins]', 'aria-expanded')) !== 'true') await p.click('#homeWins [data-hs=wins]'); await p.waitForTimeout(200); };

  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(600); await finishSignUp(p); await p.waitForTimeout(600);
    // Goal: three after-dinner walks a week. Two dinners logged; the first walk on Tuesday.
    await seed(`(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}');
      S.profile = { ...(S.profile || {}), startedAt: ${at('2026-11-01T09:00:00+04:00')} };
      S.goals = { habits: { 'walk-after-dinner': { id: 'walk-after-dinner', kind: 'walk', after: 'Dinner', perWeek: 3, since: ${at('2026-11-01T00:00:00+04:00')} } } };
      S.food = S.food || {}; S.food.log = [...(S.food.log || []), { meal: 'Dinner', at: ${at('2026-12-15T19:30:00+04:00')}, name: 'Daal chawal', kcal: 520, protein: 18 }, { meal: 'Dinner', at: ${at('2026-12-17T20:00:00+04:00')}, name: 'Chicken karahi', kcal: 640, protein: 42 }];
      S.acts = { log: [{ id: 'tue', kind: 'walk', start: ${at('2026-12-15T20:10:00+04:00')}, mins: 25, tz: 'Asia/Dubai', at: ${at('2026-12-15T20:40:00+04:00')} }] };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`);
    await home();
    // 19 Dec 2026 (journey brief): Home shows a compact strip (rings only for measures with data, else an invitation)
    // with All scores one tap away, where every ring still is.
    check('score ring still on Home', await p.isVisible('#scoreCard') && (await p.isVisible('#scoreCard .hs-ring') || (await p.isVisible('#scoreCard .hs-invite') && await p.isVisible('#hsAllBtn'))));
    check('one walk so far: plain words from the record', /You walked after dinner once this week\. Two more to reach your goal\./.test(await card()), await card());

    // 1. Log the second walk (8 minutes at 20:40) from "See my wins".
    await openWins();
    await p.fill('#homeWins [data-ws-form] input[name=time]', '20:40'); await p.fill('#homeWins [data-ws-form] input[name=mins]', '8');
    await p.click('#homeWins [data-ws-form] button[type=submit]'); await p.waitForTimeout(500);
    await home();
    let txt = await card();
    check('Home: "twice this week. One more and you\'ll reach your goal."', txt.includes('You walked after dinner twice this week. One more and you\'ll reach your goal.'), txt);
    check('no "Plan my next walk" on the web (no reminders there)', !(await p.isVisible('#homeWins [data-hs="act:plan-walk"]')));
    let S = await store();
    const praised = (S.winsSeen || []).filter(x => /:habit:walk-after-dinner:/.test(x));
    check('the walk was celebrated once', praised.length === 1, JSON.stringify(S.winsSeen));
    await p.locator('#homeWins').screenshot({ path: path.join(OUT, 'home-walk-twice.png') });

    // 2. The watch syncs the same walk later. Count stays two; no new praise.
    await seed(`(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
      S.outside = [{ id: 'walking|w', activity: 'walking', label: 'Walk', start: ${at('2026-12-17T20:41:00+04:00')}, end: ${at('2026-12-17T20:50:00+04:00')}, mins: 9, source: 'Apple Watch' }];
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`);
    await home(); txt = await card();
    check('after the watch sync: still twice', txt.includes('You walked after dinner twice this week.'), txt);
    S = await store();
    check('no second celebration', (S.winsSeen || []).filter(x => /:habit:walk-after-dinner:/.test(x)).length === 1 && !(await p.isVisible('#homeWins .hs-cheer')));
    await openWins();
    const rows = await p.$$eval('#homeWins .ws-walk', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    check('history shows one Thursday walk (phone and watch)', rows.filter(r => /Today/.test(r)).length === 1 && rows.some(r => /phone and watch/.test(r)), JSON.stringify(rows));
    await p.locator('#homeWins').screenshot({ path: path.join(OUT, 'home-wins-history.png') });

    // 3. The client corrects the date to last Tuesday (8 Dec): this week drops to once; praise doesn't replay.
    const todayInput = await p.$('#homeWins .ws-walk:has-text("Today") input[type=date]');
    await todayInput.evaluate(el => { el.value = '2026-12-08'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(400);
    await home(); txt = await card();
    check('corrected date: this week is once again', txt.includes('You walked after dinner once this week.'), txt);
    S = await store();
    check('correction stored against both sources', Object.keys(S.acts?.edits || {}).length === 2, JSON.stringify(S.acts?.edits));
    check('still one celebration after the edit', (S.winsSeen || []).filter(x => /:habit:walk-after-dinner:/.test(x)).length === 1);

    // 4. The monthly report opens on the story built from the same records (December is a preview on the 17th).
    const story = await p.evaluate(async () => { try { const m = await import('/js/brain-today-ui.js'); await m.openReport(); } catch (e) { return 'ERR ' + e.message; } await new Promise(r => setTimeout(r, 400)); const el = document.querySelector('#wsStory'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : 'NONE ' + (document.querySelector('#bxReport')?.textContent || 'no bxReport').slice(0, 300); });
    check('monthly story shown, marked as a preview', !!story && /so far/.test(story), story || 'no story');
    check('monthly story counts the walks once (the moved walk has no dinner that day, so no "after dinner")', !!story && /You logged 2 walks across 2 weeks\./.test(story) && !/after dinner (twice|3 times)/.test(story), story || '');
    if (story && !/^(NONE|ERR)/.test(story)) await p.locator('#wsStory').screenshot({ path: path.join(OUT, 'month-story-preview.png') });
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('run', false, e.stack); }
  await b.close();
  console.log(`walk-wins-ui: ${count - fails} of ${count} passed`);
  process.exit(fails ? 1 : 0);
})();
