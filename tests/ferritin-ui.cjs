// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Browser test: low ferritin on screen (js/connections-ui.js). One client, both ways: first with nothing reported
// (Today says "ask your doctor, nothing in your training changes"), then ticking what she noticed (the invitation,
// the links, the summary, a lighter day only by choice), unticking (links and the lighter day go at once), and the
// lab value corrected (everything goes). Run: NODE_PATH=<playwright> node tests/ferritin-ui.cjs  (SHOT=/path/prefix for screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', DAY = 864e5;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await setS(`S.profile.sex = 'female'; S.longevity ||= {}; S.longevity.bloods = [{ id: 'ferritin', si: 18, unit: 'µg/L', lo: 30, hi: 400, at: Date.now() - 3 * ${DAY} }];`);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);

    // Nothing reported.
    const home0 = await text('#cnHome');
    check('Today: "worth asking your doctor", and training does not change', await vis('#cnCard') && /Worth asking your doctor/.test(home0) && /Nothing in your training changes/.test(home0), home0);
    check('Today: no symptoms invented', !/tired|period|hair|shedding/i.test(home0), home0);
    check('no automatic lighter day or diet change', !(await S()).bloodPlan?.changes?.['ferritin:lighterDay'] && !(await S()).bloodPlan?.changes?.['ferritin:ironFoods']);
    await shot('today-none', '#cnHome');
    await tap('#cnHome [data-cn=open]'); await p.waitForTimeout(700);
    check('"See how this connects" opens the Bloods page panel', await vis('#cnPanel'), await p.evaluate(() => document.querySelector('.screen.on')?.id));
    const panel0 = await text('#cnPanel');
    check('panel: one link (the lab flag), the "Noticed any of these lately?" chips, no lighter-day choice', (await p.$$('#cnLinks li')).length === 1 && /Noticed any of these lately\?/.test(panel0) && !(await p.$('[data-cn=lighter]')), panel0);
    await p.evaluate(() => document.querySelectorAll('#cnPanel details').forEach(d => { d.open = true; }));
    const not = await text('#cnNot');
    check('"What this doesn\'t mean": no acne alert, no mood link, each with its reason', /acne/i.test(not) && /mood/i.test(not), not);
    check('no acne alert anywhere on the panel or Today', !/acne/i.test((await text('#cnLinks')) + home0));

    // She ticks what she noticed.
    for (const id of ['tired', 'shedding', 'heavy']) await tap(`#cnPanel [data-cn=tick][data-id=${id}]`);
    const panel1 = await text('#cnPanel');
    check('ticking: the invitation names exactly what she mentioned', /You also mentioned tiredness, hair shedding and heavier periods/.test(panel1), panel1);
    check('…links: lab flag, periods, tiredness, shedding', (await p.$$('#cnLinks li')).length === 4);
    const s1 = await S(); check('…ticks saved on the phone only, dated', ['tired', 'shedding', 'heavy'].every(k => !!s1.reported?.items?.[k]?.at), JSON.stringify(s1.reported || null));
    await tap('#cnPanel [data-cn=summary]');
    const sum = await p.inputValue('#cnSummary');
    check('summary for the doctor: result, what she noticed, questions, "Not a diagnosis"', /Ferritin 18/.test(sum) && /Heavier periods/.test(sum) && /Questions/.test(sum) && /Not a diagnosis/.test(sum), sum);
    await shot('bloods-panel', '#cnPanel');
    await p.fill('#cnSummary', sum + '\nMy own note.'); await p.waitForTimeout(200);
    check('her edit is kept', /My own note\./.test((await S()).reported?.summaryText || ''));
    await tap('#cnPanel [data-cn=lighter]');
    const ch1 = (await S()).bloodPlan?.changes?.['ferritin:lighterDay'];
    check('she chooses a lighter day: added, marked as chosen', ch1?.chosen === true, JSON.stringify(ch1 || null));

    // She corrects: no heavier periods, not tired.
    await tap('#cnPanel [data-cn=tick][data-id=heavy]');
    await p.evaluate(() => document.querySelectorAll('#cnPanel details').forEach(d => { d.open = true; }));
    const sum2 = await p.inputValue('#cnSummary').catch(() => '');
    check('unticking heavier periods: that link and the summary line go at once', (await p.$$('#cnLinks li')).length === 3 && !/period/i.test(sum2), sum2);
    await tap('#cnPanel [data-cn=tick][data-id=tired]');
    check('unticking tiredness: the lighter day she chose goes too', !(await S()).bloodPlan?.changes?.['ferritin:lighterDay']);

    // Today now shows the invitation (shedding only).
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(900);
    check('Today shows the invitation with what she still reports', /You also mentioned hair shedding\./.test(await text('#cnHome')), await text('#cnHome'));
    await shot('today-shedding', '#cnHome');

    // Lab value corrected.
    await setS(`S.longevity.bloods[0].si = 80;`); await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    check('lab value corrected to 80: the Today card is gone', !(await vis('#cnCard')));
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); await p.click('#lgBio [data-bio=bloods]').catch(() => {}); await p.waitForTimeout(600);
    check('…and the Bloods panel is gone', !(await p.$('#cnPanel')));
    check('…her reports stay hers', !!(await S()).reported?.items?.shedding);
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `ferritin-ui: ${fails} of ${count} FAILED` : `ferritin-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();
