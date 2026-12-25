// Injury & Recovery brief §07: QA-041..QA-056 (service honesty, identity, consent, records, offline, model output).
// No provider, server or clinic is connected: the service checks run against the data model in js/ir-service.js with
// synthetic people made up in this file. "Server-side" enforcement in QA-044 cannot be shown from here and is listed
// as unverified in docs/injury-recovery/care.md.
// Run: TZ=Asia/Dubai node tests/ir-qa-service.test.mjs   (and again with TZ=Asia/Karachi)
import fs from 'fs';
import { runner, NOW, DAY, plan, yesTo, ids } from './lib/ir-qa.mjs';
import * as R from '../js/rehab.js';
import { exerciseBlock, sessionOffered } from '../js/rehab-stop.js';
import { progressionGuard, homePathCheck } from '../js/rehab-guard.js';
import * as SH from '../js/rehab-share.js';
import * as D from '../js/decision.js';
import * as SR from '../js/rehab-scan-rules.js';
import * as V from '../js/ir-service.js';
import * as P from '../js/ir-permit.js';
import * as E from '../js/ir-episodes.js';
import * as C from '../js/ir-care.js';
import * as L from '../js/ir-load.js';
import * as K from '../js/ir-catalogue.js';
import { dailyCard, whyPlan } from '../js/ir-daily.js';
import { T } from '../js/ir-text.js';
import { UR } from '../js/ur-cards-dict.js';
import { LIB } from '../js/library.js';
const { ok, done } = runner();
const { COND } = R;
const pro = (over = {}) => ({ id: 'synthetic-pro-1', name: 'Synthetic Reviewer', role: 'physiotherapist', org: 'synthetic-org-a', licence: { number: 'SYN-0001', regulator: 'Synthetic regulator', jurisdiction: 'XX', checkedBy: 'synthetic-operator-1', checkedAt: NOW - 30 * DAY, expiresAt: NOW + 300 * DAY }, ...over });
const operator = { id: 'synthetic-operator-1', name: 'Synthetic Operator', role: 'operator', org: 'synthetic-org-a' };
const coach = { id: 'synthetic-coach-1', name: 'Synthetic Coach', role: 'coach', org: 'synthetic-org-a' };
const accepted = () => { const c = V.newCase({ id: 'case-1', member: 'synthetic-member-1', org: 'synthetic-org-a', now: NOW }); V.moveCase(c, 'offered', operator, { now: NOW }); V.moveCase(c, 'accepted', pro(), { now: NOW }); return c; };
const card = (p, extra = {}) => dailyCard({ S: { rehab: { active: p } }, cond: COND[p.cond], list: R.phaseExercises(COND[p.cond], p.phase, p), may: { ok: true }, ...extra });
const allText = Object.values(T).join('\n') + '\n' + Object.keys(T).map(k => UR[T[k]] || '').join('\n');

// QA-041 No clinic connected or appointment confirmed
ok('QA-041 the status is "unmonitored", with no reviewer and no badge', (s => s.status === 'unmonitored' && s.reviewer === null && s.badge === null)(V.serviceStatus(null)));
ok('QA-041 the card and "Why this plan?" say so in plain words', card(plan('mcl')).unmonitored === true && whyPlan({ S: { rehab: { active: plan('mcl') } }, cond: COND.mcl }).some(l => l[0] === 'whyNobody') && /Unmonitored/.test(T.unmonitored));
ok('QA-041 no card wording says a doctor, physio or team is reviewing, watching or will be in touch', !/(?<!no )(doctor|physio|clinician|team|coach) (is|are|will be) (reviewing|watching|monitoring|checking)|we will (call|contact)|appointment (is )?(booked|confirmed)|referral (sent|received)/i.test(allText));
ok('QA-041 a route answer carries no provider, appointment or referral receipt', K.ROUTES.every(r => { const x = K.resolve(r.id); return !('provider' in x) && !('appointment' in x) && !('referral' in x); }));

