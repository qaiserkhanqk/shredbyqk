// Injury & Recovery brief §05 C (25 Dec 2026, care helper): the shared episode record (js/ir-episodes.js).
// Run: TZ=Asia/Dubai node tests/ir-episodes.test.mjs   (and again with TZ=Asia/Karachi)
import * as E from '../js/ir-episodes.js';
import { COND, CONDITIONS, phaseExercises, reportData, pauseForFlag } from '../js/rehab.js';
import { rehabHolds } from '../js/rehab-stop.js';
import { LIB } from '../js/library.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
const NOW = new Date(2026, 11, 25, 10, 0, 0).getTime(), DAY = 864e5, eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), clone = x => JSON.parse(JSON.stringify(x));
const plan = (cond, over = {}) => ({ cond, startedAt: NOW - 20 * DAY, phase: 0, phaseStartedAt: NOW - 20 * DAY, injured: 'L', diagnosed: true, acts: [], psfs: [{ at: NOW - 20 * DAY, score: 4 }], checkins: [{ at: NOW - 3 * DAY, during: 3, after: 2, nextMorning: 1 }], tests: [{ at: NOW - 5 * DAY, test: 'kneeFlexion', value: 110, method: 'camera' }], kneeTests: [], notes: [{ at: NOW - 20 * DAY, text: 'Start: gentle.' }], painLimit: 4, sessionsPerWeek: 3, ...over });
const listFor = p => phaseExercises(COND[p.cond], p.phase, p, {});

// ---------- migration: versioned, idempotent, backed up, reversible ----------
const legacy = { rehab: { active: plan('kneeOA'), history: [plan('oa', { startedAt: NOW - 400 * DAY, endedAt: NOW - 300 * DAY, clinicians: { 'Dr Old': { role: 'Physiotherapist', verified: false, firstAt: NOW - 390 * DAY } } })] } };
const original = clone(legacy);
let S = clone(legacy), r = E.migrate(S, { now: NOW });
ok('migrate: adds an episode id to the open plan and to each past plan, version 2', r.changed && S.rehab.episodes.v === E.EPISODE_V && S.rehab.active.episodeId === E.episodeIdOf(original.rehab.active) && !!S.rehab.history[0].episodeId && S.rehab.episodes.primary === S.rehab.active.episodeId);
ok('migrate: nothing else in the plans changes', eq({ ...S.rehab.active, episodeId: undefined }, { ...original.rehab.active, episodeId: undefined }) && eq({ ...S.rehab.history[0], episodeId: undefined }, { ...original.rehab.history[0], episodeId: undefined }));
ok('migrate: keeps a dated backup of what it touched', eq(S.rehab.episodes.backup.active, original.rehab.active) && S.rehab.episodes.backup.at === NOW && S.rehab.episodes.backup.v === 1);
const once = clone(S);
ok('migrate: running it again changes nothing (idempotent)', E.migrate(S, { now: NOW + DAY }).changed === false && eq(S, once));
ok('migrate: the old API still answers: S.rehab.active is the primary plan itself', E.primaryEpisode(S).plan === S.rehab.active && E.openEpisodes(S).length === 1 && E.openEpisodes(S)[0].primary);
ok('legacy "oa" history stays readable, with its name, and its report still builds', (h => h.length === 1 && h[0].cond === 'oa' && h[0].known && !!h[0].name && h[0].state === 'ended' && !!reportData(S.rehab.history[0], {}))(E.pastEpisodes(S)));
ok('rollback: the plans are back exactly as before the migration', E.rollback(S).ok && eq(S, original));
ok('rollback: nothing to undo on an un-migrated record', E.rollback(clone(legacy)).why === 'no-backup');
S = clone(legacy); E.migrate(S, { now: NOW }); S.rehab.active.checkins.push({ at: NOW, during: 2, after: 1, nextMorning: null });
ok('rollback after more use: work recorded since is kept, only the added ids go', E.rollback(S).ok && S.rehab.active.checkins.length === 2 && S.rehab.active.episodeId === undefined && S.rehab.episodes === undefined);
S = clone(legacy); E.migrate(S, { now: NOW }); E.addEpisode(S, plan('wristSprain', { startedAt: NOW - DAY, injured: 'R' }));
ok('rollback is refused while a second episode is open (it would be lost)', E.rollback(S).why === 'other-episodes-open' && E.openEpisodes(S).length === 2);
ok('the backup can be dropped', (E.dropBackup(S), S.rehab.episodes.backup === null && E.rollback(S).why === 'no-backup'));
ok('migrate on an empty record does not throw and opens nothing', (x => (E.migrate(x), E.openEpisodes(x).length === 0 && x.rehab.episodes.primary === null))({}));
ok('reading works before any migration and writes nothing', (x => E.openEpisodes(x).length === 1 && E.openEpisodes(x)[0].id === E.episodeIdOf(x.rehab.active) && x.rehab.episodes === undefined && x.rehab.active.episodeId === undefined)(clone(legacy)));

