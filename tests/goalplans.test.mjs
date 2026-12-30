// The programmes for every goal and level (js/goalplans.js, QK 28 Dec 2026): complete, balanced, inside the volume and
// time limits, reached by the real picker, and run for 12 weeks by made-up members through the real engine.
import assert from 'node:assert/strict';
import { GOAL_PLANS, MAIN_LIFTS, mainLoad } from '../js/goalplans.js';
import { PROGRAMS, byId, validateProgram, setsPerMuscle, pickProgram, recommend, missedSwap, currentDay, EXPERIENCE, CATALOGUE, COLLECTIONS, pickerGroups } from '../js/programs.js';
import { homeProgramFor } from '../js/bodybuild.js';
import { plannedMuscles, programCheck } from '../js/program-check.js';
import { LIB } from '../js/library.js';
import { nextBlock, compliance, isFastLift, sameJob } from '../js/refresh.js';
import { nextFor, liftClass } from '../js/progression.js';
import { scheme, smallSteps, GOALS, ADULT_ONLY, offerYouthPlan, suitsExperience } from '../js/programs.js';
import { isBeginner } from '../js/train-guard.js';
import { isYouth, youthItems } from '../js/youth.js';
import { planRows } from '../js/brief.js';
import { withLoad } from '../js/startweight.js';
import { lighterStart } from '../js/beginnerstart.js';
import * as FREQ from '../js/frequency.js';
import * as P from '../js/personal.js';
import * as R from '../js/running.js';
import { runWeek, planLength, planLevelFor, raceTiming } from '../js/run-adapter.js';
import { raceConfig, raceLine } from '../js/signup-flow.js';
import { halfFirst } from '../js/run-adapter.js';
import { hybridWeek } from '../js/hybrid.js';
import { fullSession, EASY_DAYS } from '../tools/programmes/full-session.mjs';

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.log(`FAIL ${name}\n     ${e.message}`); process.exitCode = 1; } };
const DAY = 864e5, phase = b => ['base', 'volume', 'strength'][(b - 1) % 3], lifting = p => p.plan.filter(d => !EASY_DAYS.has(d.kind)), muscle = id => LIB[id].muscles[0];
const MAX_WEEK = { Beginner: 20, Intermediate: 30, Advanced: 30 }, MAX_SESSION = 12; // the limits in tools/domaintrain/training.mjs

t('14 new plans, each valid, with a level, days, weeks, effort, progression, a lighter week and swaps', () => {
  assert.equal(GOAL_PLANS.length, 14); // 13 until 29 Dec 2026, when QK asked for a bodybuilding split (bodySplit)
  for (const p of GOAL_PLANS) { assert.deepEqual(validateProgram(p, LIB), [], p.id); assert.ok(p.weeks >= 8 && p.weeks <= 12, p.id); assert.ok(Object.keys(p.swaps).length >= 3, p.id);
    for (const d of p.plan) for (const it of d.items) assert.ok(it[3] != null && it[2], `${p.id} ${it[0]}`); }
});
t('every session: warm-up, main and supplementary lifts, the Big Three once, one or more abs exercise, a stretch for that day', () => {
  for (const p of [...GOAL_PLANS, byId('inferno')]) for (const [i, d] of p.plan.entries()) {
    const s = fullSession(d, i), at = `${p.id} ${d.name}`; if (EASY_DAYS.has(d.kind)) continue;
    assert.ok(s.warmup.length >= 3, at); assert.ok(s.lifts.length >= 3, at); assert.ok(s.stretch.length >= 4, at); assert.ok(s.abs.length >= 1, at);
    const ids = [...s.lifts, ...s.core].map(x => x[0]); assert.equal(new Set(ids).size, ids.length, at + ' repeats');
    for (const b of ['mcgillCurlUp', 'sidePlank', 'birdDog']) assert.equal(ids.filter(x => x === b).length, 1, at + ' ' + b);
    assert.ok(s.minutes.total <= 90, `${at} ${s.minutes.total} min`); if (p.level === 'Beginner') assert.ok(s.minutes.total <= 70, `${at} ${s.minutes.total} min`);
  }
});
t('weekly sets stay inside the limit for the level, and no session puts more than 12 sets on one muscle', () => {
  for (const p of GOAL_PLANS) {
    for (const [m, v] of Object.entries(setsPerMuscle(p, LIB))) if (m !== 'Core') assert.ok(v <= MAX_WEEK[p.level], `${p.id} ${m} ${v}`);
    for (const d of lifting(p)) { const c = {}; for (const it of d.items) c[muscle(it[0])] = (c[muscle(it[0])] || 0) + it[1]; for (const [m, v] of Object.entries(c)) assert.ok(v <= MAX_SESSION, `${p.id} ${d.name} ${m} ${v}`); }
  }
});
t('size and power-building plans reach 10 sets a week for every main muscle; the fat-loss plans do for chest, back and legs', () => {
  for (const p of GOAL_PLANS) if (/Muscle|Power building/.test(p.goal)) assert.deepEqual(programCheck(p, LIB).under, [], p.id);
  for (const id of ['leanUpperLower', 'leanPushPullLegs']) { const m = Object.fromEntries(plannedMuscles(byId(id), LIB).map(x => [x.muscle, x.planned])); for (const k of ['Chest', 'Back', 'Quads', 'Hamstrings']) assert.ok(m[k] >= 10, `${id} ${k} ${m[k]}`); }
});
t('balanced: pulling is at least 75% of pressing, and hips and hamstrings at least 60% of quads', () => {
  for (const p of GOAL_PLANS) { if (p.goal === 'Olympic lifting') continue; const s = setsPerMuscle(p, LIB), g = k => s[k] || 0;
    // The main muscle of a floor press or a pike push-up is filed as triceps or shoulders, so pressing is chest + shoulder + triceps compounds.
    const press = lifting(p).flatMap(d => d.items).filter(it => /press|bench|pushup|dip/i.test(it[0]) && !/legpress/i.test(it[0])).reduce((a, it) => a + it[1], 0);
    const pull = lifting(p).flatMap(d => d.items).filter(it => muscle(it[0]) === 'Back' || /facePull|rearDelt/.test(it[0])).reduce((a, it) => a + it[1], 0);
    assert.ok(pull >= press * 0.75, `${p.id} pull ${pull} press ${press}`); assert.ok(g('Hamstrings') + g('Glutes') + p.plan.flatMap(d => d.items).filter(it => it[0] === 'deadlift').reduce((a, it) => a + it[1], 0) /* filed under Back */ >= g('Quads') * 0.6, `${p.id} posterior`); }
});
t('heavy lifts come first and rest 2 minutes or more; no working set rests under 45 s', () => {
  for (const p of GOAL_PLANS) for (const d of lifting(p)) { const s = scheme(1, d.items[0][2]); if (s && s.hi <= 6 && !p.home && !LIB[d.items[0][0]].kind) assert.ok(d.items[0][3] >= 120, `${p.id} ${d.name}`); for (const it of d.items) assert.ok(it[3] >= 45, `${p.id} ${it[0]} ${it[3]}`); }
});
t('beginners get no nordics, deficit pulls, jumps or sets under 3 reps', () => {
  for (const p of GOAL_PLANS.filter(x => x.level === 'Beginner')) for (const it of p.plan.flatMap(d => d.items)) { assert.ok(LIB[it[0]].kind !== 'plyo' && it[0] !== 'nordic', `${p.id} ${it[0]}`); const s = scheme(1, it[2]); if (s) assert.ok(s.lo >= 3, `${p.id} ${it[0]}`); }
});
t('power is kept short: 24 reps or fewer of any fast lift in a session', () => {
  for (const p of PROGRAMS.filter(x => x.goal === 'Olympic lifting')) for (const d of p.plan) for (const it of d.items) if (isFastLift(it[0])) assert.ok(it[1] * +it[2] <= 24, `${p.id} ${it[0]}`);
});

