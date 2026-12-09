// Lab reports in the real app (Longevity → Blood tests): upload a 25-page report → confirm the sample date → save →
// the same report again is not doubled → a second report → "changed since last report" and a trend chart → correct a
// value. The phone's reader (native TextScan) is stood in for by a stub that returns the made-up report text in
// tests/fixtures/lab-reports.mjs. Run: node tests/labs-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const { uae25 } = await import('./fixtures/lab-reports.mjs');
  const reportA = uae25({ collected: '12/05/2026 08:15', received: '12/05/2026 10:00', reported: '13/05/2026 16:40' });
  const reportB = uae25({ collected: '12/11/2026 08:15', received: '12/11/2026 10:02', reported: '13/11/2026 16:40' }, { ferritin: 42, vitd: 31, ldl: 118 });
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const K = 'shred_qk_v1', read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(250); };
    const toastText = () => p.textContent('#toast').catch(() => '');
    const stub = lines => p.evaluate(ls => { globalThis.Capacitor = { Plugins: { TextScan: {
      addListener: (n, f) => { globalThis.__prog = f; return Promise.resolve({ remove() { globalThis.__prog = null; } }); },
      scan: async () => { globalThis.__prog?.({ page: 3, of: 25 }); await new Promise(r => setTimeout(r, 50)); return { lines: ls, pages: 25, pageCount: 25, truncated: false }; } } } }; }, lines);

    await p.goto('https://shred.local/'); await p.waitForTimeout(400); await p.fill('#welcomeName', 'Omar');
    for (const s of ['#welcomeBtn', '#obAreas [data-area=physical]', '#obGoals [data-goal=muscle]', '#obTrainNext', '#aboutNext', '#obBodySkip', '#obPostureSkip', '[data-steps=light]', '#obFoodSkip', '#obMindSkip', '#obDone']) { if (await p.$(s)) await p.click(s); await p.waitForTimeout(150); }
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); S.profile.sex = 'male'; localStorage.setItem(k, JSON.stringify(S)); }, K);
    await p.goto('https://shred.local/'); await p.waitForTimeout(600);
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300);

    // In a browser there is no reader: it says where reading works.
    await tap('[data-lgbscan]');
    check('browser: says PDF reading works in the iPhone app', /app on iPhone/.test(await toastText()), await toastText());

    // 1. Upload → review with the date from the report.
    await stub(reportA); await tap('[data-lgbscan]'); await p.waitForTimeout(300);
    const rev = (await p.textContent('#lgReview').catch(() => '')) || '';
    check('review: read all 25 pages, many results found', /Read 25 pages/.test(rev) && +(rev.match(/Found (\d+) results/) || [])[1] > 50, rev.slice(0, 160));
    check('review: sample date filled from "Collected On 12/05/2026" (12 May)', (await p.inputValue('#lgbRDate')) === '2026-05-12' && /Collected On/.test(rev));
    await tap('[data-lgbkeep]');
    let st = await read(), n1 = st.longevity.bloods.length;
    check('saved under the sample date, not today', n1 > 50 && st.longevity.bloods.every(e => new Date(e.at).getMonth() === 4 && new Date(e.at).getDate() === 12), String(n1));

    // 2. The same report again is spotted and not doubled.
    await stub(reportA); await tap('[data-lgbscan]'); await p.waitForTimeout(300);
    check('same report again: "already saved" shown', await p.isVisible('#lgbDup'));
    await tap('[data-lgbkeep]');
    st = await read();
    check('same report again: nothing doubled', st.longevity.bloods.length === n1 && /Already saved/.test(await toastText()), `${st.longevity.bloods.length} vs ${n1}`);

    // 3. A second report → changes since last time and a chart.
    await stub(reportB); await tap('[data-lgbscan]'); await p.waitForTimeout(300);
    check('second report: date 12 Nov 2026', (await p.inputValue('#lgbRDate')) === '2026-11-12');
    await tap('[data-lgbkeep]');
    st = await read();
    check('second report saved alongside the first', st.longevity.bloods.length === 2 * n1, String(st.longevity.bloods.length));
    const chg = (await p.textContent('#lgChanges').catch(() => '')) || '';
    check('"Changed since your last report" lists ferritin moving into the range', /Changed since your last report/.test(chg) && /Ferritin/.test(chg) && /Was below the range, now within it/.test(chg), chg.slice(0, 200));
    await tap('[data-lghist=ferritin]');
    const circles = await p.$$eval('[data-lgcard=ferritin] svg.bc circle', xs => xs.length).catch(() => 0);
    check('trend chart: two results with the lab range shaded', circles === 2 && await p.isVisible('[data-lgcard=ferritin] svg.bc .bc-band'));

    // 4. Correct a wrong value.
    await tap('[data-lgcard=ferritin] [data-lgedit]'); await p.fill('#lgeVal', '40'); await tap('[data-lgesave]');
    st = await read();
    const fe = st.longevity.bloods.filter(e => e.id === 'ferritin').sort((a, b) => b.at - a.at)[0];
    check('edit: corrected value saved (42 → 40)', fe.si === 40 && /corrected/.test(await toastText()), JSON.stringify(fe));
    await tap('[data-lgcard=ferritin] .lg-hist-row [data-lgdel]');
    st = await read();
    check('remove: one ferritin result removed from history', st.longevity.bloods.filter(e => e.id === 'ferritin').length === 1);
    check('wording: "talk to your doctor" and no diagnosis words', /talk to your doctor/i.test(await p.textContent('#lgBloods')) && !/diagnos(e|ed|ing)\b|deficien|you have/i.test(await p.textContent('#lgBloods')));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed:', e.message); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'labs-ui: all pass'); process.exit(fails ? 1 : 0);
})();
