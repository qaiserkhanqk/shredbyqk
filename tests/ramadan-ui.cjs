// Ramadan worship at 390 px (js/ramadanworship.js). It lives in Mind, not on Home: day count and duas, the khatam planner,
// the private check-in, Eid, and "Show on Home" pins. Also the training time on the Training screen. Synthetic profile in Dubai, Ramadan from 8 Feb 2027.
// Screenshots go to docs/screenshots/ramadan-worship/. Run: node tests/ramadan-ui.cjs
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/screenshots/ramadan-worship');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const DAY = 864e5, START = Date.UTC(2027, 1, 7, 20); // 8 Feb 2027, 00:00 in Dubai (UTC+4)
const dubai = (d, h, m = 0) => Date.UTC(2027, 1, 7 + d, h - 4, m); // day d of Ramadan (1-based), h:m Dubai time
const state = (extra = {}) => ({ profile: { name: 'Aisha', sex: 'female', weeklyGoal: 3, ramadan: { start: START, until: START + 30 * DAY } }, prefs: { prayer: { on: true, city: 'Dubai' } }, sessions: [], ...extra });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch();
  const open = async (time, S, shot) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Asia/Dubai', serviceWorkers: 'block' }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
    await c.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('shred_qk_v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(S));
    await c.route('https://shred.local/**', r => {
      let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time });
    await p.goto('https://shred.local/'); await p.waitForSelector('#faithCard:not([hidden])', { timeout: 20000 });
    await p.waitForTimeout(600);
    p.mind = async () => { await p.evaluate(() => document.querySelector('[data-go="brain"]').click()); await p.waitForSelector('#brain.on'); await p.waitForTimeout(300); };
    p.home = async () => { await p.evaluate(() => document.querySelector('[data-go="today"], #navHome, [data-tab="today"]')?.click()); await p.waitForTimeout(300); };
    p.errs = errs; p.ctx = c;
    return p;
  };
  const shot = async (p, name, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.locator(sel).first().screenshot({ path: path.join(OUT, name) }); };

  // Day 12, mid-morning: day count, no dua yet; khatam offer defaults to the end of Ramadan.
  let p = await open(dubai(12, 10), state());
  check('Home has nothing from Ramadan worship by default', await p.$eval('#ramadanHome', e => e.hidden) && !/Ramadan|khatam/i.test(await p.textContent('#faithCard')));
  await p.mind();
  check('Mind shows the day count', /Day 12 of Ramadan · 18 days left/.test(await p.textContent('#ramadanDayCard')), await p.textContent('#ramadanDayCard'));
  check('no dua mid-morning outside the last ten', !(await p.$('#ramadanDayCard .rmd-dua')));
  check('khatam offer defaults to the 19 days left', (await p.$eval('#khDays', s => s.selectedOptions[0].textContent)).includes('19 days, to Eid'));
  await shot(p, '1-mind-day-count-and-khatam-offer.png', '#ramadanMind');
  await p.click('[data-kh="start"]'); await p.waitForSelector('.kh-row');
  check('plan: today pages 1–32 over 19 days', /Today: pages 1–32/.test(await p.textContent('#khatamCard')), await p.textContent('#khatamCard'));
  check('five pieces, one after each prayer', (await p.$$('.kh-row')).length === 5);
  await p.click('.kh-row:nth-child(1) [data-kh^="tick"]'); await p.click('.kh-row:nth-child(2) [data-kh^="tick"]');
  check('ticks move progress and continue reading', /14 \/ 604/.test(await p.textContent('#khatamCard')) && /Continue reading · page 15/.test(await p.textContent('#khatamCard')), await p.textContent('#khatamCard'));
  await shot(p, '2-khatam-today.png', '#khatamCard');
  await p.click('[data-wk="fasted"]'); await p.click('[data-wk="fajr"]'); await p.click('[data-wk="dhuhr"]');
  check('check-in: three ticked, gentle line', /3 ticked today/.test(await p.textContent('#worshipCard')));
  check('check-in has no streak wording', !/streak|in a row|missed/i.test(await p.textContent('#worshipCard')));
  await shot(p, '3-private-checkin.png', '#worshipCard');
  await p.check('#khatamCard [data-pin="khatam"]'); await p.check('#worshipCard [data-pin="checkin"]'); await p.check('#ramadanDayCard [data-pin="day"]');
  const home = await p.textContent('#ramadanHome');
  check('pinned: Home shows one short line per card', /Day 12 of Ramadan/.test(home) && /Quran: pages 1–32 today/.test(home) && /3 of 9 ticked/.test(home), home);
  await p.evaluate(() => document.querySelector('#today').classList.add('on')); await shot(p, '7-pinned-on-home.png', '#ramadanHome'); await p.evaluate(() => document.querySelector('#today').classList.remove('on'));
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).worship);
  check('check-in stays in local storage', stored && Object.values(stored)[0].fasted === true);
  await p.click('[data-kh="read:15"]'); await p.waitForSelector('#reader.on .rd-v');
  check('continue reading opens the reader in Al-Baqarah (page 15 starts at 2:94)', await p.evaluate(() => document.querySelector('.rd-head b').textContent.startsWith('2.') && location.hash !== null));
  check('no page errors', !p.errs.length, p.errs.join(' | ')); await p.ctx.close();

  // Day 12 at 18:00 Dubai (Maghrib about 6:20 pm): the iftar dua.
  p = await open(dubai(12, 18, 0), state());
  await p.mind();
  check('iftar dua around Maghrib, sourced', /Abi Dawud 2357/.test(await p.textContent('#ramadanDayCard')));
  await shot(p, '4-iftar-dua.png', '#ramadanDayCard');
  // Training time line in the ready note on the Training screen
  const note = await p.evaluate(() => document.querySelector('#readyNote')?.textContent || '');
  check('training time mentions iftar or taraweeh', /taraweeh/.test(note), note);
  await p.ctx.close();

  // Day 25 at 22:00: last ten nights → Laylat al-Qadr dua.
  p = await open(dubai(25, 22), state());
  await p.mind();
  check('last ten nights: Tirmidhi 3513 dua', /Tirmidhi 3513/.test(await p.textContent('#ramadanDayCard')), await p.textContent('#ramadanDayCard'));
  await shot(p, '5-laylat-al-qadr-dua.png', '#ramadanDayCard');
  await p.ctx.close();

  // Eid: Ramadan mode ended last night after a full month.
  p = await open(dubai(31, 9), state());
  await p.mind();
  check('Eid greeting with its source', /Taqabbal Allahu minna wa minkum/.test(await p.textContent('#ramadanDayCard')) && /Jubayr ibn Nufayr/.test(await p.textContent('#ramadanDayCard')));
  check('no check-in after Ramadan', await p.$eval('#worshipCard', e => e.hidden));
  await shot(p, '6-eid.png', '#ramadanDayCard');
  await p.ctx.close();

  // Ramadan off and no plan: nothing new on Home.
  p = await open(dubai(12, 10), state({ profile: { name: 'Aisha', sex: 'female', weeklyGoal: 3 } }));
  check('Ramadan off: nothing on Home', await p.$eval('#ramadanHome', e => e.hidden));
  await p.mind();
  check('Ramadan off: nothing in Mind either', await p.$eval('#ramadanMind', e => e.hidden));
  await p.ctx.close();

  await b.close();
  if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
  console.log('\nramadan-ui: all passed');
})().catch(e => { console.error(e); process.exit(1); });
