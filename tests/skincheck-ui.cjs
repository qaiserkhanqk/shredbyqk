// Skin check in the real app, with a synthetic face photo (tests/fixtures/skinface.mjs, no real person) and the face
// model replaced by a mock that returns the fixture's landmarks. Also checks that nothing leaves the phone and that
// "Delete all my data" removes the checks. Run: node tests/skincheck-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

// In the page: mock the face model, paint a fixture face, and hand it to the "Choose a photo" input.
const choosePhoto = (p, paint) => p.evaluate(async paintKind => {
  const F = await import('/tests/fixtures/skinface.mjs'), SF = await import('/js/skinface.js');
  SF.useLandmarker(async () => F.faceLandmarks(480, 640));
  const paints = {
    spots: set => { for (const [x, y] of [[160, 320], [185, 350], [230, 450], [250, 470]]) F.disc(set, x, y, 3, [215, 115, 110]); for (let i = 0; i < 12; i++) F.disc(set, 228 + (i % 4) * 9, 290 + Math.floor(i / 4) * 12, 1, [150, 105, 90]); },
    clear: null,
  };
  const img = F.faceImage({ noise: 1.5, paint: paints[paintKind] }), c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  c.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), dt = new DataTransfer(); dt.items.add(new File([blob], 'face.png', { type: 'image/png' }));
  const input = document.querySelector('#scFile'); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
}, paint);

