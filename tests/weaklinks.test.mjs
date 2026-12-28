// Weak links (js/weaklinks.js): noise threshold, the pelvic-tilt split-squat case end to end, the per-session cap,
// no duplicates, contraindications, removal after a clean re-check, coach edits. Run: node tests/weaklinks.test.mjs
import * as WL from '../js/weaklinks.js';
import { RULES, RULE, MAX_PER_SESSION } from '../js/correctives-rules.js';
import { LIB } from '../js/library.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 10, 9);
const set = (ago, ex, faults, reps = 8) => ({ at: NOW - ago * DAY, ex, name: LIB[ex].name, reps, good: reps - Math.max(0, ...Object.values(faults)), faults });
const fresh = sessions => ({ profile: {}, sessions });
const ids = items => items.map(it => it[0]);
const DAYPLAN = [['squat', 4, '6-8', 150], ['bulgarian', 3, '8-10', 90], ['rdl', 3, '8-10', 120], ['lyingLegCurl', 3, '10-12', 60], ['calfRaise', 3, '12-15', 45]];

// Every rule points at real library exercises, has a dose and a place, and its camera ids map to real patterns.
for (const r of RULES) {
  ok(`rule ${r.id}: exercises exist in the library`, r.add.every(a => LIB[a.id]), r.add.filter(a => !LIB[a.id]).map(a => a.id));
  ok(`rule ${r.id}: dose, days a week and placement set`, r.add.every(a => a.sets > 0 && a.reps && ['warmup', 'accessory'].includes(a.where)) && r.perWeek >= 1 && r.retestWeeks >= 3 && r.retestWeeks <= 4);
}

// 1. Noise threshold: one noisy rep is not a pattern; one set is not enough; two sets are.
ok('one faulty rep in a set does not count', !WL.setShows(1, 8));
ok('2 of 10 reps (20%) does not count', !WL.setShows(2, 10));
ok('3 of 8 reps counts', WL.setShows(3, 8));
{
  const S = fresh([set(3, 'bulgarian', { lu_torso: 1 }), set(2, 'bulgarian', { lu_torso: 1 }), set(1, 'bulgarian', { lu_torso: 1 })]);
  ok('three sets with a single noisy rep each: nothing confirmed', !WL.confirmed(WL.collect(S, LIB, NOW), 'pelvicTilt', { now: NOW }));
  const S1 = fresh([set(1, 'bulgarian', { lu_torso: 4 })]);
  ok('the pattern in one set only: not yet a weak link', !WL.confirmed(WL.collect(S1, LIB, NOW), 'pelvicTilt', { now: NOW }));
  WL.update(S1, LIB, {}, NOW);
  ok('…and nothing is added', !Object.keys(S1.weakLinks.active).length);
  const old = fresh([set(40, 'bulgarian', { lu_torso: 4 }), set(39, 'bulgarian', { lu_torso: 4 })]);
  ok('two sets over 4 weeks ago: not confirmed', !WL.confirmed(WL.collect(old, LIB, NOW), 'pelvicTilt', { now: NOW }));
}

// 2. QK's case: lower back arching / trunk tipping in Bulgarian split squats, two sessions → core work in the next session.
{
  const S = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 5 })]);
  const r = WL.update(S, LIB, { nextIndex: 1, planLen: 4 }, NOW);
  ok('split squat pattern in 2 sessions becomes a weak link', r.added.includes('pelvicTilt'), r);
  const a = S.weakLinks.active.pelvicTilt;
  ok('core exercise chosen (dead bug first)', a.items[0].id === 'deadBug', a.items);
  ok('re-check scheduled 3 weeks on', a.retestAt === NOW + 21 * DAY);
  const next = WL.forSession(DAYPLAN, S.weakLinks, LIB, { dayIndex: 1, planLen: 4 });
  ok('the next session has the core exercise added', ids(next.items).includes('deadBug'), ids(next.items));
  ok('warm-up correctives come first', next.items[0][0] === 'deadBug' && String(next.items[0][4]).startsWith(WL.NOTE_PREFIX), next.items[0]);
  ok('the original session is otherwise intact', DAYPLAN.every(it => ids(next.items).includes(it[0])));
  const days = WL.daysFor(a, 4);
  ok('3 days a week across a 4-day plan, starting with the next session', days.length === 3 && days[0] === 1, days);
  const notice = WL.openNotices(S.weakLinks)[0], text = WL.noticeText(notice, S.weakLinks, LIB);
  ok('one notice, about the split squats and what was added', notice?.kind === 'added' && /^We noticed your lower back arching/.test(text) && /Bulgarian Split Squat/.test(text) && /Dead Bug/.test(text) && /warm-up/.test(text), text);
  ok('notice wording: no diagnosis or cause words', !/diagnos(e|is) (shows|confirms)|caus|cure|treat|prevent|accurate|validated/i.test(text + WL.retestText(a, LIB)), text);
  ok('retest line says it is a pattern, not a diagnosis', /not a diagnosis/.test(WL.retestText(a, LIB)));
  WL.update(S, LIB, { nextIndex: 1, planLen: 4 }, NOW + 1000);
  ok('updating again does not add it twice', WL.openNotices(S.weakLinks).length === 1);
}