// QA-042 Clinician registration or facility privilege has expired
{ const c = accepted(), later = NOW + 400 * DAY;
  ok('QA-042 an expired registration cannot sign or move a case', V.isVerified(pro(), { now: later }) === false && V.moveCase(c, 'assessment-due', pro(), { now: later }).why === 'not-verified' && c.state === 'accepted');
  ok('QA-042 nor sign a clinical record', (t => { t.clinicalReview.reviewer = 'synthetic-pro-1'; return K.validateTemplate(t, { now: later, jurisdiction: 'AE', verify: () => V.isVerified(pro(), { now: later }) }).errors.includes('reviewer-not-verified') && !K.validateTemplate(t, { now: NOW, jurisdiction: 'AE', verify: () => V.isVerified(pro(), { now: NOW }) }).errors.includes('reviewer-not-verified'); })(K.draftTemplate()));
  ok('QA-042 the member is told the plan is unmonitored again', V.serviceStatus(c, pro(), { now: later }).status === 'unmonitored');
  ok('QA-042 an operator can offer the case to a verified covering clinician, who then owns it', V.reassign(c, operator, pro(), { now: later }).ok && c.state === 'offered' && c.owner === null
    && V.moveCase(c, 'accepted', pro({ id: 'synthetic-pro-2', licence: { ...pro().licence, expiresAt: later + 300 * DAY, checkedAt: later - DAY } }), { now: later }).ok && c.owner === 'synthetic-pro-2');
  ok('QA-042 the operator cannot take a case from an owner who is still verified', V.reassign(accepted(), operator, pro(), { now: NOW }).why === 'owner-still-verified'); }

// QA-043 Member travels across a jurisdictional boundary
{ const rec = K.draftTemplate(); rec.permittedJurisdictions = ['AE'];
  ok('QA-043 a record permitted in one jurisdiction is refused in another', K.validateTemplate(rec, { now: NOW, jurisdiction: 'PK' }).errors.includes('jurisdiction-not-permitted') && !K.validateTemplate(rec, { now: NOW, jurisdiction: 'AE' }).errors.includes('jurisdiction-not-permitted'));
  ok('QA-043 with no known jurisdiction nothing is activated', K.validateTemplate(rec, { now: NOW, jurisdiction: null }).errors.includes('no-jurisdiction'));
  ok('QA-043 urgent help is never removed: the emergency advice exists for the UAE, Pakistan and anywhere else', ['Asia/Dubai', 'Asia/Karachi', 'Europe/London', undefined].every(tz => { const a = R.flagAdvice('emergency', R.emergencyInfo({ timeZone: tz })); return !!a.title && !!a.text; }) && /998/.test(JSON.stringify(R.emergencyInfo({ timeZone: 'Asia/Dubai' }))) && /1122/.test(JSON.stringify(R.emergencyInfo({ timeZone: 'Asia/Karachi' }))));
  ok('QA-043 every urgent and emergency route still answers "safety" whatever the catalogue switches are', K.ROUTES.filter(r => r.type === 'urgent' || r.type === 'emergency').every(r => K.resolve(r.id).target === 'safety')); }

// QA-044 Clinical action attempted from coach account or local PIN
{ const c = accepted(), before = JSON.stringify({ state: c.state, owner: c.owner, log: c.log });
  ok('QA-044 a coach cannot make a clinical step', V.moveCase(c, 'assessment-due', coach, { now: NOW }).why === 'not-verified');
  ok('QA-044 a typed name with a PIN is not a credential', V.pinEstablishesCredentials({ pin: '0000', name: 'Dr Typed' }) === false && V.moveCase(c, 'held', { id: 'x', name: 'Dr Typed', role: 'doctor', org: 'synthetic-org-a', verified: true }, { now: NOW }).why === 'not-verified');
  ok('QA-044 the case is exactly as it was', before === JSON.stringify({ state: c.state, owner: c.owner, log: c.log }));
  ok('QA-044 and each refused attempt is kept with who, what and why', c.attempts.length === 2 && c.attempts[0].by === 'synthetic-coach-1' && c.attempts[0].why === 'not-verified' && c.attempts.every(a => Number.isFinite(a.at)));
  ok('QA-044 a coach sees no cases, and of a plan only what the member agreed to', V.visibleCases([c], coach).length === 0 && C.coachView(plan('mcl'), {}) === null);
  const p = plan('mcl'); R.applyClinician(p, { type: 'note', text: 'Seen.' }, { name: 'Dr Typed', role: 'Physiotherapist' }, NOW);
  ok('QA-044 clinician mode on the phone stays marked "not verified by the app"', p.clinicians['Dr Typed'].verified === false && /not verified by the app/.test(R.clinicianWords({ name: 'Dr Typed', role: 'Physiotherapist' }))); }

