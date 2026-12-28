// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Fitness Age on both screens, in the running app (26 Dec 2026, Longevity brief sections 01 to 03 and 07). Made-up person:
// male, 43, waist 87 cm, pulse 65. Expected values were worked out by hand from the published sums, not read from the app:
// Nauman 2017, men: 105.91 − 0.334×43 − 0.402×87 − 0.144×65 = 47.214, + 3.102 when active = 50.316.
// Run: node tests/longevity-fitage-ui.cjs   (SHOTS=<folder> also saves screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, n = 0; const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
if (OUT) fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'shred.local') return r.abort(); const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const shot = async (name, sel) => { if (!OUT) return; const el = await p.$(sel); if (el) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(OUT, name + '.png') }); } };
  const goto = () => p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' });
  const seed = async (o = {}) => { await p.goto('https://shred.local/package.json'); await p.evaluate(o => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); Object.assign(S.profile, { sex: 'male', age: 43 }); delete S.profile.waistCm; delete S.lifestage; S.fitage = []; S.vitals = []; S.lg = {}; S.longevity = {}; (S.prefs ||= {}).hideFitnessAge = false; Object.assign(S, o); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, o); await goto(); await p.waitForFunction(() => window.__shred?.tab, null, { timeout: 30000 }); };
  const ringName = async () => { await p.evaluate(() => window.__shred.tab('today')); await p.waitForFunction(() => { const e = document.querySelector('#scoreCard [data-lgring=fit]'); return !e || e.getAttribute('aria-label') !== 'Fitness Age'; /* 27 Dec 2026: on the simpler Home only one empty ring shows a plus and the rest are blank, so its spoken name says when it is loaded */ }, null, { timeout: 30000 }); return p.evaluate(() => { const e = document.querySelector('#scoreCard [data-lgring=fit]'); return e ? `${e.innerText} ${e.getAttribute('aria-label')}` : ''; }); }; // 26 Dec 2026: the ring shows a few words, its name says the rest
  const longevity = async () => { await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForSelector('#lgAssess, #lgFour h2', { timeout: 30000 }); };
  const detail = async () => { await longevity(); if (await p.$('#lgFour [data-lg4back]')) await p.click('#lgFour [data-lg4back]'); await p.click('#lgAssess [data-lgact=fit]'); await p.waitForSelector('#lgFour .lg4 h2', { timeout: 15000 }).catch(() => {}); };
  const screen = async () => { await p.evaluate(() => window.__shred.tab('fitage')); await p.waitForSelector('#fitage', { state: 'visible', timeout: 30000 }); };
  const viaScreen = async (pick, x = {}) => { await screen(); await p.fill('#faWaist', String(x.waist ?? 87)); await p.fill('#faRhr', String(x.rhr ?? 65)); await p.click(`#faAct input[value=${pick}]`); if (x.exact) for (const [k, v] of Object.entries(x.exact)) await p.fill('#fa' + k, String(v)); await p.click('#faGo'); await p.waitForTimeout(200); };
  const viaDetail = async (pick, x = {}) => { await detail(); await p.fill('#lg4FAge', '43'); await p.fill('#lg4FWaist', String(x.waist ?? 87)); await p.fill('#lg4FRhr', String(x.rhr ?? 65)); await p.click(`#lg4FQ input[value=${pick}]`); if (x.exact) for (const [k, v] of Object.entries(x.exact)) await p.fill('#lg4F' + k, String(v)); await p.click('[data-lg4fit]'); await p.waitForTimeout(200); };
  try {
    await goto(); await p.waitForTimeout(800); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 30000 });
    const four = { Md: 4, Mm: 40, Vd: 0, Vm: 0 }, five = { Md: 5, Mm: 32, Vd: 0, Vm: 0 };
    for (const [name, exact, v, band] of [['4 days × 40 min', four, '47.2', '40–49'], ['5 days × 32 min', five, '50.3', '30–39']]) {
      await seed(); await viaScreen('unsure', { exact });
      const a = await text('#faResult'); check(`${name}, Fitness Age screen: ${band}, without a laboratory number`, a.includes(band) && !/mL\/kg/.test(a), a);
      await longevity(); const t = await ringName(); check(`${name}: the Longevity tile shows the same group, not "Not estimated yet"`, t.includes(band) && !/Not estimated/.test(t), t);
      const S1 = await store(); check(`${name}: kept once, on the screen it was typed on`, S1.fitage.length === 1 && !(S1.lg?.fitLog || []).length);
      await seed(); await viaDetail('unsure', { exact });
      const d = await text('#lg4FitRes'); // 26 Dec 2026, deliberate (QK: extremely simple): the figure is on the saved record, not on the screen
      check(`${name}, Longevity details: ${band} shown, ${v} saved`, d.includes(band) && !d.includes(v) && (await p.evaluate(async () => { const { lgModel } = await import('./js/lg-model.js'); return lgModel(window.__shred.S, { tz: Intl.DateTimeFormat().resolvedOptions().timeZone }).fit.value; }))?.toFixed(1) === v, d + JSON.stringify((await store()).lg?.fitLog));
      await screen(); const f = await text('#faResult'); check(`${name}: the Fitness Age screen shows the same result`, f.includes(band) && !f.includes(v), f);
      const S2 = await store(); check(`${name}: a private check is not copied into the shared list`, S2.fitage.length === 0 && S2.lg.fitLog.length === 1);
    }
    check('no whole-year age, no years-younger wording, on either screen', !/As one number|about \d{2}\b|years younger/.test(await text('#fitage')));
    await shot('01-fitness-age-saved', '#fitage');
    await seed(); await viaScreen('moderate'); check('one tap answers the activity question', (await text('#faResult')).includes('30–39'));
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred?.tab, null, { timeout: 30000 }); await screen(); check('the result is still there after a reload', (await text('#faResult')).includes('30–39'));
    // Correct: the date stays, one record. Delete: a second tap, then gone on both screens.
    const before = (await store()).fitage[0]; if (!(await p.isVisible('[data-fitedit]'))) await p.click('[data-fitchecks] summary'); await p.click('#faHistory [data-fitedit]'); check('Correct says which date is being corrected', /Correcting your check from/.test(await text('#faEditing')));
    await p.click('#faAct input[value=neither]'); await p.click('#faGo'); await p.waitForTimeout(200); const after = (await store()).fitage;
    check('a correction keeps the date and the record, and changes the result', after.length === 1 && after[0].id === before.id && after[0].at === before.at && after[0].vo2 === 47.2 && (await text('#faResult')).includes('40–49'), JSON.stringify(after));
    if (!(await p.isVisible('[data-fitdel]'))) await p.click('[data-fitchecks] summary'); await p.click('#faHistory [data-fitdel]'); check('Delete asks once more', await p.isVisible('[data-fitdel2]')); await p.click('[data-fitdel2]'); await p.waitForTimeout(200);
    await longevity(); check('a deleted check is gone on Longevity too', /Not estimated yet/.test(await ringName()), await ringName());
    // An old Yes: kept, dated, not shown as today's result.
    const at = Date.now() - 6 * 864e5; await seed({ fitage: [{ at, activityConfirmed: true, active: true, vo2: 50.3, fitnessAge: 33, diff: -10, age: 43, sex: 'male', waist: 87, rhr: 65, rhrSource: 'manual' }] });
    await longevity(); const tile = await ringName(); check('an old Yes: "Previous estimate saved", never "Not estimated yet"', /Previous estimate saved/.test(tile) && !/Not estimated/.test(tile), tile); await shot('02-previous-estimate', '#lgFour');
    await detail(); check('its numbers are filled in, its Yes is not', (await p.inputValue('#lg4FWaist')) === '87' && (await p.inputValue('#lg4FRhr')) === '65' && !(await p.$('#lg4FQ input:checked')));
    await p.click('#lg4FQ input[value=moderate]'); await p.click('[data-lg4fit]'); await p.waitForTimeout(200); const S3 = await store();
    check('confirming adds the answer to the same dated record', S3.fitage.length === 1 && S3.fitage[0].at === at && (await text('#lg4FitRes')).includes('30–39'), JSON.stringify(S3.fitage));
    // Hidden on one, hidden on both. Unsupported.
    await screen(); await p.check('#faHide'); await longevity(); check('hidden on one screen is hidden on both', !(await ringName()) && !!(await p.$('#lgHidden [data-lg4show=fit]')), await text('#lgFour'));
    await longevity(); await p.click('#lgHidden [data-lg4show=fit]'); await screen(); check('shown again on one screen is shown again on both', !(await p.isChecked('#faHide')) && (await text('#faResult')).includes('30–39'));
    { const prof = (await store()).profile, fit = (await store()).fitage; await seed({ profile: { ...prof, sex: 'female', age: 30, pregnant: true }, fitage: fit }); await screen(); const u = await text('#fitage');
      check('pregnancy: no form, no estimate, and it says why', /not used during pregnancy/.test(u) && !(await p.isVisible('#faGo')) && !/mL\/kg/.test(await text('#faResult')), u); await shot('03-unsupported', '#fitage'); await longevity(); check('pregnancy: the private screen agrees', !/30–39/.test(await text('#lgFour')), await text('#lgFour'));
      await seed({ profile: { ...prof, sex: 'male', age: 43 } }); }
    for (const w of [320, 390, 430]) { await seed(); await p.setViewportSize({ width: w, height: 844 }); await screen(); await p.click('#faAct input[value=unsure]');
      const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('#faForm button, #faAct label.fq-opt')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.className) }));
      check(`${w} px: no sideways scroll, targets 44 px`, m.over <= 0 && !m.small.length, JSON.stringify(m)); if (w === 320) await shot('04-question-320', '#faForm'); }
  } catch (e) { check('the run finished', false, e.stack); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close(); console.log(`longevity-fitage-ui: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
})();
