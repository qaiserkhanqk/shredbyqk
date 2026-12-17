// Daily wins (Home, daily wins and leaderboard brief §3): meaningful moments read from data the person already logs.
// No questionnaire, no points for opening or tapping, and never a second bonus for the same action: a win explains an
// action and the points it already earned; it adds none. Pure and deterministic; tested in tests/wins.test.mjs.
//
// Each win: { id (stable, account-scoped), day (local achievement date), cat, title, why, provenance, selfReport }.
// Wins are recomputed from the evidence every time, so an edited or deleted record retracts its win by itself, and a
// re-import, reinstall or a second device can never create a second one (same id). Only TODAY's wins are ever
// celebrated, and each id once: backfilled or imported days show in history, quietly.
import { dayEvidence, activeDays, keyOf, addDays, validSet } from './evidence.js';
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
  const add = (cat, title, why, extra = {}) => out.push({ id: `${uid}:${key}:${cat}`, day: key, cat, title, why, provenance: extra.provenance || [], selfReport: !!extra.selfReport, v: WINS_VERSION });

  if (ev.training.rehab) add('rehab', 'You did today\'s rehab exercises', 'Your rehab check-in for today is logged. Extra repetitions don\'t add anything.', { provenance: ['rehab check-in'], selfReport: true });
  if (ev.training.met && ev.training.source !== 'rehab') {
    const planned = ev.training.planned === true;
    add('training', planned ? 'You completed your planned session' : 'You trained today',
      ev.training.selfReport ? 'You told the app you trained today.' : `${ev.training.sets} logged set${ev.training.sets === 1 ? '' : 's'} today.`,
      { provenance: [ev.training.source], selfReport: ev.training.selfReport });
  }
  // A better set than a comparable earlier one (same exercise; heavier, or more reps at the same weight). One a day.
  const todays = (S.sessions || []).filter(s => validSet(s, now) && keyOf(s.at, tz) === key).sort((a, b) => a.at - b.at);
  for (const s of todays) {
    const b = newBests(S.sessions || [], s)[0];
    if (b) { add('best', `Better than your last comparable set: ${exName(s.ex)}`, `${b.label}, from your own log.`, { provenance: ['logged set'] }); break; }
  }
  if (ev.nutrition.met && !ev.nutrition.incomplete) add('nutrition', ev.nutrition.mode === 'targets' ? 'You ate to your plan today' : 'You logged your meals to plan',
    ev.nutrition.mode === 'targets' ? 'Two or more meals logged, calories close to your target and protein reached.' : 'Two or more meals logged.', { provenance: ['food log'] });
  // Choosing the easier approved option and finishing it is progress (brief §4). Needs the lighter change kept (not
  // undone) or the person's own "easier" answer to an offer, AND a session actually done today.
  const db = S.dayBrain || {}, dd = db.days?.[key], chose = Object.values(db.offers?.[key] || {}).includes('easier')
    || Object.entries(dd?.set || {}).some(([k, v]) => !dd.undone?.[k] && (LIGHTER[k] || []).includes(v));
  if (chose && ev.training.met && ev.training.source !== 'rehab') add('adapt', 'You chose the lighter session and finished it', 'That\'s progress. Today\'s plan was lightened and you still trained.', { provenance: ['today\'s plan', ev.training.source] });
  // A walk toward the person's own walk habit (js/acts.js): one canonical walk, however many devices saw it. Its id is
  // the walk's own, so an edited date, a late watch copy or a re-import can never earn it twice.
  const hb = habitOf(S);
  const ww = (() => { try { return walkWin(S, hb, { uid, now, tz }); } catch { return null; } })();
  if (ww && ww.day === key) out.push(ww);
  if (ev.activity.met) add('activity', `You reached your ${ev.activity.goal.toLocaleString('en-GB')}-step goal`, 'Steps past your goal earn nothing extra.', { provenance: ['steps'] });
  // Sleep shows once, on the morning you woke up, and only as regularity against your own usual nights.
  if (ev.sleep.met && ev.sleep.usual != null) add('sleep', 'Your sleep was as regular as your usual nights', `About ${ev.sleep.hours} hours, close to your usual ${ev.sleep.usual}.`, { provenance: ['morning check-in'], selfReport: true });
  if (ev.recovery.actions > 0) add('recovery', 'You did a recovery session', 'Logged as recovery today.', { provenance: ['recovery log'] });
  if (ev.mind.met) add('mind', 'You took time for a calm practice', 'One practice a day counts; more is fine, it just doesn\'t add points.', { provenance: ['calm session'] });
  if (ev.fitness.tested) add('fitness', 'You completed your Fitness Age check', 'A dated check you can compare with next time. It estimates fitness, not cellular age.', { provenance: ['Fitness Age test'] });
  // Back after a break: quiet recognition only when there was an earlier active day at least a week before.
  const days = activeDays(S, { now, tz, from: addDays(key, -120) }).filter(d => d <= key);
  if (days.at(-1) === key && days.length >= 2) { const prev = days.at(-2); if (prev <= addDays(key, -RETURN_GAP_DAYS)) add('return', 'Welcome back', 'You picked up where you left off. Nothing to make up.', { provenance: ['activity'] }); }
  return out.sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
}

/**
 * The one line on Home. wins: today's; ctx: { rest (planned rest day), suggestion (a short next action from the
 * Today engine) }. Returns { count, line, top: up to three different wins }.
 */
export function winsLine(wins = [], { rest = false, suggestion = '' } = {}) {
  const top = wins.slice(0, 3);
  if (!wins.length) return { count: 0, top, line: rest ? 'Rest is part of today\'s plan.' : suggestion ? `No wins yet today. ${suggestion}` : 'No wins yet today. One small step counts.' };
  return { count: wins.length, top, line: `${wins.length} win${wins.length === 1 ? '' : 's'} today · ${wins[0].title}` };
}

/** Which win (if any) gets the one celebration: today's, not seen before. seen: array of ids. */
// A win built from canonical records lists its source ids (members): if ANY of them was already celebrated (as a phone
// entry, before the watch copy arrived), the merged record is not celebrated again.
export function toCelebrate(wins = [], seen = [], { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), s = new Set(seen);
  return wins.find(w => w.day === today && !s.has(w.id) && !(w.members || []).some(m => s.has(`act:${m}`)) && w.cat !== 'return') || null;
}
/** Remember celebrated ids, and the source ids behind them (bounded, so the store never grows). */
export const remember = (seen = [], ids = [], members = []) => [...new Set([...seen, ...ids, ...members.map(m => `act:${m}`)])].slice(-60);