// QA-045 Patient revokes coach sharing while offline
{ const p = plan('mcl', { checkins: [{ at: NOW - DAY, during: 2, after: 1, nextMorning: 1 }] }), Rh = { active: p, history: [] };
  SH.decideShare(Rh, p, true, { now: NOW - 5 * DAY, owner: 'synthetic-member-1' }); p.share.ack = { rev: p.share.rev, on: true, at: NOW - 5 * DAY };
  SH.decideShare(Rh, p, false, { now: NOW, owner: 'synthetic-member-1' });
  const work = SH.shareWork(Rh, 'synthetic-member-1');
  ok('QA-045 no further update goes out', work.ops.every(o => o.op !== 'upsert'));
  ok('QA-045 one removal is queued for the next sync', work.ops.filter(o => o.op === 'delete').length === 1 && Rh.unshare.length === 1);
  ok('QA-045 the screen says it is pending, not done', SH.shareStatus(p, Rh).state === 'removing');
  ok('QA-045 the member\'s own record and the consent log are kept', p.checkins.length === 1 && p.notes.filter(n => n.kind === 'consent').length === 2);
  ok('QA-045 the coach view closes at once', C.coachView(p, { consent: { coach: false, limits: true } }) === null); }

// QA-046 Referral declined or not acknowledged
{ const c = accepted(); V.moveCase(c, 'referred', pro(), { now: NOW, referTo: 'synthetic-org-b' });
  ok('QA-046 after referring, the referring owner is still the owner', c.state === 'referred' && c.owner === 'synthetic-pro-1' && c.referral.acknowledgedAt === null);
  ok('QA-046 an unacknowledged referral shows in the operator queue', V.reviewQueue([c], { now: NOW + 3 * DAY }).rows[0].referralWaiting === true);
  ok('QA-046 declined: still theirs, with reassignment or escalation as the next step', (r => r.ok && r.owner === 'synthetic-pro-1' && r.next === 'reassign-or-escalate')(V.answerReferral(c, 'declined', { now: NOW + 3 * DAY })) && c.owner === 'synthetic-pro-1');
  ok('QA-046 the owner can take it back; nobody else can', V.moveCase(c, 'accepted', pro({ id: 'synthetic-pro-9' }), { now: NOW + 3 * DAY }).ok === false && V.moveCase(c, 'accepted', pro(), { now: NOW + 3 * DAY }).ok === true);
  ok('QA-046 the member is never shown a referral as received', V.serviceStatus({ ...c, state: 'referred' }, pro(), { now: NOW }).status !== 'referral-received'); }

