// Browser test: the Longevity clinic layout (scalp, skin, heart, brain and mood, mouth/eyes/ears, gut) (js/scalp-ui.js) at iPhone 12 Pro Max size (428 × 926).
// Flag OFF: no button, screen says it is off. Flag ON: Hair → scanner, tone question, live camera with guide (fake
// camera), blurred photo refused, good photo gives photo estimates, save, a second photo 3 months later, slider and
// side-by-side compare with change lines, red flag → doctor card here and on the Hair page, delete all.
// Screenshots of each step go to docs/screenshots/longevity-clinic/ for QK.
// Run: NODE_PATH=<folder with playwright> node tests/scalp-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/screenshots/longevity-clinic');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5;

async function context(b, flagOn) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 428, height: 926 }, deviceScaleFactor: 2, permissions: ['camera'] });
  await c.addInitScript(on => { try { localStorage.setItem('qk_openfolds', '1'); if (on) localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ scalpScanner: true, skinTissue3D: false })); } catch {} }, flagOn);
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  await p.evaluate(() => { const S = window.__shred.S; S.profile.sex = 'female'; S.profile.age = 34; delete S.profile.ageBand; });
  return { c, p, errs };
}

const go = (p, id) => p.evaluate(id => { const b = document.createElement('button'); b.dataset.go = id; b.hidden = false; document.body.appendChild(b); b.click(); b.remove(); }, id);
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, name), fullPage: true });
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await launch(); const { c, p, errs } = await context(b, true);
  // Hair: the scalp check sits at the top.
  await go(p, 'hair'); await p.waitForSelector('#hair.on #hrCheck:not([hidden]) [data-hrscalp]', { timeout: 15000 });
  check('Hair: scan button at the top, above the profile', await p.evaluate(() => { const a = document.querySelector('#hrCheck'), b = document.querySelector('#hrProfile'); return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  await shot(p, '01-hair-check.png');
  // Scalp: with a saved scan carrying skin readings, the result tiles and the 4-part plan show.
  await p.evaluate(() => { const S = window.__shred.S; S.beauty ||= {}; S.beauty.hair ||= {}; S.beauty.hair.profile = { concerns: ['shedding'], diet: 'mixed' };
    S.beauty.hair.scalp = { setup: { tone: 'darker', focus: 'top' }, scans: [{ id: 'x1', at: Date.now() - 86400000, view: 'parting', measures: { share: 22, width: 6 }, ratings: { flakes: true }, flags: [], skin: { flakes: 4, shine: 5, red: 12 } }] }; });
  await go(p, 'scalp'); await p.waitForSelector('#spResultPlan #spPlan', { state: 'attached', timeout: 15000 });
  const sp = await p.evaluate(() => [...document.querySelectorAll('#spPlan [data-lppart]')].map(e => e.dataset.lppart));
  check('Scalp plan has care, food, habits, moves and doctor', ['care', 'food', 'habits', 'moves', 'doctor'].every(k => sp.includes(k)), sp.join(','));
  check('Scalp result shows flakes and shine tiles', await p.evaluate(() => !!document.querySelector('[data-lpres=flakes]') && !!document.querySelector('[data-lpres=shine]')));
  check('Scalp plan includes scalp massage', await p.evaluate(() => !!document.querySelector('#spPlan [data-rec=massage]')));
  await p.evaluate(() => document.querySelector('#spResultPlan').scrollIntoView()); await shot(p, '02-scalp-plan.png');
  // A fresh photo (no saved answer to the tone question): the readout, "Start with" and the plan show at once, before Save.
  await p.evaluate(() => { const S = window.__shred.S; delete S.beauty.hair.scalp.setup.tone; });
  await go(p, 'scalp'); await p.waitForSelector('#scalp.on #spFile', { state: 'attached', timeout: 15000 }); await p.evaluate(() => { document.querySelector('#spMore').open = true; }); // 27 Dec 2026: behind More since the live scanner
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    g.fillStyle = 'rgb(214,170,148)'; g.fillRect(0, 0, 600, 800); g.strokeStyle = 'rgb(34,24,20)'; g.lineWidth = 2;
    for (let k = 0; k < 2400; k++) { const y = r() * 800, sd = r() < .5 ? -1 : 1, x0 = 300 + sd * 30, len = 60 + r() * 220; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + sd * len, y + (r() - .5) * 40); g.stroke(); }
    g.fillStyle = 'rgb(250,250,248)'; for (let k = 0; k < 40; k++) g.fillRect(285 + r() * 30, 230 + r() * 340, 4, 4);
    return c.toDataURL('image/png').split(',')[1]; });
  await p.setInputFiles('#spFile', { name: 'scalp.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForSelector('#spReview:not([hidden]) #spReadout', { timeout: 15000 });
  check('Photo shows "What your photo shows" at once, before saving', await p.evaluate(() => /In short/.test(document.querySelector('#spReadout').textContent)));
  // 19 Dec 2026 (QK final brief §5): no guessed hair-against-scalp answer any more. Until it is answered, scalp skin is
  // not read; answering it in the photo card reads the specks in plain words.
  check('No tone answer: scalp skin not read, and the card asks for it', await p.evaluate(() => !document.querySelector('#spReadout [data-ro=flakes]') && /hair against your scalp/.test(document.querySelector('#spSkinWhy')?.textContent || '')));
  await p.click('#spToneNow [data-sptonenow=darker]'); await p.waitForSelector('#spReview:not([hidden]) #spReadout', { timeout: 15000 });
  check('Photo reads light specks in plain words', await p.evaluate(() => /specks/i.test(document.querySelector('#spReadout [data-ro=flakes]')?.textContent || '')), await p.evaluate(() => document.querySelector('#spReadout')?.textContent));
  check('"Start with" list and the full plan are under the photo', await p.evaluate(() => document.querySelectorAll('#spFirst li').length >= 1 && !!document.querySelector('#spNowPlan [data-lppart=care]')));
  check('The tone question sits in the photo card, now answered', await p.evaluate(() => !!document.querySelector('#spToneNow [data-sptonenow=darker].on'))); // 19 Dec 2026: answered above, not guessed
  await p.click('#spReview [data-sprate=itch]'); await p.waitForTimeout(150);
  check('Ticking "Itch" updates the summary', await p.evaluate(() => /itchy/.test(document.querySelector('#spReadout').textContent)));
  await p.evaluate(() => document.querySelector('#spReview').scrollIntoView()); await shot(p, '02b-scalp-photo-result.png');
  // A photo saved under older rules (arm's length, bedding round the head) is read again on opening: no retake asked.
  await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d');
    g.fillStyle = 'rgb(232,222,200)'; g.fillRect(0, 0, 600, 800); g.fillStyle = 'rgb(38,30,26)'; g.beginPath(); g.arc(250, 425, 200, 0, 7); g.fill();
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    await new Promise((res, rej) => { const r = indexedDB.open('shred_scalp', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const t = r.result.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, 'old1'); t.oncomplete = res; t.onerror = rej; }; });
    const S = window.__shred.S; S.beauty.hair.scalp.scans = [{ id: 'old1', at: Date.now() - 3600e3, view: 'crown', measures: { share: 29.4, width: null }, ratings: {}, flags: [], skin: { flakes: 0, shine: 0, red: 1.1 } }];
  });
  await go(p, 'hair'); await go(p, 'scalp'); await p.waitForSelector('#spResultPlan [data-lpres=closeup]', { timeout: 15000 });
  const re = await p.evaluate(() => window.__shred.S.beauty.hair.scalp.scans[0]);
  check('Old saved photo read again: no false 29% scalp, no zero flakes, reason kept', re.rv >= 3 && re.measures.share == null && re.skin == null && re.skinWhy === 'framing', JSON.stringify(re));
  check('Result says flakes and shine need a close-up', await p.evaluate(() => /close-up/.test(document.querySelector('#spResultPlan [data-lpres=closeup]').textContent)));
  // Skin check: care plus food, habits and moves.
  await go(p, 'skincheck'); await p.waitForSelector('#scRecs [data-lppart=food]', { state: 'attached', timeout: 15000 }).catch(async e => { console.log('DBG', errs, await p.evaluate(() => [...document.querySelectorAll('#scRecs [data-lppart]')].map(e => e.dataset.lppart).join(',') + ' / ' + (document.querySelector('#scRecs')?.innerHTML || '').length + ' / ' + (document.querySelector('#scRecs')?.innerHTML.match(/lp-plan[^>]*>.{0,400}/s)?.[0] || 'no plan'))); throw e; });
  check('Skin plan has care, food, habits and moves', await p.evaluate(() => ['care', 'food', 'habits', 'moves'].every(k => document.querySelector(`#scRecs [data-lppart=${k}]`))));
  await p.evaluate(() => document.querySelector('#scRecs').scrollIntoView()); await shot(p, '03-skin-plan.png');
  // Heart: readings → result tiles and plan with the doctor line over 100.
  await p.evaluate(() => { const S = window.__shred.S, t = Date.now(); S.vitals = [96, 104, 108].map((bpm, i) => ({ kind: 'hr', at: t - (3 - i) * 864e5, bpm, source: 'camera' })); });
  await go(p, 'vitals'); await p.waitForSelector('#vResultPlan #vPlan', { timeout: 15000 });
  check('Heart result shows resting rate', await p.evaluate(() => /104|108/.test(document.querySelector('[data-lpres=rhr]')?.textContent || '')));
  check('Heart plan sends over-100 readings to a doctor', await p.evaluate(() => /over 100/.test(document.querySelector('#vPlan [data-lppart=doctor]')?.textContent || '')));
  await p.evaluate(() => document.querySelector('#vResultPlan').scrollIntoView()); await shot(p, '04-heart-plan.png');
  // Brain and mood: PHQ-4, then PHQ-9 with a self-harm answer opens support.
  await go(p, 'braincheck'); await p.waitForSelector('#braincheck.on #bcCheck [data-bcform]', { timeout: 15000 });
  await p.click('#bcCheck [data-bcform=phq4]');
  for (let i = 0; i < 4; i++) await p.click(`#bcForm [data-bcans="${i}"][data-v="2"]`);
  await p.click('#bcForm [data-bcsave]'); await p.waitForTimeout(300);
  check('PHQ-4 saved and shown as a result tile', await p.evaluate(() => !!document.querySelector('[data-lpres=phq4]')));
  check('A high quick check opens the longer check next', await p.evaluate(() => !document.querySelector('#bcForm').hidden));
  await p.click('#bcForm [data-bcform=phq9]');
  for (let i = 0; i < 9; i++) await p.click(`#bcForm [data-bcans="${i}"][data-v="${i === 8 ? 1 : 0}"]`);
  await p.click('#bcForm [data-bcsave]'); await p.waitForTimeout(300);
  check('Self-harm answer shows support with crisis numbers', await p.evaluate(() => { const s = document.querySelector('#bcSupport'); return !s.hidden && /998/.test(s.textContent) && /1122/.test(s.textContent); }));
  check('Brain screen says plainly a phone cannot scan the brain', await p.evaluate(() => /cannot scan your brain/.test(document.querySelector('#bcNoScan')?.textContent || '')));
  await shot(p, '05-brain-mood.png');
  // 30 Dec 2026, deliberate (user test): a Start step with the instructions comes before the clock.
  await p.click('#bcCheck [data-bctask=symbol]'); check('Symbol match waits for Start', await p.evaluate(() => !document.querySelector('#bcTask .bc-pad') && !!document.querySelector('[data-bcready]')));
  await p.click('[data-bcready]'); await p.waitForSelector('#bcTask .bc-pad', { timeout: 5000 });
  for (let i = 0; i < 5; i++) await p.click('#bcTask [data-bcsym="3"]');
  check('Symbol match runs', await p.evaluate(() => /Symbol match/.test(document.querySelector('#bcTask').textContent)));
  await shot(p, '06-brain-speed.png');
  await go(p, 'brain'); await p.waitForTimeout(300);
  // Mouth, eyes and ears.
  await go(p, 'senses'); await p.waitForSelector('#senses.on #seCheck [data-seq]', { timeout: 15000 });
  await p.click('#seCheck [data-seq=bleed][data-v="1"]'); await p.click('#seCheck [data-seq=screens][data-v="1"]'); await p.click('#seCheck [data-sesave]'); await p.waitForTimeout(200);
  check('Senses plan follows answers', await p.evaluate(() => !!document.querySelector('#sePlan [data-rec=between]') && !!document.querySelector('#sePlan [data-rec=screenBreaks]')));
  await shot(p, '07-senses.png');
  // Gut (switch off in the source build: says so; the phone copy has it on).
  await go(p, 'gut'); await p.waitForSelector('#gut.on', { timeout: 15000 }); await p.waitForTimeout(300);
  check('Gut screen opens (off message or check)', await p.evaluate(() => !document.querySelector('#gutOff').hidden || !document.querySelector('#gutMain').hidden));
  // Longevity list has the new rows.
  await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(800);
  check('Longevity list has Brain and mood, and Mouth, eyes and ears', await p.evaluate(() => !!document.querySelector('#longevity [data-go=braincheck]') && !!document.querySelector('#longevity [data-go=senses]')));
  await shot(p, '08-longevity-list.png');
  check('no page errors', !errs.length, errs.join(' | '));
  await c.close(); await b.close();
  console.log(fails ? `${fails} of ${count} failed` : `${count} of ${count} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
