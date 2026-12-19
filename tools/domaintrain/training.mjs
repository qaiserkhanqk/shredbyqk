// Domain training: workouts and programming. 1,000+ synthetic profiles (tools/sim100/personas.mjs makeProfiles) run
// through the same pipeline js/app.js uses for "today's workout" (programs.js pickProgram → frequency.adapt →
// personal.startItems → personal.personalDay → reprange.fitItem → youth.youthItems → sessioncap.fitDay for the time cap), plus
// the athlete builder (athletes.buildProgram), the hybrid week (hybrid.hybridWeek), progression (progression.nextFor)
// and light-week timing (progression.lightWeekDue). Pure; no network. Run: node tools/domaintrain/run.mjs training
//
// Every check is an invariant the engine claims for itself. Limits and their sources are in docs/athlete-programming-logic.md
// ("Domain training, 10 Dec 2026"); thresholds marked [J] there are judgement, not a research cut-off.
import { makeProfiles } from '../sim100/personas.mjs';
import { LIB } from '../../js/library.js';
import { PROGRAMS, byId, pickProgram, GOALS } from '../../js/programs.js';
import * as FREQ from '../../js/frequency.js';
import * as P from '../../js/personal.js';
import * as PROG from '../../js/progression.js';
import { dayMinutes } from '../../js/warmup.js';
import { fitItem } from '../../js/reprange.js';
import { impactIds } from '../../js/heavier.js';
import { youthItems, YOUTH } from '../../js/youth.js';
import * as ATH from '../../js/athletes.js';
import * as HY from '../../js/hybrid.js';
import { fitDay, sessionsOf } from '../../js/sessioncap.js';
import { homeProgramFor, BODY_PROGRAMS } from '../../js/bodybuild.js';

const DAY = 864e5, WEEK = 7 * DAY;
const HOME = { none: 'anywhereBurn', dumbbells: 'dumbbellDen', bands: 'bandStrong' };
const HOME_GOAL = { home: 'none', homeDb: 'dumbbells', homeBand: 'bands' };
const primary = id => LIB[id]?.muscles?.[0] || 'Other';
const isBig = id => (PROG.liftClass(LIB[id]) || '').startsWith('big');
const warmCount = items => items.reduce((a, it) => a + (isBig(it[0]) ? 3 : PROG.liftClass(LIB[it[0]]) === 'mid' ? 1 : 0), 0);
const repsLo = r => { const m = /^(\d+)(?:-(\d+))?(?!\s*(s|min|m|km))/.exec(String(r ?? '')); return m && !/s$|min|km|m$|rounds|cal/i.test(String(r)) ? +m[1] : null; };
const isRehab = it => /^Rehab/.test(it[4] || '');

/** Weekly working-set landmarks per primary muscle (Schoenfeld 2017; Pelland 2024; Israetel MEV/MRV, practitioner). */
export const LANDMARKS = Object.freeze({
  maxPerMuscleWeek: 30,      // [J] above ~30 direct sets a week no study shows more growth; Pelland 2024 plateau
  maxPerMuscleWeekNew: 20,   // [J] people new to lifting: month one is cut by one set on extras (personal.startItems)
  maxPerSession: FREQ.MUSCLE_CAP + 2, // frequency.js MUSCLE_CAP = 10, +2 for a rehab/sport extra on the same muscle
  minMajorWeek: 4,           // [J] a muscle-building plan trains each major muscle with 4+ sets a week (MEV is ~4–10)
});
const MAJOR = ['Chest', 'Back', 'Quads'];
const HYPERTROPHY_GOALS = ['muscle', 'mass', 'physique', 'recomp', 'powerbuild'];
// Specialisation programmes: their focus muscle may go past the new-lifter limit (that is the programme's job).
const FOCUS = { gluteLab: 'Glutes' };
const STRENGTH_GOALS = ['strength', 'powerlifting'];

