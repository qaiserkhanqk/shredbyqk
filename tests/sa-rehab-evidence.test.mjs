// Safety and activation brief (27 Dec 2026), phase 1: finishing a rehab programme only on current evidence of THIS
// episode, and the six cases left open in tests/ir-qa-pending.test.mjs. Synthetic people only.
// Run: TZ=Asia/Dubai node tests/sa-rehab-evidence.test.mjs   (also Asia/Karachi, UTC, America/New_York)
import { runner, NOW, DAY, plan, yesTo, ids } from './lib/ir-qa.mjs';
import * as R from '../js/rehab.js';
import * as I from '../js/ir-safety.js';
import * as SR from '../js/rehab-scan-rules.js';
import { migrateScanHolds } from '../js/rehab-limits.js';
const { ok, done } = runner();
const { COND } = R, H = 3600e3;
const allNo = c => [Object.fromEntries(R.dischargeQuestions(c).map((_, i) => [i, false])), Object.fromEntries(R.DISCHARGE_ITEMS.map(x => [x.id, false]))];
const green = [3, 2, 1].map(d => ({ at: NOW - d * DAY, during: 1, after: 1, nextMorning: 0 }));
const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const lastOf = c => c.phases.length - 1;
const strengthRows = (c, ph, over = {}) => [...new Set(c.phases[ph].criteria.filter(k => k.type === 'strength').flatMap(k => [].concat(k.test)))].map(t => ({ at: NOW - DAY, test: t, L: 20, R: 20, ...over }));
const base = (over = {}) => { const c = COND.ankleSprain, ph = lastOf(c); return plan('ankleSprain', { startedAt: NOW - 80 * DAY, phase: ph, phaseStartedAt: NOW - 60 * DAY, checkins: green, strength: strengthRows(c, ph), finishApproval: { phase: ph, at: NOW - H, by: 'Synthetic physio' }, ...over }); };
const finish = (p, now = NOW) => R.dischargeResult(COND[p.cond], p, ...allNo(COND[p.cond]), now);
const PS = (d, over = {}) => ({ at: NOW - d * DAY, score: 10, ...over });

// ---------- 1A: which activity score may count ----------
ok('1A no score: not finished', finish(base()).status === 'blocked');
ok('1A a score from 150 days ago (before the episode): not finished', finish(base({ psfs: [PS(150)] })).status === 'blocked', finish(base({ psfs: [PS(150)] })));
ok('1A a score from yesterday: finished', finish(base({ psfs: [PS(1)] })).status === 'discharged', finish(base({ psfs: [PS(1)] })));
ok('1A the summary uses the current score, whatever the order of the list', finish(base({ psfs: [PS(1, { score: 8 }), PS(150)] })).summary?.psfs === 8);
for (const [n, over] of [['deleted', { deleted: true }], ['deleted (time stamp)', { deletedAt: NOW }], ['deleted (status)', { status: 'deleted' }], ['superseded', { superseded: true }], ['superseded (status)', { status: 'superseded' }], ['a draft', { draft: true }], ['invalid', { invalid: true }], ['unconfirmed', { status: 'pending' }], ['demo', { demo: true }], ['from another injury', { episode: 'ep_1_kneeOA' }], ['from another member', { member: 'someone-else' }], ['dated in the future', { at: NOW + 2 * DAY }], ['with no date', { at: undefined }], ['not a number', { score: null }]])
  ok(`1A a score that is ${n} does not count`, finish(base({ ownerUid: 'me', psfs: [PS(1, over)] })).status === 'blocked', finish(base({ psfs: [PS(1, over)] })));
