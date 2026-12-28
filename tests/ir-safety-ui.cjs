// Injury & Recovery brief, helper "safety" (25 Dec 2026): the safety changes in the real app, on a phone-sized screen.
// Synthetic member only. Covers: the stop, weekly and finish forms (nothing pre-chosen, Yes / No / Not sure, an emergency
// "yes" acts at the tap, stopping needs no answers and is never a finish), the age band, and a blocked exercise that
// cannot be opened from a list, a link drawn earlier, or a plan saved before the block.
// Run: node tests/ir-safety-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    const text = async sel => (await p.textContent(sel)) || '';
    const answerAll = async (list, pick = () => 'no') => { const rows = await p.$$(`${list} .flag-q`); for (const r of rows) { const id = await r.getAttribute('data-i'); await (await r.$(`[data-a="${pick(id)}"]`)).click(); } };
    const startNo = async () => { for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; const id = await rows[i].getAttribute('data-i'); const btn = await rows[i].$(id === 'dx' ? '[data-v="1"]' : '[data-v="0"]'); if (btn) await btn.click(); } };
    const S = fn => p.evaluate(fn);
    const closeSheet = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);

    /* ---------- Age band (QA-037) ---------- */
    await S(() => { const pr = window.__shred.S.profile; delete pr.age; delete pr.ageBand; });
    await tap('#condList [data-cond=mcl]');
    check('age unknown: the band is asked (under 13 / 13 to 17 / 18 or over), not "under 18?"', (await p.$$('#ageBandRow [data-band]')).length === 3 && !(await p.$('#flagList [data-i=u18]')));
    check('age unknown: nothing is chosen for the person', (await p.$$('#flagList .on')).length === 0);
    await startNo(); await tap('#safetyGo');
    check('age not chosen: the start does not go on', /choose your age group/i.test(await text('#safetyMsg')) && !!(await p.$('#safetyGo')));
    await tap('#ageBandRow [data-band="13-17"]');
    check('13 to 17: two separate questions appear (clinician, guardian)', !!(await p.$('#flagList [data-i=u18dr]')) && !!(await p.$('#flagList [data-i=u18ok]')));
    await tap('#ageBandRow [data-band="u13"]');
    check('under 13: the two questions go away again', !(await p.$('#flagList [data-i=u18dr]')) && !(await p.$('#flagList [data-i=u18ok]')));
    await tap('#safetyGo');
    check('under 13 stays out: advice, no tests and no plan', /13 and over/.test(await text('#rsheetBody')) && !(await p.$('#seePlan')) && !(await p.$('#flagContinue')), (await text('#rsheetBody')).slice(0, 120));
    check('under 13: no number was invented for the age', await S(() => { const s = window.__shred.S; return s.profile.age === undefined && s.rehab.ageBand === 'u13' && s.profile.ageBand === 'under18' && !s.rehab.active; }));
    await tap('#stopOk');

    /* ---------- An adult programme to work on ---------- */
    await S(() => { const s = window.__shred.S; s.profile.age = 30; s.profile.ageBand = '18+'; });
    await tap('#condList [data-cond=mcl]'); await startNo(); await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);
    check('an adult with every answer "no" still gets a programme', await S(() => window.__shred.S.rehab.active?.cond === 'mcl'));
    await S(() => { const a = window.__shred.S.rehab.active; a.injured = 'L'; a.rangeCautious = true; window.__shred.renderRehab(); });

    /* ---------- Stop: something feels wrong ---------- */
    await tap('#sessionStop');
    check('stop: recorded the moment the form opens, with no answer given', await S(() => { const a = window.__shred.S.rehab.active; return a.stops?.length === 1 && a.stops[0].answered === 0 && a.notes.some(x => /Session stopped by the user/.test(x.text)); }));
    check('stop: the sheet says it is stopped and saved, and that answers are optional', /stopped and saved/.test(await text('#stopSaved')) && /don't have to answer/.test(await text('#stopSaved')));
    check('stop: no row arrives with an answer; each has Yes, No and Not sure', (await p.$$('#stopList .on')).length === 0 && await p.$$eval('#stopList .flag-q', rs => rs.length > 0 && rs.every(r => r.querySelectorAll('[data-a]').length === 3)));
    await tap('#stopSkip');
    check('stop: closing without answering leaves the programme active and not finished', await S(() => { const s = window.__shred.S; return !!s.rehab.active && !s.rehab.active.paused && (s.rehab.history || []).length === 0; }));
    await tap('#sessionStop');
    await answerAll('#stopList', () => 'no'); await tap('#stopSave');
    check('stop: all "no" is recorded as answered, with no sign', await S(() => { const a = window.__shred.S.rehab.active; return a.stops.length === 2 && a.stops[1].answered === a.stops[1].asked && a.stops[1].signs === 0 && !a.paused; }));
    await tap('#sessionStop');
    const emIdx = await p.$$eval('#stopList .flag-q', rs => rs.findIndex(r => /chest pain/i.test(r.textContent)));
    await (await p.$(`#stopList .flag-q[data-i="${emIdx}"] [data-a="yes"]`)).click(); await p.waitForTimeout(200);
    check('stop: an emergency "yes" shows the emergency advice at the tap, other rows blank', /Get emergency help now/.test(await text('#rsheetBody')) && !(await p.$('#stopSave')), (await text('#rsheetBody')).slice(0, 100));
    check('stop: that pauses the programme and keeps the sign on the record', await S(() => { const s = window.__shred.S; return s.rehab.active.paused?.level === 'emergency' && s.rehab.warning?.level === 'emergency' && (s.rehab.history || []).length === 0; }));
    await tap('#stopOk');
    // Back to a clean programme the way Clinician mode does it (never by the member's own tap).
    const clear = () => S(async () => { const R = await import('/js/rehab-flow.js'), s = window.__shred.S; R.resolveWarning(s.rehab, 'clinician', { by: 'Test physio (synthetic)' }); s.rehab.active.paused = null; R.syncJointUrgent(s, Date.now()); window.__shred.renderRehab(); });
    await clear();

    /* ---------- Weekly check-in ---------- */
    await S(() => { const a = window.__shred.S.rehab.active; a.lastReassessAt = Date.now() - 8 * 864e5; a.startedAt = Date.now() - 20 * 864e5; window.__shred.renderRehab(); });
    await tap('#reassessBtn');
    check('weekly: no warning-sign row arrives answered', (await p.$$('#flagList .on')).length === 0);
    check('weekly: the activity sliders show no number until moved', await p.$$eval('#rsheetBody input[type=range]', xs => xs.length > 0 && xs.every(x => x.dataset.unset === '1')) && /–/.test(await text('#rr0v')));
    const before = await S(() => window.__shred.S.rehab.active.psfs.length);
    await tap('#saveRr');
    check('weekly: Save with blank rows saves nothing and asks for answers', /answer every question/i.test(await text('#rrMsg')) && await S(() => window.__shred.S.rehab.active.lastReassessAt < Date.now() - 7 * 864e5));
    await answerAll('#flagList', () => 'no'); await tap('#saveRr'); await p.waitForTimeout(200);
    check('weekly: answered, but not rated → no activity score is made up', await S(() => window.__shred.S.rehab.active.psfs.length) === before && await S(() => window.__shred.S.rehab.active.notes.some(x => /activities not rated/.test(x.text))));
    check('overall rating: no 50%, no "about the same" chosen', /–/.test(await text('#sanev')) && await p.$eval('#groc', el => el.value === ''));
    await tap('#rateSave');
    check('overall rating: Save without an answer saves nothing', /Move the slider/.test(await text('#rateMsg')) && await S(() => (window.__shred.S.rehab.active.sane || []).length === 0));
    await tap('#rateSkip');
    check('overall rating: skipping is recorded as not given, never as a number', await S(() => { const a = window.__shred.S.rehab.active; return (a.sane || []).length === 0 && (a.groc || []).length === 0 && a.notes.some(x => /not given this time/.test(x.text)); }));
    await S(() => { const a = window.__shred.S.rehab.active; a.lastReassessAt = Date.now() - 8 * 864e5; window.__shred.renderRehab(); });
    await tap('#reassessBtn');
    const urgIdx = await p.$$eval('#flagList .flag-q', rs => rs.findIndex(r => /hot, red and swollen/.test(r.textContent)));
    await (await p.$(`#flagList .flag-q[data-i="${urgIdx}"] [data-a="unsure"]`)).click(); await tap('#saveRr');
    check('weekly: "not sure" about a hot, red, swollen joint is acted on with other rows blank (urgent, programme paused)', /See a doctor today|urgent/i.test(await text('#rsheetBody')) && await S(() => window.__shred.S.rehab.active.paused?.level === 'urgent'), (await text('#rsheetBody')).slice(0, 100));
    await tap('#stopOk'); await clear();

    /* ---------- Finish the programme ---------- */
    await S(() => window.__shred.openDischarge()); await p.waitForTimeout(200);
    check('finish: no row arrives answered; Yes / No / Not sure on every row', (await p.$$('#disFlags .on, #disItems .on')).length === 0 && await p.$$eval('#disItems .flag-q', rs => rs.length === 4 && rs.every(r => r.querySelectorAll('[data-a]').length === 3)));
    await tap('#disSave');
    check('finish: a blank form in phase 1 does not finish (the phase is named first)', !!(await p.$('#disBlocked')) && await S(() => !!window.__shred.S.rehab.active && window.__shred.S.rehab.history.length === 0));
    await tap('#disOk');
    await S(() => window.__shred.openDischarge()); await p.waitForTimeout(200);
    await answerAll('#disFlags', () => 'no'); await answerAll('#disItems', () => 'no'); await tap('#disSave');
    check('finish: every answer "no" in phase 1 does not finish (opened by a direct call, not the button)', !!(await p.$('#disBlocked')) && /not in the last phase/.test(await text('#disBlocked')) && await S(() => !!window.__shred.S.rehab.active && window.__shred.S.rehab.history.length === 0));
    await tap('#disOk');
    // A valid completion: last phase, its checks met, an activity rating on record, every answer "no".
    await S(async () => { const R = await import('/js/rehab.js'), s = window.__shred.S, a = s.rehab.active, c = R.COND[a.cond], D = 864e5, now = Date.now();
      a.diagnosed = true; a.phase = c.phases.length - 1; a.phaseStartedAt = now - 200 * D; a.startedAt = a.evidenceFrom = now - 300 * D; /* 27 Dec 2026 (safety brief): back-dated plan, so its evidence starts then too */ a.injuryAt = now - 300 * D;
      a.checkins = [3, 2, 1].map(d => ({ at: now - d * D, during: 0, after: 0, nextMorning: 0 })); a.psfs = [{ at: now - D, score: 10, ratings: [10] }];
      window.__unmet = R.evaluatePhase(c, a.phase, a).items.filter(i => !i.advisory && !i.met).map(i => i.label); window.__shred.renderRehab(); });
    const unmet = await S(() => window.__unmet);
    if (unmet.length) {
      // This programme's last phase needs measurements a synthetic member cannot give honestly; say so and check the block.
      await S(() => window.__shred.openDischarge()); await p.waitForTimeout(200);
      await answerAll('#disFlags', () => 'no'); await answerAll('#disItems', () => 'no'); await tap('#disSave');
      check(`finish: with last-phase checks still unmet (${unmet.length}), every answer "no" does not finish`, !!(await p.$('#disBlocked')) && await S(() => !!window.__shred.S.rehab.active));
      await tap('#disOk');
      await S(async () => { const R = await import('/js/rehab.js'), s = window.__shred.S, a = s.rehab.active, D = 864e5, now = Date.now(); a.cond = 'kneeCheck'; const c = R.COND.kneeCheck; a.phase = c.phases.length - 1; a.painLimit = c.painLimit; window.__unmet = R.evaluatePhase(c, a.phase, a).items.filter(i => !i.advisory && !i.met).map(i => i.label); window.__shred.renderRehab(); });
    }
    check('the fixture for a valid completion has every last-phase check met', (await S(() => window.__unmet)).length === 0, JSON.stringify(await S(() => window.__unmet)));
    check('the Finish button is offered only now', !!(await p.$('#dischargeBtn')));
    await tap('#dischargeBtn'); await tap('#disSave');
    check('finish: in the last phase with every check met, a blank form still does not finish', /answer every question/i.test(await text('#disMsg')) && await S(() => !!window.__shred.S.rehab.active && window.__shred.S.rehab.history.length === 0));
    await answerAll('#disFlags', () => 'no'); await answerAll('#disItems', id => (id === 'fear' ? 'unsure' : 'no')); await tap('#disSave');
    check('finish: "not sure" on one item keeps it open, with the advice', !!(await p.$('#disNotYet')) && await S(() => !!window.__shred.S.rehab.active));
    await tap('#disOk'); await tap('#dischargeBtn');
    await answerAll('#disFlags', () => 'no'); await answerAll('#disItems', () => 'no');
    // The plan changes after the form was drawn: a pause arrives. Finish must see it.
    await S(() => { window.__shred.S.rehab.active.paused = { reason: 'Synthetic pause after the form opened', level: 'urgent', at: Date.now() }; });
    await tap('#disSave');
    check('finish: a pause that arrives after the form opened still blocks at the tap', !!(await p.$('#disBlocked')) && /paused/.test(await text('#disBlocked')) && await S(() => !!window.__shred.S.rehab.active && window.__shred.S.rehab.history.length === 0));
    await tap('#disOk');
    await S(() => { window.__shred.S.rehab.active.paused = null; window.__shred.renderRehab(); });
    await tap('#dischargeBtn');
    await answerAll('#disFlags', () => 'no'); await answerAll('#disItems', () => 'no'); await tap('#disSave');
    check('finish: a valid completion still works', !!(await p.$('#disDone')) && await S(() => { const s = window.__shred.S; return !s.rehab.active && s.rehab.history.length === 1 && s.rehab.history[0].discharge?.phase > 0 && !('stops' in s.rehab.history[0].discharge); }));
    await tap('#disOk');

    /* ---------- A blocked exercise cannot be opened or started (QA-049, QA-051) ---------- */
    await S(async () => { const s = window.__shred.S; s.rehab.active = { cond: 'acl', phase: 0, phaseStartedAt: Date.now(), startedAt: Date.now(), diagnosed: true, postOp: true, surgeryAt: Date.now() - 14 * 864e5, injured: 'L', acts: [], checkins: [], tests: [], psfs: [], notes: [], kneeTests: [], strength: [], selfChecks: [], rangeCautious: true,
      restrictions: { at: Date.now(), by: 'Test surgeon (synthetic)', text: 'weightBearing: none', fields: { weightBearing: 'none' } } }; window.__shred.renderRehab(); });
    const shown = await p.$$eval('#rehabExList [data-train]', bs => bs.map(x => x.dataset.train));
    const loading = await S(async () => (await import('/js/ir-safety.js')).LEG_LOADING);
    check('orders "no weight through the leg": the list on screen has no leg-loading exercise', shown.length > 0 && shown.every(id => !loading.includes(id)), shown.join());
    const setupOpen = () => p.$eval('#setup', el => !el.hidden);
    const tryOpen = async id => { await S(k => { const btn = document.createElement('button'); btn.dataset.train = k; btn.id = 'staleBtn'; btn.textContent = 'old'; document.body.appendChild(btn); btn.click(); btn.remove(); }, id).catch(() => {}); await p.waitForTimeout(200); return setupOpen(); };
    const tryOpenArg = async id => { await p.evaluate(k => { const btn = document.createElement('button'); btn.dataset.train = k; document.body.appendChild(btn); btn.click(); btn.remove(); }, id); await p.waitForTimeout(200); const open = await setupOpen(); const toast = await text('#toast'); if (open) await p.evaluate(() => { document.querySelector('#setup').hidden = true; }); return { open, toast }; };
    void tryOpen;
    let r = await tryOpenArg('legPress');
    check('search, a reminder link or a button drawn earlier (any [data-train]) cannot open the leg press', !r.open && /out of your plan for now/.test(r.toast), JSON.stringify(r));
    r = await p.evaluate(() => { window.__shred.openSetup('stepUp'); return { open: !document.querySelector('#setup').hidden, toast: document.querySelector('#toast')?.textContent || '' }; });
    check('a direct call (an old deep link) cannot open step-ups either', !r.open && /out of your plan for now/.test(r.toast), JSON.stringify(r));
    r = await tryOpenArg(shown[0]);
    check('an exercise that IS in today\'s list still opens', r.open, JSON.stringify(r));
    // A plan saved on the phone before the orders arrived: reload from storage, then try the old exercise.
    await S(() => { window.__shred.persist?.(); });
    const later = await S(async () => { const I = await import('/js/ir-safety.js'), R = await import('/js/rehab.js'), a = window.__shred.S.rehab.active; return I.programmeIds(R.COND.acl, a.phase, R.phaseExercises(R.COND.acl, a.phase, a)).later[0]; });
    r = await tryOpenArg(later);
    check('an exercise from a later phase cannot be opened from a list either', !r.open && /later phase|out of your plan/.test(r.toast), `${later}: ${JSON.stringify(r)}`);
    await S(() => { window.__shred.S.rehab.active.paused = { reason: 'Synthetic pause', level: 'urgent', at: Date.now() }; });
    r = await tryOpenArg(shown[0]);
    check('under a pause, even an exercise in today\'s list does not open', !r.open && /paused/i.test(r.toast), JSON.stringify(r));
    await c.setOffline(true);
    r = await tryOpenArg(shown[0]);
    check('offline, from the plan kept on the phone, the pause still blocks', !r.open && /paused/i.test(r.toast), JSON.stringify(r));
    r = await tryOpenArg('legPress');
    check('offline, the orders still block the leg press', !r.open, JSON.stringify(r));
    await c.setOffline(false);
    check('no page errors', errs.length === 0, errs.join(' | ').slice(0, 300));
    void closeSheet;
  } catch (e) { fails++; console.log(e); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : `ir-safety-ui: all ${n} pass`);
  process.exit(fails ? 1 : 0);
})();
