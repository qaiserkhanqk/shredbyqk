// "Simplify my tracking" (Implementation Brief 03 §10, C9). Pure: no screen, no network. replay() writes nothing.
//
// The one input this looks at: the MORNING CHECK-IN (facts.checkin in js/decision.js).
// Why that one: it is optional, it is not a safety input, and decide() really reads it. It goes into the decision's
// inputs (so its id), into the "what is not known" list ("No check-in today, so how you feel is unknown.") and into
// the evidence list. decide() is pure, so the same stored facts give the same decision again. That makes the path
// reproducible. Restrictions, pain, rehab, medicines, a coach's lock and consent are never candidates.
//
// What replay() does: for each stored decision record { day, id, facts } it runs decide() twice on a frozen copy of
// the member's data. Once WITH the stored facts: the record counts only if that gives back the stored id. Once with
// the check-in left out and everything else fixed. It then compares the next action, what was open and what was
// blocked. It reads the past only. It changes no setting, writes no row and makes no network call.
//
// What it cannot see, and says so:
//   • The app does not keep past decision facts (S.decision.days holds only a fingerprint). Records must be handed in
//     by whoever kept them. With none, or too few, the answer is 'unknown'.
//   • The check-in is also read by today's training adjustments (js/brain-today.js). Those arrive here as fixed facts,
//     so a day that had an adjustment or a hold is counted as 'unknown', never as "no change".
//   • A day decided by a restriction is left out: this is about optional input, not safety.
// So the answers are only: 'no observed change in these decisions' (with how many), 'changed n of m', or 'unknown'.
// It never says the information has no value.
//
// offer() may then suggest asking for ONE optional thing less often, or pausing it, with scope, length, a preview and
// a way back. Never by itself. It stands aside when optional questions are off ("never ask"), when the member said not
// to suggest this again, and while the reminder experiment (js/experiment.js) is running: one experiment at a time.
// apply() and restore() write only S.club.simplify and say what the screen code must switch. They switch nothing.
import * as D from '../decision.js';
import * as C from './club.js';

export const SIMPLIFY_VERSION = 1;
export const MIN_RECORDS = 5;        // [J] fewer re-runnable days than this: 'unknown'
export const MIN_SHARE = 0.5;        // [J] under half of the days with a check-in could be re-run: 'unknown'
export const PAUSE_DAYS = 14;        // [J] a pause or a reduction lasts this long, then lapses by itself
export const REOFFER_DAYS = 60;      // [J] after "keep it as it is", do not suggest again for this long
const DAY = 864e5;

/** The inputs that may be replayed. One, on purpose. */
export const INPUTS = Object.freeze({ checkin: Object.freeze({ fact: 'checkin', label: 'the morning check-in', reminder: 'checkin-ask' }) });
/** The optional reminders an offer may ever name. Everything else is out, whatever it is called. */
export const OPTIONAL = Object.freeze({ 'checkin-ask': Object.freeze({ kind: 'optional-question', label: 'the morning check-in question', pref: 'prefs.checkin' }) });
/** Kinds that are never reduced or paused by this feature. A reminder with any of these is refused, even if listed above. */
export const EXCLUDED = Object.freeze(['safety', 'medical', 'rehab', 'clinician-required', 'consent', 'critical-follow-up', 'user-requested']);

/** May this reminder ever be offered for a reduction? reminder: { id, kinds?: [], setByUser? } */
export function eligible(reminder) {
  const id = typeof reminder === 'string' ? reminder : reminder?.id;
  if (!id || !Object.hasOwn(OPTIONAL, id)) return { ok: false, why: 'not-listed' };
  const kinds = typeof reminder === 'object' ? [...(reminder.kinds || []), ...(reminder.kind ? [reminder.kind] : [])] : [];
  const hit = kinds.find(k => EXCLUDED.includes(k));
  if (hit) return { ok: false, why: hit };
  if (typeof reminder === 'object' && reminder.setByUser) return { ok: false, why: 'user-requested' };
  return { ok: true, why: null };
}

const clone = x => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));
function deepFreeze(o, seen = new Set()) {
  if (!o || typeof o !== 'object' || seen.has(o)) return o;
  seen.add(o); for (const k of Object.keys(o)) deepFreeze(o[k], seen);
  return Object.freeze(o);
}
const acts = d => [...d.permitted].sort().join(',');
const blocks = d => d.blocked.map(b => `${b.action}:${b.reason}`).sort().join(',');
const brainTouched = f => !!f?.brain?.hold || (f?.brain?.changes || []).some(c => c && !c.undone);

/**
 * Re-run stored decisions with one optional input left out. Read only: S is copied and the copy is frozen.
 *   records  [{ day, id, facts }]  facts exactly as they were given to decide() at the time
 *   input    'checkin'
 * Returns { v, input, kind: 'no-change' | 'changed' | 'unknown', why?, n, changed, m, unknown: { reason: count },
 *           changes: [{ day, action?, opened, closed, blockedWas, blockedNow }], lines, notes, writes: 0 }
 *   m  records handed in;  n  records that could be re-run and compared;  changed  of those n, how many differ.
 */
