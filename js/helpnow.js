// "I need help now" and "What would help right now?" (QK brief, 12 Dec 2026, section 01). Pure: no DOM, no network.
// The help screen works offline from numbers bundled in the app (js/safety.js). Nothing here is sent anywhere,
// scored, or used to guess how someone feels. The emergency wording needs clinical review before release
// (docs/review/implementation-ledger.md); the numbers must be checked against official sources before every release.
import { healthFlagsOf } from './health-profile.js';
import { NUMBERS } from './safety.js';
import { CITIES_BY } from './cities.js';

const LOCAL_NOTE = 'Call your local emergency number now. If you are not sure of it, ask someone near you to call.';
/** When the numbers below were last checked against official sources (js/safety.js header), unless a country has its own `checked`. */
export const CHECKED = '2026-12-06';
export const COUNTRIES = Object.freeze([
  // 24 Dec 2026: emergency numbers only. The UAE and Pakistan mental-health lines added on 23 Dec were removed the same
  // day on QK's decision (js/safety.js); the note that stood here still said they were added.
  { id: 'uae', label: 'UAE', lines: [['Ambulance', NUMBERS.uae.ambulance], ['Police', NUMBERS.uae.police]] },
  { id: 'pakistan', label: 'Pakistan', lines: [['Rescue (ambulance)', NUMBERS.pakistan.ambulance], ['Police', NUMBERS.pakistan.police]], note: '1122 covers all of Punjab but only parts of other provinces, so 15 is shown too.' },
  { id: 'uk', label: 'UK', lines: [['Emergency', NUMBERS.uk.emergency], ['Samaritans, any time', NUMBERS.uk.samaritans]] },
  { id: 'us', label: 'USA', lines: [['Suicide and crisis line', NUMBERS.us.crisis], ['Emergency', NUMBERS.us.emergency]] },
  // Read on official pages on 1 Jan 2027 (addresses in js/safety.js).
  { id: 'canada', label: 'Canada', lines: [['Emergency', NUMBERS.canada.emergency]], checked: '2027-01-01' },
  { id: 'australia', label: 'Australia', lines: [['Emergency', NUMBERS.australia.emergency]], checked: '2027-01-01' },
  { id: 'germany', label: 'Germany', lines: [['Ambulance', NUMBERS.germany.ambulance], ['Police', NUMBERS.germany.police]], checked: '2027-01-01' },
  { id: 'singapore', label: 'Singapore', lines: [['Ambulance', NUMBERS.singapore.ambulance], ['Police', NUMBERS.singapore.police]], checked: '2027-01-01' },
  // No official page for India could be read (js/safety.js), so no number: the neutral line, as for anywhere else.
  { id: 'india', label: 'India', lines: [], note: LOCAL_NOTE },
]);
/** Anywhere the app has no number for: never another country's number (13 Dec 2026 review, mind.md M02). */
export const LOCAL = Object.freeze({ id: 'other', label: 'Where you are', lines: [], note: LOCAL_NOTE });
/* What people type for a country (profile, sign-up, travel) → the ids above. Lower case, dots and "the" removed. */
const ALIASES = {
  uae: ['uae', 'ae', 'united arab emirates', 'emirates', 'dubai', 'abu dhabi', 'sharjah', 'ajman', 'ras al khaimah', 'fujairah', 'umm al quwain', 'al ain'],
  pakistan: ['pakistan', 'pk', 'pak'],
  uk: ['uk', 'gb', 'gbr', 'united kingdom', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'],
  us: ['us', 'usa', 'united states', 'united states of america', 'america'],
  canada: ['canada', 'ca', 'can'], australia: ['australia', 'au', 'aus'], germany: ['germany', 'de', 'deu', 'deutschland'],
  india: ['india', 'in', 'ind', 'bharat'], singapore: ['singapore', 'sg', 'sgp'],
};
// 25 Dec 2026 (Pakistan and UAE fit): the UAE had nine city names here and Pakistan had none, so a member who typed
// "Lahore" got the neutral "call your local emergency number" line instead of 1122 and 15. Every city of the app's own
// lists (js/cities.js) now leads to its country, with and without the bracketed part ("Mingora (Swat)" → "mingora",
// "swat"). Left out on purpose: "hyderabad", which is also a city in India (a different number); it keeps the neutral
// line, which is never wrong (bare "mirpur" likewise). No number is added or changed: these are names only.
const AMBIGUOUS = new Set(['hyderabad', 'mirpur']); // bare "mirpur" is also a part of Dhaka; "Mirpur (AJK)" in full still counts
const cityNames = list => list.flatMap(c => { const k = c.toLowerCase(), m = /^(.*?)\s*\((.*)\)$/.exec(k); return m ? [k, m[1], ...(m[2].length > 3 ? [m[2]] : [])] : [k]; }).filter(k => !AMBIGUOUS.has(k));
const ALIAS = new Map([...cityNames(CITIES_BY.pk).map(a => [a, 'pakistan']), ...cityNames(CITIES_BY.ae).map(a => [a, 'uae']),
  ...Object.entries(ALIASES).flatMap(([id, l]) => l.map(a => [a, id]))]);
/** A typed country → one of the ids above, 'other' for any other place, or null when nothing was given. */
export function countryId(v) {
  const k = String(v ?? '').toLowerCase().replace(/\./g, '').replace(/^the\s+/, '').replace(/\s+/g, ' ').trim();
  if (!k) return null;
  return ALIAS.get(k) || (COUNTRIES.some(c => c.id === k) ? k : 'other');
}
/** The person's chosen country, else from their profile, else none (then UAE and Pakistan are both shown).
 *  A country the app has no number for gets the neutral "call your local emergency number" line, never the UAE/Pakistan
 *  pair: a wrong country's number can cost time. */
export function countriesFor(S) {
  const id = countryId(S?.help?.country) || countryId(S?.profile?.country);
  if (!id) return COUNTRIES.slice(0, 2);
  return [COUNTRIES.find(x => x.id === id) || LOCAL];
}
/* A country chosen on Help now always wins. Without one, profile.shopsIn is only a guess the app made from the phone's time
 * zone at sign-up (the question is hidden), so one country alone needs that guess AND today's time zone to agree. */
const PLACE = { ae: 'uae', pk: 'pakistan', 'Asia/Dubai': 'uae', 'Asia/Karachi': 'pakistan' };
const zoneNow = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } };
/** Whose numbers to show, for the Help now page and the chat's emergency button alike (1 Jan 2027): the chosen country;
 *  else UAE or Pakistan when the saved guess and the phone agree; else both of them, when nothing points anywhere else;
 *  else [] = not known: ask for the country, show no number ("uk" is every European zone, so it is not a country). */
