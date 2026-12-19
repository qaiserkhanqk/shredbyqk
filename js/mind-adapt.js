// Mind, adaptive step (14 Dec 2026 5/5 work, mind and support).
// Reads the person's own mood check-ins against their own normal and offers ONE matched Mind tool a day, always with
// "Not now". It also keeps a private tally of what the next check-in looked like after a tool was used or skipped.
//
// What it is not: it is not a test, a screen or a diagnosis, and its wording never says so. The two-week rule borrows
// only the time frame of the PHQ-2 question ("more than half the days" of two weeks; Kroenke 2003, PMID 14583691). The
// PHQ-2 itself is NOT given, no score is made, and the card says so.
//
// Evidence and what is our judgement: docs/research/mind-support-evidence-2026-12-14.md. Every number in ADAPT is
// marked there as a citation, a convention or [J] (our judgement). The wording is on the psychologist's sign-off list.
//
// SHADOW: the tally never changes what is offered (ADAPT_FLAGS.useOutcomes is false, like LEARN_FLAGS.suggest).
// PRIVATE: S.mindAdapt stays on the phone. There is no forSync() here on purpose, and coachCopy() returns null: mood
//          details never go to a coach (js/mood.js forSync sends one number, and only when the person switched it on).
// Pure apart from writing S.mindAdapt. Works with js/bodyload.js absent (it only reads S.dayBrain.bodyLoad.days if there).
// Tests: tests/mind-adapt.test.mjs.
import { dayKey } from './mood.js';

const DAY = 864e5;
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = xs => { if (xs.length < 2) return 0; const m = mean(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1)); };
const r1 = v => Math.round(v * 10) / 10;
const back = (now, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return dayKey(d); };

// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
export const ADAPT_FLAGS = Object.freeze({ useOutcomes: true });
export const ADAPT = Object.freeze({
  baseDays: 28, minBase: 7,        // own normal: the 28 days before today, at least 7 check-ins (same as js/brain-signals.js MIN_BASE.checkin) [J]
  z: 1.5, sdFloor: 0.5, minDev: 1, // "lower than your usual": 1.5 SD and at least one whole face lower (same as PERSONAL in js/brain-signals.js) [J]
  fortnight: { days: 14, minLogged: 7, share: 0.5 }, // low on MORE than half of the logged days of two weeks (time frame: PHQ-2, PMID 14583691); 7 logged days [J]
  streak: { window: 5, low: 3 },   // low on 3 of the last 5 logged days → the small-step nudge [J]
  notNow: { snoozeDays: 3, strikes: 3, restDays: 30 }, // "Not now" hides that tool for 3 days; three in a row, for 30 [J]
  followDays: 3,                   // "the next check-in" must come within 3 days, or the outcome stays unknown [J]
  reportMin: 5,                    // a line is shown only with 5 known outcomes on each side [J]
  cap: { entries: 200, days: 365 },
});

/** Words in a mood note that read as going round in circles (worry, rumination). English and Roman Urdu. [J] */
const RUMINATION = /\b(can'?t stop (thinking|worrying)|keep (thinking|worrying|replaying)|over ?thinking|what if|worr(y|ied|ying)|on my mind|going round (and round|in circles)|racing thoughts|dread(ing)?|anxious about|stress(ed|ing) about|soch(ta|ti)? reh(ta|ti)|sochna band nahi|bohat soch|fikar|fikr|pareshan|tension (hai|ho rahi|le))\b/i;
export const ruminationIn = text => RUMINATION.test(String(text || ''));

/** Today's mood against the person's own normal. null when today is not logged or there is too little history:
 *  unknown stays unknown. { value, mean, sd, n, dev, z, low } */
export function moodVsOwn(log, now = Date.now()) {
  const today = dayKey(now), e = (log || []).find(x => x.day === today);
  if (!e || !(e.mood >= 1)) return null;
  const from = back(now, ADAPT.baseDays), xs = (log || []).filter(x => x.day < today && x.day >= from && x.mood >= 1).map(x => x.mood);
  if (xs.length < ADAPT.minBase) return null;
  const m = mean(xs), s = sd(xs), dev = e.mood - m, z = dev / Math.max(s, ADAPT.sdFloor);
  return { value: e.mood, mean: r1(m), sd: r1(s), n: xs.length, dev: r1(dev), z: r1(z), low: z <= -ADAPT.z && dev <= -ADAPT.minDev };
}

/** Low mood (the two lowest faces) on more than half of the days logged in the last two weeks, with at least 7 logged.
 *  A count of the person's own check-ins. Not a test and not a result. */
export function lowFortnight(log, now = Date.now()) {
  const F = ADAPT.fortnight, from = back(now, F.days - 1), to = dayKey(now);
  const xs = (log || []).filter(e => e.day >= from && e.day <= to && e.mood >= 1), low = xs.filter(e => e.mood <= 2).length;
  return xs.length >= F.minLogged && low / xs.length > F.share ? { logged: xs.length, low } : null;
}
/** Low on 3 of the last 5 logged days (logged days only: a day with no check-in is unknown, never "fine" or "low"). */
export function lowRun(log, now = Date.now()) {
  const to = dayKey(now), xs = (log || []).filter(e => e.day <= to && e.day >= back(now, 13) && e.mood >= 1).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, ADAPT.streak.window);
  const low = xs.filter(e => e.mood <= 2).length;
  return xs.length >= ADAPT.streak.low && low >= ADAPT.streak.low ? { logged: xs.length, low } : null;
}

