// Browser test: the scalp scanner prototype (js/scalp-ui.js) at iPhone 12 Pro Max size (428 × 926).
// Flag OFF: no button, screen says it is off. Flag ON: Hair → scanner, tone question, live camera with guide (fake
// camera), blurred photo refused, good photo gives photo estimates, save, a second photo 3 months later, slider and
// side-by-side compare with change lines, red flag → doctor card here and on the Hair page, delete all.
// Screenshots of each step go to docs/review/final-2026-12-19/shots/scan/ (scalp-*) for QK.
// 19 Dec 2026 (QK final brief §5): updated for the guided scan. Deliberate changes, each marked below: Hair opens on a
// "Scan scalp" card (no separate scanner button), one live instruction instead of a checklist, a poor photo gives one
// reason and Retake, no scalp-showing / parting-width numbers anywhere, scalp skin read only after the tone answer.
// Run: NODE_PATH=<folder with playwright> node tests/scalp-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/review/final-2026-12-19/shots/scan');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5;

// 19 Dec 2026: scalpScanner now defaults on (ec8a43c5), so the flag-off run sets it off explicitly.
async function context(b, flagOn) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 428, height: 926 }, deviceScaleFactor: 2, permissions: ['camera'] });
  await c.addInitScript(on => { try { localStorage.setItem('qk_openfolds', '1'); localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ scalpScanner: !!on })); } catch {} }, flagOn);
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  await p.evaluate(() => { const S = window.__shred.S; S.profile.sex = 'female'; S.profile.age = 34; delete S.profile.ageBand; });
  return { c, p, errs };
}
const openHair = async p => {
  await p.click('.tabs [data-tab=longevity]');
  await p.waitForFunction(() => [...document.querySelectorAll('#longevity [data-go=hair]')].some(b => b.offsetParent), null, { timeout: 15000 });
  await p.evaluate(() => [...document.querySelectorAll('#longevity [data-go=hair]')].find(b => b.offsetParent).click());
  await p.waitForSelector('#hair.on #hrPhoto .sk-file', { state: 'attached', timeout: 15000 }); await p.waitForTimeout(300);
};
/** A synthetic scalp photo drawn in the page: scalp-coloured ground, hair strands combed away from a centre parting. */
const photo = (p, { part = 0.08, blur = 0, seed = 3 } = {}) => p.evaluate(({ part, blur, seed }) => {
  const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d');
  let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  g.fillStyle = 'rgb(214,170,148)'; g.fillRect(0, 0, 600, 800);
  const half = part * 600 / 2; g.strokeStyle = 'rgb(34,24,20)'; g.lineWidth = 2;
  for (let k = 0; k < 2600; k++) { const y = r() * 800, side = r() < .5 ? -1 : 1, x0 = 300 + side * half, len = 60 + r() * 220; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + side * len, y + (r() - .5) * 60); g.stroke(); }
  if (blur) { const d = document.createElement('canvas'); d.width = 600; d.height = 800; const h = d.getContext('2d'); h.filter = `blur(${blur}px)`; h.drawImage(c, 0, 0); return d.toDataURL('image/png').split(',')[1]; }
  return c.toDataURL('image/png').split(',')[1];
}, { part, blur, seed });
const upload = async (p, b64, name = 'scalp.png') => { await p.setInputFiles('#spFile', { name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }); await p.waitForTimeout(700); };
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, 'scalp-' + name), fullPage: false });
const shotEl = (p, sel, name) => p.locator(sel).screenshot({ path: path.join(SHOTS, 'scalp-' + name) });

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });

  /* ---------- Flag OFF ---------- */
  { const { c, p, errs } = await context(b, false);
    await openHair(p);
    check('flag off: Hair page has no scanner button', await p.evaluate(() => !document.querySelector('#hair [data-hrscalp]'))); // 19 Dec 2026: the button lives on the Scan scalp card
    // Even if someone reaches the screen another way, it stays off.
    await p.evaluate(() => { const x = document.createElement('button'); x.dataset.go = 'scalp'; x.id = 'tmpGo'; document.querySelector('#hair').append(x); x.click(); }); await p.waitForFunction(() => !document.querySelector('#spOff').hidden, null, { timeout: 15000 }).catch(() => {});
    check('flag off: scanner screen says it is off', await p.evaluate(() => !document.querySelector('#spOff').hidden && document.querySelector('#spMain').hidden && /switched off/.test(document.querySelector('#spOff').textContent)));
    check('flag off: no page errors', !errs.length, errs.join(' | '));
    await c.close(); }

  /* ---------- Flag ON ---------- */
  const { c, p, errs } = await context(b, true);
  await openHair(p);
  // 19 Dec 2026: Hair opens on "Scan scalp" (first card, last result, routine and history links); one way in.
  check('flag on: Hair page opens on a "Scan scalp" card', await p.waitForSelector('#hrCheck [data-scanscalp]', { state: 'visible', timeout: 10000 }).then(() => true, () => false) && /Scan scalp/.test(await p.textContent('#hrCheck')) && !(await p.$('#hrScalp')));
  check('Hair: the Scan scalp card is the first card on the page', await p.evaluate(() => document.querySelector('#hair > .card:not([hidden])')?.id === 'hrCheck'));
  await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, '0-hair-390.png');
  await p.click('#hrCheck .sc-links [data-hrscalp]'); await p.waitForTimeout(700);
  check('scanner screen opens', await p.evaluate(() => document.querySelector('#scalp').classList.contains('on') && !document.querySelector('#spMain').hidden));
  // 27 Dec 2026: deliberate change. The live scanner is the first screen (tests/live-scanners-ui.cjs); the one-photo way
  // and comparing photos are behind More, unchanged, and are what this file walks.
  check('one button first; the one-photo way waits behind More', await p.isVisible('#spStart') && !(await p.isVisible('#spCapture')));
  await p.evaluate(() => document.querySelectorAll('#spMore, #spMore details').forEach(d => { d.open = true; }));
  check('five views listed', await p.evaluate(() => document.querySelectorAll('[data-spview]').length === 5));
  check('photos-stay-on-phone line shown', /stay on this phone/.test(await p.textContent('#spIntro')));
  check('scanner opens on "Scan scalp" with one button', /Scan scalp/.test(await p.textContent('#spIntro')) && await p.isVisible('#spStart'));
  // 19 Dec 2026: without the hair-against-scalp answer, scalp skin is not read (no guessed contrast).
  await p.click('[data-spview=parting]'); await p.waitForTimeout(300);
  await upload(p, await photo(p, { part: 0.06 }), 'no-tone.png');
  check('no tone answer yet: scalp skin is not read and it says why', /hair against your scalp/.test(await p.textContent('#spSkinWhy').catch(() => '')) && !(await p.$('[data-ro=flakes]')));
  await p.click('[data-spdiscard]'); await p.waitForTimeout(200);
  check('Discard keeps nothing', await p.evaluate(() => (window.__shred.S.beauty.hair.scalp.scans || []).length === 0));
  await p.click('[data-sptone=darker]'); await p.waitForTimeout(300);
  check('tone answer saved', await p.evaluate(() => window.__shred.S.beauty.hair.scalp.setup.tone === 'darker'));
  // Shorter process (18 Dec 2026): pick what to track; the first time is all five as a starting point.
  await p.evaluate(() => document.querySelectorAll('#spMore, #spMore details').forEach(d => { d.open = true; })); // 19 Dec 2026: settings fold
  await p.click('[data-spfocus=top]'); await p.waitForTimeout(300);
  check('focus saved and first visit asks for all five', await p.evaluate(() => window.__shred.S.beauty.hair.scalp.setup.focus === 'top') && /Due now: crown, parting, front, left temple, right temple\./.test(await p.textContent('#spDue')), await p.textContent('#spDue')); // 19 Dec 2026: names the views instead of a count
  check('photo is taken by itself by default', await p.evaluate(() => document.querySelector('#spAuto').checked && !document.querySelector('#spTimer').checked));
  await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, '1-start.png');

  // Live camera (Chromium's fake camera): guide drawn, live checks run.
  await p.click('[data-spview=parting]'); await p.waitForTimeout(400);
  await p.click('[data-spcam=back]');
  await p.waitForFunction(() => document.querySelector('#spVideo')?.videoWidth > 0 && !/Starting/.test(document.querySelector('#spCamMsg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  check('camera starts and the guide is drawn', await p.evaluate(() => { const v = document.querySelector('#spVideo'); return v.videoWidth > 0 && !!document.querySelector('#spCam .sp-guide line'); }));
  check('one live instruction, no checklist', !(await p.$('#spChecks')) && (await p.textContent('#spCamMsg')).length > 5, await p.textContent('#spCamMsg')); // 19 Dec 2026
  await p.locator('#spCapture').scrollIntoViewIfNeeded(); await shotEl(p, '#spCapture', '2-camera-guide.png');
  await p.evaluate(() => { document.querySelector('#spTimer').checked = false; document.querySelector('#spAuto').checked = false; });
  await p.click('#spSnap'); await p.waitForTimeout(1500);
  check('camera photo goes to the check step', await p.evaluate(() => !document.querySelector('#spReview').hidden));
  await p.click('[data-spretake]'); await p.waitForTimeout(200);

  // A blurred photo is refused.
  await upload(p, await photo(p, { blur: 8 }), 'blurred.png');
  check('blurred photo: one reason and Retake, nothing else', await p.evaluate(() => /Blurred/.test(document.querySelector('#spPoor')?.textContent || '') && !!document.querySelector('#spRetake') && !document.querySelector('[data-spsave]') && !document.querySelector('#spReadout') && !document.querySelector('#spNow'))); // 19 Dec 2026
  await p.locator('#spReview').scrollIntoViewIfNeeded(); await shotEl(p, '#spReview', '3-blurred-refused.png');

  // A good photo: estimates, labelled as photo estimates.
  await upload(p, await photo(p, { part: 0.06 }), 'parting-dec.png');
  const est = await p.textContent('#spReview');
  // 19 Dec 2026: no density-like numbers (scalp showing, parting width) and no redness reading; words and limits only.
  check('good photo: not saved yet, with Save, Discard and Retake', /not saved yet/.test(est) && await p.isVisible('[data-spsave]') && await p.isVisible('[data-spdiscard]'), est.slice(0, 200));
  check('good photo: no scalp-showing, parting-width or redness numbers', !/Scalp showing|Parting width|Redness/.test(est), est.slice(0, 400));
  check('says what a photo cannot tell (density, loss, regrowth; lint, residue, glare)', /density, loss or regrowth/.test(est) && /lint/.test(est) && /glare/.test(est));
  check('no shampoo or medicated care from the photo', !/shampoo|zinc|selenium|ketoconazole|medicated/i.test(await p.textContent('#spReadout') + await p.textContent('#spFirst').catch(() => '')));
  await p.fill('#spWash', '2'); await p.click('[data-sprate=itch]');
  await p.locator('#spReview').scrollIntoViewIfNeeded(); await shotEl(p, '#spReview', '4-photo-estimates.png');
  await p.click('[data-spsave]'); await p.waitForFunction(() => document.querySelector('[data-spview].on')?.dataset.spview === 'crown' && document.querySelector('#spDue'), null, { timeout: 15000 }).catch(() => {});
  check('after saving it moves on to the next photo due', await p.evaluate(() => document.querySelector('[data-spview].on')?.dataset.spview === 'crown') && /Due now: crown, front, left temple, right temple\./.test(await p.textContent('#spDue')), await p.textContent('#spDue'));
  await p.click('[data-spview=parting]'); await p.waitForTimeout(400);
  const s1 = await p.evaluate(() => window.__shred.S.beauty.hair.scalp.scans);
  check('saved: one scan with light, sharpness, wash day, rating', s1.length === 1 && s1[0].view === 'parting' && !!s1[0].light && s1[0].wash === 2 && s1[0].ratings.itch === true, JSON.stringify(s1));
  check('picture kept in this phone\'s storage, not in the app data', await p.evaluate(async id => { const d = await new Promise(r => { const q = indexedDB.open('shred_scalp', 1); q.onsuccess = () => r(q.result); }); const v = await new Promise(r => { const q = d.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => r(q.result); }); d.close(); return v instanceof Blob && !JSON.stringify(window.__shred.S).includes('data:image'); }, s1[0].id));
  check('one photo: compare asks for a second', /After two photos/.test(await p.textContent('#spCompare')));

  // Pretend the first photo was 3 months ago, then take a wider-parting photo now.
  await p.evaluate(D => { window.__shred.S.beauty.hair.scalp.scans[0].at -= 91 * D; }, DAY);
  await upload(p, await photo(p, { part: 0.14, seed: 9 }), 'parting-mar.png');
  await p.fill('#spWash', '2'); await p.click('[data-spsave]'); await p.waitForTimeout(900);
  await p.click('[data-spview=parting]'); await p.waitForTimeout(500);
  check('ghost of the last photo shown over the camera', await p.evaluate(() => !!document.querySelector('#spGhost')));
  const cmpText = await p.textContent('#spCompare');
  check('compare: slider with both dates', await p.evaluate(() => !!document.querySelector('#spSlide') && !!document.querySelector('#spRange') && document.querySelectorAll('#spSlide .sp-tag').length === 2));
  check('compare: same light and wash day → fair to compare', /fair to compare/.test(cmpText), cmpText.slice(0, 300));
  check('compare: no parting-width or scalp-showing change lines (no density claims)', !/Parting width|Scalp showing/.test(cmpText), cmpText); // 19 Dec 2026: deliberate removal
  await p.fill('#spRange', '70'); await p.dispatchEvent('#spRange', 'input'); await p.waitForTimeout(100);
  check('slider moves the earlier photo', await p.evaluate(() => /inset\(0px 30%|inset\(0 30%/.test(document.querySelector('#spTop').style.clipPath)), await p.evaluate(() => document.querySelector('#spTop').style.clipPath));
  await p.locator('#spCompare').scrollIntoViewIfNeeded(); await shotEl(p, '#spCompare', '5-compare-slider.png');
  await p.click('[data-spmode=side]'); await p.waitForTimeout(400);
  check('side by side view', await p.evaluate(() => document.querySelectorAll('#spSide img').length === 2));
  await shotEl(p, '#spCompare', '6-compare-side-by-side.png');

  // Different wash day → warned as not comparable.
  await upload(p, await photo(p, { part: 0.14, seed: 11 }), 'parting-wash.png');
  await p.fill('#spWash', '6'); await p.click('[data-spsave]'); await p.waitForTimeout(900);
  await p.click('[data-spview=parting]'); await p.waitForTimeout(500);
  check('different wash day: warned, not "fair to compare"', /Different wash days/.test(await p.textContent('#spCompare')));

  // Taken by itself: a still, sharp, well-lit camera picture is photographed without a tap.
  await p.click('[data-spview=templeL]'); await p.waitForTimeout(400);
  const still = await photo(p, { part: 0.02, seed: 21 });
  await p.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d');
    let n = 0; const draw = () => { g.drawImage(img, 0, 0, 600, 800); g.fillStyle = `rgba(${n++ % 2 ? 255 : 0},128,0,0.02)`; g.fillRect(0, 0, 600, 800); }; draw(); setInterval(draw, 100); // 19 Dec 2026: a faint change per frame like real sensor noise; byte-identical frames now count as a frozen camera
    navigator.mediaDevices.getUserMedia = async () => c.captureStream(10);
  }, still);
  await p.click('[data-spcam=back]');
  const auto = await p.waitForFunction(() => !document.querySelector('#spReview').hidden, null, { timeout: 15000 }).then(() => true, () => false);
  check('still camera: photo taken by itself, no tap', auto, await p.textContent('#spCamMsg').catch(() => ''));
  check('the automatic photo passed the checks', await p.evaluate(() => !document.querySelector('#spPoor') && !!document.querySelector('[data-spsave]')));
  await p.click('[data-spretake]'); await p.waitForTimeout(200);

  // Red flag → doctor card here and on the Hair page.
  await p.click('[data-spview=crown]'); await p.waitForTimeout(400);
  await upload(p, await photo(p, { part: 0.02, seed: 5 }), 'crown.png');
  // 19 Dec 2026 (journey brief, additional paths): the doctor line shows as soon as the box is ticked, before any
  // save; and changing the hair-against-scalp answer keeps the unsaved answers.
  await p.fill('#spWash', '3');
  await p.check('[data-spflag=patches]'); await p.waitForTimeout(200);
  check('red flag ticked: the doctor line shows at once, before Save', await p.isVisible('#spDoctorNow') && /Bald patches or spots/.test(await p.textContent('#spDoctorNow')));
  check('red flag ticked: it is in the hair profile without saving the photo', await p.evaluate(() => [].concat(window.__shred.S.beauty.hair.profile?.other || []).includes('patches')));
  await p.click('[data-sptonenow=lighter]'); await p.waitForTimeout(400);
  check('tone change keeps the unsaved answers (wash days and the ticked flag)', await p.inputValue('#spWash') === '3' && await p.isChecked('[data-spflag=patches]') && await p.isVisible('#spDoctorNow'));
  await p.click('[data-sptonenow=darker]'); await p.waitForTimeout(400);
  await p.click('[data-spsave]'); await p.waitForTimeout(900);
  check('red flag: doctor card shown with the hair doctor line', await p.evaluate(() => !document.querySelector('#spFlags').hidden && /Bald patches or spots/.test(document.querySelector('#spFlags').textContent) && /dermatologist/.test(document.querySelector('#spFlags').textContent)));
  await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, '7-red-flag-doctor.png');
  await p.click('[data-sphair]'); await p.waitForTimeout(700);
  check('red flag also on the Hair page doctor card', await p.evaluate(() => !document.querySelector('#hrFlags').hidden && !!document.querySelector('#hrFlags [data-flag=patches]')));

  // Delete all.
  // Never merge an older readable reading into a newer unreadable scan (19 Dec 2026).
  await p.evaluate(() => { const sc = window.__shred.S.beauty.hair.scalp.scans; sc.push({ id: 'old1', view: 'crown', at: Date.now() - 40 * 864e5, rv: 4, skin: { flakes: 5, shine: 8 }, skinWhy: null, measures: {}, ratings: {}, flags: [] }, { id: 'new1', view: 'crown', at: Date.now(), rv: 4, skin: null, skinWhy: 'far', measures: {}, ratings: {}, flags: [] }); });
  await p.click('#hrCheck .sc-links [data-hrscalp]'); await p.waitForTimeout(600);
  { const rp = await p.textContent('#spResultPlan'); check('newest scan unreadable: says so, and shows nothing from the older scan', /close-up/i.test(rp) && !/Many visible|A few visible/.test(rp), rp.slice(0, 300)); }
  await p.click('[data-spwipe]'); await p.waitForTimeout(600);
  check('delete all: no scans and storage empty', await p.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('shred_scalp', 1); q.onsuccess = () => r(q.result); }); const n = await new Promise(r => { const q = d.transaction('photos').objectStore('photos').count(); q.onsuccess = () => r(q.result); }); d.close(); return n === 0 && window.__shred.S.beauty.hair.scalp.scans.length === 0; }));
  const all = await p.textContent('#scalp');
  check('no banned words on screen', !/\b(diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|accurate|validated)\b/i.test(all), (all.match(/\b(diagnos\w*|treat\w*|cure[sd]?|accurate|validated)\b/ig) || []).join());
  check('no page errors', !errs.length, errs.join(' | '));
  await c.close(); await b.close();
  console.log(`scalp-ui: ${count - fails} of ${count} passed`); process.exit(fails ? 1 : 0);
})();
