// What QK has learned about one person, and how that reshapes their plan.
//
// Everything is read from what the client already does in the app (sets, camera form checks, morning check, food
// diary, weigh-ins): no extra typing. Plain rules that run on the phone, the same answer every time, unit tested.
//
// Three stages, by evidence and not only by the calendar:
//   new       under 2 weeks or under 6 training days   → the plan from sign-up; QK only watches
//   learning  2+ weeks and 6+ training days            → small, careful changes (half strength)
//   personal  4+ weeks and 12+ training days           → full changes: sets, load, focus, food, schedule
// It never stops: every month re-reads the last weeks, so month 3 differs from month 2.
//
// Thresholds (audit 2026-12-22, journey finding 8). Every number below is [J]: a coaching judgement, not a finding from
// a study, and none has a clinician's or coach's recorded sign-off yet (docs/clinical-review/journey.md, rule J-LEARN-1).
// They are kept small on purpose and now pass through js/learn-guard.js, so a learned push never sits above a hold or a
// declared health condition, and the member can switch learned changes off.
//   stages            14 days and 6 training days ("learning"); 28 days and 12 training days ("personal")   [J]
//   ease when         lift trend ≤ −3% over 3 weeks; reps in reserve under 1 (6+ rated sets); rep speed falling 35%
//                     or more within a set; recovery "low" (sleep under 6 h average, or many rough mornings)   [J]
//   push when         2 or more of: 90%+ of planned sessions kept, recovery "good", 3+ reps in reserve, trend ≥ +3%  [J]
//   size              ease 5% (learning) or 10% and one set fewer on the extras (personal); push one set more   [J]
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { e1rm } from './progression.js';
import { pageNights } from './daily-inputs.js';

const DAY = 864e5, WEEK = 7 * DAY;
const real = s => s && !s.demo;
const pad = n => String(n).padStart(2, '0');
const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const STAGES = Object.freeze([
  { id: 'new', label: 'Getting to know you', days: 0, sessions: 0 },
  { id: 'learning', label: 'Learning your pattern', days: 14, sessions: 6 },
  { id: 'personal', label: 'Built around you', days: 28, sessions: 12 },
]);

/** When the client first did anything the app can see. */
export function firstSeen(S) {
  const ts = [S.profile?.startedAt, ...(S.sessions || []).filter(real).map(s => s.at), ...(S.food?.log || []).map(e => e.at),
    ...(S.food?.weights || []).map(w => w.at), ...(S.readiness || []).map(r => r.at), S.life?.start?.at].filter(t => t > 0);
  return ts.length ? Math.min(...ts) : null;
}

function stageOf(days, trainDays) {
  let st = STAGES[0];
  for (const s of STAGES) if (days >= s.days && trainDays >= s.sessions) st = s;
  const next = STAGES[STAGES.indexOf(st) + 1] || null;
  const progress = next ? Math.min(1, Math.min(days / next.days, trainDays / next.sessions)) : 1;
  return { ...st, next, progress, needDays: next ? Math.max(0, next.days - days) : 0, needSessions: next ? Math.max(0, next.sessions - trainDays) : 0 };
}

/**
 * Read the person. `targets` = today's { kcal, protein } (optional), `planned` = sessions a week they signed up for.
 */
