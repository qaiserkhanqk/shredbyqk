// Injury & Recovery brief §05 D (25 Dec 2026, care helper): the accountable-service data model (js/ir-service.js).
// No provider is connected; these are synthetic records built here, and none ships in the app.
// Run: TZ=Asia/Dubai node tests/ir-service.test.mjs   (and again with TZ=Asia/Karachi)
import fs from 'fs';
import * as V from '../js/ir-service.js';
import { clinicianWords, applyClinician } from '../js/rehab.js';
import { T } from '../js/ir-text.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
const NOW = new Date(2026, 11, 25, 10, 0, 0).getTime(), DAY = 864e5;
const pro = (over = {}) => ({ id: 'synthetic-pro-1', name: 'Synthetic Reviewer', role: 'physiotherapist', org: 'synthetic-org-a', licence: { number: 'SYN-0001', regulator: 'Synthetic regulator', jurisdiction: 'XX', checkedBy: 'synthetic-operator-1', checkedAt: NOW - 30 * DAY, expiresAt: NOW + 300 * DAY }, scope: ['msk'], ...over });
const operator = { id: 'synthetic-operator-1', name: 'Synthetic Operator', role: 'operator', org: 'synthetic-org-a' };

// ---------- identity ----------
ok('verified: a full, in-date licence record checked by someone else', V.isVerified(pro(), { now: NOW }));
for (const k of ['number', 'regulator', 'jurisdiction', 'checkedBy', 'checkedAt', 'expiresAt']) ok(`not verified without licence.${k}`, !V.isVerified(pro({ licence: { ...pro().licence, [k]: null } }), { now: NOW }));
ok('not verified once the licence has expired', !V.isVerified(pro({ licence: { ...pro().licence, expiresAt: NOW - DAY } }), { now: NOW }));
ok('not verified when the person checked their own licence', !V.isVerified(pro({ licence: { ...pro().licence, checkedBy: 'synthetic-pro-1' } }), { now: NOW }));
ok('a typed "verified: true" proves nothing', !V.isVerified({ name: 'Dr Typed', role: 'doctor', verified: true }, { now: NOW }) && V.professional({ verified: true }).verified === undefined);
ok('a coach or an operator is never a verified clinician', !V.isVerified(pro({ role: 'coach' }), { now: NOW }) && !V.isVerified({ ...pro(), role: 'operator' }, { now: NOW }));
ok('a PIN never establishes credentials', V.pinEstablishesCredentials() === false && V.pinEstablishesCredentials({ pin: '1234', name: 'Dr X' }) === false);
// clinician mode on the phone stays what it was: unverified
const plan = { cond: 'mcl', phase: 0, notes: [], checkins: [], tests: [], psfs: [], startedAt: NOW - 9 * DAY };
applyClinician(plan, { type: 'note', text: 'Seen in clinic.' }, { name: 'Dr Typed', role: 'Physiotherapist' }, NOW);
const legacy = V.legacyClinicians({ ...plan, confirmedBy: 'Old Name' });
ok('legacy clinician-mode entries are kept, with their names, and read as unverified', legacy.length === 2 && legacy.every(c => c.verified === false && c.source === 'clinician-mode') && legacy.some(c => c.name === 'Dr Typed') && plan.clinicians['Dr Typed'].verified === false);
ok('the existing clinician wording still says the app has not verified them', typeof clinicianWords !== 'undefined' && /not verified by the app/i.test(fs.readFileSync(new URL('../js/rehab.js', import.meta.url), 'utf8')));
ok('legacy names never pass the verification check', legacy.every(c => !V.isVerified(c, { now: NOW })));

