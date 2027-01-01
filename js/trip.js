// A short trip, planned as one change the member can accept, review or leave (25 Dec 2026, Brief 01 section 4).
//   "I'm going to Dubai for three days and won't have a gym."
// The trip is a DATED OVERLAY (S.trips), never an edit to the weekly plan:
//   · declining writes nothing;
//   · accepting writes one record, once (the same preview accepted twice, or accepted offline and again after
//     reconnecting, is one trip);
//   · on each trip day the app applies the existing "just today" change through the one writer that already exists
//     (js/barrier.js applyToday: a dated exception, never S.plan), and only if today's session has not been done,
//     the coach has not set today, and nothing safety-related says stop;
//   · when the dates pass the usual plan is simply there again, with any coach edit made meanwhile, because the
//     usual plan was never rewritten;
//   · cancelling takes back today's change (if the session is not done) and stops the rest.
// Each department's part is a typed proposal (js/twin-proposals.js) and they are decided together: one preview.
// No model writes any of this. Wording and the few numbers are judgement [J] unless a source is given.
import * as OPP from './opportunity.js';
import * as BAR from './barrier.js';
import { resolve } from './twin-proposals.js';

export const TRIP_VERSION = 1;
export const MAX_TRIP_DAYS = 21;            // [J] longer than three weeks is a plan change, not a trip: ask the coach
export const PREVIEW_HOURS = 24;            // [J] a preview older than a day is rebuilt before it can be accepted
export const KEEP_TRIPS = 24;               // [J] past trips kept on the phone
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ek: 1, aik: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, cheh: 6, saat: 7, das: 10 };
const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], WD_UR = ['itwar', 'peer', 'mangal', 'budh', 'jumerat', 'juma', 'hafta'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// UTC offsets that never change through the year (none of these places uses daylight saving). Source: IANA tz database.
const UTC_HOURS = { dubai: 4, 'abu dhabi': 4, sharjah: 4, karachi: 5, lahore: 5, islamabad: 5, peshawar: 5, riyadh: 3, jeddah: 3, makkah: 3, madinah: 3, doha: 3, muscat: 4, istanbul: 3 };
const cap = s => s.replace(/\b[a-z]/g, c => c.toUpperCase());
const fmtDay = key => { const [y, m, d] = key.split('-').map(Number); return `${WD[OPP.weekdayOf(key)].slice(0, 3).replace(/^./, c => c.toUpperCase())} ${d} ${cap(MONTHS[m - 1])}`; };
const store = S => (S.trips && S.trips.v === TRIP_VERSION ? S.trips : (S.trips = { v: TRIP_VERSION, list: [], dismissed: {} }));
const peek = S => (S?.trips && S.trips.v === TRIP_VERSION ? S.trips : { list: [], dismissed: {} }); // reading never creates the store
const account = S => BAR.accountOf(S);

const norm = text => String(text || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
/** How many days a sentence says (nights + 1, weeks × 7), or null. */
function daysIn(t) {
  const dm = /\b(\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|ek|aik|do|teen|chaa?r|paa?nch|cheh|saat|das)\s*(days?|din|nights?|raat|weeks?|hafte|hafta)\b/.exec(t);
  if (dm) { const n = /^\d/.test(dm[1]) ? +dm[1] : NUM[dm[1]] ?? null, unit = dm[2]; return n == null ? null : /week|haft/.test(unit) ? n * 7 : /night|raat/.test(unit) ? n + 1 : n; }
  return /\b(?:the |this |next )?weekend\b/.test(t) ? 2 : null;
}
/** The local calendar day a sentence names (today, tomorrow, a weekday = the NEXT such day, "2 Jan"), or null. Never guessed. */
function startIn(t, now) {
  const today = OPP.todayKey(now);
  if (/\btoday\b|\baaj\b|\btonight\b/.test(t)) return today;
  if (/\bday after tomorrow\b|\bparson\b/.test(t)) return OPP.keyAdd(today, 2);
  if (/\btomorrow\b|\bkal\b/.test(t)) return OPP.keyAdd(today, 1);
  const dd = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/.exec(t);
  if (dd) { const y = +today.slice(0, 4), k = yy => `${yy}-${String(MONTHS.indexOf(dd[2]) + 1).padStart(2, '0')}-${String(+dd[1]).padStart(2, '0')}`; return k(y) >= today ? k(y) : k(y + 1); }
  const w = [...WD, ...WD_UR].findIndex(n => new RegExp(`\\b${n}\\b`).test(t));
  if (w >= 0) return OPP.keyAdd(today, (w % 7 - OPP.weekdayOf(today) + 7) % 7 || 7);
  return null;
}

/**
 * Is this message a trip, and what do we know? → { isTrip, place, days, startKey, noGym, ask } (ask: the ONE question
 * still needed, or null). Dates are local calendar days. English and Roman Urdu. Never guesses a start date.
 */
export function parseTrip(text, { now = Date.now() } = {}) {
  const t = norm(text), none = { isTrip: false };
  if (!t || t.length > 300) return none;
  const going = /\b(?:going(?! to (?:pass|be|get|do|have|lift|train|run|gym|the gym|sleep|bed|start|try|lose|gain))|travell?ing|flying|heading|(?<!(?:be|is|was|have|take|show|showing|carry|burn|cut|fall|falling|put|sleep|come|drop|days?|one|two|three|four|five|six|\d) )off|away|trip|visiting|out of (?:town|station|city)|on (?:holiday|vacation|a work trip|business))\b|\bja rah[ai]\b|\bjana hai\b|\bjaa?un ga\b|\bjaa?un gi\b|\bsafar\b/.test(t);
  // "I'm in Dubai for three days" (27 Dec 2026): already there. Only for a place the app knows and with the days said, so
  // "I'm in pain for three days" is never read as a trip.
  const at = /\b(?:i'?m|i am|im|we'?re|we are)\s+(?:now\s+)?in\s+([a-z ]{3,20}?)\s+for\b/.exec(t) || /\b(?:main|mein)\s+([a-z]{3,20})\s+(?:mein|main)\s+ho(?:o|u)n\b/.exec(t), there = !!at && UTC_HOURS[at[1].trim()] !== undefined && daysIn(t) != null;
  if (!going && !there) return none;
  if (/\b(?:gym|walk|run|office|work|school|market|bazaar|mosque|masjid|doctor|hospital)\b/.test(t.replace(/\b(?:no|without|won't have a|will not have a|wont have a|don't have a|nahi|nahin)\s+(?:a )?gym\b|\bgym (?:nahi|nahin)\b/g, '')) && !/\bfor\b|\bdin\b|\bdays?\b|\bweek|\bhafta/.test(t)) return none; // "going to the gym" is not a trip
  const days = daysIn(t);
  const pm = /\b(?:to|in|for)\s+([a-z][a-z .'-]{1,30}?)(?=\s+(?:for|from|on|tomorrow|today|kal|next|this|and|aur|,|\.|$)|[,.!?]|$)/.exec(t) || /\b([a-z]{3,20})\s+ja rah[ai]\b/.exec(t);
  let place = there ? at[1].trim() : pm ? pm[1].trim() : null; if (place && (/^(?:a|the|my|town|work|days?|\d)/.test(place) || NUM[place] != null)) place = null;
  const noGym = /\b(?:no|without|won't have|wont have|will not have|don't have|do not have)\b[^.]{0,20}\bgym\b|\bgym\b[^.]{0,12}\b(?:nahi|nahin|nai)\b|\bno (?:equipment|weights)\b|\bhotel room\b/.test(t);
  if (days == null && !place && !noGym) return none;
  const startKey = startIn(t, now) ?? (there ? OPP.todayKey(now) : null); // "I'm in" means now: today is what they said, not a guess
  const meals = /\b(?:meals?|khana|khane|dinner|lunch|breakfast)\b/.test(t) && /\b(?:mov(?:e|ed|ing)|around|shift|re-?arrange|before|after|aage|peeche)\b/.test(t) ? (/\b(?:evening|night|shaam|raat)\b/.test(t) ? 'evening' : /\b(?:afternoon|lunch|dopahar)\b/.test(t) ? 'midday' : /\b(?:morning|subah)\b/.test(t) ? 'morning' : 'busy') : null;
  const ask = days == null ? 'How many days will you be away?' : days > MAX_TRIP_DAYS ? null : startKey == null ? 'Which day do you leave?' : null; // one question, the first one still needed
  return { isTrip: true, place: place ? cap(place) : null, days, startKey, noGym, ...(meals ? { meals } : {}), ask, tooLong: days != null && days > MAX_TRIP_DAYS };
}
/** Fill what a follow-up answer adds to a trip still waiting on one question ("tomorrow", "4 days"). */
export function answerTrip(pending, text, { now = Date.now() } = {}) {
  const t = norm(text), days = pending.days ?? daysIn(t) ?? (/^(\d{1,2})$/.test(t) ? +t : NUM[t] ?? null), startKey = pending.startKey ?? startIn(t, now);
  const tooLong = days != null && days > MAX_TRIP_DAYS, ask = days == null ? 'How many days will you be away?' : tooLong ? null : startKey == null ? 'Which day do you leave?' : null;
  return { ...pending, days, startKey, ask, tooLong };
}
const daysOf = (from, n) => Array.from({ length: n }, (_, i) => OPP.keyAdd(from, i));
export const tripOn = (S, key) => peek(S).list.find(t => t.status === 'accepted' && t.days.some(d => d.key === key && !d.dropped)) || null;
const overlapsOf = (S, keys, exceptId = null) => peek(S).list.filter(t => t.status === 'accepted' && t.id !== exceptId && t.days.some(d => !d.dropped && keys.includes(d.key)));

/**
 * Build the one combined preview. ctx: { gate (js/activity-gate.js answer, or null = unchecked), homeUtcHours? }.
 * Nothing is written. → { id, place, from, to, days: [...], lines, notes, withheld, overlaps, priority, baseSig, baseRev, createdAt, expiresAt }
 */
export function plan(S, trip, { now = Date.now(), gate = undefined, homeUtcHours = null } = {}) {
  if (!trip?.isTrip || !trip.days || !trip.startKey || trip.tooLong) return null;
  const subject = account(S), from = trip.startKey, to = OPP.keyAdd(from, trip.days - 1), keys = daysOf(from, trip.days), today = OPP.todayKey(now);
  const pain = (S.profile?.pain || []).filter(Boolean), avoid = (S.food?.restrict?.avoid || []).filter(Boolean), allergyKnown = S.food?.allergyState === 'known';
  const P = [], base = { subject, at: now, expiresAt: now + PREVIEW_HOURS * 3600e3, consent: 'own' }; // every part reads only the department's own facts, so no joined-up permission is needed
  const said = [{ what: 'You said you will be away' + (trip.noGym ? ' with no gym' : ''), source: 'stated', at: now }];
  const sessionDays = keys.filter(k => k >= today && OPP.daysOn(S, k).includes(OPP.weekdayOf(k)));
  for (const k of sessionDays) P.push({ ...base, id: `trip:training:${k}`, dept: 'training', kind: 'swap', basis: 'client-choice', issue: 'no-gym', effective: { from: k, to: k }, fields: ['equipment'],
    reason: 'No gym on this trip: the same muscles with the kit you have with you.', uncertainty: 'low', evidence: said, change: { ex: { kind: 'equipment', setup: 'travel' } } });
  const restDays = keys.filter(k => k >= today && !sessionDays.includes(k));
  if (restDays.length) P.push({ ...base, id: `trip:movement:${from}`, dept: 'body', kind: 'add', basis: 'preference', issue: 'travel-movement', effective: { from: restDays[0], to: restDays[restDays.length - 1] }, fields: ['walk'],
    reason: 'A walk where you are, as long or as short as suits the day.', uncertainty: 'medium', evidence: said });
  P.push({ ...base, id: `trip:food:${from}`, dept: 'food', kind: 'note', basis: 'client-choice', issue: 'travel-food', effective: { from, to }, fields: ['eating-out'],
    reason: 'Eating out more: your targets stay the same, and anything you avoid stays off the suggestions.', uncertainty: 'low', evidence: said });
  P.push({ ...base, id: `trip:recovery:${from}`, dept: 'sleep', kind: 'note', basis: 'preference', issue: 'travel-sleep', effective: { from, to }, fields: ['sleep-times'],
    reason: 'Keep your usual sleep and wake times where you can.', uncertainty: 'medium', evidence: said });
  P.push({ ...base, id: `trip:reminders:${from}`, dept: 'schedule', kind: 'pause', basis: 'client-choice', issue: 'no-gym', effective: { from, to }, fields: ['gym-reminder'],
    reason: 'Gym reminders stay quiet while you are away.', uncertainty: 'low', evidence: said });
  // Restrictions first. No answer from the gate means "not checked": training changes wait (js/decision.js, the same rule).
  const R = [];
  if (gate === null || (gate && gate.exercise === false)) R.push({ basis: 'hard-safety', dept: 'training', blocks: ['*'], why: gate === null ? 'Training could not be checked just now, so the training part waits.' : 'Training is on hold right now, so the training part waits. Open Home to see why.' });
  if (gate === null || (gate && gate.exercise === false)) R.push({ basis: 'hard-safety', dept: 'body', blocks: ['*'], why: 'Movement suggestions wait while training is on hold.' });
  const out = resolve(P, { restrictions: R, subject, now });
  const got = id => out.accepted.find(p => p.id === id), has = pre => out.accepted.some(p => p.id.startsWith(pre));
  const days = keys.map(k => ({ key: k, label: fmtDay(k), past: k < today, session: sessionDays.includes(k), training: got(`trip:training:${k}`) ? 'travel-kit' : sessionDays.includes(k) ? 'held' : null,
    walk: restDays.includes(k) && has('trip:movement:'), reminders: has('trip:reminders:') ? 'quiet' : 'usual' }));
  const lines = [], notes = [];
  const nTrain = days.filter(d => d.training === 'travel-kit').length;
  if (nTrain) lines.push({ dept: 'Training', text: `${nTrain === 1 ? '1 session' : `${nTrain} sessions`} (${days.filter(d => d.training === 'travel-kit').map(d => d.label).join(', ')}): the same muscles with the kit you have with you.${pain.length ? ` Still working around your ${pain.join(' and ')}.` : ''}` });
  else if (!sessionDays.length) lines.push({ dept: 'Training', text: 'No gym session falls on these days, so nothing changes.' });
  if (has('trip:movement:')) lines.push({ dept: 'Movement', text: `On the other ${restDays.length === 1 ? 'day' : 'days'}: a walk where you are, as long or as short as suits the day.` });
  lines.push({ dept: 'Food', text: `Your targets stay the same. Eating-out ideas keep to halal${avoid.length ? ` and leave out ${avoid.join(', ')}` : ''}.${allergyKnown ? '' : ' If you have an allergy, tell the restaurant: the app has not been told about any.'}` });
  // Meals round their meetings: only the time moves. What is on the plate and the day's totals stay QK's (27 Dec 2026).
  if (trip.meals) lines.push({ dept: 'Meal times', text: { evening: 'Dinner moves to before or after your evening meetings, whichever suits the day.', midday: 'Lunch moves to before or after your meetings, whichever suits the day.', morning: 'Breakfast moves to before or after your morning meetings, whichever suits the day.', busy: 'Meals move to the gaps between your meetings.' }[trip.meals] + ' Same meals, same totals.' });
  const away = trip.place ? UTC_HOURS[trip.place.toLowerCase()] : undefined, diff = away != null && homeUtcHours != null ? away - homeUtcHours : null;
  lines.push({ dept: 'Recovery', text: `Keep your usual sleep and wake times where you can.${diff ? ` ${trip.place} is ${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'hour' : 'hours'} ${diff < 0 ? 'behind' : 'ahead of'} home.` : ''}` });
  if (has('trip:reminders:')) lines.push({ dept: 'Reminders', text: 'Gym reminders stay quiet on these days. Everything else stays on.' });
  for (const w of out.withheld) if (!notes.includes(w.why)) notes.push(w.why);
  if (days.some(d => d.past)) notes.push('Days already gone are left as they were.');
  notes.push('Your coach\'s sessions and any session you have already done are never changed.');
  const overlaps = overlapsOf(S, keys).map(t => ({ id: t.id, place: t.place, from: t.from, to: t.to }));
  if (overlaps.length) notes.push(`This overlaps your trip${overlaps[0].place ? ` to ${overlaps[0].place}` : ''} (${fmtDay(overlaps[0].from)} to ${fmtDay(overlaps[0].to)}). If you accept, the shared days follow this one.`);
  const id = `trip:${subject}:${from}:${trip.days}:${(trip.place || 'away').toLowerCase().replace(/[^a-z]/g, '')}${trip.meals ? `:meals-${trip.meals}` : ''}`; // the same trip said twice is the same id: applied once
  return { v: TRIP_VERSION, id, account: subject, place: trip.place, noGym: !!trip.noGym, ...(trip.meals ? { meals: trip.meals } : {}), from, to, days, lines, notes, withheld: out.withheld, overlaps, priority: out.priority,
    title: `${trip.place ? `${trip.place}: ` : 'Away: '}${fmtDay(from)} to ${fmtDay(to)} (${trip.days} ${trip.days === 1 ? 'day' : 'days'})`,
    baseSig: OPP.planSig(S), baseRev: OPP.planRev(S), createdAt: now, expiresAt: now + PREVIEW_HOURS * 3600e3 };
}
/** Plain text of a preview, for the chat. */
export const previewText = (p, { full = false } = {}) => !p ? '' : [`${p.title}. For these dates only:`, ...p.lines.map(l => `${l.dept}: ${l.text}`), ...(full ? p.days.map(d => `${d.label}: ${d.past ? 'already gone' : d.training === 'travel-kit' ? 'session with the kit you have' : d.training === 'held' ? 'session as planned (the change is on hold)' : d.walk ? 'a walk, if you like' : 'no session'}`) : []), ...p.notes].join('\n');

/**
 * Accept a preview. The latest state is checked again first. One write, or nothing.
 * → { ok:true, trip, already? } | { ok:false, reason: 'account'|'expired'|'changed'|'hold'|'invalid', fresh? }
 */
export function accept(S, p, { now = Date.now(), gate = undefined, online = true, rebuild = null } = {}) {
  if (!p?.id || !Array.isArray(p.days)) return { ok: false, reason: 'invalid' };
  const had = peek(S).list.find(t => t.id === p.id && t.status === 'accepted');
  if (had) return { ok: true, already: true, trip: had };
  if (p.account !== account(S)) return { ok: false, reason: 'account' };
  if (now > p.expiresAt) return { ok: false, reason: 'expired', fresh: rebuild ? rebuild() : null };
  if (OPP.planSig(S) !== p.baseSig) return { ok: false, reason: 'changed', fresh: rebuild ? rebuild() : null }; // the plan was edited (by the member or the coach) since the preview: show the new one
  const wantsTraining = p.days.some(d => d.training === 'travel-kit');
  if (wantsTraining && (gate === null || (gate && gate.exercise === false))) return { ok: false, reason: 'hold', fresh: rebuild ? rebuild() : null }; // a hold appeared since the preview
  const before = JSON.stringify(S.trips);
  try {
    const T = store(S), keys = p.days.map(d => d.key), audit = [{ at: now, what: 'accepted', by: 'member', online: !!online }];
    for (const o of overlapsOf(S, keys, p.id)) { let n = 0; for (const d of o.days) if (keys.includes(d.key) && !d.dropped) { d.dropped = p.id; n++; } o.audit.push({ at: now, what: `${n} shared ${n === 1 ? 'day' : 'days'} now follow ${p.id}` }); audit.push({ at: now, what: `took ${n} shared ${n === 1 ? 'day' : 'days'} from ${o.id}` }); }
    const rec = { v: TRIP_VERSION, id: p.id, account: p.account, place: p.place, from: p.from, to: p.to, title: p.title, status: 'accepted', acceptedAt: now, baseRev: p.baseRev, sync: online ? 'saved' : 'saved-offline',
      days: p.days.map(d => ({ key: d.key, training: d.training, walk: !!d.walk, reminders: d.reminders, applied: null })), lines: p.lines, audit };
    T.list = [...T.list.filter(t => t.id !== p.id), rec].slice(-KEEP_TRIPS);
    return { ok: true, trip: rec };
  } catch (e) { S.trips = before === undefined ? undefined : JSON.parse(before); return { ok: false, reason: 'invalid' }; } // every part or none
}
/** "Keep current": nothing is written except that this exact trip is not offered again. */
export function keepCurrent(S, p, now = Date.now()) { if (p?.id) store(S).dismissed[p.id] = now; return { ok: true, changed: false }; }
export const wasDismissed = (S, id) => !!peek(S).dismissed[id];

/**
 * Apply today's part, on the day. ctx: { gate, mayChange: { ok, reason } (js/decision.js mayDo('shorter-today'):
 * 'coach-lock' and 'started' leave today as it is; any other no means "not yet"), done: is today's session already done or started }. Idempotent. → { applied, line, why }
 */
export function applyDay(S, { now = Date.now(), gate = undefined, mayChange = { ok: true }, done = false } = {}) {
  const key = OPP.todayKey(now), t = tripOn(S, key); if (!t || t.account !== account(S)) return { applied: false, why: 'no trip today' };
  const d = t.days.find(x => x.key === key); if (d.applied) return { applied: false, why: 'already applied', line: d.applied.line || null };
  if (d.training !== 'travel-kit') { d.applied = { at: now, what: 'nothing to change', line: d.walk ? 'Away today: no session planned. A walk, if you like.' : null }; return { applied: false, why: 'no session today', line: d.applied.line }; }
  const skip = why => { d.applied = { at: now, what: `left as it was: ${why}`, line: null }; t.audit.push({ at: now, what: `${key}: left as it was (${why})` }); return { applied: false, why }; };
  if (done) return skip('today\'s session is already done');
  if (gate === null || (gate && gate.exercise === false)) return { applied: false, why: 'hold' }; // not marked applied: it is asked again when the hold lifts
  if (!mayChange.ok && mayChange.reason === 'coach-lock') return skip('your coach set today\'s session');
  if (!mayChange.ok && mayChange.reason === 'started') return skip('today\'s session has already started');
  if (!mayChange.ok) return { applied: false, why: 'not ready' }; // today's decision is not worked out yet (or says wait): asked again on the next look, nothing marked
  const mine = OPP.exceptionOn(S, key); if (mine) return skip('you already changed today yourself');
  const r = BAR.applyToday(S, { kind: 'exception', ex: { kind: 'equipment', setup: 'travel' }, line: 'Away today: moves for the kit you have with you, same muscles.' }, now);
  if (!r.ok) return skip('the change could not be made');
  d.applied = { at: now, what: 'travel-kit', line: 'Away today: moves for the kit you have with you, same muscles.' }; t.audit.push({ at: now, what: `${key}: travel kit applied` });
  return { applied: true, line: d.applied.line, key };
}
/** Cancel a trip: today's change is taken back unless the session is done; later days simply do not happen. */
export function cancel(S, id, { now = Date.now(), done = false } = {}) {
  const t = peek(S).list.find(x => x.id === id && x.status === 'accepted'); if (!t) return { ok: false, reason: 'none' };
  const key = OPP.todayKey(now), d = t.days.find(x => x.key === key); let undone = false;
  if (d?.applied?.what === 'travel-kit' && !done && S.barrier?.today?.key === key && S.barrier.today.kind === 'equipment') undone = BAR.undoToday(S, now).ok;
  t.status = 'cancelled'; t.cancelledAt = now; t.audit.push({ at: now, what: `cancelled${undone ? '; today is back to the usual session' : done ? '; today\'s finished session is kept as it was' : ''}` });
  return { ok: true, undone, line: `Trip plan cancelled. ${undone ? 'Today is back to your usual session.' : 'Your usual plan is on.'}` };
}
/** Trips whose dates have passed are closed. The usual plan was never changed, so there is nothing to put back. */
export function finish(S, now = Date.now()) {
  const key = OPP.todayKey(now), ended = [];
  for (const t of peek(S).list) if (t.status === 'accepted' && t.to < key) { t.status = 'ended'; t.endedAt = now; t.audit.push({ at: now, what: 'dates passed: the usual plan is on, with any change made meanwhile' }); ended.push(t); }
  return { ended, line: ended.length ? 'Welcome back. Your usual plan is on from today.' : null };
}
/** Are gym reminders quiet on a day because of a trip? (For the reminder scheduler.) */
export const remindersQuiet = (S, key) => { const t = tripOn(S, key); return !!t && t.days.find(d => d.key === key)?.reminders === 'quiet'; };
/** One line for Home while a trip is on or coming. */
export function homeLine(S, now = Date.now()) {
  const key = OPP.todayKey(now), t = peek(S).list.filter(x => x.status === 'accepted' && x.to >= key).sort((a, b) => (a.from < b.from ? -1 : 1))[0]; if (!t) return null;
  return { id: t.id, on: t.from <= key, text: t.from <= key ? `Trip plan on until ${fmtDay(t.to)}${t.place ? ` (${t.place})` : ''}.` : `Trip plan from ${fmtDay(t.from)} to ${fmtDay(t.to)}${t.place ? ` (${t.place})` : ''}.` };
}
