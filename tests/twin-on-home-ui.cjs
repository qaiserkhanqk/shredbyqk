// The member's twin on Home in a real browser at phone size (QK, 27 Dec 2026). Made-up members and a drawn face only.
// Order of the rings, what lights up, hold first, the face stays on the phone and is deleted, and every fallback.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, n = 0; const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + String(detail).slice(0, 500) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), away = [], asked = []; let noBody = false;
  const open = async (o = {}, init = null, drawn = true) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', ...o }); if (drawn) await c.addInitScript(() => { globalThis.__twinDrawn = true; }); if (init) await c.addInitScript(init);
    await c.route('**/*', r => { const q = r.request(), x = new URL(q.url()); if (x.origin !== 'https://shred.local') { away.push([x.host, q.postData() || '']); return r.abort(); } asked.push([q.method(), x.pathname, q.postData() || '']); if (noBody && /twin\/body\.bin/.test(x.pathname)) return r.fulfill({ status: 404, body: '' });
      const f = path.join(ROOT, x.pathname === '/' ? '/index.html' : x.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.setDefaultTimeout(60000); await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred?.tab); await p.waitForTimeout(800); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); } return { c, p }; };
  const home = (p, prof = {}, rest = {}) => p.evaluate(([prof, rest]) => { const S = window.__shred.S; Object.assign(S.profile, { pain: [], healthFlags: [], limitation: null }, prof); Object.assign(S, rest); window.__shred.tab('train'); window.__shred.tab('today'); }, [prof, rest]);
  const live = p => p.waitForFunction(() => document.querySelector('#twinStage')?.dataset.live === '1', null, { timeout: 60000 }).then(() => true, () => false);
  const tags = p => p.evaluate(() => [...document.querySelectorAll('.tw-tag')].map(x => x.dataset.tw3));

  // 27 Dec 2026, QK: no cartoon. What members get until the photo twin is ready: the outline, its lit areas, nothing drawn in 3D.
  // Every older check below still runs with the drawn twin switched on (window.__twinDrawn, which only this test sets).
  let { c, p } = await open({}, null, false); const from = asked.length; await home(p, { sex: 'male', age: 35, heightCm: 178, weightKg: 80, pain: ['knee'], healthFlags: ['ibs'] }); await p.waitForTimeout(4000);
  check('members: Home shows the outline and no drawn person', await p.locator('#twinStage .tw-outline').isVisible() && await p.locator('#twinStage canvas, #twinStage .tw-still').count() === 0);
  check('members: the body file is not even fetched', !asked.slice(from).some(([, x]) => /twin\/body\.bin/.test(x)));
  check('members: a sore knee and IBS are lit on the outline', (await tags(p)).join() === 'knee,digestion', await tags(p));
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/tw-home.png` });
  await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('#twinSheet');
  check('members: the twin\'s page has the outline, its list and "Why today?"', await p.locator('.tw-big .tw-outline').isVisible() && await p.locator('.tw-list li').count() === 2 && await p.locator('[data-tws="#why"]').count() === 1);
  check('members: nothing asks for a face or offers hair for a twin that is off', await p.locator('#twFile, [data-twwear], #twNeutral, .tw-big canvas, [data-tws="#del"]').count() === 0);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/tw-page.png` });
  // A face saved for the drawn twin (a made-up grey square here) can still be deleted.
  const store = () => p.evaluate(async () => { const st = await import('/js/twin-store.js'); return !!(await st.readFace(window.__shred.S.ownerUid || 'local')); });
  await p.evaluate(async () => { const v = document.createElement('canvas'); v.width = v.height = 8; const picture = await new Promise(ok => v.toBlob(ok)); await (await import('/js/twin-store.js')).saveFace(window.__shred.S.ownerUid || 'local', { picture, at: [], look: {}, saved: 1 }); });
  const had = await store(); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('[data-tws="#del"]'); await p.evaluate(() => document.querySelector('[data-tws="#del"]').click()); await p.waitForFunction(() => !document.querySelector('[data-tws="#del"]'));
  check('members: a face saved earlier can still be deleted', had && !(await store()));
  check('members: no page errors', p.errs.length === 0, p.errs.join(' | ')); await c.close();

  ({ c, p } = await open()); await home(p, { sex: 'male', age: 35, heightCm: 178, weightKg: 80 });
  check('the outline is there at once', await p.locator('.tw-outline').count() === 1);
  check('the 3D twin comes', await live(p));
  const names = await p.evaluate(() => [...document.querySelectorAll('.hs-metric .hs-name')].map(x => x.childNodes[0].textContent));
  check('rings: the daily four first, then the four long-term ones, none lost', names.slice(0, 4).join() === 'Nutrition,Workout,Sleep,Recovery' && names.length === 8 && new Set(names).size === 8, names.join());
  check('the twin is above today\'s one decision', await p.evaluate(() => { const t = document.querySelector('#twinHome'), d = document.querySelector('#todayCard'); return !!(t.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  check('Home has not grown: 147 words or fewer', await p.evaluate(() => document.querySelector('#today').innerText.split(/\s+/).filter(Boolean).length) <= 147);
  check('no line about likeness on Home', !(await p.evaluate(() => document.querySelector('#today').innerText)).includes('likeness'));
  // 27 Dec 2026: the twin must come to rest (WCAG 2.2, 2.2.2; it used to redraw all day), and wake when touched
  await p.evaluate(() => { window.__draws = 0; for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) for (const k of ['drawElements', 'drawArrays']) { const f = P[k]; P[k] = function (...a) { window.__draws++; return f.apply(this, a); }; } });
  const drawsIn = async ms => { const a = await p.evaluate(() => window.__draws); await p.waitForTimeout(ms); return await p.evaluate(() => window.__draws) - a; };
  const turn = () => p.evaluate(() => { const c = document.querySelector('.tw-canvas'), f = (el, t, x) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: x, clientY: 300 })); f(c, 'pointerdown', 195); f(c, 'pointermove', 240); f(c, 'pointerup', 240); c.click(); }); // a real finger also sends the tap that the app ignores after a turn
  await turn(); { const n = await drawsIn(1500); check('the count sees the twin move', n > 0, n); }
  await p.waitForTimeout(8000); { const still = await drawsIn(1500); check('left alone, the twin rests: nothing is drawn', still === 0, still); }
  await turn();
  { const n = await drawsIn(1500); check('turning it with a finger wakes it', n > 0, n); }
  check('nothing is lit for a new member', (await tags(p)).length === 0);
  await home(p, { pain: ['knee'], healthFlags: ['ibs'] }); check('a sore knee and IBS are lit', (await tags(p)).join() === 'knee,digestion', await tags(p));
  check('each tag has a name, an icon and a 44 px target', await p.evaluate(() => [...document.querySelectorAll('.tw-tag')].every(x => x.querySelector('svg') && x.innerText.trim() && x.getBoundingClientRect().width >= 44 && x.getBoundingClientRect().height >= 44)));
  check('nothing sideways off the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.evaluate(() => document.querySelector('[data-tw3="knee"]').click()); check('a tag opens its own page', await p.evaluate(() => document.querySelector('#rehab').classList.contains('on')));

  // the twin's page and the face
  await p.evaluate(() => window.__shred.tab('today')); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('#twinSheet');
  let text = await p.innerText('#twinSheet'); check('the page says it is a likeness and what is not checked', /A likeness, not a scan/.test(text) && /Not checked yet:/.test(text)); check('no blunt words', !/\b(fat|obese|ugly|ideal|not working)\b/i.test(text));
  await p.evaluate(async () => { const F = await import('/js/twin-face.js'), T = await import('/js/twin-body.js'), body = T.parseBody(await (await fetch('/models/twin/body.bin')).arrayBuffer()), m = F.meshPoints(T.pointsFor(body, T.shapeFor(body, {})).pos), SF = await import('/js/skinface.js');
    const lm = Array.from({ length: 478 }, () => ({ x: .5, y: .5, z: 0 })), y0 = m.get(152)[1]; for (const [i, q] of m) lm[i] = { x: .5 + q[0] * 3.6, y: .82 - (q[1] - y0) * 2.5, z: 0 }; window.__lm = lm; SF.useLandmarker(async () => window.__face === false ? null : lm); });
  const drawn = Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#c89682'; g.fillRect(0, 0, 600, 800); g.fillStyle = '#643c32'; g.fillRect(180, 250, 80, 14); g.fillRect(340, 250, 80, 14); g.fillStyle = '#aa5050'; g.fillRect(230, 520, 140, 30); return c.toDataURL('image/png'); })).split(',')[1], 'base64');
  const rows = () => p.evaluate(async () => { const s = await import('/js/twin-store.js'), f = await s.readFace(window.__shred.S.ownerUid || 'local'); return f ? { keys: Object.keys(f).sort().join(), size: f.picture.size } : null; });
  await p.evaluate(() => { window.__face = false; }); await p.setInputFiles('#twFile', { name: 'a.png', mimeType: 'image/png', buffer: drawn }); await p.waitForFunction(() => /No face found/.test(document.querySelector('#twFaceNote')?.textContent)); check('no face: it says so and keeps nothing', await rows() === null);
  const before = asked.length; await p.evaluate(() => { window.__face = true; }); await p.setInputFiles('#twFile', { name: 'a.png', mimeType: 'image/png', buffer: drawn }); await p.waitForSelector('[data-tws="#del"]', { timeout: 90000 });
  const r = await rows(); check('only the small face picture is kept, not the photo', r?.keys === 'at,look,picture,saved', JSON.stringify(r));
  check('nothing was sent while making it', asked.slice(before).every(([m, , d]) => m === 'GET' && !d), JSON.stringify(asked.slice(before))); check('the face is not in the saved app data', await p.evaluate(() => !/"picture"|data:image|"look"/.test(JSON.stringify(window.__shred.S)) && !/twin[^,]*picture/.test(localStorage.getItem('shred_qk_v1') || '')));
  await p.evaluate(() => document.querySelector('[data-tws="#del"]').click()); await p.waitForFunction(() => !document.querySelector('[data-tws="#del"]') && document.querySelector('#twFile')); check('Delete removes the face', await rows() === null);
  await p.evaluate(() => document.querySelector('[data-tws="#why"]').click()); check('"Why today?" opens from the twin', await p.locator('#twWhy').count() === 1);
  await p.keyboard.press('Escape');

  // then and now: the drawn body follows the saved weights, seen from one angle
  const D = 864e5, at = Date.now(); await home(p, { sex: 'male', age: 40, heightCm: 178, weightKg: 82 }, { food: { weights: [{ at: at - 150 * D, kg: 118 }, { at: at - 1e6, kg: 82 }] }, scans: [] }); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForFunction(() => document.querySelector('#twTime')?.oninput);
  const area = v => p.evaluate(v => { const t = document.querySelector('#twTime'), c = document.querySelector('.tw-big canvas'), k = document.createElement('canvas'); t.value = v; t.dispatchEvent(new Event('input')); k.width = c.width; k.height = c.height; const g = k.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++; return n; }, v);
  const nowA = await area(1), thenA = await area(0); check('the slider draws the earlier, heavier body larger', nowA > 1000 && thenA > nowA * 1.06, `${thenA} / ${nowA}`); await p.keyboard.press('Escape');

  // a hold comes first; a neutral body for under-18s
  await home(p, {}, { lg: { urgentSymptom: true } }); const held = await p.evaluate(() => document.querySelector('#today').dataset.restricted);
  if (held === '1') check('on a hold, the action is above the twin', await p.evaluate(() => !!(document.querySelector('#todayCard').compareDocumentPosition(document.querySelector('#twinHome')) & Node.DOCUMENT_POSITION_FOLLOWING))); else check('on a hold, the action is above the twin', false, 'the fixture did not make a hold');
  await home(p, { age: 15, ageBand: 'under18' }, { lg: {} }); await p.evaluate(() => document.querySelector('#twinOpen').click()); await p.waitForSelector('#twinSheet'); check('under 18: no photo is asked for', await p.locator('#twFile').count() === 0);
  check('no page errors', p.errs.length === 0, p.errs.join(' | ')); await c.close();

  // fallbacks
  ({ c, p } = await open({}, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }));
  await home(p, { pain: ['knee'] }); await p.waitForTimeout(4000); check('without WebGL the outline and its tag stay', await p.locator('.tw-outline').isVisible() && (await tags(p)).join() === 'knee'); check('and no page errors', p.errs.length === 0, p.errs.join(' | ')); await c.close();
  noBody = true; ({ c, p } = await open({ reducedMotion: 'reduce' })); await home(p, { healthFlags: ['ibs'] }); await p.waitForTimeout(4000); check('if the body file cannot load, Home still works', await p.locator('.tw-outline').isVisible() && await p.locator('#todayCard').isVisible() && p.errs.length === 0, p.errs.join(' | ')); await c.close(); noBody = false;
  check('no face or body data went to any other host', away.every(([, d]) => !/picture|heightCm|weightKg/.test(d)), JSON.stringify(away).slice(0, 300));
  await b.close(); console.log(fails ? `twin-on-home-ui: ${fails} of ${n} failed` : `twin-on-home-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
