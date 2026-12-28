// 28 Dec 2026, on the real screens: someone waiting for a person, only listened to, paused, ended or gone is never sent
// to train by the Monday card, QK's line, Me, the board, the assistant or the chat; a low mood is offered support; and a
// workout they ask for is still given. A made-up member. Rules: tests/held-no-push.test.mjs. Run: node tests/held-no-push-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(JSON.stringify(got)).slice(0, 700)}`}`); };
const PUSH = /one (small |short )?session|10 minutes|more training day|sessions? to go|more sessions?|train \d|jumping back|still fit|behind|back on track|keep that promise|keeps the habit|first session|let's start|steps on \d/i;
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB', viewport: { width: 390, height: 844 } });
  await c.route('**/*', r => (new URL(r.request().url()).host === 'shred.local' ? serve(r) : r.fulfill({ status: 200, body: '' })));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: new Date('2026-12-23T13:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred); await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(500);
  const as = async (who, { never = false } = {}) => {
    await p.evaluate(({ who, never }) => {
      const S = window.__shred.S, D = 864e5, now = Date.now(), key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      for (const k of ['dayBrain', 'serviceExit', 'membership', 'opps', 'rehab', 'mindShare', 'barrier', 'reports', 'opportunities', 'holdDays', 'moodLog']) delete S[k];
      S.prog = {}; S.profile.startedAt = now - 90 * D; S.profile.weeklyGoal = 3; S.profile.name = 'Test'; S.profile.also = ['fitness', 'mind']; S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6] }; S.prefs = { ...(S.prefs || {}) }; delete S.prefs.listenUntil;
      S.sessions = never ? [] : [0, 2, 4].map(i => { const t = now - (20 + i) * D; return { at: t, ex: 'squat', kg: 40, reps: 8, good: 8, workoutId: `w${i}`, workoutDay: key(t) }; });
      if (who === 'person') S.mindShare = { at: now - 36e5, answer: 'struggling' };
      if (who === 'listen') S.prefs.listenUntil = now + 6 * 36e5;
      if (who === 'paused' || who === 'ended') S.membership = { status: who, source: 'billing' };
      if (who === 'left') S.serviceExit = { at: now - D };
      if (who === 'ill') { S.dayBrain = { days: { [key(now)]: { ill: true } } }; S.moodLog = [{ at: now - 36e5, day: key(now), mood: 3, x: { ill: true } }]; }
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); for (const k of Object.keys(localStorage)) if (/chat/i.test(k)) localStorage.removeItem(k);
    }, { who, never });
    await p.reload(); await p.waitForFunction(() => window.__shred); await p.waitForTimeout(2200);
  };
  const text = s => p.evaluate(s => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() || '', s);
  const screens = async () => {
    const o = { monday: await text('#weekMoment'), nudge: await text('#nudge'), title: await text('#weekTitle'), also: await text('#alsoCard') };
    await p.evaluate(async () => { const m = await import('/js/board-ui.js'); await m.renderBoard?.(); }); await p.waitForTimeout(150);
    o.board = (await p.evaluate(() => [...document.querySelectorAll('#bMine .fa-lever span')].map(e => e.textContent))).filter(t => /train|steps/i.test(t)).join(' | '); return o;
  };
  const say = async t => {
    if (!await p.evaluate(() => !!document.querySelector('#chatText')?.getClientRects().length)) { await p.evaluate(() => scrollTo(0, 0)); await p.click('#talkBtn'); await p.waitForTimeout(300); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForTimeout(300); }
    const before = await text('#chatSheet'); await p.fill('#chatText', t); await p.press('#chatText', 'Enter'); await p.waitForTimeout(1300); const after = await text('#chatSheet'); const i = after.lastIndexOf(t); return i < 0 ? after.slice(before.length - 200) : after.slice(i + t.length);
  };
  // Nothing in the way: the invitations are there, so the checks below can fail.
  await as('none'); const open = await screens(); check('control: the Monday card invites', PUSH.test(open.monday), open); check('control: the board asks for training', /Train \d/.test(open.board), open); check('control: "Also today" lists an easy run', /easy run/.test(open.also), open.also);
  const low0 = await say('I have no motivation'); check('control: a low mood gets a small step', PUSH.test(low0), low0);
  for (const who of ['person', 'listen', 'paused', 'ended', 'left']) {
    await as(who); const s = await screens();
    check(`${who}: the Monday card is there and sends nobody to train`, /3 numbers/.test(s.monday) && !PUSH.test(s.monday), s.monday);
    check(`${who}: QK's line, Me and the board do not either`, !PUSH.test(`${s.nudge} ${s.title} ${s.board}`) && !/Train \d|steps/i.test(s.board), s);
    check(`${who}: "Also today" keeps the calm step and no run`, /calm/.test(s.also) && !/run|walk/i.test(s.also), s.also);
    const low = await say('I have no motivation'); check(`${who}: a low mood is offered support, no training`, /QK/.test(low) && !PUSH.test(low), low);
    const track = await say('am I on track?'); check(`${who}: "am I on track?" is not told off`, !PUSH.test(track), track);
    const w = await say('show me my workout'); check(`${who}: the workout they ask for is given`, /1\. /.test(w) && /minutes/.test(w), w);
  }
  await as('person', { never: true }); const s0 = await screens(); check('waiting for a person, never trained: no "first session today"', !PUSH.test(`${s0.nudge} ${s0.title} ${s0.monday}`) && s0.nudge.length > 0, s0);
  await as('ill'); const si = await screens(); check('ill today: "Also today" lists no run', !/run|walk/i.test(si.also), si.also); const w = await say('show me my workout'); check('ill today: the workout is withheld', !/1\. /.test(w) && /ill day|rest day/.test(w), w);
  check('no page errors', !errs.length, errs);
  await b.close(); console.log(fails ? `${fails} of ${n} FAILED` : `held-no-push-ui: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
