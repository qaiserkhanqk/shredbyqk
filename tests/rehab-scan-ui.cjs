// Scan-report tick-list in the real rehab flow (js/rehab-scan-*.js): ticks saved but ignored with scanRules off; with
// it on, holds remove exercises or stop the start (never add), with a draft notice; clinician "mark as read" logs and
// leaves the phase alone.
// Run: node tests/rehab-scan-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

async function run(b, { rules, tick, clin }) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const errs = [];
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await c.addInitScript(f => localStorage.setItem('shred_imaging_flags_v1', JSON.stringify(f)), { imagingReport: true, scanRules: !!rules });
  const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
  await p.goto('https://shred.local/'); await p.waitForTimeout(400);
  await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__shred.S.profile.age = 30; });
  await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
  for (const row of await p.$$('#flagList .flag-q')) await (await row.$((await row.getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click();
  await tap('#safetyGo');
  const out = {};
  if (tick) {
    await tap('#imFold summary');
    out.moreHidden = await p.$eval(`#imTicks [data-tickmore="${tick}"]`, e => e.hidden).catch(() => 'none');
    await p.check(`#imT_${tick}`); await p.waitForTimeout(100);
    out.moreShown = await p.$eval(`#imTicks [data-tickmore="${tick}"]`, e => !e.hidden).catch(() => 'none');
    await p.fill('#imWords', 'Doctor said to be careful and follow the report.');
    await p.check('#imConsent');
    if (process.env.SHOTS) await (await p.$('#imFold')).screenshot({ path: path.join(process.env.SHOTS, `scan-ticks-${tick}.png`) });
  }
  await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(400);
  out.ex = await p.$$eval('#rehabActive [data-train]', bs => bs.map(x => x.dataset.train));
  out.ticks = await p.evaluate(() => (window.__shred.S.rehab.imaging || [])[0]?.ticks || null);
  out.hold = await p.$eval('#scanHold', e => e.textContent).catch(() => null);
  out.stop = await p.$eval('#scanStop', e => e.textContent).catch(() => null);
  if (process.env.SHOTS && (out.hold || out.stop)) await (await p.$(out.stop ? '#scanStop' : '#scanHold')).screenshot({ path: path.join(process.env.SHOTS, `scan-notice-${tick}.png`) });
  if (clin) {
    await tap('#clinicianBtn');
    await p.fill('#cName', 'Sara Ahmed'); await p.fill('#cPin', '4829'); await p.fill('#cPin2', '4829'); await tap('#cSave');
    out.clBlock = await p.$eval('#clScan', e => e.textContent).catch(() => null);
    if (process.env.SHOTS && out.clBlock) await (await p.$('#clScan')).screenshot({ path: path.join(process.env.SHOTS, 'scan-clinician.png') });
    const id = await p.evaluate(() => window.__shred.S.rehab.imaging[0].id);
    await p.check(`#clScanClear_${id}`); await tap(`[data-clscan="${id}"]`); await p.waitForTimeout(200);
    out.reviewed = await p.evaluate(() => window.__shred.S.rehab.imaging[0]);
    out.plan = await p.evaluate(() => JSON.stringify(window.__shred.S.rehab));
  }
  out.errs = errs;
  await c.close(); return out;
}

(async () => {
  const b = await launch();
  try {
    const base = await run(b, {});
    const off = await run(b, { rules: false, tick: 'weightBearing' });
    check('tick-list: questions hidden until ticked, shown after', off.moreHidden === true && off.moreShown === true, `${off.moreHidden} ${off.moreShown}`);
    check('rules off: ticks are saved with the report', !!off.ticks && 'weightBearing' in off.ticks, JSON.stringify(off.ticks));
    check('rules off: programme unchanged by ticks', JSON.stringify(off.ex) === JSON.stringify(base.ex) && base.ex.length > 0, `${off.ex} | ${base.ex}`);
    check('rules off: no scan notice', !off.hold && !off.stop);
    // 20 Dec 2026 (kit patch 01, QK Studio brief §07.4 and §13 "Rehab: old toggles true with unsigned rules yield zero
    // plan changes"): SIGNOFF in js/rehab-scan-rules.js is empty, so a saved scanRules:true is ignored. Was: with the
    // switch on, holds removed exercises and showed a draft notice. That rule logic itself stays covered by
    // tests/rehab-scan-rules.test.mjs (R.decide / R.filterExercises); this browser check now asserts the stricter gate.
    const on = await run(b, { rules: true, tick: 'weightBearing' });
    check('old saved switch on, rules unsigned: programme unchanged by ticks', JSON.stringify(on.ex) === JSON.stringify(base.ex) && base.ex.length > 0, `${on.ex} | ${base.ex}`);
    check('old saved switch on, rules unsigned: never adds an exercise', on.ex.every(x => base.ex.includes(x)), on.ex.join());
    check('old saved switch on, rules unsigned: no hold notice', !on.hold && !on.stop, `${on.hold} | ${on.stop}`);
    check('old saved switch on, rules unsigned: ticks still saved for the clinician', !!on.ticks && 'weightBearing' in on.ticks, JSON.stringify(on.ticks));
    const stop = await run(b, { rules: true, tick: 'other', clin: true });
    check('rules unsigned, "something else": no stop and the programme is unchanged', !stop.stop && JSON.stringify(stop.ex) === JSON.stringify(base.ex), `${stop.stop} | ${stop.ex}`);
    check('clinician mode lists the report and what was ticked', /Scan reports/.test(stop.clBlock || '') && /Ticked: Something else/.test(stop.clBlock || ''), stop.clBlock);
    check('mark as read: named, holds lifted, never affects the plan', stop.reviewed?.status === 'reviewed' && stop.reviewed.review?.name === 'Sara Ahmed' && stop.reviewed.review.clears === true && stop.reviewed.affectsPlan === false, JSON.stringify(stop.reviewed?.review));
    check('mark as read is written to the programme log', /marked a scan report as read/.test(stop.plan || ''));
    check('no page errors', ![base, off, on, stop].some(x => x.errs.length), [base, off, on, stop].flatMap(x => x.errs).join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