export function helpCountries(S, zone = zoneNow()) {
  if (countryId(S?.help?.country) || countryId(S?.profile?.country)) return countriesFor(S);
  const saved = S?.profile?.shopsIn, at = [saved, zone].filter(Boolean).map(v => PLACE[v] || 'other');
  if (at.includes('other')) return [];
  return saved && zone && at[0] === at[1] ? COUNTRIES.filter(c => c.id === at[0]) : COUNTRIES.slice(0, 2);
}
/** The numbers to call for a physical emergency, for this person's country: ambulance or the one national emergency
 *  number, never a mental-health line. Where the ambulance number does not cover the whole country (Pakistan, the note
 *  above) its police number is kept too. Same numbers and same country rule as the help screen; nothing is added here. */
export function emergencyCalls(S, shown = countriesFor(S)) {
  return { calls: shown.flatMap(c => c.lines.filter(([w]) => /ambulance|^emergency$/i.test(w) || (c.note && /^police$/i.test(w)))
    .map(([w, n]) => ({ country: c.id, label: `${/ambulance/i.test(w) ? 'Call an ambulance' : /police/i.test(w) ? 'Call the police' : 'Call emergency services'}, ${c.label}`, n, first: !/police/i.test(w) }))),
    note: shown.map(c => c.note).filter(Boolean).join(' ') };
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
  { id: 'quiet', label: 'Write it down', open: 'journal' },
  { id: 'ground', label: 'Ground myself', open: 'grounding' },
  { id: 'worry', label: 'Sort out a worry', open: 'worry' },
  { id: 'step', label: 'One small step', open: 'step' },
  { id: 'rest', label: 'Rest', open: 'rest' },
  { id: 'person', label: 'Reach someone I trust', open: 'person' },
]);
export const SMALL_STEPS = Object.freeze(['Drink a glass of water', 'Step outside or open a window for two minutes', 'Wash your face with cool water', 'Send one message to someone you like', 'Put on one song you know well', 'Stand up and stretch your arms']);
/** The small steps that suit this person (13 Dec 2026 review, mind.md M02): no "drink water" with a fluid limit (or a
 *  declared kidney or heart condition, or blood-pressure medicine: the same rule as js/brain-today.js fluidText), and
 *  seated versions when they chose seated only (Profile, S.profile.seated). */
export function smallSteps(S) {
  const p = S?.profile || {}, f = healthFlagsOf(S); // the one shared reader (js/health-profile.js, 23 Dec 2026)
  const fluid = !!(p.fluidLimit || f.has('bpMeds') || f.has('bp') || f.has('kidney') || f.has('heart')), seated = !!p.seated;
  return SMALL_STEPS.filter(s => !(fluid && /\bdrink\b/i.test(s))).map(s => !seated ? s
    : s === 'Stand up and stretch your arms' ? 'Stretch your arms up where you sit'
      : s === 'Step outside or open a window for two minutes' ? 'Open a window or look outside for two minutes' : s);
}

