// Day tags and the patterns they show (like a Whoop Journal or Oura tags, made for desi days).
//
// The client taps a few tags for a day (late dinner, dawat, chai after 6pm…). Stored per day in S.food.dayTags:
//   { 'YYYY-MM-DD': ['late-dinner', 'dawat', 'c:gym-at-night'] }, custom tags in S.food.customTags: [{ id: 'c:…', label }].
//
// The pattern engine compares days WITH a tag against days WITHOUT it, on what the app already records:
//   - weight: next-morning weigh-in minus the last weigh-in on that day or up to 3 days before (kg)
//   - feel:   the next morning's "How do you feel?" check (0–100; js/load.js Hooper items, else Great/OK/Rough)
//   - sleep:  hours slept that night, from the next morning's check
//   - rhr:    resting heart rate the next morning, from the watch (1 Jan 2027; not with a medicine that changes it)
//   - kcal:   calories logged that day minus that day's target (fully logged days only)
// Rules (tested in tests/daytags.test.mjs):
//   - only the last 90 days count; a tag needs at least 5 tagged and 5 untagged days with that outcome
//   - a difference is shown only when it is bigger than day-to-day noise: the gap between the two averages must be at
//     least 3 standard errors (Welch t ≥ 3), AND at least a practical size (0.2 kg, 10 points, 0.5 h, 2 bpm [J], 150 kcal).
//     Each tag is checked on 5 outcomes, so 3 (not the usual 2) keeps chance findings rare: in a null simulation with no
//     real effect (tests/daytags.test.mjs, 300 people × 9 tags × 90 days) about 4% of tags showed a chance pattern at
//     t ≥ 3, against about 10% at 2.5 and 25% at 2. Invented data, not a real-world error rate.
//   - the words are always "pattern" and "usually", never "cause", never medical.
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { dayKey } from './weekly.js';
import { pageNights } from './daily-inputs.js';

const DAY = 864e5;
export const WINDOW_DAYS = 90;
export const MIN_DAYS = 5;
export const MIN_T = 3;
export const MAX_CUSTOM = 8;

/** The built-in tags. `day` reads in "On ___ days". No alcohol tag: not relevant here. */
export const TAGS = [
  { id: 'late-dinner', label: 'Late dinner', day: 'late-dinner' },
  { id: 'dawat', label: 'Dawat / eating out', day: 'dawat or eating-out' },
  { id: 'late-chai', label: 'Chai after 6pm', day: 'chai-after-6pm' },
  { id: 'poor-sleep', label: 'Poor sleep', day: 'poor-sleep' },
  { id: 'stress', label: 'Stressful day', day: 'stressful' },
  { id: 'travel', label: 'Travel', day: 'travel' },
  { id: 'fasting', label: 'Fasting / Ramadan', day: 'fasting' },
  { id: 'mithai', label: 'Sweets / mithai', day: 'sweets or mithai' },
  { id: 'sitting', label: 'Long sitting day', day: 'long-sitting' },
];
const TAG_BY_ID = Object.fromEntries(TAGS.map(t => [t.id, t]));

// Smallest difference worth mentioning, and the noise floor for the standard error (identical values otherwise give 0).
export const OUTCOMES = {
  weight: { min: 0.2, floorSd: 0.15 },
  feel: { min: 10, floorSd: 8 },
  sleep: { min: 0.5, floorSd: 0.3 },
  rhr: { min: 2, floorSd: 1.5 }, // [J]
  kcal: { min: 150, floorSd: 100 },
};

/** A custom tag's id from its label ("Gym at night" → "c:gym-at-night"). */
export const customId = label => 'c:' + String(label || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 30);
/** Label and "On ___ days" phrase for any tag id. */
export function tagInfo(id, custom = []) {
  if (TAG_BY_ID[id]) return TAG_BY_ID[id];
  const c = custom.find(x => x.id === id);
  const label = c?.label || String(id).replace(/^c:/, '').replace(/-/g, ' ');
  return { id, label, day: `“${label}”`, custom: true };
}

