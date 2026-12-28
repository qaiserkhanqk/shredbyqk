// The last small items from the 13 Dec 2026 review. Run: node tests/review-last.test.mjs
//  1. js/fuse3d.js: a missing point (NaN, null, '', junk) never becomes a number, an angle the instant report calls
//     "not measured" is not fused from its few frames, and a key moment with no value is null.
//  2. js/coach-perflab.js: a retake still can't be approved, but the coach can review the video and release by hand,
//     marked "released after coach review", with no automatic findings, drills or key numbers.
//  3. js/learn-ui.js: the weekly review gets today's hold, and "Try this for me" is hidden while a hold is on.
//  4. js/learn-ui.js: "Forget what the app has learned" with a confirm step calls PM.forget (forgotOn = today).
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const fin = Number.isFinite;

/* ---------- 1. fuse3d: missing stays missing ---------- */
{
  const fz = await import('../js/fuse3d.js');
  const n = 60, t = Array.from({ length: n }, (_, i) => i / 30), wave = x => 40 + 30 * Math.sin(x * 2);
  // valgusL seen in 6 of 60 frames (js/lab3d.js marks it "not measured"); kneeL never seen; hipL has junk values.
  const series = t.map((x, i) => ({ kneeL: NaN, kneeR: wave(x), valgusL: i < 6 ? 5 : NaN, hipL: i % 3 === 0 ? ['', null, true][i % 9 / 3] ?? '' : 50, hipR: i < 30 ? [] : 50 }));
  const A = fz.instantInput({ engine: 'camera2d', t, series });
  ok('fuse3d: an angle seen in too few frames is "not measured", not fused', !A.s.valgusL && A.notMeasured.includes('valgusL'), A.notMeasured);
  ok('fuse3d: an angle never seen is "not measured"', !A.s.kneeL && A.notMeasured.includes('kneeL'), A.notMeasured);
  ok("fuse3d: '', null and true are missing, never 0° or 1°", A.s.hipL.every((v, i) => i % 3 !== 0 || !fin(v)) && A.s.hipL.filter(fin).every(v => v === 50), A.s.hipL.slice(0, 10));
  ok('fuse3d: an empty array is missing, not 0°', A.s.hipR.slice(0, 30).every(v => !fin(v)), A.s.hipR.slice(0, 5));
  const B = fz.serverInput({ series: { t: [...t.map(x => x + 0.1), NaN, 'x'], kneeR: [...t.map(wave), 1, 2], valgusL: t.map(() => null) }, info: { trackedFraction: 1 } });
  ok('fuse3d: server frames without a usable time are dropped', B.t.length === n && B.t.every(fin) && B.s.kneeR.length === n, B.t.length);
  ok('fuse3d: a server angle with no values at all is left out', !B.s.valgusL);
  const f = fz.fuse(A, B, { keyIndex: 20, names: { kneeL: 'Knee bend, left', valgusL: 'Knee in/out, left' } });
  ok('fuse3d: the fused result has no value for the unmeasured angles', !f.angles.valgusL && !f.angles.kneeL, Object.keys(f.angles));
  ok('fuse3d: no NaN anywhere in a fused min, max or range', Object.values(f.angles).every(a => fin(a.min) && fin(a.max) && fin(a.range)));
  const f2 = fz.fuse(A, B, { keyIndex: 3 }); // frame 3: hipL is junk there, and the server has no hip
  ok('fuse3d: a key moment with no value is null, not NaN', Object.values(f2.angles).every(a => a.at === null || fin(a.at)) && f2.angles.hipL.at === null, f2.angles.hipL.at);
  const rep = fz.fusedReport(f, { order: ['kneeL', 'kneeR', 'valgusL', 'hipL'] });
  ok('fuse3d: the report names what stayed "not measured"', rep.notMeasured.includes('Knee bend, left') && rep.notMeasured.includes('Knee in/out, left'), rep.notMeasured);
  ok('fuse3d: no report row carries a missing number', rep.rows.every(r => fin(r.min) && fin(r.max)), rep.rows);
  ok('fuse3d: no left/right flag from an unmeasured knee', !rep.flags.some(x => /^Knee bend:/.test(x)), rep.flags);
  // A valid clip still fuses as before.
  const good = fz.instantInput({ engine: 'camera2d', t, series: t.map(x => ({ kneeL: wave(x), kneeR: wave(x) })) });
  ok('fuse3d: a fully seen angle still fuses', fz.fuse(good, B, {}).angles.kneeR?.sources.length === 2);
}

