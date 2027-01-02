// Checking on the person (QK, 2026-12-03: "the app should learn each and every moment of the user ... and then follow
// up with them on whatever they have mentioned ... Checking on the person is my main goal").
// js/memory.js already follows up on pain set in the app, rough days, bests, a missed week, mood and the weekly report.
// This file adds what it missed, so every signal feeds the same list of follow-ups:
//   - what they SAY in chat or by voice: "my hip hurts", "match on Saturday", "couldn't sleep" (hear())
//   - rehab: no pain check-in for a few days, or mornings getting sorer
//   - three short nights in a row, a quiet few days of steps, a food diary gone quiet
//   - small wins: a week of food logged, a best step day, a new win in the lifelong record
//   - a low mood answer, asked about again a few days later; the lab report a month on
// and the rule that keeps it kind: at most ONE check-in a day, never repeated once answered, easy to pause or turn off.
// Check-ins never diagnose. Pain that isn't easing leads to the app's own rehab plan (which starts with its safety
// questions). A doctor or physio is named only for signs of a major injury (QK, 2026-12-03): a pop, swelling, can't bear
// weight, numbness, a fall or a break said in chat, or rehab mornings at 7/10 or more.
// Everything lives in S.care on the phone. The cloud sync sends a fixed list of fields and S.care is not one of them.
// Pure; tests/care.test.mjs.
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { followUpDue } from './bloodread.js';
import { returnHold } from './motivate.js';
import { pageNights } from './daily-inputs.js';

const DAY = 864e5;
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDay = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const care = S => (S.care ||= { heard: [] });

