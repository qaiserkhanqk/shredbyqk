// "Ask Muhammad" from an item (QK Wellness Lab brief §11, 20 Dec 2026): a meal, an exercise, a result or a check-in opens the
// same Talk to Muhammad screen with a short answer about that one item. Pure: no DOM, network or clock reads (pass `now`).
//
// What is passed and what is read:
//   • The button passes only a reference: { kind, id, account }. Never a value, a name or a note. `id` is the record's
//     own key (a food entry id, a set's time and exercise, a blood result's own ID, a check-in day).
//   • The record itself is read here, from the person's own stored data, AFTER two checks:
//       1. account: the reference must belong to the account signed in now (js/owner.js accountKey). A reference made
//          on one account never opens another account's record on the same phone.
//       2. permission: results (bloods) and check-ins (mood) are sensitive. They are read only when the person taps
//          "Use this record" for THIS question. Nothing about that is stored, so the next question asks again.
//   • Because the record is read at answer time, a corrected or deleted record changes the answer straight away.
//
// The answer has three parts that are never mixed:
//   "Your record"            what the person logged, each line with its date,
//   "How QK calculated this" the arithmetic on those records, step by step, with what is missing,
//   "Research"               entries from js/knowledge.js (each with its own source), or "no evidence on file".
// It never diagnoses, never names a dose and never invents a number: missing stays missing. It is written by the app,
// and says so (AUTOMATED from js/talk.js). Supplement doses stay behind the chat guard's doseGate (js/chatui.js).
import { accountKey } from './owner.js';
import { targets, dayTotals } from './nutrition.js'; // eslint-disable-line no-unused-vars
import { dayFoodFigures } from './food-target.js';
import { dayKey } from './foodplus.js';
import { show, marker, validEntry, shown, assess, rangeFor, usableLog, byTime } from './bloods.js';
import { rank, bloodLine, entry as kEntry, NO_EVIDENCE } from './knowledge.js';
import { AUTOMATED } from './talk.js';

export const KINDS = Object.freeze({
  meal: { label: 'meal', sensitive: false },
  exercise: { label: 'exercise', sensitive: false },
  result: { label: 'blood result', sensitive: true },
  checkin: { label: 'check-in', sensitive: true },
});
export const SECTION = Object.freeze({ record: 'Your record', calc: 'How QK calculated this', research: 'Research' });
export const PERMISSION_TEXT = 'This is a private record. QK reads it only to answer this question, and asks again next time.';
export const OTHER_ACCOUNT = 'This item belongs to another account on this phone, so QK did not open it.';
export { AUTOMATED };

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r0 = v => Math.round(v);
const n0 = v => r0(v).toLocaleString('en-GB');
const dateOf = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const timeOf = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayDate = key => { const [y, m, d] = String(key).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1).getTime(); };

/** A reference for a button: the kind, the record's own key and the account it was made for. Nothing else. */
export function askRef(kind, id, uid = null) {
  if (!KINDS[kind] || id == null || String(id) === '') return null;
  return { kind, id: String(id), account: accountKey(uid) };
}
/** "meal:abc" (a data-askqk attribute) → { kind, id } or null. */
export function parseAsk(s) {
  const m = /^(meal|exercise|result|checkin):(.+)$/.exec(String(s || ''));
  return m ? { kind: m[1], id: m[2] } : null;
}

/* ---------- Finding the current record (never a copy passed by the button) ---------- */
function findMeal(S, id) { return (S?.food?.log || []).find(e => e && String(e.id) === id) || null; }
// A set has no id of its own: its key is the time it was saved and the exercise ("<at>|<ex>").
function findSet(S, id) { const [at, ex] = id.split('|'); return (S?.sessions || []).find(s => s && String(s.at) === at && (!ex || s.ex === ex)) || null; }
// A blood result's key is its own ID, or for an older link its test and sample time ("<test>@<at>"). Only a result in use
// is answered about: one that was removed, replaced or dated after today is not (26 Dec 2026, audit T08 and T09).
function findResult(S, id) { const xs = usableLog(S?.longevity?.bloods || []), [mid, at] = id.split('@'); return xs.find(e => e.resultId === id) || xs.filter(e => e.id === mid && String(e.at) === at).sort(byTime).at(-1) || null; }
function findCheckin(S, id) { return (S?.moodLog || []).find(e => e && e.day === id) || null; }

function research(text, ids = []) {
  const picked = [...ids.map(kEntry).filter(Boolean), ...rank(text, { limit: 2 }).map(x => x.e)];
  const seen = new Set(), out = [];
  for (const e of picked) { if (seen.has(e.id)) continue; seen.add(e.id); out.push({ id: e.id, text: e.a, source: e.src || null, strength: e.strength || 'none' }); if (out.length >= 2) break; }
  return out;
}

