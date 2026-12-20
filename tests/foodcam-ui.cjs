// The Snap button on a LiDAR iPhone (js/foodcam-ui.js), 18 Dec 2026, QK: "I wanted it when they turn on the camera to
// take a picture of their food ... it should be an automated thing". A fake FoodDepth plugin stands in for the phone:
// a round katori of daal. Checks: Snap opens the depth camera with no setting; one tap gives the photo (recognised as
// usual) and the depth, which is kept on the entry; the calories still come from the photo (depth portions are off
// until the comparison passes); "Normal camera" opens the normal picker; without LiDAR the normal camera opens as
// before; and the Your portions card shows photo vs depth once weighed depth meals exist.
// Run: NODE_PATH=<playwright> node tests/foodcam-ui.cjs
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const JPEG = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'tests/pose.jpg')).toString('base64');

// Installed before the app starts, so the app sees a LiDAR iPhone (lidar=false for the second run).
const fakePhone = ({ jpeg, lidar }) => {
  // window.__fill: how deep the daal stands in the katori (mm); 0 = the katori empty.
  const w = 80, cell = 4, RS = (75 * 75 + 45 * 45) / (2 * 45), katori = () => { const heights = [];
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const x = (i - (w - 1) / 2) * cell, y = (j - (w - 1) / 2) * cell, r = Math.hypot(x, y), floor = 5 + RS - Math.sqrt(RS * RS - r * r);
      heights.push(r > 78 ? 0 : r > 75 ? 50 : window.__fill ? Math.max(floor, 5 + window.__fill) : floor);
    }
    return heights; };
  window.__fill = 30; window.__depthCalls = [];
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { FoodDepth: {
    isSupported: async () => ({ supported: lidar, lidar }),
    start: async rect => { window.__depthCalls.push(['start', rect]); return { started: true }; },
    scan: async () => { window.__depthCalls.push(['scan']); const heights = katori(); return { w, h: w, cellMm: cell, heights, conf: heights.map(() => 2), distMm: 300, tiltDeg: 4, planeFound: true, frames: 12, motionMm: window.__motion ?? 3, tiltSpreadDeg: 1, jpeg }; }, // 19 Dec 2026: the plugin now reports motion too
    stop: async () => { window.__depthCalls.push(['stop']); },
  } } };
};

