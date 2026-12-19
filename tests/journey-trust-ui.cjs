// Journey brief Pass A (trust), 19 Dec 2026, in the real app: an urgent warning sign at the start of rehab, answered
// "I understand", holds training everywhere (Home, Training's quick start, the assistant's workout context, links) and
// stays held after a reload; answering again the same day does not lift it; answering again on a later day with no
// warning sign does, and the programme log says so. Also an urgent eye answer is first in Longevity with no "Not now".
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
    await tap('#condList [data-screen]');
    await answer(p, t => URGENT_Q.test(t)); await tap('#safetyGo');
    check('urgent sign: the reviewed warning screen with "I understand"', await p.isVisible('#flagContinue'));
    await tap('#flagContinue');
    await tap('#skipCam'); await tap('#startPlan'); await p.waitForTimeout(400);
    const ack = await p.evaluate(() => window.__shred.S.rehab.active?.flagAck);
    check('the acknowledgement is saved on the programme, unresolved', ack?.level === 'urgent' && !ack.resolved, JSON.stringify(ack));
    check('rehab dashboard: the banner says training stays off until checked, with a way to answer again', /stay off until this is checked/.test(await p.textContent('#rehabActive')) && await p.isVisible('#flagRecheck'));

    /* ---------- 2. Every activity prompt reads the same restriction ---------- */
    let g = await gate(p);
    check('one decision: no exercise and no steps, reason "warning"', g.exercise === false && g.steps === false && g.reason === 'warning', JSON.stringify(g));
    await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(500);
    const tc = await p.evaluate(() => `${document.querySelector('#tcEyebrow')?.textContent || ''} | ${document.querySelector('#tcLine')?.textContent || ''}`);
    check('Home: a strict rest day, no walk or workout suggested', /Rest today\.$/.test(tc) && !/walk|mobility|workout/i.test(tc), tc);
    const board = await p.evaluate(async () => { const L = await import('/js/leaderboard.js'); const r = L.weekScore(window.__shred.S); return { parts: r.suggestions.map(t => t.part), why: r.restriction?.reason }; });
    check('leaderboard: no train or step challenge, and the reason is given', !board.parts.includes('train') && !board.parts.includes('steps') && board.why === 'warning', JSON.stringify(board));
    const rem = await p.evaluate(async () => { const R = await import('/js/reminders.js'), G = await import('/js/activity-gate.js'); const S = window.__shred.S;
      return R.upcomingTraining({ days: [0, 1, 2, 3, 4, 5, 6], time: '23:59' }, { skip: d => G.activityGate(S, { now: d.getTime() }).exercise === false }).length; });
    check('training reminders: none while it is open', rem === 0, rem);

    /* ---------- 3. Restart: the restriction survives a reload ---------- */
    await reopen(p);
    g = await gate(p);
    check('after a reload: still held for the same reason', g.exercise === false && g.reason === 'warning', JSON.stringify(g));

    /* ---------- 4. Same-day re-answer: refused, still held ---------- */
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(400);
    await tap('#flagRecheck');
    await answer(p); await tap('#safetyGo'); await p.waitForTimeout(300);
    g = await gate(p);
    check('same day, no warning sign now: still held (acknowledgement minutes ago never clears it)', g.reason === 'warning' && !(await p.evaluate(() => window.__shred.S.rehab.active.flagAck.resolved)));

    /* ---------- 5. A later day with no warning sign: lifted and logged ---------- */
    await reopen(p, S => { S.rehab.active.flagAck.at -= 2 * 864e5; });
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(400);
    await tap('#flagRecheck');
    await answer(p); await tap('#safetyGo'); await p.waitForTimeout(400);
    g = await gate(p);
    const after = await p.evaluate(() => window.__shred.S.rehab.active);
    check('later day, no warning sign: the hold is lifted', g.reason !== 'warning' && g.exercise === true, JSON.stringify(g));
    check('the acknowledgement history is kept and the log says how it was resolved', after.flagAck.level === 'urgent' && after.flagAck.resolved?.how === 'safety-recheck' && after.notes.some(n => /no longer holds back/.test(n.text)));
    check('the banner now says when it was checked, and the re-answer button is gone', /Checked on/.test(await p.textContent('#rehabActive')) && !(await p.isVisible('#flagRecheck')));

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