export function replay(S, records, input = 'checkin') {
  const base = { v: SIMPLIFY_VERSION, input, n: 0, changed: 0, m: Array.isArray(records) ? records.length : 0, unknown: {}, changes: [], notes: [], writes: 0 };
  const def = Object.hasOwn(INPUTS, input) ? INPUTS[input] : null;
  if (!def) return { ...base, kind: 'unknown', why: 'not-replayable', lines: ['Unknown. This is not something the app can re-run.'] };
  if (!S || !Array.isArray(records) || !records.length) return { ...base, kind: 'unknown', why: 'no-records', lines: ['Unknown. There are no past decisions kept that can be re-run.'] };
  let snap; try { snap = deepFreeze(clone(S)); } catch { return { ...base, kind: 'unknown', why: 'missing-context', lines: ['Unknown. Your past data could not be read safely.'] }; }
  const miss = why => { base.unknown[why] = (base.unknown[why] || 0) + 1; };
  const seen = new Set(); let withInput = 0, limitsDiffer = 0;
  for (const r of records) {
    const f = r?.facts;
    if (!r || !r.id || !f || typeof f !== 'object' || !f.day || !Number.isFinite(f.now)) { miss('missing-context'); continue; }
    if (seen.has(r.id)) { miss('duplicate'); continue; } seen.add(r.id);
    if (!f[def.fact]) { miss('input-absent'); continue; }                       // nothing to leave out that day
    withInput++;
    if (f.gate && f.gate.exercise === false) { miss('restricted-day'); continue; } // decided by a restriction: not this feature's business
    if (brainTouched(f)) { miss('overlapping-change'); continue; }               // the check-in may have fed that adjustment
    let a, b;
    try { a = D.decide(snap, deepFreeze(clone(f))); } catch { miss('missing-context'); continue; }
    if (a.id !== r.id) { miss('not-reproducible'); continue; }
    try { b = D.decide(snap, deepFreeze({ ...clone(f), [def.fact]: null })); } catch { miss('missing-context'); continue; }
    base.n++;
    if (b.limits.length !== a.limits.length) limitsDiffer++;
    const actionDiff = a.primary.act !== b.primary.act || (a.alternative?.act || null) !== (b.alternative?.act || null) || a.restricted !== b.restricted;
    if (actionDiff || acts(a) !== acts(b) || blocks(a) !== blocks(b)) {
      base.changed++;
      base.changes.push({ day: a.day, ...(a.primary.act !== b.primary.act ? { action: { from: a.primary.act, to: b.primary.act } } : {}),
        opened: b.permitted.filter(x => !a.permitted.includes(x)), closed: a.permitted.filter(x => !b.permitted.includes(x)), blockedWas: blocks(a), blockedNow: blocks(b) });
    }
  }
  const left = Object.entries(base.unknown).filter(([k]) => k !== 'input-absent' && k !== 'duplicate').reduce((s, [, v]) => s + v, 0);
  if (limitsDiffer) base.notes.push('Without a check-in the app says how you feel is unknown.');
  base.notes.push('This looks at the next action and what was open to you. It does not look at anything else a check-in is used for.');
  if (left) base.notes.push(`${left} day${left === 1 ? '' : 's'} could not be re-run and ${left === 1 ? 'is' : 'are'} counted as unknown.`);
  if (base.n < MIN_RECORDS) return { ...base, kind: 'unknown', why: 'too-few', lines: [`Unknown. Only ${base.n} day${base.n === 1 ? '' : 's'} could be re-run. That is too few to say anything.`, ...base.notes.slice(-1 - (left ? 1 : 0))] };
  if (base.n < withInput * MIN_SHARE) return { ...base, kind: 'unknown', why: 'mostly-unknown', lines: ['Unknown. Most of the days with a check-in could not be re-run.', ...base.notes] };
  if (base.changed) return { ...base, kind: 'changed', lines: [`Leaving out ${def.label} changed ${base.changed} of ${base.n} decisions.`, ...base.notes] };
  return { ...base, kind: 'no-change', lines: [`No observed change in these ${base.n} decisions when ${def.label} was left out.`, ...base.notes] };
}

/* ------------------------------------------------ the offer ------------------------------------------------ */
const peek = S => (S?.club && typeof S.club === 'object' && S.club.simplify) || null;
const experimentRunning = S => S?.experiment?.status === 'running';
/** What is in force right now, or null. A reduction past its end date reads as nothing: it lapses by itself. */
export function active(S, now) {
  const a = peek(S)?.active;
  return a && Number.isFinite(now) && now < a.until ? { reminder: a.reminder, mode: a.mode, from: a.from, until: a.until } : null;
}
/**
 * An offer to ask for one optional thing less, or nothing. Read only. Never automatic: it is a card with choices.
 *   { kind: 'none', why }  why: 'no-result' | 'changed' | 'unknown' | 'never-ask' | 'experiment' | 'active' | 'declined' | 'already-off' | excluded kind
 *   { kind: 'offer', reminder, scope, days, until, lines, preview, stays, choices, restore, auto: false }
 */
