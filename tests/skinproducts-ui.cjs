// Skin products in the real app: step pop-up, product page, similar, ingredient, search, My products, skip, pregnancy.
// Run: node tests/skinproducts-ui.cjs   (SHOTS=folder saves pictures)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const outside = []; // photos asked for from outside the app: there must be none

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => { if (r.request().resourceType() === 'image') outside.push(r.request().url()); return r.abort(); });
    // The clock runs, but from Monday 28 Dec 2026, 10:00: a retinoid night in this routine. On an acid or rest night the
    // retinol serum is rightly not in the evening's steps or its Contains line, so the day must not depend on when this runs.
    await c.addInitScript(() => { const D = Date, gap = new D(2026, 11, 28, 10).getTime() - D.now(); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + gap); } static now() { return D.now() + gap; } }; });
    c.setDefaultNavigationTimeout(120000); // a busy Mac may load slowly; the checks keep their own limits
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const wait = (ms = 250) => p.waitForTimeout(ms), dlg = () => p.textContent('#spDlg'), view = () => p.getAttribute('#spDlg [data-view]', 'data-view');
    const shot = async n => { if (!process.env.SHOTS) return; await wait(100); await p.screenshot({ path: path.join(process.env.SHOTS, `${n}.png`) }); };
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageBand = '18+'; S.profile.healthFlags = []; });
    const toRoutine = async () => { await p.click('.tabs [data-tab=longevity]'); await wait(); await p.click('#longevity [data-go="skin"]'); await wait(400); };
    await toRoutine(); await p.click('#srStart'); await wait(400);
    for (const a of ['type|oily', 'sensitive|no', 'concerns|breakouts', 'concerns|pores', 'preg|no', 'rx|none']) await p.click(`[data-srq="${a}"]`);
    await p.click('#srSave'); await wait(400);
    const half = async x => { await p.click(`[data-sr=part][data-part=${x}]`); await wait(100); }, plan = () => p.textContent('#srPlan'); await half('am'); await shot('1-routine');
    check('every open step has a product button', await p.evaluate(() => { const r = [...document.querySelectorAll('#srPlan .sr-row')]; return r.length > 4 && r.every(x => x.querySelector('.sp-btn')); }));
    check('steps say what to do; the next one stands out with one big tick', await p.evaluate(() => { const n = document.querySelectorAll('#srAmToday .sr-row.now'), i = n[0]?.querySelector('input').getBoundingClientRect(); return n.length === 1 && /Wash your face/.test(n[0].textContent) && i.width >= 48 && i.height >= 48 && document.querySelectorAll('#srAmToday .sr-row.later').length >= 2; }));
    check('one half of the day at a time', !(await p.isVisible('#srPmToday')) && await p.isVisible('#srAmToday')); await half('pm'); check('Evening switches over', await p.isVisible('#srPmToday') && !(await p.isVisible('#srAmToday'))); await half('am');
    check('no products yet: no Contains line, only a plus on the shelf', !(await p.$('[data-srhas]')) && (await p.$$('.sr-shelf .sp-btn')).length === 1);

    // 30 Dec 2026 (QK): the app chooses. One product for each step, "Similar" one tap away, no list to search.
    await p.waitForSelector('#srAmToday [data-choice]');
    check('Your routine shows a chosen product for each open morning step', await p.evaluate(() => { const r = [...document.querySelectorAll('#srAmToday .sr-row')]; return r.length > 2 && r.every(x => x.querySelector('[data-choice]') && x.querySelector('.muted')?.textContent.trim()); }));
    const choice = await p.getAttribute('[data-srprod="am|Cleanse"]', 'data-choice');
    await p.click('[data-srprod="am|Cleanse"]'); await p.waitForSelector('#spDlg[open] .sp-mine'); await shot('2-step');
    check('step pop-up: the same one product, Use this, Similar, Done, Skip today; no list, no search', await p.getAttribute('#spDlg .sp-mine', 'data-pick') === choice && await p.evaluate(() => ['take', 'others', 'done', 'skip'].every(a => document.querySelector(`#spDlg [data-sp=${a}]`))) && !(await p.$$('#spDlg .sp-card')).length && !(await p.$('#spDlg [data-sp=find]')));
    await p.click('[data-sp=others]'); await wait(); await shot('2b-similar'); check('Similar: other products for the step, not the same one', await view() === 'others' && (await p.$$('#spDlg .sp-card')).length >= 6 && !(await p.$(`#spDlg .sp-card[data-id="${choice}"]`)));
    await p.click('#spDlg .sp-card'); await wait(); await shot('3-product');
    const order = await p.evaluate(() => { const y = q => document.querySelector(q)?.getBoundingClientRect().top ?? -1; return [y('#spDlg h2'), y('.sp-pic.huge'), y('.sp-verdict'), y('.sp-good'), y('.sp-ings'), y('#spDlg .sp-grid'), y('[data-sp=wrong]')]; });
    check('product page order: name, picture, verdict, benefits, ingredients, similar, something wrong', order.every((v, i) => v >= -5000 && v !== -1 && (!i || v > order[i - 1])), order.join());
    check('product page: verdict word, use, credit', await view() === 'product' && /No clash found/.test(await p.textContent('.sp-verdict')) && /Use this/.test(await dlg()) && /Open Beauty Facts/.test(await dlg()));
    check('product page: the picture is ours, or a drawn pack that says so', await p.evaluate(() => { const h = document.querySelector('.sp-pic.huge'), i = h.querySelector('img'), t = document.querySelector('#spDlg').textContent; return i ? i.complete && i.naturalWidth >= 720 && /Photo \(edited\): Open Beauty Facts, CC BY-SA 3\.0/.test(t) && !!document.querySelector('#spDlg a[href*="creativecommons.org/licenses/by-sa/3.0"]') && !!document.querySelector('#spDlg a[href*="odbl/1-0"]') : !!h.querySelector('svg .sp-words') && /Drawing, not the real pack/.test(t); }));
    check('four benefits at most', (await p.$$('.sp-good li')).length <= 4);
    const tab = async k => { await p.click(`[data-sp=tab][data-k=${k}]`); await wait(100); return p.evaluate(() => [...document.querySelectorAll('.sp-ings li')].map(l => l.className)); };
    check('ingredients: Helpful shows helpful, Watch shows watch, All shows all', (await tab('helpful')).every(c => c === 'helpful') && (await tab('watch')).every(c => c === 'watch' || c === '') && (await tab('all')).length > 0); await p.evaluate(() => document.querySelector('.sp-ings').scrollIntoView({ block: 'center' })); await shot('3b-ingredients');
    check('similar says ingredients shared, never a copy', /\d+ of \d+ ingredients shared/.test(await dlg()) && !/dupe|identical|copy of/i.test(await dlg()));
    const name = await p.textContent('#spDlg h2'); await p.evaluate(() => document.querySelector('#spDlg .sp-grid').scrollIntoView()); await shot('4-similar');
    await p.click('#spDlg .sp-grid .sp-card'); await wait(); check('similar opens its own page', await p.textContent('#spDlg h2') !== name);
    await p.click('[data-sp=back]'); await wait(); check('back returns to the product', await p.textContent('#spDlg h2') === name);
    // Compare two
    await p.click('[data-sp=compare]'); await wait(); await shot('4b-compare-pick'); await p.click('#spDlg .sp-grid .sp-card'); await wait(); await shot('4c-compare');
    check('compare: two on top, the same rows for both', await view() === 'compare' && (await p.$$('.sp-cmp thead .sp-card')).length === 2 && /For you[\s\S]*Fragrance[\s\S]*Drying alcohol/.test(await p.textContent('.sp-cmp')) && await p.evaluate(() => [...document.querySelectorAll('.sp-cmp td')].every(t => t.textContent.trim())));
    check('compare fits the phone', await p.evaluate(() => { const d = document.querySelector('#spDlg'); return d.scrollWidth <= d.clientWidth; }));
    await p.click('[data-sp=other]'); await wait(); await p.click('[data-sp=find]'); await wait(); await p.click('#spResults .sp-card >> nth=3'); await wait(); check('compare with one from the search', await view() === 'compare' && (await p.$$('.sp-cmp thead .sp-card')).length === 2);
    await p.click('[data-sp=back]'); await wait(); check('back from Compare is the product again', await p.textContent('#spDlg h2') === name);
    await p.click('[data-sp=use]'); await wait(); check('use: back on the step, product shown', await view() === 'step' && !!(await p.$('.sp-mine')));
    await p.click('[data-sp=done]'); await wait();
    check('Done closes and ticks the step', !(await p.$('#spDlg[open]')) && await p.isChecked('[data-srtick="am|Cleanse"]'));
    check('the evening cleanse shows the same product, and it is on the shelf', !/choose a product/.test(await p.getAttribute('[data-srprod="pm|Cleanse"]', 'aria-label')) && (await p.$$('.sr-shelf [data-srshelf]')).length === 1); await shot('5-routine-with-product');
    await p.click('[data-srshelf]'); await wait(); check('shelf: a tap opens the product page', await view() === 'product'); await p.click('[data-sp=close]'); await wait();

    await p.click('[data-srprod="am|Moisturise"]'); await wait(); await p.click('[data-sp=skip]'); await wait();
    check('Skip today: shown as skipped, not ticked', /skipped/.test(await p.textContent('#srAmToday .skip')) && !(await p.isChecked('[data-srtick="am|Moisturise"]')));
    await p.click('[data-sr=all][data-part=am]'); await wait();
    check('All done leaves the skipped step', !(await p.isChecked('[data-srtick="am|Moisturise"]')) && await p.isChecked('[data-srtick="am|Sunscreen (SPF 30+)"]')); await shot('5b-all-done');

    await p.click('[data-sr=shelf]'); await wait(); await shot('6-my-products'); check('My products lists it', /I use/.test(await dlg()));
    await p.click('[data-sp=find]'); await wait(); await shot('7-browse');
    check('browse: two a row, a count, Korean first', await p.evaluate(() => { const c = [...document.querySelectorAll('#spResults .sp-card')].map(x => x.getBoundingClientRect()); return c.length === 30 && Math.abs(c[0].top - c[1].top) < 2 && c[2].top > c[0].top; }) && /^\d{3} products/.test((await p.textContent('#spResults')).trim()));
    await p.click('[data-sp=page]'); await wait(); check('Show more adds more', (await p.$$('#spResults .sp-card')).length === 60);
    await p.click('[data-sp=filters]'); await wait(); await shot('7b-filter'); const krN = +(await p.textContent('[data-f=from][data-k=kr] span'));
    await p.click('[data-f=from][data-k=kr]'); await wait(100); const show = +(await p.textContent('.sp-foot .cta')).replace(/\D/g, ''); await p.click('[data-f=plain]'); await wait(100); await p.click('[data-f=has][data-k=niacinamide]'); await wait(100); await p.click('.sp-foot .cta'); await wait();
    check('filter: the count is what it shows, and the choices stay on the page', krN > 100 && show === krN && /Korean/.test(await dlg()) && /No fragrance/.test(await dlg()) && await view() === 'find'); await shot('7c-filtered');
    await p.click('[data-sp=unfilter][data-f=plain]'); await wait(100); check('a filter comes off with one tap', !/No fragrance/.test(await dlg())); await p.click('[data-sp=back]'); await wait(); await p.click('[data-sp=find]'); await wait();
    await p.fill('#spQ', 'cosrx retinol'); await wait(400);
    check('search finds the COSRX retinol', /Retinol 0\.5/.test(await p.textContent('#spResults')));
    await p.click('#spResults .sp-card'); await wait(); check('retinol without a sunscreen: says add one, on the page', /add a broad-spectrum SPF/.test(await p.textContent('#spDlg [data-clash=noSpf]'))); await p.click('[data-sp=ing]'); await wait(); await shot('8-ingredient');
    check('ingredient page lists products', await view() === 'ing' && (await p.$$('#spDlg .sp-card')).length > 1);
    await p.click('[data-sp=back]'); await wait(); await p.click('[data-sp=mark][data-k=no]'); await wait(); await p.click('[data-sp=ing]'); await wait();
    check('Fail: no longer offered', !/Retinol 0\.5/.test(await dlg()));
    await p.click('[data-sp=back]'); await wait(); await p.click('[data-sp=back]'); await wait(); await p.fill('#spQ', 'zzqq'); await wait(400);
    check('nothing found: add my own', /Add my own/.test(await p.textContent('#spResults')));

    // Not in our list: the number is looked up, then checked by the member.
    let asked = ''; await c.route('https://world.openbeautyfacts.org/api/**', r => { asked = r.request().url(); return r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify({ status: 1, product: { product_name: 'Test <b>Glow</b> Serum', brands: 'Brandy', ingredients_text: 'Aqua, Glycerin, Rétinol, Parfum, Cetyl Alcohol, Squalane, Betaine, Panthenol' } }) }); });
    await p.fill('#spQ', '8801234567893'); await wait(400); await p.click('[data-sp=online]'); await p.waitForSelector('#spName'); await wait(200); await shot('9-found-online');
    check('look-up: only the number is sent; name, kind and ingredients are filled in', /product\/8801234567893\.json/.test(asked) && await p.inputValue('#spName') === 'Brandy Test Glow Serum' && !!(await p.$('[data-sp=kind][data-k=serum].on')) && /Retinol/.test(await p.inputValue('#spText')));
    await p.click('[data-sp=keep]'); await wait(); await shot('9b-own-product');
    check('own product: the same page and checks', await view() === 'product' && (await p.$$('.sp-ings li')).length > 4 && /Allergies:[\s\S]*Parfum/.test(await p.textContent('[data-react]')) && !/Cetyl/.test(await p.textContent('[data-react]')));
    await p.click('[data-sp=use]'); await wait(); check('add: a note with Undo', /Added to your routine/.test(await dlg()) && !!(await p.$('[data-sp=undo]')));
    await p.click('[data-sp=edit]'); await wait(); await p.fill('#spName', 'Glow Two'); await p.click('[data-sp=save]'); await wait(); check('change: the new name is used in the routine too', /Glow Two/.test(await p.textContent('#spDlg h2')) && await p.evaluate(() => window.__shred.S.beauty.skin.routine.products.some(m => m.name === 'Brandy Glow Two')));
    await p.click('[data-sp=close]'); await wait(); await half('pm'); await shot('10-routine-contains');
    check('Contains line, and one line when an ingredient is tapped', /Retinoid/.test(await p.textContent('#srPlan [data-part=pm] [data-srhas]')) && await (async () => { await p.click('#srPlan [data-part=pm] [data-sring=retinoid]'); await wait(100); return /Evenings only/.test(await p.textContent('#srPlan [data-part=pm] .sr-hasline')); })()); await shot('10b-contains-open');

    // Something wrong with our copy
    await half('am'); await p.click('[data-srshelf^=obf]'); await wait(); await p.click('[data-sp=wrong]'); await wait(); await shot('11-wrong'); await p.click('[data-sp=fix]'); await wait(); await p.fill('#spFix', 'Water, Glycerin, Limonene'); await p.click('[data-sp=savefix]'); await wait();
    check('a corrected list is used on the page', /Limonene/.test(await p.textContent('.sp-ings')) && /Not checked|Ask first/.test(await p.textContent('.sp-verdict')));
    await p.click('[data-sp=wrong]'); await wait(); await p.click('[data-sp=unfix]'); await wait(); check('and can be taken back', !/Limonene/.test(await p.textContent('.sp-ings'))); await p.click('[data-sp=close]'); await wait();

    // Pregnant: retinol is a clear stop, before and after adding.
    await p.evaluate(() => { const r = window.__shred.S.beauty.skin.routine; r.answers = { ...r.answers, preg: 'pregnant' }; }); await half('pm');
    check('pregnant: my retinol shows Stop on the first screen and leaves its step and the Contains line', /Retinoids are not for use/.test(await p.textContent('#srPlan [data-srstop]')) && !!(await p.$('.sr-stopdot')) && !/Retinoid/.test(await p.textContent('#srPlan [data-part=pm] [data-srhas]').catch(() => ''))); await shot('12-pregnant-routine');
    check('pregnant: the Stop warning is above the steps', await p.evaluate(() => document.querySelector('#srPlan [data-srstop]').getBoundingClientRect().top < document.querySelector('#srPlan .seg').getBoundingClientRect().top));
    await p.click('.sr-shelf [data-sr=find]'); await wait(); await p.fill('#spQ', 'cosrx retinol'); await wait(400);
    check('pregnant: marked Stop in the search', /Stop/.test(await p.textContent('#spResults'))); await p.click('#spResults .sp-card'); await wait(); await shot('13-pregnant');
    check('pregnant: the page says Stop, no benefits, no "Use this", no how-to for retinol', /^Stop/.test(await p.textContent('.sp-verdict')) && !(await p.$('.sp-good')) && !/Use this/.test(await dlg()) && !/At night only/.test(await dlg()));
    // Seen on 29 Dec 2026: "Stop" took the colours of the app's own .stop button and could not be read.
    const readable = q => p.evaluate(q => { const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, num = c => (c.match(/[\d.]+/g) || []).map(Number);
      const bg = e => { for (; e; e = e.parentElement) { const c = num(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > .9) return c.slice(0, 3); } return [0, 0, 0]; };
      const els = [...document.querySelectorAll(q)].filter(e => e.offsetParent); return els.length > 0 && els.every(e => { const x = lum(num(getComputedStyle(e).color).slice(0, 3)), y = lum(bg(e)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) >= 4.5; }); }, q);
    check('pregnant: every word of the warning can be read', await readable('#spDlg .sp-verdict, #spDlg .sp-verdict b, #spDlg .sp-verdict span, #spDlg .sp-say'));
    { const g = await p.$('#spDlg [data-sp=ing][data-g=retinoid]'); check('pregnant: the retinoid page can be opened', !!g); if (g) { await g.click(); await wait(); check('pregnant: the retinoid page offers no product and gives no how-to', !(await p.$$('#spDlg .sp-card')).length && !/pea-sized|At night only/.test(await dlg())); await p.click('[data-sp=back]'); await wait(); } }
    { const lang = l => p.evaluate(l => { (window.__shred.S.food ||= {}).lang = l; document.dispatchEvent(new CustomEvent('qk:lang', { detail: { lang: l } })); }, l); await lang('ur'); await wait();
      const ur = await p.evaluate(() => { const d = document.querySelector('#spDlg'), out = [], w = document.createTreeWalker(d, 4); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement; if (e.offsetParent && !e.closest('[data-no-ur], textarea, a, .eyebrow') && /[A-Za-z]{3}/.test(n.nodeValue) && !/[\u0600-\u06FF]|ODbL/.test(n.nodeValue)) out.push(n.nodeValue.trim()); } return { dir: d.dir, out }; });
      check('Urdu: the product page is right to left with no English line left', ur.dir === 'rtl' && !ur.out.length, JSON.stringify(ur)); await shot('14-urdu'); await lang('en'); await wait(); }
    await p.click('[data-sp=use]'); await wait(); await p.keyboard.press('Escape'); await wait();
    check('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click('[data-sr=shelf]'); await wait(); await shot('14-my-products'); check('My products: Stop can be read on the cards', await readable('#spDlg .sp-v')); check('a fail never says it is fine on its card', await p.evaluate(() => { const b = [...document.querySelectorAll('#spDlg > b, #spDlg .stack > b')].find(x => x.textContent === 'Fails'); return !b || [...b.nextElementSibling.querySelectorAll('.sp-v')].every(v => /^(Fail|Stop|Ask first)$/.test(v.textContent)); })); await p.click('[data-sp=close]');
    await wait(800); await p.reload(); await wait(1500);
    check('kept after a restart', await p.evaluate(() => window.__shred.S.beauty.skin.routine.products.length === 3 && window.__shred.S.beauty.skin.routine.own.length === 1));
    check('no product photo is asked for from outside, even for an old saved row', await p.evaluate(async () => { const { picHTML } = await import('/js/skinproducts-ui.js'); return !/<img/.test(picHTML({ name: 'X', kind: 'serum', pic: 'https://images.openbeautyfacts.org/images/products/1.jpg' })); }) && !outside.length, outside[0]);
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} failed` : 'skin products screens: all passed'); process.exit(fails ? 1 : 0);
})();