/** Body stress today, if the app has it. Reads what js/bodyload.js wrote; with that file absent this is simply null. */
export function bodyStressToday(S, now = Date.now(), ctx = {}) {
  if (ctx.bodyStress !== undefined) return ctx.bodyStress || null;
  const l = S?.dayBrain?.bodyLoad?.days?.[dayKey(now)]?.l;
  return l === 'high' || l === 'very high' ? 'high' : l || null;
}

const st = S => { const a = (S.mindAdapt ||= {}); a.snooze ||= {}; a.strikes ||= {}; if (!Array.isArray(a.log)) a.log = []; return a; };
const toolOff = (S, tool) => S?.mindTools?.[tool]?.off === true; // "don't suggest this again" in Help now (js/helpnow.js)
const snoozed = (S, tool, now) => (st(S).snooze[tool] || 0) > now;

/** The cards. `open` is what the screen opens (the same ids as Help now, js/helpnow.js OPTIONS, or 'sukoon'). */
export const CARDS = Object.freeze({
  talk: { tool: 'talk', open: 'help', title: 'It has been a heavy two weeks',
    body: (n, d) => `You marked a low mood on ${n} of the last ${d} days you checked in. That is a lot to carry on your own. Talking to a doctor or a counsellor helps many people, and Help now has a few things for today.`,
    note: 'This is only a count of your own check-ins. It is not a test and it says nothing about what is wrong.',
    actions: [{ id: 'open', label: 'Open Help now' }, { id: 'person', label: 'Reach someone I trust' }, { id: 'notnow', label: 'Not now' }],
    evidence: 'Time frame from the PHQ-2 question (Kroenke 2003, PMID 14583691). The PHQ-2 is not given and no score is made.' },
  breath: { tool: 'breath', open: 'sukoon', title: 'Five slow minutes?',
    body: () => 'Your body looks under more strain than usual today. Slow breathing, about six breaths a minute, is one of the few things shown to calm the body within minutes.',
    note: 'If breathing exercises make you feel worse, skip this one: grounding in Help now uses no breathing.',
    actions: [{ id: 'open', label: 'Start slow breathing' }, { id: 'notnow', label: 'Not now' }],
    evidence: 'Slow breathing raises heart rate variability while you do it and just after (Laborde 2022, 223 studies, PMID 35623448). Breathwork and stress: small effect, g = −0.35 (Fincham 2023, PMID 36624160).' },
  worry: { tool: 'worry', open: 'worry', title: 'Park it for worry time?',
    body: () => 'Your note sounds like something is going round in your head. You can park it now and come back to it at your worry time, with a plan for the part you can change.',
    note: '',
    actions: [{ id: 'open', label: 'Park this worry' }, { id: 'notnow', label: 'Not now' }],
    evidence: 'Setting worry aside for one fixed time lowered worry in small trials (Borkovec 1983, PMID 6615390; McGowan & Behar 2013, PMID 22977265; Krzikalla 2024, PMID 39119056). Small studies.' },
  step: { tool: 'step', open: 'step', title: 'One small thing today',
    body: (n, d) => `Mood has been low on ${n} of your last ${d} check-ins. When mood is low, waiting to feel like it rarely works; doing one small thing that matters to you, at a set time, often helps a little. Pick one and say when.`,
    note: '',
    actions: [{ id: 'open', label: 'Choose one small step' }, { id: 'notnow', label: 'Not now' }],
    evidence: 'Behavioural activation (planning small valued activities) helps low mood in trials (Ekers 2014, 26 trials, PMID 24936656; Richards 2016, PMID 27461440). Those trials were with therapists; a card in an app is far less. Saying when and where: Webb & Sheeran 2008, PMID 18096108.' },
});

