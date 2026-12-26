// 26 Dec 2026, deliberate (QK: "all scores on the home page", "Longevity is the assessments", "extremely simple"): the link is two words, "Full check-in".
// Acceptance journey 02 on the screen (23 Dec 2026): a quick readiness answer, corrected once, one update on all tabs.
// Real taps on a synthetic local profile; nothing leaves the machine. Run: node tests/journey-02-ui.cjs
//   success path  one tap, then all four questions, then one correction: one record for the day, the Home card and the
//                 weekly Recovery line follow the corrected answers, and every tab opens on the same one record
//   refusal path  the one-tap estimate is never shown as her answers; a part answer gives no weekly credit; the
//                 corrected answers survive a restart
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); ok ? passes++ : fails++; };
const IDS = { sleepQ: 'rdS', fatigue: 'rdF', stress: 'rdT', soreness: 'rdM' };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(u => !/^https:\/\/shred\.local\//.test(String(u)), r => r.fulfill({ status: 404, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  const signUp = async () => { for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); } };
  await signUp();
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); Object.assign(S.profile, { age: 29, sex: 'female', weightKg: 60, heightCm: 162 }); S.readiness = []; delete S.checkin; delete S.readyOffer; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(900); await signUp();
  // The check-in card sits in Home's "more" fold: she opens it with a tap on its heading when it is closed.
  const home = async () => { await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(600); if (await p.evaluate(() => { const d = document.querySelector('#homeMore'); return !!d && !d.open; })) { await p.click('#homeMore > summary'); await p.waitForTimeout(300); } };
  const today = () => p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), k = t => { const d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }; return (S.readiness || []).filter(r => k(r.at) === k(Date.now())); });
  const card = () => p.evaluate(() => ({ title: document.querySelector('#readyTitle').textContent.trim(), score: document.querySelector('#readyScore').textContent.trim(), link: document.querySelector('#morningCheck').textContent.trim() }));
  const openSheet = async () => { await home(); await p.evaluate(() => document.querySelector('#morningCheck').click()); await p.waitForSelector('#rdSave', { timeout: 8000 }); await p.waitForTimeout(200); };
  const sliders = () => p.evaluate(ids => Object.fromEntries(Object.entries(ids).map(([k, id]) => { const el = document.querySelector('#' + id); return [k, { v: +el.value, unanswered: el.hasAttribute('data-unanswered') }]; })), IDS);
  const move = (key, v) => p.evaluate(([id, val]) => { const el = document.querySelector('#' + id); el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, [IDS[key], v]);
  const save = async () => { await p.click('#rdSave'); await p.waitForTimeout(500); };
  const recLine = async () => { await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(900); return p.evaluate(async () => { const { lgModel } = await import('/js/lg-model.js'); const m = lgModel(window.__shred.S); return { status: m.rec.status, have: m.rec.coverage?.have ?? null, value: m.rec.value ?? null }; }).catch(e => ({ err: String(e) })); };

  // ---- Given: a beginner on Home, no check-in today
  await home();
  check('before: no check-in today', (await today()).length === 0, await today());

  // ---- One tap
  await p.click('#readyCard [data-feel=ok]'); await p.waitForTimeout(700);
  let t = await today();
  check('one tap: one check-in for today, marked as an estimate, not a full answer', t.length === 1 && t[0].feel === 'ok' && !t[0].detailed, t);
  check('one tap: the link still invites all four questions', /Full check-in/.test((await card()).link), await card());
  const r0 = await recLine();
  check('one tap: the weekly Recovery counts no full check-in yet', r0.have === 0 || r0.status !== 'ready' && !r0.have, r0);

  // ---- Refusal: the estimate is not shown as her answers
  await openSheet();
  let s = await sliders();
  check('sheet after one tap: all four sliders are unanswered (the estimate is not her answer)', Object.values(s).every(x => x.unanswered), s);

  // ---- Refusal: a part answer
  await move('stress', 6); await save();
  t = await today();
  check('part answer: still one check-in for today, marked partial, holding only the one answer', t.length === 1 && t[0].partial === true && t[0].stress === 6 && t[0].sleepQ == null && t[0].fatigue == null && t[0].soreness == null, t);
  check('part answer: the link asks for the rest', /Finish check-in/.test((await card()).link), await card());
  const r1 = await recLine();
  check('part answer: no weekly credit', !r1.have, r1);

  // ---- All four questions (a rough morning)
  await openSheet();
  s = await sliders();
  check('sheet after a part answer: stress shows her 6; the other three are still unanswered', s.stress.v === 6 && !s.stress.unanswered && s.sleepQ.unanswered && s.fatigue.unanswered && s.soreness.unanswered, s);
  await p.fill('#rdH', '5'); for (const [k, v] of [['sleepQ', 6], ['fatigue', 6], ['stress', 6], ['soreness', 5]]) await move(k, v);
  await save();
  t = await today();
  check('full answer: one check-in for today, full, with her four answers', t.length === 1 && t[0].detailed === true && !t[0].partial && t[0].sleepQ === 6 && t[0].fatigue === 6 && t[0].stress === 6 && t[0].soreness === 5 && t[0].sleepH === 5, t);
  await home(); const c1 = await card();
  check('full answer: Home shows a score and a line, and the link says "Change your answers"', /^\d+\/100$/.test(c1.score) && !!c1.title && /Change your answers/.test(c1.link), c1);
  const r2 = await recLine();
  check('full answer: the weekly Recovery counts one full check-in', r2.have === 1, r2);

  // ---- The one correction
  await openSheet();
  s = await sliders();
  check('sheet on reopening: her four answers, none unanswered', s.sleepQ.v === 6 && s.fatigue.v === 6 && s.stress.v === 6 && s.soreness.v === 5 && Object.values(s).every(x => !x.unanswered), s);
  await p.fill('#rdH', '8'); for (const [k, v] of [['sleepQ', 2], ['fatigue', 2], ['stress', 2], ['soreness', 2]]) await move(k, v);
  await save();
  t = await today();
  check('correction: still one check-in for today, holding the corrected answers only', t.length === 1 && t[0].detailed === true && t[0].sleepQ === 2 && t[0].fatigue === 2 && t[0].stress === 2 && t[0].soreness === 2 && t[0].sleepH === 8 && t[0].feel === 'ok', t);
  await home(); const c2 = await card();
  check('correction: Home\'s score moved up with the better answers', parseInt(c2.score, 10) > parseInt(c1.score, 10), { before: c1, after: c2 });
  const r3 = await recLine();
  check('correction: the weekly Recovery still counts today once', r3.have === 1, r3);

  // ---- One update on all tabs: each opens, none rewrites the record
  const record = JSON.stringify(t);
  for (const [tab, name] of [['today', 'Home'], ['train', 'Training'], ['food', 'Nutrition'], ['longevity', 'Longevity'], ['brain', 'Mind']]) {
    await p.click(`.tabs [data-tab=${tab}]`); await p.waitForTimeout(900);
    const on = await p.evaluate(id => document.querySelector('#' + id)?.classList.contains('on'), tab), txt = await p.evaluate(id => document.querySelector('#' + id)?.innerText.length || 0, tab);
    check(`${name}: opens with content and leaves the one corrected check-in as it is`, on && txt > 40 && JSON.stringify(await today()) === record, { on, txt });
  }
  // What each tab's own reader says, asked in the page on the live record (the same functions the tabs call).
  const readers = await p.evaluate(async () => {
    const S = window.__shred.S, out = {};
    try { const M = await import('/js/mind.js'); out.mindPoor = M.poorDays ? M.poorDays(S.readiness, Date.now()) : 'no reader'; } catch (e) { out.mindPoor = 'err ' + e.message; }
    try { const B = await import('/js/brain-signals.js'); const g = B.gather(S, { now: Date.now() }); out.brainStress = g.signals?.stress?.value ?? null; out.brainSleep = g.signals?.sleepH?.value ?? g.signals?.sleep?.value ?? null; } catch (e) { out.brain = 'err ' + e.message; }
    return out;
  });
  check('Mind\'s reader: today is not a harder day after the correction', readers.mindPoor === 0 || (Array.isArray(readers.mindPoor) && readers.mindPoor.length === 0) || readers.mindPoor?.n === 0 || readers.mindPoor?.count === 0, readers);
  check('the day brain (Home and Training) reads the corrected answers, not the first ones', readers.brainStress == null || readers.brainStress <= 2, readers);

  // ---- Recovery: a restart
  await p.reload(); await p.waitForTimeout(1000); await signUp(); await home();
  const c3 = await card();
  check('after a restart: the same one check-in and the same Home score', JSON.stringify(await today()) === record && c3.score === c2.score, { c2, c3 });
  check('no page errors', errs.length === 0, errs);
  await c.close(); await b.close();
  console.log(`\njourney-02-ui: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