ok('1A the same episode tag counts (both forms the app writes)', ['ep_' + (NOW - 80 * DAY) + '_ankleSprain', 'ep:' + (NOW - 80 * DAY)].every(episode => finish(base({ psfs: [PS(1, { episode })] })).status === 'discharged'));
ok('1A a corrected record replaces the first one: only the latest version counts', finish(base({ psfs: [{ id: 'a', at: NOW - DAY, score: 10, updatedAt: NOW - DAY }, { id: 'a', at: NOW - DAY, score: 4, updatedAt: NOW - H }] })).summary?.psfs === 4);
ok('1A a record deleted later stays deleted when the old copy syncs again', finish(base({ psfs: [{ id: 'a', at: NOW - DAY, deleted: true, updatedAt: NOW - H }, { id: 'a', at: NOW - DAY, score: 10, updatedAt: NOW - DAY }] })).status === 'blocked');
ok('1A finishing uses a rating from the last 6 weeks [J, for review]', finish(base({ psfs: [PS(50)] })).status === 'blocked' && finish(base({ psfs: [PS(41)] })).status === 'discharged');
ok('1A history is kept: nothing is removed from the plan', (() => { const p = base({ psfs: [PS(150), PS(1)] }), b = JSON.stringify(p); finish(p); return JSON.stringify(p) === b; })());

// The same rule for strength, movement and self-checks
const it = (c, ph, p, re) => R.evaluatePhase(COND[c], ph, p, NOW).items.find(i => re.test(i.label));
ok('1A old strength (before the episode) does not count', finish(base({ psfs: [PS(1)], strength: strengthRows(COND.ankleSprain, lastOf(COND.ankleSprain), { at: NOW - 150 * DAY }) })).status === 'blocked');
ok('1A an old strength record that syncs in late does not replace the current one', (() => { const ph = lastOf(COND.ankleSprain), good = strengthRows(COND.ankleSprain, ph), late = strengthRows(COND.ankleSprain, ph, { at: NOW - 30 * DAY, L: 5 }); return finish(base({ psfs: [PS(1)], strength: [...good, ...late] })).status === 'discharged'; })());
ok('1A and a newer poor result listed first still decides', (() => { const ph = lastOf(COND.ankleSprain), poor = strengthRows(COND.ankleSprain, ph, { at: NOW - H, L: 5 }), old = strengthRows(COND.ankleSprain, ph, { at: NOW - 3 * DAY }); return finish(base({ psfs: [PS(1)], strength: [...poor, ...old] })).status === 'blocked'; })());
ok('1A shuffled activity scores give the same answer', (() => { const a = [PS(20, { score: 3 }), PS(9, { score: 6 }), PS(1, { score: 9 })]; return [[0, 1, 2], [2, 1, 0], [1, 2, 0]].every(o => finish(base({ psfs: o.map(i => a[i]) })).summary?.psfs === 9); })());
{ const ph = COND.mcl.phases.findIndex(x => x.criteria.some(k => k.type === 'psfs')), P = o => plan('mcl', { phase: ph, ...o });
  ok('QA-024 a score from before the episode leaves the phase check unmet', it('mcl', ph, P({ psfs: [PS(150)] }), /Daily activities/).met === false);
  ok('QA-024 a restarted programme does not inherit the first run\'s score', it('mcl', ph, P({ startedAt: NOW - 5 * DAY, phaseStartedAt: NOW - 5 * DAY, psfs: [PS(6)] }), /Daily activities/).met === false);
  ok('QA-024 a current score meets it', it('mcl', ph, P({ psfs: [PS(1)] }), /Daily activities/).met === true); }
{ // the starting tests are taken just before the plan is made: they belong to it
  const c = Object.values(COND).find(x => x.phases.some((f, i) => i < x.phases.length - 1 && f.criteria.some(k => k.type === 'test' && k.op === '>=' && !k.sensorOnly && k.test !== 'ankleDorsiflexion'))), ph = c.phases.findIndex(f => f.criteria.some(k => k.type === 'test' && k.op === '>=' && !k.sensorOnly && k.test !== 'ankleDorsiflexion')), k = c.phases[ph].criteria.find(x => x.type === 'test' && x.op === '>=');
  const p = (at, o = {}) => plan(c.id, { phase: ph, tests: [{ at, test: k.test, side: 'L', value: k.v + 5 }], ...o }), met = q => R.evaluatePhase(c, ph, q, NOW).items.find(i => i.label === k.label).met;
  ok('1A a starting test taken 10 minutes before the plan was made counts', met(p(NOW - 20 * DAY - 10 * 60e3)) === true);
  ok('1A a starting test from two days before counts only when the plan says its evidence starts there', met(p(NOW - 22 * DAY)) === false && met(p(NOW - 22 * DAY, { evidenceFrom: NOW - 22 * DAY })) === true);
  ok('1A a result for the other side does not count', R.evaluatePhase(c, ph, plan(c.id, { phase: ph, tests: [{ at: NOW - DAY, test: k.test, side: 'R', value: k.v + 5 }] }), NOW).items.find(i => i.label === k.label).met === false);
  ok('1A changing the injured side asks for that side\'s own result', met({ ...p(NOW - DAY), injured: 'R' }) === false);
  ok('1A a clinician moving the plan to another body area starts its evidence again', (() => { const other = c.area === 'Shoulder' ? 'kneeOA' : 'cuffTendinopathy', to = COND[other] ? other : Object.values(COND).find(x => x.area !== c.area && !x.general && x.phases.length > 1).id; const q = p(NOW - DAY); R.applyClinician(q, { type: 'diagnose', cond: to }, { name: 'Synthetic physio', role: 'physio' }, NOW); return q.evidenceFrom === NOW && q.tests.length === 1; })()); }

