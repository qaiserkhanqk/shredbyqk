// Daily wins (Home, daily wins and leaderboard brief §3): meaningful moments read from data the person already logs.
// No questionnaire, no points for opening or tapping, and never a second bonus for the same action: a win explains an
// action and the points it already earned; it adds none. Pure and deterministic; tested in tests/wins.test.mjs.
//
// Each win: { id (stable, account-scoped), day (local achievement date), cat, title, why, provenance, selfReport }.
// Wins are recomputed from the evidence every time, so an edited or deleted record retracts its win by itself, and a
// re-import, reinstall or a second device can never create a second one (same id). Only TODAY's wins are ever
// celebrated, and each id once: backfilled or imported days show in history, quietly.
import { dayEvidence, activeDays, keyOf, addDays, validSet, isDone, countsForPlan } from './evidence.js';
import { newBests } from './bests.js';
import { habitOf, walkWin } from './acts.js';

export const WINS_VERSION = 1;
// [J] a break long enough that coming back is worth a quiet word (no streak lost, nothing to "restore").
export const RETURN_GAP_DAYS = 7;
const ORDER = ['training', 'adapt', 'rehab', 'best', 'nutrition', 'activity', 'sleep', 'recovery', 'mind', 'fitness', 'return'];
// Settings a lighter day can carry (js/brain-today.js LIGHTER). Kept here so wins never imports the decision engine.
const LIGHTER = { intensity: ['rest', 'lighter'], volume: ['less'] };

/**
 * Wins on one day. opts: { now, key (YYYY-MM-DD, default today), uid, tz, exName: id → display name }.
 * Returns them most important first. Nothing about missed days, ever.
 */
