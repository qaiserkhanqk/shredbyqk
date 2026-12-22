// Mind: "Your week" in plain words, and the mood history a person can read back. 22 Dec 2026 (five-star, Mind).
// The daily check-in (js/mood.js) already draws a 7 and 30 day chart. It could not show an earlier week, and a note
// written on an earlier day could never be read again. This reads the same log (S.moodLog) and adds nothing to it.
// Rules kept:
//   · A mood check-in is the person's own report, so the week is described, never judged: no "good week", no score,
//     no average, no advice. The wording test in tests/mind-week.test.mjs holds this.
//   · Nothing here changes a mood value, so the low-mood care card and what a coach can see (js/mood.js careDue,
//     forSync) are untouched. removeNote() takes the words off one day and leaves the face as it was.
//   · Everything stays on the phone. The export is a file the person saves themselves.
// Weeks run Monday to Sunday, as elsewhere in the app (js/rehab-adherence.js, the "this week" lines). Pure.
import { MOODS, ENERGY, dayKey } from './mood.js';
import { nightDone } from './mind-winddown.js';

const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const noon = day => new Date(`${day}T12:00:00`);
const okMood = m => Number.isInteger(m) && m >= 1 && m <= 5;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayLabel = day => { const d = noon(day); return `${WEEKDAY[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTH[d.getMonth()]}`; };

/** The Monday of the week `offset` weeks before the one holding `now` (0 = this week), as a day key. */
export function weekStart(now = Date.now(), offset = 0) {
  const d = new Date(now); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * offset);
  return key(d);
}
const addDays = (day, n) => { const d = noon(day); d.setDate(d.getDate() + n); return key(d); };

/** How many weeks back the log reaches (0 when it is empty or only this week has entries). */
export function oldestOffset(log, now = Date.now()) {
  const first = (log || []).filter(e => okMood(e.mood)).map(e => e.day).sort()[0]; if (!first) return 0;
  const a = noon(weekStart(now, 0)), b = noon(weekStart(noon(first).getTime(), 0));
  return Math.max(0, Math.round((a - b) / (7 * 864e5)));
}

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const list = xs => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;

/**
 * One week. { offset, from, to, label, current, days: [{ day, label, letter, future, mood, word, face, energy,
 * energyWord, note }], logged, also: { calm, notes, goodThings, wind }, lines: [plain sentences] }.
 * `also` counts other Mind practices in the same seven days: finished breathing sessions (js/calm.js marks a stopped
 * timer `aborted`, and those are left out), journal notes, days with "three good things", and wind-down nights.
 */