t('powerlifting and power building: every main lift has sets, reps and a percentage in each month, and room for three build-up sets', () => {
  const strong = PROGRAMS.filter(p => ['Powerlifting', 'Power building'].includes(p.goal)); assert.ok(strong.length >= 6);
  for (const p of strong) { let cur = { block: 1, plan: p.plan }; const seen = new Set();
    for (let b = 1; b <= 3; b++) { if (b > 1) cur = nextBlock(p, cur, { lib: LIB, compliance: 1, clean: 1 });
      cur.plan.forEach((d, i) => { const big = d.items.filter(it => MAIN_LIFTS.includes(it[0]));
        for (const it of big) { seen.add(it[0]); const l = mainLoad(it[2]); assert.ok(l && l.lo >= 60 && l.hi <= 90 && l.lo <= l.hi, `${p.id} ${it[0]} ${it[2]}`); assert.ok(it[1] >= 2 && it[1] <= 8, `${p.id} ${it[1]}`); }
        // One minute a build-up set is already in the day's time; half, three quarters and 90% before a heavy lift need about two.
        if (b === 1 && big.length) assert.ok(fullSession(d, i).minutes.total + 3 * big.length <= 100, `${p.id} ${d.name} ${fullSession(d, i).minutes.total}`); }); }
    assert.deepEqual([...seen].sort(), [...MAIN_LIFTS].sort(), p.id); }
  assert.deepEqual(mainLoad('4-6'), { lo: 77, hi: 83 }); assert.equal(mainLoad('30s'), null);
});