/** The programme and day list the app would give this profile on day one. */
export function planFor(pf) {
  const place = HOME_GOAL[pf.progGoal] || (pf.equip?.length === 1 && HOME[pf.equip[0]] ? pf.equip[0] : null);
  const id = (place && homeProgramFor(place, pf.progGoal)) || pickProgram(pf.progGoal, pf.experience === 'new');
  let p = byId(id); if (!p) return null;
  const n = FREQ.canAdapt(p) ? FREQ.clampDays(pf.trainDays) : p.days;
  p = FREQ.adapt(p, n, LIB);
  const have = place ? [place] : pf.equip, profile = { age: pf.age, experience: pf.experience, heightCm: pf.heightCm, weightKg: pf.weightKg };
  const impact = impactIds(LIB, profile);
  const days = p.plan.map(d => {
    let items = P.startItems(d.items, LIB, profile, 1);
    const pd = P.personalDay(items, LIB, { have, pain: pf.pain, impact });
    items = pd.items.map(it => fitItem(it, LIB));
    items = youthItems(items, LIB, profile);
    const cap = pf.minutes || null;
    if (cap) items = fitDay(items, cap, LIB, { warm: warmCount }).items; // the app's fitToday (js/sessioncap.js)
    return { name: d.name, items, swaps: pd.swaps, src: d.items };
  });
  return { p, have, cap: pf.minutes || null, days, profile };
}

