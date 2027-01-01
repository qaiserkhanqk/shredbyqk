// Face scan in the real app (QK final brief §5, rewritten 19 Dec 2026 for the guided scan): Skin → "Scan face" → the
// camera opens → one live instruction → three usable frames → result on your own capture → Save / Discard / Retake.
// The camera is a canvas stream painting a synthetic face (tests/fixtures/skinface.mjs, no real person) with fresh noise
// each frame, and the face model is a mock returning the fixture's landmarks. Also checks the privacy rules: a poor scan
// saves nothing, leaving stops the camera, a late permission grant is stopped at once, the face lock covers direct
// routes, nothing leaves the phone, and deletes are honest. Run: node tests/skincheck-ui.cjs
// 27 Dec 2026: the camera is now a full-screen live scanner that lights up your own picture and finishes by itself; the
// result is up to three areas, each a ring and a word, and one button to the routine. Everything else is behind More.
// The drawing itself, light, movement and skin tones are in tests/live-scanners-ui.cjs.
// The old single-photo flow ("Choose a photo", one frame scored and always saved) was removed on purpose; its checks for
// recommendations, skin type, worries, the ingredient checker, under-18s, patterns and "Delete all my data" are kept.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs/review/final-2026-12-19/shots/scan');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

// A fake front camera. window.__cam.kind: 'face' (good), 'dark' (too dark); window.__cam.delay: ms before permission.
// window.__cam.tracks keeps every track handed out so the test can see whether it was stopped.
const FAKE_CAMERA = () => {
  window.__cam = { kind: 'face', delay: 0, tracks: [], calls: 0, deny: false };
  const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
  md.getUserMedia = async () => {
    window.__cam.calls++;
    if (window.__cam.deny) throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    const F = await import('/tests/fixtures/skinface.mjs');
    const c = document.createElement('canvas'); c.width = 480; c.height = 640; const g = c.getContext('2d');
    const kind = window.__cam.kind, frames = [];
    for (let i = 0; i < 6; i++) { const img = F.faceImage({ noise: 1.5, seed: 11 + i, skin: kind === 'dark' ? [12, 9, 8] : [200, 150, 130] }); frames.push(new ImageData(img.data, img.width, img.height)); }
    let n = 0; const draw = () => { g.putImageData(frames[n++ % frames.length], 0, 0); }; draw(); setInterval(draw, 40);
    if (window.__cam.delay) await new Promise(r => setTimeout(r, window.__cam.delay));
    const s = c.captureStream(25); s.getTracks().forEach(t => window.__cam.tracks.push(t)); return s;
  };
};
const mockModel = p => p.evaluate(async () => { const F = await import('/tests/fixtures/skinface.mjs'), SF = await import('/js/skinface.js'); SF.useLandmarker(async () => F.faceLandmarks(480, 640)); });
const live = p => p.evaluate(() => window.__cam.tracks.filter(t => t.readyState === 'live').length);

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await launch(), errs = [], other = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => r.abort());
    await c.addInitScript(FAKE_CAMERA);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { const u = new URL(r.url()); if (!/^(data|blob):/.test(r.url()) && u.hostname !== 'shred.local' && !/fonts\./.test(u.hostname)) other.push(u.hostname); });
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageBand = '18+'; });
    await mockModel(p);

    // 1. Skin opens straight on "Scan face"
    await p.evaluate(() => window.__shred.tab('skin')); await p.waitForTimeout(400);
    check('Skin page: first card is "Scan face" with one button and routes to routine and history', await p.evaluate(() => document.querySelector('#skin > .card:not([hidden])')?.id === 'skPhotoCheck' /* 1 Jan 2027: the summary card leads once there is a scan */) && (await p.textContent('#lgSkinCheck')).trim() === 'Scan face' && await p.isVisible('#skPhotoCheck [data-go="skinroutine"]'));
    check('Skin page: Use and Avoid are one tap away', await p.evaluate(() => { const d = document.querySelector('#skUaFold'), hid = !document.querySelector('#skUse').checkVisibility(); d.querySelector('summary').click(); const seen = document.querySelector('#skUse').checkVisibility(); d.open = false; return hid && seen; }));
    check('Skin page: no saved scan yet says so (no invented result)', /No saved scans yet/.test(await p.textContent('#skLast')));
    check('Skin page: the old "Oil … Breakouts" headings are gone', !/\bOil\b|Breakouts/.test(await p.textContent('#skPhotoCheck')));
    await p.screenshot({ path: path.join(SHOTS, 'skin-390.png') });
    await p.click('#lgSkinCheck');
    await p.waitForFunction(() => window.__cam.calls > 0, null, { timeout: 5000 }).catch(() => {});
    check('tapping "Scan face" opens the camera straight away (no intro article)', await p.evaluate(() => window.__cam.calls) === 1 && !(await p.$('#scIntro article, #scIntro details[open]')));
    check('one live instruction at a time, no checklist or "take photo" button', !(await p.$('#scChecks')) && !(await p.$('#scSnap')) && (await p.$$('#scCam [role=status]')).length === 1);

    // 2. Three usable frames → result
    await p.waitForSelector('#scRoutine, #scNext', { timeout: 30000 }); await p.evaluate(() => document.querySelector('[data-sc=skip]')?.click()); // 29 Dec 2026: findings first, then this summary
    check('camera off once the frames are in', await live(p) === 0);
    const res = await p.textContent('#scResult');
    check('result: at most three areas, Save / Scan again / Discard, one button to the routine', (await p.$$('#scSummary .sc-area')).length <= 3 && /Areas to work on|Nothing stood out/.test(res) && await p.isVisible('#scSave') && await p.isVisible('[data-sc=discard]') && await p.isVisible('#scRetake2') && await p.isVisible('#scRoutine'), res.slice(0, 300));
    check('result: never an "Oil" reading, a condition or a number', !/\bOil\b|[Bb]reakout|acne|\d/.test(res), res.slice(0, 400));
    check('result: evidence limit is shown', /Skin surface only/.test(res));
    check('result: own capture with views and the plain photo', await p.isVisible('#scCanvas') && await p.isVisible('#scView [data-view=photo]'));
    check('type, worries, advice, ingredients and history wait behind More', !(await p.isVisible('#scType')) && !(await p.isVisible('#scWorry')) && !(await p.isVisible('#scHistory')));
    check('nothing saved before the person chooses', (await p.evaluate(() => (window.__shred.S.skinCheck?.checks || []).length)) === 0);
    // 19 Dec 2026 (journey brief, additional paths): an untick of "keep the photo" survives zone taps, the overlay
    // switch and Retake, and is saved as the default at once. Start from someone who kept photos before.
    await p.evaluate(() => { window.__shred.S.skinCheck.keepPhotos = true; });
    await p.click('#scView [data-view=photo]'); await p.waitForTimeout(150);
    check('kept photos before: the box starts ticked', await p.isChecked('#scKeepNow'));
    await p.uncheck('#scKeepNow'); await p.waitForTimeout(100);
    await p.click('#scView [data-view=all]'); await p.waitForTimeout(150);
    check('opt-out: still unticked after switching the view, and saved as your choice', !(await p.isChecked('#scKeepNow')) && await p.evaluate(() => window.__shred.S.skinCheck.keepPhotos === false));
    await p.screenshot({ path: path.join(SHOTS, 'face-result-390.png'), fullPage: false });

    // 3. Discard → nothing kept
    await p.click('[data-sc=discard]'); await p.waitForTimeout(200);
    check('Discard: nothing saved and the result is gone', (await p.evaluate(() => (window.__shred.S.skinCheck?.checks || []).length)) === 0 && await p.isHidden('#scResult'));

    // 4. Retake → Save with the photo kept (a separate choice from camera permission)
    await p.click('#scStart'); await p.waitForSelector('#scRoutine, #scNext', { timeout: 30000 }); await p.evaluate(() => document.querySelector('[data-sc=skip]')?.click());
    check('opt-out: a retake starts unticked (no photo kept unless you tick it again)', !(await p.isChecked('#scKeepNow')));
    await p.check('#scKeepNow'); await p.click('#scSave'); await p.waitForTimeout(500);
    const saved = await p.evaluate(() => window.__shred.S.skinCheck.checks);
    check('Save: one check, quality ok, three frames, photo kept on this phone only by choice', saved.length === 1 && saved[0].quality === 'ok' && saved[0].frames >= 3 && saved[0].photo === true, JSON.stringify(saved[0]).slice(0, 200));
    check('the stored record holds no image data', !JSON.stringify(saved).includes('data:image'));

    // 5. Poor scan: one reason and Retake; no score, trend or baseline
    await p.click('#scResult [data-sc=close]'); await p.waitForTimeout(200); // 27 Dec 2026: Save shows the saved scan; Close goes back
    await p.evaluate(() => { window.__cam.kind = 'dark'; });
    await p.click('#scStart'); await p.waitForSelector('#scCamMsg', { timeout: 5000 });
    await p.waitForFunction(() => /dark|light/i.test(document.querySelector('#scCamMsg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    check('dark camera: the live instruction names the light', /dark|light/i.test(await p.textContent('#scCamMsg')), await p.textContent('#scCamMsg'));
    await p.click('#scCam [data-sc=stop]'); await p.waitForTimeout(200);
    check('cancel stops the camera', await live(p) === 0);
    check('still one saved check (a poor scan created nothing)', (await p.evaluate(() => window.__shred.S.skinCheck.checks.length)) === 1);
    // Aggregated poor result path (pure function): unstable frames give one reason
    const poorOut = await p.evaluate(async () => { const SC = await import('/js/skinscan.js'); const r = SC.aggregate([]); return r; });
    check('a poor outcome carries one reason and no zones', poorOut.ok === false && !!poorOut.reason?.text && !poorOut.zones);
    await p.evaluate(() => { window.__cam.kind = 'face'; });

    // 6. Leaving mid-scan and a late permission grant
    await p.click('#scStart'); await p.waitForTimeout(600);
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(300);
    check('leaving the screen mid-scan stops the camera', await live(p) === 0);
    await p.evaluate(() => { window.__cam.delay = 1200; window.__shred.tab('skincheck'); }); await p.waitForTimeout(200);
    await p.click('#scStart'); await p.waitForTimeout(100);
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(1600);
    check('a permission granted after leaving is stopped at once', await live(p) === 0 && (await p.evaluate(() => window.__cam.tracks.length)) >= 1);
    await p.evaluate(() => { window.__cam.delay = 0; });

    // 7. No camera → manual entry
    await p.evaluate(() => { window.__cam.deny = true; window.__shred.tab('skincheck'); }); await p.waitForTimeout(300);
    await p.click('#scStart'); await p.waitForTimeout(400);
    check('no camera: says so and offers the skin questions instead', await p.isVisible('#scManual') && await p.isVisible('#scResult [data-sc=manual]'));
    await p.evaluate(() => { window.__cam.deny = false; });

    await p.evaluate(() => { document.querySelector('#scMore').open = true; });
    // 8. Skin page after a saved scan, and history with delete
    await p.evaluate(() => window.__shred.tab('skin')); await p.waitForTimeout(300);
    check('the Skin page names the same findings as the scan itself', await p.evaluate(async () => { const M = await import('/js/skinscan.js'), a = M.workAreas(window.__shred.S.skinCheck.checks.at(-1).zones), t = document.querySelector('#skLast').textContent; return a.length ? a.every(x => t.includes(`${x.name}, ${x.where.toLowerCase()}`)) : /Last scan/.test(t); }), await p.textContent('#skLast'));
    check('Skin page shows the last saved scan, dated', /Last scan \d+ \w+:/.test(await p.textContent('#skLast')));
    await p.evaluate(() => window.__shred.tab('skincheck')); await p.waitForTimeout(300);
    check('history lists the saved scan with View and Delete', (await p.$$('#scHistory [data-sc=del]')).length === 1);
    await p.click('#scHistory [data-sc=open]'); await p.waitForTimeout(400);
    check('View: a saved scan opens with its kept photo and outline overlay', await p.isVisible('#scCanvas') && await p.isVisible('#scResult [data-sc=del]'));
    await p.screenshot({ path: path.join(SHOTS, 'face-history-390.png') });

    // Recommendations, skin type, worries and ingredient checker (kept from the old test)
    const recs = await p.textContent('#scRecs');
    check('recommendations: SPF 30+ and no prescription-strength actives from a photo', /SPF 30/.test(recs) && !/Benzoyl peroxide|Adapalene/.test(recs), recs.slice(0, 300));
    check('closing line: see a dermatologist', /If something on your skin worries you, see a dermatologist\./.test(recs));
    for (const a of ['feel|tzone', 'flaky|sometimes', 'shine|tzone', 'pores|nose', 'react|often']) await p.click(`[data-quiz="${a}"]`);
    await p.click('[data-sc=quizSave]'); await p.waitForTimeout(200);
    check('quiz → "Suggested: Combination, sensitive", from your answers only', /Suggested: Combination, sensitive/.test(await p.textContent('#scType')) && /camera scan never changes it/.test(await p.textContent('#scType')));
    await p.click('[data-type=oily]'); await p.waitForTimeout(150);
    check('the user can change it (now their choice)', /your choice/.test(await p.textContent('#scType')) && /Oily/.test(await p.textContent('#scTypeNow')));
    await p.evaluate(() => { window.__shred.S.profile.healthFlags = ['pregnant']; }); await p.click('[data-type=oily]'); await p.waitForTimeout(150);
    check('pregnant: no adapalene or retinol', !/Adapalene/.test(await p.textContent('#scRecs')) && !/Retinol \(a retinoid\)/.test(await p.textContent('#scRecs')));
    await p.evaluate(() => { window.__shred.S.profile.healthFlags = []; });
    await p.check('[data-worry=hormonal]'); await p.waitForTimeout(150);
    check('a worry ticked → "See a dermatologist or doctor"', /See a dermatologist or doctor/.test(await p.textContent('#scWorry')));
    await p.fill('#scIngText', 'Aqua, Alcohol Denat., Parfum, Cocos Nucifera Oil, Zinc Oxide'); await p.click('[data-sc=ingCheck]'); await p.waitForTimeout(150);
    check('ingredient checker flags fragrance and drying alcohol, notes the UV filter', /Fragrance · relevant to you/.test(await p.textContent('#scIngOut')) && /UV filters/.test(await p.textContent('#scIngOut')));
    check('checker never says "breaks out easily" from a photo', !/breaks out easily/.test(await p.textContent('#scIngFor')));
    await p.evaluate(() => { window.__shred.S.profile.ageBand = 'under18'; }); await p.click('[data-type=normal]'); await p.waitForTimeout(150);
    check('under 18: told to check products with a parent or carer', /parent or carer/.test(await p.textContent('#scRecs')));
    await p.evaluate(() => { window.__shred.S.profile.ageBand = '18+'; });

    // Old poor-light checks are never shown or used
    await p.evaluate(() => { window.__shred.S.skinCheck.checks.push({ id: 1, at: Date.now() - 864e5, lightOk: false, light: { L: 20 }, zones: { chin: { scores: { breakouts: 90 } } } }); window.__shred.tab('skincheck'); });
    await p.waitForTimeout(300);
    check('an older poor-light check is not listed or used', (await p.$$('#scHistory [data-sc=del]')).length === 1 && /taken in poor light/.test(await p.textContent('#scHistory')));

    // Delete one scan (with its photo) honestly
    await p.click('#scHistory [data-sc=del]'); await p.waitForTimeout(400);
    check('delete one scan: gone from the list and its photo gone from the phone', (await p.$$('#scHistory [data-sc=del]')).length === 0 && (await p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_skin', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => res(q.result); }; }))) === 0);

    // Face lock covers direct routes (deep link / restored route / window.__shred.tab), not only taps
    await p.evaluate(() => { localStorage.setItem('qk_lock_v1', JSON.stringify({ id: 'AAAA', areas: ['photos'], at: Date.now() })); navigator.credentials.get = async () => null; window.__shred.tab('today'); });
    await p.waitForTimeout(200);
    await p.evaluate(() => window.__shred.tab('skincheck')); await p.waitForTimeout(400);
    check('locked: a direct route to the face scan stays on the current screen', await p.evaluate(() => !document.querySelector('#skincheck').classList.contains('on')));
    await p.evaluate(() => window.__shred.tab('scalp')); await p.waitForTimeout(300);
    check('locked: a direct route to the scalp scan stays on the current screen', await p.evaluate(() => !document.querySelector('#scalp').classList.contains('on')));
    await p.evaluate(() => { navigator.credentials.get = async () => ({ id: 'ok' }); window.__shred.tab('skincheck'); }); await p.waitForTimeout(400);
    check('unlocked by the phone: the screen opens', await p.evaluate(() => document.querySelector('#skincheck').classList.contains('on')));
    await p.evaluate(() => localStorage.removeItem('qk_lock_v1'));

    // Narrow phone screenshot
    await p.setViewportSize({ width: 320, height: 568 }); await p.evaluate(() => window.__shred.tab('skin')); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(SHOTS, 'skin-320.png') });
    await p.setViewportSize({ width: 390, height: 844 });

    // Delete all my data includes skin scans
    await p.evaluate(() => { document.querySelector('#wipeConfirm').value = 'DELETE'; document.querySelector('#wipeConfirm').dispatchEvent(new Event('input')); document.querySelector('#wipeBtn').click(); });
    await p.waitForTimeout(1500);
    check('"Delete all my data" removes the skin scans', !/skinCheck"?:\{[^}]*checks":\[\{/.test(await p.evaluate(() => JSON.stringify({ ...localStorage }))));
    check('no request left the phone', other.length === 0, [...new Set(other)].join(','));
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'skincheck-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
