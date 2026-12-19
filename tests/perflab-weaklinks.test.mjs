// One fault, one set of drills: the Performance Lab sport table and the everyday correctives table
// (js/perflab-rules.js WEAK_LINK, js/weaklinks.js blocked() 'perflab'). Run: node tests/perflab-weaklinks.test.mjs
import * as WL from '../js/weaklinks.js';
import * as P from '../js/perflab.js';
import { RULES as PL_RULES, WEAK_LINK, COVER_GRACE_DAYS } from '../js/perflab-rules.js';
import { RULE } from '../js/correctives-rules.js';
import { LIB } from '../js/library.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 10, 9);

// The map points at real rules on both sides, and the faults it joins are the same body area.
for (const [pl, wl] of Object.entries(WEAK_LINK)) {
  ok(`${pl} is a Performance Lab rule`, PL_RULES.some(r => r.id === pl));
  ok(`${pl} → ${wl} is an everyday weak link`, !!RULE[wl]);
}
ok('knee-in, ankle and lean faults are joined', WEAK_LINK.kneeInL === 'kneeValgus' && WEAK_LINK.ankleR === 'ankleDF' && WEAK_LINK.trunkLeanSquat === 'trunkLean');

// A released programme with a knee-in finding covers knee valgus until the retest date plus the grace period.
const S0 = { profile: {}, sessions: [] };
const report = P.buildReport(P.sampleResult('squat', { hipAddL: 18 }), { preset: 'squat' });
const draft = P.draftFor(report, { lib: LIB, now: NOW });
const test = { id: 't1', athleteId: 'a1', clubId: 'c', at: NOW, preset: 'squat', keyNumbers: [] };
const rel = P.athleteVersion(test, draft, LIB, { now: NOW });
ok('the released version names the weak link for each finding', rel.findings.some(f => f.weakLink === 'kneeValgus'), rel.findings.map(f => f.weakLink));
const cov = P.coachCovers([rel], NOW);
ok('coachCovers: knee valgus covered', cov.kinds.includes('kneeValgus'), cov);
ok('coachCovers: until retest + grace', cov.until === draft.retestAt + COVER_GRACE_DAYS * DAY);
ok('coachCovers: nothing after that', !P.coachCovers([rel], cov.until + 1).kinds.length);
ok('coachCovers: positive lines (no drills) cover nothing', !P.coachCovers([{ at: NOW, retestAt: NOW + 10 * DAY, findings: [{ text: 'x', weakLink: 'ankleDF', drills: [] }] }], NOW).kinds.length);

// The everyday engine stands down for a covered fault: no new weak link, and no drills from an active one.
const set = (ago, ex, faults, reps = 8) => ({ at: NOW - ago * DAY, ex, name: LIB[ex].name, reps, good: reps - Math.max(0, ...Object.values(faults)), faults });
const S = { ...S0, sessions: [set(3, 'squat', { sq_valgus: 4 }), set(1, 'squat', { sq_valgus: 5 })] };
const r = WL.update(S, LIB, { nextIndex: 0, planLen: 4, coachCovers: cov.kinds }, NOW);
ok('covered by the coach: knee valgus not added', !r.added.includes('kneeValgus'), r);
ok('blocked reason is perflab', WL.blocked(RULE.kneeValgus, { coachCovers: ['kneeValgus'] }) === 'perflab');
const S2 = { ...S0, sessions: S.sessions.slice() };
WL.update(S2, LIB, { nextIndex: 0, planLen: 4 }, NOW);
ok('not covered: knee valgus is added as before', !!S2.weakLinks.active.kneeValgus);
const day = [['squat', 4, '6-8', 150], ['rdl', 3, '8-10', 120]];
const withCover = WL.forSession(day, S2.weakLinks, LIB, { dayIndex: 0, planLen: 4, coachCovers: ['kneeValgus'] });
ok('an active weak link adds no drills while the coach covers it', !withCover.added.some(a => a.rule === 'kneeValgus'), withCover.added);
const without = WL.forSession(day, S2.weakLinks, LIB, { dayIndex: 0, planLen: 4 });
ok('…and adds them again once the cover ends', without.added.some(a => a.rule === 'kneeValgus'), without.added);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