/** Run every profile; returns { cases, violations, stats }. */
export function runTraining({ n = 1000 } = {}) {
  const profiles = makeProfiles(n), V = [], stats = { programmes: {}, days: 0, items: 0, minors: 0, timed: 0 };
  const bad = (type, id, detail) => V.push({ type, id, detail });
  for (const pf of profiles) {
    const plan = planFor(pf);
    if (!plan) { bad('plan.none', pf.id, pf.progGoal); continue; }
    const { p, have, cap, days } = plan, minor = pf.age < 18;
    stats.programmes[p.id] = (stats.programmes[p.id] || 0) + 1; if (minor) stats.minors++; if (cap) stats.timed++;
    const week = {}, perDay = p.days / days.length;
    for (const d of days) {
      stats.days++; stats.items += d.items.length;
      if (!d.items.filter(it => !isRehab(it)).length) bad('day.empty', pf.id, `${p.id} ${d.name}`);
      const sess = {};
      for (const it of d.items) {
        const x = LIB[it[0]];
        if (!x) { bad('item.unknown', pf.id, it[0]); continue; }
        if (!P.canDo(LIB, it[0], have)) bad('equipment', pf.id, `${p.id} ${it[0]} needs ${x.equipment}, has ${JSON.stringify(have)}`);
        if (P.hurts(LIB, it[0], pf.pain)) bad('pain', pf.id, `${it[0]} loads ${pf.pain}`);
        const sw = d.swaps.find(z => z.to === it[0]), lo0 = repsLo(it[2]);
        if (sw && isBig(sw.from) && !isBig(it[0]) && lo0 != null && lo0 < 6 && PROG.liftClass(x) && !x.kind) bad('swap.low-rep-light', pf.id, `${sw.from} → ${it[0]} kept ${it[2]} reps`);
        if (!(it[1] >= 1 && it[1] <= 10)) bad('sets.range', pf.id, `${it[0]} ${it[1]} sets`);
        const lo = repsLo(it[2]);
        if (minor && lo != null && lo < YOUTH.minReps && PROG.liftClass(x) && !x.kind) bad('youth.heavy', pf.id, `${it[0]} ${it[2]} at age ${pf.age}`);
        if (!isRehab(it) && !x.kind && !/Drill|Sprint/i.test(it[0]) && !['explosive', 'timer', 'intervals'].includes(x.coach)) { const m = primary(it[0]); sess[m] = (sess[m] || 0) + it[1]; week[m] = (week[m] || 0) + it[1] * perDay; }
      }
      for (const [m, s] of Object.entries(sess)) if (s > LANDMARKS.maxPerSession && m !== 'Full body' && m !== 'Other') bad('volume.session', pf.id, `${p.id} ${d.name} ${m} ${s}`);
      // Every session within the cap; a run the programme does as its own session is timed on its own (js/sessioncap.js).
      if (cap) { const mins = Math.max(...sessionsOf(d.items).map(s => dayMinutes(s, warmCount(s), LIB))), fixed = d.items.some(it => ['run', 'hyrox'].includes(LIB[it[0]]?.kind)); if (mins > cap) bad(fixed ? 'time.over.fixed-session' : 'time.over', pf.id, `${p.id} ${d.name} ${mins} min > ${cap}`); }
      // The main lift survives personalising and time cuts (it may be swapped, never dropped for time).
      const main = d.src.find(it => isBig(it[0])) || d.src[0];
      const kept = d.items.some(it => it[0] === main[0] || it[0] === LIB[main[0]]?.easier) || d.swaps.some(s => s.from === main[0] || s.from === LIB[main[0]]?.easier); // month one: easier version (personal.startItems)
      if (!kept && !P.hurts(LIB, main[0], pf.pain) && P.canDo(LIB, main[0], have)) bad('main.dropped', pf.id, `${p.id} ${d.name} lost ${main[0]} (cap ${cap})`);
    }
    const maxW = pf.experience === 'new' ? LANDMARKS.maxPerMuscleWeekNew : LANDMARKS.maxPerMuscleWeek;
    for (const [m, s] of Object.entries(week)) if (s > (FOCUS[p.id] === m ? LANDMARKS.maxPerMuscleWeek : maxW) && !['Full body', 'Other', 'Core'].includes(m)) bad('volume.week.high', pf.id, `${p.id} ${m} ${Math.round(s)} sets/week (${pf.experience})`);
    if (HYPERTROPHY_GOALS.includes(pf.progGoal) && !cap) for (const m of MAJOR) if ((week[m] || 0) < LANDMARKS.minMajorWeek && !pf.pain.length) bad('volume.week.low', pf.id, `${p.id} ${m} ${Math.round(week[m] || 0)} sets/week`);
    // Goal fit: strength goals open with a heavy (≤6 rep) barbell lift; muscle goals keep most sets in 5–30 reps.
    if (STRENGTH_GOALS.includes(pf.progGoal) && !minor && P.canDo(LIB, 'squat', have)) {
      const heavy = days.some(d => d.items.some(it => isBig(it[0]) && (repsLo(it[2]) ?? 99) <= 6));
      if (!heavy) bad('goal.strength', pf.id, `${p.id}: no heavy main lift`);
    }
    if (HYPERTROPHY_GOALS.includes(pf.progGoal) && pf.progGoal !== 'powerbuild') {
      let inR = 0, all = 0; for (const d of days) for (const it of d.items) { const lo = repsLo(it[2]); if (lo == null || isRehab(it)) continue; all += it[1]; if (lo >= 4 && lo <= 30) inR += it[1]; }
      if (all && inR / all < 0.8) bad('goal.hypertrophy', pf.id, `${p.id}: ${Math.round(inR / all * 100)}% of sets in 4–30 reps`);
    }
    const g = GOALS.find(x => x.key === pf.progGoal);
    if (g && !HOME_GOAL[pf.progGoal] && ![g.program, g.beginner, ...Object.values(HOME), ...BODY_PROGRAMS.map(b => b.id)].includes(p.id)) bad('goal.programme', pf.id, `${pf.progGoal} → ${p.id}`);
  }
  progressionChecks(bad, stats);
  lightWeekChecks(bad, stats);
  athleteChecks(bad, stats);
  hybridChecks(bad, stats);
  libraryChecks(bad, stats);
  return { cases: profiles.length, violations: V, stats };
}

