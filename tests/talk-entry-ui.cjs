// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// One support entry (QK client-journey brief §2 step 5, 19 Dec 2026). Run: node tests/talk-entry-ui.cjs
// "Talk to Muhammad" is the single persistent entry: on every main screen it is visible, at least 44 px, not covered, and
// has a visible keyboard focus style. From it: Help now stays visible, the four ways (Just listen, Help me decide,
// Change my plan, Talk to a person), Muhammad clearly labelled as the app's automated assistant (type or talk), and
// a coach's messages apart from him. The floating chat button is retired only because of that parity: it is hidden
// everywhere, the Mind tab is no longer under it (coverage ledger UXA-ED0595) and in-app routes that open Muhammad
// still work. Guest path: a quick start with no account reaches the same entry.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

(async () => {
  const b = await launch(), errs = [];
  async function open(width, height) {
    const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    return { c, p };
  }
  const wait = (p, ms) => p.waitForTimeout(ms);
  // Is the element visible, at least 44 px, and the top element at its centre (nothing covering it)?
  const reach = (p, sel) => p.evaluate(s => {
    const e = document.querySelector(s); if (!e || !e.getClientRects().length || getComputedStyle(e).display === 'none') return 'hidden';
    const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!(hit === e || e.contains(hit))) return `covered by ${hit?.id || hit?.className || hit?.tagName}`;
    return r.height >= 43.5 ? '' : `only ${Math.round(r.height)} px`;
  }, sel);
  const fabShown = p => p.evaluate(() => { const f = document.querySelector('#chatFab'); return !!f && f.getClientRects().length > 0 && getComputedStyle(f).display !== 'none'; });

  try {
    for (const [w, h] of [[375, 667], [320, 568]]) {
      const { c, p } = await open(w, h);
      await signUp(p, { route: 'physical', gender: 'woman', age: 34, name: 'Noor' }); await wait(p, 800);
      for (const t of ['train', 'food', 'today', 'longevity', 'brain']) {
        await p.click(`.tabs [data-tab=${t}]`); await wait(p, 500); await p.evaluate(() => scrollTo(0, 0));
        check(`${w}×${h} ${t}: Talk to Muhammad is reachable (visible, 44 px, not covered)`, (await reach(p, '#talkBtn')) === '', await reach(p, '#talkBtn'));
        check(`${w}×${h} ${t}: no floating chat button`, !(await fabShown(p)));
        if (t === 'brain') check(`${w}×${h}: the Mind tab is not under anything`, (await reach(p, '.tabs [data-tab=brain]')) === '', await reach(p, '.tabs [data-tab=brain]'));
      }
      // Me and Help now (not tabs) keep the entry too.
      for (const go of ['progress', 'help']) {
        await p.evaluate(g => window.__shred?.tab?.(g), go); await wait(p, 500); await p.evaluate(() => scrollTo(0, 0));
        check(`${w}×${h} ${go}: Talk to Muhammad is reachable`, (await reach(p, '#talkBtn')) === '', await reach(p, '#talkBtn'));
      }
      if (w === 375) {
        // Keyboard focus is visible on the entry (coverage ledger UXA-783ED3).
        await p.evaluate(() => window.__shred?.tab?.('today')); await wait(p, 400);
        await p.evaluate(() => document.querySelector('#talkBtn').blur()); await p.focus('#meBtn'); await p.keyboard.press('Shift+Tab'); await wait(p, 100);
        const f = await p.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); return { id: e.id, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 }; });
        check('Talk to Muhammad shows a focus ring from the keyboard', f.id === 'talkBtn' && f.outline, JSON.stringify(f));
        // The Talk screen: Help now, the four ways, Muhammad labelled as an assistant, the coach apart.
        await p.click('#talkBtn'); await wait(p, 600);
        const t = await p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, help: !!document.querySelector('#talkSafety [data-go=help]')?.getClientRects().length,
          modes: [...document.querySelectorAll('#talkModes [data-tmode]')].map(b => b.textContent.trim()),
          asst: document.querySelector('#talkAssistant')?.innerText.replace(/\s+/g, ' ') || '', coach: !!document.querySelector('#talkCoachMsg') }));
        check('Talk to Muhammad opens the Talk screen with Help now visible', t.on === 'talk' && t.help, JSON.stringify(t));
        check('…the four ways stay: Just listen, Help me decide, Change my plan, Talk to a person', t.modes.join('|') === 'Just listen|Help me decide|Change my plan|Talk to a person', t.modes.join('|'));
        check('…Muhammad is labelled as the app\'s automated assistant, not a person, with type and talk', /automated assistant/.test(t.asst) && /not a person/.test(t.asst) && /Chat with Muhammad/.test(t.asst) && /Speak and listen/.test(t.asst) /* 23 Dec 2026: QK renamed "Talk out loud"; it is dictation and read-aloud, not a live call */ && !/Talk out loud/.test(t.asst) && !/\bAI\b/.test(t.asst), t.asst);
        check('…no coach message card when there is none (a coach\'s messages are a separate card)', !t.coach);
        await p.click('#talkAssistant [data-talk-chat]'); await wait(p, 700);
        check('Chat with Muhammad opens the chat', await p.isVisible('#chatSheet') && /Muhammad/.test(await p.textContent('#chatBotName')));
        await p.click('#chatClose').catch(() => {}); await wait(p, 300);
        // An in-app route that still opens Muhammad through the hidden button keeps working.
        await p.evaluate(() => document.querySelector('#chatFab').click()); await wait(p, 600);
        check('in-app routes to Muhammad still open the chat', await p.isVisible('#chatSheet'));
        await p.click('#chatClose').catch(() => {}); await wait(p, 300);
      }
      await c.close();
    }
    // Guest: quick start with no account, then the same entry.
    { const { c, p } = await open(375, 667);
      await p.click('#obExplore'); await wait(p, 300); await p.click('#qkStart [data-qs-intent=quiet]'); await wait(p, 800);
      check('guest (no account): Talk to Muhammad is reachable on Home', (await reach(p, '#talkBtn')) === '', await reach(p, '#talkBtn'));
      await p.click('#talkBtn'); await wait(p, 500);
      check('guest: Help now and Muhammad are on Talk', await p.isVisible('#talkSafety') && await p.isVisible('#talkAssistant'));
      await c.close(); }
    // Try something now: Log a meal is the fourth equal choice; Nutrition opens with Snap and Search, no camera, no body data.
    { const { c, p } = await open(375, 667);
      await p.click('#obExplore'); await wait(p, 300);
      const ch = await p.$$eval('#qkStart .ob-pick > button', els => els.map(e => ({ t: e.textContent.trim(), h: Math.round(e.getBoundingClientRect().height) })));
      check('Try something now: Strength, A quiet break, Easy movement and Log a meal as equal choices', ch.map(x => x.t).join('|') === 'Strength|A quiet break|Easy movement|Log a meal' && new Set(ch.map(x => x.h)).size === 1, JSON.stringify(ch));
      let chooser = false; p.on('filechooser', () => { chooser = true; });
      await p.click('#qkStartMeal'); await wait(p, 900);
      const f = await p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, snap: !!document.querySelector('#foodPhotoBtn')?.getClientRects().length, search: !!document.querySelector('#foodSearch')?.getClientRects().length,
        body: ['#obWeight', '#obHeight', '#obAge'].some(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }) }));
      // Snap shows only with the photo service and a confirmed adult (js/food.js applyPhotoGate, unchanged); this test build
      // has no photo service, so Search is the way in here and Snap's absence is the gate, not the journey.
      check('Log a meal opens Nutrition with Search (Snap where the photo gate allows); no camera opens by itself; no body data asked', f.on === 'food' && f.search && !chooser && !f.body, JSON.stringify({ ...f, chooser }));
      await c.close(); }
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `talk-entry-ui: ${fails} of ${n} failed` : `talk-entry-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