/**
 * Today's one offer, or null. Order: the two-week card first (it replaces any tool card), then body strain → breathing,
 * a worried note → worry time, a run of low days or a day well under the person's own normal → one small step.
 * @param ctx { bodyStress?: 'high'|'moderate'|'low'|null, hrvLow?: boolean, journalText?: string }
 */
export function offer(S, now = Date.now(), ctx = {}) {
  const a = st(S), today = dayKey(now), log = S?.moodLog || [];
  if (a.answered?.day === today) return null; // one offer a day; once answered, nothing more today
  const mk = (id, why, ...args) => { const c = CARDS[id]; return { id, tool: c.tool, open: c.open, title: c.title, body: c.body(...args), note: c.note, actions: c.actions, evidence: c.evidence, why, day: today }; };
  const lf = lowFortnight(log, now);
  if (lf) return snoozed(S, 'talk', now) ? null : mk('talk', 'low-fortnight', lf.low, lf.logged);
  const e = log.find(x => x.day === today), strain = bodyStressToday(S, now, ctx);
  if ((strain === 'high' || ctx.hrvLow === true) && !toolOff(S, 'breath') && !snoozed(S, 'breath', now)) return mk('breath', ctx.hrvLow === true && strain !== 'high' ? 'hrv-low' : 'body-stress');
  if ((ruminationIn(e?.note) || ruminationIn(ctx.journalText)) && !toolOff(S, 'worry') && !snoozed(S, 'worry', now)) return mk('worry', 'worried-note');
  const run = lowRun(log, now), own = moodVsOwn(log, now);
  if ((run || own?.low) && !toolOff(S, 'step') && !snoozed(S, 'step', now)) {
    const r = run || { low: 1, logged: 1 };
    const o = mk('step', run ? 'low-run' : 'under-own-normal', r.low, r.logged);
    if (!run) o.body = `Today is lower than your usual (${own.value} out of 5; your usual is about ${own.mean}). One small thing that matters to you, at a set time, often helps a little. Pick one and say when.`;
    return o;
  }
  return null;
}

/** What the person did with today's offer: 'open' | 'person' | 'notnow'. Writes the private log. */
export function respond(S, o, action, now = Date.now()) {
  if (!o || !CARDS[o.id] || !['open', 'person', 'notnow'].includes(action)) return null;
  const a = st(S), N = ADAPT.notNow, used = action !== 'notnow';
  if (used) a.strikes[o.tool] = 0;
  else { a.strikes[o.tool] = (a.strikes[o.tool] || 0) + 1; a.snooze[o.tool] = now + (a.strikes[o.tool] >= N.strikes ? N.restDays : N.snoozeDays) * DAY; if (a.strikes[o.tool] >= N.strikes) a.strikes[o.tool] = 0; }
  a.answered = { day: o.day, action };
  const before = (S.moodLog || []).find(x => x.day === o.day)?.mood ?? null;
  a.log = a.log.filter(x => x.day !== o.day);
  // 19 Dec 2026 (journey brief, additional paths): opened, completed and helpful are three different facts. `used`
  // (kept for older entries and the before/after tally) means opened. completed and helpful stay null until the person
  // answers after the tool (see outcome() below); a tap on Open never counts as finishing or as help.
  a.log.push({ day: o.day, tool: o.tool, why: o.why, used, opened: used, completed: null, helpful: null, before, result: null });
  const cut = dayKey(now - ADAPT.cap.days * DAY); a.log = a.log.filter(x => x.day >= cut).slice(-ADAPT.cap.entries);
  return a.answered;
}

