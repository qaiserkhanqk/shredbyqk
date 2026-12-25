// ux-specialist audit, 18 Dec 2026 (QK's overnight brief, stage 4 specialist rows), in the real app at 390×844:
//  1. Help now is reachable at every Mind step: the Brain and mood check screen (top, and beside the questions) and the
//     full-screen Mind tools (journal, three good things, games) each show a Help now button that opens Help.
//  2. No streak pressure on distressed users: after a very low mood today, saving "Three good things" does not say
//     "N days in a row" or "same time tomorrow"; on a good day the run is still shown.
//  3. App text never says "accurate" (QK's word list): the Heart and recovery screen.
//  4. Hearing in noise: no hidden sound and no partial result. Leaving while the sounds load, or the app going to the
//     background mid-test, leaves no noise looping and saves no score; Stop is a 44 px target.
//  5. Cycle with tracking off: an adult woman gets one button to Cycle's own consent screen (nothing saved, tracking
//     still off until she agrees); a man is not told to "turn it on in Profile" (the switch is hidden for men).
//  6. Mouth, eyes and ears: an area with only some questions answered is not summed up as "Nothing stands out"; it
//     says how many are answered (an incomplete check stays incomplete).
// Run: NODE_PATH=<playwright> node tests/ux-specialist-1218.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp, fixClock } = require('./browser.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let fails = 0, count = 0; const check = (n, ok, got) => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await fixClock(c);
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  // 19 Dec 2026: listening practice is off for clients (QK final brief §3); this audit switches it on for its own checks.
  await c.addInitScript(() => { try { const k = 'shred_proto_flags_v1', f = JSON.parse(localStorage.getItem(k) || '{}'); f.listeningPractice = true; localStorage.setItem(k, JSON.stringify(f)); } catch {} });
  // count looping sound sources that are playing (the hearing test's noise), to catch sound with no screen
  await c.addInitScript(() => { const L = window.__loops = new Set(), P = AudioBufferSourceNode.prototype, st = P.start, sp = P.stop;
    P.start = function (...a) { if (this.loop) L.add(this); return st.apply(this, a); }; P.stop = function (...a) { L.delete(this); return sp.apply(this, a); }; });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  const screen = () => p.evaluate(() => document.querySelector('.screen.on')?.id);
  const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(900); };
  // a visible, enabled control whose accessible text is "Help now", inside root, and where it is
  const helpIn = root => p.evaluate(r => { const el = [...document.querySelectorAll(`${r} button, ${r} a`)].find(e => /^help now$/i.test((e.getAttribute('aria-label') || e.textContent).trim()) && e.offsetParent && !e.disabled);
    if (!el) return null; const b = el.getBoundingClientRect(); return { y: Math.round(b.top), h: Math.round(b.height), w: Math.round(b.width), id: el.id || '' }; }, root);
  const seed = async fn => { await p.evaluate(`(() => { const S = window.__shred.S; (${fn})(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`); await p.reload(); await p.waitForTimeout(1200); };
  try {
    await p.goto('https://shred.local/'); await finishSignUp(p); await p.waitForTimeout(800);

    // ---- 1a: Brain and mood check ----
    await go('braincheck');
    const top = await helpIn('#braincheck');
    check('Brain and mood check: Help now is visible in the first screen', top && top.y >= 0 && top.y + top.h <= 844, JSON.stringify(top));
    check('Brain and mood check: Help now is at least 44 px tall', top && top.h >= 44, JSON.stringify(top));
    await p.evaluate(() => document.querySelector('[data-bcform="phq4"]').click()); await p.waitForTimeout(300);
    const inForm = await p.evaluate(() => { const el = [...document.querySelectorAll('#bcForm button')].find(e => /^help now$/i.test(e.textContent.trim())); return !!(el && el.offsetParent); });
    check('Brain and mood check: the questions carry their own Help now', inForm);
    await p.evaluate(() => document.querySelector('[data-bcans="0"][data-v="1"]').click()); await p.waitForTimeout(150);
    await p.evaluate(() => [...document.querySelectorAll('#bcForm button')].find(e => /^help now$/i.test(e.textContent.trim()))?.click()); await p.waitForTimeout(700);
    check('Help now from the questions opens Help', await screen() === 'help', await screen());
    await go('braincheck');
    check('an interrupted mood check saved no score', await p.evaluate(() => (window.__shred.S.brainCheck?.mood || []).length === 0));

    await go('calm');
    const sup = await p.evaluate(() => { const e = document.querySelector('#calm [data-support]'); const r = e?.getBoundingClientRect(); return r ? Math.round(r.height) : 0; });
    check('Peace: "Need support?" at the top is at least 44 px tall', sup >= 44, sup);

    // ---- 1b: full-screen Mind tools ----
    await go('brain');
    for (const k of ['journal', 'gratitude']) {
      await go('brain');
      await p.evaluate(kk => document.querySelector(`#brain [data-brain="${kk}"]`)?.click(), k); await p.waitForTimeout(500);
      const h = await helpIn('#brainPlay');
      check(`Mind tool "${k}": Help now in its top bar`, h && h.y < 200, JSON.stringify(h));
      if (h) { await p.evaluate(() => [...document.querySelectorAll('#brainPlay button')].find(e => /^help now$/i.test(e.textContent.trim())).click()); await p.waitForTimeout(700); }
      check(`Mind tool "${k}": Help now closes the tool and opens Help`, await screen() === 'help' && await p.evaluate(() => document.querySelector('#brainPlay').hidden), await screen());
    }

    // ---- 2: no streak pressure when distressed ----
    const D = 864e5, gratOn = days => `S.reflect = { ...(S.reflect || {}), gratitude: [${days.map(i => `{ day: (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date(Date.now() - ${i * D})), items: ['a', 'b', 'c'], at: Date.now() - ${i * D} }`).join(',')}] };`;
    const today = `(d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date())`;
    const saveGrat = async () => { await go('brain'); await p.evaluate(() => document.querySelector('#brain [data-brain="gratitude"]').click()); await p.waitForTimeout(400);
      await p.fill('#gt0', 'tea'); await p.fill('#gt1', 'a call'); await p.fill('#gt2', 'sun'); await p.click('#gtSave'); await p.waitForTimeout(300);
      const t = await p.evaluate(() => document.querySelector('#gtBox')?.innerText || ''); await p.evaluate(() => document.querySelector('#gtFin')?.click()); await p.waitForTimeout(200); return t; };
    await seed(`S => { ${gratOn([1, 2, 3])} S.moodLog = [{ day: ${today}, at: Date.now(), mood: 4 }]; }`);
    const good = await saveGrat();
    check('good day: the run of days is still shown', /4 days in a row/.test(good), good);
    await seed(`S => { ${gratOn([1, 2, 3])} S.moodLog = [{ day: ${today}, at: Date.now(), mood: 1 }]; }`);
    const low = await saveGrat();
    check('very low day: saved, with no run of days', /Saved/.test(low) && !/in a row|day one/i.test(low), low);
    check('very low day: no "same time tomorrow"', !/same time tomorrow/i.test(low), low);
    await go('brain');
    const tile = await p.evaluate(() => document.querySelector('#gratLine')?.textContent || '');
    check('very low day: the Mind tile shows no run of days', tile && !/in a row/i.test(tile), tile);

    // ---- 3: wording ----
    await go('vitals');
    const vt = await p.evaluate(() => document.querySelector('#vitals').textContent);
    check('Heart and recovery never says "accurate"', !/\baccurate\b/i.test(vt), (vt.match(/.{40}accurate.{20}/i) || [''])[0]);
    // ---- 4: hearing in noise ----
    let release; const gate = new Promise(r => { release = r; });
    await c.route('**/audio/din/noise.wav', async r => { await gate; r.fallback(); });
    // 25 Dec 2026, deliberate change (Digital Twin brief, requirement 20): the practice needs an explicit No to the
    // sudden-hearing question first (a blank is not a No). Was: Start was there with the question blank.
    await p.evaluate(() => { window.__shred.S.senses = { answers: { suddenEar: false } }; });
    await go('hearing');
    const hasStart = await p.evaluate(() => !!document.querySelector('#hearing [data-hrnstart]'));
    check('hearing: the Start button is there (feature on)', hasStart);
    // 19 Dec 2026: Start needs the three confirmations (headphones, volume, quiet place) first.
    const tick = () => p.evaluate(() => { document.querySelectorAll('#hearing [data-hrnready]').forEach(x => { if (!x.checked) x.click(); }); });
    await tick(); await p.evaluate(() => document.querySelector('#hearing [data-hrnstart]')?.click()); await p.waitForTimeout(200);
    await go('longevity'); release(); await p.waitForTimeout(1500);
    check('hearing: leaving while the sounds load starts no hidden noise', await p.evaluate(() => window.__loops.size) === 0, await p.evaluate(() => window.__loops.size));
    await c.unroute('**/audio/din/noise.wav');
    await go('hearing'); await tick(); await p.evaluate(() => document.querySelector('#hearing [data-hrnstart]')?.click()); await p.waitForTimeout(1500);
    const stopH = await p.evaluate(() => { const e = document.querySelector('#hearing [data-hrnstop]'); return e?.offsetParent ? Math.round(e.getBoundingClientRect().height) : 0; });
    check('hearing: Stop is visible during the test and at least 44 px tall', stopH >= 44, stopH);
    check('hearing: noise plays during the test', await p.evaluate(() => window.__loops.size) === 1, await p.evaluate(() => window.__loops.size));
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(300);
    check('hearing: the app going to the background stops the noise', await p.evaluate(() => window.__loops.size) === 0, await p.evaluate(() => window.__loops.size));
    await p.evaluate(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    check('hearing: an interrupted test saved no result', await p.evaluate(() => (window.__shred.S.hearing?.runs || []).length) === 0);
    check('hearing: after an interruption the screen offers Start again (no stale keypad)', await p.evaluate(() => !!document.querySelector('#hearing [data-hrnstart]')?.offsetParent && !document.querySelector('#hearing [data-hrnstop]')?.offsetParent));

    // ---- 6: senses, partial answers ----
    await go('senses');
    const firstArea = await p.evaluate(() => { const b = document.querySelector('#seCheck [data-seq][data-v="0"]'); b?.click(); return !!b; }); await p.waitForTimeout(300);
    const tilesTxt = await p.evaluate(() => document.querySelector('#seResultPlan')?.innerText || '');
    check('senses: one "No" answered is not summed up as "Nothing stands out"', firstArea && !/Nothing stands out/i.test(tilesTxt) && /1 of \d+ answered/.test(tilesTxt), tilesTxt.slice(0, 300));
    await p.evaluate(() => { for (let i = 0; i < 60; i++) { const q = [...document.querySelectorAll('#seCheck .bc-q')].find(x => !x.querySelector('.mchip.on')); if (!q) break; q.querySelector('[data-v="0"]').click(); } });
    await p.waitForTimeout(300);
    const allTxt = await p.evaluate(() => document.querySelector('#seResultPlan')?.innerText || '');
    // 19 Dec 2026, deliberate change (QK final brief §3: no reassurance): a complete area with nothing to act on says
    // "All answered", never "Nothing stands out". Was: /Nothing stands out/.
    check('senses: with every question answered "No", areas say "All answered" and nothing reassures', /All answered/.test(allTxt) && !/Nothing stands out/.test(allTxt) && !/\d+ of \d+ answered/.test(allTxt), allTxt.slice(0, 300));

    // ---- 5: Cycle, tracking off ----
    await seed(`S => { S.profile.gender = 'woman'; S.profile.sex = 'female'; S.profile.age = 30; S.prefs = { ...(S.prefs || {}), cycleHidden: false }; }`);
    await go('cycle'); await p.waitForTimeout(500);
    const off = await p.evaluate(() => ({ text: document.querySelector('#cycleRoot').innerText, btn: !!document.querySelector('#cycleRoot [data-cyexplore]')?.offsetParent }));
    check('Cycle off, adult woman: one button to see how it works', off.btn, off.text);
    await p.evaluate(() => document.querySelector('#cycleRoot [data-cyexplore]')?.click()); await p.waitForTimeout(1200);
    const cons = await p.evaluate(() => ({ text: document.querySelector('#cycleRoot').innerText, on: JSON.parse(localStorage.getItem('shred_flags_v2') || '{}').cycleTracking }));
    check('…it opens Cycle\'s consent screen', /agree|consent|private|choose/i.test(cons.text) && !/switched off/i.test(cons.text), cons.text);
    check('…and tracking stays off until she agrees', !cons.on, JSON.stringify(cons.on));
    await seed(`S => { S.profile.gender = 'man'; S.profile.sex = 'male'; }`);
    await go('cycle'); await p.waitForTimeout(500);
    const man = await p.evaluate(() => ({ text: document.querySelector('#cycleRoot').innerText, btn: !!document.querySelector('#cycleRoot [data-cyexplore]') }));
    check('Cycle off, man: no "turn it on in Profile" and no set-up button', !/turn it on/i.test(man.text) && !man.btn, man.text);

    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('suite ran', false, e.stack); }
  await b.close();
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nux-specialist 18 Dec: ${count} pass`); process.exit(fails ? 1 : 0);
})();
