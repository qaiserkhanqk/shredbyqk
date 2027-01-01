// One Scan in a browser (31 Dec 2026): the real screens and modules on a light page. Face and hair are the drawings of
// tests/live-scanners-ui.cjs (no real person); the standing person is a set of made-up joint points, so this checks the
// flow, not the reading. Run: node tests/onescan-ui.cjs   (SHOTS=folder saves pictures)
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0, n = 0; const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + String(d).slice(0, 400) : ''}`); };
const section = id => { const ix = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), i = ix.indexOf(`<section class="screen" id="${id}"`); return ix.slice(i, ix.indexOf('</section>', i) + 10); };
const PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/css/styles.css"><body><main>${['skincheck', 'skinroutine', 'scalp', 'onescan'].map(section).join('')}</main><script type="module">
import * as N from '/js/nutrition.js'; import * as SK from '/js/skincheck-ui.js'; import * as RU from '/js/skinroutine-ui.js'; import * as SP from '/js/scalp-ui.js'; import * as SF from '/js/skinface.js'; import * as DF from '/tests/fixtures/drawnface.mjs'; import * as DS from '/tests/fixtures/drawnscalp.mjs';
import * as OU from '/js/onescan-ui.js'; import * as BS from '/js/bodyscan.js';
window.said = []; speechSynthesis.speak = u => said.push(u.text);
window.S = { ownerUid: 'one', profile: { age: 30, ageBand: '18+' }, prefs: {}, beauty: { skin: {}, hair: { profile: {} } } };
window.cam = { kind: 'ok', tone: 'medium', tracks: [] };
SF.useLandmarker(async () => (cam.kind === 'noface' ? null : DF.landmarks(480, 640, cam.at || {})));
const NAMES = { Hairline: 'front', Parting: 'parting', Crown: 'crown', 'Left temple': 'templeL', 'Right temple': 'templeR' };
const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
md.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 480; c.height = 640; const g = c.getContext('2d', { willReadFrequently: true }), k = cam.kind, fr = {}, scalp = !document.querySelector('#slCam').hidden, stand = !document.querySelector('#osCam').hidden; cam.opened = [...(cam.opened || []), scalp ? 'hair' : stand ? 'stand' : 'face']; cam.most = Math.max(cam.most || 0, 1 + cam.tracks.filter(t => t.readyState === 'live').length);
  if (k === 'deny') throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
  if (scalp) for (const v of Object.values(NAMES)) { fr[v] = []; for (let i = 0; i < 3; i++) { DS.draw(g, 480, 640, v, { dx: i - 1 }); if (k === 'dark') { g.fillStyle = 'rgba(0,0,0,.9)'; g.fillRect(0, 0, 480, 640); } DF.noise(g, 480, 640, 1.2); fr[v].push([{}, await createImageBitmap(c)]); } }
  else { fr.face = []; for (let i = 0; i < 6; i++) { const at = k === 'moving' ? { dx: i % 2 ? 26 : -26 } : { dx: Math.sin(i) * 2, dy: Math.cos(i) * 1.5 }; DF.draw(g, 480, 640, { skin: DF.TONES[cam.tone], ...at, light: k === 'dark' ? [.12, .12, .12] : k === 'green' ? [.6, 1.1, .6] : [1, 1, 1] }); if (stand && k === 'dark') { g.fillStyle = 'rgba(0,0,0,.92)'; g.fillRect(0, 0, 480, 640); } DF.noise(g, 480, 640); fr.face.push([at, await createImageBitmap(c)]); } }
  let i = 0; const go = () => { const f = fr[scalp ? NAMES[document.querySelector('#slDots .now')?.textContent] || 'front' : 'face'], x = f[i++ % f.length]; cam.at = x[0]; g.drawImage(x[1], 0, 0); }; clearInterval(cam.timer); go(); cam.timer = setInterval(go, 120); // one camera at a time: an old one must not move the new one's face points
 
  const s = c.captureStream(10); s.getTracks().forEach(t => cam.tracks.push(t)); return s; };
const body = side => { const l = Array.from({ length: 33 }, () => ({ x: .5, y: .15, z: 0, visibility: .95 })); for (const [i, y, wide] of [[11, .25, .095], [13, .37, .11], [15, .48, .11], [23, .5, .06], [25, .69, .06], [27, .88, .06], [29, .9, .06], [31, .92, .07]]) for (const k of [0, 1]) l[i + k] = { x: side ? .5 + (i === 31 ? .06 : 0) : .5 + (k ? -wide : wide), y: i === 11 && !k && !side ? y + .04 : y, z: 0, visibility: side && k ? .3 : .95 }; return l; };
const now = () => (cam.body === 'none' ? [] : [body(cam.body !== 'stuck' && document.querySelector('#osDots .now')?.textContent === 'Side')]);
// The person's outline that goes with those points: a plain standing shape. It is what the blue lines are laid inside.
const shape = side => { const w = 120, h = 160, d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.abs((x + .5) / w - .5), v = (y + .5) / h; d[y * w + x] = Math.hypot(u, (v - .15) * 1.3) < .07 || (v > .2 && v < .26 && u < .05) || (v >= .25 && v < .52 && u < (side ? .07 : .12)) || (v >= .5 && v < .93 && u < .09 && (side || u > .02)) ? 1 : 0; } return d; };
window.masksOpen = 0; window.__qkFakePose = { detectForVideo: () => { const l = now(), j = Math.sin(performance.now() / 90) * .0008; masksOpen++; return { landmarks: l.map(b => b.map(q => ({ ...q, x: q.x + j, y: q.y + j }))), worldLandmarks: l.map(b => b.map(q => ({ x: (q.x + j - .5) * 480 * .0034, y: (q.y + j - .5) * 640 * .0034, z: 0 }))), segmentationMasks: cam.noMask ? undefined : [{ width: 120, height: 160, getAsFloat32Array: () => { if (cam.badMask) throw new Error('no outline'); return shape(document.querySelector('#osDots .now')?.textContent === 'Side'); }, close() { masksOpen--; } }] }; } };
window.blue = () => { const c = document.querySelector('#osFx'), d = c.width ? c.getContext('2d').getImageData(0, 0, c.width, c.height).data : []; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i + 2] > d[i] + 40) n++; return n; };
const X = { S, N, gate: () => null, persist() { window.saves = (window.saves || 0) + 1; }, toast: m => { window.toastText = m; }, go: id => open_(id) };
SK.initSkinCheck(X); RU.initSkinRoutine(X); SP.initScalp(X);
window.posture = []; OU.initOneScan({ S, on: () => cam.off !== true, hairOn: () => true, face: async () => SK, hair: async () => SP, body: async () => BS, savePosture: (f, sd) => posture.push([f, sd]), readFrames: async c => ({ w: c[0].width, h: c[0].height, lms: now()[0] || null, mask: null }), say: t => said.push(t), hush() {}, toast: X.toast });
const draw = { onescan: () => OU.renderOneScan(), skincheck: () => SK.renderSkinCheck(), skinroutine: () => RU.renderSkinRoutine(), scalp: () => SP.renderScalp() };
window.open_ = async id => { if (id !== 'onescan') OU.leaveOneScan(); if (id !== 'skincheck') SK.leaveSkinCheck(); if (id !== 'scalp') SP.leaveScalp(); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); await draw[id]?.(); };
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) open_(g.dataset.go); });
window.ready = 1; </script>`;

