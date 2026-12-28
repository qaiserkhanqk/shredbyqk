// Browser test of the screen changes of 2026-12-12 (QK: "build all these screens"): Nutrition add bar, the first-tap fix
// on a held meal, Training's next-set outline, Longevity's next step, Brain's first step, Mind's support link and the
// step after a mood tap. Run: node tests/screens-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp: walk } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  async function signUp(area) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper (route after body), stopping on the plan
    // review so a physical plan can train every day (today always has a workout).
    await walk(p, { route: area === 'mental' ? 'wellbeing' : area, gender: 'man', finish: false });
    await p.evaluate(() => { const d = document.querySelector('#obMoreWrap'); if (d) d.open = true; }); /* 15 Dec 2026: days and week fold behind "Your week" */ if (area === 'physical') for (let i = 0; i < 7 && await p.$('#obDays [data-day][aria-pressed=false]'); i++) await p.click('#obDays [data-day][aria-pressed=false]');
    await p.click('#obDone'); await p.waitForTimeout(900);
    return { c, p };
  }
  const go = async (p, tab) => { await p.click(`.tabs [data-tab=${tab}]`); await p.waitForTimeout(700); };
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  try {
    { // Nutrition: the add bar, and a held meal added on the first tap
      const { c, p } = await signUp('physical');
      await go(p, 'food');
      const bar = await p.evaluate(() => {
        const q = s => document.querySelector(s), after = (a, z) => !!(q(a).compareDocumentPosition(q(z)) & 4), bar = q('#foodAddBar');
        return { aboveNumbers: after('#foodAddBar', '#foodToday'), afterPlan: after('#planNow', '#foodAddBar') && after('#foodToday', '#planNow'), beforePlan: after('#foodAddBar', '#planNow'), logTop: !!q('#planToday [data-logfood]'), search: bar.contains(q('#foodSearch')), voice: bar.contains(q('#foodVoice')), scan: bar.contains(q('#foodScan')), photo: bar.contains(q('#foodPhotoBtn')),
          resultsNext: after('#foodAddBar', '#foodResults') && after('#foodResults', '#foodLog'), top: Math.round(bar.getBoundingClientRect().top),
          taps: [...bar.querySelectorAll('.add-ways > button')].filter(x => !x.hidden).map(x => Math.round(x.getBoundingClientRect().height)) };
      });
      // 15 Dec 2026 (launch brief §05 replaces QK 2026-12-12 "add bar on top"): the day's progress, My diet plan and My
      // supplements lead; the add bar opens the logging part, and "+ Log food" at the top of the plan jumps to it.
      // 26 Dec 2026: this file was in no run list and missed the later order (QK final brief §6, 19 Dec 2026): Snap and the add bar
      // come straight after the day's numbers, then the plan and supplements (also pinned by tests/snap-review-1219.cjs).
      check('Nutrition: the day\'s numbers, then the add bar, then plan and supplements; "+ Log food" at the top', !bar.aboveNumbers && bar.beforePlan && bar.logTop, JSON.stringify(bar));
      check('…with search, photo, voice and barcode all inside it', bar.search && bar.voice && bar.scan && bar.photo, JSON.stringify(bar));
      check('…results open directly under it', bar.resultsNext, JSON.stringify(bar));
      check('…and each way in is at least 44 px tall', bar.taps.length >= 2 && bar.taps.every(h => h >= 44), JSON.stringify(bar.taps));
      const rows = () => p.$$eval('#foodLog [data-entry], #foodLog .log-row, #foodLog .row', r => r.length);
      await p.fill('#foodSearch', 'nihari paratha chai'); await p.waitForSelector('#mealAddAll', { timeout: 5000 }).catch(() => {});
      await p.fill('#foodSearch', 'samosa'); await p.waitForTimeout(500);
      await p.fill('#foodSearch', ''); await p.dispatchEvent('#foodSearch', 'input'); await p.waitForTimeout(600);
      const before = await p.innerText('#foodLog');
      if (await p.isVisible('#heldAdd')) {
        await p.click('#heldAdd'); await p.waitForTimeout(600);
        const after = await p.innerText('#foodLog');
        check('a held meal is added on the first tap (the list no longer slides under the finger)', !(await p.isVisible('#heldAdd')) && /nihari/i.test(after) && !/nihari/i.test(before), after.slice(0, 120).replace(/\n/g, ' | '));
      } else check('held meal card shown', false, 'no #heldAdd');
      void rows;
      // Training: the next set to do is outlined, and moves on after a tick
      await go(p, 'train');
      await p.click('#nextBtn').catch(() => {}); await p.waitForTimeout(700);
      if (await p.isVisible('#rsheet')) { await p.click('#rsheet .cta').catch(() => {}); await p.waitForTimeout(900); }
      if (await p.isVisible('#wlList .wl-row')) {
        const first = await p.evaluate(() => { const n = document.querySelectorAll('#wlList .wl-next'); return { count: n.length, isFirstOpen: n[0] === document.querySelector('#wlList .wl-row:not(.done)'), current: n[0]?.getAttribute('aria-current') }; });
        check('Training: exactly one set is outlined, the next one to do', first.count === 1 && first.isFirstOpen && first.current === 'step', JSON.stringify(first));
        await p.fill('#wlList .wl-next [data-wlf=reps]', '8'); await p.click('#wlList .wl-next [data-wltick]'); await p.waitForTimeout(600);
        const second = await p.evaluate(() => { const n = document.querySelectorAll('#wlList .wl-next'); return { count: n.length, isFirstOpen: n[0] === document.querySelector('#wlList .wl-row:not(.done)'), done: document.querySelectorAll('#wlList .wl-row.done').length }; });
        check('…and after a tick the outline moves to the following set', second.count === 1 && second.isFirstOpen && second.done === 1, JSON.stringify(second));
      } else check('Training: workout list opened', false, await screenOn(p));
      await c.close();
    }
    { // Longevity, Brain, Mind
      const { c, p } = await signUp('mental');
      await go(p, 'longevity');
      const lg = await p.evaluate(() => { const q = s => document.querySelector(s); return { line: q('#lgNextLine')?.textContent, btn: q('#lgNextBtn')?.textContent, first: [...q('#lgBio').children].find(e => e.textContent.trim())?.id /* 23 Dec 2026: the safety-banner holder (#lgAlerts, added with the one-banner change) sits above and is empty when nothing is urgent; the check is on the first thing a member sees */, genes: !!q('#lgBio [data-bio=genes]'), genesBtn: !!q('#lgBio button[data-bio=genes][data-go=genes]'), genesAfterFamily: [...document.querySelectorAll('#lgBio .lg-as')].map(e => e.dataset.bio) /* 27 Dec 2026: Family and Genes sit in "More checks" */.join().includes('family,genes') /* 15 Dec 2026 (brief §06): records list, Genes straight after Family history, not last */, soon: /coming soon/i.test(q('#lgBio').textContent) }; });
      check('Longevity: the assessments lead, then one sentence and one button', lg.first === 'lgAssess' && /check yet\.$/.test(lg.line || '') && /^Start /.test(lg.btn || ''), JSON.stringify(lg));
      // Changed 13 Dec 2026 at QK's request: the Genes tile shows again, greyed out, after Family history, never a button.
      // 23 Dec 2026: deliberate change (audit 04 finding 2). The Genes row was a dead "coming soon" tile; it now opens a guide
      // screen. Was: greyed out, "coming soon", not a button.
      check('Longevity: Genes row after Family history opens its guide; no "coming soon"', lg.genes && lg.genesBtn && lg.genesAfterFamily && !lg.soon, JSON.stringify(lg));
      await p.click('#lgNextBtn'); await p.waitForTimeout(700);
      // 26 Dec 2026, deliberate change (Longevity brief): the first check opens on this same private screen, not on another one.
      check('…and the button opens that check', (await screenOn(p)) === 'longevity' && await p.isVisible('#lgFour[data-lg4view=fit] #lg4FWaist'), await screenOn(p));
      await go(p, 'brain');
      const step = (await p.textContent('#brain')).replace(/\s+/g, ' ');
      check('Brain: a new user\'s first step is the 45-second game', /Colour Clash · 45 seconds/.test(step) && /Start Colour Clash/.test(step), step.slice(0, 200));
      check('Mind: "Help now" is on the first screenful, once', await p.evaluate(() => { const b = document.querySelector('#brain [data-go=help]'), r = b.getBoundingClientRect(); return r.height >= 44 && r.top < innerHeight && !document.querySelector('#brain [data-support]'); }));
      await p.click('#brain [data-go=help]'); await p.waitForTimeout(600);
      check('…and opens the Help now screen', (await screenOn(p)) === 'help', await screenOn(p));
      await go(p, 'brain');
      await p.click('#mindFace2'); await p.waitForTimeout(500);
      const low = await p.evaluate(() => ({ line: document.querySelector('#moodNext')?.textContent, btn: document.querySelector('#moodNextBtn')?.textContent }));
      check('Mood "Low": one gentle next step, a calming exercise', low.btn === 'Calm now' && /slow breathing/.test(low.line || ''), JSON.stringify(low));
      check('…worded as an offer, not advice about a condition', !/should|must|depress|anxiety disorder|treat|diagnos/i.test(low.line || ''), low.line);
      await p.click('#mindFace5'); await p.waitForTimeout(500);
      check('Mood "Great": three good things', (await p.textContent('#moodNextBtn').catch(() => '')) === 'Three good things');
      await p.click('#mindFace2'); await p.waitForTimeout(400); await p.click('#moodNextBtn'); await p.waitForTimeout(900);
      check('…and the low-mood step opens calming', (await screenOn(p)) === 'calm', await screenOn(p));
      check('Peace: "Need support?" at the top too', await p.evaluate(() => { const b = document.querySelector('#calm [data-support]'); return !!b && b.getBoundingClientRect().top < 200; }));
      await c.close();
    }
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'screens-ui: all pass'); process.exit(fails ? 1 : 0);
})();
