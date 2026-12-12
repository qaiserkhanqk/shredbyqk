// "I need help now" and "What would help right now?" (QK brief, 12 Dec 2026, section 01). Pure: no DOM, no network.
// The help screen works offline from numbers bundled in the app (js/safety.js). Nothing here is sent anywhere,
// scored, or used to guess how someone feels. The emergency wording needs clinical review before release
// (docs/review/implementation-ledger.md); the numbers must be checked against official sources before every release.
import { NUMBERS } from './safety.js';

/** When the numbers below were last checked against official sources (js/safety.js header). */
export const CHECKED = '2026-12-06';
export const COUNTRIES = Object.freeze([
  { id: 'uae', label: 'UAE', lines: [['Ambulance', NUMBERS.uae.ambulance], ['Police', NUMBERS.uae.police]] },
  { id: 'pakistan', label: 'Pakistan', lines: [['Rescue (ambulance)', NUMBERS.pakistan.ambulance], ['Police', NUMBERS.pakistan.police]], note: '1122 covers all of Punjab but only parts of other provinces, so 15 is shown too.' },
  { id: 'uk', label: 'UK', lines: [['Emergency', NUMBERS.uk.emergency], ['Samaritans, any time', NUMBERS.uk.samaritans]] },
  { id: 'us', label: 'USA', lines: [['Suicide and crisis line', NUMBERS.us.crisis], ['Emergency', NUMBERS.us.emergency]] },
]);
/** The person's chosen country, else from their profile, else none (then UAE and Pakistan are both shown). */
export function countriesFor(S) {
  const pick = S?.help?.country || S?.profile?.country;
  const c = COUNTRIES.find(x => x.id === String(pick || '').toLowerCase());
  return c ? [c] : COUNTRIES.slice(0, 2);
}
export const tel = n => `tel:${String(n).replace(/\s+/g, '')}`;

/** A draft the person can edit and send themselves to someone they trust. The app never sends it. */
export const TRUSTED_DRAFT = "I'm having a really hard time right now. Can you call me or come over?";

/**
 * What would help right now? Every option works offline, without a questionnaire, a watch, a microphone, payment or
 * an AI reply. `open` names what the screen opens; ids are stable (used for "Did this help?").
 */
export const OPTIONS = Object.freeze([
  { id: 'help', label: 'I need help now', open: 'help', urgent: true },
  { id: 'quiet', label: 'Write it down, just for me', open: 'journal' },
  { id: 'ground', label: 'Ground myself for a minute (no breathing exercise)', open: 'grounding' },
  { id: 'worry', label: 'Sort out a worry', open: 'worry' },
  { id: 'step', label: 'One small next step', open: 'step' },
  { id: 'rest', label: 'Rest. Nothing to do', open: 'rest' },
  { id: 'person', label: 'Reach someone I trust', open: 'person' },
]);
export const SMALL_STEPS = Object.freeze(['Drink a glass of water', 'Step outside or open a window for two minutes', 'Wash your face with cool water', 'Send one message to someone you like', 'Put on one song you know well', 'Stand up and stretch your arms']);

const tools = S => (S.mindTools ||= {});
/** Options in a fixed order; ones the person said not to suggest are left out (still reachable under "All tools"). */
export function options(S) { const t = tools(S); return OPTIONS.filter(o => o.urgent || !t[o.id]?.off); }
export const hidden = S => OPTIONS.filter(o => !o.urgent && tools(S)[o.id]?.off);

/** Note which tool was opened, so "Did this help?" can be asked once when the person comes back. */
export function started(S, id, now = Date.now()) { if (OPTIONS.some(o => o.id === id && !o.urgent)) S.mindPending = { id, at: now }; }
/** The answer after a tool: 'better' | 'same' | 'worse' | 'skip', or 'off' (don't suggest again) / 'on'. */
export function answer(S, id, a, now = Date.now()) {
  if (!OPTIONS.some(o => o.id === id && !o.urgent)) return null;
  const T = (tools(S)[id] ||= { better: 0, same: 0, worse: 0, skip: 0, off: false });
  if (a === 'off') T.off = true; else if (a === 'on') T.off = false; else if (a in T) T[a]++; else return null;
  T.last = now;
  if (S.mindPending?.id === id && a !== 'on') S.mindPending = null;
  // 'worse': stop and offer something different, or a person. Never another round of the same.
  return a === 'worse' ? { next: ['person', 'help', ...OPTIONS.filter(o => !o.urgent && o.id !== id && o.id !== 'person' && !tools(S)[o.id]?.off).map(o => o.id).slice(0, 2)] } : { next: [] };
}
/** Ask "Did this help?" only within 6 hours of opening a tool, once. */
export const pending = (S, now = Date.now()) => (S.mindPending && now - S.mindPending.at < 6 * 36e5 ? S.mindPending.id : null);

/** Whether the coach sees a low-mood streak count. Off unless the person turns it on (a coach link is not consent). */
export const shareMoodLow = S => S?.profile?.shareMoodLow === true;