// ---------- 1A: paused, unanswered, wrong phase ----------
const good = () => base({ psfs: [PS(1)] });
ok('a paused programme is not finished by a direct call', R.dischargeResult(COND.ankleSprain, { ...good(), paused: { reason: 'synthetic' } }, ...allNo(COND.ankleSprain), NOW).status === 'blocked');
{ const [f, i] = allNo(COND.ankleSprain); let bad = 0; for (const k of Object.keys(f)) { const g = { ...f }; delete g[k]; if (R.dischargeResult(COND.ankleSprain, good(), g, i, NOW).status === 'discharged') bad++; } for (const k of Object.keys(i)) { const g = { ...i }; delete g[k]; if (R.dischargeResult(COND.ankleSprain, good(), f, g, NOW).status === 'discharged') bad++; }
  ok('any one unanswered question stops the finish', bad === 0, `${bad} let it through`); }

// ---------- 1B, QA-029: equal but weak ----------
const LOPSIDED = Object.values(COND).filter(c => { const k = c.phases[lastOf(c)].criteria.filter(x => !x.advisory); return k.some(x => x.type === 'strength' || x.type === 'lsi') && !k.some(x => ['psfs', 'count', 'clinician', 'kneeTest'].includes(x.type) || (x.type === 'test')); });
ok('QA-029 the programmes this touches are the three found in the review', LOPSIDED.map(c => c.id).sort().join() === 'ankleSprain,cai,wristSprain', LOPSIDED.map(c => c.id));
for (const c of LOPSIDED) {
  const ph = lastOf(c), weak = over => plan(c.id, { startedAt: NOW - 300 * DAY, phase: ph, phaseStartedAt: NOW - 200 * DAY, checkins: green, psfs: [PS(1)], strength: strengthRows(c, ph, { L: 1, R: 1 }), tests: c.phases[ph].criteria.filter(k => k.type === 'lsi').map(k => ({ at: NOW - DAY, test: k.test, L: 1, R: 1, method: 'sensor' })), ...over });
  const e = R.evaluatePhase(c, ph, weak(), NOW), r = e.items.find(i => i.reviewNeeded);
  ok(`QA-029 ${c.id}: equal weak sides do not finish the last phase, and say who decides`, !e.allMet && r && !r.met && /physio/i.test(r.label), e.items.map(i => [i.label, i.met]));
  ok(`QA-029 ${c.id}: a clinician's approval in Clinician mode settles it`, R.evaluatePhase(c, ph, weak({ finishApproval: { phase: ph, at: NOW, by: 'Synthetic physio' } }), NOW).items.find(i => i.reviewNeeded).met === true);
  ok(`QA-029 ${c.id}: approval for another phase, or with no name, does not`, [{ phase: ph - 1, at: NOW, by: 'X' }, { phase: ph, at: NOW }].every(finishApproval => !R.evaluatePhase(c, ph, weak({ finishApproval }), NOW).allMet));
  ok(`QA-029 ${c.id}: earlier phases have no new step`, c.phases.every((_, i) => i === ph || !R.evaluatePhase(c, i, weak({ phase: i }), NOW).items.some(x => x.reviewNeeded)));
}
ok('QA-029 a programme with its own function check has no extra step', !R.evaluatePhase(COND.mcl, lastOf(COND.mcl), plan('mcl', { phase: lastOf(COND.mcl) }), NOW).items.some(i => i.reviewNeeded));

