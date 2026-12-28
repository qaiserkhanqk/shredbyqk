// QK Longevity four results on screen (21 Dec 2026, master brief §2/§12): with the preview switch OFF the Longevity
// screen is unchanged; ON, synthetic profiles show the seven required states, each saved as a 390 px screenshot to
// docs/review/longevity-2026-12-21/: empty account, 8 of 9 markers, complete panel, conflicting signals, hidden result,
// specialist report, monthly summary. Also checks the urgent hold, keyboard focus return, 44 px targets and wording.
// Synthetic data only. Run: node tests/lg-four-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/review/longevity-2026-12-21');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-21T14:00:00+05:00') });
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  // Seed a synthetic person. `kind` picks the state; every value is invented for the test.
  const seed = (kind, flags = { overview: true }) => p.evaluate(([kind, flags]) => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1')), at = Date.parse('2026-12-10T08:00:00+05:00'), draw = 'demo-d1';
    S.profile = { ...(S.profile || {}), sex: 'female', age: 50 };
    const C = [['albumin', 43, 'g/L'], ['creat', 88.4, 'µmol/L'], ['glucose', 5, 'mmol/L'], ['crp', 2, 'mg/L'], ['lymphpct', 30, '%'], ['mcv', 90, 'fL'], ['rdw', 13, '%'], ['alp', 70, 'U/L'], ['wbc', 6, '×10⁹/L']];
    const rows = (list, d = draw, t = at) => list.map(([id, v, u]) => ({ id, value: v, si: v, unit: u, at: t, draw: d, drawConfirmed: true }));
    S.longevity = { ...(S.longevity || {}), bloods: [] }; S.lg = { drawAge: { [draw]: 50 } }; S.readiness = [];
    const days = (n, a) => { for (let d = 0; d < n; d++) { const w = new Date(Date.parse('2026-12-21T12:00:00Z') - d * 864e5).toISOString().slice(0, 10); S.readiness.push({ at: Date.parse(`${w}T07:00:00+05:00`), wake: w, sleepQ: a[0], fatigue: a[1], stress: a[2], soreness: a[3], detailed: true }); } };
    const fit = () => { S.lg.fit = { age: 50, waistCm: 82, rhr: 62, rhrProtocol: 'seated-rest', date: '2026-12-20', activity: { modDays: 5, modMinPerDay: 35, vigDays: 1, vigMinPerDay: 20 } }; };
    const met = (o = {}) => { S.lg.metab = { region: 'south-asian', waistCm: 82, waistDate: '2026-12-10', bp: { sys: 124, dia: 80, setting: 'clinic', date: '2026-12-10' }, treat: { tg: false, hdl: false, bp: false, glucose: false }, ...o }; };
    const lip = (tg, hdl) => S.longevity.bloods.push({ id: 'tg', value: tg, unit: 'mg/dL', si: +(tg / 88.57).toFixed(4), at, draw, drawConfirmed: true }, { id: 'hdl', value: hdl, unit: 'mg/dL', si: +(hdl / 38.67).toFixed(4), at, draw, drawConfirmed: true });
    if (kind === 'eight') S.longevity.bloods.push(...rows(C.filter(([id]) => id !== 'lymphpct')));
    if (kind === 'complete' || kind === 'hidden' || kind === 'urgent' || kind === 'month') { S.longevity.bloods.push(...rows(C)); lip(120, 58); fit(); met(); days(5, [2, 2, 3, 2]); }
    if (kind === 'month') { for (let d = 7; d < 28; d++) if (d % 7 < 4) { const w = new Date(Date.parse('2026-12-21T12:00:00Z') - d * 864e5).toISOString().slice(0, 10); S.readiness.push({ at: Date.parse(`${w}T07:00:00+05:00`), wake: w, sleepQ: 3, fatigue: 3, stress: 4, soreness: 3, detailed: true }); } }
    if (kind === 'conflict') { S.longevity.bloods.push(...rows(C)); lip(190, 38); fit(); met({ waistCm: 92, bp: { sys: 136, dia: 86, setting: 'clinic', date: '2026-12-10' } }); days(4, [5, 6, 5, 5]); }
    if (kind === 'urgent') S.longevity.bloods.push({ id: 'k', value: 7.2, unit: 'mmol/L', si: 7.2, at, draw, drawConfirmed: true });
    if (kind === 'hidden') S.lg.hidden = { bio: true };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); localStorage.setItem('shred_lg_flags_v1', JSON.stringify(flags));
  }, [kind, flags]);
  const open = async () => { await p.goto('https://shred.local/'); await p.waitForTimeout(900); await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(700); };
  const shot = async name => { const el = await p.$('#lgBio'); if (el) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(OUT, `${name}.png`) }); } };
  // 21 Dec 2026: tile headings are uppercased by CSS and innerText follows it, so heading checks use /i.
  // The disclaimer "not a diagnosis" is required wording, not a claim: it is removed before the check (21 Dec 2026).
  const clean = t => t.replace(/not a diagnosis/gi, '');
  const BAD = /PhenoAge|accura|validat|diagnos|\btreat|\bcure|unlock|elevate|game-?changer|undefined|NaN|\bnull\b|88%|organ age|lifespan/i;
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });

    // 0. Switch off: the screen is unchanged.
    // 22 Dec 2026, deliberate change: QK switched every feature on, so the four results ship on. Was: seeded with no
    // saved choice and expected them absent. Now the saved "off" is tested, then the new default.
    await seed('complete', { overview: false }); await open();
    check('switched off on this phone: no four results on Longevity', !(await p.$('#lgFour')) && await vis('#lgBio'));
    await seed('complete', {}); await open();
    check('no saved choice: the four results show (on by default since 22 Dec)', !!(await p.$('#lgFour')) && await vis('#lgBio'));

    // 26 Dec 2026, deliberate (QK: extremely simple Longevity): results are rings with a few words. The full sentence is each
    // ring's accessible name, so the checks below read the name as well as what is drawn.
    // 26 Dec 2026, deliberate (QK: "all scores on the home page"): the four results are rings on Home now; Longevity lists the assessments.
    const all = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForFunction(() => !document.querySelector('#scoreCard [data-lgring]') || document.querySelector('#scoreCard [data-lgring] .num')?.textContent || document.querySelector('#scoreCard [data-lgring].empty') /* 28 Dec 2026, deliberate: a ring with no data yet is drawn blank */, null, { timeout: 20000 }); const t = await p.evaluate(() => [...document.querySelectorAll('#scoreCard [data-lgring]')].map(e => `${e.innerText.replace(/\s+/g, ' ')}\n${e.getAttribute('aria-label')}`).join('\n')); await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); return t; };
    const ring = async k => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300); await p.click(`#scoreCard [data-lgring=${k}]`); await p.waitForTimeout(400); };
    const words = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300); const r = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#scoreCard [data-lgring]')].map(e => { const w = e.querySelector('.hs-word'), b = w?.getBoundingClientRect(), t = e.getBoundingClientRect(); return [e.dataset.lgring, { w: w?.innerText || '', said: e.getAttribute('aria-label'), inside: !w || (b.left >= t.left - 1 && b.right <= t.right + 1 && b.height < 30) }]; }))); await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); return r; };
    // 1. Empty account.
    await seed('empty'); await open();
    let t = await all();
    check('1 empty: the four rings are on Home, the assessments on Longevity', (t.match(/:/g) || []).length >= 4 && await vis('#lgAssess'), t);
    check('1 empty: Biological Age says no blood results yet', /Biological Age[\s\S]*No blood results yet/i.test(t), t);
    check('1 empty: Fitness Age not estimated yet (never "1 of 5")', /Not estimated yet/.test(t) && !/1 of 5/.test(t), t);
    // 26 Dec 2026, deliberate change (Longevity brief, section 05): one leading action for the whole page, so the button that
    // was inside the four results is now the page's own "Your next step". The check is stronger: one in the whole page.
    check('1 empty: one next action on the whole page, and it is not a blood report', (await p.$$('#lgFourNext')).length === 0 && (await p.$$('#lgBio .cta')).length === 1 && !/blood report/i.test(await text('#lgNextBtn')), await text('#lgNext')); // 23 Dec 2026: the button is secondary (ghost), so the Longevity page keeps one filled button (tests/ease-audit.cjs); still exactly one next action
    check('1 empty: wording rules', !BAD.test(clean(t)), clean(t).match(BAD)?.[0]); await shot('1-empty-account');

    { const w = await words(); check('1 empty: no ring says Done', Object.values(w).every(x => !x.w && !/done/i.test(x.said)), JSON.stringify(w)); } // QK, 26 Dec 2026: a full ring means measured, not healthy

    // 2. 8 of 9 markers.
    await seed('eight'); await open(); t = await all();
    check('2 eight: shows 8 of 9 and names the missing marker', /8 of 9/.test(t) && /Lymphocytes \(%\)/.test(t), t);
    check('2 eight: no age value on the tile', !/\b\d{2}\s*years/.test(t), t); await shot('2-eight-of-nine');
    { const w = await words(); check('2 eight: Biological Age says Part done, drawn and spoken', w.bio.w === 'Part done' && /Part done\.$/.test(w.bio.said) && w.bio.inside, JSON.stringify(w)); }

    // 3. Complete panel (fixture C through stored SI values: 45.83 → 46).
    await seed('complete'); await open(); t = await all();
    { const w = await words(); check('3 complete: Fitness Age, Biological Age and Metabolic say Done, drawn and spoken; Recovery keeps its score', ['fit', 'bio', 'met'].every(k => w[k].w === 'Done' && /Done\.$/.test(w[k].said) && w[k].inside) && !w.rec.w, JSON.stringify(w));
      const main = await text('#longevity'); await ring('bio'); check('3 complete: the illness and hard training line is in the Biological Age view only', /Illness or a hard training week can throw this off\./.test(await text('#lgFour')) && !/throw this off/.test(main), await text('#lgFour')); await shot('3b-bio-view'); await p.click('#lgFour [data-lg4back]'); await p.waitForTimeout(300); await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); }
    check('3 complete: Biological Age 46 with "Blood-based estimate"', /Biological Age:?\s*46\s*years[\s\S]*Blood-based estimate/i.test(t), t);
    check('3 complete: Fitness Age shows an age group, Recovery a score', /age group|Above|Below/.test(t) && /Recovery Health:?\s*\d{1,3}\s*\/100/i.test(t), t);
    check('3 complete: metabolic shows k of 5 flagged', /\d of 5\s*flagged/.test(t), t);
    check('3 complete: wording rules', !BAD.test(clean(t)), clean(t).match(BAD)?.[0]); await shot('3-complete-panel');
    const small = await p.evaluate(() => [...document.querySelectorAll('#lgBio button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(b => b.textContent.trim().slice(0, 30)));
    check('3 complete: every button at least 44 px tall', small.length === 0, small.join(' | '));
    await ring('bio'); t = await text('#lgFour');
    check('3 detail: compares age on the sample date with the estimate', /Age on 10 Dec 2026[\s\S]*50[\s\S]*Blood-based estimate[\s\S]*46/.test(t), t);
    // 26 Dec 2026, deliberate (QK: extremely simple Longevity): no method, study or source on the screen; one line says what these are.
    check('3 detail: no sources or method notes; the page still says it is an estimate, not a diagnosis', !/PMID|study|research|How it works|method/i.test(t) && /Estimates, not a diagnosis/.test(await text('#lgBio')), t);
    check('3 detail: focus moves to the heading', await p.evaluate(() => document.activeElement?.tagName === 'H2'));
    await p.click('[data-lg4back]'); await p.waitForTimeout(250);
    check('3 back: a result opened from Home goes back to Home', await p.evaluate(() => document.querySelector('.screen.on')?.id) === 'today');
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); await p.click('#lgAssess [data-lgact=fit]'); await p.waitForTimeout(300); await p.click('[data-lg4back]'); await p.waitForTimeout(250);
    check('3 back: a result opened from a tile returns the focus to that tile', await p.evaluate(() => document.activeElement?.dataset?.lgact === 'fit' && document.querySelector('.screen.on')?.id === 'longevity'));

    // 4. Conflicting signals: a reassuring age next to three flagged metabolic checks and a hard week.
    await seed('conflict'); await open(); t = await all();
// 26 Dec 2026, deliberate change (Longevity brief, section 05): this person has a blood reading outside its lab range AND four
    // flagged metabolic checks. The page used to give both as "next". One leads now: the reading. The flags stay on their tile.
    check('4 conflict: one next action, the reading outside its range; the flags stay on the tile', /outside its range/.test(await text('#lgNext')) && (await p.$$('#lgFourNext')).length === 0 && /4 of 5\s*flagged/.test(t), (await text('#lgNext')) + t);
    check('4 conflict: recovery shows attention, age still shown with its label', /Recovery needs attention/.test(t) && /Blood-based estimate/.test(t), t);
    check('4 conflict: no percentage anywhere', !/%/.test(t.replace(/Lymphocytes \(%\)/g, '')), t); await shot('4-conflicting-signals');

    // 4b. Urgent: the same complete panel plus a high potassium in that draw → withheld, urgent first.
    await seed('urgent'); await open(); t = await all();
    { const w = await words(); check('urgent: a withheld Biological Age never says Done', !w.bio.w && !/done/i.test(w.bio.said), JSON.stringify(w.bio)); }
    check('urgent: Biological Age withheld', /Biological Age:?\s*—[\s\S]*Withheld/i.test(t) && !/\b46\b/.test(t), t);
    check('urgent: the next action is the urgent one', /See what to do/.test(await text('#lgNext')), await text('#lgNext'));

    // 5. Hidden result, then restore.
    await seed('hidden'); await open(); t = await all();
    check('5 hidden: no Biological Age ring, a restore link', !(await p.$('#scoreCard [data-lgring=bio]')) && !!(await p.$('#lgHidden [data-lg4show=bio]')), t); await shot('5-hidden-result');
    await p.click('[data-lg4show=bio]'); await p.waitForTimeout(300); await all();
    check('5 restore: Biological Age is back', !!(await p.$('#scoreCard [data-lgring=bio]')));

    // 6 and 7. 26 Dec 2026, deliberate (QK: extremely simple Longevity): the DNA report demo and the month summary left the
    // screen. Their rules stay tested in tests/specialist.test.mjs and tests/lg-lead-month.test.mjs.
    await seed('month'); await open(); const page = await p.evaluate(() => { const s = document.querySelector('#longevity'), seen = [...s.querySelectorAll('button, a, summary')].filter(e => e.offsetParent && !e.closest('#lgAssess')); return { n: seen.length, words: s.innerText.split(/\s+/).length, gone: ['#lgMonth', '#lg4Spec', '#lgChanged', '#lgLever', '#lgPicture', '#faSettings'].filter(q => s.querySelector(q)) }; });
    check('simple: at most 11 things to tap, few words, nothing extra', page.n <= 11 && page.gone.length === 0, JSON.stringify(page));
    check('assessments: skin, hair, gut, blood and the rest are listed at the top, nothing to open first', await p.evaluate(() => { const t = document.querySelector('#lgAssess').innerText; return ['Blood', 'Heart', 'Skin', 'Hair', 'Gut', 'Brain'].every(x => t.includes(x)) && !document.querySelector('#lgAssess').closest('details'); }));
    await ring('bio'); check('simple: an open result has the page to itself', !(await vis('#lgAssess')) && !(await vis('#lgNext')));

    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('test ran', false, e.stack); }
  await b.close();
  console.log(fails ? `lg-four-ui: ${fails} failed` : 'lg-four-ui: all pass'); process.exit(fails ? 1 : 0);
})();
