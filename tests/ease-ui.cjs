// Ease of use (2026-12-09): each main tab reads like a dashboard, sign-up steps stay short, and today's weight is one tap
// from Home on a check-in day. Words and controls are counted as a person sees them on a 390 × 844 phone: text inside a
// closed fold (<details>) is not on screen. Run: node tests/ease-ui.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const stepWords = () => p.evaluate(() => { const el = [...document.querySelectorAll('.ob')].find(x => !x.hidden && x.offsetParent);
    return el ? { id: el.id, n: (el.innerText.match(/[A-Za-z0-9']+/g) || []).length } : null; });
  const measure = sel => p.evaluate(s => { const el = document.querySelector(s);
    const folded = n => { for (let d = n.closest('details'); d; d = d.parentElement?.closest('details')) if (!d.open && ![...d.children].some(x => x.tagName === 'SUMMARY' && x.contains(n))) return true; return false; };
    const vis = n => { const r = n.getBoundingClientRect(), cs = getComputedStyle(n); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !n.closest('[hidden]') && !folded(n); };
    let words = 0; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) if (n.parentElement && vis(n.parentElement)) words += (n.textContent.match(/[A-Za-z0-9']+/g) || []).length;
    const controls = [...el.querySelectorAll('button, a, input, select, textarea, [role=button]')].filter(vis).length;
    return { words, controls, tall: document.scrollingElement.scrollHeight / innerHeight }; }, sel);
  const cl = async s => { await p.click(s); await p.waitForTimeout(250); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(700);
    // Sign-up as a man of 29 who wants to lose fat.
    // complete brief 13 Dec 2026 §2: nine stages: Welcome, about you (name here), height and weight, route, usual week,
    // goal and training, food, optional health, bloods, then the plan. Every stage is word-counted.
    const seen = []; const note = async () => { const st = await stepWords(); if (st) seen.push(st); };
    await note(); await cl('#obMake');
    await p.fill('#aboutName', 'Ali'); await cl('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '29'); await p.dispatchEvent('#aboutYears', 'change'); await p.waitForTimeout(150);
    await note(); await cl('#aboutNext');
    await note(); await p.fill('#obHeightCm', '175'); await p.fill('#obWeight', '82'); await cl('#obBodyNext');
    await note(); await cl('#obAreas [data-area=physical]');
    await note(); await cl('#obLifeSkip');
    await note(); await cl('#obGoals [data-goal=lose]'); await note(); await cl('#obTrainNext');
    await note(); await cl('#obFoodSkip');
    await note(); await cl('#obMindSkip');
    // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. Both views are word-counted.
    await note(); await cl('#obHealth [data-hpc=asthma]'); await cl('#hpNext'); { const st = await stepWords(); if (st) seen.push({ id: 'obHealth safety', n: st.n }); } await cl('#obHealth [data-hps=none]'); /* 23 Dec 2026 (female brief, deliberate): bloods now follows the health step */ await note(); await cl('#obBloodsLater'); await note();
    const long = seen.filter(x => x.n > 40);
    check(`sign-up: no step over 40 words (${seen.map(x => `${x.id} ${x.n}`).join(', ')})`, !long.length, JSON.stringify(long));
    check('sign-up: the plan step is under 40 words', (seen.find(x => x.id === 'ob3')?.n ?? 99) < 40);
    const plan = await p.textContent('#obPlan');
    check('sign-up: the plan step still shows training, food and mind', /Training/i.test(plan) && /kcal/.test(plan) && /Mind/i.test(plan), plan);
    check('sign-up: email and lift numbers are one tap away, folded', !!(await p.$('#obExtras #welcomeEmail')) && !(await p.isVisible('#welcomeEmail')));
    await cl('#obDone'); await p.waitForTimeout(700);
    await p.goto('https://shred.local/'); await p.waitForTimeout(900);

    // Today's weight from Home: the field is on Home on a check-in day (here, the first weigh-in).
    check('Home: weigh-in field shows on a check-in day', await p.isVisible('#homeWeigh #hwKg'));
    check('Home: the weigh-in field has a label', await p.evaluate(() => { const i = document.querySelector('#hwKg'); return !!(i && (i.labels?.length || i.getAttribute('aria-label'))); }));
    await p.fill('#hwKg', '81.6'); await p.click('#hwKgSave'); await p.waitForTimeout(400);
    const w = await p.evaluate(() => (JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').food || {}).weights || []);
    check('Home: one tap saves the weigh-in', w.length === 1 && w[0].kg === 81.6, JSON.stringify(w));
    check('Home: the weigh-in card goes away once done today', !(await p.isVisible('#homeWeigh')));

    // The main tabs, before any fold is opened.
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
    const tr = await measure('#train');
    // 34: the three check-yourself tiles are visible, not folded (QK 2026-12-12).
    check(`Training: under 400 words and under 34 controls (${tr.words} words, ${tr.controls} controls)`, tr.words < 400 && tr.controls < 34);
    const kept = await p.evaluate(() => ['#bodyMapTile', '#postureTile', '#painLine', '#perfLabBtn', '#exLibTile'].filter(s => !document.querySelector(s)));
    check('Training: no tool removed', !kept.length, kept.join(' '));
    // QK 2026-12-12: programme first, then the check-yourself tiles, always visible (no "More" fold).
    // 15 Dec 2026 (launch brief §03/§04 replaces QK 2026-12-12 "always visible"): the check tools sit under "More training
    // tools", one tap away, so the landing screen leads with the week, the day's figures and today's workout.
    await p.evaluate(() => { const d = document.querySelector('#trainRest'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: simplify Training): where you train, tools and changing programme sit under one "More"
    check('Training: body map, movement test and posture check one tap away under More training tools', !!(await p.$('#trainMore #bodyMapTile')) && !!(await p.$('#trainMore [data-go=gait]')) && !!(await p.$('#trainMore #postureTile')) && await p.isVisible('#trainMore > summary'));
    check('Training: the programme comes before the check-yourself tiles', await p.evaluate(() => !!(document.querySelector('#progHero').compareDocumentPosition(document.querySelector('#checkTools')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    await p.click('#progSwitch > summary'); await p.waitForTimeout(200); // other programme types, one fold (QK 2026-12-11)
    check('Training: "Change programme" shows rehab; Performance lab is for athletes only', await p.isVisible('#painLine') && !(await p.isVisible('#perfLabBtn')));
    await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(600);
    const fd = await measure('#food');
    check(`Nutrition: under 350 words (${fd.words})`, fd.words < 350);
    await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(800);
    const mb = await measure('#brain');
    check(`Mind: under 2.5 phone screens tall (${mb.tall.toFixed(2)})`, mb.tall < 2.5);
    check('Mind: every game and lesson is still in the page', (await p.$$('#brain .game-card')).length === 7 && (await p.$$('.lesson-row')).length === 10);

    // Tap targets of at least 44 px on the five main tabs (QK's five tabs again, 17 Dec 2026).
    for (const t of ['today', 'train', 'food', 'longevity', 'brain']) {
      await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(500);
      const small = await p.evaluate(tab => { const root = document.querySelector('#' + tab);
        const vis = n => { const r = n.getBoundingClientRect(), cs = getComputedStyle(n); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !n.closest('[hidden]'); };
        return [...root.querySelectorAll('button, a, select, [role=button], summary')].filter(vis).filter(x => { const r = x.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; })
          .map(x => `${x.id || x.className}:${Math.round(x.getBoundingClientRect().width)}x${Math.round(x.getBoundingClientRect().height)}`); }, t);
      check(`${t}: every tap target is at least 44 × 44 px`, !small.length, small.slice(0, 8).join(' '));
    }
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