// ---------- 1C, QA-025: during, after and next morning are three answers ----------
const painOf = (checkins, o = {}) => { const e = R.evaluatePhase(COND.mcl, 0, plan('mcl', { phaseStartedAt: NOW - 20 * DAY, checkins, ...o }), NOW); return { ...e.items.find(i => /^Pain/.test(i.label)), open: e.items.find(i => i.red), all: e.allMet }; };
const day = (d, during, after, nextMorning, o = {}) => ({ at: NOW - d * DAY, during, after, nextMorning, ...o });
ok('QA-025 low pain on all three answers: met', painOf(green).met === true);
{ const x = painOf([day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 9, 0)]); ok('QA-025 9/10 after the session: the pain check is not met, says "after", and the hold stays', !x.met && /after/i.test(x.detail) && !!x.open, x); }
{ const x = painOf([day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 1, 8)]); ok('QA-025 8/10 the next morning: not met, and says "next morning"', !x.met && /next morning/i.test(x.detail) && !!x.open, x); }
ok('QA-025 a missing morning is asked for, never read as zero', (() => { const x = painOf([day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 1, null)]); return !x.met && /morning check/.test(x.detail); })());
ok('QA-025 a missing "during" is not a pain-free session', (() => { const x = painOf([day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, null, 1, 0)]); return !x.met && /2\/3 days/.test(x.detail); })());
ok('QA-025 a symptom note is not a session', (() => { const x = painOf([day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 1, 0, { symptomOnly: true })]); return !x.met && /2\/3 days/.test(x.detail); })());
ok('QA-025 a deleted check-in counts neither for nor against', painOf([...green, day(1, 9, 9, 9, { deleted: true })]).met === true && painOf([day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 1, 0, { deleted: true })]).met === false);
ok('QA-025 a second copy of one check-in is one day', /2\/3 days/.test(painOf([day(2, 1, 1, 0), day(1, 1, 1, 0), day(1, 1, 1, 0)]).detail));
ok('QA-025 recovery: one later settled session with its morning answer clears the hold', (() => { const c = [day(5, 1, 9, 0), day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 1, 0)], x = painOf(c); return x.met && !x.open; })());
ok('QA-025 a symptom-only note does not clear an open flare-up', !!painOf([day(3, 1, 1, 0), day(2, 8, 8, 5), day(1, null, null, 0, { symptomOnly: true })]).open);
ok('QA-025 new strong pain written as a symptom note opens the hold', !!painOf([...green, { at: NOW - H, during: null, after: 9, nextMorning: null, symptomOnly: true }]).open);
ok('QA-025 the persistent-pain branch holds and says so too', (() => { const c = COND.lbp, e = R.evaluatePhase(c, 0, plan('lbp', { progression: 'quota', checkins: [day(3, 1, 1, 0), day(2, 1, 1, 0), day(1, 1, 1, 8)] }), NOW), x = e.items.find(i => /flare-up lasting/i.test(i.label)); return x && !x.met && !e.allMet; })());

// ---------- 1D, QA-040: several swollen joints ----------
ok('QA-040 one "yes" to swollen joints asks for an assessment in every programme', Object.values(COND).every(c => { const qs = R.safetyQuestions(c), r = R.safetyResult(qs, yesTo(qs, /three or more joints swollen/)); return r.level === 'assess' && r.hits.length === 1; }));
ok('QA-040 with a second sign it is still "see a doctor within 2 weeks"', (() => { const qs = R.safetyQuestions(COND.wristSprain); return R.safetyResult(qs, yesTo(qs, /three or more joints swollen|stiff for more than 30/)).level === 'soon'; })());
ok('QA-040 "Not sure" counts the same way', (() => { const qs = R.safetyQuestions(COND.wristSprain), i = qs.findIndex(f => /three or more joints/.test(f.q)); return R.safetyResult(qs, { [i]: 'unsure' }).level === 'assess'; })());
ok('QA-040 someone a doctor has already seen for it is not sent round again', (() => { const qs = R.safetyQuestions(COND.kneeOA); return R.safetyResult(qs, yesTo(qs, /three or more joints swollen/), { diagnosed: true }).level === null; })());
ok('QA-040 the other three questions on their own are unchanged', [/stiff for more than 30/, /psoriasis/, /second half of the night/].every(re => { const qs = R.safetyQuestions(COND.wristSprain); return R.safetyResult(qs, yesTo(qs, re)).level === null; }));

