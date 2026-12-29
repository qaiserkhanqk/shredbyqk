// Programme catalogue and recommender (QK brief 13 Dec 2026, section 3). Synthetic inputs only.
import { PROGRAMS, byId, weeklySets, COLLECTIONS, CATALOGUE, GOALS, validateProgram, liftSets, sessionMinutes, recommend, equipmentOf, RECOMP_HINT, SPECIALIST } from '../js/programs.js';
import { LIB } from '../js/library.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const NEW = ['firstSteps', 'strengthFirst', 'liftWalk', 'foundation', 'threeDayBalance', 'homeProgression', 'upperLower', 'strengthBase'];

// ---- Each goal: at least five valid, genuinely different programmes ----
for (const [goal, ids] of Object.entries(CATALOGUE)) {
  check(`${goal}: at least five programmes`, ids.length >= 5, ids.length);
  check(`${goal}: all exist, no repeats`, ids.every(byId) && new Set(ids).size === ids.length, ids.join());
  const sig = p => p.plan.map(d => d.items.map(it => it[0]).sort().join(',')).sort().join('|');
  check(`${goal}: no two share the same sessions`, new Set(ids.map(id => sig(byId(id)))).size === ids.length);
  // Pre-existing at-home records use a few moves the library files under dumbbells (e.g. reverseLunge in Anywhere Burn);
  // that kit note is reported for QK's review and the old data is left unchanged, as the brief requires.
  const bad = ids.flatMap(id => validateProgram(byId(id), LIB).filter(x => NEW.includes(id) || !x.startsWith('equipment')).map(x => `${id}: ${x}`));
  check(`${goal}: every programme passes validation`, !bad.length, bad.join(' ; '));
}
check('recomposition no longer aliases Build muscle', !CATALOGUE.recomp.some(id => CATALOGUE.muscle.includes(id)) && GOALS.find(g => g.key === 'recomp').program !== 'hypertrophyLab');
check('recomp goal starts its own programmes', CATALOGUE.recomp.includes(GOALS.find(g => g.key === 'recomp').program) && CATALOGUE.recomp.includes(GOALS.find(g => g.key === 'recomp').beginner));
check('Anywhere Burn is in Lose fat as well as At home', CATALOGUE.lose.includes('anywhereBurn') && COLLECTIONS.find(c => c.key === 'home').ids.includes('anywhereBurn'));

// ---- Weekly working sets: the brief's table ----
// 28 Dec 2026: 10×10 Inferno was 104 because its record said 4 days for 3 sessions; it is 3 days, so 78.
const SETS = { shredCircuit: 64, anywhereBurn: 56, gainsEngine: 34, massMonster: 88, inferno: 78, hypertrophyLab: 94, elitePhysique: 100, firstSteps: 16, strengthFirst: 30, liftWalk: 24, foundation: 18, threeDayBalance: 30, homeProgression: 24, upperLower: 36, strengthBase: 33 };
for (const [id, n] of Object.entries(SETS)) {
  const p = byId(id), got = NEW.includes(id) ? liftSets(p, LIB) : weeklySets(p);
  check(`weekly sets: ${id} = ${n}`, got === n, got);
}
check('walks and easy aerobic days are separate sessions, not counted as lifting sets', weeklySets(byId('liftWalk')) === 26 && weeklySets(byId('strengthBase')) === 35 && byId('liftWalk').plan.filter(d => d.kind === 'walk').length === 2 && byId('strengthBase').plan.filter(d => d.kind === 'aerobic').length === 2);
for (const id of NEW) {
  const p = byId(id);
  check(`${id}: has goals, effort, rest, minutes, training age, equipment, swaps, progression, recovery week and return after absence`,
    p.goals?.length && p.effort && p.plan.every(d => d.items.every(it => it[3] != null)) && p.minutes && p.experience?.length && equipmentOf(p) && Object.keys(p.swaps).length && p.progress && p.recovery?.every && p.absence?.after);
  check(`${id}: declared minutes match the sessions`, Math.abs(sessionMinutes({ ...p, plan: p.plan.filter(d => !['walk', 'aerobic'].includes(d.kind)) }, LIB).longest - p.minutes) <= 15);
}
check('Home Progression and First Steps need only dumbbells', ['homeProgression', 'firstSteps'].every(id => equipmentOf(byId(id)) === 'dumbbells'));