// ---- The app picks ----
t('powerlifting, power building and Olympic lifting: the plan follows the level and the days', () => {
  const pick = (g, experience, days) => pickProgram(g, false, { experience, days });
  assert.deepEqual(EXPERIENCE.map(e => pick('powerlifting', e, 4)), ['firstThreeLifts', 'firstThreeLifts', 'bigThreeBuilder', 'platformPrep']);
  assert.deepEqual(EXPERIENCE.map(e => pick('olympic', e, 4)), ['liftSchool', 'liftSchool', 'barSpeed', 'fullLifts']); assert.equal(pick('olympic', 'advanced', 3), 'barSpeed');
  assert.deepEqual(EXPERIENCE.map(e => pick('powerbuild', e, 5)), ['gainsEngine', 'gainsEngine', 'powerPump', 'heavyFive']); assert.equal(pick('powerbuild', 'regular', 3), 'heavyThree'); assert.equal(pick('powerbuild', 'advanced', 4), 'powerPump');
  assert.equal(pickProgram('powerlifting'), 'platformPrep'); // no training age on file: as before
});
t('at home: the kit and the level pick the plan; with no training age nothing changes', () => {
  assert.equal(homeProgramFor('none', 'muscle', 'starting'), 'homeStart'); assert.equal(homeProgramFor('dumbbells', 'lose', 'starting'), 'dumbbellStart'); assert.equal(homeProgramFor('bands', 'muscle', 'starting'), 'bandStrong');
  assert.equal(homeProgramFor('none', 'muscle', 'advanced'), 'bodyweightHard'); assert.equal(homeProgramFor('dumbbells', 'muscle', 'advanced'), 'dumbbellHard'); assert.equal(homeProgramFor('none', 'lose', 'advanced'), 'anywhereBurn');
  assert.equal(homeProgramFor('dumbbells', 'recomp', 'regular'), 'homeProgression'); assert.equal(homeProgramFor('none', 'muscle', 'regular'), 'bodyBuild'); assert.equal(homeProgramFor('gym', 'muscle', 'advanced'), null);
});
t('nobody starting out or returning is given an intermediate or advanced plan, for any goal, place or days', () => {
  for (const g of ['lose', 'muscle', 'recomp', 'powerlifting', 'powerbuild', 'olympic', 'strength']) for (const e of ['starting', 'returning']) for (const place of ['gym', 'dumbbells', 'bands', 'none']) for (const days of [2, 3, 4, 5, 6]) {
    const id = homeProgramFor(place, g, e) || recommend({ goal: g, equipment: place, days, experience: e }, { lib: LIB }).best?.id || pickProgram(g, true, { experience: e, days });
    assert.ok(['Beginner', 'All levels'].includes(byId(id).level), `${g}/${place}/${e}/${days} → ${id}`); }
});
t('5 or more splits for muscle and fat loss, 3 or more for the other lifting goals, and never more than 5 to compare', () => {
  const by = g => PROGRAMS.filter(p => p.goal === g).length; assert.ok(CATALOGUE.muscle.length >= 5 && CATALOGUE.lose.length >= 5 && CATALOGUE.recomp.length >= 3);
  for (const g of ['Powerlifting', 'Power building', 'Olympic lifting']) assert.ok(by(g) >= 3, g);
  for (const goal of ['lose', 'muscle']) for (const experience of EXPERIENCE) assert.ok(recommend({ goal, experience, days: 6, equipment: 'gym' }, { lib: LIB }).options.length <= 5);
});

t('Change programme: the recommended plan is on top, and nothing above their level is listed', () => {
  for (const [goal, place] of [['powerlifting', 'gym'], ['muscle', 'gym'], ['muscle', 'none'], ['lose', 'dumbbells'], ['olympic', 'gym']]) for (const experience of EXPERIENCE) {
    const recId = homeProgramFor(place, goal, experience) || pickProgram(goal, false, { experience, days: 4 }), g = pickerGroups({ goal, place, experience, recId }); assert.equal(g[0].list[0].id, recId, `${goal} ${place} ${experience}`);
    if (experience === 'starting') assert.ok(g.every(x => x.list.every(p => p.id === recId || ['Beginner', 'All levels'].includes(p.level))));
  }
  assert.equal(pickerGroups({}).flatMap(g => g.list).filter((p, i, a) => a.indexOf(p) === i).length, PROGRAMS.length - 2); // no training age on file: all but the two race and hybrid plans, which have their own door
  assert.ok(!pickerGroups({ currentId: 'massMonster' }).some(g => g.list.some(p => p.id === 'massMonster')));
});

