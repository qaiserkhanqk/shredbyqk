// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Lab reports in the real app (Longevity → Blood tests): upload a 25-page report → confirm the sample date → save →
// the same report again is not doubled → a second report → "changed since last report" and a trend chart → correct a
// value. The phone's reader (native TextScan) is stood in for by a stub that returns the made-up report text in
// tests/fixtures/lab-reports.mjs. Run: node tests/labs-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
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

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // complete brief 13 Dec 2026 §2: nine-stage sign-up (Welcome first, route after body, name on About you) via the shared helper.
    await signUp(p, { goal: 'muscle', name: 'Omar' }); await p.waitForTimeout(150);
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); S.profile.sex = 'male'; localStorage.setItem(k, JSON.stringify(S)); }, K);
    await p.goto('https://shred.local/'); await p.waitForTimeout(600);
    const bloods = async () => { await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); await p.click('#lgBio [data-bio=bloods]'); await p.waitForTimeout(300); };
    // The Bloods page keeps the upload choices behind "Upload results" (simplified page).
    const scanTap = async () => { if (!(await p.isVisible('[data-lgbscan]'))) await tap('[data-bdup]'); await tap('[data-lgbscan]'); };
    await bloods();

    // In a browser there is no reader: the button is shown but off, marked "coming soon".
    check('browser: "Add from report photo" is disabled, "coming soon"', await p.isDisabled('[data-lgbscan]') && /coming soon/i.test(await p.textContent('#bdAdd')));

    // 1. Upload → review with the date from the report. (The iPhone reader is stubbed; the screen redraws to pick it up.)
    await stub(reportA); await bloods(); await scanTap(); await p.waitForTimeout(300);
    const rev = (await p.textContent('#lgReview').catch(() => '')) || '';
    check('review: read all 25 pages, many results found', /25 pages/.test(rev) && +(rev.match(/We read (\d+) results/) || [])[1] > 50 /* 22 Dec 2026: wording changed from "Found N on 25 pages" */, rev.slice(0, 160));
    check('review: sample date filled from "Collected On 12/05/2026" (12 May)', (await p.inputValue('#lgbRDate')) === '2026-05-12', await p.inputValue('#lgbRDate'));
    check('review: nothing is ticked until you confirm it, and Save is off', !(await p.$('#lgReview input[data-lgkeep]:checked')) && await p.isDisabled('[data-lgbkeep]'));
    await tap('#lgReview [data-lgkeep="0"]');
    check('review: ticking one result turns Save on, "Save 1 confirmed"', !(await p.isDisabled('[data-lgbkeep]')) && /Save 1/.test(await p.textContent('[data-lgbkeep]')), await p.textContent('[data-lgbkeep]'));
    await tap('[data-lgball]');
    // 22 Dec 2026 (QK one-phone brief §3, "confirm member"): expected behaviour changed. The report prints a name
    // (TEST PATIENT ONE) that is not the profile's (Omar), so it cannot be saved until the person says it is theirs.
    await tap('[data-lgbkeep]');
    check('a report printed with another name is not saved until confirmed as mine', (await read()).longevity.bloods.length === 0 && /yours/.test((await p.textContent('#lgbProblems').catch(() => '')) || ''));
    await p.check('#lgbMine');
    await tap('[data-lgbkeep]');
    let st = await read(), n1 = st.longevity.bloods.length;
    check('saved under the sample date, not today', n1 > 50 && st.longevity.bloods.every(e => new Date(e.at).getMonth() === 4 && new Date(e.at).getDate() === 12), String(n1));

    // 2. The same report again is spotted and not doubled.
    await stub(reportA); await scanTap(); await p.waitForTimeout(300);
    await p.check('#lgbMine'); await tap('[data-lgball]');
    check('same report again: "already saved" shown once its results are ticked', await p.isVisible('#lgbDup'));
    await tap('[data-lgbkeep]');
    st = await read();
    check('same report again: nothing doubled', st.longevity.bloods.length === n1 && /Already saved/.test(await toastText()), `${st.longevity.bloods.length} vs ${n1}`);

    // 3. A second report → changes since last time and a chart.
    await stub(reportB); await scanTap(); await p.waitForTimeout(300);
    check('second report: date 12 Nov 2026', (await p.inputValue('#lgbRDate')) === '2026-11-12');
    await p.check('#lgbMine'); await tap('[data-lgball]'); await tap('[data-lgbkeep]');
    st = await read();
    check('second report saved alongside the first', st.longevity.bloods.length === 2 * n1, String(st.longevity.bloods.length));
    const chg = (await p.textContent('#lgChanges').catch(() => '')) || '';
    check('"Changed since your last report" lists ferritin moving into the range', /Changed since your last report/.test(chg) && /Ferritin/.test(chg) && /Was below the range, now within it/.test(chg), chg.slice(0, 200));
    await p.evaluate(() => { const d = document.getElementById('bdAll'); if (d) d.open = true; }); // folded on the simplified page
    await tap('#bdLatest [data-lghist=ferritin]');
    const circles = await p.$$eval('[data-lgcard=ferritin] svg.bc circle', xs => xs.length).catch(() => 0);
    check('trend chart: two results with the lab range shaded', circles === 2 && await p.isVisible('[data-lgcard=ferritin] svg.bc .bc-band'));

    // 4. Correct a wrong value.
    await tap('[data-lgcard=ferritin] [data-lgedit]'); await p.fill('#lgeVal', '40'); await tap('[data-lgesave]');
    st = await read();
    // 22 Dec 2026 (QK one-phone brief §3): expected behaviour changed. A correction or a removal no longer erases the
    // record: the old value stays in storage marked superseded / removed and no screen reads it. Was: rewritten in place.
    const live = e => !e.superseded && !e.deletedAt, fer = () => st.longevity.bloods.filter(e => e.id === 'ferritin');
    const fe = fer().filter(live).sort((a, b) => b.at - a.at)[0];
    check('edit: corrected value saved (42 → 40)', fe.si === 40 && /corrected/.test(await toastText()), JSON.stringify(fe));
    check('edit: the earlier value is kept as history, marked superseded', fer().some(e => e.superseded && e.si !== 40) && fer().filter(live).length === 2, JSON.stringify(fer().map(e => [e.si, !!e.superseded])));
    check('edit: the corrected result keeps its blood draw', !!fe.draw && fe.draw === fer().find(e => e.superseded)?.draw);
    await tap('[data-lgcard=ferritin] .lg-hist-row [data-lgdel]');
    st = await read();
    check('remove: one ferritin result removed from history', fer().filter(live).length === 1 && fer().some(e => e.deletedAt));
    await tap('[data-bdundo]'); st = await read();
    check('remove: Undo puts it back', fer().filter(live).length === 2 && !fer().some(e => e.deletedAt));
    await tap('[data-lgcard=ferritin] .lg-hist-row [data-lgdel]'); st = await read();
    { const t = await p.textContent('#lgBloods'); // "If you have a fever…" in the lab-prep tips ("What should I test?", added with the Bloods plan) is advice, not a label.
    check('wording: "talk to your doctor" and no diagnosis words', /talk to your doctor/i.test(t) && !/diagnos(e|ed|ing)\b|deficien|(?<!if )you have/i.test(t), t.match(/.{0,80}(doctor|diagnos|deficien|you have).{0,80}/gi)); }
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed:', e.message); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'labs-ui: all pass'); process.exit(fails ? 1 : 0);
})();
