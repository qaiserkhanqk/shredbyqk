// Acceptance journey 17 on the screen (23 Dec 2026): a younger or unknown-age profile and the adult-only functions.
// Synthetic local profiles; every outside request is blocked and recorded. Run: node tests/journey-17-ui.cjs
//   success path  an adult sees the "AI replies" card in Me and her yes is recorded
//   refusal path  16 years old, or no age on file: the card is hidden, a forced tick records nothing, and nothing asks
//                 an outside server; an adult's backup restored on the 16-year-old's phone leaves her 16
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); ok ? passes++ : fails++; };

async function person(b, age) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), outside = [];
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(u => !/^https:\/\/shred\.local\//.test(String(u)), r => { outside.push(r.request().method() + ' ' + r.request().url()); r.fulfill({ status: 404, body: '' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(a => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    for (const k of ['age', 'ageSetAt', 'ageBand', 'dob']) delete S.profile[k];
    if (a != null) Object.assign(S.profile, { age: a, ageSetAt: Date.now(), ageBand: a >= 18 ? '18+' : 'under18' });
    delete S.aiChat; S.profile.name = 'MARK-PHONE';
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, age);
  await p.reload(); await p.waitForTimeout(900);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const toMe = async () => {
    await p.evaluate(() => document.querySelector('.tabbar [data-tab=progress], [data-tab=progress]')?.click()); await p.waitForTimeout(500);
    if (!(await p.evaluate(() => document.querySelector('#progress')?.classList.contains('on')))) { await p.evaluate(() => document.querySelector('#meBtn, [data-go=progress]')?.click()); await p.waitForTimeout(500); }
    await p.evaluate(() => { for (let d = document.querySelector('#aiChatCard'); d; d = d.parentElement?.closest('details')) d.open = true; });
    await p.waitForTimeout(300);
  };
  const card = () => p.evaluate(() => { const el = document.querySelector('#aiChatCard'); return { there: !!el, hidden: !!el?.hidden, shown: !!el && !el.hidden && el.getClientRects().length > 0 }; });
  const tick = async () => { await p.evaluate(() => { const el = document.querySelector('#aiChatOn'); el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300); };
  const st = () => p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return { age: S.profile.age ?? null, band: S.profile.ageBand ?? null, name: S.profile.name, aiChat: S.aiChat || null }; });
  const allowed = () => p.evaluate(async () => (await import('/js/aigate.js')).aiAllowed());
  return { c, p, errs, outside, toMe, card, tick, st, allowed };
}

(async () => {
  const b = await launch();

  // ---- success path: an adult
  { const A = await person(b, 34); await A.toMe();
    check('adult: the app treats her as an adult', await A.allowed() === true, await A.st());
    check('adult: the "AI replies" card is on the Me screen', (await A.card()).shown === true, await A.card());
    await A.tick();
    check('adult: her yes is recorded', (await A.st()).aiChat?.ok === true, await A.st());
    check('adult: no page errors', A.errs.length === 0, A.errs);
    await A.c.close(); }

  // ---- refusal path: 16 years old
  { const T = await person(b, 16); await T.toMe();
    check('16: the app does not treat her as an adult', await T.allowed() === false, await T.st());
    check('16: the "AI replies" card is in the page but hidden', (await T.card()).there && (await T.card()).hidden === true && (await T.card()).shown === false, await T.card());
    await T.tick();
    check('16: a forced tick records no yes', !(await T.st()).aiChat?.ok, await T.st());
    check('16: the switch reads off again', await T.p.evaluate(() => document.querySelector('#aiChatOn').checked) === false);
    // An adult's backup is restored on her phone.
    const file = path.join(os.tmpdir(), `shred-j17-${process.pid}.json`);
    fs.writeFileSync(file, JSON.stringify({ profile: { name: 'MARK-FILE', sex: 'female', heightCm: 165, age: 34, ageSetAt: Date.now(), ageBand: '18+' }, aiChat: { ok: true, at: Date.now() }, sessions: [{ at: 1766000000000, ex: 'squat', reps: 5, kg: 40 }], scans: [], checkins: [], plan: { days: [], time: '', place: '' } }));
    await T.p.evaluate(() => { for (let d = document.querySelector('#backupCard'); d; d = d.parentElement?.closest('details')) d.open = true; });
    await T.p.setInputFiles('#restoreFile', file); await T.p.waitForSelector('#bkDoRestore', { timeout: 8000 }); await T.p.click('#bkDoRestore');
    await T.p.waitForTimeout(400); await T.p.waitForLoadState('load'); await T.p.waitForTimeout(2500);
    for (let i = 0; i < 8 && await T.p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(T.p); await T.p.waitForTimeout(400); }
    const s = await T.st();
    check('16, adult backup restored: the file\'s data arrived', s.name === 'MARK-FILE', s);
    check('16, adult backup restored: she is still 16 on file', s.age === 16 && s.band === 'under18', s);
    check('16, adult backup restored: still not treated as an adult', await T.allowed() === false);
    await T.toMe();
    check('16, adult backup restored: the card is still hidden', (await T.card()).hidden === true, await T.card());
    check('16: nothing was asked of an AI or analysis server at any point', T.outside.filter(u => /chat|assistant|gemini|openai|anthropic|analy|vision|deep/i.test(u)).length === 0, T.outside);
    check('16: no page errors', T.errs.length === 0, T.errs);
    try { fs.unlinkSync(file); } catch {}
    await T.c.close(); }

  // ---- refusal path: no age on file
  { const U = await person(b, null); await U.toMe();
    check('no age: not treated as an adult', await U.allowed() === false, await U.st());
    check('no age: the card is hidden', (await U.card()).hidden === true, await U.card());
    await U.tick();
    check('no age: a forced tick records no yes', !(await U.st()).aiChat?.ok, await U.st());
    check('no age: no page errors', U.errs.length === 0, U.errs);
    await U.c.close(); }

  await b.close();
  console.log(`\njourney-17-ui: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
