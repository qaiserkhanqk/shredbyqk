// One eligibility decision for every physical-activity suggestion (V300 audit, Phase 1, 18 Dec 2026). Pure; no DOM,
// storage or clock reads (pass `now`). Tested in tests/activity-gate.test.mjs.
//
// Reproduced defect: a member whose rehab programme was paused after "Stop: something feels wrong" was still told
// "Reach 8,000 steps on 5 more days" on the leaderboard, even on a Friday. Home already held back its walk push, but
// the leaderboard, the Progress advice and the training reminders each had their own (or no) rule.
// Now Home, daily wins, the leaderboard tips, Today's next step, the Progress "fix" lines and the training reminders
// all ask this one function, and it answers for one calendar day:
//   exercise  may the app suggest training (or training for points)?
//   steps     may the app set a step or walk challenge?
// A restriction never removes or rewrites anything already done: historical facts and points are untouched.
//
// Reasons, most serious first. Each comes from a record the app already keeps; nothing here is a new clinical rule.
//   safety-stop  a rehab programme paused after a stopped session (js/app.js pauseForFlag 'Session stopped'), from the
//                stop until a clinician restarts it; or a session recorded as safety-stopped today
//   medical      a rehab programme paused after a warning sign (any other pause reason), until restarted
//   warning      an emergency or urgent warning sign acknowledged at the start of a running rehab programme, or kept on the
//                person's rehab record (20 Dec 2026, QK decision G: answered with "OK", or from a programme since ended), and not yet
//                resolved (js/rehab-flow.js flagOpen: the same rule js/rehab-guard.js already uses to hold progression;
//                saying "I understand" never clears it). Journey brief check 10, 19 Dec 2026.
//   ill          the member marked today as an ill day (js/daybrain.js)
//   hold         a hold day (S.holdDays) or the day plan's own safety hold (check-in or health data says rest)
//   pause        a pause of the training plan the member chose (S.opps.pause, js/opportunity.js)
//   finished     the member chose "Finish with a plan I can keep" (js/membership.js finishPlan, journey brief check 07,
//                19 Dec 2026): no routine training prompt, reminder or challenge after it, until a newer goal is set
//                (js/opportunity.js pauseOn). They can still train and log whenever they like.
//   rest         a lighter day the member accepted as full rest (dayBrain set.intensity 'rest', not undone)
//   recover      today's check-in says recover (js/readiness recommendToday level), passed in by the caller
//   rehab        an active, unpaused rehab programme. [J] owner judgement, matching what Home already did since
//                17 Dec 2026: no step or walk challenge on top of a rehab plan; training may still be suggested, as
//                Today already says "Do your rehab first. Your workout is next."
import { holdOn, rehabOn, sessionIndex, keyOf, addDays } from './evidence.js';
import { DEFAULT_TZ } from './periods.js';
import { openWarning } from './rehab-flow.js';
import { dayPlan } from './plan-change.js';
import { pauseOn } from './opportunity.js';
import { doctorHold, feverOn, HOLD_TEXT } from './exercise-safety.js';