// ---------- more than one open episode, one primary ----------
S = { rehab: { active: plan('kneeOA'), history: [] } };
ok('a second injury joins the others; the first stays primary and S.rehab.active is untouched', (a => E.addEpisode(S, plan('wristSprain', { startedAt: NOW - DAY, injured: 'R' })).primary === false && S.rehab.active === a && E.openEpisodes(S).map(e => e.cond).join() === 'kneeOA,wristSprain')(S.rehab.active));
ok('the same episode cannot be opened twice', E.addEpisode(S, clone(S.rehab.episodes.others[0])).why === 'already-open');
ok('each episode carries its own side and area', eq(E.openEpisodes(S).map(e => [e.side, e.area]), [['L', 'Knee'], ['R', 'Wrist & hand']]));
const wristId = E.openEpisodes(S)[1].id, kneeId = E.openEpisodes(S)[0].id;
ok('choosing the other episode as primary swaps what S.rehab.active is; none is lost', E.setPrimary(S, wristId).changed && S.rehab.active.cond === 'wristSprain' && S.rehab.episodes.others[0].cond === 'kneeOA' && E.openEpisodes(S).length === 2 && E.setPrimary(S, 'nope').ok === false);
E.setPrimary(S, kneeId);
ok('with no episode open, a new one becomes the primary', (x => E.addEpisode(x, plan('lbp')).primary === true && x.rehab.active.cond === 'lbp')({ rehab: { active: null, history: [] } }));
ok('when the primary ends, the next open episode takes its place', (x => { x.rehab.history.push(x.rehab.active); x.rehab.active = null; return E.promoteNext(x).ok && x.rehab.active.cond === 'wristSprain' && x.rehab.episodes.others.length === 0; })(clone(S)));

// ---------- events: member, episode, side, source, time ----------
let ev = E.tagEvent(S.rehab.active, { during: 3 }, { member: 'm1', source: 'member', now: NOW });
ok('a new event is stamped with member, episode, side, source and time', ev.member === 'm1' && ev.episode === kneeId && ev.side === 'L' && ev.source === 'member' && ev.at === NOW && ev.during === 3);
ok('an unknown source is recorded as legacy, never as something better', E.tagEvent(S.rehab.active, {}, { source: 'verified-clinician' }).source === 'legacy');
S.rehab.active.notes.push({ at: NOW - DAY, by: 'Dr Typed', text: 'Dr Typed (Physiotherapist): note' }); pauseForFlag(S.rehab.episodes.others[0], 'assess', [{ q: 'x' }], 'Session stop', NOW - DAY);
const all = E.events(S, { member: 'm1' });
ok('every stored event of every episode is tagged', all.length >= 8 && all.every(e => e.member === 'm1' && e.episode && E.SOURCES.includes(e.source) && Number.isFinite(e.at)) && new Set(all.map(e => e.episode)).size === 2);
ok('events come out oldest first', all.every((e, i) => !i || all[i - 1].at <= e.at));
ok('sources are read from what the record holds: camera test, clinician-mode note, app safety note, member check-in', all.find(e => e.kind === 'test').source === 'camera' && all.find(e => e.kind === 'note' && e.by).source === 'clinician-mode' && all.find(e => e.kind === 'note' && /paused/i.test(e.text)).source === 'app' && all.find(e => e.kind === 'checkin').source === 'member');
ok('an event on a side keeps its own side', E.tagEvent(S.rehab.active, { side: 'R' }).side === 'R');