// ---------- case states ----------
ok('nine case states', V.CASE_STATES.join() === 'unassigned,offered,accepted,assessment-due,assessed,review-due,held,referred,discharged');
let c = V.newCase({ id: 'case-1', member: 'synthetic-member-1', episode: 'ep_1_mcl', org: 'synthetic-org-a', now: NOW });
ok('a new case is unassigned and has no owner', c.state === 'unassigned' && c.owner === null);
ok('an operator may offer a case', V.moveCase(c, 'offered', operator, { now: NOW }).ok && c.state === 'offered');
ok('an operator cannot accept it', V.moveCase(c, 'accepted', operator, { now: NOW }).why === 'not-verified' && c.state === 'offered');
ok('an unverified professional cannot accept it', V.moveCase(c, 'accepted', pro({ licence: { ...pro().licence, expiresAt: NOW - 1 } }), { now: NOW }).why === 'not-verified');
ok('a professional from another organisation cannot touch it', V.moveCase(c, 'accepted', pro({ org: 'synthetic-org-b' }), { now: NOW }).why === 'other-organisation' && c.state === 'offered');
ok('a verified professional accepts and becomes the owner', V.moveCase(c, 'accepted', pro(), { now: NOW }).ok && c.owner === 'synthetic-pro-1');
ok('steps cannot be skipped (accepted → discharged)', V.moveCase(c, 'discharged', pro(), { now: NOW }).why === 'not-allowed-from-accepted');
ok('only the owner moves it on', V.moveCase(c, 'assessment-due', pro({ id: 'synthetic-pro-2', licence: { ...pro().licence, checkedBy: 'synthetic-operator-1' } }), { now: NOW }).why === 'not-the-owner');
ok('assessment due, assessed, review due, with a due time', V.moveCase(c, 'assessment-due', pro(), { now: NOW, dueAt: NOW + 2 * DAY }).ok && c.dueAt === NOW + 2 * DAY && V.moveCase(c, 'assessed', pro(), { now: NOW }).ok && V.moveCase(c, 'review-due', pro(), { now: NOW, dueAt: NOW + 7 * DAY }).ok);
ok('an expired registration stops any new clinical step', V.moveCase(c, 'assessed', pro(), { now: NOW + 400 * DAY }).why === 'not-verified' && c.state === 'review-due');
ok('held, referred and discharged exist as steps; every step is logged with who and when', V.moveCase(c, 'held', pro(), { now: NOW }).ok && V.moveCase(c, 'referred', pro(), { now: NOW }).ok && V.moveCase(c, 'discharged', pro(), { now: NOW }).ok && c.log.length === 9 && c.log.every(l => Number.isFinite(l.at)) && c.log.slice(1).every(l => !!l.by));
ok('nothing follows discharge; an unknown state is refused', V.moveCase(c, 'accepted', pro(), { now: NOW }).ok === false && V.moveCase(c, 'cured', pro()).why === 'unknown-state');

// ---------- organisation isolation ----------
const cases = [V.newCase({ id: 'a1', member: 'm1', org: 'synthetic-org-a', now: NOW }), V.newCase({ id: 'b1', member: 'm2', org: 'synthetic-org-b', now: NOW })];
ok('a viewer sees only their own organisation\'s cases', V.visibleCases(cases, pro()).map(x => x.id).join() === 'a1' && V.visibleCases(cases, pro({ org: 'synthetic-org-b' })).map(x => x.id).join() === 'b1');
ok('no organisation, no role or a coach: nothing, not even that a case exists', V.visibleCases(cases, {}).length === 0 && V.visibleCases(cases, { ...pro(), role: 'coach' }).length === 0 && V.visibleCases(cases, { ...pro(), org: '' }).length === 0);
ok('the queue for a viewer never includes another organisation', V.reviewQueue(cases, { now: NOW, viewer: pro() }).rows.every(r => r.org === 'synthetic-org-a'));