/* ---- Progression: next weights from synthetic logs ---- */
function progressionChecks(bad, stats) {
  const ids = ['squat', 'benchPress', 'deadlift', 'press', 'dbBench', 'lateralRaise', 'legPress', 'barbellCurl', 'hipThrust'];
  let n = 0;
  for (const id of ids) for (const unit of ['kg', 'lb']) for (let start of [20, 40, 60, 100]) for (const outcome of ['clean', 'grind', 'miss', 'miss2', 'top']) for (const minor of [false, true]) {
    const item = LIB[id], cls = PROG.liftClass(item); if (!cls) continue;
    const t0 = Date.parse('2026-11-01T08:00:00'), sets = [];
    const day = (k, kg, reps, o = {}) => { for (let s = 0; s < 3; s++) sets.push({ ex: id, at: t0 + k * 2 * DAY + s * 6e4, kg, reps, target: 8, good: reps, ...o }); };
    const dbl = cls === 'small' || cls === 'mid', tReps = dbl ? 12 : 8, s0 = PROG.roundLoad(start, cls, unit);
    if (outcome === 'miss2') { day(0, s0, dbl ? 6 : tReps - 3); day(1, s0, dbl ? 6 : tReps - 3); }
    else day(0, s0, outcome === 'miss' ? (dbl ? 6 : tReps - 2) : outcome === 'top' ? 12 : tReps, outcome === 'grind' ? { vl: 0.4 } : {});
    start = s0;
    const nx = PROG.nextFor(item, sets, { unit, youth: minor }); n++;
    if (!nx) { bad('prog.null', id, outcome); continue; }
    if (!(nx.kg > 0) || !Number.isFinite(nx.kg)) bad('prog.nan', id, JSON.stringify(nx));
    const step = PROG.stepKg(cls, unit), up = nx.kg - start;
    // 15 Dec 2026 (QK, 100k study): reps 3+ past the target ('top' on an 8-rep lift) may jump more than one step,
    // up to 20% of the weight; every other outcome still moves at most one step.
    const topJump = outcome === 'top' && !dbl;
    if (up > (topJump ? Math.max(step, start * 0.2) : step) + 0.6) bad('prog.jump', `${id} ${unit}`, `${start} → ${nx.kg} (${outcome}, step ${step.toFixed(2)})`);
    if ((outcome === 'grind' || outcome === 'miss') && up > 0.01) bad('prog.add-after-hard', id, `${outcome}: ${start} → ${nx.kg}`);
    if (outcome === 'miss2' && nx.kg > start * 0.95) bad('prog.no-reset', id, `${start} → ${nx.kg}`);
    if (minor && up / start > YOUTH.maxStep + 1e-9 && up > 0) bad('youth.jump', `${id} ${unit}`, `${start} → ${nx.kg} (+${Math.round(up / start * 100)}%)`);
  }
  stats.progression = n;
}

/* ---- Light weeks: every 7 training weeks (5 at 50+), or after 2 back-offs in 3 weeks ---- */
function lightWeekChecks(bad, stats) {
  let n = 0;
  for (const age of [16, 30, 55]) for (const weeks of [3, 4, 5, 6, 7, 8, 10]) {
    const now = Date.parse('2026-12-10T08:00:00'), sets = [];
    for (let w = 0; w < weeks; w++) sets.push({ ex: 'squat', at: now - (weeks - w - 0.5) * WEEK, kg: 60, reps: 5 });
    const every = P.lightEvery({ age }), due = PROG.lightWeekDue(sets, { now, every }); n++;
    if (weeks >= every && !due) bad('deload.late', `age ${age}`, `${weeks} weeks, every ${every}`);
    if (weeks < every && due) bad('deload.early', `age ${age}`, `${weeks} weeks, every ${every}`);
    if (PROG.lightWeekDue(sets, { now, every, lastLight: now - 2 * WEEK })) bad('deload.too-soon', `age ${age}`, 'light week again within 3 weeks');
  }
  stats.lightWeeks = n;
}

