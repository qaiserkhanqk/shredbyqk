// Nutrition "left" bar isolation (overnight UX audit, 18 Dec 2026, P1 "Nutrition regression risk"). Failing-first.
// The thin remaining-macros bar (#foodLeftBar) is position:fixed and follows an IntersectionObserver on the day summary.
// It must only ever show on the Nutrition screen, for today, while the summary is scrolled away and nothing sits on
// top of the screen; it must never cover the field being typed into, the bottom tabs, a sheet, or another tab; and in
// calorie-free mode it must never show (or speak) a calorie number. Synthetic local profile only; remote calls stubbed.
// Run: NODE_PATH=…/node_modules node tests/food-bar-isolation.cjs   (SHOTS=<dir> saves the bar at 375×667 and 390×844)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); ok ? passes++ : fails++; };
const SHOTS = process.env.SHOTS ? path.resolve(ROOT, process.env.SHOTS) : null;

async function open(b, { w = 390, h = 844, noCal = null } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts|openai|anthropic/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(async ({ noCal }) => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 34, sex: 'male', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 });
    if (noCal === 'profile') S.profile.noCalories = true; // the sign-up "Hide calories" choice
    if (noCal === 'prefs') (S.prefs ||= {}).noCalories = true; // Nutrition → Your targets → Calorie-free
    S.food ||= {}; S.food.log = [];
    const N = await import('/js/nutrition.js'); S.profile.kcalAdjust = 2400 - N.targets(S.profile).kcal;
    const at = Date.now() - 3 * 3600e3;
    S.food.log.push({ ref: { t: 'bc', id: 'bar-fixture' }, opts: {}, source: 'fixture', id: 'bx1', at, name: 'Bar fixture lunch', label: '1 plate', kcal: 760, protein: 41, carbs: 90, fat: 22, fibre: 6, low: 730, high: 790, meal: 'Lunch' });
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, { noCal });
  await p.reload(); await p.waitForTimeout(700);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  return { c, p, errs };
}

// What the bar is doing right now, measured from rendered pixels, hit testing and text.
const probe = p => p.evaluate(() => {
  const bar = document.querySelector('#foodLeftBar'), r = bar.getBoundingClientRect(), cs = getComputedStyle(bar);
  const painted = !!bar.getClientRects().length && r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight;
  const hitBar = painted && !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#foodLeftBar');
  const navOk = [...document.querySelectorAll('.tabs nav button')].filter(x => x.getClientRects().length).every(x => { const q = x.getBoundingClientRect(); return document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest('button') === x; });
  const screen = document.querySelector('.screen.on')?.id;
  return { painted, hitBar, navOk, screen, rect: { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }, text: bar.textContent.replace(/\s+/g, ' ').trim(), hidden: bar.hidden };
});
const scrollPast = p => p.evaluate(() => { const s = document.querySelector('#foodToday').getBoundingClientRect(); window.scrollTo(0, scrollY + s.bottom + 60); });
const settle = p => p.waitForTimeout(250);