// ---------- one combined daily plan: permissions intersect, prohibitions combine ----------
const names = id => `${id}:${LIB[id]?.name}`;
const suspicious = [...new Set(CONDITIONS.flatMap(c => c.phases.flatMap(ph => ph.exercises.map(x => x[0]))))].filter(id => /plank|push-?up|press-up|hands-and-knees|bird dog|cat-camel|burpee|crawl|lean on hands|mountain climber/i.test(LIB[id]?.name || ''));
ok('every catalogue exercise whose name says the hands take weight is tagged hand-support', suspicious.length >= 10 && suspicious.every(E.loadsHands), suspicious.filter(id => !E.loadsHands(id)).map(names));
ok('leg and seated exercises are not tagged', ['sitToStand', 'gluteBridge', 'quadSet', 'walk'].every(id => LIB[id] && !E.loadsHands(id)));
// knee + wrist: a floor exercise that loads the wrist is rejected for the knee/back programme
S = { rehab: { active: plan('lbp'), history: [] } }; E.addEpisode(S, plan('wristSprain', { startedAt: NOW - DAY, injured: 'R' }));
const backList = [['birdDog', '3×8 each side'], ['gluteBridge', '3×12'], ['sidePlankKnee', '3×20 s'], ['walk', '20 min']];
let cp = E.combinedPlan(S, { listFor: p => (p.cond === 'lbp' ? backList : listFor(p)) });
ok('wrist injury open: hands-on-floor exercises from the back plan are rejected, with the reason', eq(cp.rejected.map(x => [x.id, x.why]), [['birdDog', 'hand-support-blocked'], ['sidePlankKnee', 'hand-support-blocked']]) && cp.rejected.every(x => x.by === E.openEpisodes(S)[1].id));
ok('the compatible ones stay, each marked with its episode and side', ['gluteBridge', 'walk'].every(id => cp.items.some(i => i.id === id && i.episode === E.openEpisodes(S)[0].id)) && !cp.items.some(i => ['birdDog', 'sidePlankKnee'].includes(i.id)));
ok('the wrist programme keeps its own wrist exercises', listFor(S.rehab.episodes.others[0]).every(([id]) => cp.items.some(i => i.id === id)));
ok('nothing is swapped in for a rejected exercise', cp.items.length === 2 + listFor(S.rehab.episodes.others[0]).filter(([id]) => !['gluteBridge', 'walk'].includes(id)).length);
// an empty result is a clear review step
cp = E.combinedPlan(S, { listFor: p => (p.cond === 'lbp' ? [['birdDog', '3×8'], ['pushUp', '3×8']] : []) });
ok('nothing compatible left → review, and still no substitute', cp.items.length === 0 && cp.review === true && cp.rejected.length === 2);
// the same exercise in two programmes is done once
S = { rehab: { active: plan('kneeOA'), history: [] } }; E.addEpisode(S, plan('hipOA', { startedAt: NOW - DAY }));
cp = E.combinedPlan(S, { listFor });
ok('an exercise both programmes list is done once, at the primary\'s dose', (() => { const a = listFor(S.rehab.active), b = listFor(S.rehab.episodes.others[0]), shared = a.filter(([id]) => b.some(([x]) => x === id)); return new Set(cp.items.map(i => i.id)).size === cp.items.length && shared.every(([id, d]) => cp.items.find(i => i.id === id).dose === d); })());
// a held episode contributes nothing; holds are asked of the existing path
pauseForFlag(S.rehab.active, 'assess', [{ q: 'gave way' }], 'Session stop', NOW);
cp = E.combinedPlan(S, { listFor, holdFor: p => rehabHolds({ rehab: { active: p } }).some(h => h.stop) });
ok('a paused episode offers nothing; the other one carries on', cp.held.length === 1 && cp.items.length > 0 && cp.items.every(i => i.episode !== E.openEpisodes(S)[0].id) && cp.review === false);
// an unknown programme blocks everything alongside it
S = { rehab: { active: plan('kneeOA'), history: [] } }; E.addEpisode(S, plan('madeUpProgramme', { startedAt: NOW - DAY }));
cp = E.combinedPlan(S, { listFor: p => (COND[p.cond] ? listFor(p) : []) });
ok('a programme this build does not know: nothing is offered alongside it, and a review is asked for', cp.items.length === 0 && cp.review && cp.rejected.every(x => x.why === 'unknown-programme-open'));
ok('one episode alone: its own list, untouched', (x => eq(E.combinedPlan(x, { listFor }).items.map(i => [i.id, i.dose]), listFor(x.rehab.active)) && E.combinedPlan(x, { listFor }).rejected.length === 0)({ rehab: { active: plan('kneeOA') } }));
ok('no episode: nothing offered and no review invented', (x => x.items.length === 0 && x.review === false)(E.combinedPlan({ rehab: {} }, { listFor })));

console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