/** Help now's tool ids (js/helpnow.js) → this module's tools. Breathing opens Help now's "Rest" (the Calm screen). */
export const FROM_HELP = Object.freeze({ rest: 'breath', worry: 'worry', step: 'step' });
/**
 * The person's own answer after a tool opened from today's offer (Help now: better / same / worse / skip).
 * completed: they came back and rated it (better, same or worse); 'skip' = opened, not finished.
 * helpful: only their own "better" is true; "worse" is false; "same" and "skip" stay unknown (null). Never inferred.
 * Returns the updated entry, or null when today's offer was not that tool or was not opened.
 */
export function outcome(S, helpId, answer, now = Date.now()) {
  const tool = FROM_HELP[helpId]; if (!tool || !['better', 'same', 'worse', 'skip'].includes(answer)) return null;
  const x = st(S).log.find(e => e.day === dayKey(now) && e.tool === tool && e.opened !== false && e.used);
  if (!x) return null;
  x.completed = answer !== 'skip';
  x.helpful = answer === 'better' ? true : answer === 'worse' ? false : null;
  return x;
}
/** { [tool]: { offered, opened, completed, helpful } } over the private log: three counts, never merged. */
export function funnel(S) {
  const out = {};
  for (const x of st(S).log) {
    const t = (out[x.tool] ||= { offered: 0, opened: 0, completed: 0, helpful: 0 });
    t.offered++; if (x.opened ?? x.used) t.opened++; if (x.completed === true) t.completed++; if (x.helpful === true) t.helpful++;
  }
  return out;
}

/** Fill in outcomes once the next check-in exists: 'better' | 'same' | 'worse', or 'unknown' when no check-in came
 *  within 3 days or the mood on the day itself was not logged. Unknown is never counted as worse or as better. */
export function score(S, now = Date.now()) {
  const a = st(S), by = new Map((S.moodLog || []).filter(e => e.mood >= 1).map(e => [e.day, e.mood])), today = dayKey(now);
  for (const x of a.log) {
    if (x.result) continue;
    const t = Date.parse(x.day + 'T12:00:00'); let next = null;
    for (let i = 1; i <= ADAPT.followDays; i++) { const k = dayKey(t + i * DAY); if (k > today) break; if (by.has(k)) { next = by.get(k); break; } }
    if (next != null && x.before != null) x.result = next > x.before ? 'better' : next < x.before ? 'worse' : 'same';
    else if (dayKey(t + ADAPT.followDays * DAY) < today) x.result = 'unknown';
  }
  return a.log;
}

/** { [tool]: { used: { n, better, same, worse, unknown }, skipped: { … } } } */
export function tally(S) {
  const out = {};
  for (const x of st(S).log) {
    if (!x.result) continue;
    const t = (out[x.tool] ||= { used: { n: 0, better: 0, same: 0, worse: 0, unknown: 0 }, skipped: { n: 0, better: 0, same: 0, worse: 0, unknown: 0 } })[x.used ? 'used' : 'skipped'];
    t.n++; t[x.result]++;
  }
  return out;
}

const NAMES = { breath: 'slow breathing', worry: 'parking a worry', step: 'one small step', talk: 'opening Help now' };
/** Plain lines for the person only, and only with enough known outcomes on both sides. The comparison with skipped days
 *  is there because a low day is usually followed by a better one anyway. A pattern in their own log, never proof. */
export function report(S) {
  const lines = [];
  for (const [tool, t] of Object.entries(tally(S))) {
    const ku = t.used.n - t.used.unknown, ks = t.skipped.n - t.skipped.unknown;
    if (ku < ADAPT.reportMin || ks < ADAPT.reportMin) continue;
    lines.push(`After ${NAMES[tool] || tool}, your next check-in was better ${t.used.better} of ${ku} times. On days you skipped it: ${t.skipped.better} of ${ks}. A pattern in your own log, not proof: a low day is often followed by a better one anyway.`);
  }
  return lines;
}

/** Nothing here ever goes to a coach. Kept as a function so a test can pin it. */
export const coachCopy = () => null;
