// "Talk to Muhammad": four ways to be supported, from every core screen (QK coaching-intelligence brief, 17 Dec 2026,
// section C "Listen, remember, respond", point 3). Pure: no DOM, network or clock reads. The screen is js/talk-ui.js.
//
//  • Just listen: one sentence of acknowledgement, no solutions, no suggestions.
//  • Help me decide: questions that help the client weigh their own options. No answer is pushed.
//  • Change my plan: hands over to the existing plan flow (Keep / Shorter / Move / Rest, js/plan-change.js).
//  • Talk to a person: the existing support request (js/dash.js askSupport) with its honest pending / seen states.
//
// Safety always wins, in every mode: a crisis goes to Help now (js/muhammad-safety.js isCrisis, js/safety.js
// crisisLine); chest pain or fainting to the ambulance numbers; pain in a joint to "stop, don't train through it" and
// Rehab; feeling overwhelmed or distressed to listening plus a real person. Every reply here is written by the app and
// says so (AUTOMATED). Nothing here pretends to be a person, and nothing here ever mentions membership, price or offers:
// this file does not read membership at all (paired tests: tests/talk-paired.test.mjs).
import { isCrisis, isDistress, CHEST } from './muhammad-safety.js';
import { crisisLine, ambulanceLine } from './safety.js';
import { painIn, isMajor } from './care.js';

export const MODES = Object.freeze([
  { id: 'listen', label: 'Just listen', note: 'Say what\'s on your mind. No advice unless you ask.' },
  { id: 'decide', label: 'Help me decide', note: 'Think a choice through, one question at a time.' },
  { id: 'plan', label: 'Change my plan', note: 'Keep, shorten, move or rest today\'s session. You choose.' },
  { id: 'person', label: 'Talk to a person', note: 'Ask the QK team to get back to you.' },
]);
export const AUTOMATED = 'Written by the app, not by a person.';
/** Real staffing hours, when the team has set them. None exist in code or config (checked 17 Dec 2026), so null. */
export const STAFFING = null;
export function staffingLine(staffing = STAFFING) {
  if (staffing?.text) return staffing.text;
  return 'There are no set reply hours yet: replies come when the team is available. If it is urgent, use Help now.';
}

const OVERWHELM = /\b(overwhelm\w*|too much|can'?t cope|cannot cope|not coping|burn(ed|t)? ?out|stressed out|so stressed|exhausted|drowning|falling apart|struggling|at my limit|bohat zyada|thak (gaya|gayi)|pareshan)\b/i;
export const isOverwhelmed = text => OVERWHELM.test(String(text || '')) || isDistress(text);

/** The safety route for what the client typed, strongest first, or null. */
export function safetyCheck(text) {
  const t = String(text || '');
  if (!t.trim()) return null;
  if (isCrisis(t)) return { kind: 'crisis' };
  if (CHEST.test(t)) return { kind: 'urgent-body' };
  const { hurt } = painIn(t);
  if (hurt.length) return { kind: 'pain', areas: hurt, major: isMajor(t) };
  if (isOverwhelmed(t)) return { kind: 'overwhelmed' };
  return null;
}

const AREA = { lowerback: 'lower back', back: 'back' };
const areaWords = a => a.map(x => AREA[x] || x).join(' and ');

/** The reply for one mode and message. Returns { mode, safety, lines, questions, suggestions, offers, handoff, automated }.
 *  `offers` are routes to people and safety (never sales); `suggestions` are coaching ideas (Just listen has none). */
// "Help me decide" promises one question at a time. 19 Dec 2026 (journey brief, additional paths): it returned all
// three at once. Now it gives the most useful question not yet asked (`asked` = how many were shown in this thread),
// in this order, and none once all three were asked.
export const DECIDE_QUESTIONS = Object.freeze(['What are the choices you are weighing?', 'What matters most to you here?', 'Which one would you feel better about in a week?']);
export function respond(mode, text = '', { lang = 'en', asked = 0 } = {}) {
  const m = MODES.some(x => x.id === mode) ? mode : 'listen', t = String(text || '').trim(), safety = safetyCheck(t);
  const out = { mode: m, safety: safety?.kind || null, lines: [], questions: [], suggestions: [], offers: [], handoff: null, automated: AUTOMATED };
  if (safety?.kind === 'crisis') {
    out.lines = ['I\'m really glad you told me. Your safety comes first.', `Please call now: ${crisisLine(lang)}. Or open Help now for the numbers where you are.`, 'Nobody has been told. These words are not saved or sent.'];
    out.offers = ['help', 'person']; return out;
  }
  if (safety?.kind === 'urgent-body') {
    out.lines = ['Please stop what you are doing and get help now.', `Call an ambulance: ${ambulanceLine(lang)}. Don't train today.`];
    out.offers = ['help']; return out;
  }
  if (safety?.kind === 'pain') {
    const w = areaWords(safety.areas);
    out.lines = [`Thanks for telling me about your ${w}. Let's not train through pain.`,
      safety.major ? `Swelling, a pop, numbness or not being able to put weight on it needs a doctor or physiotherapist to look at it soon. If it is severe, call ${ambulanceLine(lang)}.` : `Stop any exercise that hurts your ${w}. You can mark it as sore so today's training goes easy on it, or look at Rehab.`];
    out.offers = ['guard', 'rehab', ...(safety.major ? ['help'] : []), 'person']; out.areas = safety.areas; return out;
  }
  if (safety?.kind === 'overwhelmed') {
    out.lines = ['That sounds like a lot to carry right now.', m === 'listen' ? 'I\'m listening. There\'s nothing you need to do.' : 'We can just listen for now, or you can ask a person on the QK team to get back to you.'];
    out.offers = ['listen', 'person']; return out; // listening and a human. No plan talk, no sales.
  }
  if (m === 'listen') {
    out.lines = t ? ['Thank you for telling me; I\'m listening, and there\'s nothing you need to do.'] : ['I\'m listening. Say as much or as little as you like.']; // one sentence, no advice (23 Dec 2026, journey 13)
    return out; // no suggestions, no questions, no fixes
  }
  if (m === 'decide') {
    const n = Math.max(0, Math.floor(+asked) || 0);
    out.lines = [n ? (n < DECIDE_QUESTIONS.length ? 'Thanks. One more question.' : 'Thanks. You have thought it through; the choice is yours.') : 'Let\'s think it through together. You decide; I\'ll only ask questions, one at a time.'];
    out.questions = DECIDE_QUESTIONS.slice(n, n + 1);
    return out;
  }
  if (m === 'plan') {
    out.lines = ['I\'ll open today\'s session. You can keep it, make it shorter, move it or rest. Nothing changes until you pick.'];
    out.handoff = 'plan'; return out;
  }
  out.lines = ['I can ask a person on the QK team to get back to you. They see only that you asked, not what you wrote here.', staffingLine()];
  out.offers = ['ask']; return out;
}

/** The order help is offered in on the Talk screen. Safety first, then anything the team owes the client, then the
 *  four modes. The same for every client (no membership, score or spend in it). */
export function helpOrder({ openPromises = 0, safety = null } = {}) {
  return [...(safety ? ['safety'] : []), 'help-now', ...(openPromises ? ['promises'] : []), ...MODES.map(x => x.id)];
}
