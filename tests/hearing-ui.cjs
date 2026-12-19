// Browser test: hearing in noise check (js/hearing-ui.js) at iPhone 12 Pro Max size (428 × 926).
// Switch off: no card on Mouth, eyes and ears; screen says it is off. Switch on: card → screen → practice run of
// 24 triplets with real sound files → practice result (not a score) → a counted run → score shown, saved.
// Run: NODE_PATH=<folder with playwright> node tests/hearing-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/screenshots/hearing');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

async function context(b, on) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 428, height: 926 }, deviceScaleFactor: 2 });
  await c.addInitScript(on => { try { localStorage.setItem('qk_openfolds', '1'); localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ hearingCheck: on })); } catch {} }, on);
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  return { c, p, errs };
}
const go = (p, id) => p.evaluate(id => { const b = document.createElement('button'); b.dataset.go = id; document.body.appendChild(b); b.click(); b.remove(); }, id);
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, name), fullPage: true });
async function doRun(p) {
  for (let n = 0; n < 60; n++) {
    if (await p.evaluate(() => document.querySelector('#hrnRun').hidden)) return n;
    await p.waitForSelector('#hrnRun [data-hrnkey="1"]:not([disabled])', { timeout: 15000 });
    for (const k of [1, 2, 3]) await p.click(`#hrnRun [data-hrnkey="${k}"]`);
    await p.waitForTimeout(350);
  }
  return -1;
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await launch();
  { const { c, p } = await context(b, false);
    await go(p, 'senses'); await p.waitForSelector('#senses.on #seCheck', { timeout: 15000 });
    check('Switch off: no hearing card on Mouth, eyes and ears', await p.evaluate(() => document.querySelector('#seHearing').hidden));
    await go(p, 'hearing'); await p.waitForTimeout(400);
    check('Switch off: screen says it is off', await p.evaluate(() => /switched off/.test(document.querySelector('#hrnOff').textContent) && document.querySelector('#hrnMain').hidden));
    await c.close(); }
  const { c, p, errs } = await context(b, true);
  await go(p, 'senses'); await p.waitForSelector('#seHearing:not([hidden]) [data-sehearing]', { timeout: 15000 });
  check('Switch on: card on Mouth, eyes and ears', true);
  await p.click('[data-sehearing]'); await p.waitForSelector('#hearing.on #hrnIntro [data-hrnstart]', { timeout: 15000 });
  check('Intro says headphones in both ears and that the first run is practice', await p.evaluate(() => { const t = document.querySelector('#hrnIntro').textContent; return /headphones in both ears/.test(t) && /practice/.test(t); }));
  await shot(p, '01-intro.png');
  await p.click('[data-hrnstart]'); await p.waitForSelector('#hrnRun:not([hidden]) .hrn-pad', { timeout: 15000 });
  check('Keypad locked while the digits play', await p.evaluate(() => document.querySelector('#hrnRun [data-hrnkey="1"]').disabled));
  await shot(p, '02-run.png');
  const n1 = await doRun(p);
  check('Practice run finishes after the triplets', n1 >= 24 && n1 < 60, String(n1));
  check('Practice result is not kept as a score', await p.evaluate(() => { const r = window.__shred.S.hearing.runs; return r.length === 1 && r[0].practice === true && /Practice run done/.test(document.querySelector('#hrnMeaning').textContent); }));
  await p.click('[data-hrnstart]'); await p.waitForSelector('#hrnRun:not([hidden]) .hrn-pad', { timeout: 15000 });
  await doRun(p);
  const runs = await p.evaluate(() => window.__shred.S.hearing.runs);
  check('Counted run saved with a score in range', runs.length === 2 && runs[1].practice === false && runs[1].srt >= -24 && runs[1].srt <= 12, JSON.stringify(runs));
  check('Result shows the score and a plain-words meaning', await p.evaluate(() => !!document.querySelector('#hrnResult [data-lpres=last]') && document.querySelector('#hrnMeaning').textContent.length > 20));
  await shot(p, '03-result.png');
  check('Sources fold lists the method paper and the recordings licence', await p.evaluate(() => { const t = document.querySelector('#hrnSources').textContent; return /10\.1121\/1\.4789933/.test(t) && /CC BY 4\.0/.test(t); }));
  await go(p, 'senses'); await p.waitForTimeout(300);
  check('No page errors', !errs.length, errs.join(' | '));
  await c.close(); await b.close();
  console.log(`${count - fails} of ${count} passed`); if (fails) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
