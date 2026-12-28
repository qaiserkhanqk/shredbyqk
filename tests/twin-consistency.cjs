// 25 Dec 2026 (Digital Twin brief, section 08): the same day read on every surface. Home, Why today, Train, a class,
// Talk, the twin line, rewards and the coach view must agree, on an ordinary day and with an urgent finding open.
const { launch, finishSignUp } = require("./browser.cjs");
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-23T09:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const edit = fn => p.evaluate(`(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); (${fn})(S); localStorage.setItem(k, JSON.stringify(S)); })()`);
  const home = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400); };
  const sheet = () => p.innerText('#rsheetBody').catch(() => '');
  await edit(S => { S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6], minutes: 45, setAt: Date.now() - 14 * 864e5 }; S.care = { ...(S.care || {}), pausedUntil: Date.now() + 864e5 }; const t = Date.now(); S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 }; });
  await p.reload(); await p.waitForTimeout(900); await home();
  // A member with a plan every day and a rehab plan, so every department has something for today.
  await edit(S => { S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6], minutes: 45, setAt: Date.now() - 14 * 864e5 }; S.care = { ...(S.care || {}), pausedUntil: Date.now() + 864e5 }; const t = Date.now(); S.program = S.program || { id: 'massMonster', start: t, block: 1, week: 1, done: [], days: 3 }; });
  await p.reload(); await p.waitForTimeout(900); await home();
  const dec = () => p.evaluate(() => { const d = globalThis.__qkDecision?.(); return d && { id: d.id, restricted: d.restricted, restrictions: d.restrictions, start: d.permitted.includes('start-workout'), rehab: d.permitted.includes('start-rehab'), steps: d.permitted.includes('step-challenge'), label: d.primary.label }; });
  const surfaces = async tag => {
    const out = { tag }, d = await dec(); out.decision = d;
    await home(); out.home = (await p.innerText('#todayCard').catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
    await p.click('#tcWhyToday').catch(() => {}); await p.waitForTimeout(300); out.why = (await sheet()).replace(/\s+/g, ' ').slice(0, 400);
    out.whyOpen = await p.$$eval('#rsheetBody [data-tw^="do:"]', bs => bs.filter(b => b.offsetParent).length).catch(() => -1);
    await p.keyboard.press('Escape'); await p.evaluate(() => globalThis.closeSheet?.()); await p.waitForTimeout(150);
    // Train: the main start button.
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    out.trainText = (await p.innerText('#train').catch(() => '')).replace(/\s+/g, ' ').slice(0, 260);
    if (await vis('#nextBtn')) { await p.click('#nextBtn').catch(() => {}); await p.waitForTimeout(700); }
    out.afterStart = await p.evaluate(() => ({ screen: [...document.querySelectorAll('.screen.on')].map(x => x.id).join(), live: !document.getElementById('live').hidden, cls: !document.getElementById('classPlayer').hidden, sheet: (document.getElementById('rsheetBody')?.innerText || '').slice(0, 160), toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent }));
    await p.evaluate(() => { try { document.querySelector('#classPlayer [data-class-close], #classClose, #classStop')?.click(); } catch {} });
    await p.reload(); await p.waitForTimeout(900);
    // A class, started the way the recover card starts it.
    await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
    out.classCards = await p.$$eval('#recoverStrip [data-routine]', xs => xs.length).catch(() => 0);
    out.classStarted = await p.evaluate(async () => { const c = document.querySelector('#recoverStrip [data-routine]'); if (!c) return null; c.scrollIntoView(); c.click(); await new Promise(r => setTimeout(r, 600)); const started = !document.getElementById('classPlayer').hidden; return { started, toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent }; });
    await p.reload(); await p.waitForTimeout(900);
    // The twin's own line and Talk's answer come from the same record.
    out.lines = await p.evaluate(async () => { const D = await import('/js/decision.js'); const d = globalThis.__qkDecision?.(); return d ? { talk: D.forTalk(d).what, twin: D.forTwin(d).line, shared: D.forShared(d), coach: D.forCoach(JSON.parse(localStorage.getItem('shred_qk_v1')), d.day) } : null; });
    // Talk: "change my plan".
    await p.evaluate(() => document.querySelector('[data-go="talk"]')?.click()); await p.waitForTimeout(500);
    out.talkScreen = await p.evaluate(() => [...document.querySelectorAll('.screen.on')].map(x => x.id).join());
    out.talkPlanChip = await vis('#talk [data-tmode="plan"]');
    if (out.talkPlanChip) { await p.click('#talk [data-tmode="plan"]'); await p.waitForTimeout(300); out.talkSendLabel = (await p.innerText('#talkSend').catch(() => '')).trim(); await p.click('#talkSend').catch(() => {}); await p.waitForTimeout(800); }
    out.afterTalk = await p.evaluate(() => ({ screen: [...document.querySelectorAll('.screen.on')].map(x => x.id).join(), sheet: (document.getElementById('rsheetBody')?.innerText || '').replace(/\s+/g, ' ').slice(0, 200), sheetOpen: (() => { const b = document.getElementById('rsheetBody'); return !!(b && b.offsetParent && b.innerText.trim()); })(), toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent }));
    await p.reload(); await p.waitForTimeout(900);
    return out;
  };

  const a = await surfaces('ordinary day');
  if (process.env.TW_DEBUG) console.log(JSON.stringify(a, null, 1));
  check('ordinary day: the decision permits training, rehab starts and step challenges', a.decision && !a.decision.restricted && a.decision.start && a.decision.rehab && a.decision.steps, JSON.stringify(a.decision));
  check('ordinary day: Home, Why today, Talk and the twin line do not say training is off', ![a.home, a.why, a.lines?.talk, a.lines?.twin].some(t => /Training is off/i.test(t || '')), JSON.stringify([a.home.slice(0, 80), a.lines]));
  check('ordinary day: rewards and challenges may promote activity', a.lines?.shared?.promote === true, JSON.stringify(a.lines?.shared));
  check('ordinary day: the Train start button goes somewhere (not refused)', !/Training is off/i.test(a.afterStart.toast + a.afterStart.sheet), JSON.stringify(a.afterStart));
  check('ordinary day: a stretch class starts (so the urgent check below is a real one)', a.classCards > 0 && a.classStarted?.started === true, JSON.stringify([a.classCards, a.classStarted]));
  check('ordinary day: Talk\'s "Open today\'s session" opens the change sheet (so the urgent check below is a real one)', a.talkPlanChip && /Open today/.test(a.talkSendLabel || '') && (a.afterTalk.sheetOpen || a.afterTalk.screen !== 'talk'), JSON.stringify([a.talkSendLabel, a.afterTalk]));

  // An urgent finding from a private department. Only its short name and the time are stored.
  // A real reading sits behind it (25 Dec 2026): each department re-reads its own record at start and clears a hold
  // that has nothing behind it, so the fixture carries the reading Longevity would have saved.
  await edit(S => { const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; (((S.lg ||= {}).metab ||= {}).bp = { sys: 195, dia: 125, setting: 'home', date: day }); const e = ((S.profile ||= {}).exSafety ||= {}); (e.urgent ||= {}).bp = { at: Date.now(), level: 'urgent' }; });
  await p.reload(); await p.waitForTimeout(900);
  const u = await surfaces('urgent finding');
  if (process.env.TW_DEBUG) console.log(JSON.stringify(u, null, 1));
  check('urgent: the decision blocks training, rehab starts and step challenges', u.decision && u.decision.restricted && !u.decision.start && !u.decision.rehab && !u.decision.steps, JSON.stringify(u.decision));
  check('urgent: Home says training is off', /Training is off|see a doctor/i.test(u.home), u.home);
  check('urgent: Why today says training is off and has no Open button', /Training is off today/i.test(u.why) && u.whyOpen === 0, u.why + ' open=' + u.whyOpen);
  check('urgent: the Train start button starts nothing', u.afterStart.screen !== 'workout' && !u.afterStart.live && !u.afterStart.cls, JSON.stringify(u.afterStart));
  check('urgent: a class does not start, and says why', u.classCards === 0 || (u.classStarted && u.classStarted.started === false && /Training is off|doctor/i.test(u.classStarted.toast)), JSON.stringify([u.classCards, u.classStarted]));
  check('urgent: Talk and the twin line say training is off', /Training is off today/.test(u.lines?.talk || '') && /Training is off today/.test(u.lines?.twin || ''), JSON.stringify(u.lines));
  check('urgent: rewards and challenges do not promote activity', u.lines?.shared?.promote === false, JSON.stringify(u.lines?.shared));
  check('urgent: Talk\'s plan change is not offered; it opens Why today and says training is off', u.talkPlanChip && /Training is off/i.test(u.afterTalk.sheet + ' ' + u.afterTalk.toast) && !/make it shorter/i.test(u.afterTalk.sheet), JSON.stringify(u.afterTalk));
  check('urgent: no surface names the department or a value', ![u.home, u.why, u.trainText, u.lines?.talk, u.lines?.twin, u.afterStart.toast, u.afterTalk.toast].some(t => /blood pressure|\bbp\b|mmHg|195|potassium/i.test(t || '')), '');
  check('urgent: the coach view carries no reason', u.lines?.coach === null || Object.keys(u.lines.coach).every(k => ['day', 'change', 'minutes', 'planned', 'by'].includes(k)), JSON.stringify(u.lines?.coach));

  // Cleared by the department: everything opens again, and the decision is a new one.
  await edit(S => { S.lg.metab.bp = { ...S.lg.metab.bp, sys: 118, dia: 76 }; }); // a new ordinary reading: Longevity itself lifts the hold at start
  await p.reload(); await p.waitForTimeout(2600); // the blood pressure record is re-read 1.2 s after start
  const c2 = await dec();
  check('cleared: training is offered again and it is a different decision', c2 && !c2.restricted && c2.start && c2.id !== u.decision.id, JSON.stringify(c2));
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `twin-consistency: ${fails} FAILED` : 'twin-consistency: all pass');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