export function offer(S, result, { now, reminder = null } = {}) {
  const none = why => ({ kind: 'none', why, writes: 0 });
  if (!result || !Number.isFinite(now)) return none('no-result');
  if (result.kind !== 'no-change') return none(result.kind === 'changed' ? 'changed' : 'unknown');
  const def = Object.hasOwn(INPUTS, result.input) ? INPUTS[result.input] : null; if (!def) return none('unknown');
  const el = eligible(reminder ? { ...reminder, id: reminder.id || def.reminder } : def.reminder); if (!el.ok) return none(el.why);
  if (reminder && reminder.id && reminder.id !== def.reminder) return none('not-listed');
  const st = peek(S);
  if (S?.prefs?.askNone || st?.never) return none('never-ask');
  if (experimentRunning(S)) return none('experiment');
  if (active(S, now)) return none('active');
  if (st?.declinedAt && now - st.declinedAt < REOFFER_DAYS * DAY) return none('declined');
  if (S?.prefs?.checkin === false) return none('already-off');
  const until = now + PAUSE_DAYS * DAY, label = OPTIONAL[def.reminder].label;
  return { kind: 'offer', v: SIMPLIFY_VERSION, reminder: def.reminder, input: result.input, basis: { n: result.n, m: result.m }, auto: false, writes: 0,
    scope: `Only ${label}. Nothing else.`, days: PAUSE_DAYS, until,
    lines: [result.lines[0], 'If you like, the app can ask for it less often for a while. You can still check in whenever you want.'],
    preview: [`For ${PAUSE_DAYS} days the app asks on training days only, or not at all. Your choice.`, 'You can still open the check-in yourself on any day.', `After ${PAUSE_DAYS} days it goes back to how it is now, without you doing anything.`],
    stays: ['Safety and medical messages', 'Rehab reminders', 'Anything your clinician or coach requires', 'Consent questions', 'Follow-ups after something you reported', 'Reminders you set yourself', 'Your plan and your targets'],
    choices: [{ id: 'reduce', label: 'Ask on training days only' }, { id: 'pause', label: `Pause it for ${PAUSE_DAYS} days` }, { id: 'keep', label: 'Keep it as it is' }, { id: 'never', label: 'Do not suggest this again' }],
    restore: { label: 'Ask every day again', when: 'any time' } };
}
/**
 * Record the member's choice. Writes only S.club.simplify. Returns what the screen code must switch; this switches nothing.
 *   choice 'reduce' | 'pause'  → { ok, toggle: { reminder, pref, mode, until } }
 *   choice 'keep' | 'never'    → { ok, toggle: null }
 */
export function apply(S, off, choice, { now } = {}) {
  if (!off || off.kind !== 'offer' || !Number.isFinite(now) || !eligible(off.reminder).ok) return { ok: false, why: 'no-offer', toggle: null };
  if (!['reduce', 'pause', 'keep', 'never'].includes(choice)) return { ok: false, why: 'choice', toggle: null };
  if ((choice === 'reduce' || choice === 'pause') && (S?.prefs?.askNone || experimentRunning(S))) return { ok: false, why: experimentRunning(S) ? 'experiment' : 'never-ask', toggle: null };
  const st = (C.state(S).simplify ||= { v: SIMPLIFY_VERSION, log: [] }); st.log ||= [];
  if (choice === 'keep') { st.declinedAt = now; st.log.push({ at: now, what: 'kept' }); return { ok: true, toggle: null }; }
  if (choice === 'never') { st.never = true; st.log.push({ at: now, what: 'never' }); return { ok: true, toggle: null }; }
  const until = now + PAUSE_DAYS * DAY, mode = choice === 'pause' ? 'off' : 'training-days';
  st.active = { reminder: off.reminder, mode, from: now, until, basis: off.basis || null };
  st.log.push({ at: now, what: mode, until }); st.log = st.log.slice(-20);
  return { ok: true, toggle: { reminder: off.reminder, pref: OPTIONAL[off.reminder].pref, mode, until }, restore: { label: 'Ask every day again' } };
}
/** Put it back, now or because the time is up. Writes only S.club.simplify. Returns what the screen code must switch back. */
export function restore(S, { now } = {}) {
  const st = peek(S), a = st?.active;
  if (!a) return { ok: false, why: 'nothing-active', toggle: null };
  delete st.active; (st.log ||= []).push({ at: now, what: 'restored' });
  return { ok: true, toggle: { reminder: a.reminder, pref: OPTIONAL[a.reminder]?.pref || null, mode: 'every-day', until: null } };
}
/** Is a reduction past its end date and still recorded? (The screen code calls restore() when this is true.) */
export const due = (S, now) => { const a = peek(S)?.active; return !!a && Number.isFinite(now) && now >= a.until; };
