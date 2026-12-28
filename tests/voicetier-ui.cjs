// English voice food logging (js/voicetier.js, js/voicetier-ui.js): sure foods get a tick, unsure ones ask "Did you
// mean" and are never added unless picked, a restaurant's name is not a food, and nothing is saved before Log it.
// Run: node tests/voicetier-ui.cjs [screenshot-dir]   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

(async () => {
  const b = require('./browser.cjs').pinFullSignUp(await chromium.launch()); // 21 Dec 2026: full sign-up and classic look, as this file was written for (both now ship on)
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await ctx.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: true }); };

  await p.goto('https://shred.local/');
  await signUp(p, { goal: 'muscle', name: 'Sara', finish: false }); /* complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper; stops on the plan review */
  await p.evaluate(() => { const d = document.querySelector('#obMoreWrap'); if (d) d.open = true; }); /* 15 Dec 2026: days and week fold behind "Your week" */ await p.click('#obDays [data-day="1"]'); await p.click('#obDone');
  await p.click('.tabs [data-tab=food]');

  check('English-only voice switch is there, off by default', await p.isVisible('#foodVoiceEnOn') && !(await p.isChecked('#foodVoiceEnOn')));
  await p.check('#foodVoiceEnOn'); await p.waitForTimeout(100);
  await p.evaluate(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__rec = this; window.__lang = this.lang; } stop() { setTimeout(() => this.onend?.(), 10); } abort() { this.onend?.(); } };
    window.__say = t => { const r = [{ transcript: t }]; r.isFinal = false; window.__rec.onresult({ results: [r] }); };
  });
  const logged = async () => (await p.$$('#foodLog .row')).length;
  const before = await logged();

  await p.click('#foodVoice'); await p.waitForTimeout(150);
  check('English only: listens in en-IN', await p.evaluate(() => window.__lang) === 'en-IN', await p.evaluate(() => window.__lang));
  await p.evaluate(() => window.__say('I had two parathas, one kachori, two dahi phulki, French toast from Chai Khana, palak paneer, aloo gosht, palak matar and matar paneer'));
  await p.waitForTimeout(2000);
  await p.click('#foodVoice'); await p.waitForTimeout(1500);
  const card = await p.textContent('#foodResults .meal-card').catch(() => '');
  const list = await p.textContent('#foodResults .meal-card .list').catch(() => '');
  await shot('voicetier-card');
  check('card: sure foods listed with a tick', /✓/.test(list) && /Paratha/i.test(list) && /Kachori/i.test(list) && /French toast/i.test(list) && /Palak paneer/i.test(list) && /Aloo gosht/i.test(list), list.slice(0, 300));
  check('card: no chai from "Chai Khana"', !/\bChai\b/.test(list) && /place, not a food: Chai Khana/.test(card), list.slice(0, 300));
  check('card: "palak matar" asks, with choices', /Not sure about[^]*palak matar[^]*Did you mean/i.test(card) && (await p.$$('[data-tierpick^="palak matar"]')).length >= 1, card.slice(0, 400));
  check('card: unsure foods are not in the list', (list.match(/Palak paneer/gi) || []).length === 1 && !/Matar pulao/i.test(list), list);
  check('nothing saved before Log it', await logged() === before);

  const tap = sel => p.evaluate(s => document.querySelector(s)?.click(), sel);
  const picks = await p.$$('[data-tierpick^="palak matar"]'), pick = picks[picks.length - 1];
  const pickName = pick ? (await pick.textContent()).trim() : '?';
  if (pick) { await pick.evaluate(el => el.click()); await p.waitForTimeout(300); }
  check('a picked choice joins the list', (await p.textContent('#foodResults .meal-card .list').catch(() => '')).includes(pickName), pickName);
  const skip = await p.$('[data-tierskip^="matar paneer"]'); if (skip) { await skip.evaluate(el => el.click()); await p.waitForTimeout(300); }
  check('"Leave it out" removes the question', !!skip && !(await p.$('[data-tierkey^="matar paneer"]')));
  const se = await p.$('[data-tiersearch^="two dahi phulki"]'); if (se) { await se.evaluate(el => el.click()); await p.waitForTimeout(300); }
  check('"Search instead" puts the words in the box', /dahi phulki/.test(await p.inputValue('#foodSearch')), await p.inputValue('#foodSearch'));

  await p.click('#foodClear'); await p.waitForTimeout(100);
  await p.click('#foodVoice'); await p.waitForTimeout(150);
  await p.evaluate(() => window.__say('I ate chana pulao, biryani and beef nearly')); await p.waitForTimeout(2000);
  await p.click('#foodVoice'); await p.waitForTimeout(1500);
  const list2 = await p.textContent('#foodResults .meal-card .list').catch(() => '');
  check('"beef nearly" and "chana pulao" ask; biryani is sure', /biryani/i.test(list2) && !/nihari|pulao|cholay/i.test(list2) && (await p.$$('[data-tierpick]')).length >= 2, list2);
  await tap('#mealAddAll'); await p.waitForTimeout(500);
  check('Log it saves only the sure food', await logged() === before + 1, String(await logged() - before));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'voicetier-ui: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
