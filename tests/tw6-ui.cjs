// Six-month Twin brief (27 Dec 2026) in a real browser at phone size: Organs and Six months in Longevity, "What's up to
// date?", body photo guidance, no network, 200% text. Made-up data only. SHOTS=<folder> also saves pictures.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + String(detail).slice(0, 500) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' }), away = [];
  await c.route('**/*', r => { const x = new URL(r.request().url()); if (x.origin !== 'https://shred.local') { away.push([x.host, r.request().postData() || '']); return r.abort(); }
    const f = path.join(ROOT, x.pathname === '/' ? '/index.html' : x.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-23T09:00:00+04:00') });
  const ready = () => p.waitForFunction(() => window.__shred?.tab); // the app is up, whatever pictures are still loading
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await ready(); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const shot = async name => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  await p.evaluate(async () => {
    const { readResult } = await import('/js/bloods.js'), k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)), at = +new Date(2026, 10, 2, 12), mk = (id, value, unit, rid, t = at) => ({ ...readResult({ id, value, unit, at: t }).entry, via: 'report', source: 'Example lab (made up)', resultId: rid });
    S.longevity = { ...(S.longevity || {}), bloods: [mk('alt', 25, 'U/L', 'A'), mk('alt', 31, 'U/L', 'B', +new Date(2026, 11, 1, 12)), mk('hba1c', 5.4, '%', 'C'), mk('tsh', 2.1, 'mIU/L', 'D')] }; localStorage.setItem(k, JSON.stringify(S));
  });
  await p.reload({ waitUntil: 'domcontentloaded' }); await ready(); await p.waitForTimeout(900);
  const longevity = async () => { await ready(); await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForSelector('[data-lgact="organs"]', { state: 'attached' }); };
  const act = async a => { await p.evaluate(x => document.querySelector(`[data-lgact="${x}"]`).click(), a); await p.waitForTimeout(400); };
  await longevity();
  check('Longevity has Organs and Six months', await p.evaluate(() => !!document.querySelector('[data-lgact="organs"]') && !!document.querySelector('[data-lgact="six"]')));
  await act('organs'); await p.waitForSelector('#lgOrgans');
  check('eight organs in the list', await p.locator('#lgOrgans [data-organ]').count() === 8);
  await p.click('#lgOrgans [data-organ="liver"] > summary'); const liver = await p.innerText('#lgOrgans [data-organ="liver"]');
  check('the liver shows ALT, the move and where else a result is listed', /31 U\/L/.test(liver) && /Higher than before/.test(liver) && /Pancreas/.test(liver), liver); await shot('organs');
  await p.click('#lgOrgans [data-organ="thyroid"] > summary'); check('thyroid works as text with no 3D button', /2\.1 mIU\/L/.test(await p.innerText('#lgOrgans [data-organ="thyroid"]')) && await p.locator('[data-organ3d="thyroid"]').count() === 0);
  const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); check('200% text: no sideways scrolling', await wide()); await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
  const small = await p.$$eval('#lgOrgans button, #lgOrgans summary', xs => xs.filter(x => x.offsetParent).map(x => [x.textContent.trim().slice(0, 30), Math.round(x.getBoundingClientRect().height)]).filter(x => x[1] < 44)); check('taps are at least 44 px tall', !small.length, JSON.stringify(small));
  // The model file is blocked here, so this is the "3D cannot load" case. Real 3D drawing is tests/organ-layer-ui.cjs.
  await c.route(/\.(glb|bin)(\?|$)/, r => r.abort());
  await p.click('#lgOrgans [data-organ="liver"] [data-organ3d]'); await p.waitForSelector('.av-sheet'); await p.waitForFunction(() => { const f = document.querySelector('.av-fallback'); return f && !f.hidden && f.textContent.trim(); }); check('3D cannot load: words instead, and the list still works', true); check('3D opens from the list, titled Organs', /Organs/.test(await p.innerText('#avTitle')), await p.innerText('#avTitle'));
  await p.click('[data-av=close]'); await p.click('#lgOrgans [data-go="bloods"]'); await p.waitForTimeout(600); check('blood results open from the list', await p.evaluate(() => !!document.querySelector('#bloods.on')));

  await longevity(); await act('six'); await p.waitForSelector('#lgSix'); const before = await state();
  await p.click('#lgSix [data-six="goal"]'); check('nothing picked: it says so and saves nothing', /Pick one first/.test(await p.innerText('#lgSix')) && !(await state()).lg?.six);
  await p.evaluate(() => { document.querySelector('#lgSix [name="sixGoal"][value="move"]').click(); }); await p.click('#lgSix [data-six="goal"]'); await p.click('#lgSix [data-six="start"]'); await p.waitForTimeout(300);
  let st = await state(); check('the plan starts and is saved', st.lg?.six?.state === 'on' && st.lg.six.start === '2026-12-23', JSON.stringify(st.lg?.six)); check('training, food and blood results did not change', JSON.stringify([before.plan, before.food, before.longevity.bloods]) === JSON.stringify([st.plan, st.food, st.longevity.bloods])); await shot('six-months');
  check('six months, first one now', await p.locator('#sixDots li').count() === 6 && await p.locator('#sixDots li[data-mark="now"]').count() === 1);
  await p.click('#lgSix [data-six="pause"]'); check('a break', /On a break/.test(await p.innerText('#lgSix'))); await p.click('#lgSix [data-six="resume"]');
  await p.click('#lgSix [data-six="delete"]'); await p.click('#lgSix [data-six="delete2"]'); await p.waitForTimeout(300); check('deleting removes the whole plan', !(await state()).lg?.six);

  await p.evaluate(() => document.querySelector('.tabs [data-tab=today]').click()); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#tcWhyToday').click()); await p.waitForTimeout(400);
  check('"What\'s up to date?" stays hidden until joined-up planning is agreed', await p.locator('#twFresh').count() === 0);
  await p.evaluate(() => { for (let d = document.querySelector('#rsheetBody [data-tw="consent-edit"]'); d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; });
  await p.click('#rsheetBody [data-tw="consent-edit"]'); await p.check('#rsheetBody [data-tw-cat="sleep"]'); await p.click('#rsheetBody [data-tw="consent-save"]'); await p.waitForTimeout(400);
  check('after agreeing to sleep only, it lists sleep only', JSON.stringify(await p.$$eval('#twFresh [data-fresh]', xs => xs.map(x => x.dataset.fresh))) === '["sleep"]', await p.innerText('#rsheetBody'));
  if (await p.locator('#twFresh').count()) { await p.evaluate(() => { const d = document.querySelector('#twFresh'); d.open = true; d.scrollIntoView(); }); await shot('up-to-date'); }
  await p.keyboard.press('Escape'); check('the sheet closes with Escape', await p.isHidden('#rsheet'));
  // Photos: a plain dark picture, never a person. It stays in this phone's store and "Delete all" empties it.
  const pic = async colour => Buffer.from((await p.evaluate(k => { const v = document.createElement('canvas'); v.width = 300; v.height = 500; const x = v.getContext('2d'); x.fillStyle = k; x.fillRect(0, 0, 300, 500); return v.toDataURL('image/png').split(',')[1]; }, colour)), 'base64');
  await p.evaluate(() => { for (let d = document.querySelector('#photoCard'); d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; });
  await p.setInputFiles('#phFile', { name: 'dark.png', mimeType: 'image/png', buffer: await pic('#050505') }); await p.waitForSelector('#phNote', { state: 'attached' }); check('a dark photo is saved with a hint', /quite dark/.test(await p.textContent('#phNote')), await p.textContent('#phNote'));
  await p.evaluate(() => document.querySelector('#photoCard [data-ppose="side"]').click()); await p.waitForTimeout(200); await p.setInputFiles('#phFile', { name: 'grey.png', mimeType: 'image/png', buffer: await pic('#808080') }); await p.waitForSelector('#phAll', { state: 'attached' });
  await p.evaluate(() => document.querySelector('#phAll').click()); await p.waitForSelector('#phAll2', { state: 'attached' }); await p.evaluate(() => document.querySelector('#phAll2').click()); await p.waitForFunction(() => /All photos deleted/.test(document.querySelector('#phNote')?.textContent || '')); check('Delete all empties the photo store', await p.locator('#photoCard img').count() === 0);
  // Each new screen switched off: the rest works, and a saved plan can still be deleted.
  await p.evaluate(async () => { const P = await import('/js/lg-six.js'); P.start(window.__shred.S, { goal: 'move' }, { now: Date.now(), tz: 'Asia/Dubai' }); });
  await p.evaluate(() => { localStorage.setItem('shred_lg_flags_v1', JSON.stringify({ sixMonths: false })); window.__shred.tab('today'); }); await longevity(); await act('six');
  check('six months off: only "switched off" and delete', /switched off/.test(await p.innerText('#lgSix')) && await p.locator('#lgSix [data-six]').count() === 1, await p.innerText('#lgSix'));
  await p.click('#lgSix [data-six="delete"]'); await p.click('#lgSix [data-six="delete2"]'); await p.waitForTimeout(300); check('and the plan is deleted', !(await state()).lg?.six);
  await p.evaluate(() => { localStorage.setItem('shred_lg_flags_v1', JSON.stringify({ organList: false, sixMonths: false })); window.__shred.tab('today'); window.__shred.tab('longevity'); }); await p.waitForTimeout(600);
  check('both off: no tiles, and Fitness still opens', await p.locator('[data-lgact="organs"], [data-lgact="six"]').count() === 0 && await p.locator('[data-lgact="fit"]').count() > 0);
  await p.evaluate(() => { const g = document.querySelector('#phGuide'); if (g) g.open = true; }); check('body photo guidance is there', await p.locator('#phGuide li').count() === 4, await p.locator('#phGuide li').count());
  check('no page errors', !errs.length, errs.join(' | ')); check('no made-up result left the phone', !away.some(a => /Example lab|hba1c|"alt"/.test(a[1])), JSON.stringify(away.map(a => a[0])));
  await b.close(); console.log(`tw6-ui: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