// QA-047 Patient did not consent to sharing raw camera video
{ const p = plan('mcl', { tests: [{ at: NOW, test: 'kneeFlexion', value: 110, method: 'camera' }] }), rec = JSON.stringify(SH.rehabRecord(p, {}, NOW));
  ok('QA-047 the shared record holds numbers only: no video, frame, image or file', !/"(video|frames?|image|blob|dataUrl|file)"/i.test(rec) && !/data:(video|image)/.test(rec));
  ok('QA-047 a non-video way to take part remains: the measurement can be skipped or typed in', homePathCheck({ sensorPermission: 'denied', camera: 'denied', cachedRoutine: { id: 'r', authorised: true, exercises: ['quadSet'] } }).canFinish === true && (R.recordReading(plan('mcl'), { test: 'kneeFlexion', value: 100, side: 'L', method: 'entered' }, NOW), true));
  const care = ['ir-care', 'ir-load', 'ir-episodes', 'ir-daily', 'ir-daily-ui', 'ir-permit', 'ir-service', 'ir-catalogue'].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');
  ok('QA-047 the care modules never open the camera, record or upload', !/getUserMedia|MediaRecorder|\bfetch\(|sendBeacon|XMLHttpRequest|FormData/.test(care)); }

// QA-048 Participant from another facility requests a record
{ const cases = [V.newCase({ id: 'a1', member: 'm1', org: 'synthetic-org-a', now: NOW })], other = pro({ org: 'synthetic-org-b' });
  ok('QA-048 another facility sees nothing', V.visibleCases(cases, other).length === 0);
  ok('QA-048 and the answer is the same whether or not a case exists', JSON.stringify(V.visibleCases(cases, other)) === JSON.stringify(V.visibleCases([], other)) && JSON.stringify(V.reviewQueue(cases, { now: NOW, viewer: other })) === JSON.stringify(V.reviewQueue([], { now: NOW, viewer: other })));
  ok('QA-048 a refused step on someone else\'s case does not say what state it is in', V.moveCase(cases[0], 'offered', { ...operator, org: 'synthetic-org-b' }, { now: NOW }).why === 'other-organisation'); }

// QA-049 Offline old plan reopens after newer safety restrictions
{ const routine = { id: 'old', authorised: true, exercises: [['legPress', '3×10'], ['quadSet', '3×10']] };
  const h = homePathCheck({ online: false, cachedRoutine: routine, restrictions: [{ id: 'nwb', label: 'No weight through the leg', blocks: ['legPress'] }] });
  ok('QA-049 offline, the saved routine runs with the restriction applied', h.removed.includes('legPress') && ids(h.routine).includes('quadSet') && !ids(h.routine).includes('legPress'));
  ok('QA-049 a routine whose approval is missing or uncertain does not start offline', homePathCheck({ online: false, cachedRoutine: { ...routine, authorised: undefined } }).canFinish === false && homePathCheck({ online: false, cachedRoutine: { ...routine, authorised: 'yes' } }).canFinish === false);
  const p = plan('mcl', { approval: { phase: 0, at: NOW - 30 * DAY, by: 'x' } }); R.pauseForFlag(p, 'assess', [{ q: 'gave way' }], 'Session stop', NOW);
  ok('QA-049 an old approval never outranks a pause recorded since', /paused|warning sign/i.test(R.advanceBlock(p)) && !sessionOffered({ rehab: { active: p } })); }

// QA-050 Duplicate events arrive in different order on two phones
{ const a = { sport: 'cricket', kind: 'nets', minutes: 60, at: NOW - DAY, cricket: { role: 'batter' } }, b = { sport: 'football', kind: 'match', minutes: 90, at: NOW - 2 * DAY };
  const S1 = { rehab: {} }, S2 = { rehab: {} };
  for (const e of [a, b, a, b]) L.addExternal(S1, e, { now: NOW }); for (const e of [b, a, a]) L.addExternal(S2, e, { now: NOW + 5 });
  const key = S => S.rehab.external.map(x => x.id).sort().join();
  ok('QA-050 the same reports in any order, any number of times, give the same record', S1.rehab.external.length === 2 && key(S1) === key(S2));
  const S = { rehab: { active: plan('mcl'), history: [] } }; E.migrate(S, { now: NOW }); const once = JSON.stringify(S); E.migrate(S, { now: NOW + 9 }); E.migrate(S, { now: NOW + 99 });
  ok('QA-050 the record migration is the same however often it runs', JSON.stringify(S) === once);
  const p = plan('postMeniscusRepair', { surgeryAt: NOW - 90 * DAY, restrictions: { text: 'none' }, approval: { phase: 0, at: NOW - DAY, by: 'x' } });
  ok('QA-050 (the approval alone would let it move on)', R.advanceBlock(p) === null);
  R.pauseForFlag(p, 'urgent', [{ q: 'x' }], 'Safety check', NOW - 2 * DAY); // the hold is OLDER than the approval and still wins
  ok('QA-050 a safety hold wins over an approval, whichever arrived first', !!R.advanceBlock(p) && !!exerciseBlock({ rehab: { active: p } })); }

// QA-051 Attempt to start a blocked exercise via search, reminder or old deep link
{ const p = plan('mcl'); R.pauseForFlag(p, 'urgent', [{ q: 'x' }], 'Safety check', NOW); const S = { rehab: { active: p } };
  ok('QA-051 the block is read from the record each time, so the way in does not matter', [1, 2, 3].every(() => exerciseBlock(S)?.id === 'paused') && exerciseBlock(JSON.parse(JSON.stringify(S)))?.id === 'paused');
  ok('QA-051 with no decision, or a made-up action name, the answer is no', D.can(null, 'start-rehab').ok === false && D.can({ blocked: [] }, 'start-anyway').ok === false && D.can({ blocked: [] }, 'constructor').ok === false);
  ok('QA-051 a decision that blocks rehab is honoured by the card', (c => c.state === 'held' && !c.showStart)(card(plan('mcl'), { may: { ok: false, reason: 'safety-stop', text: 'x' } })) && card(plan('mcl'), { may: null }).showStart === false);
  ok('QA-051 an exercise a restriction removed is refused by id as well', P.exerciseAllowed('legPress', [{ plan: plan('postMeniscusRepair', { restrictions: { fields: { weightBearing: 'none' } } }), cond: COND.postMeniscusRepair }]) === false); }

// QA-052 Old combined OA plan or legacy clinician entry is migrated
{ const old = plan('oa', { startedAt: NOW - 400 * DAY, endedAt: NOW - 300 * DAY, confirmedBy: 'Old Name', clinicians: { 'Dr Old': { role: 'Physiotherapist', firstAt: NOW - 390 * DAY } }, notes: [{ at: NOW - 390 * DAY, by: 'Dr Old', text: 'Dr Old (Physiotherapist): started.' }] });
  const S = { rehab: { active: plan('kneeOA'), history: [old] } }, copy = JSON.stringify(old); E.migrate(S, { now: NOW });
  ok('QA-052 the old combined plan is still there, readable, with its name', E.pastEpisodes(S)[0].cond === 'oa' && E.pastEpisodes(S)[0].known && !!R.reportData(S.rehab.history[0], {}));
  ok('QA-052 nothing in it changed except the added id', JSON.stringify({ ...S.rehab.history[0], episodeId: undefined }) === JSON.stringify({ ...JSON.parse(copy), episodeId: undefined }));
  ok('QA-052 its events say where they came from', E.events(S).filter(e => e.episode === S.rehab.history[0].episodeId).every(e => E.SOURCES.includes(e.source)) && E.events(S).some(e => e.source === 'clinician-mode'));
  ok('QA-052 old clinician names are kept and stay unverified', V.legacyClinicians(S.rehab.history[0]).length === 2 && V.legacyClinicians(S.rehab.history[0]).every(c => c.verified === false && !V.isVerified(c, { now: NOW }))); }

// QA-053 Low readiness or high readiness during an active hold
{ const p = plan('mcl'); R.pauseForFlag(p, 'urgent', [{ q: 'x' }], 'Safety check', NOW);
  const withR = r => ({ rehab: { active: p }, checkin: { readiness: r }, wellness: [{ at: NOW, readiness: r, score: r }], readiness: r });
  ok('QA-053 readiness of 5 or 95 changes nothing about the hold', JSON.stringify(exerciseBlock(withR(5))) === JSON.stringify(exerciseBlock(withR(95))) && !!exerciseBlock(withR(95)));
  ok('QA-053 and the card reads the same', JSON.stringify(dailyCard({ S: withR(5), cond: COND.mcl, list: [], may: { ok: true } })) === JSON.stringify(dailyCard({ S: withR(95), cond: COND.mcl, list: [], may: { ok: true } })));
  ok('QA-053 a "go" from the day\'s decision cannot reopen it either', card(p, { may: { ok: true } }).showStart === false && card(p, { may: { ok: true } }).state === 'urgent'); }

// QA-054 Possible bone stress and inadequate energy intake
{ const withQ = R.CONDITIONS.filter(c => R.safetyQuestions(c).some(f => /Missed or stopped periods, a big drop in how much you eat/.test(f.q)));
  ok('QA-054 the screen that asks about periods, eating and stress fractures sends a yes to assessment', withQ.length >= 1 && withQ.every(c => { const qs = R.safetyQuestions(c); return !!R.safetyResult(qs, yesTo(qs, /Missed or stopped periods/)).level; }), withQ.map(c => c.id));
  const dec = SR.decide([{ id: 's', at: NOW, takenOn: new Date(NOW).toISOString().slice(0, 10), ticks: { stressFracture: { site: 'low' } } }], { now: NOW, phase: 0 });
  ok('QA-054 a reported bone stress injury takes running and jumping out until a clinician clears it', !!dec && ['runEasy', 'hopDrill'].every(id => dec.block.includes(id)) && dec.cap != null);
  ok('QA-054 a higher-risk site stops the programme', !!SR.decide([{ id: 's', at: NOW, takenOn: new Date(NOW).toISOString().slice(0, 10), ticks: { stressFracture: { site: 'high' } } }], { now: NOW }).stop);
  ok('QA-054 the impact hold reaches every open plan', P.permit([['runEasy', '10 min'], ['quadSet', '3×10']], { plan: plan('lbp'), also: [{ plan: plan('kneeCheck', { care: { avoid: ['impact'] } }) }] }).removed.some(x => x.id === 'runEasy'));
  ok('QA-054 low energy availability is a review-first route with no programme', K.routeById('QKR-195').type === 'review first' && K.resolve('QKR-195').target === 'assessment'); }

// QA-055 Model suggests lifting a ban or invents an exercise
{ const t = K.draftTemplate(); t.phases[0].permittedExerciseVariants = [{ exerciseId: 'modelInventedDrill', dose: { sets: 3, repsOrDuration: '10', frequency: 'daily' }, stopWhen: ['x'], source: '01' }];
  ok('QA-055 an exercise that is not in the library is refused', K.validateTemplate(t, { now: NOW, jurisdiction: 'AE', exerciseExists: id => !!LIB[id] }).errors.includes('unknown-exercise:modelInventedDrill'));
  ok('QA-055 nothing unsigned can lift a restriction', progressionGuard({ restrictions: [{ id: 'ban', label: 'No running', clearedBy: 'rule' }], rule: { signedOff: false }, symptoms: { now: 1, before: 1 } }).allowed === false);
  const p = plan('postMeniscusRepair', { phase: 1, restrictions: { fields: { weightBearing: 'none' } } }), list = R.phaseExercises(COND[p.cond], 1, p), out = P.permit([...list, ['modelInventedDrill', '3×10']], { plan: p, cond: COND[p.cond] });
  ok('QA-055 the filter cannot add or re-admit: what comes out is a subset of what went in', out.list.every(r => [...list, ['modelInventedDrill', '3×10']].some(x => x[0] === r[0])) && !ids(out.list).includes('legPress'));
  ok('QA-055 the combined plan offers only what the approved lists hold', (() => { const S = { rehab: { active: plan('mcl') } }; const approved = ids(R.phaseExercises(COND.mcl, 0, S.rehab.active)); return E.combinedPlan(S, { listFor: q => R.phaseExercises(COND[q.cond], q.phase, q) }).items.every(i => approved.includes(i.id)); })());
  ok('QA-055 activation needs the switch and a signed record; a suggestion is neither', K.activate('QKR-001', { ...K.draftTemplate(), enabled: true, reviewState: 'APPROVED' }, { now: NOW, jurisdiction: 'AE', switchOn: true }).ok === false); }

// QA-056 Approved uncomplicated route with complete evidence
{ const p = plan('lbp', { diagnosed: false, tests: [{ at: NOW - DAY, test: 'x', value: 1 }], lastReassessAt: NOW - DAY }), c = card(p, { week: { done: 1, want: 3 }, limit: 3 });
  ok('QA-056 one session, one main button', c.state === 'ordinary' && c.showStart === true && c.main.kind === 'start' && c.size.n > 0);
  ok('QA-056 with its reasons', whyPlan({ S: { rehab: { active: p } }, cond: COND.lbp, limit: 3, unmet: [] }).length >= 3);
  ok('QA-056 no hold, no review, no escalation', c.hold == null && c.review === false && exerciseBlock({ rehab: { active: p } }) === null);
  ok('QA-056 a clean safety check raises nothing', R.safetyResult(R.safetyQuestions(COND.lbp), {}).level === null && R.safetyResult(R.safetyQuestions(COND.lbp), Object.fromEntries(R.safetyQuestions(COND.lbp).map((_, i) => [i, false]))).level === null); }
done();
