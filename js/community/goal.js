// The club's collective goal and its reward status (Implementation Brief 03 §10, C8). Pure: no screen, no network.
//
// The server decides every number (supabase/migrations/20261226_club_c.sql). This file only turns what the server
// sent (club_goal_view) into plain lines. It never adds windows up, never estimates a window that was withheld, and
// never turns "withheld" into a zero. A window total exists only after its window has closed and only with at least
// 10 people in it; there is no live counter to show.
//
// What a member always sees: the founding rules, any correction to them, the windows shared so far, and their own
// choice. What a member never sees here: who took part, how many people took part, or anyone's own days.
// Taking part in the goal is its own choice, apart from joining the challenge. The wording asks nothing of people who
// have not chosen to count their days, and never says how far there is to go.
//
// The reward is a status and nothing else: locked, earned, released, corrected or expired. It is not points, a prize,
// money, a discount or anything to do with a subscription. "Released" is shown once (markSeen), however often the
// coach's release is retried.
import * as C from './club.js';

export const WITHHELD = 'Not enough people to share a number';
export const REWARD_WORDS = Object.freeze({
  locked: { label: 'Not open yet', line: 'The club resource is not open yet.' },
  earned: { label: 'Earned', line: 'The club reached its goal. Your coach can now release the resource.' },
  released: { label: 'Released', line: 'Your coach has released the club resource.' },
  corrected: { label: 'Corrected', line: 'Your coach corrected this. The resource is not open.' },
  expired: { label: 'Closed', line: 'The date for this has passed. The resource is not open.' },
});
const STATE_WORDS = Object.freeze({ draft: 'Not started', scheduled: 'Starts soon', running: 'Running', ended: 'Finished', withdrawn: 'Ended by your coach' });
const RESOURCE = /^resource:[a-z0-9-]{1,40}$/;
const int = x => (Number.isInteger(x) && x >= 0 ? x : null);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-05' → '5 Dec'. A calendar date from the server, read as written (never moved by the phone's time zone). */
export const dayLabel = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : ''; };
const days = n => `${n} counted day${n === 1 ? '' : 's'}`;

/** One window, as the server froze it. A withheld window never shows a figure. */
export function windowLine(w) {
  if (!w || !Number.isInteger(w.window)) return null;
  const when = w.from && w.to ? ` (${dayLabel(w.from)} to ${dayLabel(w.to)})` : '';
  const head = `Window ${w.window}${when}`;
  if (w.status !== 'released' || int(w.days) === null) return { no: w.window, shared: false, line: `${head}: ${WITHHELD}.` };
  return { no: w.window, shared: true, days: w.days, line: `${head}: ${days(w.days)}.` };
}
/** The total line: only the figure the server sent with the newest window. Never worked out here. */
export function totalLine(windows = [], target = null) {
  const last = [...windows].filter(w => w && Number.isInteger(w.window)).sort((a, b) => a.window - b.window).at(-1);
  if (!last) return 'Totals are shared after each window closes. There is no live count.';
  const all = int(last.cumulative), part = int(last.shared_total), of = int(target) ? ` The club's goal is ${target}.` : '';
  if (all !== null) return `Total so far: ${days(all)}.${of}`;
  if (part === null || !windows.some(w => w?.status === 'released')) return `Total so far: ${WITHHELD}.`;
  return `Total from the windows that could be shared: ${days(part)}.${of} A full total is not shown, so that no small group can be worked out.`;
}
/** The reward, in words. An unknown state reads as locked: nothing is ever shown as open by mistake. */
export function rewardLine(r) {
  if (!r) return null;
  const state = Object.hasOwn(REWARD_WORDS, r.state) ? r.state : 'locked', w = REWARD_WORDS[state];
  const resource = state === 'released' && RESOURCE.test(String(r.resource || '')) ? r.resource : null;   // an id inside the app, never a web address
  return { state, label: w.label, line: w.line, resource, open: !!resource, held: r.held === 'reconcile' ? 'The figures are being checked again. Nothing has been opened.' : null };
}
/** My own choice about the goal. Not shown to anyone else. */
export function consentCard(view) {
  const g = view?.goal; if (!g) return null;
  const on = view.consent?.on === true, open = g.state === 'scheduled' || g.state === 'running';
  if (on) return { on: true, line: 'Your challenge days count towards the club goal.', button: 'Stop counting my days', note: 'Totals already shared stay as they are. Nobody is told.',
    stays: ['Your plan', 'Your challenge days', 'Your points, wins and awards'] };
  if (!open) return { on: false, line: 'Your days are not counted towards the club goal.', button: null, note: null, stays: [] };
  return { on: false, line: 'Your days are not counted towards the club goal. That is fine either way.', button: 'Count my days', note: 'This is separate from joining the challenge. Only a club total is ever shared, never your days or your name.',
    stays: ['Your plan', 'Your challenge days', 'Your points, wins and awards'] };
}
/**
 * Everything the goal card shows, from one club_goal_view payload. Read only.
 *   { kind:'none' }                                   the club has no goal to show
 *   { kind:'goal', title, state, rules, corrections, windows, total, reward, consent, lines, basis }
 */