(async () => {
  const b = await launch();
  // ---------- default mode, 390×844 ----------
  {
    const { c, p, errs } = await open(b);
    let s = await probe(p);
    check('top of Nutrition: the bar is not shown while the summary is in view', !s.painted, s);
    await scrollPast(p); await settle(p); s = await probe(p);
    check('scrolled past the summary: the bar shows with what is left', s.painted && /left|above/i.test(s.text), s);
    check('scrolled: every bottom tab is still hit-testable at its centre', s.navOk, s);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'food-bar-390x844.png'), clip: { x: 0, y: 0, width: 390, height: 844 } }); }

    // keyboard search: focus with Tab-free API (keyboard focus), type; the field must not be under the bar
    await p.focus('#foodSearch'); await p.keyboard.type('chai'); await settle(p);
    const cov = await p.evaluate(() => { const i = document.querySelector('#foodSearch').getBoundingClientRect(); const hit = document.elementFromPoint(i.left + 20, i.top + i.height / 2); return { top: Math.round(i.top), onInput: hit === document.querySelector('#foodSearch') || !!hit?.closest('.search-wrap') }; });
    s = await probe(p);
    check('keyboard search: the search field is not under the bar', cov.onInput, { cov, bar: s.rect });
    check('keyboard search: while a text field on Nutrition has focus (phone keyboard up) the bar steps aside', !s.painted, s);
    const res = await p.$$('#foodResults [data-ref]');
    check('search "chai" finds results', res.length > 0);

    // portion sheet: the bar must not sit above the sheet or take its taps
    if (res.length) { await res[0].click(); await settle(p); }
    s = await probe(p);
    const sheetOpen = await p.isVisible('#foodSheet');
    check('portion sheet opens', sheetOpen);
    check('portion sheet open: the sheet is on top (the bar takes no taps and sits under the scrim)', !s.hitBar, s);
    await p.keyboard.press('Escape'); await settle(p);
    if (await p.isVisible('#foodSheet')) { await p.evaluate(() => { document.querySelector('#foodSheet').hidden = true; }); }
    await p.fill('#foodSearch', ''); await p.evaluate(() => document.activeElement?.blur()); await settle(p);

    // change date: a past day shows no "left" bar and no today totals
    await p.evaluate(() => window.scrollTo(0, 0)); await settle(p);
    await p.click('#foodCal [data-calday="1"]'); await settle(p);
    await scrollPast(p); await settle(p); s = await probe(p);
    check('yesterday picked, scrolled: no bar (no today totals for another date)', !s.painted && !/left|above/i.test(s.text), s);
    await p.evaluate(() => window.scrollTo(0, 0)); await settle(p);
    await p.click('#foodCal [data-calday="0"]'); await settle(p);

    // rapid tab switching from a scrolled Nutrition screen
    await scrollPast(p); await settle(p);
    for (const t of ['train', 'today', 'longevity', 'brain', 'food', 'train', 'today', 'longevity', 'brain']) await p.click(`.tabs [data-tab=${t}]`, { delay: 0 });
    for (const t of ['train', 'today', 'longevity', 'brain']) {
      await p.click(`.tabs [data-tab=${t}]`); await settle(p);
      for (const y of [0, 400, 1200]) { await p.evaluate(y => window.scrollTo(0, y), y); await p.waitForTimeout(80); s = await probe(p); if (s.painted) break; }
      const aria = await p.locator('body').ariaSnapshot().catch(() => '');
      check(`${t}: no Nutrition bar painted, hit or in the accessibility tree`, !s.painted && !s.hitBar && s.navOk && !/\bP \d+ · C \d+/.test(aria), { s, aria: (aria.match(/.{0,40}P \d+ · C.{0,40}/) || [''])[0] });
    }
    await p.click('.tabs [data-tab=food]'); await settle(p); s = await probe(p);
    const y0 = await p.evaluate(() => scrollY);
    check('back on Nutrition: bar state matches the scroll position (summary visible → no bar)', y0 > 200 || !s.painted, { y0, s });

    // rotate: portrait → landscape → portrait while scrolled
    await scrollPast(p); await settle(p);
    await p.setViewportSize({ width: 844, height: 390 }); await settle(p); s = await probe(p);
    check('landscape: bar inside the viewport, tabs still hit-testable', (!s.painted || (s.rect.l >= 0 && s.rect.r <= 844)) && s.navOk, s);
    await p.setViewportSize({ width: 390, height: 844 }); await settle(p); s = await probe(p);
    check('back to portrait: tabs still hit-testable', s.navOk, s);

    // observer cleanup: re-rendering the screen many times must not stack observers or listeners
    const n = await p.evaluate(async () => { const F = await import('/js/food.js'); for (let i = 0; i < 20; i++) F.renderFood(); return window.__foodBarObservers ?? null; });
    check('repeated renders keep a single bar observer', n === null || n <= 1, n);
    check('no page errors', !errs.length, errs);
    await c.close();
  }
  // ---------- 375×667 screenshot ----------
  if (SHOTS) {
    const { c, p } = await open(b, { w: 375, h: 667 });
    await scrollPast(p); await settle(p);
    await p.screenshot({ path: path.join(SHOTS, 'food-bar-375x667.png') });
    await c.close();
  }
  // ---------- calorie-free mode: both ways of turning it on ----------
  for (const mode of ['prefs', 'profile']) {
    const { c, p, errs } = await open(b, { noCal: mode });
    if (SHOTS && mode === 'profile') { await p.screenshot({ path: path.join(SHOTS, 'food-nocal-top-390x844.png') }); }
    await scrollPast(p); await settle(p);
    if (SHOTS && mode === 'profile') { await p.screenshot({ path: path.join(SHOTS, 'food-nocal-bar-390x844.png') }); }
    const s = await probe(p);
    const leak = await p.evaluate(() => {
      const bar = document.querySelector('#foodLeftBar');
      const txt = [bar.textContent, bar.getAttribute('aria-label') || ''].join(' ');
      // 2,400 target − 760 eaten = 1,640 left: that figure, or any kcal word, is a calorie leak
      // 760 eaten, 730–790 likely, 2,400 target, 1,640 left: none of these may be visible (innerText skips hidden)
      const vis = document.querySelector('#food').innerText;
      return { bar: /1,640|1640|kcal/i.test(txt) ? txt.trim() : '', summary: /\bkcal\b|\b(760|730|790|2,400|1,640)\b/i.test(vis) ? (vis.match(/.{0,40}\b(kcal|760|730|790|2,400|1,640)\b.{0,20}/i) || [''])[0] : '' };
    });
    check(`calorie-free (${mode}): the bar shows no calorie figure`, !leak.bar, leak.bar);
    check(`calorie-free (${mode}): no calorie figure visible anywhere on Nutrition`, !leak.summary, leak.summary);
    const aria = await p.locator('#food').ariaSnapshot().catch(() => '');
    check(`calorie-free (${mode}): no calorie figure in the Nutrition accessibility tree`, !/1,640|\bkcal\b/i.test(aria), (aria.match(/.{0,50}(1,640|kcal).{0,30}/i) || [''])[0]);
    check(`calorie-free (${mode}): bar still useful or absent (no empty strip)`, !s.painted || s.text.length > 0, s);
    // visible bare figures anywhere on Nutrition: food rows, the date strip, chips (they carry no "kcal" word)
    const bare = await p.evaluate(() => [...document.querySelectorAll('#food .kc, #food .fcal-k')].filter(e => e.getClientRects().length && !e.closest('[hidden]') && /\d/.test(e.textContent)).map(e => e.textContent.trim()));
    check(`calorie-free (${mode}): no bare calorie figures in rows or the date strip`, !bare.length, bare.slice(0, 6));
    // the portion sheet (outside #food) while logging chai
    await p.evaluate(() => window.scrollTo(0, 0)); await p.fill('#foodSearch', 'chai'); await settle(p);
    const hit = await p.$('#foodResults [data-ref]'); if (hit) { await hit.click(); await settle(p); }
    const sheet = await p.evaluate(() => { const el = document.querySelector('#foodSheet'); return el && !el.hidden ? el.innerText : null; });
    check(`calorie-free (${mode}): the portion sheet opens and shows no kcal`, sheet !== null && !/\bkcal\b/i.test(sheet), sheet && (sheet.match(/.{0,40}kcal.{0,20}/i) || [''])[0]);
    const sheetAria = await p.locator('#foodSheet').ariaSnapshot().catch(() => '');
    check(`calorie-free (${mode}): no kcal in the portion sheet's accessibility tree`, !/\bkcal\b/i.test(sheetAria), (sheetAria.match(/.{0,50}kcal.{0,20}/i) || [''])[0]);
    await p.keyboard.press('Escape'); await settle(p);
    if (mode === 'profile') { // the Food switch is the latest word: turning it off brings calories back
      await p.evaluate(() => { document.querySelector('#foodSheet').hidden = true; document.querySelectorAll('#food details').forEach(d => d.open = true); });
      const was = await p.isChecked('#tNoCal');
      await p.uncheck('#tNoCal'); await settle(p);
      const back = await p.evaluate(() => document.querySelector('#foodToday').innerText);
      check('sign-up "Hide calories" shows as ticked in Your targets, and unticking it brings calories back', was && /kcal/i.test(back), { was, back: back.slice(0, 80) });
    }
    check(`calorie-free (${mode}): no page errors`, !errs.length, errs);
    await c.close();
  }
  await b.close();
  console.log(fails ? `food-bar-isolation: ${fails} FAILED, ${passes} passed` : `food-bar-isolation: all ${passes} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