const tools = S => (S.mindTools ||= {});
/* One declined-tool rule for every Mind surface (19 Dec 2026, journey brief, additional paths): "Don't suggest this
 * again" here, the mood check-in's next step (js/moodui.js) and the daily matched tool (js/mind-adapt.js) all read the
 * same S.mindTools[id].off. Slow breathing ('breath') has no row in OPTIONS (grounding is the no-breathing choice) but
 * can be declined from the mood card, and that is honoured everywhere too. Help now itself is never declinable. */
export const DECLINABLE = Object.freeze([...OPTIONS.filter(o => !o.urgent).map(o => o.id), 'breath']);
export const declined = (S, id) => S?.mindTools?.[id]?.off === true;
/** Decline (on = true) or allow again a tool from any Mind surface. Returns true when it changed. */
export function decline(S, id, on = true, now = Date.now()) {
  if (!DECLINABLE.includes(id) || !S) return false;
  const T = (tools(S)[id] ||= { better: 0, same: 0, worse: 0, skip: 0, off: false }), was = T.off === true;
  T.off = !!on; T.last = now; return was !== T.off;
}
/** Options in a fixed order; ones the person said not to suggest are left out (still reachable under "All tools"). */
export function options(S) { return OPTIONS.filter(o => o.urgent || !declined(S, o.id)); }
// Slow breathing has no Help now row but can be declined from the mood card, so it is listed here to turn back on.
export const hidden = S => [...OPTIONS.filter(o => !o.urgent && tools(S)[o.id]?.off), ...(declined(S, 'breath') ? [{ id: 'breath', label: 'Slow breathing' }] : [])];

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

/* ---------- The support request, said honestly at every stage (14 Dec 2026 5/5 work, mind and support) ----------
   js/dash.js supportState() gives pending / delivered / acknowledged / withdrawn, and nothing after 7 days. Three things
   were never said: the request cannot leave a phone that is not signed in; a request can sit unseen for a day or more;
   and after 7 days it drops off the coach's list without the person being told. Times are our judgement [J]. Pure. */
export const SUPPORT_STAGE = Object.freeze({ slowSendMs: 60 * 60e3, unseenMs: 24 * 36e5, days: 7 });
/** @param ms S.mindShare  @returns null | 'signed-out' | 'pending' | 'pending-long' | 'delivered' | 'unseen-long' | 'acknowledged' | 'withdrawn' | 'expired-unseen' */
export function supportStage(ms, now = Date.now(), { signedIn = true } = {}) {
  if (!ms || ms.answer !== 'struggling' || !(ms.at > 0)) return null;
  if (ms.withdrawnAt) return now - ms.at < SUPPORT_STAGE.days * 864e5 ? 'withdrawn' : null;
  const seen = !!(ms.ack || ms.ackAt);
  if (now - ms.at >= SUPPORT_STAGE.days * 864e5) return seen || ms.expiredToldAt ? null : 'expired-unseen';
  if (seen) return 'acknowledged';
  if (ms.deliveredAt) return now - ms.deliveredAt >= SUPPORT_STAGE.unseenMs ? 'unseen-long' : 'delivered';
  if (!signedIn) return 'signed-out';
  return now - ms.at >= SUPPORT_STAGE.slowSendMs ? 'pending-long' : 'pending';
}
const ago = ms => { const h = Math.floor(ms / 36e5); return h < 48 ? `${Math.max(h, 1)} hour${h === 1 ? '' : 's'}` : `${Math.floor(h / 24)} days`; };
/** The words for each stage. Never "sent" before the server confirmed it, never "seen" before a person saw it. */
export function supportLine(ms, now = Date.now(), { signedIn = true, online = true } = {}) {
  const st = supportStage(ms, now, { signedIn }), help = ' If you need help now, call a number above.';
  return {
    'signed-out': 'Not sent: you are not signed in, so this cannot reach your coach. Not yet seen by a person. It will send after you sign in (Profile).' + help,
    pending: `Sending to your coach… Not yet seen by a person.${online ? '' : ' It will send when you\'re online.'}` + help,
    'pending-long': `Still not sent after ${ms ? ago(now - ms.at) : ''}.${online ? ' The app keeps trying.' : ' It will send when you\'re online.'} Your coach has not been told yet.` + help,
    delivered: 'Sent to your coach. Not yet seen by a person.' + help,
    'unseen-long': `Sent to your coach ${ms ? ago(now - ms.deliveredAt) : ''} ago. Still not seen by a person. If it can't wait, reach someone you trust or call a number above.`,
    acknowledged: 'Your coach has seen it.',
    withdrawn: 'You took back your request. Your coach is not shown it.',
    'expired-unseen': 'Your request was not seen within 7 days and is no longer on your coach\'s list. You can ask again, or reach someone you trust.',
  }[st] || '';
}
