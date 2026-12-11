// Muscle building at home with no equipment or bands only (js/bodybuild.js).
import { LIB } from '../js/library.js';
import { byId, PROGRAMS } from '../js/programs.js';
import * as FREQ from '../js/frequency.js';
import * as P from '../js/personal.js';
import { youthItems } from '../js/youth.js';
import { fitItem, HARDER } from '../js/reprange.js';
import { BODY_EXERCISES, BODY_PROGRAMS, homeProgramFor } from '../js/bodybuild.js';
import { EXERCISES } from '../js/exercises.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

// Choosing the programme.
ok('muscle + nothing → Bodyweight Builder', homeProgramFor('none', 'muscle') === 'bodyBuild');
ok('recomp + bands → Band Builder', homeProgramFor('bands', 'recomp') === 'bandBuild');
ok('mass, physique, power building count', ['mass', 'physique', 'powerbuild'].every(g => homeProgramFor('none', g) === 'bodyBuild'));
ok('fat loss + nothing → Anywhere Burn', homeProgramFor('none', 'lose') === 'anywhereBurn');
ok('strength + bands → Band Strong', homeProgramFor('bands', 'strength') === 'bandStrong');
ok('dumbbells → Dumbbell Den', homeProgramFor('dumbbells', 'muscle') === 'dumbbellDen');
ok('gym → null', homeProgramFor('gym', 'muscle') === null && homeProgramFor(undefined, 'muscle') === null);
ok('in PROGRAMS', BODY_PROGRAMS.every(p => byId(p.id) === p) && PROGRAMS.includes(byId('bodyBuild')));
ok('days can be re-packed', FREQ.canAdapt(byId('bodyBuild')) && FREQ.canAdapt(byId('bandBuild')));

// Library: every new exercise is there, with muscles, equipment, a guide, and a camera check only from an existing pattern.
for (const [id, , muscles, eq, pattern, extra] of BODY_EXERCISES) {
  ok(`${id} in library`, LIB[id] && LIB[id].muscles[0] === muscles[0] && LIB[id].equipment === eq);
  ok(`${id} guide`, extra.guide && extra.guide.length > 40);
  ok(`${id} pattern exists`, !pattern || !!EXERCISES[pattern], pattern);
  if (extra.easier) ok(`${id} easier version exists and needs nothing`, LIB[extra.easier] && P.canDo(LIB, extra.easier, ['none']), extra.easier);
}
// Every new exercise has a no-equipment swap (bands → bodyweight), and goes when a sore area rules it out.
for (const [id] of BODY_EXERCISES) {
  const { items } = P.personalDay([[id, 3, '10', 60]], LIB, { have: ['none'] });
  ok(`${id}: something to do with no equipment`, items.length === 1 && P.canDo(LIB, items[0][0], ['none']), items);
}
for (const [id, area] of [['shrimpSquat', 'knee'], ['assistedPistol', 'hip'], ['pseudoPlanchePushUp', 'wrist'], ['elevatedPikePushUp', 'shoulder'], ['chairDip', 'elbow'], ['chairBulgarian', 'knee']]) {
  ok(`${id} avoided with a sore ${area}`, P.hurts(LIB, id, [area]));
  const { items } = P.personalDay([[id, 3, '10', 60]], LIB, { have: ['none'], pain: [area] });
  ok(`${id} swapped with a sore ${area}`, items.filter(it => !/^Rehab/.test(it[4] || '')).every(it => it[0] !== id && !P.hurts(LIB, it[0], [area])), items);
}

