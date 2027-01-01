// OA class, RA flare days and the brisk walking plan in the real app (js/programmes-ui.js, 2026-12-10).
// Run: node tests/programmes-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const D = 864e5;
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    const text = async sel => (await p.textContent(sel)) || '';
    const startCond = async (id, area) => {
      if (area) await tap(`#areaChips [data-area="${area}"]`);
      await tap(`#condList [data-cond=${id}]`);
    // 31 Dec 2026: only rows that ask something ([data-i]). The arthritis check now also shows the saved age, a line with a Change button and no yes/no.
      for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q[data-i]'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
      await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(400);
    };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); // short sign-up 2026-12-12: focus, injury, about, body, plan (name optional, on the plan)
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 60; });

    // 1. OA class: listed under Knee and Hip.
    check('the OA class is listed under Knee', await p.isVisible('#condList [data-cond=oaClass]'));
    await tap('#areaChips [data-area="Hip"]');
    check('…and under Hip', await p.isVisible('#condList [data-cond=oaClass]'));
    await startCond('oaClass');
    check('the class programme started', await p.evaluate(() => window.__shred.S.rehab.active?.cond === 'oaClass'));
    await p.waitForSelector('#classCard', { timeout: 3000 }).catch(() => {});
    check('session 1 of 12 at level 1, with its own education topic', /Class session 1 of 12/.test(await text('#classCard')) && /Level 1/.test(await text('#classCard')) && /What osteoarthritis is/.test(await text('#classCard')));
    check('no source line on the session card: one Sources fold per plan (QK, 2026-12-10 #5)', !/Source:/.test(await text('#classCard')) && /NICE NG226/.test(await text('#rehabSources')));
    check('the circuit uses the level-1 time', /2 rounds × 30 s/.test(await text('#rehabActive')));
    check('the "talk to your doctor or physio before starting if…" card is there', /Talk to your doctor or physio before starting if/.test(await text('#progSafety')));
    check('the walking plan card sits on the programme', await p.isVisible('#rehabWalkCard #walkPlan'));
    // 30 Dec 2026: Home's walking card had the same id, so a Home redraw could hide this plan. Each has its own id now.
    check('no two elements share an id on this page', await p.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return ids.filter((x, i) => ids.indexOf(x) !== i).length === 0; }), await p.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return ids.filter((x, i) => ids.indexOf(x) !== i).join(); }));
    await p.evaluate(D => { const a = window.__shred.S.rehab.active, now = Date.now(); a.startedAt = a.phaseStartedAt = a.evidenceFrom = now - 10 * D; /* 27 Dec 2026: results count from evidenceFrom, so a back-dated start moves it too */
      a.checkins = [{ at: now - 8 * D, during: 2, nextMorning: 1 }, { at: now - 5 * D, during: 2, nextMorning: 1 }]; window.__shred.renderRehab(); }, D);
    await p.waitForTimeout(400);
    check('after two settled sessions: session 3, level 3, a new topic, longer circuit time', /Class session 3 of 12/.test(await text('#classCard')) && /Level 3/.test(await text('#classCard')) && /Hurt and harm/.test(await text('#classCard')) && /2 rounds × 60 s/.test(await text('#rehabActive')));
    check('the phase checklist counts class sessions', /4 class sessions done/.test(await text('#rehabActive')) && /2 of 4 so far/.test(await text('#rehabActive')));
    const shownOA = await text('#rehabActive');
    check('no ESCAPE-pain name and no treat/cure/prevent on the class screen', !/escape/i.test(shownOA) && !/\b(cures?|prevents?)\b/i.test(shownOA));

    // 2. Walking plan, manual timer (website: no Apple Health).
    await tap('#walkStartBtn'); await p.waitForTimeout(300);
    check('starting the walking plan shows week 1: 0 of 5', /Week 1: 0 of 5 brisk 10s/.test(await text('#walkPlan')));
    check('on the website there is no Apple Health button', !(await p.$('#walkSync')));
    await tap('#walkTimer');
    check('the timer starts', /Timer running/.test(await text('#walkPlan')) && await p.evaluate(() => !!window.__shred.S.walking.timerStart));
    await p.evaluate(() => { window.__shred.S.walking.timerStart = Date.now() - 23 * 60e3; });
    await tap('#walkTimer'); await p.waitForTimeout(200);
    check('a 23-minute timed walk counts 2 brisk 10s today and this week', /Today: 2 brisk 10s/.test(await text('#walkPlan')) && /Week 1: 2 of 5/.test(await text('#walkPlan')));

    // 3. RA programme with a flare day.
    await p.evaluate(() => { const S = window.__shred.S; S.rehab.history.push({ ...S.rehab.active, endedAt: Date.now() }); S.rehab.active = null; window.__shred.renderRehab(); });
    await startCond('raExercise', 'General');
    check('the RA programme started', await p.evaluate(() => window.__shred.S.rehab.active?.cond === 'raExercise'));
    await p.waitForSelector('#flareCard', { timeout: 3000 }).catch(() => {});
    check('normal day: the usual list (soft-ball grip, sit to stand)', /soft ball/.test(await text('#rehabActive')) && /Having a flare today\?/.test(await text('#flareCard')));
    await tap('#flareToggle'); await p.waitForTimeout(400);
    check('flare day: the gentle list replaces it', /Flare day/.test(await text('#flareCard')) && /gentle, within comfort/.test(await text('#rehabActive')) && !/soft ball/.test(await text('#rehabActive')));
    await tap('#flareToggle'); await p.waitForTimeout(400);
    check('switching it off brings the usual list back', /soft ball/.test(await text('#rehabActive')));
    await p.evaluate(() => { window.__shred.S.flare = true; window.__shred.renderRehab(); }); await p.waitForTimeout(400);
    check('a flare flag from the flare diary switches it too, and says so', /From your flare diary/.test(await text('#flareCard')) && /gentle, within comfort/.test(await text('#rehabActive')));
    await p.evaluate(() => { delete window.__shred.S.flare; window.__shred.renderRehab(); }); await p.waitForTimeout(300);
    check('the RA safety card mentions neck pain with tingling', /neck pain with tingling/.test(await text('#progSafety')));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));

    // 4. Apple Health step samples (a stand-in Health plugin on a "native" page).
    const c2 = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c2.route('https://shred.local/**', serve);
    await c2.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c2.addInitScript(() => {
      const t = new Date(); t.setHours(7, 0, 0, 0); const s0 = t.getTime(), tz = -t.getTimezoneOffset();
      const samples = Array.from({ length: 21 }, (_, i) => ({ type: 'steps', start: s0 + i * 60e3, end: s0 + (i + 1) * 60e3, value: 112, tzOffsetMin: tz, source: { name: 'Apple Watch', bundleId: 'com.apple.watch' } }));
      window.__asked = [];
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Health: {
        requestAuthorization: async o => { window.__asked.push(o.types); return { granted: null }; },
        read: async o => ({ samples: (o.types || []).includes('steps') ? samples : [] }),
      } } };
    });
    const p2 = await c2.newPage(); const errs2 = []; p2.on('pageerror', e => errs2.push(e.message)); p2.on('dialog', d => d.accept());
    await p2.goto('https://shred.local/'); await p2.waitForTimeout(600);
    const ui = await p2.evaluate(async () => { const m = await import('./js/programmes-ui.js'); const S = { walking: null };
      m.initProgrammes({ S, persist() {}, toast() {}, rerender() {} });
      const box = document.createElement('div'); document.body.append(box); m.fillWalking(box);
      box.querySelector('#walkStartBtn').click(); await new Promise(r => setTimeout(r, 400));
      return { text: box.textContent, asked: window.__asked, sync: !!box.querySelector('#walkSync') }; });
    check('Apple Health: starting asks to read steps', ui.asked.some(t => t.includes('steps')), JSON.stringify(ui.asked));
    check('Apple Health: 21 minutes at 112 a minute → 2 brisk 10s today', /Today: 2 brisk 10s \(Apple Health: 21 brisk minutes/.test(ui.text), ui.text);
    check('Apple Health: an update button is offered', ui.sync);
    await c2.close();
    check('no page errors on the Health page', !errs2.length, errs2.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'programmes-ui: all pass'); process.exit(fails ? 1 : 0);
})();
