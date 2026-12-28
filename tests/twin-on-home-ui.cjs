// The member's twin on Home in a real browser at phone size (QK, 27 Dec 2026). Made-up members and a drawn face only.
// Order of the rings, what lights up, hold first, the face stays on the phone and is deleted, and every fallback.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, n = 0; const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + String(detail).slice(0, 500) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), away = [], asked = []; let noBody = false;
  const open = async (o = {}, init = null) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', ...o });
    // 28 Dec 2026: a 3D canvas is empty again once its picture is on the screen, so a later read saw nothing. Here, and only here, it keeps the picture.
    await c.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, a) { return g.call(this, k, /webgl/.test(k) ? { ...a, preserveDrawingBuffer: true } : a); }; }); if (init) await c.addInitScript(init);
    await c.route('**/*', r => { const q = r.request(), x = new URL(q.url()); if (x.origin !== 'https://shred.local') { away.push([x.host, q.postData() || '']); return r.abort(); } asked.push([q.method(), x.pathname, q.postData() || '']); if (noBody && /twin\/human\.bin/.test(x.pathname)) return r.fulfill({ status: 404, body: '' });
      const f = path.join(ROOT, x.pathname === '/' ? '/index.html' : x.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.setDefaultTimeout(60000); await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred?.tab); await p.waitForTimeout(800); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); } return { c, p }; };
  const home = (p, prof = {}, rest = {}) => p.evaluate(([prof, rest]) => { const S = window.__shred.S; Object.assign(S.profile, { pain: [], healthFlags: [], limitation: null }, prof); Object.assign(S, rest); window.__shred.tab('train'); window.__shred.tab('today'); }, [prof, rest]);
  const live = p => p.waitForFunction(() => document.querySelector('#twinStage')?.dataset.live === '1', null, { timeout: 60000 }).then(() => true, () => false);
  const tags = p => p.evaluate(() => [...document.querySelectorAll('.tw-tag')].map(x => x.dataset.tw3));

  // a made-up face: a drawn picture and face points taken from the plain body, so no real person is ever used
  const made = p => p.evaluate(async () => { const F = await import('/js/twin-face.js'), T = await import('/js/twin-body.js'), body = T.parseBody(await (await fetch('/models/twin/person.bin')).arrayBuffer()), m = F.meshPoints(T.pointsFor(body, T.shapeFor(body, {})).pos), SF = await import('/js/skinface.js');
    const lm = Array.from({ length: 478 }, () => ({ x: .5, y: .5, z: 0 })), y0 = m.get(152)[1]; for (const [i, q] of m) lm[i] = { x: .5 + q[0] * 3.6, y: .82 - (q[1] - y0) * 2.5, z: 0 }; window.__lm = lm; SF.useLandmarker(async () => window.__face === false ? null : lm); });
  /** A member who already has a twin: a flat made-up face kept on the phone. */
  const keep = async p => { await p.evaluate(async () => { const F = await import('/js/twin-face.js'), T = await import('/js/twin-body.js'), body = T.parseBody(await (await fetch('/models/twin/person.bin')).arrayBuffer()), m = F.meshPoints(T.pointsFor(body, T.shapeFor(body, {})).pos), at = {}, y0 = m.get(152)[1]; for (const [i, q] of m) at[i] = [.5 + q[0] * 3.6, .82 - (q[1] - y0) * 2.5]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c89682'; g.fillRect(0, 0, 64, 64); const picture = await new Promise(ok => c.toBlob(ok)); await (await import('/js/twin-store.js')).saveFace(window.__shred.S.ownerUid || 'local', { picture, at, look: {}, saved: 1 }); }); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred?.tab); /* 28 Dec 2026: the app reads the saved face when it opens */ };
  /** How much of the twin's page is drawn red. */
  const red = p => p.evaluate(() => { const c = document.querySelector('.tw-big canvas:not(.tw-back)'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const g = k.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, k.width, k.height).data; let l = 0, r = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i] > 150 && d[i] > d[i + 1] * 1.8 && d[i] > d[i + 2] * 1.8) (i / 4) % k.width < k.width / 2 ? l++ : r++; return { l, r }; });

  let { c, p } = await open(); await home(p, { sex: 'male', age: 35, heightCm: 178, weightKg: 80 });
  check('the outline is there at once', await p.locator('.tw-outline').count() === 1);
  // 27 Dec 2026, deliberate change (QK: "a random person won't serve the purpose"): no 3D person until the member's own photo is on it.
  await p.waitForSelector('#twinAdd:not([hidden])'); check('no photo yet: an outline and "Add my photo", never a stranger', await p.locator('#twinStage canvas').count() === 0 && await p.locator('.tw-outline').isVisible());
  const names = await p.evaluate(() => [...document.querySelectorAll('.hs-metric .hs-name')].map(x => x.childNodes[0].textContent));
  check('rings: the daily four first, then the four long-term ones, none lost', names.slice(0, 4).join() === 'Nutrition,Workout,Sleep,Recovery' && names.length === 8 && new Set(names).size === 8, names.join());
  check('the twin is above today\'s one decision', await p.evaluate(() => { const t = document.querySelector('#twinHome'), d = document.querySelector('#todayCard'); return !!(t.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  check('Home has not grown: 147 words or fewer', await p.evaluate(() => document.querySelector('#today').innerText.split(/\s+/).filter(Boolean).length) <= 147);
  check('no line about likeness on Home', !(await p.evaluate(() => document.querySelector('#today').innerText)).includes('likeness'));
  check('nothing is lit for a new member', (await tags(p)).length === 0);
  await home(p, { pain: ['knee'], healthFlags: ['ibs'] }); check('a sore knee and IBS are lit', (await tags(p)).join() === 'knee,digestion', await tags(p));
  check('each tag has a name, an icon and a 44 px target', await p.evaluate(() => [...document.querySelectorAll('.tw-tag')].every(x => x.querySelector('svg') && x.innerText.trim() && x.getBoundingClientRect().width >= 44 && x.getBoundingClientRect().height >= 44)));
  check('nothing sideways off the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.evaluate(() => document.querySelector('[data-tw3="knee"]').click()); check('a tag opens its own page', await p.evaluate(() => document.querySelector('#rehab').classList.contains('on')));

  // the twin's page and the face
  await p.evaluate(() => window.__shred.tab('today')); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('#twinSheet');
  let text = await p.innerText('#twinSheet'); check('the page says it is a likeness and what is not checked', /A likeness, not a scan/.test(text) && /Not checked yet:/.test(text)); check('no blunt words', !/\b(fat|obese|ugly|ideal|not working)\b/i.test(text));
  await made(p);
  const drawn = Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#c89682'; g.fillRect(0, 0, 600, 800); g.fillStyle = '#643c32'; g.fillRect(180, 250, 80, 14); g.fillRect(340, 250, 80, 14); g.fillStyle = '#aa5050'; g.fillRect(230, 520, 140, 30); return c.toDataURL('image/png'); })).split(',')[1], 'base64');
  const rows = () => p.evaluate(async () => { const s = await import('/js/twin-store.js'), f = await s.readFace(window.__shred.S.ownerUid || 'local'); return f ? { keys: Object.keys(f).sort().join(), size: f.picture.size } : null; });
  await p.evaluate(() => { window.__face = false; }); await p.setInputFiles('#twFile', { name: 'a.png', mimeType: 'image/png', buffer: drawn }); await p.waitForFunction(() => /No face found/.test(document.querySelector('#twFaceNote')?.textContent)); check('no face: it says so and keeps nothing', await rows() === null);
  const before = asked.length; await p.evaluate(() => { window.__face = true; }); await p.setInputFiles('#twFile', { name: 'a.png', mimeType: 'image/png', buffer: drawn }); await p.waitForSelector('[data-tws="#del"]', { timeout: 90000 });
  check('with the photo, the 3D twin stands on Home', await live(p) && await p.evaluate(() => document.querySelector('#twinAdd').hidden));
  check('the eight scores are on the twin\'s page', await p.locator('[data-twscore]').count() === 8);
  const r = await rows(); check('only the small face picture is kept, not the photo', r?.keys === 'at,look,picture,saved', JSON.stringify(r));
  check('nothing was sent while making it', asked.slice(before).every(([m, , d]) => m === 'GET' && !d), JSON.stringify(asked.slice(before))); check('the face is not in the saved app data', await p.evaluate(() => !/"picture"|data:image|"look"/.test(JSON.stringify(window.__shred.S)) && !/twin[^,]*picture/.test(localStorage.getItem('shred_qk_v1') || '')));
  await p.evaluate(() => document.querySelector('[data-tws="#why"]').click()); check('"Why today?" opens from the twin', await p.locator('#twWhy').count() === 1);
  await p.keyboard.press('Escape');

  // then and now: the drawn body follows the saved weights, seen from one angle
  const D = 864e5, at = Date.now(); await home(p, { sex: 'male', age: 40, heightCm: 178, weightKg: 82 }, { food: { weights: [{ at: at - 150 * D, kg: 118 }, { at: at - 1e6, kg: 82 }] }, scans: [] }); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForFunction(() => document.querySelector('#twTime')?.oninput);
  const area = v => p.evaluate(async v => { const t = document.querySelector('#twTime'), c = document.querySelector('.tw-big canvas:not(.tw-back)'), k = document.createElement('canvas'); t.value = v; t.dispatchEvent(new Event('input')); await new Promise(ok => setTimeout(ok, 2500)); /* the shape is worked out in steps since 27 Dec 2026 */ k.width = c.width; k.height = c.height; const g = k.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++; return n; }, v);
  const nowA = await area(1), thenA = await area(0); check('the slider draws the earlier, heavier body larger', nowA > 1000 && thenA > nowA * 1.06, `${thenA} / ${nowA}`); await p.keyboard.press('Escape');

  // the digital human (27 Dec 2026): red on the injured muscle itself, one side when a side is known
  await home(p, { pain: ['hamstring'] }, { food: { weights: [] }, prefs: {} }); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('[data-twview="back"]'); await p.waitForTimeout(3000); const look = async v => { await p.evaluate(v => document.querySelector(`[data-twview="${v}"]`).click(), v); await p.waitForTimeout(1500); return red(p); };
  const both = await look('back'); check('an injured hamstring is red, on both legs while no side is known', both.l > 200 && both.r > 200, JSON.stringify(both)); check('the page asks which side', await p.locator('[data-twside="hamstring"]').count() === 3);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/tw-hamstring.png` });
  await p.evaluate(() => document.querySelector('[data-twside][data-side="L"]').click()); await p.waitForTimeout(3000); const left = await look('back'); check('"Left" leaves only the left one red (on the left, seen from behind)', left.l > 200 && left.r < left.l * 0.05, JSON.stringify(left));
  await p.evaluate(() => document.querySelector('[data-tws="#hurt"]').click()); await p.waitForTimeout(1500); check('"Something hurts" shows the list the workouts read', await p.evaluate(() => { const r = document.querySelector('#painChips').getBoundingClientRect(); return document.querySelector('#progress').classList.contains('on') && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }));
  await home(p, { pain: [] }); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('[data-twview="back"]'); await p.waitForTimeout(3000); const none = await look('back'), seen = await p.evaluate(() => { const c = document.querySelector('.tw-big canvas:not(.tw-back)'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const g = k.getContext('2d'); g.drawImage(c, 0, 0); return g.getImageData(0, 0, k.width, k.height).data.filter((v, i) => i % 4 === 3 && v > 128).length; }); check('nothing injured, nothing red, and the body is drawn', none.l + none.r < 20 && seen > 1000, JSON.stringify({ ...none, seen })); await p.keyboard.press('Escape');
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred?.tab); await home(p, {}); check('the saved face comes back after the app is reopened', await live(p));

  // moved after the slider on 27 Dec 2026: the slider needs the member's own twin
  await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('[data-tws="#del"]'); await p.evaluate(() => document.querySelector('[data-tws="#del"]').click()); await p.waitForFunction(() => !document.querySelector('[data-tws="#del"]') && document.querySelector('#twFile')); check('Delete removes the face', await rows() === null);
  await p.waitForSelector('#twinAdd:not([hidden])', { state: 'attached' }); check('and the 3D person with it', await p.locator('#twinStage canvas').count() === 0); await p.keyboard.press('Escape');

  // a hold comes first; a neutral body for under-18s
  await home(p, {}, { lg: { urgentSymptom: true } }); const held = await p.evaluate(() => document.querySelector('#today').dataset.restricted);
  if (held === '1') check('on a hold, the action is above the twin', await p.evaluate(() => !!(document.querySelector('#todayCard').compareDocumentPosition(document.querySelector('#twinHome')) & Node.DOCUMENT_POSITION_FOLLOWING))); else check('on a hold, the action is above the twin', false, 'the fixture did not make a hold');
  await home(p, { age: 15, ageBand: 'under18' }, { lg: {} }); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('#twinSheet'); check('under 18: no photo is asked for', await p.locator('#twFile').count() === 0);
  check('no page errors', p.errs.length === 0, p.errs.join(' | ')); await c.close();

  // a slow phone: pictures come late, and the twin still ends facing forward and stops. Forward is what a phone with movement off shows.
  const who = { sex: 'male', heightCm: 178, weightKg: 80, pain: ['back'] }, shotOf = p => p.evaluate(() => { const v = document.querySelector('#twinStage .tw-canvas'), k = document.createElement('canvas'); k.width = 60; k.height = 90; if (!v) return null; const g = k.getContext('2d'); g.drawImage(v, 0, 0, 60, 90); return [...g.getImageData(0, 0, 60, 90).data]; }), far = (a, b) => a && b ? a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / a.length : NaN;
  ({ c, p } = await open({ reducedMotion: 'reduce' })); await keep(p); await home(p, who); const there = await live(p); await p.waitForTimeout(1500); const front = await shotOf(p); check('movement off: the twin comes and is drawn', there && front?.some(v => v > 40)); await c.close();
  ({ c, p } = await open({}, () => { const q = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => q(f), 420); window.cancelAnimationFrame = clearTimeout; }));
  await keep(p); await home(p, who); const came = await live(p); check('slow phone: the twin still comes', came); const turned = [], t0 = Date.now(); while (came && Date.now() - t0 < 9000) { turned.push(far(await shotOf(p), front)); await p.waitForTimeout(250); }
  const s1 = await shotOf(p); await p.waitForTimeout(2500); const s2 = await shotOf(p), top = Math.max(...turned), end = far(s2, front); check('slow phone: it did begin to turn', top > 3, top); check('slow phone: it stops', far(s1, s2) < 0.5, far(s1, s2)); check('slow phone: it ends facing forward, not part of the way round', end < top / 4, `${end} of ${top}`); check('slow phone: no page errors', p.errs.length === 0, p.errs.join(' | ')); await c.close();

  // fallbacks
  ({ c, p } = await open({}, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }));
  let from3d = asked.length; await keep(p); await home(p, { pain: ['knee'] }); await p.waitForTimeout(6000); check('without WebGL the outline and its tag stay', asked.slice(from3d).some(([, u]) => /twin\/human\.bin/.test(u)) && await p.locator('.tw-outline').isVisible() && (await tags(p)).join() === 'knee'); check('and no page errors', p.errs.length === 0, p.errs.join(' | ')); await c.close();
  noBody = true; ({ c, p } = await open({ reducedMotion: 'reduce' })); from3d = asked.length; await keep(p); await home(p, { healthFlags: ['ibs'] }); await p.waitForTimeout(6000); check('if the muscle file cannot load, Home still works', asked.slice(from3d).some(([, u]) => /twin\/human\.bin/.test(u)) && await p.locator('.tw-outline').isVisible() && await p.locator('#todayCard').isVisible() && p.errs.length === 0, p.errs.join(' | ')); await c.close(); noBody = false;
  check('no face or body data went to any other host', away.every(([, d]) => !/picture|heightCm|weightKg/.test(d)), JSON.stringify(away).slice(0, 300));
  await b.close(); console.log(fails ? `twin-on-home-ui: ${fails} of ${n} failed` : `twin-on-home-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
