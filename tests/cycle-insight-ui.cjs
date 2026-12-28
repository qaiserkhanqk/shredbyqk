// Browser test of Cycle insight (js/cycle/insight.js, overview-ui.js insightBlockHTML, cycle-care-ui.js "I tried this"),
// 23 Dec 2026: her own history inside the existing "Your cycles at a glance" fold, the "Did it help?" loop, the quiet
// line when no period is expected, and the after-a-birth status. Synthetic data only.
// Run: node tests/cycle-insight-ui.cjs
const { launch, openCycle } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cures?|unlock\w*|elevate\w*|revolutionis\w*|game-?changer|late|overdue|abnormal|failed)\b/i;

(async () => {
  const b = await launch(), errs = [], offsite = [];
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  const consent = async p => { await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(500); };
  async function page(width = 390) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(f => localStorage.setItem('shred_flags_v2', JSON.stringify(f)), { cycleTracking: true });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { const u = r.url(); if (!/^https:\/\/shred\.local\/|^https:\/\/fonts\.(googleapis|gstatic)\.com\/|^(data|blob):/.test(u)) offsite.push(u); });
    await p.goto('https://shred.local/'); await openCycle(p); await p.waitForTimeout(600); await consent(p);
    return { c, p };
  }
  // 23 Dec 2026, deliberate test-tool change: index.html now carries a Content-Security-Policy that refuses new Function in
  // the page. The test's own helper is sent as source through the debugger (a string to page.evaluate), which the policy does
  // not govern; the policy itself stays on. Nothing the test checks has changed.
  const repoDo = (p, fn, arg) => p.evaluate(`(async () => {
    const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js'), CF = await import('/js/cycle/comfort.js'), CS = await import('/js/cycle/status.js'), PG = await import('/js/cycle/pregnancy.js');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
    return await (${fn.toString()})(repo, M, D, CF, CS, PG, ${JSON.stringify(arg === undefined ? null : arg)});
  })()`);
  const reopen = async p => { await p.reload(); await openCycle(p); await p.waitForTimeout(900); };
  const txt = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
  const openGlance = p => p.evaluate(() => { document.querySelector('#cyGlance').open = true; });
  const tries = p => repoDo(p, repo => (repo.read().comfort?.tries || []).map(t => [t.option, t.date, t.helped]));
  try {
    { // 1. A woman with three 28-day cycles and severe pain today.
      const { c, p } = await page();
      await repoDo(p, async (repo, M, D, CF, CS, PG, d) => { await repo.update(s => { M.setCategory(s, 'pain', true); for (const st of d.starts) M.logPeriodStart(s, st, { today: d.today }); M.logDay(s, d.today, { pain: 'severe' }, { today: d.today }); }); }, { starts: [day(-85), day(-57), day(-29), day(-1)], today: day(0) });
      await reopen(p);
      const where = await p.evaluate(() => { const blk = document.querySelector('#cyInsightBlock'), g = document.querySelector('#cyGlance'); return { inside: !!blk && g.contains(blk), open: g.open, visible: !!blk && (blk.checkVisibility ? blk.checkVisibility() : blk.getBoundingClientRect().height > 0), card: blk?.classList.contains('card') || false, ids: document.querySelectorAll('#cyInsightBlock').length }; });
      check('the insight sits inside the existing "at a glance" fold, hidden until she opens it, and is not a card of its own', where.inside && !where.open && !where.visible && !where.card && where.ids === 1, JSON.stringify(where));
      await openGlance(p);
      let t = await txt(p, '#cyInsightBlock');
      check('her own range, said as history', /Your last 3 cycles were all 28 days long\./.test(t) && /This is your own record\. It looks back, and it is not a forecast\./.test(t), t);
      check('before she has answered: one line says how the list is built', /the app asks if it helped\. Your answers build your own list here\./.test(t), t);
      const why = await p.evaluate(() => { const d = document.querySelector('#cyInsightWhy'), s = d.querySelector('summary'); return { open: d.open, h: Math.round(s.getBoundingClientRect().height), label: s.textContent.trim() }; });
      check('the science is behind a "Why?" fold with a 44 px tap target', !why.open && why.h >= 44 && why.label === 'Why?', JSON.stringify(why));
      await p.click('#cyInsightWhy summary'); await p.waitForTimeout(150);
      const whyText = await txt(p, '#cyInsightWhy');
      check('"Why?" says it is her own log, not a forecast, and stays on the phone', /count only what you logged/.test(whyText) && /not a forecast/.test(whyText) && /never change your training or your food/.test(whyText) && /stay on this phone, encrypted/.test(whyText), whyText);
      check('no button inside the block (answers are given on the comfort card)', (await p.$$('#cyInsightBlock button')).length === 0 && (await p.$$('#cyGlance .cta')).length === 0);
      check('the existing glance lines and the span picker are still there', /3 cycles in the last 6 months: typically 28 days/.test(await txt(p, '#cyGlanceLines')) && !!(await p.$('#cyGlanceMonths')));
      check('no banned or unkind word in the block', !BANNED.test(t + ' ' + whyText), (t + ' ' + whyText).match(BANNED)?.[0]);
      check('the page is not wider than the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      // The loop: try → "Did it help?" → her list.
      check('severe pain today: the comfort card offers ideas', /I'll try this/.test(await txt(p, '#cyComfort')));
      await p.click('#cyComfort [data-act=comfortTry][data-opt=heat]'); await p.waitForTimeout(500);
      const ask = await txt(p, '#cyComfortAsk');
      check('after "I\'ll try this": one question, Yes / A little / No', /Did heat help\?/.test(ask) && /Yes/.test(ask) && /A little/.test(ask) && /No/.test(ask), ask);
      const hs = await p.$$eval('#cyComfortAsk button', bs => bs.map(x => Math.round(x.getBoundingClientRect().height)));
      check('the answer buttons are at least 44 px tall', hs.length === 3 && hs.every(h => h >= 44), hs.join(','));
      await p.click('#cyComfortAsk [data-act=comfortAnswer][data-ans=yes]'); await p.waitForTimeout(500);
      check('one tap saves the answer and the question goes away', !(await p.$('#cyComfortAsk')) && JSON.stringify(await tries(p)) === JSON.stringify([['heat', day(0), 'yes']]), JSON.stringify(await tries(p)));
      await openGlance(p); t = await txt(p, '#cyInsightBlock');
      check('one answer is not shown back as a finding: "1 of 3"', /You have answered 1 of 3 times\./.test(t) && !/you said these helped/.test(t), t);
      await repoDo(p, async (repo, M, D, CF, CS, PG, d) => { await repo.update(s => { for (const [n, o, a] of [[2, 'heat', 'yes'], [3, 'movement', 'a_little'], [4, 'rest', 'no']]) { const x = CF.logCareTry(s, D.addDays(d.today, -n), o, { today: d.today }); CF.answerComfort(s, x.id, a); } }); }, { today: day(0) });
      await reopen(p); await openGlance(p); t = await txt(p, '#cyInsightBlock');
      check('with 3 or more answers: "On hard days you said these helped: …", with her counts', /On hard days you said these helped: heat \(2 of 2\)\./.test(t) && /You said these helped a little: gentle movement \(1 of 1\)\./.test(t) && /You said these did not help: rest \(1 time\)\./.test(t), t);
      check('…and still no banned or unkind word', !BANNED.test(t), t.match(BANNED)?.[0]);
      const ls = await p.evaluate(() => Object.keys(localStorage).map(k => k + '=' + localStorage.getItem(k)).join('\n'));
      check('nothing of the record is in localStorage (it lives in the encrypted Cycle store)', !/"helped"|comfort|a_little/.test(ls), ls.match(/.{30}("helped"|comfort|a_little).{30}/)?.[0]);
      // Training's card: mark an idea as tried, in place.
      await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(1800);
      const card = await txt(p, '#energyCard');
      check('Training: the hard-day card shows', await p.isVisible('#energyCard') && /harder day/i.test(card), card);
      await p.evaluate(() => { const d = document.querySelector('#careHelps'); if (d) d.open = true; }); await p.waitForTimeout(100);
      const tb = await p.$$eval('#careHelps [data-carehelp=try]', bs => bs.map(x => ({ opt: x.dataset.opt, h: Math.round(x.getBoundingClientRect().height), cta: x.classList.contains('cta') })));
      check('Training: "I tried this" sits behind the "What can help" fold, 44 px tall, never a filled button; heat is already noted today', tb.length >= 1 && tb.every(x => x.h >= 44 && !x.cta) && !tb.some(x => x.opt === 'heat') && /Noted\. We will ask if it helped\./.test(await txt(p, '#careHelps')), JSON.stringify(tb));
      check('Training: still one filled button on the card', (await p.$$('#energyCard .cta')).length <= 1);
      check('Training: no medicine can be marked as tried', !tb.some(x => /pain|pharmac|ibuprofen/i.test(x.opt)));
      const opt = tb[0]?.opt; if (opt) { await p.click(`#careHelps [data-carehelp=try][data-opt=${opt}]`); await p.waitForTimeout(700); }
      const after = await tries(p);
      check('Training: one tap saves the try in the Cycle store and the row says so', !!opt && after.some(x => x[0] === opt && x[1] === day(0) && x[2] === null) && !(await p.$(`#careHelps [data-carehelp=try][data-opt=${opt}]`)), JSON.stringify([opt, after]));
      const leak = await p.evaluate(() => /comfort|"helped"|a_little/.test(localStorage.getItem('shred_qk_v1') || ''));
      check('Training: nothing of it is written to the main app store', !leak);
      await c.close();
    }
    { // 2. She said she has no periods.
      const { c, p } = await page();
      await repoDo(p, async (repo, M, D, CF, CS) => { await repo.update(s => { CS.applySetup(s, { regularity: 'none' }, M.setSituation); }); });
      await reopen(p);
      const today = await txt(p, '#cyToday'), body = await txt(p, '#cyToday') + ' ' + (await p.evaluate(() => document.querySelector('#cyToday').closest('.screen, main, body').innerText.replace(/\s+/g, ' ')));
      check('"no periods" said: a kind line, with the button still there', /You said you have no periods right now\./.test(today) && /Log one if it comes/.test(today) && await p.$eval('#cyToday', e => e.dataset.noperiod) === 'saidNone' && !!(await p.$('#cyTodayBtn')), today);
      check('…no "learning your cycle" card, no empty estimate card, no "your cycles vary"', !(await p.$('#cyLearning')) && !(await p.$('#cyEstimate')) && !/Your cycles vary, so any period estimate/.test(body) && !/Log your first period start/.test(body), body.slice(0, 300));
      await openGlance(p); const t = await txt(p, '#cyInsightBlock');
      check('…and the insight block is kind, never empty', /You said you have no periods right now\. That is fine here\./.test(t) && !BANNED.test(t), t);
      await c.close();
    }
    { // 3. Perimenopause, 13 months since the last period.
      const { c, p } = await page();
      await repoDo(p, async (repo, M, D, CF, CS, PG, d) => { await repo.update(s => { for (const n of [480, 450, 400]) M.logPeriodStart(s, D.addDays(d.today, -n), { today: d.today }); CS.applySetup(s, { affects: ['perimenopause'] }, M.setSituation); }); }, { today: day(0) });
      await reopen(p);
      const today = await txt(p, '#cyToday');
      check('12 months with no period: a plain line, no day count, the doctor line kept', /No period logged for 13 months\./.test(today) && /Any bleeding from here on is worth a doctor's check\./.test(today) && !/Day 4\d\d/.test(today), today);
      check('…the midlife card still shows; no estimate or learning card', !!(await p.$('#cyMidlife')) && !(await p.$('#cyLearning')) && !(await p.$('#cyEstimate')), await txt(p, '#cyMidlife'));
      await openGlance(p); const t = await txt(p, '#cyInsightBlock');
      check('…insight: her record carries on', /No period logged for 13 months\. Your symptom record carries on here\./.test(t) && !BANNED.test(t), t);
      await c.close();
    }
    { // 4. After a birth entered in postpartum mode, with periods logged before the pregnancy.
      const { c, p } = await page();
      await repoDo(p, async (repo, M, D, CF, CS, PG, d) => { await repo.update(s => { for (const n of [400, 372, 344]) M.logPeriodStart(s, D.addDays(d.today, -n), { today: d.today }); PG.startPostpartum(s, { birthDate: D.addDays(d.today, -20), today: d.today }); }); }, { today: day(0) });
      await reopen(p);
      const body = await p.evaluate(() => document.querySelector('#cycleRoot').innerText.replace(/\s+/g, ' ')); // 27 Dec 2026: the glance now sits in a named row, so the whole page is read
      check('after a birth: periods from before the pregnancy are not called "back"', !/Your periods are back/.test(body) && /paused until your periods come back/.test(body), body.slice(0, 400));
      check('…no period date and no "learning your cycle" card', !(await p.$('#cyLearning')) && !(await p.$('#cyEstimate .cy-range')));
      await openGlance(p); const t = await txt(p, '#cyInsightBlock');
      check('…insight: kind, nothing asked of her', /After a birth, periods can take months to come back\. There is nothing you need to do here\./.test(t) && !BANNED.test(t), t);
      await c.close();
    }
    { // 5. 320 px wide.
      const { c, p } = await page(320);
      await openGlance(p);
      check('320 px wide, nothing logged: the block reads kindly and nothing overflows', /Nothing is logged yet, and that is fine\./.test(await txt(p, '#cyInsightBlock')) && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await c.close();
    }
    check('nothing went off-site', offsite.length === 0, offsite.slice(0, 3).join(' '));
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed: ' + (e.stack || e)); }
  await b.close();
  console.log(fails ? `cycle-insight-ui: ${fails} FAILED` : 'cycle-insight-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
