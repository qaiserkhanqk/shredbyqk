// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Build 2, half B (23 Dec 2026), in the real app at 375 x 667: the questions about a blood sample, the one page for a
// doctor and its PDF, "ask your lab for" and grip strength in Longevity, the photo guide and then-and-now in Skin, the
// tinted sunscreen card, the hair-shedding look-back and the home-kit section in Genes. Every value is made up.
// Run: node tests/longevity-depth-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const serve = r => { let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BAD = /\b(accurate|validated|diagnose[sd]?|treat(s|ed)?|cure[sd]?|unlock|elevate|revolutionise|game-changer|BMI|undefined|NaN)\b/;

(async () => {
  const b = await launch(), errs = [], sent = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 667 }, acceptDownloads: true }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => { sent.push(`${r.request().url()} ${r.request().postData() || ''}`); r.abort(); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await finishSignUp(p);
    const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
    const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]') || e.closest('details:not([open]) > :not(summary)')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
    const go = async id => { await p.evaluate(id => window.__shred.tab(id), id); await p.waitForTimeout(600); };
    // Fits the phone: nothing wider than the screen, every visible button at least 44 px tall, one filled button at most.
    const fit = (root) => p.evaluate(root => { const el = document.querySelector(root); if (!el) return { missing: true };
      const shown = x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !x.closest('[hidden]') && !x.closest('details:not([open]) > :not(summary)'); };
      const small = [...el.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio])')].filter(shown).filter(x => x.getBoundingClientRect().height < 43.5 && !x.classList.contains('linkbtn') && !x.classList.contains('back')).map(x => `${x.id || x.className}:${Math.round(x.getBoundingClientRect().height)}`);
      return { wide: document.documentElement.scrollWidth > innerWidth + 1, over: [...el.querySelectorAll('*')].filter(shown).filter(x => x.getBoundingClientRect().right > innerWidth + 1).length, small, cta: [...el.querySelectorAll('.cta')].filter(shown).length }; }, root);
    const seed = fn => p.evaluate(fn);

    /* ---------- 1. Bloods: questions about the sample, then one page for the doctor ---------- */
    await seed(() => { const S = window.__shred.S, D = 864e5, at = Date.now() - 4 * D, old = Date.now() - 120 * D;
      S.profile.sex = 'female'; S.profile.age = 44; S.profile.ageBand = '18+';
      const e = (id, v, unit, lo, hi, t = at, draw = 'ui1') => ({ id, value: v, si: v, unit, lo, hi, at: t, draw, drawConfirmed: true, confirmed: true, via: 'typed' });
      S.longevity = { ...(S.longevity || {}), bloods: [e('glucose', 7.5, 'mmol/L', 3.9, 6.9), e('alt', 80, 'U/L', null, 41), e('ferritin', 9, 'µg/L', 13, 150), e('tsh', 2.1, 'mIU/L', 0.4, 4), e('chol', 4.6, 'mmol/L', null, null),
        e('ferritin', 11, 'µg/L', 13, 150, old, 'ui0'), e('glucose', 5.2, 'mmol/L', 3.9, 6.9, old, 'ui0')] };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); localStorage.setItem('shred_lg_flags_v1', JSON.stringify({ overview: true })); });
    await p.goto('https://shred.local/'); await p.waitForTimeout(900); await go('bloods');
    check('bloods: the sample questions show before the ideas', await vis('#bcCard') && (await p.$$('#bcCard [data-bca]')).length === 12, await text('#bcCard'));
    check('bloods: until answered, the sugar idea waits', /before|answer|question/i.test(await text('#brpCard, #bcCard')));
    await p.click('#bcCard [data-bcsave]'); await p.waitForTimeout(200);
    check('bloods: saving with nothing answered is refused with a plain line', (await text('#bcErr')).length > 5);
    for (const [q, a] of [['fasted', 'no'], ['training', 'yes'], ['ill', 'no'], ['biotin', 'no']]) await p.click(`#bcCard [data-bcq="${q}"] [data-bca="${a}"]`);
    const pressed = await p.$$eval('#bcCard [data-bca][aria-pressed="true"]', xs => xs.length);
    check('bloods: four answers picked, each chip at least 44 px', pressed === 4 && (await p.$$eval('#bcCard [data-bca]', xs => xs.every(x => x.getBoundingClientRect().height >= 43.5))), String(pressed));
    await p.click('#bcCard [data-bcsave]'); await p.waitForTimeout(500);
    const saved = await p.evaluate(() => window.__shred.S.longevity.drawContext?.['d:ui1']);
    check('bloods: the answers are saved with the sample, on this phone', saved && saved.fasted === 'no' && saved.training === 'yes', JSON.stringify(saved));
    const body = await p.evaluate(() => document.querySelector('#bloods').textContent); // folds included
    check('bloods: a non-fasting sample holds the sugar idea; hard training is noted beside ALT', /not fasting/i.test(body) && /trained hard/i.test(body), body.slice(0, 300));
    check('bloods: the card is replaced by a one-line summary with Change', await vis('#bcDone') && !(await vis('#bcCard')));
    await p.click('#dsOpenBtn'); await p.waitForTimeout(400);
    const ds = await text('#dsSummary');
    check('one page: opens with results outside the lab range first, then the rest', await vis('#dsSummary') && /Outside the lab's range \(3\)/i.test(ds) && /Inside the lab's range/i.test(ds) && /No lab range saved/i.test(ds), ds.slice(0, 300));
    check('one page: earlier value, direction and the sample answers are on it', /Earlier: 11 µg\/L/.test(ds) && /Now (down|up)/.test(ds) && /Hard training in the 7 days before: yes/.test(ds));
    check('one page: questions for the doctor and "not a diagnosis"', /My questions/i.test(ds) && /not a diagnosis/.test(ds) && !BAD.test(ds.replace(/not a diagnosis/g, '')));
    let f = await fit('#brCard'); check('one page: fits 375 px, 44 px targets, one filled button', !f.wide && !f.over && !f.small.length && f.cta === 1, JSON.stringify(f));
    check('one page: conditions are off until ticked', !(await vis('#dsCond')));
    await p.check('#dsCondOn'); await p.waitForTimeout(300);
    check('one page: ticking adds the conditions section', await vis('#dsCond'));
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('[data-dspdf]')]);
    const file = await dl.path(), pdf = file ? fs.readFileSync(file) : Buffer.alloc(0), head = pdf.subarray(0, 8).toString('latin1'), str = pdf.toString('latin1');
    check('one page: the PDF downloads, is one A4 page and carries no name in its file name', head.startsWith('%PDF-1.4') && (str.match(/\/Type \/Page /g) || []).length === 1 && /^blood-summary-for-doctor-\d{4}-\d{2}-\d{2}\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/bloods-one-page.png'), fullPage: true });
    await p.click('[data-dsclose]'); await p.waitForTimeout(300);
    check('one page: Back returns to the list of reports', await vis('#brTimeline') && !(await vis('#dsSummary')));

    /* ---------- 2. Longevity: Fitness Age leads, grip, and what to ask the lab for ---------- */
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(700);
    // 26 Dec 2026, deliberate (QK: all scores on the home page): the results are rings on Home, in the same order.
    await p.click('.tabs [data-tab=today]'); await p.waitForFunction(() => document.querySelector('#scoreCard [data-lgring=bio] .num')?.textContent, null, { timeout: 30000 });
    const order = await p.$$eval('#scoreCard [data-lgring]', xs => xs.map(x => x.dataset.lgring).join());
    // 27 Dec 2026, deliberate (QK: the daily four first): Recovery sits with Nutrition, Workout and Sleep, then these three.
    check('longevity: Fitness Age is the first of the long-term results, after the daily Recovery ring', order === 'rec,fit,bio,met', order);
    await p.click('#scoreCard [data-lgring=bio]'); await p.waitForTimeout(400);
    // 26 Dec 2026, deliberate (QK: extremely simple Longevity). No list of what to ask the lab for.
    // 28 Dec 2026, deliberate (QK: "I tap on something, then another thing opens"): a missing result is typed on this page; it used to be a button to the long results page.
    check('biological age: names what is missing with one box and one button for it, no lab list', !(await p.$('#lg4BioAsk')) && (await vis('#lgFour .cta[data-lg4miss]') && await vis('#lg4Miss') && /Missing: /.test(await text('#lg4BioMissing')) || await vis('#lgFour .cta[data-go=bloods]')), await text('#lgFour'));
    f = await fit('#lgFour'); check('biological age: fits 375 px, 44 px targets, one filled button at most', !f.wide && !f.over && !f.small.length && f.cta <= 1, JSON.stringify(f));
    await p.click('#lgFour [data-lg4back]'); await p.waitForTimeout(400); await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(400); await p.click('#lgAssess [data-lgact=fit]'); await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelector('#lg4Grip details').open = true; }); check('grip: the section is on the Fitness Age screen', await vis('#lg4Grip') && await vis('#lg4GripKg'));
    await p.click('[data-lg4grip]'); await p.waitForTimeout(200);
    check('grip: saving nothing is refused in plain words', /between 5 and 100 kg/.test(await text('#lg4GripErr')));
    await p.fill('#lg4GripKg', '25'); await p.selectOption('#lg4GripRegion', 'middle-east'); await p.click('[data-lg4grip]'); await p.waitForTimeout(400);
    const gl = await text('#lg4GripLine');
    check('grip: the line names the study group, the band and where she sits', /Your grip: 25 kg/.test(gl) && /women aged 41 to 50 in the Middle East group measured 22 to 29 kg/.test(gl) && /inside that band/.test(gl), gl);
    check('grip: saved inside her Longevity record', await p.evaluate(() => { const g = window.__shred.S.lg.grip; return Array.isArray(g) && g.length === 1 && g[0].kg === 25 && g[0].region === 'middle-east'; }));
    check('grip: no grading word and no banned word', !/weak|poor|fail|pass mark is|normal/i.test(gl) && !BAD.test(await text('#lg4Grip')));
    f = await fit('#lgFour'); check('grip: fits 375 px, 44 px targets, one filled button', !f.wide && !f.over && !f.small.length && f.cta === 1, JSON.stringify(f));
    await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/longevity-grip.png'), fullPage: true });

    /* ---------- 3. Skin: the photo guide, then and now, the tinted sunscreen card ---------- */
    await seed(() => { const S = window.__shred.S, D = 864e5, light = { L: 60, side: 2, warm: 3 }, ids = ['forehead', 'nose', 'leftCheek', 'rightCheek', 'chin'];
      const zones = v => Object.fromEntries(ids.map(z => [z, { scores: { redness: v, shine: v, texture: v, tone: v, spots: v }, counts: {} }]));
      S.skinCheck = { checks: [{ id: 'tn1', at: Date.now() - 80 * D, zones: zones(62), light, lightOk: true, v: 99 }, { id: 'tn2', at: Date.now() - 2 * D, zones: zones(40), light, lightOk: true, v: 99 }], keepPhotos: false, worries: {} }; });
    await go('skincheck'); await p.evaluate(() => { document.querySelector('#scMore').open = true; }); // 27 Dec 2026: behind More since the live scanner
    check('skin: the written guide is there before the camera opens', await vis('#pgGuide-face') && /No flash/.test(await p.evaluate(() => document.querySelector('#pgGuide-face').textContent)) && /arm's length/.test(await p.evaluate(() => document.querySelector('#pgGuide-face').textContent)));
    check('skin: the guide says camera checks work least well on darker skin, and names no condition', /darker skin/.test(await p.evaluate(() => document.querySelector('#pgGuide-face').textContent)) && /cannot name a skin or scalp condition/.test(await p.evaluate(() => document.querySelector('#pgGuide-face').textContent)));
    const tn = await p.evaluate(() => document.querySelector('#pgThenNow')?.innerText || document.querySelector('#scHistory')?.innerText || '');
    check('skin: then and now shows both dates and a plain word per sign', /THEN|Then/.test(tn) && /NOW|Now/.test(tn) && /less visible|about the same|more visible/.test(tn), tn.slice(0, 300));
    f = await fit('#scIntro'); check('skin: the scan card with the guide fits 375 px, 44 px targets, one filled button', !f.wide && !f.over && !f.small.length && f.cta === 1, JSON.stringify(f));
    f = await fit('#pgThenNow'); check('skin: then and now fits 375 px', !f.wide && !f.over, JSON.stringify(f));
    await go('skinroutine');
    for (const a of ['type|combination', 'sensitive|no', 'concerns|pigment', 'preg|no', 'rx|none']) await p.click(`[data-srq="${a}"]`);
    await p.click('#srSave'); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector('#srMore').open = true; }); // 27 Dec 2026: behind More since the live scanner
    const tint = await text('#pgTinted');
    check('skin routine: the tinted sunscreen card shows for a pigmentation concern', await vis('#pgTinted') && /tinted sunscreen/i.test(tint) && /iron oxides/.test(tint) && /cosmetic step/.test(tint) && /dermatologist/.test(tint), tint || await text('#srPlan'));
    check('skin routine: the science is behind "Why?", and the card names no condition', await p.evaluate(() => !document.querySelector('#pgTinted details').open && /25443629/.test(document.querySelector('#pgTinted details').textContent)) && !/melasma|hyperpigmentation disorder/i.test(tint));

    /* ---------- 4. Hair: the look-back ---------- */
    await go('hair');
    // The hair screen keeps its later cards in one fold, "More for your hair" (js/ux-fold.js). The look-back is in it.
    check('hair: the look-back is in the "More for your hair" fold, closed at first', !(await vis('#hrLookBack')) && await p.evaluate(() => !!document.querySelector('#hrLookBack')?.closest('details')));
    await p.evaluate(() => { const d = document.querySelector('#hrLinks').closest('details'); d.querySelector(':scope > summary').click(); }); await p.waitForTimeout(300);
    check('hair: the look-back asks one thing, when it started', await vis('#hrLookBack') && await vis('#hrLbMonth'));
    const month = await p.evaluate(() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
    const why = await p.evaluate(() => { const e = document.querySelector('#hrLbMonth'), out = []; for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x), r = x.getBoundingClientRect(); if (c.display === 'none' || c.visibility !== 'visible' || !r.width || !r.height || x.hidden) out.push(`${x.tagName}#${x.id}.${x.className} display=${c.display} vis=${c.visibility} ${Math.round(r.width)}x${Math.round(r.height)} hidden=${x.hidden}`); } return out.join(' | ') + ' screen=' + [...document.querySelectorAll('.screen.on')].map(x => x.id).join(); });
    let filled = true; try { await p.fill('#hrLbMonth', month, { timeout: 4000 }); } catch { filled = false; }
    check('hair: the month box can be typed into', filled, why);
    if (!filled) await p.evaluate(m => { const e = document.querySelector('#hrLbMonth'); e.value = m; }, month);
    await p.dispatchEvent('#hrLbMonth', 'change'); await p.waitForTimeout(500);
    const lb = await text('#hrLookBack');
    check('hair: it shows the window and what her log held there (the low ferritin result)', await vis('#hrLbWindow') && /Ferritin 11 µg\/L on .*: below your lab's range/.test(lb) && /in your log/.test(lb), lb.slice(0, 400));
    check('hair: it says it cannot name a cause', /cannot say what caused/.test(lb) && !/telogen|alopecia/i.test(lb));
    await p.click('#hrLookBack [data-hrlbtick=fever]'); await p.waitForTimeout(300);
    check('hair: her own tick is added to the list and saved', /An illness with a high fever \(you ticked this\)/.test(await text('#hrLbFound')) && await p.evaluate(() => window.__shred.S.beauty.hair.lookback.ticks.join() === 'fever'));
    f = await fit('#hrLookBack'); check('hair: fits 375 px, 44 px targets', !f.wide && !f.over && !f.small.length, JSON.stringify(f));
    await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/hair-look-back.png'), fullPage: true });

    /* ---------- 5. Genes: home and pharmacy kits ---------- */
    await go('genes');
    check('genes: the home-kit section is in the guide, folded', await p.evaluate(() => { const d = document.querySelector('#gnKits'); return !!d && !d.open; }));
    await p.click('#gnKits > summary'); await p.waitForTimeout(200);
    const kit = await text('#gnKits');
    check('genes: can, cannot, in this app, what to do', /What a kit can tell you/.test(kit) && /What it cannot/.test(kit) && /In this app/.test(kit) && /What to do/.test(kit));
    check('genes: 4 in 10 wrong on re-test, raw files never read, UAE consent, counselling and a licensed lab', /4 in 10/.test(kit) && /does not read kit results or raw data files/.test(kit) && /written consent, counselling and a licensed lab/.test(kit));
    check('genes: still no file input, and no banned word', (await p.$$('#genes input[type=file]')).length === 0 && !BAD.test(kit));
    f = await fit('#genes'); check('genes: fits 375 px, one filled button at most', !f.wide && !f.over && f.cta <= 1, JSON.stringify(f));

    check('nothing from these screens left the phone', !sent.some(x => /ferritin|grip|lookback|drawContext|ui1/i.test(x)), sent.join(' | ').slice(0, 300));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL exception', e.message); } finally { await b.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