export function learned(S, { now = Date.now(), targets = null, planned = null } = {}) {
  const first = firstSeen(S), days = first ? Math.floor((now - first) / DAY) : 0;
  const sets = (S.sessions || []).filter(s => real(s) && s.at <= now);
  const allDays = new Set(sets.map(s => dk(s.at)));
  const stage = stageOf(days, allDays.size);
  planned = planned || S.profile?.weeklyGoal || S.plan?.days?.length || 3;

  // Rhythm: how often, which days, what time (last 4 weeks, or since they started).
  const span = Math.max(7, Math.min(28, days || 7)), recent = sets.filter(s => now - s.at < span * DAY);
  const recentDays = [...new Set(recent.map(s => dk(s.at)))];
  const perWeek = r1(recentDays.length / (span / 7));
  const byWd = Array(7).fill(0); for (const d of recentDays) byWd[new Date(d + 'T12:00').getDay()]++;
  const bestDays = byWd.map((n, i) => ({ i, n })).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, Math.max(2, Math.round(perWeek))).map(x => x.i);
  const hours = recentDays.map(d => new Date(Math.min(...recent.filter(s => dk(s.at) === d).map(s => s.at))).getHours()).sort((a, b) => a - b);
  const hour = hours.length >= 3 ? hours[Math.floor(hours.length / 2)] : null;
  const rhythm = { perWeek, planned, kept: planned ? Math.min(1, perWeek / planned) : null, bestDays, hour, partOfDay: hour == null ? null : hour < 11 ? 'morning' : hour < 16 ? 'midday' : 'evening' };

  // Recovery: the morning check over 4 weeks; before that, the sign-up answers (1–10, higher sleep is better).
  const rs = (S.readiness || []).filter(r => now - r.at < 28 * DAY && r.at <= now);
  const hrs = [...rs.map(r => +r.sleepH), ...pageNights(S, { now }).filter(x => now - x.at < 28 * DAY).map(x => x.h)].filter(h => h > 0);
  const rough = rs.filter(r => r.feel === 'rough' || (r.sleepQ ?? 0) >= 6 || (r.fatigue ?? 0) >= 6).length;
  const stressed = rs.filter(r => (r.stress ?? 0) >= 5).length;
  let level = 'normal';
  if (rs.length >= 5) level = rough / rs.length >= 0.4 || (hrs.length >= 3 && avg(hrs) < 6) ? 'low' : rough / rs.length <= 0.1 && stressed / rs.length <= 0.2 ? 'good' : 'normal';
  else if (S.profile?.sleepScore || S.profile?.stressScore) level = (S.profile.sleepScore && S.profile.sleepScore <= 4) || (S.profile.stressScore >= 8) ? 'low' : 'normal';
  const recovery = { level, checks: rs.length, sleepH: r1(avg(hrs)), roughShare: rs.length ? r1(rough / rs.length) : null, stressedShare: rs.length ? r1(stressed / rs.length) : null, fromSignup: rs.length < 5 };

  // Effort: reps left in the tank on logged sets, and how much the bar slowed on camera sets.
  const rirs = recent.map(s => s.rir).filter(v => v != null && v >= 0), vls = recent.map(s => s.vl).filter(v => v > 0);
  const effort = { rir: r1(avg(rirs)), sets: rirs.length, slowdown: vls.length >= 4 ? Math.round(avg(vls)) : null };

  // Strength: per lift, best estimated max in the first 3 weeks of a 6-week window against the last 3.
  const lifts = {};
  for (const s of sets) {
    const v = e1rm(s.kg, s.reps); if (!v) continue;
    const L = (lifts[s.ex] ||= { ex: s.ex, name: s.name || s.ex, first: null, firstAt: null, best: 0, early: 0, late: 0, n: 0 });
    L.n++; if (s.name) L.name = s.name;
    if (!L.firstAt || s.at < L.firstAt) { L.firstAt = s.at; }
    L.best = Math.max(L.best, v);
    if (now - s.at < 3 * WEEK) L.late = Math.max(L.late, v); else if (now - s.at < 6 * WEEK) L.early = Math.max(L.early, v);
  }
  const moving = Object.values(lifts).filter(l => l.early && l.late).map(l => ({ ex: l.ex, name: l.name, pct: r1((l.late - l.early) / l.early * 100) })).sort((a, b) => b.pct - a.pct);
  const trend = moving.length >= 2 ? r1(moving.map(m => m.pct).sort((a, b) => a - b)[Math.floor(moving.length / 2)]) : moving.length ? moving[0].pct : null;
  const strength = { trend, fastest: moving[0] || null, stuck: moving.filter(m => m.pct <= 0).slice(-2).reverse(), lifts: moving };

  // Movement pattern: camera faults that keep coming back on the same exercise (last 6 weeks).
  const cam = sets.filter(s => s.faults && now - s.at < 6 * WEEK), byEx = {};
  for (const s of cam) (byEx[s.ex] ||= []).push(s);
  const movement = [];
  for (const [ex, list] of Object.entries(byEx)) {
    if (list.length < 4) continue;
    list.sort((a, b) => a.at - b.at);
    const ids = new Set(list.flatMap(s => Object.keys(s.faults).filter(k => s.faults[k] > 0)));
    for (const fault of ids) {
      const has = s => (s.faults[fault] || 0) > 0, rate = list.filter(has).length / list.length;
      if (rate < 0.4) continue;
      const half = Math.floor(list.length / 2), older = list.slice(0, half), newer = list.slice(half);
      const ro = older.filter(has).length / older.length, rn = newer.filter(has).length / newer.length;
      movement.push({ ex, name: list[list.length - 1].name || ex, fault, sets: list.length, rate: r1(rate), trend: rn <= ro - 0.25 ? 'improving' : rn >= ro + 0.25 ? 'worse' : 'stuck' });
    }
  }
  movement.sort((a, b) => b.rate * b.sets - a.rate * a.sets);
  // Depth: is the range of motion on camera sets growing or shrinking?
  const depth = [];
  for (const [ex, list] of Object.entries(byEx)) {
    const withRom = list.filter(s => s.roms?.length); if (withRom.length < 6) continue;
    const m = s => avg(s.roms), half = Math.floor(withRom.length / 2), a = avg(withRom.slice(0, half).map(m)), b = avg(withRom.slice(half).map(m));
    if (a > 0 && Math.abs(b - a) / a >= 0.08) depth.push({ ex, name: withRom[withRom.length - 1].name || ex, change: Math.round((b - a) / a * 100) });
  }

  // Food: the last 14 days of the diary against today's targets.
  const log = eatenEntries(S.food?.log, now).filter(e => now - e.at < 14 * DAY), fd = {};
  for (const e of log) { const d = (fd[dk(e.at)] ||= { kcal: 0, protein: 0, n: 0, wd: new Date(e.at).getDay() }); d.kcal += e.kcal || 0; d.protein += e.protein || 0; d.n++; }
  const full = Object.values(fd).filter(d => d.n >= 2);
  const food = { days: Object.keys(fd).length, fullDays: full.length, kcal: full.length ? Math.round(avg(full.map(d => d.kcal))) : null, protein: full.length ? Math.round(avg(full.map(d => d.protein))) : null, onKcal: null, onProtein: null, weekendExtra: null };
  if (targets && full.length >= 4) {
    food.onKcal = r1(full.filter(d => Math.abs(d.kcal - targets.kcal) <= 0.1 * targets.kcal).length / full.length);
    food.onProtein = r1(full.filter(d => d.protein >= 0.9 * targets.protein).length / full.length);
    const we = full.filter(d => [5, 6, 0].includes(d.wd)), wk = full.filter(d => ![5, 6, 0].includes(d.wd));
    if (we.length >= 2 && wk.length >= 2) food.weekendExtra = Math.round(avg(we.map(d => d.kcal)) - avg(wk.map(d => d.kcal)));
  }

  // Body: weight change per week over the last 4 weeks.
  const ws = [...(S.food?.weights || []), ...(S.scans || []).filter(s => +s.weight > 0).map(s => ({ at: s.at, kg: +s.weight }))].filter(w => w.kg > 0 && w.at <= now).sort((a, b) => a.at - b.at);
  const w4 = ws.filter(w => now - w.at < 28 * DAY);
  const body = { kg: ws.length ? ws[ws.length - 1].kg : null, perWeek: w4.length >= 2 && w4[w4.length - 1].at - w4[0].at >= 6 * DAY ? r1((w4[w4.length - 1].kg - w4[0].kg) / ((w4[w4.length - 1].at - w4[0].at) / WEEK)) : null };

  return { first, days, weeks: Math.floor(days / 7), trainDays: allDays.size, stage, rhythm, recovery, effort, strength, movement: movement.slice(0, 4), depth, food, body };
}

