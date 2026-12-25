// Scan-report tick-list in the real rehab flow (js/rehab-scan-*.js).
// 25 Dec 2026 (Injury & Recovery brief, section G), deliberate rewrite. Before: the person ticked a 13-row list in the
// intake form, and in "review mode" the unsigned rules removed exercises. Now: the list is not shown to the person;
// unsigned rules steer nothing (a saved switch cannot turn them on); and what a report's saved ticks were holding back
// is carried over, once, as the person's own limit with no end date. Nothing is released by the change. The rule logic
// itself is still covered by tests/rehab-scan-rules.test.mjs. Kept: never adds an exercise; clinician mode lists the
// report and the ticks; "mark as read" is logged, never affects the plan, and (stricter than before) lifts nothing.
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
  await tap('#imFold > summary');
  out.tickList = !!(await p.$('#imTicks')) || (await p.$$('[id^=imT_]')).length > 0;
  out.rulesOn = await p.evaluate(async () => (await import('/js/rehab-imaging.js')).scanRulesOn());
  await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(400);
  // A report saved before today, with ticks (as the old form stored them). Made-up data.
  if (tick) { await p.evaluate(tk => { const S = window.__shred.S; (S.rehab.imaging ||= []).push({ id: 'imold1', at: Date.now() - 864e5, kind: 'mri', takenOn: '2026-12-10', area: 'Lower back', condId: 'lbp', restrictions: 'Doctor said to be careful and follow the report.', file: null, consent: { at: Date.now() - 864e5, where: 'phone' }, status: 'needs-review', review: null, affectsPlan: false, ticks: { [tk]: {} } }); window.__shred.tab('rehab'); }, tick); await p.waitForTimeout(400); }
  out.ex = await p.$$eval('#rehabActive [data-train]', bs => bs.map(x => x.dataset.train));
  out.ticks = await p.evaluate(() => (window.__shred.S.rehab.imaging || [])[0]?.ticks || null);
  out.limits = await p.evaluate(() => window.__shred.S.rehab.limits || []);
  out.hold = await p.$eval('#limitHold', e => e.textContent).catch(() => null);
  out.draft = await p.$eval('#scanHold', e => e.textContent).catch(() => null) || await p.$eval('#scanStop', e => e.textContent).catch(() => null);
  out.next = !!(await p.$('#nextPhase'));
  if (process.env.SHOTS && out.hold) await (await p.$('#limitHold')).screenshot({ path: path.join(process.env.SHOTS, `scan-notice-${tick}.png`) });
  if (clin) {
    await tap('#clinicianBtn');
    await p.fill('#cName', 'Sara Ahmed'); await p.fill('#cPin', '4829'); await p.fill('#cPin2', '4829'); await tap('#cSave');
    out.clBlock = await p.$eval('#clScan', e => e.textContent).catch(() => null);
    if (process.env.SHOTS && out.clBlock) await (await p.$('#clScan')).screenshot({ path: path.join(process.env.SHOTS, 'scan-clinician.png') });
    const id = await p.evaluate(() => window.__shred.S.rehab.imaging[0].id);
    await p.check(`#clScanClear_${id}`); await tap(`[data-clscan="${id}"]`); await p.waitForTimeout(200);
    out.reviewed = await p.evaluate(() => window.__shred.S.rehab.imaging[0]);
    out.plan = await p.evaluate(() => JSON.stringify(window.__shred.S.rehab));
    out.limitsAfter = await p.evaluate(() => (window.__shred.S.rehab.limits || []).filter(h => !h.supersededBy).length);
  }
  out.errs = errs;
  await c.close(); return out;
}

(async () => {
  const b = await launch();
  try {
    const base = await run(b, {});
    check('the tick-list is not shown to the person', base.tickList === false);
    check('unsigned rules are off, whatever switch was saved', base.rulesOn === false && (await run(b, { rules: true })).rulesOn === false);
    const on = await run(b, { rules: true, tick: 'weightBearing' });
    check('saved ticks stay with the report for the clinician', !!on.ticks && 'weightBearing' in on.ticks, JSON.stringify(on.ticks));
    check('what the draft rules held back is kept as a limit with no end date (nothing released)', on.limits.length === 1 && on.limits[0].source === 'scan-ticks' && on.limits[0].until === null && on.limits[0].blockIds.length > 0, JSON.stringify(on.limits));
    check('the programme is more cautious, and never gains an exercise', on.ex.every(x => base.ex.includes(x)) && on.ex.length < base.ex.length, `${on.ex} | ${base.ex}`);
    check('the hold is shown as the person\'s limit, not as an unsigned rule', !!on.hold && !on.draft && !on.next, `${on.hold} | ${on.draft}`);
    const stop = await run(b, { rules: true, tick: 'other', clin: true });
    check('"something else": everything for this injury is on hold until a clinician checks', /On hold until a clinician checks/.test(stop.hold || '') && stop.ex.length === 0, `${stop.hold} | ${stop.ex}`);
    check('clinician mode lists the report and what was ticked', /Scan reports/.test(stop.clBlock || '') && /Ticked: Something else/.test(stop.clBlock || ''), stop.clBlock);
    check('mark as read: named, logged on the report, never affects the plan', stop.reviewed?.status === 'reviewed' && stop.reviewed.review?.name === 'Sara Ahmed' && stop.reviewed.affectsPlan === false, JSON.stringify(stop.reviewed));
    check('mark as read is written to the programme log', /marked a scan report as read/.test(stop.plan || ''));
    check('a "mark as read" tick does not lift the limit', stop.limitsAfter === 1, String(stop.limitsAfter));
    check('no page errors', ![base, on, stop].some(x => x.errs.length), [base, on, stop].flatMap(x => x.errs).join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
