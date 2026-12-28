// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Check-ins in the real app (js/care.js): one a day on Home, chat memory, rehab plan vs doctor, labs in the daily slot,
// pause, and the switch in Make it yours. Separate from tests/e2e.cjs so these run even when an earlier step there breaks.
// Run: node tests/care-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5;
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const K = 'shred_qk_v1';
    const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const setS = async src => { await p.evaluate(([k, s]) => { const S = JSON.parse(localStorage.getItem(k) || '{}'); new Function('S', s)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, src]); await p.goto('https://shred.local/'); await p.waitForTimeout(700); };
    const card = async () => (await p.isVisible('#memCard')) ? await p.textContent('#memCard') : '';
    const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(250); };
    const toastText = () => p.textContent('#toast').catch(() => '');

    // Sign up the short way.
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // complete brief 13 Dec 2026 §2: nine-stage sign-up (Welcome first, route after body, name on About you) via the shared helper.
    await signUp(p, { goal: 'muscle', name: 'Sara' }); await p.waitForTimeout(150);
    check('signed up and on the app', (await read()).profile?.name === 'Sara');

    // 1. Chat memory: said 3 days ago → "How's the hip today?"; "Worse" (no major signs) → rehab plan, not a doctor.
    await setS(`S.care = { heard: [{ id: 'pain-hip-1', kind: 'pain', key: 'hip', at: Date.now() - 3 * ${DAY}, nextAt: Date.now() - 3600e3, asks: 0 }] }; S.memory = { done: {} };`);
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    check('chat memory: "How\'s the hip today?" on Home, labelled "Checking in"', /Checking in/.test(await card()) && /How's the hip today\?/.test(await card()) && /You mentioned it on/.test(await card()), await card());
    await tap('#memCard [data-mem="heard:pain-hip-1:worse"]');
    { const st = await read(), t = await toastText();
      check('"Worse" offers a rehab plan (no doctor) and works around the hip', /rehab plan/.test(t) && !/doctor/.test(t) && st.profile.pain.includes('hip') && st.care.heard[0].closed > 0, t); }

    // 2. One a day: the hip took today's slot, so a rough-day follow-up waits until tomorrow.
    await setS(`S.checkinLog = [{ at: Date.now() - ${DAY}, level: 'rest' }];`);
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    check('one a day: nothing else after today\'s check-in was answered', !(await p.isVisible('#memCard')), await card());
    await setS(`S.care.slot = null;`); await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    check('next day: the rough-day follow-up shows', /Feeling better today/.test(await card()), await card());

    // 3. A major-injury sign said in chat → a doctor is named.
    await setS(`S.memory.done = Object.fromEntries(Object.keys(S.memory.done).concat(['x']).map(k => [k, 1])); S.checkinLog = []; S.readiness = (S.readiness || []).filter(r => !r.level); S.care.slot = null; S.care.heard.push({ id: 'pain-knee-2', kind: 'pain', key: 'knee', major: true, at: Date.now() - ${DAY}, nextAt: Date.now() - 3600e3, asks: 0 });`);
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    check('major sign (a pop, swelling…): the check-in names a doctor', /How's the knee today/.test(await card()) && /see a doctor/.test(await card()), await card());
    await tap('#memCard [data-mem="heard:pain-knee-2:same"]');
    check('major sign, not better → "get your knee checked by a doctor"', /checked by a doctor/.test(await toastText()), await toastText());

    // 4. Chat: what they type is remembered.
    // 2026-12-12: Home is taller now (the #laterQ card), so tapping the check-in scrolls down and the chat button slides away; scroll back up as a user would.
    await p.evaluate(() => { scrollTo(0, 400); scrollTo(0, 0); }); await p.waitForTimeout(200);
    /* 19 Dec 2026: Muhammad opens from Talk to Muhammad (the floating button is retired) */ await p.click('#talkBtn'); await p.waitForTimeout(400); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForTimeout(300);
    await p.fill('#chatText', 'I have a match on Saturday'); await p.press('#chatText', 'Enter'); await p.waitForTimeout(900);
    check('chat: "match on Saturday" is remembered for a follow-up', (await read()).care.heard.some(h => h.kind === 'event' && h.what === 'match'));
    await p.goto('https://shred.local/'); await p.waitForTimeout(500);

    // 5. A check-in takes the daily slot, then pause stops check-ins for a week. (Blood work no longer has a monthly
    //    check-in here: js/bloodsplan.js sends one weekly reminder instead.)
    await setS(`S.care.slot = null; S.care.heard = []; S.longevity = { lastReportAt: Date.now() - 40 * ${DAY} }; S.mind = [{ at: Date.now() - 3 * ${DAY}, answer: 'low' }];`);
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    check('a check-in in the daily slot; no monthly blood prompt; the old card stays hidden', /How are you today/.test(await card()) && !/New blood work yet/.test(await card()) && await p.$eval('#bloodDue', e => e.hidden), await card());
    await tap('#memCard [data-mem="pause"]');
    check('pause: card gone, paused for 7 days', !(await p.isVisible('#memCard')) && (await read()).care.pausedUntil > Date.now() + 6 * DAY);

    // 6. Make it yours: the switch.
    await setS(`S.care.pausedUntil = 0; S.care.slot = null;`);
    await p.click('#meBtn'); await p.waitForTimeout(300); await tap('#meCard summary'); await tap('#moreOpts summary');
    check('settings: "Check-ins from QK" is on', await p.isChecked('#pCareOn'));
    if (!(await p.$eval('#remindersCard', d => d.open))) await p.click('#remindersCard > summary'); // 28 Dec 2026, deliberate: the switch now sits in the one Reminders card
    await p.click('#pCareOn'); await p.waitForTimeout(150);
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    check('settings: off → no check-in on Home', (await read()).profile.careOff === true && !(await p.isVisible('#memCard')));

    // 7. "What QK has learned about you" lists what it's keeping an eye on.
    await setS(`S.profile.careOff = false; S.care.heard = [{ id: 'pain-neck-3', kind: 'pain', key: 'neck', at: Date.now() - ${DAY}, nextAt: Date.now() + ${DAY}, asks: 0 }];`);
    await p.click('#meBtn'); await p.waitForTimeout(400);
    const watch = await p.$('#careWatch') ? await p.textContent('#careWatch') : '';
    check('learned panel: "Keeping an eye on" lists the neck, with Forget', /neck/.test(watch) && /Forget/.test(watch), watch);
    if (watch) { await tap('#careWatch [data-careforget="pain-neck-3"]');
      check('Forget: no more follow-up on it', (await read()).care.heard[0].closed > 0); }
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nall care UI checks passed');
  process.exit(fails ? 1 : 0);
})();
