// 26 Dec 2026, deliberate (QK): the Longevity records are tiles (#lgAssess); an urgent answer keeps its words on the tile.
// Browser test: Eye and ear symptoms (js/senses-ui.js) and Listening practice (js/hearing-ui.js), at 390 × 844.
// QK final brief §3 (19 Dec 2026). (tests/hear-ui.cjs covers a different interaction.)
//  A. Switch off (the client default): no practice card; a link to the practice route opens Eye and ear symptoms.
//  B. Urgent answers: a lone Yes shows the action at once (focused, role="alert"), hides plan, tiles and practice; the
//     same after reload (restored session), offline, and on a direct link to the practice screen.
//  C. Switch on: Start needs three confirmations; Stop, Back, backgrounding, interrupted audio, a new urgent answer,
//     failed playback and a fourth tap never store anything and leave no sound playing.
//  D. A complete run stores one internal record and shows no number, comparison or referral; old stored scores
//     (from the 18 Dec build) show no number either.
// Run: NODE_PATH=<folder with playwright> node tests/hearing-ui.cjs   (SHOTS=1 also writes screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const SHOTS = path.join(path.resolve(__dirname, '..'), 'docs/review/final-2026-12-19/shots/senses');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };

async function context(b, { on, failDigit = false, seed = null } = {}) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Asia/Dubai' });
  await c.addInitScript(on => { try {
    localStorage.setItem('qk_openfolds', '1');
    if (on != null) localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ listeningPractice: on }));
    // Count looping sources (the noise) and live digit sources; keep the AudioContext so a test can interrupt it.
    const L = window.__loops = new Set(), P = AudioBufferSourceNode.prototype, st = P.start, sp = P.stop;
    P.start = function (...a) { if (this.loop) L.add(this); return st.apply(this, a); }; P.stop = function (...a) { L.delete(this); return sp.apply(this, a); };
    const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ctx = this; } };
  } catch {} }, on);
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (failDigit && /\/audio\/din\/d1\.wav$/.test(p)) return r.fulfill({ status: 404, body: '' });
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\/|supabase\.co/, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  if (seed) { await p.evaluate(`(() => { const S = window.__shred.S; (${seed})(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`); await p.reload(); await p.waitForTimeout(1200); }
  return { c, p, errs };
}
const go = async (p, id) => { await p.evaluate(id => window.__shred.tab(id), id); await p.waitForTimeout(700); };
const link = async (p, id) => { await p.evaluate(id => { const b = document.createElement('button'); b.dataset.go = id; document.body.appendChild(b); b.click(); b.remove(); }, id); await p.waitForTimeout(700); };
const screen = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
const shot = async (p, name) => { if (!process.env.SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); };
const runs = p => p.evaluate(() => (window.__shred.S.hearing?.runs || []).length);
const loops = p => p.evaluate(() => window.__loops.size);
const yes = (p, id) => p.click(`#seCheck [data-seq="${id}"][data-v="1"]`);
const tick = p => p.evaluate(() => document.querySelectorAll('#hearing [data-hrnready]').forEach(x => { if (!x.checked) x.click(); }));
const startRun = async p => { await tick(p); await p.click('#hearing [data-hrnstart]'); await p.waitForSelector('#hrnRun:not([hidden]) .hrn-pad', { timeout: 15000 }); };
const keysReady = p => p.waitForSelector('#hrnRun [data-hrnkey="1"]:not([disabled])', { timeout: 15000 });
async function doRun(p) {
  for (let n = 0; n < 60; n++) {
    if (await p.evaluate(() => document.querySelector('#hrnRun').hidden)) return n;
    await keysReady(p);
    for (const k of [1, 2, 3]) await p.click(`#hrnRun [data-hrnkey="${k}"]`);
    await p.waitForTimeout(350);
  }
  return -1;
}

