// Urdu for the cards added 22–23 Dec 2026 (js/ur-cards.js, js/ur-cards-dict.js), in the real app: the language set in Me
// turns the health question, the safety check, the Health profile and Food settings into Urdu, right-to-left, with no
// English left in those cards, and switching back restores every word. Synthetic person only.
// Run (through the shared lock): run-browser.sh "$PWD" tests/ur-cards-ui.cjs Asia/Dubai
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 500)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1';
// English words left in a card: Latin words of 3+ letters, outside inputs, figures and the things that stay as they are.
const leftover = (p, sel) => p.evaluate(s => { const root = document.querySelector(s); if (!root) return ['(no ' + s + ')']; const out = [];
  const KEEP = /^(PCOS|PMOS|QK|SPF|CRP|Longevity|Mind|Cycle|kcal|PMID|doi|NICE|HbA1c|LDL|HDL|TSH|ALT|AST|IBS|FODMAP|mmol|metformin)$/;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const el = n.parentElement; if (!el || el.closest('script, style, textarea, select, .num, .data, [hidden], [data-no-ur]') || !el.getClientRects().length) continue;
    const words = (n.nodeValue.replace(/(ماخذ|Source):.*$/s, '').match(/[A-Za-z]{3,}/g) || []).filter(x => !KEEP.test(x)); if (words.length) out.push(n.nodeValue.trim().slice(0, 70)); }
  return out; }, sel);
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block' });
  await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  try {
    await p.clock.install({ time: new Date('2026-12-23T09:00:00+04:00') });
    await p.goto('https://shred.local/'); await p.waitForTimeout(600);
    await signUp(p, { route: 'physical', gender: 'woman', name: 'Sana', health: { ids: ['diabetes', 'asthma'], meds: 'metformin', safety: [] } });
    await p.waitForFunction(k => !!JSON.parse(localStorage.getItem(k) || '{}').profile, KEY, { timeout: 20000 });
    const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(700); };

    /* ---- English first: nothing is touched ---- */
    await go('progress');
    check('Me has one "App language" choice, English by default', await p.evaluate(() => document.querySelector('#pAppLang')?.value) === 'en' && await p.evaluate(() => document.documentElement.dataset.cardLang) === 'en');
    await p.evaluate(() => { for (let e = document.querySelector('#hpCard'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }); await p.waitForTimeout(300);
    const enCard = await p.evaluate(() => document.querySelector('#hpCard')?.textContent || '');
    check('the Health profile card is in English and left-to-right', /[A-Za-z]{4}/.test(enCard) && !/[\u0600-\u06FF]/.test(enCard) && await p.evaluate(() => !document.querySelector('#hpCard')?.hasAttribute('dir')), enCard.slice(0, 120));

    /* ---- Urdu from Me ---- */
    await p.evaluate(() => { const s = document.querySelector('#pAppLang'); s.value = 'ur'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(500);
    check('the choice is saved as the app\'s one language (the same one Nutrition uses)', (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).food?.lang, KEY)) === 'ur');
    const hp = await p.evaluate(() => { const el = document.querySelector('#hpCard'); return { dir: el?.getAttribute('dir'), lang: el?.getAttribute('lang'), ur: el?.classList.contains('ur'), text: el?.textContent || '' }; });
    check('Health profile: Urdu script, right-to-left, lang="ur"', hp.dir === 'rtl' && hp.lang === 'ur' && hp.ur && /[\u0600-\u06FF]{3}/.test(hp.text), hp);
    check('Health profile: no English left in view', (await leftover(p, '#hpCard')).length === 0, await leftover(p, '#hpCard'));
    check('her own words are never translated: the medicine she typed is as she typed it', /metformin/.test(hp.text));
    check('respectful address on screen: "aap", never "tum"', !/(^|\s)(تم|تمہارا|تمہاری|تمہارے)(\s|$)/.test(hp.text));
    // Open the card's editor (the health question again) and read it in Urdu.
    if (await p.$('#hpEdit')) { await p.click('#hpEdit'); await p.waitForTimeout(500);
      check('the health question, reopened from Me, is in Urdu with no English left', (await leftover(p, '#hpCard')).length === 0 && /[\u0600-\u06FF]{3}/.test(await p.textContent('#hpCard')), await leftover(p, '#hpCard'));
      const clipped = await p.evaluate(() => [...document.querySelectorAll('#hpCard button, #hpCard label, #hpCard p')].filter(e => e.getClientRects().length && getComputedStyle(e).overflowX !== 'visible' && (e.scrollWidth > e.clientWidth + 2)).map(e => e.textContent.trim().slice(0, 30)));
      check('375 px wide: no Urdu line is cut off or wider than its box', clipped.length === 0 && await p.evaluate(() => document.scrollingElement.scrollWidth - innerWidth <= 1), clipped);
      const small = await p.$$eval('#hpCard button', bs => bs.filter(x => x.getClientRects().length).map(x => Math.round(x.getBoundingClientRect().height)).filter(h => h < 44));
      check('buttons are still at least 44 px tall in Urdu', small.length === 0, small);
    } else check('the Health profile card has a button to change answers', false, hp.text.slice(0, 200));

    /* ---- Food settings follow the same choice ---- */
    await go('food'); await p.waitForTimeout(900);
    const fp = await p.evaluate(() => { const el = document.querySelector('#foodPrefs'); if (!el) return null; const fs = document.querySelector('#foodSettings'); if (fs) fs.open = true; /* 27 Dec 2026: one Food settings fold */ const d = el.querySelector('details'); if (d) d.open = true; return { dir: el.getAttribute('dir') }; });
    await p.waitForTimeout(400);
    check('Food settings: right-to-left and in Urdu', !!fp && fp.dir === 'rtl' && /[\u0600-\u06FF]{3}/.test(await p.textContent('#foodPrefs')), fp);
    check('Food settings: no English left in view', (await leftover(p, '#foodPrefs')).length === 0, await leftover(p, '#foodPrefs'));
    check('Nutrition itself is in Urdu too: one language, not two switches', await p.evaluate(() => document.querySelector('#food').classList.contains('ur') && document.querySelector('#food').dir === 'rtl'));
    // A toast from these modules is translated as well.
    await p.evaluate(() => { const t = document.querySelector('#toast'); t.textContent = 'Removed. Your plan is careful again.'; t.hidden = false; }); await p.waitForTimeout(200);
    check('a notice from these cards is shown in Urdu', /[\u0600-\u06FF]{3}/.test(await p.textContent('#toast')) && !/[A-Za-z]{3}/.test(await p.textContent('#toast')), await p.textContent('#toast'));

    /* ---- Home's morning rows ---- */
    await go('today'); await p.click('#readyCard [data-feel=ok]').catch(() => {}); await p.waitForTimeout(700);
    if (await p.isVisible('#morningRest').catch(() => false)) check('Home\'s morning rows are in Urdu', (await leftover(p, '#morningRest')).filter(t => !/Very low|Low|Okay|Good|Great/.test(t)).length === 0 && /مزاج/.test(await p.textContent('#morningRest')), await leftover(p, '#morningRest'));

    /* ---- back to English: every word restored ---- */
    await go('progress');
    await p.evaluate(() => { const s = document.querySelector('#pAppLang'); s.value = 'en'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(500);
    const back = await p.evaluate(() => ({ dir: document.querySelector('#hpCard')?.getAttribute('dir'), text: document.querySelector('#hpCard')?.textContent || '', any: !!document.querySelector('[data-urroot], [data-urt]') }));
    check('switching back to English restores the cards, with no Urdu and no right-to-left left behind', back.dir === null && !back.any && !/[\u0600-\u06FF]/.test(back.text) && /[A-Za-z]{4}/.test(back.text), back);
    check('no JavaScript errors', !errs.length, errs.slice(0, 3).join(' | '));
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