// 21 Dec 2026 (QK 4.7 brief B1-4): the day's target is the SAME date-aware one the Food screen shows (js/food-target.js;
// before, the plain base target, so a training day disagreed), and "Hide calories" is applied before any text is built.
function mealAnswer(S, e, now) {
  const rec = [], calc = [], missing = [];
  const key = dayKey(e.at), fig = dayFoodFigures(S, key, now ?? Date.now());
  const what = [e.label, e.name].filter(Boolean).join(' ');
  if (!fig.visible) {
    rec.push({ text: `You logged ${what} (${e.meal || 'meal'})${fin(e.protein) ? `: ${r0(e.protein)} g protein` : ''}.`, at: e.at, date: `${dateOf(e.at)}, ${timeOf(e.at)}`, source: e.source === 'photo' ? 'Your confirmed photo entry' : 'Your food log' });
    calc.push(`${fig.eaten.count} entr${fig.eaten.count === 1 ? 'y' : 'ies'} logged on ${dateOf(e.at)}, with ${fig.eaten.protein} g protein. Calories stay hidden, as you chose.`);
    return { rec, calc, missing, research: research('protein', fin(e.protein) ? ['protein'] : []), back: 'food' };
  }
  const kcal = fin(e.kcal) ? `${n0(e.kcal)} kcal` : 'calories not known';
  rec.push({ text: `You logged ${what} (${e.meal || 'meal'}): ${kcal}${fin(e.protein) ? `, ${r0(e.protein)} g protein` : ''}.`, at: e.at, date: `${dateOf(e.at)}, ${timeOf(e.at)}`, source: e.source === 'photo' ? 'Your confirmed photo entry' : 'Your food log' });
  if (e.unknown?.length) missing.push(`No nutrition values for: ${e.unknown.join(', ')}. Counted as unknown, not as zero.`);
  const day = fig.eaten, t = fig.target;
  calc.push(`${day.count} entr${day.count === 1 ? 'y' : 'ies'} logged on ${dateOf(e.at)} add up to ${n0(day.kcal)} kcal${day.unknown ? ` (plus ${day.unknown} without calorie values)` : ''}.`);
  if (t?.kcal) {
    const left = fig.left, why = t.scheduled ? ' (a training day on your plan)' : t.completed ? ' (you finished a session that day)' : '';
    calc.push(`Your day's target is ${n0(t.kcal)} kcal${why}. ${n0(t.kcal)} − ${n0(day.kcal)} = ${left >= 0 ? `${n0(left)} kcal left` : `${n0(-left)} kcal over the target`}.`);
    if (t.estimated) missing.push('QK keeps no record of the target you had on that day, so this one is worked out for that date from your current settings.');
  } else missing.push('No calorie target yet: add your weight, height and age under Your targets, and QK can show what is left.');
  // 20 Dec 2026 (browser run): said whether or not there is a target; before, a day with no target hid it.
  if (!day.complete) missing.push('Some entries have no calorie values, so the day\'s total is only the known part.');
  return { rec, calc, missing, research: research('calories target', ['tdee', ...(fin(e.protein) ? ['protein'] : [])]), back: 'food' };
}

function setAnswer(S, s, now) {
  const rec = [], calc = [], missing = [];
  const what = s.reps ? `${s.reps} rep${s.reps === 1 ? '' : 's'}${fin(s.kg) && s.kg > 0 ? ` at ${s.kg} kg` : ''}` : s.secs ? `${s.secs} s` : s.mins ? `${s.mins} min` : 'a set';
  rec.push({ text: `${s.name || s.ex}: ${what}.`, at: s.at, date: `${dateOf(s.at)}, ${timeOf(s.at)}`, source: s.manual ? 'Logged by you' : s.auto || s.guided ? 'Counted by the camera, saved by you' : 'Your training log' });
  const same = (S.sessions || []).filter(x => x && x.ex === s.ex && x.at < s.at && fin(x.kg) && x.kg > 0).sort((a, b) => b.at - a.at);
  const prev = same[0];
  if (prev) {
    rec.push({ text: `The set before: ${prev.reps || 0} reps at ${prev.kg} kg.`, at: prev.at, date: dateOf(prev.at), source: 'Your training log' });
    if (fin(s.kg) && s.kg > 0) { const d = Math.round((s.kg - prev.kg) * 10) / 10; calc.push(`${s.kg} kg − ${prev.kg} kg = ${d === 0 ? 'the same load' : `${d > 0 ? '+' : ''}${d} kg`} since ${dateOf(prev.at)}.`); }
  } else missing.push('No earlier loaded set of this exercise on this phone, so there is nothing to compare with yet.');
  if (!(fin(s.kg) && s.kg > 0) && s.reps) missing.push('No load was recorded for this set.');
  return { rec, calc, missing, research: research(`${s.name || ''} progressive overload`, []), back: 'train' };
}

