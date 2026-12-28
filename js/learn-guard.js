// What the app has learned may change the plan only in small, explained, reversible ways, and never above a safety
// hold or a declared health condition (QK, 22 Dec 2026: "learns behaviour over time"; audit journey finding 7).
//
// Before this file: js/learn.js changed load and sets with no way to turn it off; the personal model's time-of-day
// offer (js/personal-model.js) was drawn only inside Me → "What QK has learned"; and what the member said in their own
// words (S.remember) reached nothing but the chat. Now:
//
//   1. guard(adj, S, { held })   wraps learn.adjust() in js/app.js todayAdjust():
//        • a hold from the one activity gate, or a declared condition on the cautious list (js/health-intake.js):
//          a learned PUSH (an added set) is dropped. A learned EASE always stays.
//        • the member's own switch (Me → Training, "Adjust my plan from what the app learns") off: no learned push or
//          ease, except that an ease stays while a hold or a cautious condition is on.
//      Sizes are unchanged and small: at most 10% lighter or one set on the extras (js/learn.js).
//   2. offer(S, now, …)          one suggestion at most, shown on Home (js/learn-offer-ui.js): move the usual training
//      time, from the member's own logs (the personal model's offer) or their own saved words ("mornings only").
//      Nothing changes unless they accept; Accept can be undone; "Not now" twice ends it. Never shown during a hold.
//
// [J] Every rule here is a judgement about safe ordering, not a finding from a study: a push is optional, so anything
// that argues for caution wins. The word patterns are deliberately narrow: a sentence that does not match changes nothing.
import { cautious } from './health-intake.js';

export const learnOn = S => S?.prefs?.learnAdjust !== false;
export const GUARD_NOTE = 'No extra set from the app today: it adds none by itself while a hold or a health condition is on your profile.';

/** The learned adjustment that may be used today, or null. adj: what learn.adjust() returned. held: any gate hold. */
export function guard(adj, S, { held = false, noAdd = false } = {}) {
  if (!adj) return null;
  // 26 Dec 2026: in a cut, a diet break or the first weeks after one, the app adds no set by itself (js/phase-train.js).
  if (noAdd && (adj.setDelta ?? 0) > 0 && !((adj.load ?? 1) < 1)) return null;
  const careful = !!held || cautious(S), push = (adj.setDelta ?? 0) > 0, ease = (adj.load ?? 1) < 1 || (adj.setDelta ?? 0) < 0;
  if (push && !ease) return careful || !learnOn(S) ? null : adj;
  if (ease) return learnOn(S) || careful ? adj : null;
  return learnOn(S) ? adj : null;
}

// ── The training-time offer ──────────────────────────────────────────────────────────────────────────────────────
export const TIME = Object.freeze({ am: '07:00', pm: '18:00' }); // the same two times the personal model's offer sets
const AM = /\b(mornings?\s+only|only\s+(in\s+the\s+)?mornings?|before\s+work|first\s+thing|early\s+mornings?\s+(are|is|work|suit))/i;
const PM_ = /\b(evenings?\s+only|only\s+(in\s+the\s+)?evenings?|after\s+work|only\s+at\s+night|nights?\s+only)/i;
const half = t => { const h = +String(t || '').split(':')[0]; return Number.isFinite(h) && t ? (h < 12 ? 'am' : 'pm') : null; };
const state = S => ((S.prefs ||= {}).learnOffers ||= {});

/** The slot their own saved words ask for, with the words, or null. Only everyday items they chose to keep. */
export function statedSlot(records = []) {
  const mine = records.filter(r => r && (r.type === 'preference' || r.type === 'barrier') && r.status === 'active' && r.scope !== 'now' && r.sensitivity === 'everyday').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  for (const r of mine) { const am = AM.test(r.wording), pm = PM_.test(r.wording); if (am !== pm) return { slot: am ? 'am' : 'pm', wording: r.wording }; }
  return null;
}

/**
 * The one offer for today, or null.
 * o: { held (any gate hold: no offer), records (active S.remember records), modelOffer (PM.suggestion result or null) }
 * Returns { id, source: 'words'|'logs', slot, time, text, why }.
 */
export function offer(S, now, { held = false, records = [], modelOffer = null } = {}) {
  if (held || !learnOn(S)) return null;
  const st = state(S), cur = half(S.plan?.time);
  const said = statedSlot(records);
  if (said && cur !== said.slot) {
    const id = 'time-' + said.slot, a = st[id];
    if (!a || (a.answer === 'later' && (a.n || 0) < 2 && now - a.at > 6 * 864e5)) return { id, source: 'words', slot: said.slot, time: TIME[said.slot],
      text: said.slot === 'am' ? 'Set your usual training time to the morning (07:00)?' : 'Set your usual training time to the evening (18:00)?',
      why: `You told QK: "${said.wording.length > 90 ? said.wording.slice(0, 89) + '…' : said.wording}". Nothing changes unless you accept.` };
  }
  if (modelOffer && modelOffer.kind === 'time' && cur !== modelOffer.slot) return { id: 'model', source: 'logs', slot: modelOffer.slot, time: modelOffer.time, text: modelOffer.text, why: `${modelOffer.evidence} Nothing changes unless you accept.` };
  return null;
}

/** Accept a words offer: sets the usual time, keeps the old one for Undo. Returns the new time. */
export function accept(S, o, now) {
  const prev = S.plan?.time ?? null; (S.plan ||= {}).time = o.time;
  state(S)[o.id] = { answer: 'accept', at: now, prev, time: o.time }; state(S).last = o.id;
  return o.time;
}
/** "Not now": asked once more after a week, then never. */
export function later(S, o, now) { const a = state(S)[o.id] || {}; state(S)[o.id] = { answer: 'later', at: now, n: (a.n || 0) + 1 }; state(S).last = o.id; }
/** The answer given today that can still be undone, or null. */
export function undoable(S, now) {
  const st = S?.prefs?.learnOffers, a = st?.last && st[st.last];
  return a && a.answer === 'accept' && now - a.at < 864e5 && S.plan?.time === a.time ? { id: st.last, ...a } : null;
}
/** Undo an accepted words offer: the old time comes back and the offer is not made again. */
export function undo(S, now) {
  const u = undoable(S, now); if (!u) return false;
  if (u.prev == null) delete S.plan.time; else S.plan.time = u.prev;
  state(S)[u.id] = { answer: 'undone', at: now, n: 2 };
  return true;
}
