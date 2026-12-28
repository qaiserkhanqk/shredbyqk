// Acceptance journey 05 on the screen (23 Dec 2026): a fasting client, "Not fasting today", and a client who declines
// faith features. Real taps on synthetic local profiles; nothing leaves the machine. Run: node tests/journey-05-ui.cjs
//   success path  Ramadan mode on (a man): the mood check-in offers "Not fasting today"; one tap sets it for today with
//                 no question asked; the day's plan reads "not fasting today"; a second tap takes it back
//   refusal path  no Ramadan mode: the chip is not offered. The faith card shows by default with a Hide button (QK's
//                 ruling, 23 Dec 2026); Hide keeps it off Home through a restart; "secular calm" keeps it off too
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); ok ? passes++ : fails++; };

async function person(b, seed) {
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
  await p.evaluate(sd => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1')), d0 = new Date(); d0.setHours(0, 0, 0, 0);
    Object.assign(S.profile, { age: 34, sex: sd.sex, weightKg: 78, heightCm: 176 });
    if (sd.ramadan) S.profile.ramadan = { start: d0.getTime() - 5 * 864e5, until: d0.getTime() + 25 * 864e5 }; else delete S.profile.ramadan;
    S.faith = {}; S.prefs = { ...(S.prefs || {}), secularCalm: !!sd.secular }; S.moodLog = [];
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, seed);
  await p.reload(); await p.waitForTimeout(900); await signUp();
  const st = () => p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return { faith: S.faith || {}, mood: (S.moodLog || []).slice(-1)[0] || null, ramadan: !!S.profile.ramadan }; });
  const home = async () => { await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(600); };
  const faith = () => p.evaluate(() => { const el = document.querySelector('#faithCard'); return { hidden: !!el?.hidden, shown: !!el && !el.hidden && el.getClientRects().length > 0, text: (el?.innerText || '').slice(0, 80) }; });
  const mind = async () => { await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(800); };
  const brain = () => p.evaluate(async () => { const B = await import('/js/brain-signals.js'); const g = B.gather(window.__shred.S, { now: Date.now() }); return g.signals?.ramadan ? { value: g.signals.ramadan.value, fasting: g.signals.ramadan.fasting } : null; });
  return { c, p, errs, st, home, faith, mind, brain, signUp };
}
const chip = p => p.evaluate(() => { const el = document.querySelector('#moodMind [data-mood="x:notFasting"]'); return el ? { there: true, on: el.classList.contains('on'), text: el.textContent.trim() } : { there: false }; });
const openExtras = async p => { if (await p.evaluate(() => { const d = document.querySelector('#moodExtras'); return !!d && !d.open; })) { await p.click('#moodExtras > summary'); await p.waitForTimeout(250); } };

(async () => {
  const b = await launch();

  // ---- success path: a man in Ramadan mode
  { const A = await person(b, { sex: 'male', ramadan: true });
    await A.home();
    check('faith card: shown on Home by default (QK\'s ruling)', (await A.faith()).shown === true, await A.faith());
    check('fasting: the day\'s plan reads "fasting"', (await A.brain())?.value === 'fasting', await A.brain());
    await A.mind();
    await A.p.click('#moodMind [data-mood="set:3"]'); await A.p.waitForTimeout(600);
    await openExtras(A.p);
    check('a man in Ramadan mode is offered "Not fasting today"', (await chip(A.p)).there && /Not fasting today/.test((await chip(A.p)).text), await chip(A.p));
    await A.p.click('#moodMind [data-mood="x:notFasting"]'); await A.p.waitForTimeout(500); await openExtras(A.p);
    const s1 = await A.st();
    check('one tap sets it for today', s1.mood?.x?.notFasting === true && (await chip(A.p)).on === true, s1.mood);
    check('no reason is asked or stored', await A.p.evaluate(() => document.querySelector('#rsheet')?.hidden !== false) && Object.keys(s1.mood.x).join() === 'notFasting' && !s1.mood.note, s1.mood);
    check('Ramadan mode itself is untouched (other days stay fasting days)', s1.ramadan === true);
    check('the day\'s plan now reads "not fasting today"', (await A.brain())?.value === 'not fasting today' && (await A.brain())?.fasting === false, await A.brain());
    await A.p.click('#moodMind [data-mood="x:notFasting"]'); await A.p.waitForTimeout(500);
    check('recovery: a second tap takes it back, and the plan reads "fasting" again', !(await A.st()).mood?.x?.notFasting && (await A.brain())?.value === 'fasting', { mood: (await A.st()).mood, brain: await A.brain() });

    // ---- declining faith features: Hide
    await A.home();
    await A.p.click('#faithCard [data-faith=toggle]'); await A.p.waitForTimeout(300);
    check('the open card has a Hide button', await A.p.isVisible('#faithCard [data-faith=hide]'));
    await A.p.click('#faithCard [data-faith=hide]'); await A.p.waitForTimeout(400);
    check('Hide: the card leaves Home and the choice is saved', (await A.faith()).hidden === true && (await A.st()).faith.hide === true, { card: await A.faith(), st: (await A.st()).faith });
    await A.p.reload(); await A.p.waitForTimeout(1000); await A.signUp(); await A.home();
    check('Hide: still off Home after a restart', (await A.faith()).hidden === true, await A.faith());
    check('Hide: fasting support is unchanged (it is her plan, not a faith card)', (await A.brain())?.value === 'fasting', await A.brain());
    check('no page errors', A.errs.length === 0, A.errs);
    await A.c.close(); }

  // ---- refusal path: no Ramadan mode
  { const N = await person(b, { sex: 'female', ramadan: false });
    await N.mind();
    await N.p.click('#moodMind [data-mood="set:3"]'); await N.p.waitForTimeout(600); await openExtras(N.p);
    check('no Ramadan mode: "Anything else today?" is there', await N.p.evaluate(() => !!document.querySelector('#moodExtras')));
    check('no Ramadan mode: "Not fasting today" is not offered', (await chip(N.p)).there === false, await chip(N.p));
    check('no Ramadan mode: the day\'s plan has no fasting line', (await N.brain()) === null, await N.brain());
    check('no page errors', N.errs.length === 0, N.errs);
    await N.c.close(); }

  // ---- refusal path: secular calm chosen
  { const C = await person(b, { sex: 'female', ramadan: false, secular: true });
    await C.home();
    check('secular calm: the faith card is not on Home', (await C.faith()).hidden === true, await C.faith());
    check('no page errors', C.errs.length === 0, C.errs);
    await C.c.close(); }

  await b.close();
  console.log(`\njourney-05-ui: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