// ---------- 1E, QA-021: a restriction does not end because the report is old ----------
const report = (daysAgo, ticks, o = {}) => [{ id: 's', at: NOW - daysAgo * DAY, takenOn: iso(NOW - daysAgo * DAY), ticks, ...o }];
const NWB = { weightBearing: { status: 'nwb', limb: 'leg' } };
{ const d = SR.decide(report(200, NWB), { now: NOW, phase: 1 });
  ok('QA-021 "no weight" from a 200-day-old report still holds, and the report is listed as old', d?.block.includes('stepUp') && d.stale.includes('s'), d);
  ok('QA-021 a clinician who lifts it does release the part that waits for them', (() => { const x = SR.decide(report(200, NWB, { review: { clears: true, by: 'Synthetic physio', at: NOW } }), { now: NOW, phase: 1 }); return !x || !x.block.includes('stepUp'); })());
  ok('QA-021 marking it read without lifting does not', SR.decide(report(200, NWB, { review: { by: 'Synthetic physio', at: NOW } }), { now: NOW, phase: 1 })?.block.includes('stepUp')); }
ok('QA-021 a stated time limit that has passed is over', SR.decide(report(200, { noRunning: { weeks: 4 } }), { now: NOW, phase: 1 }) === null);
ok('QA-021 "no running" with no end date stays', SR.decide(report(200, { noRunning: {} }), { now: NOW, phase: 1 })?.block.includes('runEasy'));
ok('QA-021 an old observation with nothing to lift says nothing', SR.decide(report(200, { tendon: { kind: 'full' } }), { now: NOW }) === null);
ok('QA-021 a newer, milder report does not cancel the old hold', SR.decide([...report(200, NWB), { id: 'n', at: NOW - DAY, takenOn: iso(NOW - DAY), ticks: { arthritis: { kind: 'oa' } } }], { now: NOW, phase: 1 })?.block.includes('stepUp'));
ok('QA-021 the draft scan rules stay unsigned', SR.signedOff() === false);

// ---------- 1F, QA-016: Nordic curls after ACL surgery ----------
const acl = o => ids(R.phaseExercises(COND.acl, 2, plan('acl', { phase: 2, postOp: true, ...o })));
ok('QA-016 graft not recorded: no Nordic curls', !acl({}).includes('nordic'));
ok('QA-016 graft recorded as "not sure": no Nordic curls', !acl({ graft: 'unsure' }).includes('nordic'));
ok('QA-016 hamstring graft: no Nordic curls until allowed', !acl({ graft: 'hamstring' }).includes('nordic') && acl({ graft: 'hamstring', nordicAllowed: true }).includes('nordic'));
ok('QA-016 patellar or quadriceps graft: unchanged', ['patellar', 'quadriceps'].every(graft => acl({ graft }).includes('nordic')));
ok('QA-016 nothing else leaves the list', (() => { const a = acl({ graft: 'patellar' }).filter(x => x !== 'nordic'); return a.join() === acl({}).join() && a.length > 0; })());
ok('a report that says a stop is carried over with it, however old it is', (() => { const S = { rehab: { imaging: [{ ...report(200, { tendon: { kind: 'full' } })[0], area: 'Knee' }] } }; migrateScanHolds(S, { area: 'Knee', injured: 'L', now: NOW }); return S.rehab.limits?.length === 1 && !!S.rehab.limits[0].stop; })());
ok('the shared selector is exported for other readers', typeof I.currentReadings === 'function' && I.currentReadings([PS(1), PS(150)], { startedAt: NOW - 80 * DAY }, { now: NOW }).length === 1);
done();
