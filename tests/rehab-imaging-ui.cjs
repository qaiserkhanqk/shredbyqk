// Imaging reports in the real rehab intake (js/rehab-imaging*.js): hidden with the flag off; with it on, the report
// is kept on the phone as "needs clinician review", the plan is the same as without it, and it can be deleted.
// Run: node tests/rehab-imaging-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

async function run(b, { flag, fill }) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const errs = [], net = [];
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  p.on('request', r => { if (/\.pdf$/i.test(r.url()) || /No running|mri-report|%PDF/.test(r.postData() || '')) net.push(r.url()); });
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  // ON by default since 18 Dec 2026 (QK approved), so both runs set the switch explicitly.
  await c.addInitScript(on => localStorage.setItem('shred_imaging_flags_v1', JSON.stringify({ imagingReport: on })), !!flag);
  const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
  const text = async sel => (await p.textContent(sel)) || '';
  await p.goto('https://shred.local/'); await p.waitForTimeout(400);
  await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__shred.S.profile.age = 30; });
  await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
  for (const row of await p.$$('#flagList .flag-q')) await (await row.$((await row.getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click();
  await tap('#safetyGo');
  const out = { foldShown: !!(await p.$('#imFold')) };
  if (fill) {
    await tap('#imFold summary');
    await p.setInputFiles('#imFile', { name: 'mri-report.pdf', mimeType: 'application/pdf', buffer: PDF });
    await p.selectOption('#imKind', 'mri'); await p.fill('#imDate', '2026-11-30');
    await p.fill('#imWords', 'No running for six weeks. No heavy lifting from the floor.');
    await tap('#seePlan'); out.noConsentMsg = await text('#assessMsg');
    if (process.env.SHOTS) await (await p.$('#imFold')).screenshot({ path: path.join(process.env.SHOTS, 'imaging-fold.png') });
    await p.check('#imConsent');
  }
  await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(400);
  out.ex = await p.$$eval('#rehabActive [data-train] b', bs => bs.map(x => x.textContent));
  out.st = await p.evaluate(() => ({ imaging: window.__shred.S.rehab.imaging || null, planKeys: Object.keys(window.__shred.S.rehab.active || {}) }));
  out.card = (await p.$('#imagingCard')) ? await text('#imagingCard') : null;
  if (fill) {
    if (process.env.SHOTS) { await p.$eval('#imagingCard', e => e.scrollIntoView()); await (await p.$('#imagingCard')).screenshot({ path: path.join(process.env.SHOTS, 'imaging-card.png') }); }
    out.fileKept = await p.evaluate(id => new Promise(res => { const r = indexedDB.open('shred_rehab_imaging', 1); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').get(id); q.onsuccess = () => res(!!q.result && q.result.size > 0); q.onerror = () => res(false); }; r.onerror = () => res(false); }), out.st.imaging?.[0]?.id);
    await tap('#imagingCard [data-imdel]'); await p.waitForTimeout(300);
    out.afterDelete = await p.evaluate(() => (window.__shred.S.rehab.imaging || []).length);
  }
  out.errs = errs; out.net = net;
  await c.close(); return out;
}

(async () => {
  const b = await launch();
  try {
    const off = await run(b, { flag: false });
    check('flag off: no imaging fold in intake', !off.foldShown);
    check('flag off: no scan-report card on the programme', off.card === null);
    const on = await run(b, { flag: true, fill: true });
    check('flag on: the fold shows in step 2', on.foldShown);
    check('consent is asked before saving', /Tick the box/.test(on.noConsentMsg || ''), on.noConsentMsg);
    const it = on.st.imaging?.[0];
    check('report saved as needs clinician review, with their words', it?.status === 'needs-review' && /No running for six weeks/.test(it.restrictions) && it.kind === 'mri' && it.affectsPlan === false, JSON.stringify(it));
    check('the PDF is kept on the phone', on.fileKept === true);
    check('the programme is the same as without a report', JSON.stringify(on.ex) === JSON.stringify(off.ex) && on.ex.length > 0, `${on.ex} | ${off.ex}`);
    check('the plan itself holds nothing from the report', !on.st.planKeys.some(k => /imag/i.test(k)));
    check('programme card says it needs clinician review and quotes them', /Needs clinician review/.test(on.card || '') && /You wrote: "No running/.test(on.card || ''));
    check('card says the app does not read scans', /does not read scans/.test(on.card || ''));
    check('delete removes it', on.afterDelete === 0);
    check('nothing about the report sent over the network', on.net.length === 0, on.net.join());
    check('no page errors', !off.errs.length && !on.errs.length, [...off.errs, ...on.errs].join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