/* ---------- Hearing what they say ---------- */
// Body areas in English and Roman Urdu. The ids that match js/personal.js PAIN can also be worked around in workouts.
export const AREAS = {
  shoulder: { label: 'shoulder', re: /^(shoulders?|kandh[aey]y?)$/ },
  knee: { label: 'knee', re: /^(knees?|ghutn[aey]y?)$/ },
  back: { label: 'back', re: /^(back|kamar|peeth|lowerback)$/ },
  elbow: { label: 'elbow', re: /^(elbows?|kohni)$/ },
  wrist: { label: 'wrist', re: /^(wrists?|kalai)$/ },
  hip: { label: 'hip', re: /^(hips?|kulh[aey])$/ },
  neck: { label: 'neck', re: /^(neck|gardan)$/ },
  ankle: { label: 'ankle', re: /^(ankles?|takhn[aey])$/ },
  hamstring: { label: 'hamstring', re: /^hamstrings?$/ },
};
const PAIN_WORD = /^(hurts?|hurting|hurt|pain|painful|paining|sore|aches?|aching|injured|injury|tweaked|strained|pulled|sprained|stiff|popped|snapped|swollen|broke|broken|fractured?|dislocated|dard|takleef|chot|moch|sooj)$/;
const NOT = /\b(no|not|isn'?t|doesn'?t|don'?t|never|gone|better|fine|okay|ok|nahi|nahin|theek|thik)\b/;
// "back" is also "I'm back", "come back", "back to training": only count it next to a pain word, never after these.
const BACK_NOT_BEFORE = /^(i'?m|im|am|come|came|coming|get|got|be|welcome|go|went|going|was)$/, BACK_NOT_AFTER = /^(to|home|in|from|after|again|on)$/;
const EVENTS = /\b(match|game|exam|exams|interview|tournament|competition|comp|race|marathon|fight|bout|wedding|shaadi|presentation|trials?|grading|final|finals)\b/;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// Signs of a major injury when said next to a pain: these get a doctor named.
const MAJOR = /\b(pop(ped)?|snap(ped)?|swollen|swelling|sooj\w*|numb(ness)?|tingling|fell|fall|broke|broken|fracture[d]?|dislocated?|accident|toot\w*|can'?t (walk|stand|put weight|bear weight|move it|lift (it|my arm))|cannot (walk|stand|bear weight))\b/;
export const isMajor = text => MAJOR.test(String(text).toLowerCase());
const SLEPT_BADLY = /(couldn'?t sleep|can'?t sleep|cant sleep|did ?n'?t sleep|slept (badly|bad|poorly|terribly|2|3|4) ?(hours?)?|barely slept|no sleep|neend nahi|so nahi (saka|saki|paya|payi)|insomnia)/;

/** The day an event falls on, from "today", "tonight", "tomorrow" or a weekday name; null if no day is said. */
export function eventDay(text, now = Date.now()) {
  const t = String(text).toLowerCase(), today = dayStart(now);
  if (/\b(today|tonight|aaj)\b/.test(t)) return today;
  if (/\btomorrow\b/.test(t)) return today + DAY;
  const i = WEEKDAYS.findIndex(d => new RegExp(`\\b${d}\\b`).test(t));
  if (i < 0) return null;
  const diff = (i - new Date(now).getDay() + 7) % 7;
  return today + diff * DAY;
}

/** Areas they say hurt in one message (ids from AREAS). Negated ones ("no pain in my knee now") are returned as `better`. */
export function painIn(text) {
  const words = String(text).toLowerCase().replace(/lower back/g, 'lowerback').match(/[a-z']+/g) || [];
  const hurt = new Set(), better = new Set();
  words.forEach((w, i) => {
    const id = Object.keys(AREAS).find(k => AREAS[k].re.test(w)); if (!id) return;
    if (id === 'back' && w === 'back' && (BACK_NOT_BEFORE.test(words[i - 1] || '') || BACK_NOT_AFTER.test(words[i + 1] || ''))) return;
    const near = words.slice(Math.max(0, i - 5), i + 6);
    if (!near.some(x => PAIN_WORD.test(x))) return;
    (near.some(x => NOT.test(x)) ? better : hurt).add(id);
  });
  return { hurt: [...hurt], better: [...better].filter(a => !hurt.has(a)) };
}

/**
 * Remember what they said (a chat message or what the mic heard). Returns what was remembered, e.g.
 * [{ kind: 'pain', area: 'hip' }, { kind: 'event', what: 'match', day }].
 */
export function hear(S, text, now = Date.now(), { areaOf } = {}) {
  const C = care(S); C.heard ||= [];
  const t = String(text || '').slice(0, 500), lower = t.toLowerCase(), got = [];
  const open = (kind, key) => C.heard.find(h => h.kind === kind && h.key === key && !h.closed);
  const { hurt, better } = painIn(t);
  const rehabArea = activeRehabArea(S, areaOf);
  for (const a of hurt) {
    if ((S.profile?.pain || []).includes(a) || (rehabArea && rehabArea === a)) continue; // already checked on elsewhere
    if (open('pain', a)) continue;
    const major = isMajor(t);
    C.heard.push({ id: `pain-${a}-${now}`, kind: 'pain', key: a, at: now, nextAt: now + (major ? 1 : 3) * DAY, asks: 0, ...(major ? { major: true } : {}) });
    got.push({ kind: 'pain', area: a, ...(major ? { major: true } : {}) });
  }
  for (const a of better) { const h = open('pain', a); if (h) { h.closed = now; h.outcome = 'better'; got.push({ kind: 'better', area: a }); } }
  const ev = lower.match(EVENTS), day = ev ? eventDay(lower, now) : null;
  if (ev && day != null && !/\b(watch|watching|watched|on tv)\b/.test(lower)) {
    const what = ev[1] === 'shaadi' ? 'wedding' : ev[1] === 'comp' ? 'competition' : ev[1].replace(/s$/, '') === 'exam' ? 'exam' : ev[1];
    const key = `${what}-${day}`;
    if (!open('event', key)) { C.heard.push({ id: `event-${key}`, kind: 'event', key, what, day, at: now }); got.push({ kind: 'event', what, day }); }
  }
  if (SLEPT_BADLY.test(lower) && !open('sleep', dayKey(now))) { C.heard.push({ id: `sleep-${dayKey(now)}`, kind: 'sleep', key: dayKey(now), at: now }); got.push({ kind: 'sleep' }); }
  // Keep it small: drop closed items after 60 days, and never keep more than 60.
  C.heard = C.heard.filter(h => !h.closed || now - h.closed < 60 * DAY).slice(-60);
  return got;
}

/**
 * Close or reschedule a heard item after they answer. Returns what the app should do:
 * { doctor } a major injury that isn't better; { rehab } offer the rehab plan for it; { workAround } keep loaded moves off it.
 */
export function answerHeard(S, id, answer, now = Date.now()) {
  const h = (S.care?.heard || []).find(x => x.id === id); if (!h) return {};
  if (h.kind !== 'pain') { h.closed = now; h.outcome = answer; return {}; }
  h.asks = (h.asks || 0) + 1;
  if (answer === 'better') { h.closed = now; h.outcome = 'better'; return {}; }
  const next = h.major ? { doctor: true, workAround: h.key } : { rehab: true, workAround: h.key };
  if (answer === 'worse') { h.closed = now; h.outcome = 'worse'; return next; }
  h.same = (h.same || 0) + 1; h.nextAt = now + 4 * DAY;
  if (h.same >= 2 || h.major) { h.closed = now; h.outcome = 'same'; return next; }
  return {};
}

/* ---------- Reading the signals ---------- */
const REHAB_AREA = { Shoulder: 'shoulder', Knee: 'knee', 'Lower back': 'back', Hip: 'hip', Elbow: 'elbow', 'Wrist & hand': 'wrist', Neck: 'neck', 'Ankle & foot': 'ankle', Thigh: 'hamstring' };
/** The area id of the active rehab programme, if any. `areaOf` maps a condition id to its area name (js/rehab.js COND). */
export function activeRehabArea(S, areaOf) { const a = S.rehab?.active && (areaOf ? areaOf(S.rehab.active.cond) : S.rehab.active.area); return a ? REHAB_AREA[a] || null : null; }

function nightsShort(S, now) {
  const by = new Map([...(S.readiness || []).filter(r => +r.sleepH > 0).map(r => [dayKey(r.at), +r.sleepH]), ...pageNights(S, { now }).map(x => [x.day, x.h])]);
  const today = dayStart(now), keys = [0, 1, 2].map(i => dayKey(today - i * DAY)), keysY = [1, 2, 3].map(i => dayKey(today - i * DAY));
  const run = ks => ks.every(k => by.has(k) && by.get(k) < 6);
  return run(keys) ? keys : run(keysY) ? keysY : null;
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
function stepsRead(S, now) {
  const st = S.food?.steps || {}, today = dayStart(now), val = i => +st[dayKey(today - i * DAY)] || 0;
  const usualDays = []; for (let i = 4; i <= 17; i++) if (val(i) > 0) usualDays.push(val(i));
  const usual = usualDays.length >= 7 ? median(usualDays) : null, last3 = [1, 2, 3].map(val);
  const month = []; for (let i = 2; i <= 30; i++) if (val(i) > 0) month.push(val(i));
  return { usual, last3, yesterday: val(1), monthBest: month.length >= 14 ? Math.max(...month) : null };
}
function foodDays(S, now) {
  const eaten = eatenEntries(S.food?.log, now), days = new Set(eaten.map(e => dayKey(e.at)));
  const today = dayStart(now), has = i => days.has(dayKey(today - i * DAY));
  return { has, last: Math.max(0, ...eaten.map(e => e.at)) };
}

/**
 * Follow-ups js/memory.js doesn't make. Same shape as memory.followUps: { id, kind, title, text, say, actions }.
 * @param o { now, areaOf (cond id → area name), done (ids already answered) }
 */
export function careFollowUps(S, { now = Date.now(), areaOf, done = S.memory?.done || {} } = {}) {
  const out = [], add = f => { if (!done[f.id]) out.push(f); }, C = S.care || {}, name = S.profile?.name ? `, ${S.profile.name}` : '';
  // What they told us in chat or by voice.
  for (const h of C.heard || []) {
    if (h.closed) continue;
    const label = AREAS[h.key]?.label || h.key;
    if (h.kind === 'pain' && now >= h.nextAt && now - h.at < 45 * DAY)
      add({ id: `${h.id}:${h.asks || 0}`, kind: 'heardPain', heard: h.id, title: `How's the ${label} today?`, text: `You mentioned it on ${fmtDay(h.at)}.${h.major ? ' That sounds like more than a niggle: see a doctor.' : h.same ? ' Not easing? A rehab plan can work on it.' : ''}`,
        say: `How's your ${label} today${name}?`, actions: [{ label: 'Better', act: `heard:${h.id}:better` }, { label: 'Same', act: `heard:${h.id}:same` }, { label: 'Worse', act: `heard:${h.id}:worse` }] });
    if (h.kind === 'event' && dayStart(now) > h.day && dayStart(now) - h.day <= 3 * DAY)
      add({ id: h.id, kind: 'event', heard: h.id, title: `How did the ${h.what} go?`, text: `You mentioned it was on ${fmtDay(h.day)}.`,
        say: `How did the ${h.what} go${name}?`, actions: [{ label: 'Went well', act: `heard:${h.id}:good` }, { label: 'Not great', act: `heard:${h.id}:meh` }] });
    if (h.kind === 'sleep' && dayStart(now) - dayStart(h.at) === DAY)
      add({ id: h.id, kind: 'heardSleep', heard: h.id, title: 'Sleep any better last night?', text: 'You said sleep was rough yesterday.',
        say: 'Did you sleep any better last night?', actions: [{ label: 'Better', act: `heard:${h.id}:better` }, { label: 'Not really', act: `heard:${h.id}:tired` }] });
  }
  // Rehab: mornings sorer this week, or no check-in for 3+ days.
  const R = S.rehab?.active;
  if (R) {
    const area = activeRehabArea(S, areaOf), label = AREAS[area]?.label || 'injury';
    const ks = (R.checkins || []).filter(k => k.at <= now), last = ks.length ? Math.max(...ks.map(k => k.at)) : R.startedAt || 0;
    const mornings = ks.filter(k => k.nextMorning != null), wk = m => m.filter(k => now - k.at <= 7 * DAY), prev = mornings.filter(k => now - k.at > 7 * DAY && now - k.at <= 14 * DAY);
    const avg = a => a.reduce((s, k) => s + k.nextMorning, 0) / a.length, a1 = wk(mornings), rising = a1.length >= 2 && prev.length >= 2 && avg(a1) > avg(prev) + 1;
    // Sorer mornings: the plan adjusts from today's pain check-in. At 7/10 or more, that's a major-injury sign: see a doctor.
    const high = a1.length >= 2 && avg(a1) >= 7, from = Math.round(avg(prev) * 10) / 10, to = Math.round(avg(a1) * 10) / 10;
    if (rising) add({ id: `rehabUp:${dayKey(dayStart(now) - new Date(now).getDay() * DAY)}`, kind: 'rehabUp', title: `Your ${label} seems sorer`,
      text: high ? `Mornings are up to ${to} out of 10. Please get it checked by a doctor.` : `Mornings went from ${from} to ${to} out of 10. Log today's pain so your plan adjusts.`,
      say: high ? `Your ${label} has been very sore this week. Please get it checked by a doctor.` : `Your ${label} has been sorer this week. Log today's pain and your plan adjusts.`,
      actions: [{ label: high ? 'Open my plan' : 'Log today\'s pain', act: 'go:rehab' }, { label: 'OK', act: 'ok' }] });
    else if (last && now - last >= 3 * DAY) add({ id: `rehab:${dayKey(last)}`, kind: 'rehab', title: `How's the ${label} today?`, text: `No pain check-in since ${fmtDay(last)}. It takes 20 seconds.`,
      say: `How's your ${label} today${name}?`, actions: [{ label: 'Log how it feels', act: 'go:rehab' }, { label: 'Later', act: 'ok' }] });
  }
  // Three short nights in a row (the morning check-in's hours slept).
  // 28 Dec 2026: no session and no walk is offered to anyone who may not be invited to train (js/motivate.js returnHold).
  const nights = nightsShort(S, now), held = !!returnHold(S, now);
  if (nights && held) add({ id: `nights:${nights[0]}`, kind: 'nights', title: 'Three short nights in a row', text: 'Under 6 hours each night. An early night tonight would help.',
    say: 'Three short nights in a row. An early night tonight would help.', actions: [{ label: 'OK', act: 'ok' }] });
  else if (nights) add({ id: `nights:${nights[0]}`, kind: 'nights', title: 'Three short nights in a row', text: 'Under 6 hours each night. Want a lighter session today?',
    say: 'Three short nights in a row. Want a lighter session today?', actions: [{ label: 'Go lighter', act: 'lighter' }, { label: 'I\'m fine', act: 'ok' }] });
  // Steps: a quiet few days, or a best day.
  const sp = stepsRead(S, now);
  if (!held && sp.usual >= 3000 && sp.last3.every(n => n > 0 && n < sp.usual * 0.5))
    add({ id: `steps:${dayKey(dayStart(now) - DAY)}`, kind: 'steps', title: 'A quieter few days?', text: `Steps are under half your usual ${(Math.round(sp.usual / 100) * 100).toLocaleString('en')}. A 10-minute walk counts.`,
      say: 'A quieter few days. A 10 minute walk still counts.', actions: [{ label: 'I\'ll walk today', act: 'ok' }, { label: 'Resting on purpose', act: 'ok' }] });
  else if (sp.monthBest && sp.yesterday > sp.monthBest && sp.yesterday >= 8000)
    add({ id: `stepsWin:${dayKey(dayStart(now) - DAY)}`, kind: 'stepsWin', title: 'Best step day this month', text: `${sp.yesterday.toLocaleString('en')} steps yesterday. Nice work.`,
      say: `${sp.yesterday} steps yesterday. Best day this month.`, actions: [{ label: 'Thanks', act: 'ok' }] });
  // Food: a week logged in a row, or a regular diary gone quiet for 3 days.
  const fd = foodDays(S, now);
  if ([1, 2, 3, 4, 5, 6, 7].every(fd.has) && !fd.has(8)) add({ id: `foodWeek:${dayKey(dayStart(now) - 7 * DAY)}`, kind: 'foodStreak', title: 'A full week of food logged', text: 'Seven days in a row. That\'s how habits stick.',
    say: 'Seven days of food logged in a row. That\'s how habits stick.', actions: [{ label: 'Thanks', act: 'ok' }] });
  else if (!(C.foodBreakUntil > now) && ![0, 1, 2].some(fd.has) && [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].filter(fd.has).length >= 8)
    add({ id: `food:${dayKey(fd.last)}`, kind: 'food', title: 'Food diary\'s been quiet', text: 'No pressure. One meal logged today keeps you on track.',
      say: 'Your food diary has been quiet. Log one meal today?', actions: [{ label: 'Log a meal', act: 'go:food' }, { label: 'Taking a break', act: 'foodbreak' }] });
  // A new win in the lifelong record (bests are celebrated by memory.js already).
  const win = [...(S.life?.wins || [])].filter(w => now - w.at < 3 * DAY && w.at <= now && !/^pr:/.test(w.id) && w.id !== 'first').sort((a, b) => b.at - a.at)[0];
  if (win) add({ id: `win:${win.id}`, kind: 'win', title: 'A win worth noticing', text: `${win.text}. Proud of you.`, say: `${win.text}. Proud of you.`, actions: [{ label: 'Thanks', act: 'ok' }] });
  // Mood: they said "a bit low" or "struggling"; ask again 2 to 5 days later if nothing newer.
  const lastMind = [...(S.mind || [])].sort((a, b) => b.at - a.at)[0];
  if (lastMind && /low|struggling/.test(lastMind.answer) && now - lastMind.at >= 2 * DAY && now - lastMind.at <= 5 * DAY)
    add({ id: `mindAfter:${lastMind.at}`, kind: 'mindAfter', title: `Checking in on you${name}`, text: `You said things were hard on ${fmtDay(lastMind.at)}. How are you today?`,
      say: 'Just checking in. How are you today?', actions: [{ label: 'Better', act: 'mind:good' }, { label: 'A bit low', act: 'mind:low' }, { label: 'Struggling', act: 'mind:struggling' }] });
  // Blood work: no monthly prompt here any more (QK 2026-12-10). js/bloodsplan.js sends one weekly reminder (no results
  // yet, or a retest date reached), so there is never a second blood prompt.
  return out;
}

/* ---------- One a day, and easy to stop ---------- */
export const PAUSE_DAYS = 7;
export const isOff = S => S.profile?.careOff === true;
/**
 * Today's one check-in from the sorted list (memory.followUps), or null.
 * - mindReply is QK's answer to something they just said, not a new check-in: always shown.
 * - Off, or paused: nothing.
 * - The first one shown today stays until answered; once answered, nothing else until tomorrow.
 */
export function pickToday(list, S, now = Date.now()) {
  const reply = list.find(f => f.kind === 'mindReply'); if (reply) return reply;
  if (isOff(S) || S.care?.pausedUntil > now) return null;
  const slot = S.care?.slot;
  if (slot?.day === dayKey(now)) return list.find(f => f.id === slot.id) || null;
  return list[0] || null;
}
/** Record that this check-in took today's slot. Returns true if the state changed. */
export function markShown(S, f, now = Date.now()) {
  if (!f || f.kind === 'mindReply') return false;
  const C = care(S), k = dayKey(now); if (C.slot?.day === k) return false;
  C.slot = { day: k, id: f.id }; return true;
}
export function pause(S, now = Date.now(), days = PAUSE_DAYS) { care(S).pausedUntil = now + days * DAY; }

/** What the app is keeping an eye on, for "What QK has learned about you". [{ id, text }] */
export function watching(S, { now = Date.now(), areaOf } = {}) {
  const out = [], C = S.care || {};
  for (const a of S.profile?.pain || []) out.push({ id: `p:${a}`, text: `Your ${AREAS[a]?.label || a}: QK asks how it is each week.` });
  for (const h of C.heard || []) if (!h.closed && h.kind === 'pain' && now - h.at < 45 * DAY) out.push({ id: h.id, text: `Your ${AREAS[h.key]?.label || h.key}: you mentioned it on ${fmtDay(h.at)}.`, forget: true });
  for (const h of C.heard || []) if (!h.closed && h.kind === 'event' && dayStart(now) - h.day <= 3 * DAY) out.push({ id: h.id, text: `Your ${h.what} on ${fmtDay(h.day)}.`, forget: true });
  const area = S.rehab?.active ? activeRehabArea(S, areaOf) : null;
  if (S.rehab?.active) out.push({ id: 'rehab', text: `Your ${AREAS[area]?.label || 'rehab'} plan: pain check-ins and how mornings feel.` });
  if (S.longevity?.lastReportAt) out.push({ id: 'labs', text: 'Your blood results: a weekly reminder when a retest is due (Bloods page).' });
  return out;
}
export function forget(S, id) { const h = (S.care?.heard || []).find(x => x.id === id); if (h) { h.closed = Date.now(); h.outcome = 'forgotten'; } }