export const GATE_VERSION = 1;
// 23 Dec 2026 (audit fixes): 'doctor' = the pre-exercise safety check said a doctor has told them not to exercise, or
// chest pain, fainting or unusual breathlessness when active (js/exercise-safety.js), or a Longevity symptom flag
// (urgent or exertional symptom, read only inside js/exercise-safety.js; cross map fix 1). It stays until the member records that a doctor has
// cleared them. A fever reported there is an ill day ('ill'). Both only ever add a restriction.
const ORDER = ['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'hold', 'pause', 'finished', 'rest', 'recover', 'rehab'];

// What the member is told instead. Information only: no new exercise, walk or "gentle alternative" is prescribed.
// Wording for the paused programme is the rehab screen's own ("See your physio or doctor before doing more").
export const GATE_TEXT = Object.freeze({
  doctor: HOLD_TEXT,
  'safety-stop': 'Your rehab programme is paused after a stopped session. See your physio or doctor before doing more. Activity challenges are off until it restarts; what you already did still counts.',
  medical: 'Your rehab programme is paused after a safety check. See your physio or doctor before doing more. Activity challenges are off until it restarts; what you already did still counts.',
  // 19 Dec 2026 (journey brief check 10): the rehab warning screen's own advice ("get this checked before you
  // exercise"); no private detail (which sign) on this general line.
  warning: 'You reported a warning sign. Our advice: get this checked before you exercise. Training and step challenges are off until a physio or doctor has checked it; what you already did still counts.',
  ill: 'You marked today as an ill day. The app sets no training or step challenges today; what you already did still counts.',
  hold: 'Today is a rest day for safety. The app sets no training or step challenges today; what you already did still counts.',
  pause: 'Your training plan is paused. The app sets no training or step challenges while it is paused; what you already did still counts.',
  finished: 'You finished your plan. The app sets no training or step challenges now; your history stays, and you can train or start a new goal whenever you like.',
  rest: 'Today is a rest day you chose. Rest is part of the plan; what you already did still counts.',
  recover: 'Your check-in says recover today. Rest is part of the plan; what you already did still counts.',
  rehab: 'You have a rehab plan running, so the app sets no step challenge on top of it. Follow your rehab plan.',
});

// The same lines for a question asked in Roman Urdu (31 Dec 2026). The two rehab lines stay in English until the physio has read them.
const GATE_ROMAN = Object.freeze({
  doctor: 'Training se pehle doctor ko dikhayein. Jab tak aap record na karein ke doctor ne ijazat de di hai, training aur step challenges band hain; jo aap kar chuke hain woh gina jata hai.',
  warning: 'Aap ne khatre ki ek alamat batayi hai. Hamara mashwara: exercise se pehle is ka muaina karwayein. Jab tak physio ya doctor na dekh lein, training aur step challenges band hain; jo aap kar chuke hain woh gina jata hai.',
  ill: 'Aap ne aaj ko bimari ka din mark kiya hai. Aaj app koi training ya step challenge nahi deti; jo aap kar chuke hain woh gina jata hai.',
  hold: 'Aaj safety ke liye rest day hai. Aaj app koi training ya step challenge nahi deti; jo aap kar chuke hain woh gina jata hai.',
});

/** 28 Dec 2026: the hold that withholds even a workout the member asks for, or null. A chosen rest, a pause, a finish and
 *  "recover" are not one: those people may train if they want to. strict: no walk or other activity named either.
 *  No answer from the gate is not permission. */
export function safetyHold(gate) {
  if (!gate) return { reason: 'unchecked', strict: true, text: 'Today\'s safety check could not be read, so training is not offered yet.' };
  const r = (gate?.reasons || []).find(x => ['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'hold'].includes(x));
  return r ? { reason: r, strict: r !== 'hold', text: GATE_TEXT[r], ...(GATE_ROMAN[r] ? { roman: GATE_ROMAN[r] } : {}) } : null;
}

/** A rest the member chose for the day and did not undo. 19 Dec 2026 (journey brief §1, check 02): read from the one
 *  dated-plan answer (js/plan-change.js dayPlan), so "Rest today" in "Change today's session", a "just today" rest and
 *  a moved-away session count too, not only the day plan's lighter-day setting. Undo removes it here as everywhere. */
const restChosen = (S, key) => dayPlan(S, key).rest;

/**
 * The decision for the member's OWN calendar day of `now`: the phone's time zone unless tz is given, the same day
 * their check-ins, chosen rest, ill days and holds are dated with. 19 Dec 2026 (QK final brief §3, ported from the
 * reference patch after review): it defaulted to the community clock, so a Karachi member's ill day stopped holding
 * activity at 23:00 local (midnight in Dubai). Only competition periods use the community clock (daysLeft below).
 * opts: { now, tz, readiness ('go'|'adjust'|'recover'|null), hold (the day plan's hold reason, or null) }.
 * Returns a frozen { v, day, restricted, reason, reasons, exercise, steps, text }.
 */
export function activityGate(S = {}, { now = Date.now(), tz, readiness = null, hold = null } = {}) {
  const day = keyOf(now, tz), found = new Set();
  const rp = S.rehab?.active?.paused;
  if (rp) found.add(rp.where === 'Session stopped' ? 'safety-stop' : 'medical');
  const h = holdOn(S, day, tz); // 'hold' | 'pause' | 'ill' | 'medical' | null
  if (h === 'medical' && !rp) found.add('medical');
  else if (h && h !== 'medical') found.add(h);
  // 20 Dec 2026 (QK decision G): also an emergency or urgent sign answered with "OK" at the start, or one that paused a
  // programme that was then ended (js/rehab-flow.js openWarning). Only a clinician clears it.
  if (!rp && openWarning(S)) found.add('warning');
  if (hold) found.add('hold');
  if (feverOn(S, day)) found.add('ill');
  if (pauseOn(S, day)?.kind === 'finished') found.add('finished');
  if (rehabOn(S, day, { now, tz }) === 'safety-stop' || (sessionIndex(S, day, day, { now, tz })[day] || []).some(x => x.outcome === 'safety-stop')) found.add('safety-stop');
  // 25 Dec 2026 (Digital Twin brief, requirement 11): a rehab warning also raises the neutral urgent record ('joint'),
  // so the hold survives the rehab plan ending. While rehab's own reason is still open it leads, because it is the more
  // exact one and names how it is cleared (a physio or doctor, in Clinician mode). Activity is closed either way.
  const rehabOwn = found.has('safety-stop') || found.has('medical') || found.has('warning');
  if (doctorHold(S)) found.add('doctor');
  const jointOnly = rehabOwn && found.has('doctor') && !doctorHold(S, { except: ['joint'] }); // both stay listed; rehab's own leads
  if (restChosen(S, day)) found.add('rest');
  if (readiness === 'recover') found.add('recover');
  if (S.rehab?.active && !rp) found.add('rehab');
  const listed = ORDER.filter(r => found.has(r)), reasons = jointOnly ? [...listed.filter(r => r !== 'doctor'), 'doctor'] : listed, reason = reasons[0] || null;
  const blocksExercise = reasons.some(r => r !== 'rehab');
  return Object.freeze({
    v: GATE_VERSION, day, restricted: !!reason, reason, reasons: Object.freeze(reasons),
    exercise: !blocksExercise, steps: !reason,
    text: reason ? GATE_TEXT[reason] : '',
  });
}

/**
 * Days of the competition week starting at ws (an instant; its tz day is the Monday) on which a qualifying action
 * can still happen: today (unless it is already done) up to Sunday. With opts.S, a later day already known to be
 * restricted (a pause with an end date, a hold day, a paused rehab programme) is not available either.
 * Never more qualifying days are suggested than this (owner's brief, Phase 1).
 */
export function daysLeft(ws, now = Date.now(), { tz = DEFAULT_TZ, todayDone = false, S = null } = {}) {
  const mon = keyOf(ws, tz), sun = addDays(mon, 6), today = keyOf(now, tz);
  if (today > sun) return 0;
  let n = 0;
  for (let k = today < mon ? mon : today; k <= sun; k = addDays(k, 1)) {
    if (k === today && todayDone) continue;
    if (S && k > today && (holdOn(S, k, tz) || S.rehab?.active?.paused)) continue;
    n++;
  }
  return n;
}