/** Toggle a tag on a day. Mutates and returns the tags map; empty days are removed. */
export function toggleTag(tags, key, id) {
  const list = new Set(tags[key] || []);
  list.has(id) ? list.delete(id) : list.add(id);
  if (list.size) tags[key] = [...list]; else delete tags[key];
  return tags;
}

/* ---------- The member's own items (1 Jan 2027): F = S.food. A mark is a day tag; F.dayNotes[day][id] = { n, at: 'HH:MM' } holds how many and when ---------- */
/** Add an item. Returns it (the same name twice is the same item), or null when the name is empty or the list is full. */
export function addCustom(F, label) {
  const clean = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 30), id = customId(clean); if (id === 'c:') return null;
  const list = (F.customTags ||= []), had = list.find(c => c.id === id); if (had) return had;
  if (list.length >= MAX_CUSTOM) return null;
  const c = { id, label: clean }; list.push(c); return c;
}
/** Had it that day: n times (0 takes the mark off), at a time. Leaves out what is not given. */
export function markItem(F, key, id, { n, at } = {}) {
  const tags = (F.dayTags ||= {}), notes = (F.dayNotes ||= {}), on = (tags[key] || []).includes(id), want = n == null ? true : +n > 0;
  if (on !== want) toggleTag(tags, key, id);
  if (!want) { if (notes[key]) { delete notes[key][id]; if (!Object.keys(notes[key]).length) delete notes[key]; } return; }
  const e = ((notes[key] ||= {})[id] ||= { n: 1 });
  if (n != null) e.n = Math.min(20, Math.max(1, Math.round(+n)));
  if (at !== undefined) { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(at || '')) e.at = at; else delete e.at; }
}
/** Take an item out, with its marks. */
export function removeCustom(F, id) {
  F.customTags = (F.customTags || []).filter(c => c.id !== id);
  for (const k of Object.keys(F.dayTags || {})) if (F.dayTags[k].includes(id)) markItem(F, k, id, { n: 0 });
}

/** Morning check → 0–100 (higher is better). Hooper items when present (absolute scale), else the one-tap feel. */
export function morningScore(c) {
  if (!c) return null;
  const hs = [c.sleepQ, c.fatigue, c.stress, c.soreness];
  if (hs.every(v => Number.isFinite(+v) && v !== null && v !== '')) return Math.round(100 - ((hs.reduce((a, v) => a + +v, 0) - 4) / 24) * 100);
  return { great: 85, ok: 55, rough: 25 }[c.feel] ?? null;
}

const addDays = (key, n) => dayKey(Date.parse(key + 'T12:00') + n * DAY);

/**
 * Outcomes per day: { 'YYYY-MM-DD': { weight?, feel?, sleep?, kcal? } } for the window ending yesterday.
 * o: { weights: [{at, kg}], mornings: [{at, feel, sleepH, sleepQ…}], kcalOver: { dayKey: number }, now, days }
 */
export function dayOutcomes({ weights = [], mornings = [], nights = {}, kcalOver = {}, rhr = {}, now = Date.now(), days = WINDOW_DAYS } = {}) {
  const ws = weights.filter(w => w.kg > 0 && w.at <= now).sort((a, b) => a.at - b.at);
  const wByDay = {};
  for (const w of ws) (wByDay[dayKey(w.at)] ||= []).push(w);
  const mByDay = {};
  for (const m of mornings) if (m?.at <= now) mByDay[dayKey(m.at)] = m; // the last check of a morning wins
  const out = {};
  for (let i = days; i >= 1; i--) {
    const k = dayKey(now - i * DAY), next = addDays(k, 1), o = {};
    const nextW = wByDay[next]?.[0];
    if (nextW) {
      let prior = null;
      for (let b = 0; b <= 3 && !prior; b++) { const list = (wByDay[addDays(k, -b)] || []).filter(w => w.at < nextW.at); prior = list[list.length - 1] || null; }
      if (prior) o.weight = nextW.kg - prior.kg;
    }
    const m = mByDay[next];
    if (m) { const s = morningScore(m); if (s != null) o.feel = s; if (+m.sleepH > 0) o.sleep = +m.sleepH; }
    if (o.sleep == null && +nights[next] > 0) o.sleep = +nights[next]; // typed on the Sleep page
    if (+rhr[next]?.value > 0) o.rhr = +rhr[next].value;
    if (Number.isFinite(kcalOver[k])) o.kcal = kcalOver[k];
    if (Object.keys(o).length) out[k] = o;
  }
  return out;
}

