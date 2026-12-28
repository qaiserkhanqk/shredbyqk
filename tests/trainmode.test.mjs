// One programme on Training (QK 2026-12-11): js/trainmode.js picks the active programme type, newest choice wins.
// Run: node tests/trainmode.test.mjs
import { activeKind, trainSections, eligibility } from '../js/trainmode.js';
import { bodyComp } from '../js/bodycomp.js';
import { normaliseBody } from '../js/healthsync.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 11, 12).getTime();

// --- active programme
check('no programme, gym goal → gym', activeKind({ profile: { goal: 'muscle' } }) === 'gym');
check('sign-up hybrid with no week yet → hybrid', activeKind({ profile: { goal: 'hybrid' } }) === 'hybrid');
check('sign-up rehab with no programme → rehab', activeKind({ profile: { area: 'rehab' } }) === 'rehab');
check('a gym programme → gym', activeKind({ program: { id: 'hypertrophyLab', start: NOW } }) === 'gym');
check('a sport programme → sport', activeKind({ program: { id: 'ath-cricket-fast-in', start: NOW } }, { athleteProgram: true }) === 'sport');
// QK's phone: a cricket plan picked earlier, then a hybrid week made later (saved before trainPick existed).
const qk = { program: { id: 'ath-cricket-fast-in', start: NOW - 5 * DAY }, hybrid: { startedAt: NOW - DAY }, rehab: { active: { cond: 'knee' } } };
check('QK: hybrid week made after the cricket plan → hybrid', activeKind(qk, { athleteProgram: true }) === 'hybrid');
check('…a newer hybrid pick also wins', activeKind({ ...qk, hybrid: { startedAt: NOW - 9 * DAY }, trainPick: { kind: 'hybrid', at: NOW } }, { athleteProgram: true }) === 'hybrid');
check('switching: a sport programme started after the hybrid week replaces it', activeKind({ ...qk, program: { id: 'ath-x', start: NOW } }, { athleteProgram: true }) === 'sport');
check('switching: picking the gym programme again after hybrid → gym', activeKind({ program: { id: 'g', start: NOW - 9 * DAY }, hybrid: { startedAt: NOW - 5 * DAY }, trainPick: { kind: 'gym', at: NOW } }) === 'gym');
check('a hybrid sign-up (pick, no week yet) shows hybrid, asking to build the week', activeKind({ profile: { goal: 'hybrid' }, program: { id: 'g', start: NOW - DAY }, trainPick: { kind: 'hybrid', at: NOW } }) === 'hybrid');
check('a hybrid pick without a saved week does not count', activeKind({ program: { id: 'g', start: NOW - DAY }, trainPick: { kind: 'hybrid', at: NOW } }) === 'gym');

// --- what Training shows
const gym = trainSections({ profile: { goal: 'muscle', area: 'physical' }, program: { id: 'g', start: NOW } });
check('gym user: programme parts, no sport tools, no rehab', gym.programParts && !gym.sportTools && !gym.rehab, JSON.stringify(gym));
check('Performance lab sign-up with no programme yet: sport tools show (QK 2026-12-12)', trainSections({ profile: { area: 'performance' } }).sportTools);
check('gym user: no sport tools at all', !trainSections({ profile: { area: 'physical' }, program: { id: 'g', start: NOW } }).sportTools);
check('gym user who once said "also rehab" but has no plan: no rehab', !trainSections({ profile: { also: ['rehab'] }, program: { id: 'g', start: NOW } }).rehab);
check('gym user who chose "Train for a sport" in Profile keeps the sport tools', trainSections({ profile: { also: ['sport'] }, program: { id: 'g', start: NOW } }).sportTools);
const q = trainSections(qk, { athleteProgram: true });
check('QK: hybrid, no gym parts, no sport tools, rehab because a plan is running', q.kind === 'hybrid' && !q.programParts && !q.sportTools && q.rehab, JSON.stringify(q));
check('sport programme: sport tools on', trainSections({ program: { id: 'a', start: NOW } }, { athleteProgram: true }).sportTools);

// --- body composition summary
const S = {
  food: { weights: [{ at: NOW - 25 * DAY, kg: 82 }, { at: NOW - 10 * DAY, kg: 81.2 }, { at: NOW - DAY, kg: 80.4, src: 'health' }] },
  scans: [{ at: NOW - 40 * DAY, bf: 22, weight: 83, waistCm: 90 }, { at: NOW - 3 * DAY, bf: 20.5, waistCm: 88, muscle: 36.1 }],
  longevity: { tests: [{ id: 'waist', value: 87.5, at: NOW - 2 * DAY }] },
};
const b = bodyComp(S, NOW);
check('weight: newest weigh-in, from Apple Health, arrow down', b.weight.kg === 80.4 && b.weight.health && b.weight.dir === 'down', JSON.stringify(b.weight));
check('body fat: newest entry, tape, arrow down', b.bodyFat.pct === 20.5 && b.bodyFat.from === 'tape' && b.bodyFat.dir === 'down');
check('fat-free mass from the nearest weigh-in (80.4 × 0.795 ≈ 63.9)', b.ffm.kg === 63.9 && b.ffm.dir === 'down', JSON.stringify(b.ffm));
check('waist: the newest of tape and the Longevity waist test', b.waist.cm === 87.5 && b.waist.dir === 'same', JSON.stringify(b.waist));
check('30-day trend: −1.6 kg over 24 days', b.trend30.kg === -1.6 && b.trend30.days === 24, JSON.stringify(b.trend30));
check('device muscle mass kept as typed', b.muscle.kg === 36.1);
check('empty state: nothing measured', !bodyComp({}, NOW).any && bodyComp({}, NOW).weight === null);

