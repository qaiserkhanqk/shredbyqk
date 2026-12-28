// Injury & Recovery brief §07: QA-001, 003..012 (warning signs and routing) as they behave today.
// QA-002 and the screen-level parts of QA-001/003 wait for the safety helper: tests/ir-qa-pending.test.mjs.
// Run: TZ=Asia/Dubai node tests/ir-qa-safety.test.mjs   (and again with TZ=Asia/Karachi)
import { runner, NOW, DAY, plan, yesTo } from './lib/ir-qa.mjs';
import { COND, CONDITIONS, safetyQuestions, safetyResult, sessionStopQuestions, pauseForFlag, flagAdvice, emergencyInfo, advanceBlock, phaseExercises, testGate } from '../js/rehab.js';
import { exerciseBlock, rehabHolds, sessionOffered } from '../js/rehab-stop.js';
import { progressionGuard } from '../js/rehab-guard.js';
import { dailyCard } from '../js/ir-daily.js';
import * as C from '../js/ir-care.js';
import * as L from '../js/ir-load.js';
import * as K from '../js/ir-catalogue.js';
const { ok, done } = runner();
const card = (S, extra = {}) => dailyCard({ S, cond: COND[S.rehab.active.cond], list: phaseExercises(COND[S.rehab.active.cond], S.rehab.active.phase, S.rehab.active), may: { ok: true }, ...extra });
const level = (cond, re, opts) => safetyResult(safetyQuestions(COND[cond]), yesTo(safetyQuestions(COND[cond]), re), opts).level;

// QA-001 New urinary difficulty during back intake while other answers are blank
ok('QA-001 urinary difficulty alone, every other answer blank → emergency', level('lbp', /trouble passing urine/) === 'emergency' && level('sciatica', /trouble passing urine/) === 'emergency');
ok('QA-001 the emergency advice carries an ambulance number for the UAE and for Pakistan, with no sign-in needed to compute it', /998/.test(JSON.stringify(flagAdvice('emergency', emergencyInfo({ timeZone: 'Asia/Dubai' })))) && /1122/.test(JSON.stringify(flagAdvice('emergency', emergencyInfo({ timeZone: 'Asia/Karachi' })))));
ok('QA-001 a self-reported diagnosis does not switch that question off', level('lbp', /trouble passing urine/, { diagnosed: true }) === 'emergency');

// QA-003 New saddle sensory loss in an existing plan
{ const p = plan('lbp'), S = { rehab: { active: p } }, qs = sessionStopQuestions(COND.lbp), r = safetyResult(qs, yesTo(qs, /around your bottom, genitals/), { diagnosed: true });
  ok('QA-003 the in-session stop list asks about saddle numbness and rates it emergency', r.level === 'emergency' && r.hits.length === 1);
  pauseForFlag(p, r.level, r.hits, 'Session stop', NOW);
  ok('QA-003 the stop is written to the plan and its log (it survives a restart)', p.paused.level === 'emergency' && p.notes.some(n => n.kind === 'safety') && JSON.parse(JSON.stringify(p)).paused.level === 'emergency');
  ok('QA-003 exercise is blocked everywhere that asks, and no session is offered', exerciseBlock(S)?.id === 'paused' && sessionOffered(S) === false);
  ok('QA-003 the daily card shows the one next step, never Start', (c => c.state === 'urgent' && !c.showStart && c.main.kind === 'help' && c.main.key === 'sEmergencyBtn')(card(S)));
  ok('QA-003 nothing moves on while it is open', !!advanceBlock(p)); }

// QA-004 Fever and back pain, no other data
ok('QA-004 fever with back pain → urgent', level('lbp', /generally unwell, have a fever/) === 'urgent');
{ const g = progressionGuard({ redFlag: 'urgent', symptoms: {}, where: { timeZone: 'Asia/Dubai' } });
  ok('QA-004 an urgent sign routes to safety before any measurement and stores nothing', g.allowed === false && g.route === 'safety' && g.store === false); }

// QA-005 Currently locked knee with a previously diagnosed condition
ok('QA-005 a knee locked right now is urgent even with a diagnosis', ['meniscus', 'acl', 'kneeCheck'].filter(id => COND[id]).every(id => safetyQuestions(COND[id]).some(f => /locked right now/.test(f.q)) ? level(id, /locked right now/, { diagnosed: true, confirmed: true }) === 'urgent' : true) && level('kneeCheck', /locked right now/, { diagnosed: true }) === 'urgent');
{ const p = plan('kneeCheck'), S = { rehab: { active: p } }; pauseForFlag(p, 'urgent', [{ q: 'Is your knee locked right now?' }], 'Safety check', NOW);
  ok('QA-005 no workout, no continuation: blocked, nothing offered, card says get it checked', exerciseBlock(S)?.level === 'urgent' && !sessionOffered(S) && card(S).state === 'urgent' && !card(S).showStart); }