export function week(S, offset = 0, now = Date.now()) {
  const from = weekStart(now, offset), to = addDays(from, 6), today = dayKey(now), current = offset === 0;
  const by = new Map((S?.moodLog || []).filter(e => okMood(e.mood)).map(e => [e.day, e]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(from, i), e = by.get(day), d = noon(day);
    return { day, label: dayLabel(day), letter: WEEKDAY[d.getDay()][0], name: WEEKDAY[d.getDay()], future: day > today,
      mood: e?.mood ?? null, word: e ? MOODS[e.mood - 1].word : null, face: e ? MOODS[e.mood - 1].face : null,
      energy: e?.energy ?? null, energyWord: e?.energy ? ENERGY[e.energy - 1].word : null, note: e?.note || '' };
  });
  const got = days.filter(d => d.mood != null), inWeek = t => { const k = dayKey(t); return k >= from && k <= to; };
  const also = {
    calm: (S?.calm || []).filter(c => !c.aborted && Number.isFinite(c.at) && inWeek(c.at)).length,
    notes: (S?.reflect?.notes || []).filter(n => Number.isFinite(n.at) && inWeek(n.at)).length,
    goodThings: (S?.reflect?.gratitude || []).filter(g => g.day >= from && g.day <= to).length,
    wind: Object.entries(S?.mindPlus?.wind?.nights || {}).filter(([k, v]) => k >= from && k <= to && nightDone(v)).length,
  };
  const lines = [];
  if (!got.length) lines.push(current ? 'No check-ins yet this week. One tap on a face is enough, any day.' : 'No check-ins that week.');
  else {
    lines.push(current ? `${plural(got.length, 'check-in')} so far this week.` : `${got.length} of 7 days checked in.`);
    if (got.length === 1) lines.push(`${got[0].word} on ${got[0].name}.`);
    else {
      const count = new Map(); for (const d of got) count.set(d.mood, (count.get(d.mood) || 0) + 1);
      const top = Math.max(...count.values()), modes = [...count].filter(([, n]) => n === top).map(([m]) => m).sort((a, b) => a - b);
      if (top > 1 && modes.length <= 2) lines.push(`Most often: ${list(modes.map(m => MOODS[m - 1].word))} (${plural(top, 'day')}${modes.length > 1 ? ' each' : ''}).`);
      const lo = got.reduce((a, d) => (d.mood < a.mood ? d : a)), hi = got.reduce((a, d) => (d.mood > a.mood ? d : a));
      lines.push(lo.mood === hi.mood ? `${lo.word} each time.` : `From ${lo.word} (${lo.name.slice(0, 3)}) to ${hi.word} (${hi.name.slice(0, 3)}).`);
    }
  }
  const extra = [also.calm && plural(also.calm, 'breathing session'), also.notes && plural(also.notes, 'journal note'),
    also.goodThings && `three good things on ${plural(also.goodThings, 'day')}`, also.wind && `a wind-down on ${plural(also.wind, 'night')}`].filter(Boolean);
  if (extra.length) lines.push(`Also ${current ? 'this' : 'that'} week: ${list(extra)}.`);
  const a = noon(from), b = noon(to);
  const label = `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ' ' + MONTH[a.getMonth()]} to ${b.getDate()} ${MONTH[b.getMonth()]}${b.getFullYear() === new Date(now).getFullYear() ? '' : ' ' + b.getFullYear()}`;
  return { offset, from, to, label: current ? `This week · ${label}` : offset === 1 ? `Last week · ${label}` : label, current, days, logged: got.length, also, lines };
}

/** Take the words off one day. The face, the energy and everything the mood rules read stay exactly as they were.
 *  Returns a new list; an unknown day or a day with no note returns the same entries. */
export function removeNote(log, day) {
  return (log || []).map(e => { if (e.day !== day || !e.note) return e; const { note, ...rest } = e; return rest; });
}

/* ---------- The person's own copy ---------- */
// A cell that starts with = + - or @ would be run as a formula by a spreadsheet: it gets a leading apostrophe.
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const entries = S => (S?.moodLog || []).filter(e => okMood(e.mood)).sort((a, b) => (a.day < b.day ? -1 : 1));

/** Every check-in as CSV, oldest first: date, mood 1–5, the word, energy, note. */
export function exportCsv(S) {
  const rows = entries(S).map(e => [e.day, e.mood, MOODS[e.mood - 1].word, e.energy ? ENERGY[e.energy - 1].word : '', e.note || '']);
  return [['date', 'mood (1 very low to 5 great)', 'mood', 'energy', 'note'], ...rows].map(r => r.map(cell).join(',')).join('\n') + '\n';
}
/** The same as readable text, newest first. Says what it is and what it is not. */
export function exportText(S, now = Date.now()) {
  const es = entries(S).reverse();
  const head = ['My mood check-ins', `Saved from Shred on ${dayLabel(dayKey(now))} ${new Date(now).getFullYear()}. ${plural(es.length, 'day')}.`,
    'These are my own one-tap answers, not a test result or an assessment.', ''];
  return [...head, ...es.map(e => `${dayLabel(e.day)} ${noon(e.day).getFullYear()}: ${MOODS[e.mood - 1].word}${e.energy ? `, energy ${ENERGY[e.energy - 1].word.toLowerCase()}` : ''}${e.note ? `\n  ${e.note}` : ''}`)].join('\n') + '\n';
}
export const exportName = (ext, now = Date.now()) => `mood-log-${dayKey(now)}.${ext}`;