/* ---- Athlete builder: every sport × role × phase ---- */
function athleteChecks(bad, stats) {
  let n = 0;
  for (const s of ATH.SPORTS) for (const r of s.roles) for (const ph of ATH.PHASES) {
    let p; try { p = ATH.buildProgram(s.id, r.id, ph.id, LIB); } catch (e) { bad('athlete.crash', `${s.id}/${r.id}/${ph.id}`, e.message); continue; }
    n++;
    if (!p?.plan?.length) { bad('athlete.empty', `${s.id}/${r.id}/${ph.id}`, ''); continue; }
    for (const d of p.plan) for (const it of d.items) if (!LIB[it[0]]) bad('athlete.unknown-item', `${s.id}/${r.id}`, it[0]);
    const gymOnly = { ...p, days: p.days || p.plan.length, plan: p.plan.map(d => ({ ...d, items: d.items.filter(it => !LIB[it[0]]?.kind && !/^(Sport|Rehab)/.test(it[4] || '') && !/Drill|Sprint/i.test(it[0]) && !['explosive', 'timer', 'intervals'].includes(LIB[it[0]]?.coach)) })) };
    const ws = FREQ.muscleSets(gymOnly, LIB), tot = ATH.weeklySets(p, LIB);
    for (const [m, v] of Object.entries(ws)) if (v > LANDMARKS.maxPerMuscleWeek && m !== 'Full body' && m !== 'Other') bad('athlete.volume', `${s.id}/${r.id}/${ph.id}`, `${m} ${Math.round(v)}`);
    if (/peak|in-?season|taper/i.test(ph.id) && tot > 60) bad('athlete.inseason-volume', `${s.id}/${r.id}/${ph.id}`, `${Math.round(tot)} sets/week in ${ph.id}`);
  }
  stats.athlete = n;
}

/* ---- Hybrid weeks: the engine's own violations() over goals × days × sport ---- */
function hybridChecks(bad, stats) {
  let n = 0;
  const sides = [...HY.GYM_GOALS.flatMap(g => [1, 2, 3, 4].map(days => ({ kind: 'gym', goal: g.id, days }))),
    ...[[1, 3], [2, 4], [1, 2, 3]].flatMap(pd => [5, 6, null].map(matchDay => ({ kind: 'sport', sport: { name: 'Football' }, practiceDays: pd, matchDay })))];
  for (const side of sides) for (const runDays of [2, 3, 4, 5]) for (const goal of ['general', '5k', '10k', 'half', 'marathon']) for (const priority of ['run', 'balanced', 'strength']) for (const week of [1, 2, 4]) {
    const tag = `${side.kind}/${side.goal || side.matchDay}/${side.days || (side.practiceDays || []).join('')} run ${goal}×${runDays} ${priority} w${week}`;
    let w; try { w = HY.hybridWeek({ run: { goal, days: runDays }, side, priority, week }); } catch (e) { bad('hybrid.crash', tag, e.message); continue; }
    n++;
    for (const x of HY.violations(w, { matchDay: side.kind === 'sport' ? side.matchDay : null })) bad('hybrid.' + x.replace(/ on \w+day.*| \d day.*|: .*/, '').replace(/\s+/g, '-'), tag, x);
    if (week % HY.RULES.DELOAD_EVERY === 0 && !w.deload && !w.taper) bad('hybrid.no-deload', tag, 'week 4 is not a deload');
  }
  stats.hybrid = n;
}

/* ---- Library: tags, regressions and progressions ---- */
function libraryChecks(bad, stats) {
  const all = Object.values(LIB);
  for (const x of all) {
    if (!x.muscles?.length) bad('library.no-muscle', x.id, x.name);
    if (!x.equipment) bad('library.no-equipment', x.id, x.name);
  }
  // Every exercise a programme uses has somewhere to go when equipment or pain rules it out (personal.personalDay).
  const used = new Set(PROGRAMS.flatMap(p => p.plan.flatMap(d => d.items.map(it => it[0]))));
  for (const id of used) for (const have of [['none'], ['dumbbells'], ['bands']]) {
    if (P.canDo(LIB, id, have)) continue;
    const { items } = P.personalDay([[id, 3, '10', 60]], LIB, { have });
    if (!items.length) bad('library.no-swap', id, `nothing for ${have[0]}`);
  }
  for (const id of used) if (!LIB[id]) bad('library.missing', id, 'used by a programme');
  stats.library = all.length;
}

export function summarise(out) {
  const by = {};
  for (const v of out.violations) (by[v.type] ||= { type: v.type, count: 0, examples: [] }).count++, by[v.type].examples.length < 3 && by[v.type].examples.push(`${v.id}: ${v.detail}`);
  return Object.values(by).sort((a, b) => b.count - a.count);
}