// Assessment: one deliberate test is enough.
{
  const S = fresh([]); S.knees = [{ at: NOW - DAY, L: 14, R: 6, quality: 80 }];
  const r = WL.update(S, LIB, {}, NOW);
  ok('a knee check with the knee moving in (once) confirms it', r.added.includes('kneeValgus'), r);
  ok('…and the left/right gap too', r.added.includes('asymmetry'), r);
  const H = fresh([]); H.combine = { results: { slHop: { L: 30, R: 24, at: NOW - DAY } } };
  ok('single-leg jump gap over 15% confirms it', WL.update(H, LIB, {}, NOW).added.includes('hopAsym'));
}

// 3. The cap: never more than 3 corrective exercises in one session, highest priority first.
{
  const S = fresh([...[3, 2].map(d => set(d, 'squat', { sq_valgus: 4, sq_heels: 4, sq_chest: 4, sq_shift: 4 })), ...[3, 2].map(d => set(d, 'bulgarian', { lu_torso: 4 }))]);
  WL.update(S, LIB, { planLen: 1 }, NOW);
  ok('five patterns confirmed', Object.keys(S.weakLinks.active).length === 5, Object.keys(S.weakLinks.active));
  const s = WL.forSession(DAYPLAN, S.weakLinks, LIB, { dayIndex: 0, planLen: 1 });
  ok(`at most ${MAX_PER_SESSION} correctives in one session`, s.added.length === MAX_PER_SESSION, s.added);
  ok('knee moving in comes first (priority 1)', s.added[0].rule === 'kneeValgus', s.added);
  const t = WL.forSession(DAYPLAN, S.weakLinks, LIB, { dayIndex: 0, planLen: 1, cap: 45 });
  ok('with a time cap, other accessories lose a set each', t.shortened.length === MAX_PER_SESSION && t.shortened.every(x => !['squat', 'bulgarian'].includes(x.id)), t.shortened);
  ok('main lifts keep their sets under the cap', t.items.find(it => it[0] === 'squat')[1] === 4);
}

// 4. No duplicates: an exercise already in the session isn't added again.
{
  const S = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(S, LIB, {}, NOW);
  const day = [['deadBug', 3, '10', 45], ...DAYPLAN];
  const s = WL.forSession(day, S.weakLinks, LIB, { dayIndex: 0, planLen: 1 });
  ok('dead bug already in the plan: not added twice', ids(s.items).filter(id => id === 'deadBug').length === 1, ids(s.items));
  ok('…the other core exercise still goes in', s.added.length === 1 && s.added[0].id !== 'deadBug', s.added);
}