async function run(lidar) {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => { try { localStorage.setItem('shred_food_cloud_v1', JSON.stringify({ v: 2, by: { none: { at: 1 } } })); /* 20 Dec 2026: consent is per account now (js/owner.js consentOf); the phone-wide shred_ai_food_ok_v1 yes no longer counts alone, so the fixture gives the signed-out person's own earlier yes */ } catch {} });
  await c.addInitScript(fakePhone, { jpeg: JPEG, lidar });
  let vision = 0;
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/food-vision') { // stands in for the recognition server: one katori of masoor daal
      vision++;
      const it = { dish: 'daal_masoor', servings: 1, meat_share: 'na', oil: 'normal', confidence: 0.9, other_name: '', alternative: 'none' };
      return r.fulfill({ status: 200, body: JSON.stringify({ samples: [0, 1, 2].map(() => ({ items: [it], setting: 'home', scene: 'plate' })) }), headers: { 'content-type': 'application/json' } });
    }
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '[]' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const tag = lidar ? 'LiDAR' : 'no LiDAR';
  try {
    await p.goto('https://shred.local/');
    await signUp(p, { goal: 'muscle', name: 'Sara', age: 30, heightCm: 165, weightKg: 62 });
    await p.click('.tabs [data-tab=food]');
    await p.evaluate(async () => { (await import('/js/foodphoto.js')).PHOTO_CONFIG.endpoint = '/food-vision'; });
    const snap = () => p.evaluate(() => document.getElementById('foodPhotoBtn').click());
    if (!lidar) {
      const chooser = p.waitForEvent('filechooser', { timeout: 4000 }).then(() => true, () => false);
      await snap();
      check(`${tag}: Snap opens the normal camera, as before`, await chooser && !(await p.$('#fcSheet')));
      check(`${tag}: no page errors`, errs.length === 0, errs.join(' | '));
      return;
    }
    await snap(); await p.waitForSelector('#fcSheet');
    check(`${tag}: Snap opens the depth camera straight away (no setting)`, await p.isVisible('#fcSheet [data-fc="snap"]'));
    const st = await p.evaluate(() => window.__depthCalls.find(x => x[0] === 'start'));
    check(`${tag}: the camera starts inside the camera box`, st && st[1].width > 300 && st[1].height > 300, JSON.stringify(st));
    check(`${tag}: the app behind is hidden while the camera runs`, await p.evaluate(() => document.documentElement.classList.contains('fc-live') && getComputedStyle(document.querySelector('.tabs')).visibility === 'hidden'));
    check(`${tag}: a tip says how to hold the phone`, /30 cm above the food/.test(await p.textContent('#fcTip')));
    await p.screenshot({ path: path.join(ROOT, 'docs/food/depth-camera.png') });
    // "Normal camera" opens the picker from the same tap.
    let chooser = p.waitForEvent('filechooser', { timeout: 4000 }).then(() => true, () => false);
    await p.click('[data-fc="normal"]');
    check(`${tag}: "Normal camera" opens the normal picker and closes the depth camera`, await chooser && !(await p.$('#fcSheet')));
    // Snap with depth.
    const before = await p.evaluate(() => window.__shred.S.food.log.length);
    await snap(); await p.waitForSelector('#fcSheet [data-fc="snap"]:not([disabled])');
    await p.click('[data-fc="snap"]');
    await p.waitForSelector('#snapDone', { timeout: 10000 });
    check(`${tag}: one tap: the photo goes to recognition as usual`, vision >= 1 && /Masoor/i.test(await p.textContent('#foodPhotoBox')), await p.textContent('#foodPhotoBox'));
    check(`${tag}: the camera stops after the snap`, await p.evaluate(() => window.__depthCalls.filter(x => x[0] === 'stop').length >= 2 && !document.documentElement.classList.contains('fc-live')));
    await p.click('#snapDone'); await p.waitForTimeout(200);
    const e = await p.evaluate(() => window.__shred.S.food.log.at(-1));
    check(`${tag}: logged once`, (await p.evaluate(() => window.__shred.S.food.log.length)) === before + 1);
    // The fake katori holds 212 ml of daal (round bottom, 85 mm sphere, filled 30 mm).
    check(`${tag}: the depth is kept on the entry (bowl, about 212 ml, one dish)`, e.depthShape === 'bowl' && Math.abs(e.depthMl - 212) / 212 < 0.15 && e.depthDishes === 1, JSON.stringify({ depthMl: e.depthMl, depthShape: e.depthShape, depthDishes: e.depthDishes, why: e.depthWhy }));
    check(`${tag}: calories still come from the photo (depth portions are off until the comparison passes)`, e.opts.servings === 1 && !e.portionFrom, JSON.stringify(e.opts));
    check(`${tag}: no image or depth map is stored, only the volume`, !/heights|jpeg|data:image/.test(JSON.stringify(e)));
    // The comparison: three more weighed depth meals of curry, then the card shows photo vs depth.
    await p.evaluate(() => {
      const L = window.__shred.S.food.log, at = Date.now() - 3600e3, mk = (id, photoG, weighedG, depthMl) => ({ id: 'x' + Math.random(), at, source: 'photo', ref: { t: 'dish', id }, opts: { servings: 1, style: 'home', grams: weighedG }, photoG, photoServings: 1, weighedG, depthMl, depthDishes: 1, depthShape: 'bowl', kcal: 200, name: id, meal: 'lunch' });
      L.push(mk('daal_masoor', 200, 250, 250), mk('chicken_karahi', 240, 300, 300), mk('aloo_gobi', 160, 200, 200));
      window.__shred.persist?.();
    });
    await p.click('.tabs [data-tab=today]'); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
    const card = await p.evaluate(() => document.getElementById('calDepth')?.textContent || '');
    check(`${tag}: Your portions shows photo vs depth from the weighed meals`, /Photo vs depth\. On 3 weighed meals \(3 dishes\), the photo was off by 20% and the depth by 0%/.test(card), card);
    check(`${tag}: and says the photo keeps setting portions until the full check`, /needs 30 weighed meals across 10 dishes; until then the photo sets your portions/.test(card), card);
    check(`${tag}: no claim words`, !/accurate|validated|exact|precise/i.test(card + await p.textContent('#foodPhotoBox').catch(() => '')));
    // Learn my dishes: the katori snapped empty → its shape is saved on the phone and nothing goes to the photo server.
    const sent = vision;
    await p.evaluate(() => { window.__fill = 0; });
    await snap(); await p.waitForSelector('#fcSheet [data-fc="snap"]:not([disabled])'); await p.click('[data-fc="snap"]');
    await p.waitForSelector('#dishAnyway', { timeout: 10000 });
    const said = await p.textContent('#foodPhotoBox');
    check(`${tag}: an empty katori: its shape is saved, and the app says so`, /Saved this dish’s shape/.test(said) && (await p.evaluate(() => (window.__shred.S.food.myDishes || []).length)) === 1, said);
    check(`${tag}: an empty dish is not sent to the photo server`, vision === sent, `${vision} vs ${sent}`);
    check(`${tag}: the saved shape holds no image`, !/jpeg|data:image/.test(await p.evaluate(() => JSON.stringify(window.__shred.S.food.myDishes))));
    // The same katori with daal again: now measured against its learned shape, not the guess.
    await p.evaluate(() => { window.__fill = 30; });
    await snap(); await p.waitForSelector('#fcSheet [data-fc="snap"]:not([disabled])'); await p.click('[data-fc="snap"]');
    await p.waitForSelector('#snapDone', { timeout: 10000 }); await p.click('#snapDone'); await p.waitForTimeout(200);
    const e2 = await p.evaluate(() => window.__shred.S.food.log.at(-1));
    check(`${tag}: the next meal in that katori uses its learned shape (within 5% of 212 ml)`, e2.depthMethod === 'depth-bowl-known' && Math.abs(e2.depthMl - 212) / 212 < 0.05, JSON.stringify({ ml: e2.depthMl, method: e2.depthMethod }));
    // Empty again once learned: said, with the photo still on offer.
    await p.evaluate(() => { window.__fill = 0; });
    await snap(); await p.waitForSelector('#fcSheet [data-fc="snap"]:not([disabled])'); await p.click('[data-fc="snap"]');
    await p.waitForSelector('#dishAnyway', { timeout: 10000 });
    check(`${tag}: a learned dish snapped empty again is not saved twice`, /looks empty/.test(await p.textContent('#foodPhotoBox')) && (await p.evaluate(() => window.__shred.S.food.myDishes.length)) === 1);
    await p.click('#dishAnyway');
    // The fake photo is the same picture every time, so the app answers from its photo cache: check the meal comes back.
    const back = await p.waitForSelector('#snapDone', { timeout: 10000 }).then(() => true, () => false);
    check(`${tag}: "Read the photo anyway" still reads it`, back && /Masoor/i.test(await p.textContent('#foodPhotoBox')));
    // 19 Dec 2026 (QK final brief §6): a capture where the phone moved is never used silently: Retake or Photo only.
    await p.evaluate(() => { window.__fill = 30; window.__motion = 60; localStorage.removeItem('shred_food_photo_v1'); });
    await p.click('#snapUndo').catch(() => {});
    await snap(); await p.waitForSelector('#fcSheet [data-fc="snap"]:not([disabled])'); await p.click('[data-fc="snap"]');
    await p.waitForSelector('#fcSheet [data-fc="retake"]', { timeout: 5000 });
    check(`${tag}: the phone moved → says so and offers Retake and Photo only`, /moved/.test(await p.textContent('#fcTip')) && await p.isVisible('[data-fc="photo"]'), await p.textContent('#fcTip'));
    await p.click('[data-fc="retake"]');
    check(`${tag}: Retake brings the shutter back`, await p.isVisible('#fcSheet [data-fc="snap"]:not([disabled])'));
    await p.click('[data-fc="snap"]'); await p.waitForSelector('#fcSheet [data-fc="photo"]', { timeout: 5000 });
    await p.click('[data-fc="photo"]');
    await p.waitForSelector('#snapDone', { timeout: 10000 });
    const src = await p.textContent('#foodPhotoBox .snap-src');
    check(`${tag}: Photo only goes on as a photo estimate, with the reason under "How this was worked out"`, /Photo estimate only/.test(src) && /moved/.test(src), src);
    await p.click('#snapDone'); await p.waitForTimeout(200);
    const e3 = await p.evaluate(() => window.__shred.S.food.log.at(-1));
    check(`${tag}: …and no depth volume is stored for it`, e3.depthMl == null, JSON.stringify({ depthMl: e3.depthMl }));
    check(`${tag}: no page errors`, errs.length === 0, errs.join(' | '));
  } catch (err) { check(`${tag}: run completed`, false, err.message + ' | ' + errs.join(' | ')); }
  finally { await b.close(); }
}

(async () => {
  await run(true);
  await run(false);
  console.log(fails ? `foodcam-ui: ${fails} FAILED` : 'foodcam-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
