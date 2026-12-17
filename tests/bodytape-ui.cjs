// Tape measurements on the Biomechanics Scan inside the real app (15 Dec 2026), switch bodyTape ON (per-device
// override) and OFF. A made-up (synthetic) camera scan is seeded; nothing real. Run: node tests/bodytape-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const SCAN = { ok: true, v: 2, at: Date.parse('2026-12-14T10:00:00+04:00'), femurTorso: 0.85, tibiaFemur: 0.95, armTorso: 1.15, kneeMin: 70, leanAtDepth: 40, shinAtDepth: 23, kneeStraight: 180, hipStraight: 180, elbowStraight: 178, line: 178, hingeMin: 60, shoulderFlex: 172 };

async function run(b, on) {
  const tag = on ? 'ON' : 'OFF', errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', serve);
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(f => { try { localStorage.setItem('qk_demo', '1'); localStorage.setItem('shred_move_flags_v1', f); } catch {} }, JSON.stringify({ bodyTape: on }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(500);
  await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(600);
  await p.evaluate(s => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageSetAt = Date.now(); S.profile.body = s; }, SCAN);
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300);
  // 17 Dec 2026: "Map my body" now lives inside the "More training tools" fold (Training redesign 1a79dc6), so open it
  // first, as a person would. The test only reached the tile while the fold did not exist.
  await p.$eval('#trainMore', d => { d.open = true; }); await p.waitForTimeout(100);
  await p.$eval('#bodyMapTile', el => el.scrollIntoView({ block: 'center' })); await p.click('#bodyMapTile'); await p.waitForTimeout(300);
  const btn = await p.$('#rsheetBody [data-bm="tape"]');
  if (!on) { check(`${tag}: no tape button on the scan results`, !btn); await c.close(); return errs; }
  check(`${tag}: scan results offer "Add tape measurements"`, !!btn && /Add tape measurements/.test(await btn.textContent()));
  check(`${tag}: results say the camera measured the proportions`, /tape measure is more exact/.test(await p.textContent('#rsheetBody')));
  await btn.click(); await p.waitForSelector('#bmTapeForm');
  check(`${tag}: each field explains where to measure`, (await p.$$('#bmTapeForm input')).length === 5 && /Bony point on the side of your hip/.test(await p.textContent('#bmTapeForm')));
  await p.fill('#bmTapeForm [name=thigh]', '480'); await p.fill('#bmTapeForm [name=torso]', '47');
  await p.$eval('#bmTapeForm', f => f.requestSubmit()); await p.waitForTimeout(200); // the app's own check, not the browser's min/max
  check(`${tag}: a typo is caught and nothing is saved`, /Thigh: 30–70 cm/.test(await p.textContent('#rsheetBody')) && await p.evaluate(() => !window.__shred.S.profile.tape));
  for (const [k, v] of Object.entries({ thigh: '52', torso: '47', shin: '40', upperArm: '31', forearm: '26' })) await p.fill(`#bmTapeForm [name=${k}]`, v);
  await p.click('#bmTapeForm [type=submit]'); await p.waitForTimeout(300);
  const st = await p.evaluate(() => { const P = window.__shred.S.profile; return { tape: P.tape, ft: P.body.femurTorso, src: P.body.ratioSource, cam: P.body.camera?.femurTorso, knee: P.body.kneeMin }; });
  check(`${tag}: saved: thigh : torso from the tape, camera value kept`, st.tape?.thigh === 52 && st.ft === 1.11 && st.src === 'tape' && st.cam === 0.85, JSON.stringify(st));
  check(`${tag}: ranges of motion untouched`, st.knee === 70);
  const txt = await p.textContent('#rsheetBody');
  check(`${tag}: results show the tape ratio and say where it came from`, /1\.11/.test(txt) && /From your tape measurements/.test(txt), txt.slice(0, 200));
  check(`${tag}: squat lean allowance widened for the long femur`, /Forward lean allowed: \d+°/.test(txt));
  check(`${tag}: camera disagreement is named, not hidden`, /camera read some of them differently/.test(txt));
  await p.click('#rsheetBody [data-bm="tape"]'); await p.waitForSelector('#bmTapeForm');
  await p.click('#rsheetBody [data-bm="tapeClear"]'); await p.waitForTimeout(300);
  const back = await p.evaluate(() => { const P = window.__shred.S.profile; return { tape: P.tape, ft: P.body.femurTorso, src: P.body.ratioSource }; });
  check(`${tag}: removing the tape restores the camera's proportions`, !back.tape && back.ft === 0.85 && !back.src, JSON.stringify(back));
  await c.close(); return errs;
}

(async () => {
  const b = await launch(); const errs = [];
  try { errs.push(...await run(b, true), ...await run(b, false)); }
  catch (e) { check('crashed: ' + e.message, false); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})();
