// Injury & Recovery brief §01 and §03 (25 Dec 2026, care helper): the one daily card in the real app at 390 px, in each
// of its states, with its sheets, in English and Urdu. Saves screenshots to docs/injury-recovery/shots/ (every one
// carries a "Fictional test data" label; the member, injury and numbers are made up by this file).
// Run: TZ=Asia/Dubai NODE_PATH=<device node_modules> node tests/ir-daily-ui.cjs   (one browser file at a time)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/injury-recovery/shots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 500) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const WATCHING = /doctor (is )?reviewing|your (physio|doctor|clinician) (is|will be) (watching|reviewing|monitoring)|reviewed by (a|your) (doctor|physio)/i;
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Fictional Member' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    // 27 Dec 2026, layout changed on purpose: the name is on Training's row that opens it; the page itself has one title.
    check('the destination is called Injury & Recovery', /Injury & Recovery/.test(await p.evaluate(() => [...document.querySelectorAll('.prog-head .eyebrow')].map(e => e.textContent).join(' '))));
    await tap('#condList [data-cond=mcl]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);

    const label = () => p.evaluate(() => { if (!document.querySelector('#irFictional')) { const d = document.createElement('div'); d.id = 'irFictional'; d.textContent = 'Fictional test data'; d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#7a1f1f;color:#fff;font:700 12px/20px sans-serif;text-align:center;letter-spacing:.06em'; document.body.append(d); } });
    const shot = async (name, sel = '[data-ir-daily]') => { await label(); const el = await p.$(sel); if (el) await el.scrollIntoViewIfNeeded(); await p.evaluate(s => { const e = document.querySelector(s); if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 70)); }, sel); await p.waitForTimeout(120); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
    const snap = () => p.evaluate(() => { const r = document.querySelector('#rehabActive'), k = r.querySelector('[data-ir-daily]'); if (!k) return null; const q = s => k.querySelector(s), t = s => q(s)?.textContent.replace(/\s+/g, ' ').trim() || '';
      const mains = [...k.querySelectorAll('button.cta, button.stop')].filter(x => x.offsetParent !== null);
      return { count: r.querySelectorAll('[data-ir-daily]').length, id: k.id, state: k.dataset.state, title: t('#irTitle'), where: t('#irWhere'), goal: t('#irGoal') || t('#irGoalSet'), size: t('#irSize'), line: t('#irLine'), stateTitle: t('#irStateTitle'),
        start: q('#rsStart') ? { text: t('#rsStart'), cta: q('#rsStart').classList.contains('cta'), train: q('#rsStart').dataset.train || null } : null, main: q('#irMain') ? { text: t('#irMain'), kind: q('#irMain').dataset.kind } : null,
        mains: mains.map(x => x.id), adopted: q('.ir-adopted')?.id || null, links: ['#irChanged', '#irWhy', '#irHelp'].every(s => !!q(s) && q(s).getBoundingClientRect().height >= 44), text: k.textContent.replace(/\s+/g, ' '),
        index: [...r.children].indexOf(k), hold: r.dataset.hold || '', firstId: r.firstElementChild?.id || '', dupes: ['morningBtn', 'reassessBtn', 'testFirstCard', 'rsStart'].filter(id => document.querySelectorAll('#' + id).length > 1),
        width: document.documentElement.scrollWidth, minTap: Math.min(...[...k.querySelectorAll('button')].filter(x => x.offsetParent !== null).map(x => Math.round(x.getBoundingClientRect().height))) }; });
    const set = async fn => { await p.evaluate(fn); await p.evaluate(() => window.__shred.renderRehab()); await p.waitForTimeout(180); return snap(); };
    const sheetText = async () => (await p.textContent('#rsheetBody')).replace(/\s+/g, ' ').trim();
    const closeSheet = () => p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });

    // ---------- a new programme: the first step is the movement check, not Start ----------
    let s = await set(() => { const a = window.__shred.S.rehab.active; a.tests = []; a.rangeCautious = false; });
    check('first day: one card, and the one main action is the movement check the screen already had', s && s.count === 1 && s.state === 'first-test' && s.adopted === 'testFirstCard' && !s.start && s.mains.length === 1 && s.mains[0] === 'tfDash' && !s.dupes.length, JSON.stringify(s && { state: s.state, mains: s.mains, adopted: s.adopted }));
    await shot('01-first-day-movement-check');

    // ---------- an ordinary day ----------
    s = await set(() => { const S = window.__shred.S, a = S.rehab.active; a.injured = 'L'; a.rangeCautious = true; a.acts = ['Walk downstairs comfortably']; a.lastReassessAt = Date.now(); });
    check('ordinary day: the card leads the screen and is the session card itself (no second card)', s.count === 1 && s.id === 'rehabSession' && s.index === 0 && s.state === 'ordinary', JSON.stringify({ id: s.id, index: s.index, state: s.state }));
    check('ordinary day: heading, body part and side, phase name and real count', s.title === 'Your recovery' && /^Left knee · .+ · Phase 1 of \d$/.test(s.where), s.where);
    const real = await p.evaluate(async () => { const R = await import('/js/rehab.js'), a = window.__shred.S.rehab.active, c = R.COND[a.cond]; return { name: c.phases[a.phase].name, count: c.phases.length, rows: document.querySelectorAll('#rehabExList .ex-row').length }; });
    check('phase name and count are the programme\'s own', s.where === `Left knee · ${real.name} · Phase 1 of ${real.count}`, `${s.where} vs ${real.name}/${real.count}`);
    check('the member\'s own goal is on the card', s.goal === 'Your goal: Walk downstairs comfortably', s.goal);
    check('session size matches the list below, with minutes and equipment', new RegExp(`^${real.rows} exercises · about \\d+ min · .+`).test(s.size), `${s.size} / ${real.rows} rows`);
    check('one main button: "Start today\'s session", filled, opening the first exercise', s.mains.length === 1 && s.mains[0] === 'rsStart' && s.start.text === 'Start today\'s session' && s.start.cta && !!s.start.train, JSON.stringify(s.start));
    check('"Something changed?", "Why this plan?" and "Stop or get help" are there with 44 px tap areas', s.links && s.minTap >= 44, 'min tap ' + s.minTap);
    check('no sideways scroll at 390 px', s.width <= 390, s.width);
    check('card wording: no banned word, nobody is said to be watching', !BANNED.test(s.text) && !WATCHING.test(s.text), s.text.slice(0, 300));
    await shot('02-ordinary-day');

    // "Why this plan?"
    await tap('#irWhy');
    let w = await sheetText();
    check('"Why this plan?": where the plan came from, the phase, what is still needed, and that it is unmonitored', /Why this plan\?/.test(w) && /phase 1 of/.test(w) && /No clinician is reviewing this plan\. It is unmonitored\./.test(w) && /cannot name what is wrong/.test(w) && /cannot clear you for sport or work/.test(w), w.slice(0, 400));
    check('"Why this plan?": says what the app does not know', /Not known to the app: strength/.test(w), w.slice(-300));
    check('"Why this plan?": no banned word, nobody watching', !BANNED.test(w) && !WATCHING.test(w), w);
    await shot('03-why-this-plan', '#rsheet .sheet'); await tap('#irClose');

    // "Something changed?"
    await tap('#irChanged');
    w = await sheetText();
    check('"Something changed?": one list, no fatigue row for a knee programme', /A new or worse symptom/.test(w) && /I missed a session/.test(w) && /My goal changed/.test(w) && /I played or trained outside the app/.test(w) && /How confident I feel/.test(w) && !/Fatigue, stiffness/.test(w), w);
    await shot('04-something-changed', '#rsheet .sheet');
    await tap('#chMissed');
    check('missed session: optional, five reasons, none selected', await p.evaluate(() => { const g = document.querySelectorAll('#rsheetBody [data-chips=missed] .ir-chip'); return g.length === 5 && [...g].every(x => x.getAttribute('aria-pressed') === 'false') && /Optional/.test(document.querySelector('#rsheetBody').textContent); }));
    await tap('#rsheetBody [data-chips=missed] [data-v=time]');
    w = await sheetText();
    const afterMiss = await p.evaluate(() => { const a = window.__shred.S.rehab.active; return { missed: a.care.missed, week: a.sessionsPerWeek, checkins: a.checkins.length }; });
    check('missed for time: told no shorter version is approved yet; nothing added to the week', /No shorter version has been approved/.test(w) && /Nothing extra is added/.test(w) && afterMiss.missed.length === 1 && afterMiss.missed[0].reason === 'time' && afterMiss.checkins === 0, w);
    await shot('05-missed-session-time', '#rsheet .sheet'); await tap('#irSkip');

    // goal change keeps history
    await tap('#irChanged'); await tap('#chGoal'); await tap('#irSave');
    check('goal: an empty goal is not saved', await p.evaluate(() => !document.querySelector('#rsheetBody .ir-need').hidden && !window.__shred.S.rehab.active.goal));
    await p.fill('#irGoalIn', 'Play five-a-side again'); await tap('#irSave');
    s = await snap();
    const g = await p.evaluate(() => { const a = window.__shred.S.rehab.active; return { goal: a.goal, acts: a.acts, phase: a.phase, psfs: a.psfs.length }; });
    check('goal changed on the card; intake activities and history untouched', s.goal === 'Your goal: Play five-a-side again' && g.acts[0] === 'Walk downstairs comfortably' && g.phase === 0, JSON.stringify(g));

    // sport outside the app: cricket fields, counted once
    await tap('#irChanged'); await tap('#chSport');
    check('sport: nothing selected, cricket fields hidden until cricket is chosen', await p.evaluate(() => [...document.querySelectorAll('#rsheetBody .ir-chip')].every(x => x.getAttribute('aria-pressed') === 'false') && document.querySelector('#irCricket').hidden));
    await tap('#irSave');
    check('sport: nothing is saved without a sport and minutes', await p.evaluate(() => !document.querySelector('#rsheetBody .ir-need').hidden && !(window.__shred.S.rehab.external || []).length));
    await tap('#rsheetBody [data-chips=sport] [data-v=cricket]'); await tap('#rsheetBody [data-chips=kind] [data-v=nets]'); await p.fill('#irSpMin', '40'); await tap('#rsheetBody [data-chips=intensity] [data-v=moderate]');
    await tap('#rsheetBody [data-chips=role] [data-v=pace-bowler]'); await tap('#rsheetBody [data-chips=bowled] [data-v=yes]'); await tap('#rsheetBody [data-chips=runUp] [data-v=short]'); await p.fill('#irSpDel', '24'); await p.fill('#irSpSpells', '2'); await p.fill('#irSpBalls', '12'); await p.fill('#irSpRest', '2');
    await shot('06-sport-outside-the-app-cricket', '#rsheet .sheet');
    await tap('#rsheetBody [data-chips=head] [data-v=no]'); await tap('#irSave');
    const ext = await p.evaluate(async () => { const L = await import('/js/ir-load.js'), S = window.__shred.S; return { rows: S.rehab.external, w: L.cricketWorkload(S), paused: !!S.rehab.active.paused, flag: L.workloadFlag(L.cricketWorkload(S)) }; });
    check('cricket: role, run-up, deliveries, spells, balls per spell and rest days are kept; no rule acts on them', ext.rows.length === 1 && ext.rows[0].cricket.role === 'pace-bowler' && ext.rows[0].cricket.runUp === 'short' && ext.w.deliveries === 24 && ext.w.spells === 2 && ext.w.longestSpell === 12 && ext.w.restDays === 2 && !ext.paused && ext.flag.flag === null, JSON.stringify(ext));

    // ---------- the returning check-in: no preselected answer ----------
    await p.evaluate(() => document.querySelector('#checkinRehab').scrollIntoView()); await tap('#checkinRehab');
    const ck = await p.evaluate(() => ({ pressed: document.querySelectorAll('#rsheetBody .ir-chip[aria-pressed="true"]').length, chips: document.querySelectorAll('#rsheetBody .ir-chip').length, vals: [document.querySelector('#pd').value, document.querySelector('#pa').value], disabled: document.querySelector('#saveCheckin').getAttribute('aria-disabled'), sliders: document.querySelectorAll('#rsheetBody input[type=range]').length }));
    check('check-in: two questions, 0 to 10, nothing preselected, Save held back', ck.pressed === 0 && ck.chips === 22 && ck.vals.join('|') === '|' && ck.disabled === 'true' && ck.sliders === 0, JSON.stringify(ck));
    await shot('07-check-in-nothing-preselected', '#rsheet .sheet');
    await p.evaluate(() => document.querySelector('#saveCheckin').click()); // Playwright will not click an aria-disabled button; a real tap still reaches the handler
    check('check-in: Save with no answers saves nothing', await p.evaluate(() => window.__shred.S.rehab.active.checkins.length === 0 && !document.querySelector('#rsheet').hidden));
    await tap('#rsheetBody [data-chips=pd] [data-v="3"]'); await tap('#rsheetBody [data-chips=pa] [data-v="2"]'); await tap('#saveCheckin');
    const saved = await p.evaluate(() => window.__shred.S.rehab.active.checkins.map(k => [k.during, k.after, k.nextMorning]));
    check('check-in: three taps save what was tapped', saved.length === 1 && saved[0][0] === 3 && saved[0][1] === 2 && saved[0][2] === null, JSON.stringify(saved));

    // ---------- resting: today is checked in ----------
    s = await snap();
    check('after the check-in: rest, no Start, the next step is to see progress', s.count === 1 && s.state === 'resting' && !s.start && s.main?.kind === 'progress' && /checked in\. Rest now/.test(s.line) && !s.mains.includes('rsStart'), JSON.stringify({ state: s.state, main: s.main, line: s.line }));
    await shot('08-resting-after-check-in');

    // ---------- next morning: one quick answer leads ----------
    s = await set(() => { const a = window.__shred.S.rehab.active; a.checkins = [{ at: Date.now() - 20 * 3600e3, during: 3, after: 2, nextMorning: null }]; });
    if (s.state === 'morning') {
      // Late in the evening "20 hours ago" is still today, so today's session is already checked in and no Start is
      // shown at all; earlier in the day it was yesterday's session and Start is there as an outline. Both are right.
      const sameDay = new Date(Date.now() - 20 * 3600e3).toDateString() === new Date().toDateString();
      check('next morning: the morning answer leads, Start steps back to an outline (or is absent when today is already checked in)', s.adopted === 'morningBtn' && (sameDay ? !s.start : s.start && !s.start.cta) && !s.dupes.length, JSON.stringify({ start: s.start, sameDay }));
      await tap('#morningBtn');
      check('morning answer: nothing preselected', await p.evaluate(() => document.querySelector('#pm').value === '' && document.querySelectorAll('#rsheetBody .ir-chip[aria-pressed="true"]').length === 0 && document.querySelector('#saveMorning').getAttribute('aria-disabled') === 'true'));
      await tap('#rsheetBody [data-chips=pm] [data-v="1"]'); await tap('#saveMorning');
      check('morning answer: one tap and Save records it', await p.evaluate(() => window.__shred.S.rehab.active.checkins[0].nextMorning === 1));
    } else check('next morning: state is morning (or today already counts as checked in on this clock)', s.state === 'resting', s.state);

    // ---------- weekly check-in due ----------
    s = await set(() => { const a = window.__shred.S.rehab.active; a.checkins = []; a.lastReassessAt = Date.now() - 9 * 864e5; a.startedAt = Date.now() - 9 * 864e5; });
    check('weekly check-in due: it is the card\'s main action, once on the page', s.state === 'weekly' && s.adopted === 'reassessBtn' && !s.dupes.length && s.start && !s.start.cta, JSON.stringify({ state: s.state, adopted: s.adopted }));
    await shot('09-weekly-check-in-due');

    // ---------- paused ----------
    s = await set(async () => { const R = await import('/js/rehab.js'), a = window.__shred.S.rehab.active; a.lastReassessAt = Date.now(); R.pauseForFlag(a, 'assess', [{ q: 'Fictional: the knee gave way on the stairs.' }], 'Session stop'); });
    check('paused: no Start anywhere on the card, the pause notice leads, the card names the next step', s.state === 'paused' && !s.start && s.firstId === 'rehabPaused' && s.index === 1 && s.main?.kind === 'help' && s.stateTitle === 'Your plan is paused' && !/Start today/.test(s.text), JSON.stringify({ state: s.state, first: s.firstId, index: s.index, main: s.main }));
    check('paused: no exercise can be started from the screen', await p.evaluate(() => document.querySelectorAll('#rehabActive [data-train]').length === 0));
    await shot('10-paused');
    await tap('#irMain');
    w = await sheetText();
    check('paused: the help sheet repeats the reason, offers the safety check, and says the plan is unmonitored', /gave way/.test(w) && /Repeat the safety check/.test(w) && /Unmonitored: no clinician is reviewing this plan/.test(w) && !/Stop today's session/.test(w), w.slice(0, 400));
    await tap('#irClose');

    // ---------- urgent ----------
    s = await set(async () => { const R = await import('/js/rehab.js'), F = await import('/js/rehab-flow.js'), S = window.__shred.S, a = S.rehab.active; R.applyClinician(a, { type: 'resume', reason: 'fictional test reset' }, { name: 'Test Reset', role: 'Physiotherapist' }); a.flagAck = F.flagAck('urgent', [{ q: 'Fictional: calf is hot, swollen and painful.' }], Date.now()); });
    check('urgent: the warning leads, the card offers help and never Start', s.state === 'urgent' && !s.start && s.index >= 1 && s.main?.kind === 'help' && s.mains.join() === 'irMain' && s.stateTitle === 'Get this checked first' && !/Start today/.test(s.text), JSON.stringify({ state: s.state, index: s.index, main: s.main, mains: s.mains }));
    check('urgent: no exercise can be started from the screen', await p.evaluate(() => document.querySelectorAll('#rehabActive [data-train]').length === 0));
    await shot('11-urgent');
    await tap('#irMain');
    w = await sheetText();
    check('urgent: the help sheet says to see a doctor today, with emergency help one tap away', /See a doctor today/.test(w) && /Get emergency help now/.test(w) && /Repeat the safety check/.test(w), w.slice(0, 500));
    await shot('12-urgent-help-sheet', '#rsheet .sheet'); await tap('#irClose');

    // ---------- back to an ordinary day, in Urdu ----------
    s = await set(async () => { const S = window.__shred.S, a = S.rehab.active; a.flagAck = null; S.rehab.warning = null; S.rehab.warnings = []; (S.food ||= {}).lang = 'ur'; });
    const ur = await p.evaluate(() => { const k = document.querySelector('[data-ir-daily]'), h = k.querySelector('.ir-head'); return { state: k.dataset.state, dir: h.getAttribute('dir'), lang: h.getAttribute('lang'), title: k.querySelector('#irTitle').textContent, start: k.querySelector('#rsStart')?.textContent, links: [k.querySelector('#irChanged').textContent, k.querySelector('#irWhy').textContent], latin: (h.textContent.match(/[A-Za-z]{3,}/g) || []) }; });
    check('Urdu: the card is right-to-left with Urdu heading, button and links', ur.state === 'ordinary' && ur.dir === 'rtl' && ur.lang === 'ur' && /[\u0600-\u06FF]/.test(ur.title) && /[\u0600-\u06FF]/.test(ur.start) && ur.links.every(x => /[\u0600-\u06FF]/.test(x)), JSON.stringify(ur));
    console.log('     (Urdu card: Latin words left in the head, from catalogue names and the member\'s own goal: ' + ur.latin.join(' ') + ')');
    await shot('13-ordinary-day-urdu');
    await tap('#irChanged'); await shot('14-something-changed-urdu', '#rsheet .sheet'); await closeSheet();
    s = await set(() => { window.__shred.S.food.lang = 'en'; });

    // ---------- before a single-leg test: space, support, fall risk ----------
    const pre = await p.evaluate(() => { const b = document.querySelector('#rehabActive [data-strength=slSitToStand]'); if (!b) return null; b.closest('details')?.setAttribute('open', ''); document.querySelectorAll('#rehabActive details').forEach(d => { if (d.contains(b)) d.open = true; }); b.click(); return document.querySelector('#rsheetBody').textContent.replace(/\s+/g, ' '); });
    if (pre) {
      check('single-leg test: the space, support and steadiness questions come first, with no answer selected', /Before this test/.test(pre) && /clear space/.test(pre) && /something steady to hold/.test(pre) && /unsteady or fallen/.test(pre) && await p.evaluate(() => document.querySelectorAll('#rsheetBody .ir-chip[aria-pressed="true"]').length === 0), pre.slice(0, 200));
      await tap('#irSave');
      check('single-leg test: it does not go on with a question unanswered', await p.evaluate(() => /Before this test/.test(document.querySelector('#rsheetBody').textContent) && !document.querySelector('#rsheetBody .ir-need').hidden));
      await tap('#rsheetBody [data-chips=space] [data-v=yes]'); await tap('#rsheetBody [data-chips=support] [data-v=no]'); await tap('#rsheetBody [data-chips=unsteady] [data-v=no]'); await tap('#irSave');
      check('single-leg test: nothing steady to hold → the test is left for now', await p.evaluate(() => !document.querySelector('#irDefer').hidden && document.querySelector('#irSave').hidden && /Before this test/.test(document.querySelector('#rsheetBody').textContent)));
      await shot('15-before-a-test-deferred', '#rsheet .sheet'); await tap('#irClose');
      // The same route tests/e2e.cjs takes: answered safely, the usual test sheet opens and the result is saved.
      await p.evaluate(() => document.querySelector('#rehabActive [data-strength=slSitToStand]').click()); await p.waitForTimeout(300);
      await tap('#rsheetBody [data-chips=space] [data-v=yes]'); await tap('#rsheetBody [data-chips=support] [data-v=yes]'); await tap('#rsheetBody [data-chips=unsteady] [data-v=no]'); await tap('#irSave');
      check('single-leg test: space, support and steady → the test itself opens', await p.isVisible('#stReps'));
      await p.fill('#stReps', '8'); await tap('#stSave'); await p.waitForTimeout(300);
      check('single-leg test: the result is saved as before, and the answers are kept on the plan', await p.evaluate(() => { const a = window.__shred.S.rehab.active; return (a.strength || []).some(x => x.test === 'slSitToStand') && (a.care?.preTests || []).some(x => x.ok === true) && (a.care?.preTests || []).some(x => x.ok === false); }));
    } else check('single-leg test row is on this programme\'s screen', false, 'no [data-strength=slSitToStand]');

    // ---------- the switch off: the screen as it was ----------
    await p.evaluate(() => { localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('shred_launch_flags_v1') || '{}'), irDailyCard: false })); window.__shred.renderRehab(); });
    await p.waitForTimeout(150);
    const off = await p.evaluate(() => ({ card: document.querySelectorAll('[data-ir-daily]').length, start: document.querySelector('#rsStart')?.textContent || '', eyebrow: document.querySelector('#rehabSession .eyebrow')?.textContent || '' }));
    check('switch off: no daily card; the earlier "Today\'s session" card is back unchanged', off.card === 0 && /^Start with /.test(off.start) && off.eyebrow === 'Today\'s session', JSON.stringify(off));
    await p.evaluate(() => document.querySelector('#checkinRehab').scrollIntoView()); await tap('#checkinRehab');
    check('switch off: the check-in is the earlier slider form', await p.evaluate(() => document.querySelectorAll('#rsheetBody input[type=range]').length === 2 && document.querySelectorAll('#rsheetBody .ir-chip').length === 0));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL the run threw: ' + (e.stack || e.message).slice(0, 900)); }
  await b.close();
  console.log(fails ? `${fails} FAILED of ${n}` : `ir-daily-ui: all ${n} pass`);
  process.exit(fails ? 1 : 0);
})();
