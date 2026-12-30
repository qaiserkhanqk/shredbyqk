// Urdu screens are paused (QK, 30 Dec 2026: "Yes, pause Urdu"). js/urdu-pause.js. A phone that had Urdu on opens in English,
// no language choice shows, Muhammad still answers Roman Urdu, and with the switch on the old choice is back.
// Run: NODE_PATH=... node tests/urdu-pause-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await fixClock(c);
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await p.waitForTimeout(800);
    const urdu = () => p.evaluate(() => { const s = document.querySelector('.screen.on'), out = []; const w = document.createTreeWalker(s, 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (/[\u0600-\u06FF]/.test(w.currentNode.data) && e.offsetParent) out.push(w.currentNode.data.trim().slice(0, 40)); } return out; });
    const shown = q => p.evaluate(x => { const e = document.querySelector(x); return !!e && e.getClientRects().length > 0; }, q);
    const start = async on => {
      await p.evaluate(() => { const S = window.__shred.S; (S.food ||= {}).lang = 'ur'; S.profile.coachLang = 'ur'; window.__shred.persist?.(); const k = 'shred_qk_v1', d = JSON.parse(localStorage.getItem(k)); d.food = { ...(d.food || {}), lang: 'ur' }; d.profile.coachLang = 'ur'; localStorage.setItem(k, JSON.stringify(d)); });
      await p.evaluate(v => { const k = 'shred_proto_flags_v1', f = JSON.parse(localStorage.getItem(k) || '{}'); if (v) f.urduScreens = true; else delete f.urduScreens; localStorage.setItem(k, JSON.stringify(f)); }, on);
      await p.reload(); await p.waitForFunction(() => window.__shred?.S?.profile?.name, null, { timeout: 30000 }); await p.waitForTimeout(1500);
    };
    await start(false);
    check('a phone that had Urdu on opens in English', await p.evaluate(() => { const S = window.__shred.S; return S.food.lang === 'en' && S.food.langPaused === 'ur' && S.profile.coachLang === 'en'; }), await p.evaluate(() => JSON.stringify([window.__shred.S.food?.lang, window.__shred.S.profile?.coachLang])));
    for (const id of ['home', 'train', 'food', 'longevity']) {
      await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(900);
      const u = (await urdu()).filter(t => !/[\u064B-\u0652]/.test(t) || /[ٹڈڑےگچپ]/.test(t)); /* the Name of Allah on Home is Arabic (with vowel marks) and stays */ check(`${id}: no Urdu on the screen`, !u.length, u.join(' | '));
      check(`${id}: reads left to right`, await p.evaluate(() => getComputedStyle(document.querySelector('.screen.on')).direction) === 'ltr');
    }
    // Every other screen: no Urdu word (letters Arabic does not have; prayers and Names of Allah are Arabic) and nothing right-to-left.
    const ids = await p.evaluate(() => [...document.querySelectorAll('.screen[id]')].map(x => x.id).filter(x => x !== 'help')), left = []; let opened = 0;
    for (const id of ids) {
      await p.evaluate(i => window.__shred.tab(i), id).catch(() => {}); await p.waitForTimeout(350);
      if (await p.evaluate(() => document.querySelector('.screen.on')?.id) !== id) continue; opened++;
      const u = (await urdu()).filter(t => /[ٹڈڑےگچپںہ]/.test(t)), rtl = await p.evaluate(() => { const o = document.querySelector('.screen.on'); return getComputedStyle(o).direction === 'rtl' || [...o.querySelectorAll('[lang="ur"]')].some(e => e.getClientRects().length > 0); });
      if (u.length || rtl) left.push(`${id}: ${u.join(' / ') || 'rtl'}`);
    }
    check(`all ${opened} screens that open are in English`, opened >= 15 && !left.length, `${opened} opened; ${left.join(' | ')}`);
    check('Nutrition: no language button', !(await (async () => { await p.evaluate(() => window.__shred.tab('food')); await p.waitForTimeout(400); return shown('#foodLang'); })()));
    await p.evaluate(() => window.__shred.tab('me')); await p.waitForTimeout(700);
    await p.evaluate(() => document.querySelectorAll('#me details').forEach(d => { d.open = true; })); await p.waitForTimeout(300);
    check('Me: no language choices', !(await shown('#pAppLang')) && !(await shown('#pLang')));
    check('Me: the setting beside them still shows', await shown('#pVoiceCmd'));
    await start(true); await p.evaluate(() => window.__shred.tab('food')); await p.waitForTimeout(900);
    check('switch on: the button is back', await shown('#foodLang'));
    check('switch on: her Urdu is back', await p.evaluate(() => window.__shred.S.food.lang === 'ur' && document.querySelector('#food').dir === 'rtl'));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran to the end', false, e.message); }
  await b.close(); console.log(`${n - fails}/${n} pass`); process.exit(fails ? 1 : 0);
})();
