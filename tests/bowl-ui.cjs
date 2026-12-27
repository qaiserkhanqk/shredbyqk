// My bowls on Nutrition, in a real browser (18 Dec 2026, QK: "build the My Bowl screen"). Synthetic data only.
// Save a katori from fill marks → work out a part fill → the result says ml, how good the estimate is, its biggest
// uncertainty and that it is not checked against weighed meals, and gives no grams → a scale weight shows as weighed →
// a mistake is shown in place without losing what was typed → delete. Also: the card sits above "What the app has
// learned", keeps it last, fits a 320 px phone, and has no axe-core WCAG A/AA violations inside it.
// Run: NODE_PATH=<playwright> AXE_PATH=<axe.min.js> node tests/bowl-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* optional below */ }
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => window.__shred.tab('food')); await p.waitForSelector('#foodBowls:not([hidden])', { timeout: 5000 }).catch(() => {});

    // 27 Dec 2026 (simpler Nutrition): these sit in one fold, "Plan, vitamins and weight".
    await p.evaluate(() => { const f = document.querySelector('#foodRest'); if (f) f.open = true; }); await p.waitForTimeout(200);
    const order = await p.evaluate(() => { const kids = [...document.querySelector('#foodRest').querySelectorAll('#foodBowls, #foodMemory')].filter(k => !k.hidden && k.offsetHeight > 0); return { bowls: kids.indexOf(document.getElementById('foodBowls')), mem: kids.indexOf(document.getElementById('foodMemory')), last: kids.filter(k => k.tagName !== 'INPUT').pop()?.id }; });
    check('My bowls is on Nutrition, above "What the app has learned", which stays last', order.bowls > -1 && order.bowls < order.mem && order.last === 'foodMemory', JSON.stringify(order));
    check('folded until opened, with nothing saved yet', !(await p.evaluate(() => document.getElementById('foodBowls').open)) && /My bowls/.test(await p.textContent('#foodBowls summary')));
    await tap('#foodBowls summary');
    check('empty: says none saved and offers to add one', await p.isVisible('#bwNone') && await p.isVisible('[data-bwadd]'));

    // Add from fill marks.
    await tap('[data-bwadd]');
    await p.fill('#bwName', "Ammi's katori"); await p.selectOption('#bwKind', 'katori');
    await p.check('input[name=bwHow][value=marks]'); await p.waitForTimeout(150);
    check('switching to fill marks keeps the name typed so far', (await p.inputValue('#bwName')) === "Ammi's katori" && (await p.inputValue('#bwKind')) === 'katori');
    // A mistake first: the second mark holds less than the first.
    await p.fill('[data-mh="0"]', '20'); await p.fill('[data-mm="0"]', '60'); await p.fill('[data-mh="1"]', '40'); await p.fill('[data-mm="1"]', '50');
    await tap('#bwForm button[type=submit]');
    check('a mistake is shown in place and nothing typed is lost', /Each higher mark should hold more/.test(await p.textContent('#bwErr')) && (await p.inputValue('[data-mm="1"]')) === '50' && (await p.inputValue('#bwName')) === "Ammi's katori");
    await p.fill('[data-mm="1"]', '150'); await p.fill('[data-mh="2"]', '55'); await p.fill('[data-mm="2"]', '230');
    await tap('#bwForm button[type=submit]');
    check('saved: listed with what it was measured by', /Ammi's katori/.test(await p.textContent('#foodBowls ul')) && /fill marks \(3\)/.test(await p.textContent('#foodBowls ul')));
    check('saved on this person\'s record', await p.evaluate(() => window.__shred.S.bowls?.vessels?.length === 1 && window.__shred.S.bowls.vessels[0].kind === 'katori'));

    // Work out a part fill.
    await p.fill('#bwHeight', '30'); await tap('[data-bwcalc]');
    const r1 = (await p.textContent('#bwResult')).replace(/\s+/g, ' ');
    check('a part fill: about 110 ml, a fair estimate, from the fill marks', /About 110 ml/.test(r1) && /Fair estimate, from your fill marks/.test(r1), r1);
    check('the height entered stays in its box after working it out', (await p.inputValue('#bwHeight')) === '30');
    check('it names its biggest uncertainty and says it is not checked against weighed meals', /Biggest uncertainty: how level the food sits/.test(r1) && /Not yet checked against weighed meals/.test(r1));
    check('no grams from volume: it points to the scale or a household measure', !/\d+ g\b/.test(r1) && /weigh it or use a household measure/.test(r1));
    await p.fill('#bwHeight', '30'); await p.fill('#bwScale', '118'); await tap('[data-bwcalc]');
    const r2 = (await p.textContent('#bwResult')).replace(/\s+/g, ' ');
    check('with a scale weight: the grams are shown as weighed', /120 g on your scale/.test(r2) && /Weighed/.test(r2) && !/Not yet checked/.test(r2), r2);
    await tap('[data-bwfull]');
    check('"It\'s full" uses the top mark', /About 230 ml/.test(await p.textContent('#bwResult')));

    // Layout and accessibility.
    await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(200);
    check('320 px: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const small = await p.evaluate(() => [...document.querySelectorAll('#foodBowls button, #foodBowls select, #foodBowls summary')].filter(e => e.offsetHeight && e.getBoundingClientRect().height < 24).map(e => e.outerHTML.slice(0, 60)));
    check('every control at least 24 px tall', small.length === 0, small.join(' | '));
    if (AXE && fs.existsSync(AXE)) {
      await p.addScriptTag({ path: AXE });
      await tap('[data-bwadd]'); await p.check('input[name=bwHow][value=size]');
      const v = await p.evaluate(async () => (await axe.run('#foodBowls', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(x => x.id));
      check('axe-core: no WCAG A/AA violations in My bowls (list, result and the add form)', v.length === 0, v.join());
      await tap('[data-bwcancel]');
    } else check('axe-core available (set AXE_PATH)', false);
    await p.setViewportSize({ width: 390, height: 844 });

    // Delete.
    await tap('[data-bwdel]');
    check('delete: gone from the list and the record, with a toast', await p.isVisible('#bwNone') && await p.evaluate(() => window.__shred.S.bowls.vessels.length === 0) && /deleted/.test(await p.textContent('#toast')));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.message); }
  await b.close();
  console.log(`bowl-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