export function dayWins(S = {}, { now = Date.now(), key, uid = 'local', tz, exName = x => x } = {}) {
  key ||= keyOf(now, tz);
  const ev = dayEvidence(S, key, { now, tz }), out = [];
  const add = (cat, title, why, extra = {}) => out.push({ id: `${uid}:${key}:${cat}`, day: key, cat, title, why, provenance: extra.provenance || [], selfReport: !!extra.selfReport, ...(extra.option ? { option: extra.option } : {}), ...(extra.ack ? { ack: true } : {}), v: WINS_VERSION });

  // 17 Dec 2026 (owner's brief §2): every line below comes from the session facts in js/evidence.js. A logged set is
  // acknowledged without saying the day is finished; "completed your planned session" needs a finished strength
  // session (or an approved, named replacement) on a day the plan in force had training. A run on a strength day is a
  // run. A pain or morning note alone never says rehab exercises were done.
  const T = ev.training;
  if (T.rehabSession === 'completed') add('rehab', 'You did today\'s rehab exercises', 'Your rehab check-in for today is logged. Extra repetitions don\'t add anything.', { provenance: ['rehab check-in'], selfReport: true });
  // 27 Dec 2026 (safety brief, phase 3): a workout that was all rehab is named once, by the line above.
  const t = trainingWin(T.rehabSession === 'completed' ? { ...T, sessions: T.sessions.filter(x => !(x.rehabSets > 0 && x.rehabSets === x.sets && x.outcome !== 'safety-stop')) } : T);
  if (t) add('training', t.title, t.why, { provenance: t.provenance, selfReport: t.selfReport, option: t.option, ack: t.ack });
  // A better set than a comparable earlier one (same exercise; heavier, or more reps at the same weight). One a day.
  const todays = (S.sessions || []).filter(s => validSet(s, now) && keyOf(s.at, tz) === key).sort((a, b) => a.at - b.at);
  for (const s of todays) {
    // Compared with earlier days only: a second set beating today's first is not better than "last" time (30 Dec 2026).
    const b = newBests((S.sessions || []).filter(x => x === s || keyOf(x.at, tz) !== key), s)[0];
    if (b) { add('best', `Better than your last comparable set: ${exName(s.ex)}`, `${b.label}, from your own log.`, { provenance: ['logged set'] }); break; }
  }
  if (ev.nutrition.met && !ev.nutrition.incomplete) add('nutrition', ev.nutrition.mode === 'targets' ? 'You ate to your plan today' : 'You logged your meals to plan',
    ev.nutrition.mode === 'targets' ? 'Two or more meals logged, calories close to your target and protein reached.' : 'Two or more meals logged.', { provenance: ['food log'] });
  // Choosing the easier approved option and finishing it is progress (brief §4). Needs the lighter change kept (not
  // undone) or the person's own "easier" answer to an offer, AND a session actually done today.
  const db = S.dayBrain || {}, dd = db.days?.[key], chose = Object.values(db.offers?.[key] || {}).includes('easier')
    || Object.entries(dd?.set || {}).some(([k, v]) => !dd.undone?.[k] && (LIGHTER[k] || []).includes(v));
  if (chose && T.sessions.some(x => isDone(x.outcome) && x.kind !== 'self-report')) add('adapt', 'You chose the lighter session and finished it', 'That\'s progress. Today\'s plan was lightened and you still trained.', { provenance: ['today\'s plan', ev.training.source] });
  // A walk toward the person's own walk habit (js/acts.js): one canonical walk, however many devices saw it. Its id is
  // the walk's own, so an edited date, a late watch copy or a re-import can never earn it twice.
  const hb = habitOf(S);
  const ww = (() => { try { return walkWin(S, hb, { uid, now, tz }); } catch { return null; } })();
  if (ww && ww.day === key) out.push(ww);
  if (ev.activity.met) add('activity', `You reached your ${ev.activity.goal.toLocaleString('en-GB')}-step goal`, 'Steps past your goal earn nothing extra.', { provenance: ['steps'] });
  // Sleep shows once, on the morning you woke up, and only as regularity against your own usual nights.
  if (ev.sleep.met && ev.sleep.usual != null) add('sleep', 'Your sleep was as regular as your usual nights', `About ${ev.sleep.hours} hours, close to your usual ${ev.sleep.usual}.`, { provenance: ['morning check-in'], selfReport: true });
  if (ev.recovery.actions > 0) add('recovery', 'You did a recovery session', 'Logged as recovery today.', { provenance: ['recovery log'] });
  if (ev.mind.finished > 0) add('mind', 'You took time for a calm practice', 'One practice a day counts; more is fine, it just doesn\'t add points.', { provenance: ['calm session'] });
  if (ev.fitness.tested) add('fitness', 'You completed your Fitness Age check', 'A dated check you can compare with next time. It estimates fitness, not cellular age.', { provenance: ['Fitness Age test'] });
  // Back after a break: quiet recognition only when there was an earlier active day at least a week before.
  const days = activeDays(S, { now, tz, from: addDays(key, -120) }).filter(d => d <= key);
  if (!t?.ack && days.at(-1) === key && days.length >= 2) { const prev = days.at(-2); if (prev <= addDays(key, -RETURN_GAP_DAYS)) add('return', 'Welcome back', 'You picked up where you left off. Nothing to make up.', { provenance: ['activity'] }); }
  return out.sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** "three exercises", "12 exercises" (n >= 2). */
const count = (n, w) => `${WORDS[n] || n} ${w}s`;
/**
 * The training line for one day, from the day's sessions (js/evidence.js sessionIndex). Most specific first:
 * a finished planned session, a finished replacement, a finished session, a run, other finished activity, sets
 * logged without a finish ("Activity logged" for older records), a self-report. null when nothing was done.
 * Exported so the calendar, the coach and the tests read the same sentence.
 */
export function trainingWin(T) {
  const xs = (T?.sessions || []).filter(x => x.kind !== 'self-report'), done = xs.filter(x => isDone(x.outcome));
  const runs = xs.filter(x => x.kind === 'run'), km = runs.reduce((a, x) => a + (x.km || 0), 0);
  const runWhy = runs.length ? (km ? `${Math.round(km * 10) / 10} km run logged.` : 'Run logged.') : '';
  const also = (why, skip) => [why, ...(skip !== 'run' && runWhy ? [runWhy] : [])].join(' ');
  const plan = done.find(x => countsForPlan(x));
  if (plan) {
    const adj = plan.outcome === 'completed-adjusted', rep = plan.kind !== 'strength';
    const title = T.scheduled && !T.hold ? (rep ? 'You completed your replacement session' : adj ? 'You completed the lighter version of your session' : 'You completed your planned session')
      : rep ? 'You completed your replacement session' : 'You completed a training session';
    const why = plan.kind === 'run' ? `${runWhy} Approved in place of your planned session.`
      : rep ? `Approved in place of your planned session.` : also(`${plural(plan.sets, 'set')} logged and the session finished.${adj ? ' The lighter version you chose.' : ''}`);
    return { title, why, provenance: [plan.kind === 'run' ? 'run' : 'logged set'], selfReport: false };
  }
  if (runs.length) return { title: runs.length > 1 ? `You went for ${runs.length} runs` : 'You went for a run', why: runWhy + (xs.some(x => x.kind === 'strength') ? ` ${plural(xs.filter(x => x.kind === 'strength').reduce((a, x) => a + x.sets, 0), 'strength set')} logged too.` : ''), provenance: ['run'], selfReport: false };
  const other = done.find(x => x.kind !== 'strength');
  if (other) return { title: other.kind === 'class' ? 'You finished a class' : 'You finished a guided session', why: 'Saved when you finished it.', provenance: [other.kind], selfReport: false };
  const n = xs.reduce((a, x) => a + x.sets, 0);
  if (n) {
    const legacy = xs.every(x => x.legacy);
    const safety = xs.find(x => x.outcome === 'safety-stop');
    const stop = safety || xs.find(x => ['stopped', 'interrupted', 'partial'].includes(x.outcome));
    // 18 Dec 2026 (owner's brief §2A): an ordinary stop or interruption saves the work and offers ONE next step when it
    // is safe (resume today, else reschedule). A safety stop or a day on hold never gets a resume or catch-up prompt.
    if (stop && !safety) {
      const ex = xs.filter(x => x.outcome === stop.outcome).reduce((a, x) => a + (x.exercises || 0), 0);
      const option = T.hold ? null : T.isToday ? { kind: 'resume', label: 'Pick it up again from Training' } : { kind: 'reschedule', label: 'Do the rest on another day' };
      return { title: ex > 1 ? `You logged ${count(ex, 'exercise')} today` : `You logged ${n === 1 ? 'a set' : `${n} sets`} today`,
        why: `Your work is saved.${option ? option.kind === 'resume' ? ' You can pick it up again from Training today.' : ' You can do the rest on another day.' : ''}`,
        provenance: ['logged set'], selfReport: false, ...(option ? { option } : {}) };
    }
    const why = safety ? 'You stopped when something felt wrong. That was the right call.'
      : legacy ? `${plural(n, 'set')} logged.` : 'Every set counts. This session isn\'t marked as finished.';
    return { title: legacy ? 'Activity logged' : `You logged ${n === 1 ? 'a set' : `${n} sets`} today`, why, provenance: ['logged set'], selfReport: false, ...(safety ? { ack: true } : {}) };
  }
  if ((T?.sessions || []).some(x => x.kind === 'self-report')) return { title: 'You trained today', why: 'You told the app you trained today.', provenance: ['self'], selfReport: true };
  return null;
}

/**
 * The one line on Home. wins: today's; ctx: { rest (planned rest day), suggestion (a short next action from the
 * Today engine) }. Returns { count, line, top: up to three different wins }.
 */
// next (18 Dec 2026, audit brief Phase 4): after a win, the one line about what happens next (js/homecontext.js
// nextAfterWin), built from records. Only after a win; an empty string adds nothing.
export function winsLine(wins = [], { rest = false, suggestion = '', next = '' } = {}) {
  // 27 Dec 2026 (client retention brief, phase 7): stopping because something felt wrong is acknowledged in kind words, but
  // it is not a win to count or celebrate, and nothing after it asks for more. It used to read "1 win today".
  const top = wins.slice(0, 3), ack = wins.find(w => w.ack); wins = wins.filter(w => !w.ack);
  if (!wins.length && ack) return { count: 0, top, line: ack.why };
  if (!wins.length) return { count: 0, top, line: rest ? 'Rest is part of today\'s plan.' : suggestion ? `No wins yet today. ${suggestion}` : 'No wins yet today. One small step counts.' };
  const base = `${wins.length} win${wins.length === 1 ? '' : 's'} today · ${wins[0].title}`;
  return { count: wins.length, top, line: next ? `${base}. ${next}` : base, ...(next ? { next } : {}) };
}

/** Which win (if any) gets the one celebration: today's, not seen before. seen: array of ids. */
// A win built from canonical records lists its source ids (members): if ANY of them was already celebrated (as a phone
// entry, before the watch copy arrived), the merged record is not celebrated again.
export function toCelebrate(wins = [], seen = [], { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), s = new Set(seen);
  return wins.find(w => !w.ack && w.day === today && !s.has(w.id) && !(w.members || []).some(m => s.has(`act:${m}`)) && w.cat !== 'return') || null;
}
/** Remember celebrated ids, and the source ids behind them (bounded, so the store never grows). */
export const remember = (seen = [], ids = [], members = []) => [...new Set([...seen, ...ids, ...members.map(m => `act:${m}`)])].slice(-60);