// ---- Twelve weeks with made-up members, through the real engine ----
const PEOPLE = [
  { who: 'well', pain: [], miss: 0 }, { who: 'sore knee', pain: ['knee'], miss: 0 }, { who: 'sore lower back', pain: ['back'], miss: 0 }, { who: 'sore shoulder', pain: ['shoulder'], miss: 0 }, { who: 'misses one in three', pain: [], miss: 3 },
];
t('at home nothing in a new plan needs swapping for its own kit, and a beginner keeps the easier push-up', () => {
  for (const p of [...GOAL_PLANS.filter(x => x.home), byId('firstSteps')]) for (const d of p.plan) assert.deepEqual(P.personalDay(d.items, LIB, { have: [p.home] }).swaps, [], `${p.id} ${d.name}`);
});
t('a sore knee is never offered a cutting, shuffling or jumping drill', () => { for (const id of ['cutDrill', 'lateralShuffle', 'ghosting', 'sprawl', 'jumpSquat', 'accelSprint', 'ySnatch', 'yCleanAndJerk', 'ySplitJerk']) assert.ok(P.hurts(LIB, id, ['knee']), id); });
t('the pain areas used here are ones the app knows', () => { for (const x of PEOPLE.flatMap(p => p.pain)) assert.ok(P.PAIN[x], `${x} not in ${Object.keys(P.PAIN)}`); });
t('12 weeks for every new plan: weights only follow good sets, months refresh, and every day stays safe and full', () => {
  for (const def of GOAL_PLANS) for (const who of PEOPLE) {
    const exp = def.level === 'Beginner' ? 'new' : 'regular', profile = { age: 34, experience: exp, trainingAge: def.level === 'Beginner' ? 'starting' : def.level === 'Advanced' ? 'advanced' : 'regular', heightCm: 175, weightKg: 78, pain: who.pain };
    const have = def.home ? [def.home] : null /* a full gym */, sessions = [], active = { log: [], start: 0 }; let cur = { block: 1, plan: def.plan }, slot = 0; const T0 = Date.UTC(2027, 0, 4, 9);
    const kgOf = id => ({ 'big-lower': 40, 'big-upper': 30, mid: 12, small: 6 })[liftClass(LIB[id])] || 0, top = {};
    for (let wk = 0; wk < 12; wk++) {
      if (wk && wk % 4 === 0) { const now = T0 + wk * 7 * DAY; cur = nextBlock(def, cur, { lib: LIB, compliance: compliance(active, def.days, { now }), clean: 1, avoid: [] }); }
      const week = {};
      for (let k = 0; k < def.days; k++, slot++) {
        if (who.miss && slot % who.miss === who.miss - 1) continue;
        const at = T0 + (wk * 7 + Math.floor(k * 7 / def.days)) * DAY, day = cur.plan[slot % cur.plan.length], where = `${def.id} · ${who.who} · week ${wk + 1} · ${day.name}`;
        active.log.push({ day: slot % cur.plan.length, at }); if (EASY_DAYS.has(day.kind)) continue;
        const ok = id => P.canDo(LIB, id, have) && !P.hurts(LIB, id, who.pain);
        let items = P.personalDay(P.startItems(day.items, LIB, profile, cur.block), LIB, { have, pain: who.pain }).items;
        items = lighterStart(items, { profile, sessions, lib: LIB, ok, now: at });
        const work = items.filter(it => !/^Rehab/.test(it[4] || '')); assert.ok(work.length >= 2, `${where}: only ${work.length} exercises`);
        for (const it of work) {
          assert.ok(!P.hurts(LIB, it[0], who.pain), `${where}: ${it[0]} loads a sore area`); assert.ok(P.canDo(LIB, it[0], have), `${where}: ${it[0]} needs kit`); assert.ok(it[1] >= 1 && it[1] <= 8, `${where}: ${it[1]} sets of ${it[0]}`);
          const m = muscle(it[0]); week[m] = (week[m] || 0) + it[1]; const s = scheme(it[1], it[2]); if (!s) continue;
          if (isFastLift(it[0])) assert.ok(s.hi <= 4, `${where}: ${it[0]} for ${it[2]}`);
          const cls = liftClass(LIB[it[0]]); if (!cls) continue;
          const nx = nextFor(LIB[it[0]], sessions, { scheme: s, now: at, beginner: exp === 'new' }), kg = nx?.kg ?? kgOf(it[0]); assert.ok(kg >= 0 && Number.isFinite(kg), `${where}: ${it[0]} ${kg}`);
          if (top[it[0]]) assert.ok(kg <= top[it[0]] * 1.35 + 10, `${where}: ${it[0]} jumps ${top[it[0]]} → ${kg}`); top[it[0]] = Math.max(top[it[0]] || 0, kg);
          for (let q = 0; q < it[1]; q++) sessions.push({ ex: it[0], at: at + q * 6e4, kg, reps: Math.min(s.hi, s.lo + (wk % 4)), good: Math.min(s.hi, s.lo + (wk % 4)), vl: 0.12, target: s.lo });
        }
      }
      for (const [m, v] of Object.entries(week)) if (!['Core', 'Full body'].includes(m)) assert.ok(v <= (def.goal === 'Olympic lifting' ? 34 /* the library files every clean and snatch under hamstrings */ : MAX_WEEK[def.level] + 4), `${def.id} · ${who.who} · week ${wk + 1}: ${m} ${v} sets`); // +4: the set a good month adds to the two main lifts
    }
    if (!who.miss) assert.ok(cur.block === 3, def.id);
  }
});
t('months 1 to 4: every slot keeps its job, easy days stay easy, and a beginner keeps the same Olympic lifts', () => {
  for (const p of [...GOAL_PLANS, byId('barSpeed'), byId('inferno')]) { let cur = { block: 1, plan: p.plan };
    for (let b = 2; b <= 4; b++) { cur = nextBlock(p, cur, { lib: LIB, compliance: 1, clean: 1 }); cur.plan.forEach((d, i) => d.items.forEach((it, k) => { const o = p.plan[i].items[k], at = `${p.id} month ${b} ${d.name}: ${o[0]} → ${it[0]} ${it[2]}`;
      if (it[0] !== o[0]) assert.ok(sameJob(o[0], it[0], LIB), at); if (EASY_DAYS.has(d.kind)) assert.equal(it[0], o[0], at); if (p.level === 'Beginner' && LIB[o[0]].kind === 'olympic') assert.equal(it[0], o[0], at);
      if (phase(b) === 'strength' && !liftClass(LIB[it[0]])) assert.equal(String(it[2]), String(o[2]), at); })); } }
});
t('every sore area on every new plan: nothing that loads it, no drill in place of a lift, no heavy low reps on a swap, no empty day', () => {
  const DRILL = /Sprint|cutDrill|lateralShuffle|ghosting|sprawl|courtBursts|turn505/i;
  for (const p of GOAL_PLANS) for (const area of Object.keys(P.PAIN)) for (const d of lifting(p)) { const r = P.personalDay(d.items, LIB, { have: p.home ? [p.home] : null, pain: [area] }), work = r.items.filter(it => !/^Rehab/.test(it[4] || '')), at = `${p.id} ${d.name} ${area}`;
    assert.ok(work.length >= 2, `${at}: ${work.length} left`);
    for (const it of work) { assert.ok(!P.hurts(LIB, it[0], [area]), `${at} ${it[0]}`); assert.ok(!DRILL.test(it[0]), `${at} ${it[0]}`); }
    for (const s of r.swaps.filter(x => x.to && x.why === 'pain')) { const it = work.find(x => x[0] === s.to), sc = it && scheme(it[1], it[2]), from = LIB[s.from]; if (sc && liftClass(LIB[s.to]) && LIB[s.to].kind !== 'olympic') assert.ok(sc.hi >= 6, `${at} ${s.from} → ${s.to} ${it[2]}`); if (it && LIB[it[0]].hold) assert.match(String(it[2]), /s/, `${at} ${it[0]} ${it[2]}`); } }
  for (const a of ['shoulder', 'neck', 'back', 'wrist']) for (const id of ['yCleanAndJerk', 'ySnatch', 'yMuscleSnatch', 'yPowerClean']) assert.ok(P.hurts(LIB, id, [a]), `${a} ${id}`);
});
t('a missed session never stacks two days: one runs, the other is left out this week', () => {
  const p = byId('bigThreeBuilder'), now = new Date(2027, 0, 14, 10).getTime(), a = { log: [{ day: 0, at: new Date(2027, 0, 11, 9).getTime() }], start: new Date(2027, 0, 4).getTime() };
  const m = missedSwap(p, a, { weekdays: [1, 3, 4, 6], now, rank: () => 1 }); assert.ok(m); assert.notEqual(m.index, m.dropped); assert.equal(currentDay(p, a).index, 1);
});
t('fewer or more days: the weekly sets are kept as far as the sessions allow', () => {
  for (const p of GOAL_PLANS.filter(FREQ.canAdapt)) for (const days of [3, 4, 5, 6]) { const q = FREQ.adapt(p, days, LIB); assert.equal(q.days, days, p.id); assert.ok(q.plan.every(d => d.items.length), p.id); for (const d of q.plan) { const ids = d.items.map(i => i[0]); assert.equal(new Set(ids).size, ids.length, `${p.id} ${days}d ${d.name}`); } }
});
t('10×10: advanced only, one month, then the same lifts at 5 sets', () => {
  const p = byId('inferno'); assert.equal(p.level, 'Advanced'); assert.equal(p.weeks, 4); let cur = { block: 1, plan: p.plan };
  for (let b = 2; b <= 4; b++) { cur = nextBlock(p, cur, { lib: LIB, compliance: 1, clean: 1 }); for (const it of cur.plan.flatMap(d => d.items)) assert.ok(it[1] <= 5, `month ${b} ${it[0]} ${it[1]}`); }
  for (const experience of ['starting', 'returning', 'regular']) assert.ok(!recommend({ goal: 'muscle', experience, days: 5 }, { lib: LIB }).options.some(o => o.id === 'inferno'));
});
t('fast lifts keep their low reps in every month', () => {
  for (const id of ['barSpeed', 'fullLifts', 'liftSchool', 'powerStrength']) { const p = byId(id); let cur = { block: 1, plan: p.plan }; for (let b = 2; b <= 4; b++) { cur = nextBlock(p, cur, { lib: LIB }); for (const it of cur.plan.flatMap(d => d.items)) if (isFastLift(it[0])) assert.ok(+it[2] <= 4, `${id} month ${b} ${it[0]} ${it[2]}`); } }
});

