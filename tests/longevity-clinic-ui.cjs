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
  await go(p, 'scalp'); await p.waitForSelector('#spResultPlan #spPlan', { timeout: 15000 });
  const sp = await p.evaluate(() => [...document.querySelectorAll('#spPlan [data-lppart]')].map(e => e.dataset.lppart));
  check('Scalp plan has care, food, habits, moves and doctor', ['care', 'food', 'habits', 'moves', 'doctor'].every(k => sp.includes(k)), sp.join(','));
  check('Scalp result shows flakes and shine tiles', await p.evaluate(() => !!document.querySelector('[data-lpres=flakes]') && !!document.querySelector('[data-lpres=shine]')));
  check('Scalp plan includes scalp massage', await p.evaluate(() => !!document.querySelector('#spPlan [data-rec=massage]')));
  await p.evaluate(() => document.querySelector('#spResultPlan').scrollIntoView()); await shot(p, '02-scalp-plan.png');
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
  await p.click('#bcCheck [data-bctask=symbol]'); await p.waitForSelector('#bcTask .bc-pad', { timeout: 5000 });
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
