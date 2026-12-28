// QK, 28 Dec 2026: "biological age is not functioning". The member's whole path, in the real app: upload a report, open
// Biological Age, answer once, see a result. The upload is a real one (never hand-made state): results saved by the
// report reader carry a draw label, and "Yes" used to skip exactly those. Made-up report.
//   node tests/bio-age-upload-ui.cjs   (NODE_PATH and TZ as for the other browser tests; SHOTS=<folder> keeps pictures)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d !== '' ? '  — ' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : ''}`); };
const HEAD = ['SYNTHETIC DIAGNOSTIC LAB (TEST FIXTURE) - Karachi', 'Patient Name: TEST PATIENT ALPHA        MR No: 000-TEST-009', 'Collection Date: 06-Oct-2026 08:15      Reporting Date: 06-Oct-2026 17:40', 'Specimen: Serum', 'TEST                 RESULT     UNIT      REFERENCE RANGE'];
const EIGHT = ['Glucose Fasting      92         mg/dL     70 - 99', 'Serum Creatinine     0.9        mg/dL     0.7 - 1.3', 'Albumin              4.5        g/dL      3.5 - 5.2', 'Alkaline Phosphatase 60         U/L       40 - 129', 'WBC Count            6.0        10^9/L    4.0 - 11.0', 'Lymphocytes          30         %         20 - 45', 'MCV                  88         fL        80 - 100', 'RDW-CV               13.0       %         11.5 - 14.5', 'Triglycerides        132        mg/dL     < 150', 'HDL Cholesterol      48         mg/dL     > 40'];
const CRP = 'hs-CRP               1.0        mg/L      < 5';
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const walk = async (name, lines, later) => {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: process.env.TZ || 'Asia/Dubai' });
    await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://shred.local/')) return serve(r); if (/^(blob|data):/.test(u)) return r.continue(); r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }); });
    const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const wait = ms => p.waitForTimeout(ms), read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K), text = s => p.textContent(s).then(t => (t || '').replace(/\s+/g, ' ').trim()).catch(() => '');
    const shot = async s => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `${name}-${s}.png`) }); };
    const tap = async s => { await p.$eval(s, e => e.scrollIntoView({ block: 'center' })); await p.click(s); await wait(350); };
    const upload = async xs => { await p.evaluate(() => window.__shred.tab('bloods')); await p.waitForSelector('#lgBloods #bdHead'); await wait(300); if (!(await p.isVisible('#bdAdd'))) await tap('[data-bdup]'); if (!(await p.isVisible('#biPasteText'))) await tap('[data-bipaste]'); await p.fill('#biPasteText', xs.join('\n')); await tap('[data-bipastego]'); await tap('[data-lgball]'); await shot('review'); await tap('[data-lgbkeep]'); };
    const openBio = async () => { await p.click('.tabs [data-tab=today]'); await wait(700); await tap('#scoreCard [data-lgring=bio]'); await p.waitForSelector('[data-lg4view="bio"]'); await wait(300); };
    const bio = () => text('[data-lg4view="bio"]');
    await p.goto('https://shred.local/'); await wait(400); await signUp(p, { goal: 'muscle', name: 'Test Patient Alpha' }); await wait(200);
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); S.profile.sex = 'male'; S.profile.age = 30; localStorage.setItem(k, JSON.stringify(S)); }, K);
    // Both looks: the older one in the first walk, the one on the phone (Studio) in the second.
    await p.evaluate(on => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ studioShell: on, shortPlan: on })), !!later); await p.goto('https://shred.local/'); await wait(800);
    await upload([...HEAD, ...lines]); let S = await read();
    check(`${name}: the report is saved with its own draw label, not yet confirmed`, S.longevity.bloods.length === lines.length && S.longevity.bloods.every(e => e.draw && e.drawConfirmed === false), S.longevity.bloods.length);
    await openBio(); await shot('question');
    check(`${name}: the age box starts with the member's age`, (await p.inputValue('#lg4Age')) === '30', await p.inputValue('#lg4Age'));
    if (later) {
      check(`${name}: what is missing is said before anything is asked`, /Missing: CRP/.test(await bio()), await bio());
      await tap('[data-lg4confirm]'); check(`${name}: after Yes, the question is gone and CRP is still named`, !/one blood test\?|all from one/.test(await bio()) && /Missing: CRP/.test(await bio()), await bio()); await shot('missing');
      await p.fill('#lg4Miss', '<5'); await tap('[data-lg4miss]'); check(`${name}: "<5" is refused in words, nothing saved`, (await text('#lg4MissErr')).length > 5 && (await read()).longevity.bloods.length === lines.length, await text('#lg4MissErr'));
      await p.fill('#lg4Miss', later); await tap('[data-lg4miss]'); await shot('added');
    } else await tap('[data-lg4confirm]');
    S = await read(); await shot('result');
    check(`${name}: one Yes and the result shows`, /Blood-based estimate/.test(await bio()) && !(await p.$('[data-lg4confirm]')), await bio());
    check(`${name}: every result of the sample is confirmed under one label`, S.longevity.bloods.every(e => e.drawConfirmed === true) && new Set(S.longevity.bloods.map(e => e.draw)).size === 1);
    await p.reload(); await wait(800); await openBio(); check(`${name}: still there after reopening the app`, /Blood-based estimate/.test(await bio()), await bio());
    // A result opened from Home does not hold the Longevity tab (28 Dec 2026).
    await p.click('.tabs [data-tab=today]'); await wait(400); await p.click('.tabs [data-tab=longevity]'); await wait(500);
    check(`${name}: tapping Longevity later shows Longevity, not the last result`, !(await p.$('#longevity [data-lg4view]')) && await p.isVisible('#longevity'));
    if (later) { await p.evaluate(() => window.__shred.tab('skin')); await wait(900); const b = await p.$('[data-stfocus="#skPhotos"]');
      if (!b) check('skin: the photo button is there', false); else { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null), b.click()]); await wait(900);
        check('skin: "Take this week\'s photo" opens the camera or photo picker, and its card shows', !!fc && await p.isVisible('#skPhotos'), { picker: !!fc, card: await p.isVisible('#skPhotos') }); } }
    // Metabolic Health from an upload alone. 28 Dec 2026, deliberate (QK: add once, used everywhere): it needed a "Use my blood
    // test" tap; now the saved results are simply there, with their value and date, and only the medicine question is asked.
    await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); for (const e of S.longevity.bloods) e.drawConfirmed = false; S.lg.drawAge = {}; S.lg.metab = null; S.lg.metabLog = []; S.profile.healthConfirmedNone = false; if (S.food?.supp) S.food.supp.confirmedNone = false; localStorage.setItem(k, JSON.stringify(S)); }, K); await p.reload(); await wait(800);
    await p.click('.tabs [data-tab=today]'); await wait(600); await tap('#scoreCard [data-lgring=met]'); const w = () => text('[data-lg4view="met"]'), was = await w(); await shot('metabolic-first');
    check(`${name}: Metabolic Health already shows the uploaded glucose and its date`, /Fasting glucose[^A-Z]*92 mg\/dL, 6 Oct 2026/.test(was) && !/Use my blood test/.test(was), was.slice(0, 400));
    await tap('[data-lg4med="no"]'); await shot('metabolic');
    check(`${name}: one "No" counts it, and the question goes`, /Fasting glucose: clear/.test(await w()) && !(await p.$('#lg4Med')), (await w()).slice(0, 400));
    check(`${name}: the page fits the phone`, await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth));
    await c.close();
  };
  try { await walk('full', [...EIGHT, CRP]); await walk('nocrp', EIGHT, '1.0'); } catch (e) { check('ran to the end', false, e.message); }
  check('no page errors', !errs.length, errs); console.log(`\n${n - fails} passed, ${fails} failed`); await b.close(); process.exit(fails ? 1 : 0);
})();
