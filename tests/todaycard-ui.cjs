// Home's Today card in the browser (QK, 2026-12-12): one sentence and exactly one filled button under the greeting.
// Run: node tests/todaycard-ui.cjs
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
  // Sign up through the short flow with the clock's hour fixed, stopping on the plan screen.
  async function signUp(area, hour) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(h => { Date.prototype.getHours = function () { return h; }; }, hour);
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper (route after body), stopping on the plan review.
    await walk(p, { route: area === 'mental' ? 'wellbeing' : area, gender: 'man', finish: false });
    return { c, p };
  }
  const card = p => p.evaluate(() => {
    const v = s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; };
    const q = s => document.querySelector(s);
    return {
      shown: v('#todayCard'), eyebrow: q('#tcEyebrow').textContent, line: q('#tcLine').textContent,
      start: v('#hwStart') ? q('#hwStart').textContent : null, other: v('#tcBtn') ? q('#tcBtn').textContent : null,
      afterFaith: !!(q('#faithCard').compareDocumentPosition(q('#todayCard')) & 4),
      // 15 Dec 2026, later the same night (after screenshots): deliberate change. The score card sits directly UNDER the
      // Today card, so the one next action stays on the first screen; checked as "score card follows the Today card".
      // 19 Dec 2026 (QK final brief §4): deliberate change again. Home's order is now the daily name, the score grid,
      // My standing, then today's priorities, so the score grid and My standing sit ABOVE the Today card.
      // 19 Dec 2026 (client-journey brief §2 step 4): the one action now comes BEFORE the measures strip and My standing.
      scoresAbove: !!(q('#scoreCard').compareDocumentPosition(q('#todayCard')) & 4) && !!(q('#todayCard').compareDocumentPosition(q('#homeStanding')) & 4),
    };
  });
  const screenOn = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
  try {
    // Training day: every weekday picked on the plan screen, so today has a session whatever the date.
    {
      const { c, p } = await signUp('physical', 9);
      // The row redraws on each tap, so find the next unpicked day afresh every time.
      await p.evaluate(() => { const d = document.querySelector('#obMoreWrap'); if (d) d.open = true; }); /* 15 Dec 2026: days and week fold behind "Your week" */ for (let i = 0; i < 7 && await p.$('#obDays [data-day][aria-pressed=false]'); i++) await p.click('#obDays [data-day][aria-pressed=false]');
      await p.click('#obDone'); await p.waitForTimeout(900);
      const t = await card(p);
      // 27 Dec 2026 (QK: the member's own twin at the centre of Home, with the score rings beside it): deliberate order change.
      // #twinHome holds #scoreCard and comes before the one action; on a phone under 700 px tall the action still comes first.
      check('training day: the Today card sits under the faith card and the twin with its rings, and above My standing', t.shown && t.afterFaith && t.scoresAbove, JSON.stringify(t));
      check('…its one button is Start, even in the morning', /^Start (today's|optional) workout$/.test(t.start || '') && !t.other, JSON.stringify(t));
      check('…and the sentence names the session and its length', /about \d+ min( \+ \d+ min cardio)?\.$/.test(t.line) /* 31 Dec 2026 (QK): the easy cardio is on top and named */, t.line);
      await p.click('#hwStart'); await p.waitForTimeout(700);
      check('Start opens today\'s workout', await p.isVisible('#rsheet'), await screenOn(p));
      await c.close();
    }
    // Mind focus, morning: no session to start, so the card asks how you feel.
    {
      const { c, p } = await signUp('mental', 9);
      await p.click('#obDone'); await p.waitForTimeout(900);
      let t = await card(p);
      check('no session, morning: the card asks how you feel, with one button', t.shown && t.other === 'Answer' && !t.start && /How do you feel today/.test(t.line), JSON.stringify(t));
      await p.click('#tcBtn', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700); // a failed check above must not stop the later cases
      check('Answer brings the feel question into view', await p.evaluate(() => { const r = document.querySelector('#readyCard').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }));
      await p.click('#readyCard [data-feel]').catch(() => {}); await p.waitForTimeout(700);
      t = await card(p);
      check('once answered, the card moves on', !!t.other && t.other !== 'Answer', JSON.stringify(t));
      await c.close();
    }
    // Mind focus, late evening: wind down.
    {
      const { c, p } = await signUp('mental', 22);
      await p.click('#obDone'); await p.waitForTimeout(900);
      const t = await card(p);
      check('no session, late evening: wind down with Calm now', t.other === 'Calm now' && /wind down/.test(t.line), JSON.stringify(t));
      await p.click('#tcBtn', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700);
      check('Calm now opens the calm screen', (await screenOn(p)) === 'calm', await screenOn(p));
      await c.close();
    }
    // Rehab: Home still has exactly one filled button on the card.
    {
      const { c, p } = await signUp('rehab', 14);
      await p.click('#obDone'); await p.waitForTimeout(1300);
      await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(600);
      const t = await card(p);
      check('rehab: exactly one filled button on the card', t.shown && [t.start, t.other].filter(Boolean).length === 1, JSON.stringify(t));
      await c.close();
    }
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'todaycard-ui: all pass'); process.exit(fails ? 1 : 0);
})();
