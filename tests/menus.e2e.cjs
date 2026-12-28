// Shared menus end to end, on one phone with no server (sample mode): the client photographs a whole menu, checks it and
// sends it to QK; QK approves it on the dashboard; the app shows it to everyone as "Approved by QK". QK pastes a
// restaurant's own sheet; the app shows "✓ Verified by the restaurant" with the restaurant's numbers.
// Run: node tests/menus.e2e.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
// A 1×1 PNG: the menu "photo" (the stand-in server answers the same whatever the picture).
const SHOTS = process.env.SHOTS, shot = async (pg, n) => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: true }); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const b = await launch(), errs = [];
  let menuReads = 0;
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/food-menu') { // stands in for tools/food-vision-server.mjs readFullMenu (FOOD_AI=mock answers like this)
      const q = JSON.parse(r.request().postData() || '{}'); menuReads++;
      const page2 = menuReads > 1;
      return r.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify(q.all ? { place: 'Zaiqa Tikka House', items: page2 ? [{ name: 'Mint Margarita', price: 450 }, { name: 'Daal Mash', price: 650 }] : [{ name: 'Chicken Karahi (half)', price: 1450 }, { name: 'Daal Mash', price: 650 }, { name: 'Zinger Burger', price: 690, kcal: 620 }, { name: 'Roghni Naan', price: 90 }, { name: 'Qwzxv special', price: 100 }] } : { kcal: null }) });
    }
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  // Menu photos are adults only (js/aigate.js, Gemini terms): this test user skipped their age, so set an adult one.
  await p.evaluate(() => { const el = document.querySelector('#pAge'); el.value = '30'; el.dispatchEvent(new Event('change')); });
  const text = (sel, pg = p) => pg.evaluate(s => document.querySelector(s)?.innerText || '', sel);
  const setEndpoint = () => p.evaluate(async () => { (await import('/js/foodphoto.js')).PHOTO_CONFIG.endpoint = '/food-vision'; });

  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
  await setEndpoint();
  await p.fill('#foodSearch', 'zaiqa'); await p.waitForTimeout(250);
  await p.click('#addPlaceBtn'); await p.waitForTimeout(200);
  check('Add a place offers "Photo of the whole menu"', await p.isVisible('#plMenuSnap') && /QK checks it/.test(await text('#foodSheetBody')));
  await p.setInputFiles('#plMenuFile', { name: 'menu.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(600);
  const review = await text('#foodSheetBody');
  check('the menu is read: place name filled, every item listed with calories', /Check the menu/.test(review) && (await p.inputValue('#mnName')) === 'Zaiqa Tikka House' && /Chicken Karahi \(half\)/.test(review) && /Roghni Naan/.test(review), review.slice(0, 300));
  check('half karahi on a menu = half a kilo (well over 1,000 kcal), printed 620 kept for the zinger', await p.evaluate(() => { const r = [...document.querySelectorAll('.mn-row')]; const k = t => +r.find(x => x.innerText.includes(t)).querySelector('.data').innerText.replace(/\D/g, ''); return k('Chicken Karahi') > 1000 && k('Zinger') === 620; }));
  check('an item the app can\'t place is unticked and marked "check"', await p.evaluate(() => { const r = [...document.querySelectorAll('.mn-row')].find(x => x.innerText.includes('Qwzxv')); return r && !r.querySelector('input[type=checkbox]').checked; }));
  await shot(p, 'menu-review');
  check('send button counts the ticked items', /Save and send to QK · 4 items/.test(await text('#mnSend')), await text('#mnSend'));
  await p.setInputFiles('#mnMore', { name: 'menu2.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(600);
  check('another page adds its new items only (no second Daal Mash)', /5 items/.test(await text('#mnSend')) && (await p.evaluate(() => [...document.querySelectorAll('.mn-row')].filter(x => x.innerText.includes('Daal Mash')).length)) === 1, await text('#mnSend'));
  await p.fill('#mnCity', 'Lahore');
  await p.click('#mnSend'); await p.waitForTimeout(300);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food);
  check('sent: one submission waiting for QK, and the place saved on this phone', st.menuSubs?.length === 1 && st.menuSubs[0].status === 'pending' && st.places.some(x => x.name === 'Zaiqa Tikka House' && x.pending));
  await p.fill('#foodSearch', 'zaiqa karahi'); await p.waitForTimeout(400);
  check('the client can log from it straight away, marked "Waiting for QK"', /Zaiqa Tikka House/i.test(await text('#foodResults')) && /Waiting for QK/i.test(await text('#foodResults')), (await text('#foodResults')).slice(0, 200));

  // QK's dashboard on the same phone (sample mode).
  const d = await c.newPage(); d.on('pageerror', e => errs.push('coach: ' + e.message));
  await d.goto('https://shred.local/coach.html'); await d.waitForTimeout(1200);
  const ml = await text('#cmList', d);
  check('dashboard: "Menus to approve" lists the client\'s menu (and the sample)', /Zaiqa Tikka House/.test(ml) && /Al-Habib/.test(ml) && /2 waiting/.test(await text('#cmCount', d)), ml.slice(0, 300));
  await d.click('#cmList [data-cmopen^="m"]'); await d.waitForTimeout(200);
  await (await d.$('#cdMenus')).screenshot({ path: SHOTS ? path.join(SHOTS, 'coach-menus.png') : '/dev/null' }).catch(() => {});
  check('opening it shows each item with its dish and calories', (await d.$$('#cmList .cm-item')).length === 5);
  await d.click('#cmList .cm-item:has-text("Mint Margarita") [data-cmdel]'); await d.waitForTimeout(150);
  check('QK can remove an item', (await d.$$('#cmList .cm-item')).length === 4);
  await d.click('#cmList [data-cmok]'); await d.waitForTimeout(300);
  check('approved: off the waiting list', !/Zaiqa/.test(await text('#cmList', d).then(t => t.split('Shared with everyone')[0])) && /1 waiting/.test(await text('#cmCount', d)));
  // Turning one down
  await d.click('#cmList [data-cmopen="sample-menu"]'); await d.waitForTimeout(150);
  await d.fill('#cmNote', 'Photo too blurry'); await d.click('#cmList [data-cmno]'); await d.waitForTimeout(250);
  check('turning one down empties the list', /No menus waiting/.test(await text('#cmList', d)));

  // Verified by the restaurant
  await d.click('#cmVerified summary');
  await d.fill('#cmPlace', 'Zaiqa Tikka House'); await d.fill('#cmCity', 'Lahore'); await d.fill('#cmSource', 'Nutrition sheet emailed by the owner');
  await d.fill('#cmSheet', 'Item, kcal, protein, carbs, fat\nChicken Karahi (half), 1180, 96, 14, 82\nRoghni Naan\t330\t9\t50\t10\nno numbers here');
  await d.click('#cmRead'); await d.waitForTimeout(200);
  check('the sheet is read: 2 items with their numbers, the bad line reported', (await d.$$('#cmSheetRows .cm-item')).length === 2 && /no numbers here/.test(await text('#cmSheetRows', d)) && /Publish 2 items/.test(await text('#cmPublish', d)));
  await d.click('#cmPublish'); await d.waitForTimeout(300);
  check('published: counted as verified on the dashboard', /1 verified by the restaurant/.test(await text('#cmList', d)), await text('#cmList', d));

  // Back in the app
  await p.reload(); await p.waitForTimeout(800); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food);
  check('the app hears QK\'s decision: approved, own copy tidied away', after.menuSubs[0].status === 'approved' && !after.places.some(x => x.name === 'Zaiqa Tikka House'));
  await p.fill('#foodSearch', 'zaiqa karahi'); await p.waitForTimeout(400);
  const res = await text('#foodResults');
  await shot(p, 'search-verified');
  check('search: "✓ Verified by the restaurant" badge with the restaurant\'s 1,180 kcal', /Verified by the restaurant/i.test(res) && /1,180/.test(res), res.slice(0, 300));
  await p.fill('#foodSearch', 'zaiqa daal'); await p.waitForTimeout(400);
  check('items only on the approved photo menu are still there', /Daal Mash/.test(await text('#foodResults')));
  await p.fill('#foodSearch', 'zaiqa karahi'); await p.waitForTimeout(300);
  await p.click('#foodResults [data-menu]'); await p.waitForTimeout(300);
  check('the item\'s page says "Verified by the restaurant"', /Verified by the restaurant/i.test(await text('#foodSheetBody')) && /1,180/.test(await text('#foodSheetBody')), (await text('#foodSheetBody')).slice(0, 200));
  check('no horizontal scroll on the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nmenus e2e: all pass');
  process.exit(fails ? 1 : 0);
})();
