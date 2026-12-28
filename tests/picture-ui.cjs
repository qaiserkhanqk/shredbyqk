// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Browser test: Longevity "Your picture" (N of M connected), the connected list and where its rows go, the bloods loop
// strip and marker pills, the numbered sections, and Settings → Data sources. Takes docs/screenshots/longevity-picture.png.
// Run: NODE_PATH=<playwright> node tests/picture-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5;
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = s => p.evaluate(q => document.querySelector(q)?.innerText || '', s);
  const longevity = async () => { await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(500); };
  // 26 Dec 2026, deliberate (QK: extremely simple Longevity). The list lives in Settings, Data sources; the page itself shows none of it.
  const pic = async sel => { await p.evaluate(() => { window.__shred.tab('progress'); document.querySelector('#sourcesCard').open = true; }); await p.waitForTimeout(500); await p.evaluate(q => document.querySelector(q).click(), sel); };
  const bloods = async () => { await longevity(); await p.click('#lgBio [data-bio=bloods]'); await p.waitForTimeout(500); };

  await p.evaluate(() => { const S = window.__shred.S; S.profile.sex = 'male'; S.readiness = []; S.food.weights = []; S.longevity = {}; S.fitage = []; });
  await longevity();
  check('Longevity itself carries no data-source list', !(await p.$('#longevity .pic-row')) && !(await p.$('#longevity #sourcesBody')));
  await p.evaluate(() => { window.__shred.tab('progress'); document.querySelector('#sourcesCard').open = true; }); await p.waitForTimeout(500); const count0 = (await text('#sourcesSum')).replace(/^.*?(\d)/, '$1');
  check('Your picture shows "N of M connected"', /^\d+\s+of\s+\d+$/.test(count0.trim()), count0);
  check('it says it measures completeness, not health', /how complete your picture is, not how healthy you are/.test(await text('#sourcesBody')));
  check('no health score out of 100 in the picture card', !/out of 100|\/100/.test(await text('#sourcesBody')));
  check('one row per source, each with a status in words', await p.evaluate(() => [...document.querySelectorAll('#sourcesBody .pic-row')].every(r => /Connected|Out of date|Not yet|iPhone/.test(r.innerText))));
  check('"not yet" rows answer the cost inline', /Fitness age\s*Not yet\. Free\. About 3 minutes\./.test(await text('[data-picsrc=fitage]')), await text('[data-picsrc=fitage]'));
  check('website: Apple Health is shown as iPhone-app only', /Only in the Shred app on iPhone/.test(await text('[data-picsrc=health]')));
  await bloods(); await p.evaluate(() => { const d = document.getElementById('bdAll'); if (d) d.open = true; }); // the loop sits in "All results" (folded)
  check('bloods loop: at Upload with no reports', /Upload/.test(await text('#lgLoop li[aria-current=step]')));
  check('bloods loop steps are buttons you can tap', (await p.$$('#lgLoop li > button[data-bdloop]')).length === 4);

  // Add data: the count goes up, and old data shows as out of date.
  await p.evaluate(D => { const S = window.__shred.S, n = Date.now();
    S.fitage = [{ at: n - 2 * D, fitnessAge: 33 }];
    S.food.weights = [{ at: n - 40 * D, kg: 80 }];
    S.longevity = { tests: [{ id: 'pushups', value: 25, at: n - D }], bloods: [
      { id: 'vitd', si: 40, unit: 'nmol/L', at: n - 120 * D }, { id: 'ferritin', si: 80, unit: 'µg/L', at: n - 120 * D },
      { id: 'vitd', si: 75, unit: 'nmol/L', at: n - 7 * D }, { id: 'ferritin', si: 81, unit: 'µg/L', at: n - 7 * D }] }; }, DAY);
  await p.click('.tabs [data-tab=today]'); await p.evaluate(() => { window.__shred.tab('progress'); document.querySelector('#sourcesCard').open = true; }); await p.waitForTimeout(500);
  const [a0, t0] = count0.match(/\d+/g).map(Number), [a1, t1] = (await text('#sourcesSum')).match(/\d+/g).map(Number);
  check('connecting fitness age, bloods and weight raises the count by 3', a1 === a0 + 3 && t1 === t0, `${a0}/${t0} → ${a1}/${t1}`);
  check('weight 40 days old shows "Out of date" and its age', /Out of date\. Updated \d+ weeks ago/.test(await text('[data-picsrc=weight]')), await text('[data-picsrc=weight]'));
  check('exactly one row is out of date', await p.evaluate(() => document.querySelectorAll('#sourcesBody .pic-row.stale').length) === 1);
  await bloods(); await p.evaluate(() => { const d = document.getElementById('bdAll'); if (d) d.open = true; }); // the loop sits in "All results" (folded)
  check('bloods loop: two reports → at "See the change", earlier steps marked done', /See the change/.test(await text('#lgLoop li[aria-current=step]')) && (await p.$$('#lgLoop li.done')).length === 3);
  check('loop line says how many results moved', /1 result moved since your last report/.test(await text('#lgLoopLine')), await text('#lgLoopLine'));
  check('no pill chips that look selected; "Your latest results" lists only the 2 entered tests', !(await p.$('#lgBloods .pill')) && (await p.$$('#bdLatest [data-lgcard]')).length === 2);
  check('nothing shows as selected before you choose it', !(await p.$('#lgBloods .chip.on, #lgBloods [aria-pressed=true], #lgBloods input[type=checkbox]:checked:not(#bdShareCoach)'))); // sharing with the coach is on unless switched off (QK, 13 Dec 2026)
  await p.click('#bdLatest [data-lghist=vitd]'); await p.waitForTimeout(400);
  check('More on a result opens that test\'s history', await p.isVisible('[data-lgcard=vitd] .lg-hist'));
  check('groups in lab-report order, each folded (only the one with an open result unfolds) with "N of M entered"', await p.evaluate(() => { const g = [...document.querySelectorAll('#bdGroups details.bd-group')]; return g.length >= 9 && g.filter(d => d.open).length <= 1 && /^Full blood count/.test(g[0].innerText) && /of \d+ entered/.test(g[0].querySelector('summary').innerText); }));
  await p.click('#bdLoop1, #lgLoop li:nth-child(2) > button'); await p.waitForTimeout(600);
  check('tapping a loop step scrolls to its part of the page', await p.evaluate(() => { const r = document.querySelector('#bdLatest').getBoundingClientRect(); return r.top < 300 && r.bottom > 0; }));
  await p.fill('#bdSearch', 'ferr'); await p.waitForTimeout(200);
  check('search narrows the groups to matching tests', await p.evaluate(() => [...document.querySelectorAll('#bdGroups details.bd-group')].filter(d => !d.hidden).length === 1));
  await p.fill('#bdSearch', ''); await p.waitForTimeout(100);
  check('Add from report photo: shown, disabled with "coming soon" on the website', await p.isDisabled('[data-lgbscan]') && /coming soon/i.test(await text('#bdAdd')));

  fs.mkdirSync(path.join(ROOT, 'docs/screenshots'), { recursive: true });
  await p.evaluate(() => { document.querySelector('[data-lghist=vitd][aria-expanded=true]')?.click(); window.scrollTo(0, 0); }); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/bloods.png'), fullPage: false });
  await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/bloods-full.png'), fullPage: true });
  await longevity(); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/longevity-overview.png'), fullPage: true });

  // Back returns to the overview at the same scroll position.
  await p.evaluate(() => window.scrollTo(0, 400)); await p.waitForTimeout(150);
  const y0 = await p.evaluate(() => window.scrollY);
  await p.evaluate(() => document.querySelector('#lgBio [data-bio=hair]').click()); await p.waitForTimeout(500);
  check('a sub-page opens at the top, with its Back button in view', await p.evaluate(() => window.scrollY) === 0 && await p.isVisible('#hair > .back'));
  await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(100);
  check('Back stays pinned in view after scrolling the sub-page', await p.evaluate(() => { const r = document.querySelector('#hair > .back').getBoundingClientRect(); return r.top >= 0 && r.top < 60 && r.height >= 44; }));
  await p.click('#hair > .back'); await p.waitForTimeout(500);
  check('Back returns to the Longevity overview at the same scroll position', await p.isVisible('#longevity') && Math.abs(await p.evaluate(() => window.scrollY) - y0) < 30, `${y0} → ${await p.evaluate(() => window.scrollY)}`);
  // Edge swipe from the left edge = Back.
  await p.evaluate(() => document.querySelector('#lgBio [data-bio=skin]').click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const t = (x, y) => new Touch({ identifier: 1, target: document.body, clientX: x, clientY: y });
    document.dispatchEvent(new TouchEvent('touchstart', { touches: [t(6, 400)], changedTouches: [t(6, 400)], bubbles: true }));
    document.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(180, 410)], bubbles: true })); }).catch(() => {});
  await p.waitForTimeout(500);
  check('a swipe right from the left edge goes back (iOS gesture)', await p.isVisible('#longevity'));

  // Rows go straight to where to connect.
  await longevity(); await p.evaluate(() => window.scrollTo(0, 0));
  await pic('[data-picsrc=skin]'); await p.waitForTimeout(500);
  check('Skin check row opens the Skin check screen', await p.isVisible('#skincheck'));
  await pic('[data-picsrc=sleep]'); await p.waitForTimeout(900);
  check('Sleep row opens Home and the morning check-in', await p.isVisible('#today') && /Morning check-in/i.test(await p.evaluate(() => document.body.innerText)));
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.sheet-close, [data-close], #sheetClose')?.click()); await p.waitForTimeout(300);
  await pic('[data-picsrc=health]'); await p.waitForTimeout(900);
  check('Apple Health row opens Settings with the health card open', await p.evaluate(() => document.querySelector('#healthCard')?.open === true && document.querySelector('#progress').classList.contains('on')));
  check('Settings → Data sources reuses the same list', /\d+ of \d+/.test(await text('#sourcesSum')) && (await p.$$('#sourcesBody .pic-row')).length > 0);

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