/* ---------- 2. Performance Lab: manual review of a retake ---------- */
{
  const P = await import('../js/perflab.js');
  const CP = await import('../js/coach-perflab.js');
  const NOW = Date.parse('2026-12-13T10:00:00Z');
  const base = P.demoDb({}, NOW), src0 = base.tests.find(x => x.status === 'review');
  const retake = P.draftFor({ preset: 'squat', rows: [], sides: [], info: { trackedFraction: 0 } }, { now: NOW });
  ok('perflab: unusable rows give a retake draft', retake.retake === true && retake.findings.length === 0, retake);
  const T = { ...src0, id: 'retake-1', draft: retake, keyNumbers: [{ k: 'kneeL', label: 'Knee bend, left', v: 12 }] };
  const db = { ...base, tests: [...base.tests, T] };
  let refused = null; try { P.approve(db, P.LOCAL_COACH, 'retake-1', { now: NOW }); } catch (e) { refused = e; }
  ok('perflab: Approve & send still refuses a retake (default refusal kept)', refused && /retake or review the video yourself/.test(refused.message), refused?.message);
  const noTick = CP.manualDraft(retake, { reviewed: false, note: 'Watched it: depth looked fine, film side-on next time.' });
  ok('manual release: needs the "I watched the video" tick', noTick.errors?.some(x => /watched the video/.test(x)), noTick);
  const noNote = CP.manualDraft(retake, { reviewed: true, note: '  ok ' });
  ok('manual release: needs a short note', noNote.errors?.some(x => /short note/.test(x)), noNote);
  const banned = CP.manualDraft(retake, { reviewed: true, note: 'This will prevent knee pain for good.' });
  ok('manual release: medical wording is refused', banned.errors?.some(x => /Rephrase/.test(x)), banned);
  const notRetake = CP.manualDraft(src0.draft, { reviewed: true, note: 'Watched it: depth looked fine, film side-on next time.' });
  ok('manual release: only for a retake', notRetake.errors?.length > 0, notRetake);
  const note = 'Watched it: depth looked fine, film side-on next time.';
  let failed = null; try { CP.manualRelease(db, P.LOCAL_COACH, 'retake-1', { reviewed: false, note, now: NOW }); } catch (e) { failed = e; }
  ok('manual release: refused without the tick, nothing released', failed && !db.releases.some(r => r.testId === 'retake-1'));
  const out = CP.manualRelease(db, P.LOCAL_COACH, 'retake-1', { reviewed: true, note, now: NOW });
  const t2 = out.tests.find(x => x.id === 'retake-1'), rel = out.releases.find(r => r.testId === 'retake-1');
  ok('manual release: the test is released and marked "released after coach review"', t2.status === 'released' && t2.draft.manualReview?.label === CP.MANUAL_LABEL && t2.draft.manualReview.reviewedVideo === true && t2.draft.manualReview.note === note, t2.draft);
  ok('manual release: the athlete gets the coach note only', rel.findings.length === 1 && rel.findings[0].text === note && rel.findings[0].drills.length === 0, rel.findings);
  ok('manual release: no automatic key numbers (headline) from the unusable rows', rel.keyNumbers.length === 0 && t2.keyNumbers.length === 0, rel.keyNumbers);
  ok('manual release: the athlete\'s version is marked too', rel.manualReview?.label === CP.MANUAL_LABEL);
  ok('manual release: no retake flag left on the released draft (so nothing reads it as auto)', !t2.draft.retake && t2.draft.findings[0].rule === 'coach:manual');
  ok('manual release: not counted in the athlete\'s progress', P.athleteProgress(P.athleteView(out, P.LOCAL_COACH).reports).every(p => p.rows.every(r => r.k)));
  const cs = src('coach-perflab.js');
  ok('coach screen: "Review and release manually" with the tick, the note and the button', /Review and release manually/.test(cs) && /id="pfManualReviewed"/.test(cs) && /id="pfManualNote"/.test(cs) && /id="pfManualRelease"/.test(cs));
  ok('coach screen: shown only for a retake draft', /\$\{d\.retake \? manualView\(d\) : ''\}/.test(cs));
  ok('coach screen: the cloud path also strips the key numbers', /st\.r\.approve\(manualTest\(t\), m\.draft, LIB\)/.test(cs));
}