(async () => {
  const b = await launch();
  /* ---------- A. Switch off (an owner turned it off) ----------
     21 Dec 2026: QK "Turn on everything" — practice now ships on, so A sets it off explicitly
     and checks the same guards; A0 checks the new default. */
  { const { c, p, errs } = await context(b, {});
    await go(p, 'senses'); await p.waitForSelector('#senses.on #seCheck [data-seq]', { timeout: 15000 });
    check('A0: ships on: the practice card shows with no saved switch', await p.evaluate(() => !document.querySelector('#seHearing').hidden));
    await c.close(); }
  { const { c, p, errs } = await context(b, { on: false });
    await go(p, 'senses'); await p.waitForSelector('#senses.on #seCheck [data-seq]', { timeout: 15000 });
    check('A: heading reads "Eye and ear symptoms" and the mouth questions are kept', await p.evaluate(() => /Eye and ear symptoms/.test(document.querySelector('#senses h1').textContent) && !!document.querySelector('[data-seq="ulcer"]') && !/checks clinics add/i.test(document.body.innerText)));
    check('A: switched off: no practice card', await p.evaluate(() => document.querySelector('#seHearing').hidden));
    await shot(p, 'after-01-symptoms-390.png');
    await link(p, 'hearing');
    check('A: a link to the practice route opens Eye and ear symptoms instead', await screen(p) === 'senses', await screen(p));
    await go(p, 'hearing');
    check('A: direct navigation is guarded the same way', await screen(p) === 'senses', await screen(p));
    check('A: an old saved hearingCheck:true does not switch it on', await p.evaluate(() => { localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ hearingCheck: true, listeningPractice: false })); window.__shred.tab('hearing'); return document.querySelector('.screen.on').id === 'senses'; }));
    check('A: no page errors', !errs.length, errs.join(' | '));
    await c.close(); }

  /* ---------- B. Urgent answers ---------- */
  for (const [id, words] of [['suddenSight', 'Seek emergency care now.'], ['suddenEar', 'Get medical help immediately.'], ['eyeUrgent', 'Get urgent eye care today.']]) {
    const { c, p, errs } = await context(b, { on: true });
    await go(p, 'senses'); await p.waitForSelector('#seCheck [data-seq]');
    await p.evaluate(() => scrollTo(0, 0));
    await yes(p, id); await p.waitForTimeout(250);
    const st = await p.evaluate(() => { const u = document.querySelector('#seUrgent'), r = u.getBoundingClientRect();
      return { shown: !u.hidden, text: u.innerText, role: u.getAttribute('role'), focused: document.activeElement === u, top: Math.round(r.top), h: innerHeight,
        plan: document.querySelector('#seResultPlan').innerHTML.trim(), card: document.querySelector('#seHearing').hidden, body: document.querySelector('#senses').innerText }; });
    check(`B ${id}: a lone Yes shows "${words}" at once`, st.shown && st.text.includes(words), st.text);
    check(`B ${id}: announced (role=alert) and focused, in view without scrolling`, st.role === 'alert' && st.focused && st.top >= 0 && st.top < st.h, JSON.stringify({ role: st.role, f: st.focused, top: st.top }));
    check(`B ${id}: no tiles, plan, practice card or reassurance`, st.plan === '' && st.card && !/Nothing stands out|All answered|to act on/.test(st.body));
    if (id === 'suddenEar') await shot(p, 'after-02-urgent-ear-390.png');
    if (id === 'suddenSight') { await shot(p, 'after-03-urgent-sight-390.png'); await p.setViewportSize({ width: 320, height: 568 }); await go(p, 'senses'); await shot(p, 'after-04-urgent-sight-320.png');
      check('B suddenSight: at 320 × 568 the action is in view on entry, clear of the floating Back bar', await p.evaluate(() => { const r = document.querySelector('#seUrgent').getBoundingClientRect(); return r.top >= 60 && r.top < innerHeight - 100; }), await p.evaluate(() => Math.round(document.querySelector('#seUrgent').getBoundingClientRect().top)));
      await p.setViewportSize({ width: 390, height: 844 }); }
    await p.reload(); await p.waitForTimeout(1200); await finishSignUp(p); await go(p, 'senses');
    check(`B ${id}: same state after reload (saved without pressing Save; restored session)`, await p.evaluate(w => { const u = document.querySelector('#seUrgent'); return !u.hidden && u.innerText.includes(w) && document.activeElement === u && document.querySelector('#seHearing').hidden; }, words));
    await c.setOffline(true); await go(p, 'longevity'); await go(p, 'senses');
    check(`B ${id}: same state offline`, await p.evaluate(w => document.querySelector('#seUrgent').innerText.includes(w), words));
    await c.setOffline(false);
    await link(p, 'hearing');
    const hv = await p.evaluate(() => ({ on: document.querySelector('.screen.on').id, text: document.querySelector('#hrnOff').innerText, role: document.querySelector('#hrnOff').getAttribute('role'), main: document.querySelector('#hrnMain').hidden, start: !!document.querySelector('#hearing [data-hrnstart]')?.offsetParent }));
    check(`B ${id}: a direct link to the practice shows the urgent action, nothing to start`, hv.on === 'hearing' && hv.text.includes(words) && hv.role === 'alert' && hv.main && !hv.start, JSON.stringify(hv));
    if (id === 'suddenEar') await shot(p, 'after-05-practice-blocked-390.png');
    await go(p, 'longevity');
    check(`B ${id}: Longevity's records row keeps the urgent words`, await p.evaluate(w => [...document.querySelectorAll('#lgAssess .lg-as')].some(r => r.innerText.includes(w)), words));
    check(`B ${id}: no page errors`, !errs.length, errs.join(' | '));
    await c.close();
  }
  { const { c, p } = await context(b, { on: true, seed: `S => { S.senses = { answers: { suddenEye: true, test2y: true }, at: 1 }; }` });
    await go(p, 'senses');
    check('B legacy: a saved answer to the old combined eye question is an emergency, and can be changed', await p.evaluate(() => { const u = document.querySelector('#seUrgent'); return !u.hidden && u.innerText.includes('Seek emergency care now.') && !!document.querySelector('[data-seq="suddenEye"][data-v="1"].on'); }));
    await p.click('[data-seq="suddenEye"][data-v="0"]'); await p.waitForTimeout(200);
    check('B legacy: answering No clears it and the plan returns', await p.evaluate(() => document.querySelector('#seUrgent').hidden && /plan/i.test(document.querySelector('#seResultPlan').innerText)));
    await c.close(); }

  /* ---------- C. Practice guards (switch on) ---------- */
  // 25 Dec 2026, deliberate change (Digital Twin brief, requirement 20; tests/tw-senses.test.mjs): the practice opens
  // only after an explicit No to the sudden-hearing question (a blank is not a No). These contexts now save that No
  // first. Was: the card and the Start button were there with every question blank.
  const { c, p, errs } = await context(b, { on: true, seed: `S => { S.senses = { answers: { suddenEar: false } }; }` });
  await go(p, 'senses'); await p.waitForSelector('#seHearing:not([hidden]) [data-sehearing]', { timeout: 15000 });
  check('C: card reads Listening practice and claims no hearing check', await p.evaluate(() => { const t = document.querySelector('#seHearing').innerText; return /Listening practice/.test(t) && /cannot check your hearing/.test(t) && !/Check your hearing in noise/.test(t); }));
  await p.click('[data-sehearing]'); await p.waitForSelector('#hearing.on #hrnIntro [data-hrnstart]', { timeout: 15000 });
  check('C: heading is "Listening practice"', await p.evaluate(() => /Listening practice/.test(document.querySelector('#hearing h1').textContent)));
  check('C: Start is disabled until headphones, volume and quiet are confirmed', await p.evaluate(() => document.querySelector('[data-hrnstart]').disabled && document.querySelectorAll('[data-hrnready]').length === 3));
  await p.click('[data-hrnready="phones"]'); await p.click('[data-hrnready="volume"]');
  check('C: two of three is not enough', await p.evaluate(() => document.querySelector('[data-hrnstart]').disabled));
  await shot(p, 'after-06-practice-confirm-390.png');
  await p.click('[data-hrnready="quiet"]');
  check('C: all three enable Start', await p.evaluate(() => !document.querySelector('[data-hrnstart]').disabled));
  await p.click('[data-hrnstart]'); await p.waitForSelector('#hrnRun:not([hidden]) .hrn-pad', { timeout: 15000 });
  check('C: keypad locked while the digits play', await p.evaluate(() => document.querySelector('#hrnRun [data-hrnkey="1"]').disabled));
  check('C: noise plays during the run', await loops(p) === 1, await loops(p));
  await p.click('[data-hrnstop]'); await p.waitForTimeout(300);
  check('C Stop: no sound left, nothing saved, back to the intro', await loops(p) === 0 && await runs(p) === 0 && await p.evaluate(() => document.querySelector('#hrnRun').hidden));
  await startRun(p); await p.click('#hearing > .back'); await p.waitForTimeout(500);
  check('C Back: leaves, no sound, nothing saved', await screen(p) === 'senses' && await loops(p) === 0 && await runs(p) === 0, `${await screen(p)} loops=${await loops(p)}`);
  await p.click('[data-sehearing]'); await p.waitForTimeout(500);
  check('C Back: confirmations are asked again next time', await p.evaluate(() => document.querySelector('[data-hrnstart]').disabled));
  await startRun(p);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(300);
  check('C background: no sound, nothing saved', await loops(p) === 0 && await runs(p) === 0);
  await p.evaluate(() => { delete document.hidden; });
  await startRun(p); await keysReady(p);
  await p.evaluate(() => window.__ctx.suspend()); await p.waitForTimeout(400);
  check('C interrupted audio: run stops, no sound, nothing saved', await loops(p) === 0 && await runs(p) === 0 && await p.evaluate(() => document.querySelector('#hrnRun').hidden));
  await p.evaluate(() => window.__ctx.resume());
  await startRun(p); await keysReady(p);
  await p.evaluate(() => { window.__shred.S.senses = { answers: { suddenEar: true } }; });
  await p.click('#hrnRun [data-hrnkey="4"]'); await p.waitForTimeout(300);
  check('C new urgent answer mid-run: run stops, urgent action shown, nothing saved', await loops(p) === 0 && await runs(p) === 0 && await p.evaluate(() => document.querySelector('#hrnOff').innerText.includes('Get medical help immediately.') && document.querySelector('#hrnMain').hidden));
  await p.evaluate(() => { window.__shred.S.senses = { answers: { suddenEar: false } }; window.__shred.tab('senses'); window.__shred.tab('hearing'); }); await p.waitForTimeout(500); // 25 Dec 2026: an explicit No, not a blank
  await startRun(p); await keysReady(p);
  const four = await p.evaluate(() => { const k = n => document.querySelector(`#hrnRun [data-hrnkey="${n}"]`); for (const n of [1, 2, 3]) k(n).click(); const after3 = !!k(1)?.disabled; k(4)?.click(); k(5)?.click();
    return { after3, slots: [...document.querySelectorAll('#hrnTyped .hrn-slot')].map(s => s.textContent).join('') }; });
  check('C fourth tap: the keypad locks after three digits and extra taps add nothing', four.after3 && four.slots.length <= 3 && !/4|5/.test(four.slots), JSON.stringify(four));
  check('C: Stop is visible during a run and at least 44 px tall', await p.evaluate(() => { const e = document.querySelector('[data-hrnstop]'); return !!e?.offsetParent && e.getBoundingClientRect().height >= 44; }));
  await p.click('[data-hrnstop]'); await p.waitForTimeout(200);
  check('C fourth tap: still nothing saved', await runs(p) === 0);

  /* ---------- D. Complete runs and old results ---------- */
  await startRun(p);
  await shot(p, 'after-07-practice-run-390.png');
  const n1 = await doRun(p);
  const r1 = await p.evaluate(() => ({ runs: window.__shred.S.hearing.runs, text: document.querySelector('#hearing').innerText }));
  check('D: a complete practice run stores one internal record', n1 >= 24 && r1.runs.length === 1 && r1.runs[0].practice === true && r1.runs[0].internal === true, JSON.stringify(r1.runs));
  check('D: the screen shows no number, dB, comparison or referral', !/\bdB\b|-?\d+(\.\d)?\s*dB|better|worse|starting point|book a hearing|normal/i.test(r1.text) && /Practice finished/.test(r1.text), r1.text.slice(0, 400));
  check('D: no sound after the run', await loops(p) === 0);
  await shot(p, 'after-08-practice-done-390.png');
  check('D: no page errors', !errs.length, errs.join(' | '));
  await c.close();
  { const { c, p } = await context(b, { on: true, seed: `S => { S.senses = { answers: { suddenEar: false } }; S.hearing = { runs: [{ at: Date.now() - 864e5 * 9, srt: -9, practice: false }, { at: Date.now() - 864e5 * 2, srt: 1.5, practice: false }] }; }` });
    await go(p, 'hearing');
    const t = await p.evaluate(() => document.querySelector('#hearing').innerText);
    check('D old results: stored scores from the 18 Dec build show no number, change or "book a hearing test"', !/dB|1\.5|-9|book|worse|better|starting point/i.test(t) && /Sessions finished: 2/.test(t), t.slice(0, 400));
    await c.close(); }
  { const { c, p } = await context(b, { on: true, failDigit: true, seed: `S => { S.senses = { answers: { suddenEar: false } }; }` });
    await go(p, 'hearing'); await tick(p); await p.click('[data-hrnstart]'); await p.waitForTimeout(1500);
    check('C failed playback (a missing digit file): no run, nothing saved, no sound', await runs(p) === 0 && await loops(p) === 0 && await p.evaluate(() => document.querySelector('#hrnRun').hidden));
    await c.close(); }
  await b.close();
  console.log(`${count - fails} of ${count} passed`); if (fails) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