// --- body fat and lean mass from Apple Health (a smart scale)
const hb = normaliseBody([
  { type: 'body_fat_pct', value: 0.214, unit: 'fraction', start: NOW - 2 * DAY, source: { name: 'Withings' } },
  { type: 'lean_mass', value: 61.3, unit: 'kg', start: NOW - 2 * DAY + 60e3 },
  { type: 'body_fat_pct', value: 0.9, unit: 'fraction', start: NOW - DAY },            // 90%: not a real reading
  { type: 'body_fat_pct', value: 0.2, unit: 'fraction', start: NOW - DAY, mine: true }, // saved by this app
  { type: 'body_fat_pct', value: 0.2, unit: 'fraction', start: NOW + DAY },             // from the future
], { now: NOW });
check('Health body fat: fraction read as a percentage, odd readings dropped', hb.fat.length === 1 && hb.fat[0].pct === 21.4 && hb.fat[0].source === 'Withings', JSON.stringify(hb));
check('Health lean mass kept in kg', hb.lean.length === 1 && hb.lean[0].kg === 61.3);
const bh = bodyComp({ food: { weights: [{ at: NOW - 2 * DAY, kg: 78 }] }, healthBody: hb }, NOW);
check('Body composition fills in from Apple Health body fat', bh.bodyFat?.pct === 21.4 && bh.bodyFat.from === 'health', JSON.stringify(bh.bodyFat));
check('…with the scale\'s lean mass as fat-free mass', bh.ffm?.kg === 61.3, JSON.stringify(bh.ffm));

// --- one shared eligibility decision (15 Dec 2026, launch brief §03 role visibility)
{ const E = (S, o) => eligibility(S, o);
  const every = E({ profile: { goal: 'muscle', area: 'physical' }, program: { id: 'g', start: NOW } });
  check('everyday gym: no athlete tools, no rehab, pain reporting kept', !every.athlete && !every.rehab && every.painReport, JSON.stringify(every));
  check('running or hybrid alone: no athlete lab', !E({ profile: { goal: 'hybrid', also: ['run'] } }).athlete);
  check('athlete opted in (Train for a sport): athlete tools', E({ profile: { area: 'physical', also: ['sport'], alsoAt: { sport: NOW - DAY } } }).athlete);
  check('a sport programme: athlete tools', E({ program: { id: 'ath-x', start: NOW } }, { athleteProgram: true }).athlete);
  check('a stale "sport" left in the profile does not beat a later opt-out',
    !E({ profile: { also: ['sport'], alsoAt: { sport: NOW - 5 * DAY }, optOut: { sport: NOW - DAY } } }).athlete);
  check('…but opting in again after the opt-out counts', E({ profile: { also: ['sport'], alsoAt: { sport: NOW }, optOut: { sport: NOW - DAY } } }).athlete);
  check('an old sport sign-up (area) does not beat a later opt-out', !E({ profile: { area: 'performance', optOut: { sport: NOW - DAY } } }).athlete);
  check('an old athlete plan kept in history does not make someone an athlete after an opt-out',
    !E({ athlete: { sport: 'cricket' }, profile: { optOut: { sport: NOW - DAY } } }).athlete);
  const ar = E({ program: { id: 'ath-x', start: NOW }, rehab: { active: { cond: 'knee' } } }, { athleteProgram: true });
  check('athlete with active rehab: rehab first, athlete tools kept compatible, no competing Start', ar.athlete && ar.rehab && ar.restrictionsFirst && !ar.competingStart, JSON.stringify(ar));
  check('a paused or hidden rehab plan never drops its restrictions', E({ rehab: { active: { cond: 'knee', paused: true }, restrictions: ['no deep knee flexion'] } }).restrictions.length === 1);
  check('rehab chosen with no plan yet: rehab view', E({ profile: { area: 'rehab' } }).rehab);
  check('mentioning discomfort never enrols in rehab', !E({ profile: { area: 'physical', pain: [{ area: 'knee', at: NOW }] } }).rehab);
  check('nutrition only, no plan: no fabricated workout, no specialist upsell', (r => !r.athlete && !r.programParts)(E({ profile: { focus: 'food', area: 'nutrition' } })));
  check('switching to hybrid takes the athlete tools away with the old sport plan (QK 2026-12-11)', !E({ program: { id: 'ath-x', start: NOW - 5 * DAY }, hybrid: { startedAt: NOW - DAY } }, { athleteProgram: true }).athlete);
  check('"also rehab" in Profile alone adds no Rehab section (no plan running)', !E({ profile: { area: 'physical', also: ['rehab'] } }).rehab);
  check('the Combine still counts an athlete sign-up as an athlete (athleteAccess), until an opt-out', E({ profile: { area: 'performance' }, program: { id: 'g', start: NOW } }).athleteAccess && !E({ profile: { area: 'performance', optOut: { sport: NOW } }, program: { id: 'g', start: NOW - DAY } }).athleteAccess);
  check('pain reporting stays for everyone', [every, ar, E({ profile: { focus: 'food' } })].every(r => r.painReport));
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