/** The dial: should this person's training be eased, held or pushed? With the reasons. */
export function dial(L) {
  const why = [];
  if (L.recovery.level === 'low' && !L.recovery.fromSignup) why.push(L.recovery.sleepH != null && L.recovery.sleepH < 6 ? `you've averaged ${L.recovery.sleepH} hours of sleep` : 'a lot of your mornings have been rough lately');
  if (L.strength.trend != null && L.strength.trend <= -3) why.push('your lifts have dipped over the last 3 weeks');
  if (L.effort.rir != null && L.effort.sets >= 6 && L.effort.rir < 1) why.push('most of your sets go to the limit');
  if (L.effort.slowdown != null && L.effort.slowdown >= 35) why.push('your reps slow down a lot within each set');
  if (why.length) return { dir: 'ease', why };
  const up = [];
  if (L.rhythm.kept != null && L.rhythm.kept >= 0.9) up.push('you rarely miss a session');
  if (L.recovery.level === 'good') up.push('you recover well');
  if (L.effort.rir != null && L.effort.sets >= 6 && L.effort.rir >= 3) up.push('you finish sets with plenty left');
  if (L.strength.trend != null && L.strength.trend >= 3) up.push('your lifts are going up');
  if (up.length >= 2 && L.recovery.level !== 'low') return { dir: 'push', why: up };
  return { dir: 'hold', why: [] };
}

const list = a => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

/**
 * Today's change to sets and load from what QK has learned, in the shape personal.combine() takes.
 * Nothing in the first stage. Half strength while learning, full once personal.
 */