// ---------- what the member is told ----------
ok('no case: unmonitored, no reviewer, no badge', (s => s.status === 'unmonitored' && s.reviewer === null && s.badge === null)(V.serviceStatus(null)));
ok('an offered case is not a monitored one', V.serviceStatus({ state: 'offered' }).status === 'offered' && V.serviceStatus({ state: 'offered' }).reviewer === null);
const acc = V.newCase({ id: 'c9', member: 'm', org: 'synthetic-org-a', now: NOW }); V.moveCase(acc, 'offered', operator, { now: NOW }); V.moveCase(acc, 'accepted', pro(), { now: NOW });
ok('accepted by a verified owner: monitored, the reviewer is named, still no institution badge', (s => s.status === 'monitored' && s.reviewer.name === 'Synthetic Reviewer' && s.badge === null)(V.serviceStatus(acc, pro(), { now: NOW })));
ok('the owner\'s registration lapses: back to unmonitored', V.serviceStatus(acc, pro(), { now: NOW + 400 * DAY }).status === 'unmonitored');
ok('someone who is not the owner cannot be shown as the reviewer', V.serviceStatus(acc, pro({ id: 'synthetic-pro-2' }), { now: NOW }).status === 'unmonitored' && V.serviceStatus(acc, null).status === 'unmonitored');
ok('the service switch ships off and the card says "unmonitored" in plain words', LAUNCH_FLAGS.irService === false && /Unmonitored: no clinician is reviewing this plan\./.test(T.unmonitored) && /It is unmonitored\./.test(T.whyNobody));
const shipped = ['ir-daily-ui', 'ir-daily', 'ir-text', 'ir-care', 'ir-load', 'ir-episodes', 'ir-service'].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');
ok('no demo clinician, clinic or licence number ships in these modules', !/Dr\.? [A-Z][a-z]+|DHA-\d|PMDC-\d|license: ?'|licence: ?\{ ?number: ?'/.test(shipped) && !/synthetic/i.test(shipped.replace(/synthetic\.mjs/g, '')));

// ---------- operator queue ----------
const q = [1, 2, 3, 4].map(i => V.newCase({ id: 'q' + i, member: 'm' + i, org: 'synthetic-org-a', now: NOW }));
for (const x of q.slice(0, 3)) { V.moveCase(x, 'offered', operator, { now: NOW }); V.moveCase(x, 'accepted', pro(), { now: NOW }); }
V.moveCase(q[0], 'assessment-due', pro(), { now: NOW, dueAt: NOW - DAY }); V.moveCase(q[1], 'assessment-due', pro(), { now: NOW, dueAt: NOW + DAY });
const inc = V.incident({ id: 'i1', caseId: 'q3', kind: 'missed-escalation', at: NOW });
let rq = V.reviewQueue(q, { now: NOW, capacity: { 'synthetic-pro-1': 2 }, incidents: [inc] });
ok('queue: owner load against capacity, overdue, incidents and unowned cases', rq.byOwner['synthetic-pro-1'].open === 3 && rq.byOwner['synthetic-pro-1'].over === true && rq.overdue === 1 && rq.incidents === 1 && rq.unowned === 1);
ok('queue: an open incident leads, then overdue work', rq.rows[0].id === 'q3' && rq.rows[1].id === 'q1');
ok('queue: capacity nobody set is unknown, not "fine"', V.reviewQueue(q, { now: NOW }).byOwner['synthetic-pro-1'].over === null);
ok('queue: a closed incident no longer leads', V.reviewQueue(q, { now: NOW, incidents: [{ ...inc, closedAt: NOW }] }).incidents === 0);
const attempts = [...Array(30).fill({ device: 'phone-a', task: 'kneeFlexion', ok: true }), ...Array(10).fill({ device: 'phone-a', task: 'kneeFlexion', ok: false }), ...Array(5).fill({ device: 'phone-b', task: 'hopSingle', ok: false }), { device: '', task: 'x', ok: true }];
const rates = V.captureFailureRates(attempts);
ok('capture failures: a rate per device and task', rates.find(r => r.device === 'phone-a').rate === 0.25 && rates.find(r => r.device === 'phone-a').n === 40);
ok('capture failures: too few attempts → no rate, and bad rows are ignored', rates.find(r => r.device === 'phone-b').rate === null && rates.length === 2);
const ui = fs.readFileSync(new URL('../js/ir-daily-ui.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/ir-daily.js', import.meta.url), 'utf8');
ok('the operator queue is not on the member\'s daily screen', !/reviewQueue|captureFailureRates|import[^\n]*ir-service/.test(ui));

console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
