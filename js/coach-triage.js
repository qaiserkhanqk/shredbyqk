// Coach dashboard: "Who needs me today" (five-star roadmap, Coaching, 22 Dec 2026). One ranked list, one row per client,
// built from what the dashboard already loads: the client card (js/dash.js), the readiness / load / jump / check-in
// alerts (js/coachperf.js), chat messages handed to the coach, programmes sent but not started, physio review requests
// and the synced Recovery score. Nothing new is asked of the client's phone and nothing new is uploaded.
// Every row says which rule put it there and the numbers behind it; the rules are listed on the page (TRIAGE_RULES).
// Thresholds marked [J] are coaching judgement, not published cut-offs. Pure functions, unit tested
// (tests/coach-triage.test.mjs). These are prompts for a conversation, never a statement about anyone's health.
import { MISSED_MIN, QUIET_DAYS, QUIET_ASK_DAYS, openSupport } from './dash.js';
import { RULES as PERF } from './coachperf.js';

const D = 864e5;
export const RECOVERY_LOW = 50;        // synced Recovery score (0-100) under this is worth a question [J]
export const PROGRAMME_WAIT_DAYS = 3;  // days a programme you sent may wait before it is listed [J]
const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** The rules, most urgent first. `rule` is the sentence shown under "How this list is ranked". */
export const TRIAGE_RULES = Object.freeze([
  { id: 'support', label: 'Asked for support', action: 'Reply', rule: 'They pressed "Ask my coach for support" and you have not marked it as seen. Always first; it cannot be ticked off, only marked as seen.' },
  { id: 'handed', label: 'A message is waiting for you', action: 'Reply', rule: 'Your assistant handed you one of their chat messages (pain, medicine, money, a complaint) and it is not marked handled.' },
  { id: 'review', label: 'Asked for a physio review', action: 'Mark received', rule: 'They sent a physio review request and you have not marked it as received.' },
  { id: 'care', label: 'Sore or rough days', action: 'Check in', rule: 'A sore area on their profile, 2 or more rough days in the last 7 [J], or low mood several days running (only if they chose to share that).' },
  { id: 'readiness', label: 'Readiness below their usual', action: 'Check in', rule: `Morning readiness ${PERF.readinessBelow}+ points under their own usual on ${PERF.readinessDays} days running [J].` },
  { id: 'missed', label: 'Skipped planned sessions', action: 'Check in', rule: `They said "Skipping today" on ${MISSED_MIN} or more planned sessions in 14 days [J]. Days with no data are never counted as skips.` },
  { id: 'load', label: 'Training load jumped', action: 'Look at their week', rule: `Last 7 days of training load more than ${PERF.acwr} times their usual week [J].` },
  { id: 'jump', label: 'Jump height down', action: 'Look at their week', rule: `Latest jump ${PERF.jumpDropPct}% or more under the average of their ${PERF.jumpPrev} before [J].` },
  { id: 'form', label: 'Form dropped', action: 'Look at their form', rule: 'Form score 10 or more points under last week [J], or a form review is waiting.' },
  { id: 'recovery', label: 'Low Recovery score', action: 'Check in', rule: `Their Recovery score is under ${RECOVERY_LOW} out of 100 [J] and they synced in the last ${QUIET_DAYS} days.` },
  { id: 'checkin', label: 'Check-ins stopped', action: 'Check in', rule: `No morning check-in for ${PERF.checkinGap}+ days after a steady run, or the weekly check-in is ${PERF.weeklyOverdue}+ days late [J].` },
  { id: 'programme', label: 'Programme not started', action: 'Check in', rule: `You sent a programme ${PROGRAMME_WAIT_DAYS} or more days ago [J] and they have not started it.` },
  { id: 'hello', label: 'Not started yet', action: 'Say hello', rule: 'They joined and nothing has been recorded yet.' },
  { id: 'quiet', label: 'No data for a while', action: 'Say hello', rule: `Nothing synced for ${QUIET_ASK_DAYS} days or more [J]. A few quiet days are never listed.` },
  { id: 'cheer', label: 'Personal best', action: 'Send a cheer', rule: 'A personal best this week.' },
].map((r, rank) => Object.freeze({ ...r, rank })));
const RULE = Object.fromEntries(TRIAGE_RULES.map(r => [r.id, r]));
/** Rules that still apply while a client is on a pause they chose (no nudges during a break). */
export const HELD_OK = Object.freeze(['support', 'handed', 'review']);

const pausedNow = (care, now) => { const p = care?.paused; return !!p && (p.kind === 'finished' || !p.until || String(p.until) >= dayKey(now)); };

/**
 * Every reason one client is on the list, most urgent first.
 * @param c client card (js/dash.js clientCard)
 * @param x { alerts: [{kind,title,why}], waiting: { n, topic }, program: { at, acceptedAt, label }, review: true, recovery: number }
 * @returns [{ rule, rank, label, why, action }]
 */