export function adjust(L) {
  if (!L || L.stage.id === 'new') return null;
  const d = dial(L), full = L.stage.id === 'personal';
  if (d.dir === 'ease') return { load: full ? 0.9 : 0.95, setDelta: full ? -1 : 0, note: `QK has learned that ${list(d.why.slice(0, 2))}, so today is ${full ? '10% lighter with one set fewer on the extras' : '5% lighter'}.` };
  if (d.dir === 'push' && full) return { load: 1, setDelta: 1, note: `QK has learned that ${list(d.why.slice(0, 2))}, so there is one more set on the extras.` };
  return null;
}

/**
 * Everything QK would change or point out for this person, each with its reason.
 * `labels` maps a camera fault id to plain words (the app passes its rule cues).
 * @returns [{ area: 'training'|'schedule'|'movement'|'food'|'recovery', text, sure }]
 */
export function insights(L, { labels = {}, goal = null } = {}) {
  const out = [], sure = L.stage.id === 'personal';
  if (L.stage.id === 'new') return out;
  const add = (area, text) => out.push({ area, text, sure });
  const d = dial(L);
  if (d.dir === 'ease') add('training', `Easing your training: ${list(d.why.slice(0, 2))}. Less load now so you keep progressing.`);
  if (d.dir === 'push') add('training', sure ? `Adding work: ${list(d.why.slice(0, 2))}.` : `You look ready for more: ${list(d.why.slice(0, 2))}. The app adds work once it has 4 weeks of your training.`);
  if (L.strength.fastest && L.strength.fastest.pct >= 3) add('training', `${L.strength.fastest.name} is your fastest mover: up ${L.strength.fastest.pct}% in 3 weeks.`);
  for (const s of L.strength.stuck.slice(0, 1)) add('training', `${s.name} has not moved in 6 weeks. QK changes its sets and reps to get it going.`);

  const r = L.rhythm;
  if (r.planned && r.perWeek <= r.planned - 1 && L.days >= 21) add('schedule', `You train ${r.perWeek % 1 ? r.perWeek : Math.round(r.perWeek)} days most weeks, not ${r.planned}. A ${Math.max(2, Math.round(r.perWeek))}-day plan would fit your life better and cover every muscle.`);
  if (r.bestDays.length >= 2) add('schedule', `You show up most on ${list(r.bestDays.map(i => WEEKDAYS[i]))}${r.partOfDay ? `, usually in the ${r.partOfDay}` : ''}.`);

  for (const m of L.movement.slice(0, 2)) {
    const what = labels[m.fault] || m.fault.replace(/_/g, ' ');
    add('movement', m.trend === 'improving' ? `${m.name}: "${what}" is getting better. Keep the same cue.` : `${m.name}: "${what}" shows up in ${Math.round(m.rate * 100)}% of your sets. QK cues it first and adds work for it.`);
  }
  for (const x of L.depth.slice(0, 1)) add('movement', x.change > 0 ? `${x.name}: you now move ${x.change}% deeper than when you started.` : `${x.name}: your range has shortened by ${-x.change}%. Lighter weight, full range.`);

  const f = L.food;
  if (f.onProtein != null && f.onProtein < 0.5) add('food', `You reach your protein on ${Math.round(f.onProtein * 100)}% of days. QK puts protein first in every meal option.`);
  if (f.weekendExtra != null && f.weekendExtra >= 300) add('food', `Friday to Sunday you eat about ${Math.round(f.weekendExtra / 50) * 50} kcal more a day than on weekdays. The app plans those days around it instead of fighting it.`);
  if (f.onKcal != null && f.onKcal >= 0.7 && (f.onProtein ?? 0) >= 0.7) add('food', 'Your food is on plan most days. Nothing to change.');
  if (f.days > 0 && f.days < 5 && L.days >= 14) add('food', `You logged food on ${f.days} of the last 14 days. The more QK sees, the closer your plan gets.`);
  if (L.body.perWeek != null && goal === 'lose' && L.body.perWeek > -0.1) add('food', 'Your weight has held for 4 weeks. Your next check-in will offer a small change.');

  if (L.recovery.level === 'low') add('recovery', L.recovery.sleepH != null && L.recovery.sleepH < 6.5 ? `You average ${L.recovery.sleepH} hours of sleep. An earlier wind-down is the biggest win you have.` : 'Stress and tiredness have been high. Short sessions and a daily calm practice until it settles.');
  if (L.recovery.level === 'good') add('recovery', 'You recover well. That is why QK can ask more of you.');
  return out;
}

/** What still needs work, short and specific (for the lifelong record). */
export function toImprove(L, opts) {
  return insights(L, opts).filter(i => !/getting better|Nothing to change|fastest mover|recover well|show up most|deeper than/.test(i.text)).map(i => i.text);
}