const labText = (m, r, u) => ` (${r.lo != null && r.hi != null ? `${show(m, u, r.lo)}–${show(m, u, r.hi)}` : r.hi != null ? `up to ${show(m, u, r.hi)}` : `${show(m, u, r.lo)} and above`} ${u})`;
function resultAnswer(S, e) {
  const rec = [], calc = [], missing = [];
  const m = marker(e.id);
  if (!validEntry(e)) return { rec, calc, missing: ['This saved result can\'t be read: check its number and unit against your report and edit it.'], research: [], back: 'bloods' };
  const v = shown(e), r = rangeFor(e, S.profile?.sex), a = assess(e, S.profile?.sex);
  rec.push({ text: `${m.name}: ${e.qualifier || ''}${v.value} ${v.unit}.`, at: e.at, date: dateOf(e.at), source: e.reviewed ? 'Reviewed by a clinician' : e.confirmed === false ? 'Not yet confirmed by you' : e.auto ? 'Read from your report by the app' : 'Confirmed by you' });
  if (r.source === 'lab') calc.push(`Your lab printed a range on the report. QK compares the number with that range only${labText(m, r, v.unit)}: ${a.text}`);
  else if (r.source === 'typical') { calc.push(`Your report's range was not saved, so the app compares it with a typical adult range: ${a.text}`); missing.push('Add the range printed on your report: your lab\'s own range is the one to use.'); }
  else missing.push('No range is saved for this result, so QK does not compare it with one.');
  calc.push('A single result is a measurement, not a diagnosis. Your doctor reads it with the rest of your history.');
  return { rec, calc, missing, research: research(m.name, [`blood:${m.id}`]).map(x => (x.id === `blood:${m.id}` ? { ...x, text: bloodLine(m, v.unit) } : x)), urgent: a.level === 'urgent' ? a.text : null, back: 'bloods' };
}

function checkinAnswer(S, e) {
  const rec = [], calc = [], missing = [];
  const parts = [fin(e.mood) ? `mood ${e.mood} of 5` : null, fin(e.focus) ? `focus ${e.focus} of 10` : null, fin(e.energy) ? `energy ${e.energy} of 3` : null].filter(Boolean);
  const at = e.at || dayDate(e.day);
  rec.push({ text: parts.length ? `You rated ${parts.join(', ')}.` : 'You opened a check-in but left the ratings empty.', at, date: dateOf(at), source: e.edited ? 'Your check-in (you edited it)' : 'Your check-in' });
  const prev = (S.moodLog || []).filter(x => x && x.day < e.day && fin(x.mood)).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  if (prev && fin(e.mood)) calc.push(`You rated mood ${prev.mood} on ${dateOf(prev.at || dayDate(prev.day))} and ${e.mood} on ${dateOf(at)}. These are your own ratings, not a measurement of your brain.`);
  else missing.push('No earlier check-in with a mood rating, so there is nothing to compare with yet.');
  return { rec, calc, missing, research: research('mood check-in', []), back: 'brain' };
}

/**
 * The answer about one item, from the records stored now. ctx: { uid, now, allowSensitive }.
 * Returns { status, kind, sections: { record, calc, research }, missing, automated, back, urgent? } where status is
 * 'ok' | 'other-account' | 'needs-permission' | 'gone' | 'bad-ref'.
 */
export function answer(S, ref, { uid = null, now = Date.now(), allowSensitive = false } = {}) {
  const base = { kind: ref?.kind || null, automated: AUTOMATED, sections: { record: [], calc: [], research: [] }, missing: [], back: null };
  if (!ref || !KINDS[ref.kind] || !ref.id) return { ...base, status: 'bad-ref' };
  if (ref.account !== accountKey(uid)) return { ...base, status: 'other-account', missing: [OTHER_ACCOUNT] };
  if (KINDS[ref.kind].sensitive && !allowSensitive) return { ...base, status: 'needs-permission', missing: [PERMISSION_TEXT] };
  const rec = ref.kind === 'meal' ? findMeal(S, ref.id) : ref.kind === 'exercise' ? findSet(S, ref.id) : ref.kind === 'result' ? findResult(S, ref.id) : findCheckin(S, ref.id);
  if (!rec) return { ...base, status: 'gone', missing: [`This ${KINDS[ref.kind].label} is no longer in your records (it may have been deleted), so there is nothing to answer from.`] };
  const a = ref.kind === 'meal' ? mealAnswer(S, rec, now) : ref.kind === 'exercise' ? setAnswer(S, rec, now) : ref.kind === 'result' ? resultAnswer(S, rec) : checkinAnswer(S, rec);
  const res = a.research.length ? a.research : [{ id: null, text: NO_EVIDENCE.en, source: null, strength: 'none' }];
  return { ...base, status: 'ok', sections: { record: a.rec, calc: a.calc, research: res }, missing: a.missing, back: a.back, ...(a.urgent ? { urgent: a.urgent } : {}) };
}

/** Every personal line must carry a date (§11: "each personal statement must trace to a permitted dated record"). */
export const traced = ans => (ans?.sections?.record || []).every(l => l && fin(l.at) && !!l.date && !!l.source);

/* ---------- Leaving and coming back to the same item ---------- */
/** The unsaved inputs on a screen, so returning from Ask Muhammad restores them exactly (pure over a list of fields). */
export function snapshotFields(fields = []) {
  const out = [];
  for (const f of fields) { if (!f?.key) continue; out.push({ key: f.key, value: f.checked != null && (f.type === 'checkbox' || f.type === 'radio') ? !!f.checked : String(f.value ?? '') }); }
  return out;
}
