// Journey brief Pass A (trust), 19 Dec 2026, in the real app: an urgent warning sign at the start of rehab, answered
// "I understand", holds training everywhere (Home, Training's quick start, the assistant's workout context, links) and
// stays held after a reload. 20 Dec 2026 (QK decision G): nothing the person does alone lifts it (no re-answer, a later
// day, ending the programme, or "OK" at the start); only clinician mode does. Also an urgent eye answer is first in Longevity with no "Not now".
// Synthetic data only. Run: node tests/journey-trust-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp: walkSignUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
const KEY = 'shred_qk_v1';
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const URGENT_Q = /hot, red and swollen/;
const answer = async (p, yes = () => false) => {
  for (let i = 0; ; i++) {
    const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break;
    const txt = await rows[i].textContent();
    await (await rows[i].$(yes(txt) ? '.yes' : '.no')).click(); await p.waitForTimeout(40);
  }
};
const gate = p => p.evaluate(async () => { const G = await import('/js/activity-gate.js'); return G.activityGate(window.__shred.S); });
const reopen = async (p, f) => {
  if (f) await p.evaluate(([K, src]) => { const S = JSON.parse(localStorage.getItem(K)); new Function('S', src)(S); localStorage.setItem(K, JSON.stringify(S)); }, [KEY, `(${f})(S)`]);
  await p.reload(); await p.waitForTimeout(1000);
};

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await walkSignUp(p, { route: 'rehab', injury: 'Knee', name: 'Test', age: 30 }); await p.waitForTimeout(800);

    /* ---------- 1. Urgent warning sign, "I understand", programme starts ---------- */
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    await answer(p, t => URGENT_Q.test(t)); await tap('#safetyGo');
    // 25 Dec 2026 (Digital Twin brief, requirement 11): this step used to tap "I understand — continue", skip the camera
    // and start a programme on top of an urgent sign (a hot, red, swollen joint). That path is closed: an urgent sign now
    // stops the start flow like an emergency one, with the advice and no way on to tests or a plan. The rest of this
    // journey still needs a programme that carries an acknowledgement (people who started before this build have one),
    // so that record is seeded below exactly as the old flow saved it.
    check('urgent sign: the advice, and no way to continue to tests or a plan', !(await p.$('#flagContinue')) && await p.isVisible('#stopOk'));
    await tap('#stopOk'); await p.waitForTimeout(200);
    const g0 = await gate(p);
    check('urgent sign at the start: kept, and exercise is held at once', g0.exercise === false && !!(await p.evaluate(() => window.__shred.S.rehab.warning)), JSON.stringify(g0));
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]'); await p.waitForTimeout(200);
    check('starting again while the warning is open shows the hold, not the questions or a plan', await p.isVisible('#startHeld') && !(await p.$('#flagList')) && !(await p.$('#startPlan')));
    await tap('#stopOk');
    await reopen(p, S => { const w = S.rehab.warning, now = Date.now();
      S.rehab.active = { cond: 'pfp', startedAt: now, phase: 0, phaseStartedAt: now, injured: null, acts: [], psfs: [], usualMorning: 2, checkins: [], tests: [], kneeTests: [], notes: [], painLimit: 3, doseLevel: 'gentle', sessionsPerWeek: 3, lastReassessAt: now, flagAck: { at: w.at, level: w.level, hits: w.hits } }; });
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(400);
    const offered = await p.evaluate(() => ({ open: document.querySelectorAll('#rehabActive #rehabExList [data-train]').length, start: !!document.querySelector('#rehabActive #rsStart') }));
    check('a programme carrying an open urgent warning: no exercise row opens and no Start', offered.open === 0 && !offered.start, JSON.stringify(offered));
    const ack = await p.evaluate(() => window.__shred.S.rehab.active?.flagAck);
    check('the acknowledgement is saved on the programme, unresolved', ack?.level === 'urgent' && !ack.resolved, JSON.stringify(ack));
    // 20 Dec 2026 (QK decision G): the banner no longer offers "Answer the safety questions again" as a way to clear it;
    // only a physio or doctor (clinician mode) can. It still says training stays off and how it gets cleared.
    // 21 Dec 2026, QK: self-clear protocol on for review (unsigned). The button is offered; the same day it never clears.
    // 23 Dec 2026 (Codex regression brief, Phase 2), deliberate change, stricter: the self-clear protocol is still
    // unsigned, so for a client (this test is one) it is not on. The banner names the clinician route only and offers
    // no re-answer button; the review route exists only in the owner's preview (tests/codex-p2-rehab-clear.test.mjs).
    // Was: the "later day, you answer the safety questions again" line and a visible #flagRecheck.
    check('rehab dashboard: training stays off until checked; a client is offered no self-clear route', /stay off until a physio or doctor has checked this/.test(await p.textContent('#rehabActive')) && !/later day, you answer the safety questions again/.test(await p.textContent('#rehabActive')) && !(await p.isVisible('#flagRecheck')));
    const kept = await p.evaluate(() => window.__shred.S.rehab.warning);
    check('the warning is also kept on the rehab record itself (QK decision G)', kept?.level === 'urgent' && !kept.resolved, JSON.stringify(kept));

    /* ---------- 2. Every activity prompt reads the same restriction ---------- */
    let g = await gate(p);
    // 25 Dec 2026: the same warning is also the neutral urgent finding 'joint' (js/exercise-safety.js), so the gate's
    // first reason is the general 'doctor' line; 'warning' is still one of its reasons. Was: g.reason === 'warning'.
    check('one decision: no exercise and no steps, the warning among the reasons', g.exercise === false && g.steps === false && g.reasons.includes('warning'), JSON.stringify(g));
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(500);
    const tc = await p.evaluate(() => `${document.querySelector('#tcEyebrow')?.textContent || ''} | ${document.querySelector('#tcLine')?.textContent || ''}`);
    check('Home: a strict rest day, no walk or workout suggested', /Rest today\.$/.test(tc) && !/walk|mobility|workout/i.test(tc), tc);
    const board = await p.evaluate(async () => { const L = await import('/js/leaderboard.js'); const r = L.weekScore(window.__shred.S); return { parts: r.suggestions.map(t => t.part), why: r.restriction?.reason }; });
    check('leaderboard: no train or step challenge, and the reason is given', !board.parts.includes('train') && !board.parts.includes('steps') && ['doctor', 'warning'].includes(board.why), JSON.stringify(board));
    const rem = await p.evaluate(async () => { const R = await import('/js/reminders.js'), G = await import('/js/activity-gate.js'); const S = window.__shred.S;
      return R.upcomingTraining({ days: [0, 1, 2, 3, 4, 5, 6], time: '23:59' }, { skip: d => G.activityGate(S, { now: d.getTime() }).exercise === false }).length; });
    check('training reminders: none while it is open', rem === 0, rem);

    /* ---------- 3. Restart: the restriction survives a reload ---------- */
    await reopen(p);
    g = await gate(p);
    check('after a reload: still held for the same reason', g.exercise === false && g.reasons.includes('warning'), JSON.stringify(g));

    /* ---------- 4-5. Later days (20 Dec 2026, QK decision G: replaces "a later day with no warning sign lifts it") ----------
     * Until a clinician approves a self-clearance protocol, nothing the person does on their own lifts an urgent warning:
     * no re-answer button, and two days later it still holds. Ending the programme does not lift it either. */
    await reopen(p, S => { S.rehab.active.flagAck.at -= 2 * 864e5; S.rehab.warning.at -= 2 * 864e5; });
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(400);
    g = await gate(p);
    check('two days later: still held, still for the warning', g.exercise === false && g.reasons.includes('warning'), JSON.stringify(g));
    check('two days later: still no re-answer button for a client (unsigned protocol, 23 Dec 2026 Codex P2)', !(await p.isVisible('#flagRecheck')));
    await tap('#endPlan'); await tap('#endYes'); await p.waitForTimeout(300);
    g = await gate(p);
    check('after "End programme": still held (the warning is on the rehab record, not only the programme)', g.exercise === false && g.reasons.includes('warning'), JSON.stringify(g));
    check('rehab screen without a programme shows the warning and how it is cleared', /You reported a warning sign/.test(await p.textContent('#condList')) && /physio or doctor has checked this/.test(await p.textContent('#condList')));
    const after = await p.evaluate(() => window.__shred.S.rehab.history.at(-1));
    check('the ended programme keeps its acknowledgement history, unresolved', after.flagAck.level === 'urgent' && !after.flagAck.resolved);

    /* ---------- 5b. "OK, I'll get checked first" saves the warning (QK decision G) ---------- */
    await reopen(p, S => { S.rehab.warning = null; S.rehab.history = []; S.rehab.answers = {}; }); // a fresh start: no saved answers, so the full questions are asked
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(400);
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    await answer(p, t => URGENT_Q.test(t)); await tap('#safetyGo');
    await tap('#stopOk'); await p.waitForTimeout(200);
    g = await gate(p);
    check('urgent sign answered with "OK, I\'ll get checked first": kept, and training and steps are held', g.exercise === false && g.reasons.includes('warning'), JSON.stringify(g));
    await reopen(p);
    g = await gate(p);
    check('…and still held after a reload', g.exercise === false && g.reasons.includes('warning'));

    /* ---------- 6. Urgent eye answer leads Longevity with no "Not now" ---------- */
    await reopen(p, S => { S.senses = { answers: { eyeUrgent: true }, answeredAt: Date.now() - 864e5 }; S.longevity = { ...(S.longevity || {}), deferred: { senses: Date.now() + 9 * 864e5 } }; });
    await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForTimeout(800);
    const lg = await p.evaluate(async () => { const LG = await import('/js/lghome.js'), B = await import('/js/biology.js'); const S = window.__shred.S;
      return { top: LG.startHere(B.tiles(S), { deferred: S.longevity?.deferred || {}, S }), row: LG.records(B.tiles(S), S).find(r => r.id === 'senses'), text: document.querySelector('#longevity')?.textContent || '' }; });
    check('Longevity: the urgent eye answer is the next step, with no "Not now", even after an earlier "Not now"', lg.top?.go === 'senses' && lg.top.defer === false, JSON.stringify(lg.top));
    check('Longevity screen shows the reviewed heading', lg.text.includes(lg.top?.line || '@@'), lg.top?.line);
    check('record row: flagged and dated, never "Not checked yet"', lg.row?.look && lg.row.when !== 'Not checked yet', JSON.stringify(lg.row));
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(`journey-trust-ui: ${count - fails} of ${count} passed`); process.exit(fails ? 1 : 0);
})();