export function view(payload) {
  const g = payload?.goal;
  if (!g || !g.id) return { kind: 'none', lines: [] };
  const rules = String(g.rules || '').trim();
  const corrections = (Array.isArray(g.corrections) ? g.corrections : []).map(c => ({ version: c.version,
    line: [`Correction ${Math.max(1, (c.version || 2) - 1)}${c.at ? ` (${dayLabel(c.at)})` : ''}:`, c.rules_changed ? 'the rules were corrected.' : null,
      int(c.target_was) !== null && int(c.target_now) !== null ? `the goal changed from ${c.target_was} to ${c.target_now} counted days.` : null].filter(Boolean).join(' ') }));
  const ws = (Array.isArray(payload.windows) ? payload.windows : []).map(windowLine).filter(Boolean).sort((a, b) => a.no - b.no);
  const reward = rewardLine(payload.reward), consent = consentCard(payload);
  const frame = `${g.windows} window${g.windows === 1 ? '' : 's'} of ${g.window_days} day${g.window_days === 1 ? '' : 's'}, ${dayLabel(g.starts_on)} to ${dayLabel(g.ends_on)}. Each person counts for at most ${g.cap} day${g.cap === 1 ? '' : 's'} in a window.`;
  const total = totalLine(payload.windows || [], g.target);
  const basis = 'Days are added by members themselves: checked on their own phones or self-reported. Not checked by QK.';
  return { kind: 'goal', id: g.id, title: `Club goal: ${g.target} counted days together`, state: g.state, stateLabel: STATE_WORDS[g.state] || '', rules, frame, corrections, windows: ws, total, reward, consent, basis,
    lines: [frame, `Founding rules: ${rules}`, ...corrections.map(c => c.line), ...ws.map(w => w.line), total, ...(reward ? [reward.line] : []), basis] };
}
/** Has this exact goal payload changed since the one already on screen? (A retried call returns the same windows.) */
export const sameWindows = (a, b) => JSON.stringify(a?.windows || []) === JSON.stringify(b?.windows || []);

/* ---- the one thing kept on the phone: that "released" has been shown (so a retry never shows it twice) ---- */
const peek = S => (S?.club && typeof S.club === 'object' && S.club.goal) || null;
/** Should the "released" notice be shown now? Read only. True once per release; false for every other state. */
export function shouldAnnounce(S, reward) {
  const r = rewardLine(reward); if (!r || r.state !== 'released' || !reward.goal) return false;
  return peek(S)?.seen?.[reward.goal] !== (reward.released_at || true);
}
/** Record that the notice was shown. Returns true the first time, false on any repeat. Writes only S.club.goal. */
export function markSeen(S, reward) {
  if (!shouldAnnounce(S, reward)) return false;
  const st = (C.state(S).goal ||= { seen: {} }); (st.seen ||= {})[reward.goal] = reward.released_at || true;
  return true;
}
