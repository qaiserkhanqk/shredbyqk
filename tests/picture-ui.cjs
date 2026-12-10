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
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = s => p.evaluate(q => document.querySelector(q)?.innerText || '', s);
  const longevity = async () => { await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(500); };

  await p.evaluate(() => { const S = window.__shred.S; S.profile.sex = 'male'; S.readiness = []; S.food.weights = []; S.longevity = {}; S.fitage = []; });
  await longevity();
  const count0 = await text('#picCount');
  check('Your picture shows "N of M connected"', /^\d+\s+of\s+\d+ connected$/.test(count0.trim()), count0);
  check('it says it measures completeness, not health', /how complete your picture is, not how healthy you are/.test(await text('#lgPicture')));
  check('no health score out of 100 in the picture card', !/out of 100|\/100/.test(await text('#lgPicture')));
  check('one row per source, each with a status in words', await p.evaluate(() => [...document.querySelectorAll('#lgPicture .pic-row')].every(r => /Connected|Out of date|Not yet|iPhone/.test(r.innerText))));
  check('"not yet" rows answer the cost inline', /Fitness age\s*Not yet\. Free\. About 3 minutes\./.test(await text('[data-picsrc=fitage]')), await text('[data-picsrc=fitage]'));
  check('website: Apple Health is shown as iPhone-app only', /Only in the Shred app on iPhone/.test(await text('[data-picsrc=health]')));
  const secs = await p.evaluate(() => [...document.querySelectorAll('#longevity .lg-sec')].map(h => h.innerText.replace(/\s+/g, ' ').trim()));
  check('five numbered sections with short full-stop headlines', secs.length === 5 && secs.every((s, i) => s.includes(`0${i + 1}`) && /\.$/.test(s)), secs.join(' | '));
  check('bloods loop: at Upload with no reports', /Upload/.test(await text('#lgLoop li[aria-current=step]')));

  // Add data: the count goes up, and old data shows as out of date.
  await p.evaluate(D => { const S = window.__shred.S, n = Date.now();
    S.fitage = [{ at: n - 2 * D, fitnessAge: 33 }];
    S.food.weights = [{ at: n - 40 * D, kg: 80 }];
    S.longevity = { tests: [{ id: 'pushups', value: 25, at: n - D }], bloods: [
      { id: 'vitd', si: 40, unit: 'nmol/L', at: n - 120 * D }, { id: 'ferritin', si: 80, unit: 'µg/L', at: n - 120 * D },
      { id: 'vitd', si: 75, unit: 'nmol/L', at: n - 7 * D }, { id: 'ferritin', si: 81, unit: 'µg/L', at: n - 7 * D }] }; }, DAY);
  await p.click('.tabs [data-tab=today]'); await longevity();
  const [a0, t0] = count0.match(/\d+/g).map(Number), [a1, t1] = (await text('#picCount')).match(/\d+/g).map(Number);
  check('connecting fitness age, strength test, bloods and weight raises the count by 4', a1 === a0 + 4 && t1 === t0, `${a0}/${t0} → ${a1}/${t1}`);
  check('weight 40 days old shows "Out of date" and its age', /Out of date\. Updated \d+ weeks ago/.test(await text('[data-picsrc=weight]')), await text('[data-picsrc=weight]'));
  check('the picture card notes what is out of date', /1 is out of date/.test(await text('#lgPicture')));
  check('bloods loop: two reports → at "See the change", earlier steps marked done', /See the change/.test(await text('#lgLoop li[aria-current=step]')) && (await p.$$('#lgLoop li.done')).length === 3);
  check('loop line says how many results moved', /1 result moved since your last report/.test(await text('#lgLoopLine')), await text('#lgLoopLine'));
  check('pill tags for each tracked marker', (await p.$$('#lgBloods .pill')).length === 2);
  await p.click('#lgBloods .pill[data-lghist=vitd]'); await p.waitForTimeout(400);
  check('tapping a pill opens that test\'s history', await p.isVisible('[data-lgcard=vitd] .lg-hist'));

  fs.mkdirSync(path.join(ROOT, 'docs/screenshots'), { recursive: true });
  await p.evaluate(() => { document.querySelector('[data-lghist=vitd][aria-expanded=true]')?.click(); window.scrollTo(0, 0); }); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/longevity-picture.png'), fullPage: false });
  await p.evaluate(() => document.querySelector('#lgBloods').scrollIntoView()); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/longevity-bloods-loop.png') });

  // Rows go straight to where to connect.
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.click('[data-picsrc=skin]'); await p.waitForTimeout(500);
  check('Skin check row opens the Skin check screen', await p.isVisible('#skincheck'));
  await longevity(); await p.click('[data-picsrc=sleep]'); await p.waitForTimeout(900);
  check('Sleep row opens Home and the morning check-in', await p.isVisible('#today') && /Morning check-in/i.test(await p.evaluate(() => document.body.innerText)));
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.sheet-close, [data-close], #sheetClose')?.click()); await p.waitForTimeout(300);
  await longevity(); await p.click('[data-picsrc=health]'); await p.waitForTimeout(900);
  check('Apple Health row opens Settings with the health card open', await p.evaluate(() => document.querySelector('#healthCard')?.open === true && document.querySelector('#progress').classList.contains('on')));
  check('Settings → Data sources reuses the same list', /\d+ of \d+/.test(await text('#sourcesSum')) && (await p.$$('#sourcesBody .pic-row')).length === (await p.$$('#lgPicture .pic-row')).length);

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