(async () => {
  const b = await launch(), errs = [], other = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { const u = new URL(r.url()); if (!/^(data|blob):/.test(r.url()) && u.hostname !== 'shred.local' && !/fonts\./.test(u.hostname)) other.push(u.hostname); });
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageBand = '18+'; });
    await p.click('.tabs [data-tab=health]').then(() => p.click('#health [data-hub=longevity]')) /* 4 tabs since 16 Dec 2026 */; await p.waitForTimeout(300);
    // One Skin entry in Longevity (optimise pass 2026-12-10): Skin check is the first card on the Skin page.
    check('Longevity has one skin entry, no separate Skin check card', (await p.$$eval('#longevity [data-go="skin"], #longevity [data-go="skincheck"]', els => els.filter(e => !e.closest('#lgPicture')).length)) === 1); // the "Your picture" status list links each source separately
    await p.click('#longevity [data-go="skin"]'); await p.waitForTimeout(300);
    check('Skin page: the skin check is the first card, with "Take a skin photo", a 4-zone map and use / avoid', await p.evaluate(() => document.querySelector('#skin > .card')?.id === 'skPhotoCheck') && /Take a skin photo/.test(await p.textContent('#lgSkinCheck')) && (await p.$$('#skPhotoCheck .sk-zmap [data-skzone]')).length === 4 && await p.isVisible('#skUse') && await p.isVisible('#skAvoid'));
    check('Skin page: no long disclaimer, one short footer line', !/does not check your skin for conditions|does not measure hydration/.test(await p.textContent('#skin')) && /Cosmetic guidance, not a diagnosis\./.test(await p.textContent('#skDoctor')));
    check('Skin page: "When to see a doctor" is a fold', await p.evaluate(() => document.querySelector('#skDoctorFold')?.tagName === 'DETAILS' && !document.querySelector('#skDoctorFold').open));
    await p.click('#lgSkinCheck'); await p.waitForTimeout(400);
    check('Skin check goes back to Skin', (await p.getAttribute('#skincheck .back', 'data-back')) === 'skin');
    const intro = await p.textContent('#scIntro');
    check('intro: front camera, back camera, choose a photo; photos kept is OFF by default', /Front camera/.test(intro) && /Back camera/.test(intro) && /Choose a photo/.test(intro) && !(await p.isChecked('#scKeep')));
    check('intro says what a phone can\'t see (UV / polarised light)', /UV and polarised light/.test(intro));

    await choosePhoto(p, 'spots'); await p.waitForSelector('#scSummary', { timeout: 20000 });
    const res = await p.textContent('#scResult');
    check('result: summary, bars and "compared with last time" placeholder', /Most noticeable/.test(res) && /Small red spots/.test(res) && /After your next check in similar light/.test(res), res.slice(0, 300));
    check('result: small dark dots counted', /Small dark dots/.test(res));
    check('the zone overlay is drawn on the photo just taken', await p.isVisible('#scCanvas'));
    const box = await p.$eval('#scCanvas', el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await p.mouse.click(box.x + box.w * 240 / 480, box.y + box.h * 310 / 640); await p.waitForTimeout(150); // the nose
    check('tap a zone on the photo → its readings', /Nose/.test(await p.textContent('#scZoneDetail')) && /Shine/.test(await p.textContent('#scZoneDetail')), await p.textContent('#scZoneDetail').catch(() => ''));
    await p.click('[data-zone=chin]'); check('tap a zone name → its readings', /Chin/.test(await p.textContent('#scZoneDetail')));
    const saved = await p.evaluate(() => window.__shred.S.skinCheck);
    check('stored: numbers only, no photo, no image data', saved.checks.length === 1 && !saved.checks[0].photo && !JSON.stringify(saved).includes('data:image'));
    // Back on the Skin page: the first card now shows the zones from that photo.
    await p.click('#skincheck > .back'); await p.waitForTimeout(400);
    const zt = await p.evaluate(() => [...document.querySelectorAll('#skZones tbody tr')].map(r => [r.dataset.zone, ...[...r.cells].map(c => c.innerText.trim())]));
    check('Skin page after a photo: forehead, nose, cheeks and chin, each with oil / pigmentation / redness / breakouts', zt.map(r => r[0]).join() === 'forehead,nose,cheeks,chin' && zt.every(r => r.length === 6) && /Oil.*Pigmentation.*Redness.*Breakouts/.test(await p.textContent('#skZones thead')), JSON.stringify(zt));
    check('the zone map is coloured from the photo', (await p.$$('#skPhotoCheck .sk-z:not(.none)')).length === 4);
    check('use / avoid filled for what the photo showed; button now says "Take a new skin photo"', /Sunscreen/.test(await p.textContent('#skUse')) && (await p.$$('#skAvoid li')).length >= 2 && /Take a new skin photo/.test(await p.textContent('#lgSkinCheck')), await p.textContent('#skAvoid'));
    check('no evidence labels and no diagnosis words on the card', !/evidence|diagnos(e|is|ed)\b|condition/i.test(await p.textContent('#skPhotoCheck')));
    await p.screenshot({ path: require('path').join(ROOT, 'docs/screenshots/skin.png'), fullPage: true });
    await p.click('#lgSkinCheck'); await p.waitForTimeout(400);
    check('nothing in the shred_skin photo store', (await p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_skin', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => res(q.result); }; }))) === 0);

    // Recommendations from the check
    const recs = await p.textContent('#scRecs');
    check('recommendations: SPF 30+ first, cosmetic ingredients only for spots and dots, a short why, no evidence labels', /SPF 30/.test(recs) && !/Benzoyl peroxide|Adapalene/.test(recs) && /Salicylic acid/.test(recs) && /pharmacist or doctor/.test(recs) && /Why:/.test(recs) && !/Evidence levels|Strong evidence|Moderate evidence|Limited evidence/i.test(recs), recs.slice(0, 300));
    check('closing line: see a dermatologist', /If something on your skin worries you, see a dermatologist\./.test(recs));
    check('no sponsored product shown (catalogue empty)', !(await p.$('#scRecs .ev-sponsored')));

    // Quiz
    for (const a of ['feel|tzone', 'flaky|sometimes', 'shine|tzone', 'pores|nose', 'react|often']) await p.click(`[data-quiz="${a}"]`);
    await p.click('[data-sc=quizSave]'); await p.waitForTimeout(200);
    check('quiz → "Suggested: Combination, sensitive" with reasons', /Suggested: Combination, sensitive/.test(await p.textContent('#scType')) && /Why:/.test(await p.textContent('#scType')));
    await p.click('[data-type=oily]'); await p.waitForTimeout(150);
    check('the user can change it (now their choice)', /your choice/.test(await p.textContent('#scType')) && /Oily/.test(await p.textContent('#scTypeNow')));
    check('sensitive → fragrance-free moisturiser and patch-test advice', /fragrance-free/.test(await p.textContent('#scRecs')) && /patch-test/.test(await p.textContent('#scRecs')));

    // Pregnancy flag removes retinoids
    await p.evaluate(() => { window.__shred.S.profile.healthFlags = ['pregnant']; });
    await p.click('[data-type=oily]'); await p.waitForTimeout(150);
    const pr = await p.textContent('#scRecs');
    check('pregnant: no adapalene or retinol, and it says why', !/Adapalene/.test(pr) && !/Retinol \(a retinoid\)/.test(pr) && /Retinoids .* left out/.test(pr));
    await p.evaluate(() => { window.__shred.S.profile.healthFlags = []; });

    // Worries
    await p.check('[data-worry=hormonal]'); await p.waitForTimeout(150);
    check('a worry ticked → "See a dermatologist or doctor" with a GP or gynaecologist line', /See a dermatologist or doctor/.test(await p.textContent('#scWorry')) && /gynaecologist/.test(await p.textContent('#scWorry')));

    // Ingredient checker
    await p.fill('#scIngText', 'Aqua, Alcohol Denat., Parfum, Cocos Nucifera Oil, Zinc Oxide'); await p.click('[data-sc=ingCheck]'); await p.waitForTimeout(150);
    const ing = await p.textContent('#scIngOut');
    check('ingredient checker flags fragrance and drying alcohol (relevant: sensitive) and coconut oil (oily), notes the UV filter', /Fragrance · relevant to you/.test(ing) && /Drying alcohol · relevant to you/.test(ing) && /May clog pores · relevant to you/.test(ing) && /UV filters/.test(ing), ing);
    check('checker says what it is checking for', /Checking for:/.test(await p.textContent('#scIngFor')));
    await p.fill('#scIngText', 'Aqua, Pork Lard, Gelatin, Glycerin'); await p.click('[data-sc=ingCheck]'); await p.waitForTimeout(150);
    check('halal off by default: pork lard not flagged', !/Pork-derived/.test(await p.textContent('#scIngOut')));
    await p.click('[data-pref=halal]'); await p.waitForTimeout(200);
    { const h = await p.textContent('#scIngOut'); check('"Check halal" on: pork lard and gelatin (source not stated) flagged at once', /Pork-derived/.test(h) && /Animal source not stated/.test(h), h); }
    await p.click('[data-pref=halal]'); await p.waitForTimeout(150);

    // Second check in the same light → trend
    await choosePhoto(p, 'clear'); await p.waitForFunction(() => window.__shred.S.skinCheck.checks.length === 2, null, { timeout: 20000 }); await p.waitForTimeout(300);
    const tr = await p.textContent('#scTrend');
    check('second check in similar light → "Compared with last time" shows changes', /similar light/.test(tr) && /less visible/.test(tr), tr);
    { const since = await p.textContent('#scSince');
      check('second check → "Since your first check" with start → now and a line per sign', /Since your first check/.test(since) && /→/.test(since) && (await p.$$('#scSince .sc-spark')).length >= 3, since); }
    if (await p.$('#scHabits')) check('food and habit tips have sources and no evidence labels', /Where this comes from/.test(await p.textContent('#scHabits')) && !/Good evidence|Some evidence|Coaching practice/.test(await p.textContent('#scHabits')));
    check('patterns wait for 6 checks', /Shows after 6 checks/.test(await p.textContent('#scPatterns')));

    // Under 18
    await p.evaluate(() => { window.__shred.S.profile.ageBand = 'under18'; });
    await p.click('[data-type=normal]'); await p.waitForTimeout(150);
    check('under 18: told to check products with a parent or carer', /parent or carer/.test(await p.textContent('#scRecs')));

    // Keep photos on → the photo is stored; off → deleted
    await p.check('#scKeep'); await p.waitForTimeout(150);
    await choosePhoto(p, 'clear'); await p.waitForFunction(() => window.__shred.S.skinCheck.checks.length === 3, null, { timeout: 20000 }); await p.waitForTimeout(300);
    check('photos on: the check photo is kept on this phone', (await p.evaluate(() => window.__shred.S.skinCheck.checks[2].photo)) === true);
    await p.uncheck('#scKeep'); await p.waitForTimeout(300);
    check('photos off again: kept photos deleted', (await p.evaluate(() => window.__shred.S.skinCheck.checks.some(c => c.photo))) === false);

    // Delete my skin checks
    await p.click('[data-sc=wipe]'); await p.waitForTimeout(300);
    check('"Delete all my skin checks" clears checks and the skin profile', (await p.evaluate(() => window.__shred.S.skinCheck.checks.length)) === 0 && (await p.evaluate(() => Object.keys(window.__shred.S.beauty.skin).length)) === 0);

    // Patterns with enough checks (seeded numbers: 8 checks, more water before the clearer ones)
    await p.evaluate(() => {
      const S = window.__shred.S, DAY = 864e5, key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      S.food ||= {}; S.food.water ||= {};
      for (let i = 0; i < 8; i++) { const at = Date.now() - (24 - i * 3) * DAY, hi = i % 2 === 0; for (let d = 0; d < 3; d++) S.food.water[key(at - d * DAY)] = hi ? 10 : 3;
        S.skinCheck.checks.push({ id: at, at, light: { L: 64, side: 0, warm: 18 }, zones: { chin: { scores: { breakouts: hi ? 17 : 83, shine: 20, redness: 10 }, counts: { breakouts: hi ? 1 : 5 } } } }); }
    });
    await p.click('.tabs [data-tab=health]').then(() => p.click('#health [data-hub=longevity]')) /* 4 tabs since 16 Dec 2026 */; await p.click('#longevity [data-go="skin"]'); await p.waitForTimeout(200); await p.click('#lgSkinCheck'); await p.waitForTimeout(500);
    const pat = await p.textContent('#scPatterns');
    check('patterns: water shown as my own pattern, with checks and days, no evidence label, never a cause', /Water/.test(pat) && /Based on \d+ checks over \d+ days/.test(pat) && !/Limited evidence/.test(pat) && /not proof/.test(pat), pat.slice(0, 400));
    await p.click('[data-sc=wipe]'); await p.waitForTimeout(300);

    // Delete all my data includes skin checks
    await choosePhoto(p, 'clear'); await p.waitForFunction(() => window.__shred.S.skinCheck.checks.length === 1, null, { timeout: 20000 });
    await p.evaluate(() => { document.querySelector('#wipeConfirm').value = 'DELETE'; document.querySelector('#wipeConfirm').dispatchEvent(new Event('input')); document.querySelector('#wipeBtn').click(); });
    await p.waitForTimeout(1500);
    const after = await p.evaluate(() => JSON.stringify({ ...localStorage }));
    check('"Delete all my data" removes the skin checks', !/skinCheck/.test(after));
    check('no request left the phone', other.length === 0, [...new Set(other)].join(','));
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'skincheck-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