function stats(xs) {
  const n = xs.length, mean = xs.reduce((a, b) => a + b, 0) / n;
  const v = n > 1 ? xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) : 0;
  return { n, mean, v };
}
/** Compare tagged vs untagged values. Returns { diff, t, nTag, nOther, shown } or null with too few days. */
export function compare(tagged, other, outcome) {
  if (tagged.length < MIN_DAYS || other.length < MIN_DAYS) return null;
  const a = stats(tagged), b = stats(other), f = OUTCOMES[outcome].floorSd ** 2;
  const se = Math.sqrt(Math.max(a.v, f) / a.n + Math.max(b.v, f) / b.n);
  const diff = a.mean - b.mean, t = Math.abs(diff) / se;
  return { diff, t, nTag: a.n, nOther: b.n, shown: Math.abs(diff) >= OUTCOMES[outcome].min && t >= MIN_T };
}

const r1 = v => Math.round(v * 10) / 10;
const kc = v => (Math.round(v / 10) * 10).toLocaleString('en');
/** The plain-words line for one pattern. Always "usually", never "cause". */
export function insightLine(p) {
  const d = p.diff, up = d > 0, on = `On ${p.day} days`;
  if (p.outcome === 'weight') return `${on}, your next-morning weight was usually ${r1(Math.abs(d))} kg ${up ? 'higher' : 'lower'} than after other days.`;
  if (p.outcome === 'feel') return `${on}, your next-morning check-in was usually ${up ? 'better' : 'rougher'} (about ${Math.round(Math.abs(d))} points out of 100) than after other days.`;
  if (p.outcome === 'sleep') return `${on}, you usually slept about ${r1(Math.abs(d))} hours ${up ? 'more' : 'less'} that night than after other days.`;
  if (p.outcome === 'rhr') return `${on}, your resting heart rate the next morning was usually ${Math.round(Math.abs(d))} bpm ${up ? 'higher' : 'lower'} than after other days.`;
  return `${on}, you usually ate about ${kc(Math.abs(d))} kcal ${up ? 'more' : 'less'} against your target than on other days.`;
}

/**
 * The patterns for every tag used in the window.
 * o: { tags: {dayKey: [ids]}, custom: [{id,label}], weights, mornings, kcalOver, now }
 * Returns { insights: [{ tag, label, day, outcome, diff, t, nTag, nOther, line }], progress: [{ tag, label, have, need, untaggedNeed, line }], tagged }
 *  - insights: strongest first, one per tag (its clearest outcome)
 *  - progress: tags not yet showing a pattern, with how many more tagged days they need (0 = enough days, no clear pattern)
 */