export function reasonsFor(c, x = {}, now = Date.now()) {
  if (!c) return [];
  const care = c.care || {}, out = [], add = (id, why) => out.push({ rule: id, rank: RULE[id].rank, label: RULE[id].label, action: RULE[id].action, why });
  if (openSupport(care)) add('support', 'Asked for support');
  if (x.waiting?.n > 0) add('handed', `${plural(x.waiting.n, 'message')} handed to you${x.waiting.topic ? `: ${x.waiting.topic}` : ''}`);
  if (x.review) add('review', 'Sent a physio review request');
  const soft = [care.moodLow ? `low mood ${care.moodLow} days in a row` : '', care.pain?.length ? `sore ${care.pain.join(', ')}` : '', care.rough7 >= 2 ? `${care.rough7} rough days this week` : ''].filter(Boolean);
  if (soft.length) add('care', soft.join(' · '));
  for (const a of x.alerts || []) {
    const id = a.kind === 'readiness' ? 'readiness' : a.kind === 'load' ? 'load' : a.kind === 'jump' ? 'jump' : a.kind === 'checkin' ? 'checkin' : null;
    if (id && !out.some(r => r.rule === id)) add(id, a.why || a.title);
  }
  if ((care.missed || 0) >= MISSED_MIN) add('missed', `Said they'd skip ${care.missed} planned sessions in 2 weeks`);
  const formDrop = c.form != null && c.formPrev != null && c.form <= c.formPrev - 10;
  if (formDrop) add('form', `Form down from ${c.formPrev}% to ${c.form}%`); else if (care.formReview) add('form', 'A form review is waiting');
  if (Number.isFinite(x.recovery) && x.recovery < RECOVERY_LOW && c.daysAway != null && c.daysAway < QUIET_DAYS) add('recovery', `Recovery score ${Math.round(x.recovery)} out of 100 (listed under ${RECOVERY_LOW})`);
  const pr = x.program;
  if (pr?.at && !pr.acceptedAt) { const days = Math.floor((now - Date.parse(pr.at)) / D); if (days >= PROGRAMME_WAIT_DAYS) add('programme', `${pr.label || 'The programme you set'} has waited ${plural(days, 'day')} (listed at ${PROGRAMME_WAIT_DAYS})`); }
  if (c.lastSeen == null) add('hello', 'Nothing recorded yet');
  else if (c.daysAway >= QUIET_ASK_DAYS) add('quiet', `Nothing synced for ${c.daysAway} days. Could be the phone, travel or a break`);
  if (c.prs?.length) add('cheer', `${plural(c.prs.length, 'personal best')} this week${c.prs[0]?.name ? `: ${c.prs.map(p => p.name).slice(0, 3).join(', ')}` : ''}`);
  const kept = pausedNow(care, now) ? out.filter(r => HELD_OK.includes(r.rule)) : out;
  return kept.sort((a, b) => a.rank - b.rank);
}

/* ---- "Done for today": the coach ticks a row off; it comes back tomorrow, or today if something more urgent appears ---- */
/** A mark for a row the coach dealt with. A support request is never ticked off here (use "Mark as seen"). */
export const doneMark = (row, now = Date.now()) => (row?.top && row.top.rule !== 'support' ? { day: dayKey(now), rank: row.top.rank } : null);
export const isDone = (mark, row, now = Date.now()) => !!mark && !!row?.top && row.top.rule !== 'support' && mark.day === dayKey(now) && row.top.rank >= mark.rank;
/** Marks from earlier days are dropped (the list starts fresh each morning). */
export function pruneDone(done = {}, now = Date.now()) { const d = dayKey(now), out = {}; for (const [id, m] of Object.entries(done || {})) if (m && m.day === d && Number.isFinite(m.rank)) out[id] = { day: m.day, rank: m.rank }; return out; }

/**
 * The list. One row per client with at least one reason; most urgent top reason first, then more reasons, then the
 * longest quiet, then name. Rows ticked off today move to `handled`.
 * @param o { now, alerts: {id: [...]}, waiting: {id: {n, topic}}, programs: {id: {...}}, reviews: {id: true}, recovery: {id: n}, done: {id: mark} }
 * @returns { open: [row], handled: [row], counts: { open, handled, clients, byRule: {rule: n} } }
 */
export function triage(cards = [], o = {}) {
  const now = o.now ?? Date.now(), rows = [];
  for (const c of cards || []) {
    const reasons = reasonsFor(c, { alerts: o.alerts?.[c.id], waiting: o.waiting?.[c.id], program: o.programs?.[c.id], review: !!o.reviews?.[c.id], recovery: o.recovery?.[c.id] }, now);
    if (reasons.length) rows.push({ id: c.id, name: c.name || 'Client', top: reasons[0], more: reasons.slice(1), reasons, daysAway: c.daysAway ?? null });
  }
  rows.sort((a, b) => a.top.rank - b.top.rank || b.reasons.length - a.reasons.length || (b.daysAway ?? -1) - (a.daysAway ?? -1) || a.name.localeCompare(b.name));
  const open = [], handled = [];
  for (const r of rows) (isDone(o.done?.[r.id], r, now) ? handled : open).push(r);
  const byRule = {}; for (const r of open) byRule[r.top.rule] = (byRule[r.top.rule] || 0) + 1;
  return { open, handled, counts: { open: open.length, handled: handled.length, clients: (cards || []).length, byRule } };
}

/** "3 to look at · 1 asked for support · 2 done today" for the card's corner. */
export function triageCount(t) {
  if (!t) return '';
  const asks = t.counts.byRule.support || 0;
  return [t.counts.open ? `${t.counts.open} to look at` : '', asks ? `${asks} asked for support` : '', t.counts.handled ? `${t.counts.handled} done today` : ''].filter(Boolean).join(' · ');
}