// ---- Running and HYROX ----
const hard = s => !['easy', 'long', 'stations', 'runwalk'].includes(s.type);
t('HYROX: three levels, their lengths, a lighter end, and long runs that grow by 10% at most', () => {
  for (const [level, weeks] of [['beginner', 16], ['intermediate', 12], ['advanced', 12]]) for (const days of [3, 4, 5]) for (const longest30Km of [null, 6, 12]) {
    const p = R.plan('hyrox', { level, days, division: 'men', longest30Km }); assert.equal(p.weeks.length, weeks); let best = longest30Km || 5;
    for (const w of p.weeks) { assert.equal(w.sessions.length, days); const l = w.sessions.find(s => s.type === 'long').km; assert.ok(l <= Math.max(4, best * 1.1) + 0.06, `${level} week ${w.n}: ${l} after ${best}`); best = Math.max(best, l);
      if (days > 3) for (let i = 1; i < w.sessions.length; i++) assert.ok(!(hard(w.sessions[i]) && hard(w.sessions[i - 1])), `${level} ${days}d week ${w.n}`); }
    assert.deepEqual(p.weeks.slice(-2).map(w => w.kind), ['taper', 'taper']); assert.ok(p.weeks.at(-1).km < Math.max(...p.weeks.map(w => w.km)) * 0.7);
  }
});
t('HYROX beginner: no hard session at all, and running into a station is still practised', () => {
  const p = R.plan('hyrox', { level: 'beginner', days: 4 }); assert.ok(p.weeks.every(w => !w.sessions.some(hard) && !w.sim)); assert.ok(p.weeks.filter(w => w.sessions.some(s => /Easy race practice/.test(s.title))).length >= 6);
  for (let week = 1; week <= 16; week++) { const w = runWeek('hyrox', { v2: true, days: 4, week, level: 'beginner', planLevel: 'beginner', division: 'women' }); assert.equal(w.sessions.length, 4); assert.ok(!w.sessions.some(s => s.hard)); assert.equal(w.weeks, 16); assert.deepEqual(w.fit.converted, []); }
});
t('HYROX without a level is the same plan as before', () => { assert.deepEqual(R.plan('hyrox', { days: 4 }).weeks, R.plan('hyrox', { days: 4, level: 'intermediate' }).weeks); assert.equal(planLength('hyrox'), 12); assert.equal(planLength('marathon'), 16); });
t('the level comes from training age, and the advanced marathon only from a known 60 km a week', () => {
  assert.equal(planLevelFor('marathon', { trainingAge: 'advanced', runs: 5 }), null); assert.equal(planLevelFor('marathon', { trainingAge: 'advanced', runs: 5, weeklyKm: 65 }), 'advanced'); assert.equal(planLevelFor('marathon', { trainingAge: 'starting' }), 'beginner');
  assert.equal(planLevelFor('hyrox', { trainingAge: 'advanced', runs: 5 }), 'advanced'); assert.equal(planLevelFor('hyrox', { trainingAge: 'advanced', runs: 4 }), null); assert.equal(planLevelFor('hyrox', { trainingAge: 'advanced', runs: 5, weeklyKm: 10 }), null); assert.equal(planLevelFor('k10', { trainingAge: 'starting' }), null);
});
t('sign-up: the race still falls in the last week, whatever the level', () => {
  for (const sport of ['hyrox', 'running']) for (const trainingAge of [null, ...EXPERIENCE]) for (const raceDate of ['2027-02-06', '2027-05-01', '2027-08-01']) for (const total of [3, 4, 5, 6]) {
    const c = raceConfig({ main: 'sport', sport, runGoal: 'marathon', adds: [], raceDate }, { total, weeklyKm: 40 /* 29 Dec 2026: too low or not known now gives a half first, tested below */, today: '2026-12-29', now: Date.UTC(2026, 11, 29), trainingAge, level: trainingAge === 'starting' ? 'beginner' : 'prepared' });
    const goal = c.run.goal, tm = raceTiming(goal, raceDate, '2026-12-29', { planWeeks: c.run.planWeeks }); assert.equal(c.run.planWeeks, planLength(goal, c.run.planLevel)); assert.equal(tm.weeksToGo - c.run.baseWeeks + c.run.skipWeeks, c.run.planWeeks);
    const w = hybridWeek({ run: c.run, side: c.side, priority: c.priority, prefs: c.prefs, week: 2, S: {} }); assert.ok(w.days.length === 7);
  }
});
t('running weeks: the Big Three after an easy run, never for someone sore, in rehab or pregnant', () => {
  const o = S => ({ v2: true, days: 4, week: 2, planLevel: 'beginner', level: 'beginner', S }), has = w => w.sessions.filter(s => /Big Three/.test(s.detail)).length;
  for (const goal of ['hyrox', 'marathon']) { const n = has(runWeek(goal, o({ profile: {} }))); assert.ok(n >= 1 && n <= 2, `${goal} ${n}`); assert.ok(!runWeek(goal, o({ profile: {} })).sessions.some(s => s.type === 'long' && s.core));
    for (const S of [{ profile: { pain: ['back'] } }, { profile: {}, rehab: { active: { cond: 'x' } } }, undefined]) assert.equal(has(runWeek(goal, o(S))), 0); }
});
t('marathon: the long run is always the longest run of the week, at every level and number of days', () => {
  for (const level of ['beginner', 'intermediate', 'advanced']) for (const days of [3, 4, 5, 6]) for (const [weeklyKm, longest30Km] of [[null, null], [15, 7], [30, 12], [60, 22]]) for (const w of R.plan('marathon', { level, days, weeklyKm, longest30Km }).weeks) { const l = w.sessions.find(s => s.type === 'long'); if (w.kind === 'build') assert.ok(w.sessions.filter(s => s.type === 'easy').every(s => s.km <= Math.max(3, l.km)), `${level} ${days}d ${weeklyKm} week ${w.n}`); }
  assert.ok(R.plan('marathon', { level: 'beginner', days: 4 }).weeks[0].km <= 17); // distance not known: starts from the entry line
});
t('HYROX: a lighter week every fourth week for a beginner, and no week jumps by more than a quarter', () => {
  const b = R.plan('hyrox', { level: 'beginner', days: 4 }).weeks; for (const n of [4, 8, 12]) assert.equal(b[n - 1].kind, 'easy week');
  for (const level of ['beginner', 'intermediate', 'advanced']) for (const days of [3, 4, 5]) { const w = R.plan('hyrox', { level, days, weeklyKm: 20, longest30Km: 8 }).weeks; let best = w[0].km; for (const x of w) { if (x.kind === 'build') { assert.ok(x.km <= best * 1.26 + 0.5, `${level} ${days}d week ${x.n}: ${x.km} after ${best}`); best = Math.max(best, x.km); } } }
});
t('marathon: when the longest run cannot get past 25 km in time, the plan says so instead of breaking the 10% rule', () => {
  const low = R.plan('marathon', { level: 'beginner', days: 4, weeklyKm: 15, longest30Km: 7 }), ok = R.plan('marathon', { level: 'intermediate', days: 4, weeklyKm: 50, longest30Km: 23 });
  assert.ok(low.shortLong && /half marathon first/i.test(low.notes.join(' '))); assert.ok(!ok.shortLong && !/half marathon first/i.test(ok.notes.join(' ')));
});
t('half marathon first when the 10% rule cannot reach a marathon long run, or the distance is not known (QK, 29 Dec 2026)', () => {
  for (const days of [3, 4, 5, 6]) for (let weeklyKm = 5; weeklyKm <= 80; weeklyKm++) for (const longest30Km of [null, Math.round(weeklyKm * 0.35)]) assert.equal(halfFirst('marathon', { weeklyKm, longest30Km, days }), !!R.plan('marathon', { level: 'beginner', days, weeklyKm, longest30Km }).shortLong);
  for (const weeklyKm of [null, 0, 8, 15, 20, 25]) for (const days of [3, 4, 5]) assert.ok(halfFirst('marathon', { weeklyKm, days }), `${weeklyKm} km, ${days} days`); for (const weeklyKm of [36, 40, 60, 80]) assert.ok(!halfFirst('marathon', { weeklyKm }), `${weeklyKm} km`);
  for (const g of ['general', 'k5', 'k10', 'half', 'hyrox', 'speed']) assert.ok(!halfFirst(g, { weeklyKm: 5 }));
  const f = { main: 'sport', sport: 'running', runGoal: 'marathon', adds: [], raceDate: '2027-05-01' }, o = { total: 4, today: '2026-12-29', now: Date.UTC(2026, 11, 29), trainingAge: 'starting' }, c = raceConfig(f, { ...o, weeklyKm: 15 });
  assert.equal(c.run.goal, 'half'); assert.equal(c.run.planWeeks, planLength('half')); assert.equal(c.race, null); assert.equal(c.run.baseWeeks + c.run.skipWeeks, 0); assert.match(raceLine(c), /half marathon first/i); assert.equal(raceLine(c, c.run.planWeeks + 1), '');
  const m = raceConfig(f, { ...o, weeklyKm: 40 }); assert.equal(m.run.goal, 'marathon'); assert.ok(m.race && !m.run.halfFirst);
});
t('Lift School suggests a coach for the first sessions (QK, 29 Dec 2026)', () => assert.match(byId('liftSchool').tagline, /Have a coach for your first sessions/));
t('beginner race plans leave out Nordic curls and bounding', () => { for (const id of ['hyrox', 'marathon']) assert.ok(R.plan(id, { level: 'beginner', days: 4 }).weeks.every(w => !w.strength.items.some(x => ['nordic', 'bounding'].includes(x.id)))); });
t('member words: short, plain, none of the banned ones', () => {
  for (const p of [...GOAL_PLANS, byId('inferno')]) for (const s of [p.tagline, p.method, p.effort || '', p.progress || '']) { assert.doesNotMatch(s, /accurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolution|game.?changer|PMID/i, p.id); }
  for (const p of GOAL_PLANS) assert.ok(p.tagline.split(/\s+/).length <= 16, `${p.id}: ${p.tagline}`);
  assert.ok(COLLECTIONS.every(c => c.ids.every(byId)));
});
// 29 Dec 2026, review of 347.
// QK, 29 Dec 2026: "Lift School only". This replaced Bar Speed for an advanced under-18, written earlier the same day.
t('under 18: Olympic lifting is Lift School only; adults are unchanged', () => {
  for (const experience of [null, ...EXPERIENCE]) for (const isNew of [true, false]) for (const days of [null, 3, 4, 5, 6]) assert.equal(pickProgram('olympic', isNew, { experience, days, minor: true }), 'liftSchool');
  assert.equal(pickProgram('olympic', false, { experience: 'advanced' }), 'fullLifts'); assert.equal(pickProgram('olympic', false, { experience: 'regular' }), 'barSpeed');
  for (const g of GOALS) for (const experience of [null, ...EXPERIENCE]) assert.ok(!ADULT_ONLY.includes(pickProgram(g.key, false, { experience, minor: true })), g.key);
  const ids = o => pickerGroups(o).flatMap(g => g.list.map(p => p.id));
  for (const experience of [null, ...EXPERIENCE]) for (const recId of [null, 'liftSchool', 'barSpeed', 'fullLifts']) { const l = ids({ goal: 'olympic', experience, recId, minor: true }); assert.ok(l.includes('liftSchool') && !l.some(id => ADULT_ONLY.includes(id)), `${experience} ${recId}`); }
  const adult = ids({ goal: 'olympic', experience: 'advanced' }); assert.ok(adult.includes('fullLifts') && adult.includes('barSpeed') === suitsExperience(byId('barSpeed'), 'advanced'));
});
t('Olympic lifting by age: 13, 16, 17 and no age get Lift School; 18 does not change', () => {
  const pick = who => pickProgram('olympic', true, { experience: 'advanced', days: 5, minor: isYouth(who) });
  const list = who => pickerGroups({ goal: 'olympic', experience: 'advanced', recId: pick(who), minor: isYouth(who) }).flatMap(g => g.list.map(p => p.id));
  for (const who of [{ age: 13 }, { age: 16 }, { age: 17 }, {}, { ageBand: 'under18' }]) { const l = list(who); assert.equal(pick(who), 'liftSchool', JSON.stringify(who)); assert.ok(l.includes('liftSchool') && !l.includes('barSpeed') && !l.includes('fullLifts'), JSON.stringify(who)); }
  for (const who of [{ age: 18 }, { ageBand: '18+' }]) { assert.equal(pick(who), 'fullLifts', JSON.stringify(who)); assert.ok(list(who).includes('fullLifts')); }
});
t('an under-18 already on Bar Speed is offered Lift School once; nobody else is', () => {
  const on = { id: 'barSpeed' };
  for (const who of [{ age: 13 }, { age: 16 }, { age: 17 }, { ageBand: 'under18' }]) { assert.ok(offerYouthPlan(on, who)); assert.ok(!offerYouthPlan({ ...on, youthKept: 1 }, who)); assert.ok(!offerYouthPlan({ ...on, byCoach: true }, who)); assert.ok(!offerYouthPlan({ id: 'liftSchool' }, who)); }
  for (const who of [{ age: 18 }, { age: 40 }, { ageBand: '18+' }, {}, null]) assert.ok(!offerYouthPlan(on, who), JSON.stringify(who));
  assert.ok(!offerYouthPlan(null, { age: 16 }));
});
t('Lift School under 18: six months never bring in a lift or a rep target below the first month', () => {
  const low = plan => Math.min(...plan.flatMap(d => d.items).filter(it => LIB[it[0]].kind === 'olympic').map(it => parseInt(it[2], 10)));
  for (const days of [3, 4, 5]) for (const age of [13, 17]) {
    const w = FREQ.adapt(byId('liftSchool'), days, LIB), floor = low(w.plan), fast = new Set(w.plan.flatMap(d => d.items).map(it => it[0]).filter(isFastLift)); let cur = { block: 1, plan: w.plan };
    assert.ok(floor >= 3, `${days} days starts at ${floor}`);
    for (let b = 2; b <= 6; b++) {
      cur = nextBlock(w, cur, { lib: LIB, compliance: 1, clean: 1 });
      const plan = cur.plan.map(d => ({ ...d, items: youthItems(d.items, LIB, { age }) }));
      assert.ok(low(plan) >= floor, `${days} days month ${b}: ${low(plan)}`);
      for (const it of plan.flatMap(d => d.items)) assert.ok(!isFastLift(it[0]) || fast.has(it[0]), `${days} days month ${b}: new fast lift ${it[0]}`);
    }
  }
});
t('Lift School goes up in small steps for someone returning, the same on every screen', () => {
  const who = { trainingAge: 'returning' }, plan = byId('liftSchool'), day = 864e5;
  for (const id of ['yOverheadSquat', 'ySnatchDeadlift']) {
    const step = smallSteps(isBeginner(who), plan, LIB[id]); assert.equal(step, 'lift');
    let kg = 20; const sets = [], seen = [20];
    for (let i = 0; i < 7; i++) {
      for (let k = 0; k < 3; k++) sets.push({ ex: id, kg, reps: 5, target: 5, planSets: 3, at: day * (100 + i * 2) + k * 1000 });
      const o = { scheme: { lo: 5, hi: 5, sets: 3 }, now: day * (101 + i * 2) }, r = nextFor(LIB[id], sets, { ...o, beginner: step });
      const row = planRows([id], { lib: LIB, sets, schemeFor: () => o.scheme, beginner: k => smallSteps(isBeginner(who), plan, LIB[k]) })[0];
      assert.equal(row.rx.kg, r.kg); assert.ok(r.kg <= kg * 1.1 + 1e-9, `${id} ${kg} to ${r.kg}`); kg = r.kg; seen.push(kg);
    }
    assert.ok(kg > 20 && kg < 45, `${id}: ${seen}`);
  }
  assert.equal(smallSteps(isBeginner(who), plan, LIB.benchPress), false); assert.equal(smallSteps(isBeginner(who), byId('barSpeed'), LIB.yOverheadSquat), false);
});
t('the chair split squat takes dumbbells when they have them, like the bench one', () => {
  for (const id of ['bulgarian', 'chairBulgarian']) {
    assert.ok(liftClass(withLoad(LIB[id], { dumbbells: true, beginner: false, safe: true })));
    assert.equal(liftClass(withLoad(LIB[id], { dumbbells: false, beginner: false, safe: true })), null);
    assert.equal(liftClass(withLoad(LIB[id], { dumbbells: true, beginner: true, safe: true })), null);
  }
});
console.log(`goalplans: ${n} tests passed`);