export function patterns({ tags = {}, custom = [], weights = [], mornings = [], nights = {}, kcalOver = {}, rhr = {}, now = Date.now() } = {}) {
  const out = dayOutcomes({ weights, mornings, nights, kcalOver, rhr, now });
  const keys = Object.keys(out);
  const today = dayKey(now), from = dayKey(now - WINDOW_DAYS * DAY);
  const inWin = Object.keys(tags).filter(k => k >= from && k < today);
  const used = [...new Set(inWin.flatMap(k => tags[k] || []))];
  const insights = [], progress = [];
  for (const id of used) {
    const info = tagInfo(id, custom), has = k => (tags[k] || []).includes(id);
    const taggedDays = inWin.filter(has).length;
    let best = null, maxTag = 0, maxOther = 0;
    for (const outcome of Object.keys(OUTCOMES)) {
      if (outcome === 'sleep' && id === 'poor-sleep') continue; // the tag already says it: comparing would be circular
      const t = [], o = [];
      for (const k of keys) { const v = out[k][outcome]; if (v == null) continue; (has(k) ? t : o).push(v); }
      maxTag = Math.max(maxTag, t.length); maxOther = Math.max(maxOther, o.length);
      const c = compare(t, o, outcome);
      if (c?.shown && (!best || c.t > best.t)) best = { ...c, outcome };
    }
    if (best) insights.push({ tag: id, label: info.label, day: info.day, ...best, line: insightLine({ ...best, day: info.day }) });
    else {
      const need = Math.max(0, MIN_DAYS - Math.max(maxTag, 0)), untaggedNeed = Math.max(0, MIN_DAYS - maxOther);
      progress.push({ tag: id, label: info.label, have: taggedDays, need, untaggedNeed, line: progressLine(info.label, need, untaggedNeed, taggedDays) });
    }
  }
  insights.sort((a, b) => b.t - a.t);
  progress.sort((a, b) => a.need - b.need || b.have - a.have);
  return { insights, progress, tagged: inWin.length };
}

function progressLine(label, need, untaggedNeed, have) {
  if (need > 0) return `${label}: needs ${need} more tagged day${need === 1 ? '' : 's'} with a weigh-in, morning check-in or full food log the next day.`;
  if (untaggedNeed > 0) return `${label}: needs ${untaggedNeed} more day${untaggedNeed === 1 ? '' : 's'} without this tag to compare with.`;
  return `${label}: ${have} days tagged, no clear pattern so far.`;
}

/** Fully logged days' calories minus target (same "full day" rule as the weekly report and js/foodweek.js). */
export function kcalOverByDay(log = [], targetFor, incomplete = {}, now = Date.now(), days = WINDOW_DAYS) {
  if (typeof targetFor !== 'function') return {};
  const from = dayKey(now - days * DAY), today = dayKey(now), by = {};
  for (const e of eatenEntries(log, now)) { const k = dayKey(e.at); if (k >= from && k < today) (by[k] ||= []).push(e); }
  const out = {};
  for (const [k, items] of Object.entries(by)) {
    const t = +targetFor(k) || 0; if (!t || incomplete[k] || items.some(e => e.kcal == null)) continue; // a food without calories: the day's total is unknown
    const kcal = items.reduce((a, e) => a + (+e.kcal || 0), 0), meals = new Set(items.map(e => e.meal)).size;
    if (kcal >= t * 0.45 || (meals >= 2 && kcal >= t * 0.25)) out[k] = kcal - t;
  }
  return out;
}

/** Everything from app state, for the Food page and the coach/Muhammad summary. targetFor(dayKey) → kcal. */
export function patternsFromState(S, { targetFor, now = Date.now() } = {}) {
  const f = S.food || {};
  const weights = [...(f.weights || []), ...(S.scans || []).filter(s => +s.weight > 0).map(s => ({ at: s.at, kg: +s.weight }))];
  return patterns({ tags: f.dayTags || {}, custom: f.customTags || [], weights, mornings: S.readiness || [], nights: Object.fromEntries(pageNights(S, { now }).map(x => [x.day, x.h])),
    rhr: S.profile?.health?.betaBlockers || S.profile?.health?.bpMeds ? {} : S.health?.data?.daily?.resting_hr || {},
    kcalOver: kcalOverByDay(f.log || [], targetFor, f.incomplete || {}, now), now });
}