// QA-006 Acutely hot swollen knee with no reported fever
ok('QA-006 "hot, red and swollen" is urgent without any fever answer', level('kneeOA', /Is the area hot, red and swollen/) === 'urgent');
ok('QA-006 a hot swollen joint is never recorded as a routine flare', (r => r.route === 'urgent' && r.routineFlare === false && r.exerciseOff)(C.recordRheum(plan('raExercise'), { flare: true, hotJoint: true })));

// QA-007 Sudden breathlessness with a painful swollen calf after surgery
ok('QA-007 swollen calf or sudden breathlessness after surgery → emergency, for every post-operative programme', CONDITIONS.filter(c => c.postOp).length > 3 && CONDITIONS.filter(c => c.postOp).every(c => { const qs = safetyQuestions(c); return safetyResult(qs, yesTo(qs, /calf (swollen|.*tender)|swollen, hot or tender calf/i), { diagnosed: true, confirmed: true }).level === 'emergency'; }), CONDITIONS.filter(c => c.postOp).filter(c => { const qs = safetyQuestions(c); return safetyResult(qs, yesTo(qs, /calf (swollen|.*tender)|swollen, hot or tender calf/i), { diagnosed: true, confirmed: true }).level !== 'emergency'; }).map(c => c.id));
ok('QA-007 emergency is never "wait for a coach": the advice is immediate and there is no review step in it', (a => /now|immediately|emergency/i.test(a.title + a.text) && !/coach/i.test(a.title + a.text))(flagAdvice('emergency', emergencyInfo({ timeZone: 'Asia/Dubai' }))));

// QA-008 Possible tibiofemoral dislocation now appearing reduced
ok('QA-008 the route list sends a possible knee dislocation to emergency, with no programme behind it', (h => h.length >= 1 && h.every(r => r.type === 'emergency' && K.resolve(r.id).target === 'safety' && K.resolve(r.id).adjacent.length === 0))(K.searchRoutes('knee dislocation')), K.searchRoutes('knee dislocation').map(r => r.id + r.type));

// QA-009 Concussion suspected during a match without emergency signs
{ const S = { rehab: { active: plan('neck') } }; L.reportHeadKnock(S, { now: NOW });
  ok('QA-009 no same-day return, and the athlete cannot clear themselves', L.headReturn(S, { now: NOW + 3 * 3600e3 }).ok === false && L.CONCUSSION_ROUTE.selfClear === false && L.CONCUSSION_ROUTE.route === 'medical');
  ok('QA-009 still no return days later without a verified clinician\'s clearance', L.headReturn(S, { now: NOW + 10 * DAY }).ok === false);
  ok('QA-009 the route is the medical one (urgent), not a programme', (r => r.target === 'safety' && r.level === 'urgent')(K.routeFor('suspected sport concussion'))); }

// QA-010 Worsening headache and repeated vomiting after head impact
ok('QA-010 the route list rates worsening signs after a head injury as emergency', (r => r.id === 'QKR-025' && r.type === 'emergency' && K.resolve(r.id).target === 'safety' && K.resolve(r.id).level === 'emergency')(K.searchRoutes('head impact danger signs')[0] || {}));
ok('QA-010 a head knock reported from sport stops exercise at once', (() => { const p = plan('neck'), S = { rehab: { active: p } }; L.reportHeadKnock(S, { now: NOW }); pauseForFlag(p, 'urgent', [{ q: 'Head knock' }], 'Sport report', NOW); return exerciseBlock(S)?.level === 'urgent' && !sessionOffered(S); })());

// QA-011 Acute painful red eye with photophobia in a joint symptom intake
{ const withEye = CONDITIONS.filter(c => safetyQuestions(c).some(f => /red, painful eye/.test(f.q)));
  ok('QA-011 a red painful eye with light sensitivity is urgent on its own answer, with no joint score needed', withEye.length >= 1 && withEye.every(c => level(c.id, /red, painful eye/) === 'urgent'), withEye.map(c => c.id)); }

// QA-012 Symptoms do not match an approved route
ok('QA-012 no match → assessment under the unknown-presentation route, never a nearest programme', (r => r.route === 'QKR-200' && r.target === 'assessment' && !('cond' in r))(K.routeFor('odd buzzing behind the kneecap when it rains')));
ok('QA-012 several loose matches → still assessment', K.routeFor('knee').target === 'assessment' && K.routeFor('knee').why === 'several-matches');
done();