// Weekly sets: chest, back and quads at 10+ on every day count; under the session and new-lifter limits.
const primary = id => LIB[id]?.muscles?.[0];
for (const pid of ['bodyBuild', 'bandBuild']) for (const n of [3, 4, 5, 6]) {
  const p = FREQ.adapt(byId(pid), n, LIB), ws = FREQ.muscleSets(p, LIB);
  ok(`${pid} ${n} days: chest, back, quads 10+`, ['Chest', 'Back', 'Quads'].every(m => ws[m] >= 10), ws);
  ok(`${pid} ${n} days: no muscle over 20`, Object.values(ws).every(v => v <= 20), ws);
  for (const d of p.plan) {
    const per = {}; for (const it of d.items) per[primary(it[0])] = (per[primary(it[0])] || 0) + it[1];
    ok(`${pid} ${n} ${d.name}: ≤ 12 sets a muscle`, Object.values(per).every(v => v <= 12), per);
  }
}
// Bands are used when declared; the bodyweight one needs nothing.
const eqs = pid => byId(pid).plan.flatMap(d => d.items.map(it => LIB[it[0]].equipment));
ok('Bodyweight Builder: everything doable with no equipment', byId('bodyBuild').plan.every(d => d.items.every(it => P.canDo(LIB, it[0], ['none']))));
ok('Band Builder: band moves in every upper and lower day', byId('bandBuild').plan.every(d => d.items.some(it => LIB[it[0]].equipment === 'Band')));
ok('Band Builder: everything doable with bands', byId('bandBuild').plan.every(d => d.items.every(it => P.canDo(LIB, it[0], ['bands']))));
ok('Band Builder uses 8+ band moves', eqs('bandBuild').filter(e => e === 'Band').length >= 8);

// Hard enough: rep ranges stay in the muscle range, and the notes ask for slow, paused or 1.5 reps near failure.
for (const p of BODY_PROGRAMS) {
  const items = p.plan.flatMap(d => d.items), notes = items.map(it => it[4] || '').join(' ');
  ok(`${p.id}: slow lowering, pauses, 1.5 reps, near failure`, /3 seconds/.test(notes) && /Pause/.test(notes) && /1\.5 reps/.test(notes) && /short of failure/.test(notes));
  ok(`${p.id}: reprange leaves the ranges alone`, items.every(it => fitItem(it, LIB)[2] === it[2]), items.filter(it => fitItem(it, LIB)[2] !== it[2]));
  ok(`${p.id}: no banned words or promises`, !/unlock|elevate|revolutionis|game.?changer|guarantee|in \d+ weeks/i.test([p.name, p.tagline, p.method, ...p.plan.flatMap(d => [d.name, d.focus, ...d.items.map(it => it[4] || '')]), ...BODY_EXERCISES.flatMap(e => [e[1], e[5].guide])].join(' '))); // user-visible text, not ids
}
// Harder versions are offered once reps are easy.
ok('harder: deficit push-up → archer', /Archer/.test(HARDER.deficitPushUp) && /Shrimp/.test(HARDER.chairBulgarian));

// New lifters start on easier versions; nobody else does; month two is the full programme.
const upB = byId('bodyBuild').plan[2].items, lowB = byId('bodyBuild').plan[3].items;
const newUp = P.startItems(upB, LIB, { experience: 'new' }, 1).map(it => it[0]);
ok('new: pseudo-planche → wide push-up', newUp.includes('xWidePushUp') && !newUp.includes('pseudoPlanchePushUp'), newUp);
ok('new: no duplicates', new Set(newUp).size === newUp.length, newUp);
ok('new: pistol → walking lunge', P.startItems(lowB, LIB, { experience: 'new' }, 1).some(it => it[0] === 'xBodyweightWalkingLunge'));
ok('experienced: unchanged', P.startItems(upB, LIB, { experience: 'some', age: 30 }, 1) === upB);
ok('new, month two: full programme', P.startItems(upB, LIB, { experience: 'new' }, 2) === upB);
ok('easier swap skips one already in the day', P.startItems([['deficitPushUp', 3, '8', 60], ['pushUp', 3, '10', 60]], LIB, { experience: 'new' }, 1)[0][0] === 'deficitPushUp');

// Under 18: further from failure; adults unchanged.
const teen = youthItems(upB, LIB, { age: 15 }), adult = youthItems(upB, LIB, { age: 30 });
ok('under 18: 2–3 reps short of failure', teen.some(it => /2–3 reps short/.test(it[4] || '')) && !teen.some(it => /1–2 reps short/.test(it[4] || '')), teen);
ok('under 18: same exercises, sets and reps', teen.every((it, i) => it[0] === upB[i][0] && it[1] === upB[i][1] && it[2] === upB[i][2]));
ok('adults unchanged', adult === upB);

console.log(`bodybuild: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