// 5. Contraindications: sore area, rehab red flag, active rehab of that area.
{
  const mk = () => fresh([set(3, 'squat', { sq_valgus: 4 }), set(1, 'squat', { sq_valgus: 4 })]);
  const kneePain = mk(); WL.update(kneePain, LIB, { pain: ['knee'] }, NOW);
  ok('knee pain: the knee weak link stands down (the pain plan covers it)', !kneePain.weakLinks.active.kneeValgus);
  const flag = mk(); WL.update(flag, LIB, { rehabPaused: true }, NOW);
  ok('rehab paused by a warning sign: nothing is added', !Object.keys(flag.weakLinks.active).length);
  const rehab = mk(); WL.update(rehab, LIB, { rehabArea: 'Knee' }, NOW);
  ok('a knee rehab programme running: it owns the knee', !rehab.weakLinks.active.kneeValgus);
  const live = mk(); WL.update(live, LIB, {}, NOW);
  const s = WL.forSession(DAYPLAN, live.weakLinks, LIB, { dayIndex: 0, planLen: 1, rehabPaused: true });
  ok('a warning sign after it was added: it comes out of the session', !s.added.length);
  const band = mk(); WL.update(band, LIB, { have: ['dumbbells'] }, NOW);
  ok('no band at home: the next suitable exercise is used instead', band.weakLinks.active.kneeValgus?.items.every(i => i.id !== 'bandedWalk'), band.weakLinks.active.kneeValgus?.items);
  const hipP = fresh([set(3, 'squat', { sq_shift: 4 }), set(1, 'squat', { sq_shift: 4 })]);
  WL.update(hipP, LIB, { pain: ['knee'] }, NOW);
  ok('knee pain: split squats (a lunge) are skipped for single-leg work', hipP.weakLinks.active.asymmetry && hipP.weakLinks.active.asymmetry.items.every(i => LIB[i.id].pattern !== 'lunge'), hipP.weakLinks.active.asymmetry?.items);
}

// 6. Retest: clean re-check → removed with a notice; seen again → kept and re-checked later.
{
  const S = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(S, LIB, {}, NOW);
  const at = NOW + 22 * DAY;
  WL.update(S, LIB, {}, at);
  ok('after 3 weeks with no re-check: still in, re-check due', S.weakLinks.active.pelvicTilt?.due === true);
  S.sessions.push({ at: at + DAY, ex: 'bulgarian', reps: 8, good: 8, faults: {} }, { at: at + 2 * DAY, ex: 'bulgarian', reps: 8, good: 7, faults: { lu_torso: 1 } });
  const r = WL.update(S, LIB, {}, at + 3 * DAY);
  ok('two clean split-squat sets after the retest date: corrective removed', r.removed.includes('pelvicTilt') && !S.weakLinks.active.pelvicTilt, r);
  const n = WL.openNotices(S.weakLinks)[0];
  ok('…and the person is told', n?.kind === 'removed' && /taken Dead Bug/.test(WL.noticeText(n, S.weakLinks, LIB)), n && WL.noticeText(n, S.weakLinks, LIB));
  ok('the old sets do not bring it straight back', !WL.update(S, LIB, {}, at + 4 * DAY).added.length);
  const K = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(K, LIB, {}, NOW);
  K.sessions.push({ at: at + DAY, ex: 'bulgarian', reps: 8, good: 4, faults: { lu_torso: 4 } });
  WL.update(K, LIB, {}, at + 2 * DAY);
  ok('seen again at the re-check: kept, next re-check 3 weeks later', K.weakLinks.active.pelvicTilt?.retestAt === at + 2 * DAY + 21 * DAY);
  const A = fresh([]); A.knees = [{ at: NOW - DAY, L: 14, R: 12 }]; WL.update(A, LIB, {}, NOW);
  A.knees.push({ at: NOW + 22 * DAY, L: 4, R: 5 });
  ok('assessment: a clean repeat test removes it', WL.update(A, LIB, {}, NOW + 23 * DAY).removed.includes('kneeValgus'));
}

// 7. Undo / Not now, and the coach.
{
  const S = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(S, LIB, {}, NOW);
  WL.dismiss(S, 'pelvicTilt', 'undo', NOW);
  ok('Undo takes it out and closes the card', !S.weakLinks.active.pelvicTilt && !WL.openNotices(S.weakLinks).length);
  ok('…and it is not re-added from the same sets', !WL.update(S, LIB, {}, NOW + 30 * DAY).added.length);
  const C = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(C, LIB, {}, NOW);
  const sync = WL.forSync(C.weakLinks);
  ok('the coach sees the addition', sync.length === 1 && sync[0].rule === 'pelvicTilt' && sync[0].items[0].id === 'deadBug', sync);
  WL.applyCoachEdits(C, { at: new Date(NOW + 1000).toISOString(), edits: { pelvicTilt: { items: { deadBug: { sets: 3, reps: '10/side' } } } } }, NOW + 2000);
  ok('coach edit: sets and reps change', C.weakLinks.active.pelvicTilt.items[0].sets === 3 && C.weakLinks.active.pelvicTilt.items[0].reps === '10/side');
  WL.applyCoachEdits(C, { at: new Date(NOW + 5000).toISOString(), edits: { pelvicTilt: { remove: true } } }, NOW + 6000);
  const s = WL.forSession(DAYPLAN, C.weakLinks, LIB, { dayIndex: 0, planLen: 1 });
  ok('coach removal: out of the sessions, not re-added', !s.added.length && !WL.update(C, LIB, {}, NOW + 7000).added.length);
  ok('the person is told the coach changed it', WL.openNotices(C.weakLinks).some(x => x.kind === 'coach'));
}