(async () => {
  const b = await launch(), errs = [], out = [];
  const make = async () => { const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route(u => u.hostname !== 'shred.local' && !/^(data|blob):/.test(u.href), r => { out.push(r.request().url()); return r.abort(); });
    await c.route('https://shred.local/**', r => { const p = new URL(r.request().url()).pathname; if (p === '/') return r.fulfill({ status: 200, body: PAGE, headers: { 'content-type': 'text/html' } }); const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
    return { c, p, tap: s => p.evaluate(q => { const e = document.querySelector(q); if (!e) throw new Error('not there to tap: ' + q); e.click(); }, s), wait: (f, a, t = 90000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false) }; };
  const live = p => p.evaluate(() => cam.tracks.filter(t => t.readyState === 'live').length), rows = p => p.evaluate(() => [...document.querySelectorAll('#osResult [data-part]')].map(e => e.dataset.part + ':' + e.innerText.replace(/\s+/g, ' ')).join(' | ')), saved = p => p.evaluate(() => [posture.length, (S.skinCheck?.checks || []).length, (S.beauty.hair.scalp?.scans || []).length].join());
  const result = () => !document.querySelector('#osResult').hidden, shot = (p, name) => (process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }) : null);
  const home = p => p.evaluate(() => !!document.querySelector('#skincheck #scCam') && !!document.querySelector('#scalp #slCam') && !document.querySelector('#osHost').children.length);
  // Scenes run one after another in one browser: this Mac has 8 GB.
  try {
    { const { c, p, tap, wait } = await make(); await p.evaluate(() => { S.beauty.hair.scalp = { setup: { who: 'alone', tone: 'darker' }, scans: [] }; }); await p.evaluate(() => open_('onescan'));
      check('one button to start', await p.isVisible('#osStart') && (await p.$$('#onescan .cta')).length === 1); await shot(p, '1-start');
      await tap('#osStart'); check('standing scan opens full screen', await wait(() => { const r = document.querySelector('#osCam').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; }));
      check('blue lines on the body while it looks', await wait(() => blue() > 2000)); check('and the bones under them, labelled as a drawing', await wait(() => document.querySelector('#liveAnatomy')?.style.visibility === 'visible' && /Illustrative anatomy/.test(document.querySelector('#liveAnatLabel:not([hidden])')?.textContent || ''), null, 20000));
      check('the lines are flipped like the picture', await p.evaluate(() => ['#osVideo', '#osFx', '#liveAnatomy'].map(q => document.querySelector(q)).filter(Boolean).every(e => getComputedStyle(e).transform.startsWith('matrix(-1') && getComputedStyle(e).objectFit === 'cover')));
      check('one instruction at a time, no body-layer button', await p.evaluate(() => !document.querySelector('#liveLayerBtn') && document.querySelectorAll('#osCam [role=status]').length === 1)); await shot(p, '1b-front');
      check('front view read, then asked to turn', await wait(() => document.querySelector('#osDots .done')?.textContent === 'Front')); await shot(p, '2-side');
      check('hands over to the face scan by itself', await wait(() => !!document.querySelector('#osHost #scCam:not([hidden])'))); await shot(p, '3-face');
      check('then to the hair scan, two stops', await wait(() => !!document.querySelector('#osHost #slCam:not([hidden])')) && await p.evaluate(() => document.querySelectorAll('#slDots span').length === 2)); await shot(p, '4-hair');
      check('the standing look is gone once that part ends', await p.evaluate(() => !document.querySelector('#liveAnatomy') && !document.querySelector('#liveAnatLabel') && blue() === 0 && masksOpen === 0));
      check('one result with three parts ready', await wait(result) && /stand:Posture Ready \| face:Face Ready \| hair:Hair Ready/.test(await rows(p)), await rows(p)); await shot(p, '5-result');
      check('one camera at a time, all off at the result', await live(p) === 0 && await p.evaluate(() => cam.most === 1 && cam.opened.join() === 'stand,face,hair'), JSON.stringify(await p.evaluate(() => [cam.most, cam.opened])));
      check('nothing saved before Save', await saved(p) === '0,0,0', await saved(p));
      check('the cameras are back on their own pages', await home(p));
      await tap('#osSave'); await p.evaluate(() => document.querySelector('#osSave')?.click()); check('one Save puts each result in its own record, once', await wait(() => /Saved/.test(window.toastText || '')) && /^1,1,[12]$/.test(await saved(p)), await saved(p)); await shot(p, '6-saved');
      check('left stays left through the front camera', await p.evaluate(() => posture[0][0].findings.some(f => /left side lower/.test(f.title))));
      check('no face photo kept without the tick', await p.evaluate(() => !S.skinCheck.checks[0].photo && !JSON.stringify(S).includes('data:image')));
      await tap('[data-go=skincheck]'); check('the skin page still scans on its own', await p.evaluate(() => { document.querySelector('#scStart, [data-sc=front]').click(); return true; }) && await wait(() => !document.querySelector('#skincheck #scCam').hidden)); await p.evaluate(() => open_('scalp')); await c.close(); }
    { // the look never decides anything: same reading with lines, without an outline, and with one that breaks
      const got = []; for (const k of ['', 'noMask', 'badMask']) { const { c, p, tap, wait } = await make(); await p.evaluate(q => { S.beauty.hair.scalp = { setup: { who: 'alone', tone: 'darker' }, scans: [] }; if (q) cam[q] = true; }, k); await p.evaluate(() => open_('onescan')); await tap('#osStart');
        if (!k) { await wait(() => blue() > 2000); await p.evaluate(() => { cam.body = 'none'; }); check('nobody in the picture: the lines go', await wait(() => blue() === 0, null, 5000)); await p.evaluate(() => { cam.body = null; }); check('and come back with the person', await wait(() => blue() > 2000, null, 8000)); }
        await wait(() => !!document.querySelector('#osHost #scCam:not([hidden])')); await p.evaluate(() => document.querySelector('#osHost [data-sc=stop]')?.click()); await wait(result); await tap('#osSave'); await wait(() => posture.length === 1); got.push(await p.evaluate(() => JSON.stringify(posture[0]))); await c.close(); }
      check('the posture reading is the same with and without the lines', got[0].length > 50 && got.every(g => g === got[0]), got.map(g => g.length).join()); }
    { const { c, p, tap, wait } = await make(); await p.evaluate(() => { S.beauty.hair.scalp = { setup: { who: 'alone', tone: 'darker' }, scans: [] }; cam.kind = 'dark'; }); await p.evaluate(() => open_('onescan')); await tap('#osStart');
      check('too dark to stand: told to turn on a light, no reading taken', await wait(() => document.querySelector('#osSay').textContent === 'Turn on a light') && await p.evaluate(() => !document.querySelector('#osDots .done')));
      await p.evaluate(() => { cam.kind = 'ok'; }); await tap('#osCam [data-os=close]'); check('closing stops everything and offers each part', await wait(result) && await live(p) === 0 && await p.evaluate(() => document.querySelectorAll('[data-os=again]').length === 3 && !document.querySelector('#osSave')), await rows(p));
      await tap('[data-os=again][data-id=face]'); check('one part runs alone', await wait(() => /face:Face Ready/.test([...document.querySelectorAll('#osResult [data-part]')].map(e => e.dataset.part + ':' + e.innerText.replace(/\s+/g, ' ')).join('|')) && !document.querySelector('#osResult').hidden) && await p.evaluate(() => cam.opened.join() === 'stand,face'), await rows(p));
      await p.evaluate(() => open_('skinroutine')); check('leaving without Save keeps nothing', await saved(p) === '0,0,0' && await p.evaluate(() => !document.querySelector('#osResult').innerHTML) && await home(p));
      await p.evaluate(() => open_('onescan')); await tap('#osStart'); await wait(() => cam.tracks.some(t => t.readyState === 'live')); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      check('app sent to the background: camera off, no other camera opens', await wait(result, null, 15000) && await live(p) === 0 && await p.evaluate(() => cam.opened.join() === 'stand,face,stand'), JSON.stringify(await p.evaluate(() => cam.opened)));
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); cam.kind = 'deny'; }); await tap('[data-os=again][data-id=stand]'); check('no camera: says so', await wait(() => /Allow camera/.test(document.querySelector('#osResult').textContent)));
      await p.evaluate(async () => { await open_('skinroutine'); S.profile.age = 16; S.profile.ageBand = 'under18'; await open_('onescan'); }); check('under 18: no scan', !(await p.$('#osStart')) && await p.isVisible('#osOff')); await c.close(); }
    check('nothing was sent anywhere', !out.length, out.join(' ')); check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran to the end', false, e.message); } finally { await b.close(); }
  console.log(`onescan-ui: ${n - fails} of ${n} passed`); process.exit(fails ? 1 : 0);
})();
