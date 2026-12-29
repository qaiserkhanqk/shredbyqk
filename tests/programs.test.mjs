// Programs: every exercise exists, each program is distinct, and rep targets feed the progression engine.
import { PROGRAMS, scheme, weeklySets, currentDay, byId, GOALS, pickProgram, defaultDays, COLLECTIONS, collectionOf, recommend, CATALOGUE } from '../js/programs.js';
import { LIB } from '../js/library.js';
import { nextFor } from '../js/progression.js';
import { homeProgramFor } from '../js/bodybuild.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

check('at least 10 programs (14 core + home programs)', PROGRAMS.length >= 10, PROGRAMS.length);
check('unique ids and names', new Set(PROGRAMS.map(p => p.id)).size === PROGRAMS.length && new Set(PROGRAMS.map(p => p.name)).size === PROGRAMS.length);
const missing = PROGRAMS.flatMap(p => p.plan.flatMap(dd => dd.items.filter(it => !LIB[it[0]]).map(it => `${p.id}:${it[0]}`)));
check('every exercise is in the library', !missing.length, missing.join(' '));
check('every program has days, a method and a tagline', PROGRAMS.every(p => p.plan.length && p.method && p.tagline && p.days && p.weeks));
for (const want of ['Power building', 'Fat loss', 'Muscle building', 'Powerlifting', 'Gains', 'HYROX', 'Hybrid', 'Plyometrics', 'Olympic lifting', 'Strength & conditioning'])
  check(`has a ${want} program`, PROGRAMS.some(p => p.goal.startsWith(want)));
const vols = PROGRAMS.map(weeklySets);
check('different volumes across programs', new Set(vols.map(Math.round)).size >= PROGRAMS.length - 2, vols.map(Math.round).join());
const sig = p => p.plan.flatMap(dd => dd.items.map(it => it[0] + it[2])).sort().join();
check('no two programs have the same exercises and reps', new Set(PROGRAMS.map(sig)).size === PROGRAMS.length);

check('scheme: fixed reps', JSON.stringify(scheme(5, '3')) === '{"sets":5,"lo":3,"hi":3}');
check('scheme: rep range', JSON.stringify(scheme(3, '8-12')) === '{"sets":3,"lo":8,"hi":12}');
check('scheme: time or distance → none', scheme(3, '30s') === null && scheme(1, '1 km') === null && scheme(3, '10/side') === null);

// Program days rotate as training days are logged.
const P = byId('powerPump');
check('starts on day 1', currentDay(P, { log: [] }).index === 0);
check('moves on after a logged day', currentDay(P, { log: [{ day: 0, at: Date.now() - 2 * 864e5 }] }).index === 1);
check('stays on today once logged today', currentDay(P, { log: [{ day: 2, at: Date.now() }] }).doneToday === true);
check('wraps around', currentDay(P, { log: [{ day: 3, at: Date.now() - 864e5 }] }).index === 0);

// Program reps drive the progression: 10×10 at the same weight; add when all 10 sets are clean.
const T = Date.UTC(2026, 9, 1), sets = n => Array.from({ length: n }, (_, i) => ({ ex: 'squat', at: T + i * 6e4, kg: 60, reps: 10, good: 10, vl: 0.15, target: 10 }));
let r = nextFor(LIB.squat, sets(10), { scheme: scheme(10, '10') });
check('10×10: all clean → +5 kg, still 10 × 10', r.kg === 65 && r.sets === 10 && r.reps === 10 && r.action === 'add', JSON.stringify(r));
r = nextFor(LIB.squat, sets(4).map((s, i) => ({ ...s, reps: i < 1 ? 6 : 5, good: 5 })), { scheme: scheme(4, '4-6') });
check('range on a barbell lift: double progression inside the range', r.kg === 60 && r.reps === 6 && r.action === 'reps', JSON.stringify(r));

// Sign-up goal → program.
check('every goal starts a real program', GOALS.every(g => byId(g.program) && (!g.beginner || byId(g.beginner))));
// Home muscle programmes are reached by goal + where they train (js/bodybuild.js homeProgramFor), not by a goal of their own.
// Brief section 3 (13 Dec 2026): each goal now has five catalogue options shown through recommend() ("Compare plans"),
// so a catalogue programme counts as reachable from its goal too, not only the one a goal starts by default.
const inCatalogue = p => Object.values(CATALOGUE).some(ids => ids.includes(p.id));
// 28 Dec 2026 (js/goalplans.js): the goal's plan now also depends on training age, so every age is tried too.
const AGES = ['starting', 'returning', 'regular', 'advanced'], byAge = p => GOALS.some(g => AGES.some(experience => [2, 3, 4, 5, 6].some(days => pickProgram(g.key, false, { experience, days }) === p.id) || ['none', 'dumbbells', 'bands'].some(place => homeProgramFor(place, g.key, experience) === p.id)));
const reach = p => inCatalogue(p) || byAge(p) || GOALS.some(g => g.program === p.id || g.beginner === p.id || ['none', 'dumbbells', 'bands'].some(place => homeProgramFor(place, g.key) === p.id));
check('every program except the 10×10 specialist block is reachable from a goal', PROGRAMS.filter(p => p.id !== 'inferno').every(reach), PROGRAMS.filter(p => !reach(p)).map(p => p.id).join());
check('HYROX goal → Race Ready', pickProgram('hyrox') === 'raceReady' && pickProgram('hyrox', true) === 'raceReady');
check('new to lifting, build muscle → Gains Engine', pickProgram('muscle', true) === 'gainsEngine' && pickProgram('muscle') === 'hypertrophyLab');
check('default days spread through the week', defaultDays(3).join() === '1,3,5' && defaultDays(4).length === 4);
// Train tab collections: every program in exactly one home collection, no unknown ids.
// Brief section 3 (13 Dec 2026): Anywhere Burn may appear in Lose fat as well as At home, so a collection's `shared`
// ids are a second listing and do not count against "exactly one".
const inColl = COLLECTIONS.flatMap(c => c.ids.filter(id => !(c.shared || []).includes(id)));
check('collections: every program in exactly one collection', PROGRAMS.every(p => inColl.filter(x => x === p.id).length === 1), PROGRAMS.filter(p => inColl.filter(x => x === p.id).length !== 1).map(p => p.id).join());
check('collections: Anywhere Burn is in Lose fat and At home, and its home collection is At home', COLLECTIONS.find(c => c.key === 'lean').ids.includes('anywhereBurn') && collectionOf('anywhereBurn').key === 'home');
check('recommend() reaches the specialist block only for advanced lifters', recommend({ goal: 'muscle', experience: 'advanced', days: 5 }, { lib: LIB }).options.some(o => o.id === 'inferno') && !recommend({ goal: 'muscle', experience: 'starting', days: 5 }, { lib: LIB }).options.some(o => o.id === 'inferno'));
check('collections: no unknown program ids', inColl.every(byId));
check('collections: lookup', collectionOf('massMonster').key === 'muscle' && collectionOf('nope') === null);
check('new programs: Strength Builder, Mass Monster, Elite Physique', ['strengthBuilder', 'massMonster', 'elitePhysique'].every(byId));
check('goals: get stronger → Strength Builder, bigger → Mass Monster, aesthetic → Elite Physique', pickProgram('strength') === 'strengthBuilder' && pickProgram('mass') === 'massMonster' && pickProgram('physique') === 'elitePhysique' && pickProgram('powerlifting') === 'platformPrep');
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('programs: all pass');