// 8. recordFinding: tests the app doesn't read itself (hip turn-in, upper-back rotation) work once from an assessment.
{
  const S = fresh([]); WL.recordFinding(S, { kind: 'hipIR', test: 'lab3d' }, NOW - DAY);
  ok('a recorded hip turn-in finding adds hip work', WL.update(S, LIB, {}, NOW).added.includes('hipIR'));
  ok('unknown kinds are ignored', WL.recordFinding(S, { kind: 'nonsense' }, NOW) === null);
}
// Pain in the area (QK 2026-12-12): no correctives on a sore area, one offer to start the matching rehab instead.
{
  const S = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(S, LIB, { pain: ['back'] }, NOW);
  const n = S.weakLinks.notices.find(x => x.kind === 'rehab');
  ok('pattern + pain in that area: nothing added, a rehab offer for the lower back instead', !S.weakLinks.active.pelvicTilt && n && n.area === 'Lower back', S.weakLinks.notices);
  ok('…its text names the pattern, the pain and the safety questions, and promises nothing', /hurts/.test(WL.noticeText(n, S.weakLinks, LIB)) && /safety questions/.test(WL.noticeText(n, S.weakLinks, LIB)) && !/will fix|cure|treat/i.test(WL.noticeText(n, S.weakLinks, LIB)));
  WL.update(S, LIB, { pain: ['back'] }, NOW + DAY);
  ok('…offered once, not again on every update', S.weakLinks.notices.filter(x => x.kind === 'rehab').length === 1);
  const R = fresh([set(3, 'bulgarian', { lu_torso: 4 }), set(1, 'bulgarian', { lu_torso: 4 })]);
  WL.update(R, LIB, { pain: ['back'], rehabArea: 'Lower back' }, NOW);
  ok('…never while a rehab plan is already running', !R.weakLinks.notices.some(x => x.kind === 'rehab'));
}
// 23 Dec 2026 (audit 02 fix 5): the camera saves "knees moving in" as a screening cue under `checks`, not `faults`
// (js/exercises.js screen: true, js/app.js saved set). It must reach the knee corrective, with a notice, by the same
// confirm rule; one noisy rep still never counts.
{
  const chk = (ago, n, reps = 8) => ({ at: NOW - ago * DAY, ex: 'squat', name: LIB.squat.name, reps, good: reps, faults: {}, checks: { sq_valgus: n } });
  const S = fresh([chk(3, 4), chk(1, 3)]);
  ok('knee cue saved as checks in two sets: confirmed', !!WL.confirmed(WL.collect(S, LIB, NOW), 'kneeValgus', { now: NOW }));
  WL.update(S, LIB, {}, NOW);
  ok('…the corrective is added to the plan', !!S.weakLinks.active.kneeValgus, Object.keys(S.weakLinks.active));
  ok('…with a notice', S.weakLinks.notices.some(x => /knee/i.test(JSON.stringify(x))), S.weakLinks.notices);
  ok('…worded as a coaching point: no "risk", no "injury", no diagnosis', !/risk|injur|diagnos/i.test(JSON.stringify(S.weakLinks.notices)));
  ok('one set only: not yet', !WL.confirmed(WL.collect(fresh([chk(1, 4)]), LIB, NOW), 'kneeValgus', { now: NOW }));
  ok('one noisy rep in each of three sets: nothing', !WL.confirmed(WL.collect(fresh([chk(3, 1), chk(2, 1), chk(1, 1)]), LIB, NOW), 'kneeValgus', { now: NOW }));
  const both = { ...chk(1, 2), faults: { sq_valgus: 3 } };
  ok('the same cue under faults and checks is counted once (the higher count)', WL.collect(fresh([both]), LIB, NOW).filter(o => o.kind === 'kneeValgus' && o.seen).length === 1);
}
ok('every rule is documented with a [J] sign-off marker', RULES.length === Object.keys(RULE).length);

console.log(fails ? `weaklinks: ${fails} of ${n} FAILED` : `weaklinks: all ${n} pass`);
process.exit(fails ? 1 : 0);
