// Nutrition in Urdu (the page's اردو button) on the SHIPPED defaults (Studio + short sign-up). 21 Dec 2026, QK 4.7 brief,
// found by the mobile walkthrough (tools/walkthrough.cjs shot 08, B2-4): with the page right to left, the water figure
// "0 L / 2 L" showed as "L / 2 L 0", English sentences showed their full stop first (".Nothing logged yet today"), and the
// day strip opened on its oldest days with today off screen (its scroll code assumes left-to-right scrolling, and the
// "load earlier weeks" check kept firing). Checks read on-screen positions of characters, which is what a person sees.
// Synthetic person, browser emulation (headless Chromium), not a device result. SHRED_ROOT=<checkout> for before/after.
process.env.SHRED_DEFAULT_FLAGS = '1';
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const TZ = process.env.TZ || 'Asia/Karachi';

// Left edge (px) of the first, last and second-to-last visible character of the first text node in an element, as drawn.
const ENDS = el => {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: t => t.textContent.trim() ? 1 : 3 });
  const t = w.nextNode(); if (!t) return null;
  const s = t.textContent, a = s.search(/\S/), z = s.length - 1 - [...s].reverse().join('').search(/\S/);
  const x = i => { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); return r.getBoundingClientRect().left; };
  return { first: s[a], last: s[z], firstX: x(a), lastX: x(z), prev: s[z - 1], prevX: x(z - 1) }; // prev: the letter before the last
};

(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: TZ });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { state: 'visible', timeout: 20000 });
    await signUp(p, { route: 'physical', short: true, name: 'Sana' }); await p.waitForTimeout(800);
    await p.evaluate(() => window.__shred.tab('food')); await p.waitForSelector('#foodLang', { state: 'visible', timeout: 15000 });
    const before = await p.$$eval('#food .fcal-d', els => els.length);

    await p.click('#foodLang'); await p.waitForTimeout(800);
    check('Urdu: the page is right to left', await p.$eval('#food', e => e.dir) === 'rtl');
    check('Urdu: the heading is in Urdu', /[\u0600-\u06FF]/.test(await p.$eval('#food h1', e => e.textContent)));

    // The Studio summary at the top of the page repeats the water figure in a plain <dd> (js/studio-home.js food()); the
    // classic #waterNow lower down already had a left-to-right rule (css/styles.css .ur .data). Both are checked.
    const WATER_DD = `[...document.querySelectorAll('#food .st-macros dt')].find(d => d.textContent.trim() === 'Water')?.nextElementSibling`;
    for (const [where, sel] of [['top summary', WATER_DD], ['water card', `document.querySelector('#waterNow')`]]) {
      const w = await p.evaluate(`(() => { const el = ${sel}; return el ? { text: el.textContent.trim(), ...(${ENDS})(el) } : null; })()`);
      check(`Urdu: water figure in the ${where} reads "0 L / 2 L" left to right`, !!w && w.first === '0' && w.firstX < w.lastX, JSON.stringify(w));
    }

    const pEnds = await p.evaluate(`(() => { const el = [...document.querySelectorAll('#food p')].find(e => /^Nothing logged yet today/.test(e.textContent.trim())); return el ? (${ENDS})(el) : null; })()`);
    check('Urdu: an English sentence keeps its full stop at the end', !!pEnds && pEnds.last === '.' && pEnds.lastX > pEnds.prevX, JSON.stringify(pEnds));
    const capEnds = await p.evaluate(`(() => { const el = document.querySelector('#food .st-plate figcaption'); return el ? (${ENDS})(el) : null; })()`);
    check('Urdu: the plate caption keeps its full stop at the end', !!capEnds && capEnds.last === '.' && capEnds.lastX > capEnds.prevX, JSON.stringify(capEnds));

    const strip = await p.evaluate(() => { const s = document.querySelector('#food .fcal-strip'), now = s?.querySelector('.now'); if (!s || !now) return null;
      const a = s.getBoundingClientRect(), r = now.getBoundingClientRect(); return { visible: r.left >= a.left - 1 && r.right <= a.right + 1, cells: s.querySelectorAll('.fcal-d').length }; });
    check('Urdu: today is on screen in the day strip', !!strip && strip.visible, JSON.stringify(strip));
    check('Urdu: switching language does not load extra past weeks', !!strip && strip.cells === before, JSON.stringify({ before, after: strip?.cells }));

    await p.click('#foodLang'); await p.waitForTimeout(600);
    check('English again: the page is left to right', await p.$eval('#food', e => e.dir) === 'ltr');
    const wEn = await p.evaluate(`(${ENDS})(document.querySelector('#waterNow'))`);
    check('English again: water figure unchanged', !!wEn && wEn.first === '0' && wEn.firstX < wEn.lastX, JSON.stringify(wEn));
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `food-urdu-rtl: ${fails} of ${n} failed` : `food-urdu-rtl: all ${n} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