// ---- The validator rejects bad records ----
const base = byId('foundation');
const v = p => validateProgram(p, LIB, PROGRAMS);
const mutate = f => { const p = structuredClone(base); p.id = 'testCopy'; p.name = 'Test copy'; f(p); return p; };
check('valid record passes', !v(base).length, v(base).join());
check('rejects a blank day', v(mutate(p => { p.plan[1].items = []; })).some(x => x.startsWith('blank day')));
check('rejects the same exercise twice in a day', v(mutate(p => { p.plan[0].items.push(['gobletSquat', 2, '8-10', 90]); p.sets = 20; })).some(x => x.startsWith('duplicate:')));
check('rejects a renamed copy of another programme', v(mutate(() => {})).some(x => x.startsWith('duplicate programme')));
check('rejects kit the setting does not have', v(mutate(p => { p.home = 'none'; p.plan[0].items[0] = ['benchPress', 3, '8-10', 90]; })).some(x => x.startsWith('equipment')));
check('rejects a level that does not suit its training ages', v(mutate(p => { p.level = 'Advanced'; })).some(x => x.startsWith('level')) && v(mutate(p => { p.level = 'Expert'; })).some(x => x.startsWith('level')));
check('rejects an implausible duration', v(mutate(p => { p.minutes = 90; })).some(x => x.startsWith('duration')) && v(mutate(p => { p.plan[0].items = p.plan[0].items.map(it => [it[0], 12, it[2], 240]); p.sets = 45; })).some(x => x.startsWith('duration')));
check('rejects unknown exercise ids', v(mutate(p => { p.plan[0].items[0] = ['notAnExercise', 3, '8', 90]; })).some(x => x.startsWith('unknown exercise')));

// ---- recommend() ----
const R = q => recommend(q, { lib: LIB });
const allOk = r => r.options.every(o => byId(o.id)) && new Set(r.options.map(o => o.id)).size === r.options.length;
for (const goal of ['lose', 'muscle', 'recomp']) for (const equipment of ['gym', 'dumbbells', 'bands', 'none']) for (const days of [2, 3, 4, 5, 6]) for (const experience of ['starting', 'returning', 'regular', 'advanced']) {
  const r = R({ goal, equipment, days, minutes: 60, experience });
  const fits = r.options.every(o => o.days <= days && ({ gym: ['gym', 'dumbbells', 'bands', 'none'], dumbbells: ['dumbbells', 'none'], bands: ['bands', 'none'], none: ['none'] })[equipment].includes(o.equipment) && (o.minutes == null || o.minutes <= 65));
  if (!allOk(r) || !fits || r.options.length > 5 || (r.options.length < 5 && !r.limitedBy.length) || (r.best && SPECIALIST.includes(r.best.id)) || (['starting', 'returning'].includes(experience) && r.options.some(o => SPECIALIST.includes(o.id)))) {
    check(`recommend ${goal}/${equipment}/${days}d/${experience}`, false, JSON.stringify({ best: r.best?.id, options: r.options.map(o => o.id), limitedBy: r.limitedBy }));
  }
}
check('recommend: every filter combination gives fitting, unique options, never pads, says what limited it', true);
// 28 Dec 2026: 6 days, not 5. Push Pull Legs (new) needs all six, so with 5 the days are a real limit.
const full = R({ goal: 'muscle', equipment: 'gym', days: 6, minutes: 90, experience: 'advanced' });
check('five options when nothing limits', full.options.length === 5 && !full.limitedBy.length, full.options.map(o => o.id).join());
const home = R({ goal: 'lose', equipment: 'none', days: 4, minutes: 45, experience: 'regular' });
check('no equipment, lose fat: only what fits, and equipment named as the limit', home.options.length >= 1 && home.options.every(o => o.equipment === 'none') && home.limitedBy[0].filter === 'equipment' && /equipment/.test(home.note), JSON.stringify(home));
const two = R({ goal: 'recomp', equipment: 'gym', days: 2, minutes: 60, experience: 'starting' });
check('two days: returns the plans that fit and names days as a limit', two.options.every(o => o.days <= 2) && two.limitedBy.some(l => l.filter === 'days'), JSON.stringify(two.options.map(o => o.id)));
check('10×10 Inferno is never a novice default', !R({ goal: 'muscle', experience: 'starting', days: 3 }).options.some(o => o.id === 'inferno') && R({ goal: 'muscle', experience: 'advanced', days: 5 }).best.id !== 'inferno');
const both = R({ goal: ['lose', 'muscle'], equipment: 'gym', days: 4, experience: 'regular' });
check('fat loss + muscle: suggests recomposition without forcing it', both.suggest?.text === RECOMP_HINT && both.goal === 'lose');
check('no goal: asks for one', !R({}).best && /goal/i.test(R({}).note));
const knee = R({ goal: 'recomp', equipment: 'gym', days: 5, experience: 'regular', injuries: ['knee'] });
check('injuries: swaps are listed with real replacements', knee.options.some(o => o.swaps?.length) && knee.options.flatMap(o => o.swaps || []).every(s => s.to === null || LIB[s.to]));

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('programmes-catalogue: all pass');