/* ---------- 3 and 4. learn-ui: hold and "Forget what the app has learned" (with a tiny DOM stand-in) ---------- */
{
  const handlers = [], els = { '#learnCard': { innerHTML: '' }, '#lifeCard': { innerHTML: '' } };
  globalThis.document = { addEventListener: (type, fn) => handlers.push([type, fn]), querySelector: s => els[s] || null };
  const PM = await import('../js/personal-model.js');
  const { dayKey } = await import('../js/load.js');
  const L = await import('../js/learn-ui.js');
  const today = dayKey(Date.now());
  ok('hold: today\'s live hold is read from the daily brain decision', L.holdToday({ hold: true, day: today }) === true && L.holdToday({ hold: false, day: today }) === false);
  ok('hold: yesterday\'s hold is not today\'s', L.holdToday({ hold: true, day: '2000-01-01' }) === false);
  ok('hold: no decision yet means no live hold', L.holdToday() === false);
  const M = PM.newModel(null), now = Date.now();
  for (let i = 40; i >= 1; i--) PM.observe(M, dayKey(now - i * 864e5), { sleep: i % 3 ? 7.5 : 5, energy: i % 3 ? 2 : 1 });
  const dk = dayKey(now);
  const S = { profile: { goal: 'strength' }, plan: { days: [{ day: 1 }, { day: 3 }] }, sessions: [], pmodel: M,
    dayBrain: { days: { [dk]: { set: { intensity: 'rest' }, ill: true } } } };
  let saved = 0, toast = '';
  L.initLearn({ S, persist: () => saved++, names: () => ({}), faultLabels: () => ({}), areaOf: () => null, toast: t => (toast = t) });
  L.renderLearn();
  const html1 = els['#learnCard'].innerHTML;
  ok('hold: the weekly review says rest first', /Rest and recovery come first/.test(html1), html1.slice(0, 300));
  ok('hold: "Try this for me" is hidden while a hold is on', !/id="tryThis"/.test(html1));
  delete S.dayBrain; L.renderLearn();
  ok('no hold: "Try this for me" is offered again', /id="tryThis"/.test(els['#learnCard'].innerHTML));
  const ls = src('learn-ui.js');
  ok('hold: weekHTML passes today\'s hold into weekReview', /planned: \(S\.plan\?\.days \|\| \[\]\)\.length, hold: holdToday\(\)/.test(ls));

  const click = v => { const target = { closest: sel => (sel === '[data-pmforget]' ? { dataset: { pmforget: v } } : null) }; for (const [type, fn] of handlers) if (type === 'click') fn({ target }); };
  const html2 = els['#learnCard'].innerHTML;
  ok('forget: the button is on "What I\'ve learned about you"', /What I've learned about you/.test(html2) && /data-pmforget="ask">Forget what the app has learned</.test(html2), html2.slice(-400));
  const before = Object.keys(M.rows).length, s0 = saved;
  click('ask');
  ok('forget: first tap asks to confirm, nothing wiped yet', /id="pmForgetConfirm"/.test(els['#learnCard'].innerHTML) && Object.keys(S.pmodel.rows).length === before && saved === s0);
  click('no');
  ok('forget: Cancel keeps everything', !/id="pmForgetConfirm"/.test(els['#learnCard'].innerHTML) && Object.keys(S.pmodel.rows).length === before && !S.pmodel.forgotOn);
  click('ask'); click('yes');
  ok('forget: confirmed, everything learned is wiped', Object.keys(S.pmodel.rows).length === 0 && !(S.pmodel.decisions || []).length);
  ok('forget: forgotOn is today, so older logs are never read again', S.pmodel.forgotOn === today, S.pmodel.forgotOn);
  ok('forget: saved on the phone and told', saved > s0 && /Forgotten/.test(toast), toast);
  ok('forget: the screen says it was forgotten', /id="pmForgotOn"/.test(els['#learnCard'].innerHTML) && !/id="pmForgetConfirm"/.test(els['#learnCard'].innerHTML));
  ok('forget: no banned words on the screen', !/unlock|elevate|revolution|game-changer|diagnos|cure|treat/i.test(els['#learnCard'].innerHTML));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
