// Home computes ONE current context before it draws anything (owner's brief §4, 17 Dec 2026). Run: node tests/home-context.cjs
// Before: renderToday drew the score card first and worked out today's step last, so the score card read whatever
// step was left over from the previous render (none on a fresh open, yesterday's after midnight). On a rest day a
// fresh open said "No wins yet today. Your next step is below." instead of "Rest is part of today's plan.", and on a
// recovery day the walk line could still push "Plan my next walk".
// Also checks, at 320, 375, 390 and 430 px: the one obvious action is on the first screen with an accessible name,
// with large text and reduced motion; and the first quick-start "short walk" opens a walk entry, not the Training list.
const { launch } = require('./browser.cjs');
const { signUp: walk } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.png': 'image/png' };
const SHOTS = process.env.HOME_SHOTS; // 'before' | 'after': save the 375 px Home into docs/launch/screens/
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const KEY = 'shred_qk_v1';

(async () => {
  const b = await launch(), errs = [];
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  async function page(width, height, hour, { motion = 'no-preference', big = false } = {}) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width, height }, reducedMotion: motion });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(h => { Date.prototype.getHours = function () { return h; }; }, hour);
    if (big) await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '150%'; }));
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    return { c, p };
  }
  // Edit the saved state and open the app again, as a member would the next morning.
  const reopen = async (p, f) => {
    await p.evaluate(([K, src]) => { const S = JSON.parse(localStorage.getItem(K)); new Function('S', src)(S); localStorage.setItem(K, JSON.stringify(S)); }, [KEY, `(${f})(S)`]);
    await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => scrollTo(0, 0));
  };
  const home = p => p.evaluate(() => {
    const q = s => document.querySelector(s), vis = el => !!el && !el.hidden && el.getBoundingClientRect().height > 0;
    const btn = [q('#hwStart'), q('#tcBtn'), ...document.querySelectorAll('#qkToday button.cta')].find(vis);
    const r = btn?.getBoundingClientRect();
    // 19 Dec 2026 (QK final brief §4): the wins line moved from the score card into #homeWins; read both.
    return { score: ((q('#scoreCard')?.textContent || '') + ' ' + (q('#homeWins')?.textContent || '')).replace(/\s+/g, ' ').trim(), plan: !!q('#homeWins [data-hs="act:plan-walk"]'),
      btn: btn ? { name: (btn.getAttribute('aria-label') || btn.textContent).trim(), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) } : null,
      overflow: document.documentElement.scrollWidth - innerWidth, line: q('#tcLine')?.textContent || '' };
  });
  try {
    // A. Rest day, fresh open: the score card knows it is a rest day on the very first render.
    {
      const { c, p } = await page(375, 667, 15);
      await walk(p, { route: 'physical', gender: 'man', name: 'Sam' });
      await reopen(p, S => { const t = new Date().getDay(); S.plan.days = [0, 1, 2, 3, 4, 5, 6].filter(d => d !== t).slice(0, 3); S.profile.planAcceptedAt ||= Date.now() - 864e5; });
      const h = await home(p);
      check('rest day, fresh open: the score card says rest is part of the plan', /Rest is part of today's plan/.test(h.score), h.score.slice(0, 200));
      check('rest day, fresh open: it never says "Your next step is below" with no step', !/Your next step is below/.test(h.score), h.score.slice(0, 200));
      if (SHOTS) { fs.mkdirSync(path.join(ROOT, 'docs/launch/screens'), { recursive: true }); await p.evaluate(() => document.querySelector('#scoreCard').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: path.join(ROOT, `docs/launch/screens/home-375-${SHOTS}.png`), type: 'png' }); await p.evaluate(() => scrollTo(0, 0)); }
      await c.close();
    }
    // B. Recovery day ("Rough" this morning) with a walk goal: the walk line keeps the facts and never pushes a walk,
    //    from the first render.
    {
      const { c, p } = await page(390, 844, 10);
      await walk(p, { route: 'physical', gender: 'woman', name: 'Ana' });
      await reopen(p, S => {
        const now = Date.now();
        S.readiness = [...(S.readiness || []), { at: now - 60e3, feel: 'rough', sleepQ: 7, fatigue: 7, stress: 7, soreness: 7 }];
        // 23 Dec 2026, deliberate change: since the one-phone brief (22 Dec, QK: a poor check-in is an offer, never a silent
        // change) a "Rough" check-in alone no longer makes a recovery day. Her tap on "Make today easier" does (S.readyOffer),
        // so this case now includes that tap. This check failed on the build before today's work for the same reason.
        S.readyOffer = { day: new Date(now).toDateString(), at: now - 30e3, via: 'home' };
        ((S.goals ||= {}).habits ||= {})['walk-after-dinner'] = { id: 'walk-after-dinner', kind: 'walk', after: null, perWeek: 5, since: now - 7 * 864e5 };
        ((S.acts ||= {}).log ||= []).push({ id: 'w1', kind: 'walk', start: now - 3 * 3600e3, mins: 20, at: now - 3 * 3600e3 + 20 * 60e3 });
      });
      const h = await home(p);
      check('recovery day, fresh open: no "Plan my next walk" on the score card', !h.plan, h.score.slice(0, 200));
      check('recovery day, fresh open: no walk goal push ("more to reach your goal")', !/more (and you'll )?(to )?reach your goal/i.test(h.score), h.score.slice(0, 200));
      await c.close();
    }
    // C. One obvious action at four widths, large text and reduced motion: on screen, named, no sideways scroll.
    for (const [w, ht] of [[320, 568], [375, 667], [390, 844], [430, 932]]) {
      const { c, p } = await page(w, ht, 9, { motion: 'reduce', big: w === 320 });
      await walk(p, { route: 'physical', gender: 'man', name: 'Lee' });
      await p.evaluate(() => scrollTo(0, 0)); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0));
      const h = await home(p);
      check(`${w}px: one obvious action with an accessible name`, !!h.btn && h.btn.name.length > 2, JSON.stringify(h.btn));
      check(`${w}px: the action is at least 44 px tall`, !!h.btn && h.btn.height >= 44, JSON.stringify(h.btn));
      check(`${w}px${w === 320 ? ' (150% text)' : ''}: no sideways scroll on Home`, h.overflow <= 1, String(h.overflow));
      // 19 Dec 2026 (QK final brief §4): deliberate change. The score grid and My standing now sit above today's
      // priorities, so on a 667 px screen the action is one short scroll away; from 844 px it stays on the first screen.
      if (w !== 320 && ht >= 800) check(`${w}px: the action is on the first screen`, !!h.btn && h.btn.bottom <= ht - 56, JSON.stringify(h.btn));
      if (w !== 320 && ht < 800) check(`${w}px: the action's card starts on the first screen (changed 19 Dec 2026)`, await p.evaluate(h => { const c = ['#qkToday', '#todayCard'].map(s => document.querySelector(s)).find(e => e && !e.hidden); return !!c && c.getBoundingClientRect().top < h - 96; }, ht));
      await c.close();
    }
    // D. Deep links: Home and Mind open from a link; Training opens with the calendar at the top.
    {
      const { c, p } = await page(390, 844, 11);
      await walk(p, { route: 'physical', gender: 'man', name: 'Kai' });
      for (const [t, id] of [['today', 'today'], ['calm', 'calm'], ['train', 'train']]) {
        await p.goto(`https://shred.local/?tab=${t}`); await p.waitForTimeout(800);
        const on = await p.evaluate(() => document.querySelector('.screen.on')?.id);
        check(`deep link ?tab=${t} opens ${id}`, on === id, on);
      }
      const cal = await p.evaluate(() => { const vis = e => !!e && !e.hidden && e.getBoundingClientRect().height > 0; const first = [...document.querySelector('#train').children].filter(vis).find(e => !e.classList.contains('page-head')); const r = document.querySelector('#trainCal').getBoundingClientRect(); return { first: first?.id || first?.className || '', top: Math.round(r.top), h: Math.round(r.height) }; });
      check('Training opens with the calendar at the top (first block under the date, on the first screen)', cal.first === 'trainCal' && cal.h > 0 && cal.top < 200, JSON.stringify(cal));
      await c.close();
    }
    // E. Quick start "Easy movement": the walk button opens a walk entry, not the general Training list.
    {
      const { c, p } = await page(390, 844, 11);
      await p.click('#obExplore'); await p.waitForTimeout(300);
      const chosen = await p.$('#qkStart [data-qs-intent=move]'); if (chosen) await chosen.click();
      await p.waitForTimeout(800);
      const go = await p.$('#qkToday [data-qk-act="walk"]');
      check('quick start "Easy movement": Home shows the walk button', !!go);
      if (go) {
        await go.click(); await p.waitForTimeout(700);
        // 17 Dec 2026: two helpers fixed this gap the same night; the merged app keeps the sign-up helper's version, a
        // movement timer on Home with the chosen minutes and any hold or sore area (js/quickstart-ui.js startMove). Still
        // not the general Training list, which is what this check guards.
        const s = await p.evaluate(() => ({ text: document.querySelector('#qkToday')?.textContent || '', on: document.querySelector('.screen.on')?.id }));
        check('quick start walk: opens a usable movement entry on Home, not the Training list', s.on !== 'train' && /Easy movement/i.test(s.text), JSON.stringify(s).slice(0, 200));
      }
      await c.close();
    }
  } catch (e) { fails++; console.log('FAIL threw', e.message); }
  check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `home-context: ${fails} FAILED` : 'home-context: all pass'); process.exit(fails ? 1 : 0);
})();
