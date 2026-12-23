// Hair shedding: what her own log held 2 to 4 months before it started (build 2, item 10; 23 Dec 2026). Pure.
// Why look back: in the commonest kind of diffuse shedding the trigger comes first and the hair falls later, about
// 3 months later in the review the hair screen already cites (Malkud 2015, PMID 26500992: illness with fever,
// childbirth, surgery, crash dieting, low iron, thyroid problems, some medicines). The exact window of 60 to 120
// days before is our choice [J]: it is "2 to 4 months" in whole days.
// What this does: lists what is IN her records for that window, and says what her records do not cover.
// What it never does: name a cause, name a condition, or read a photo. Every line ends at "tell your doctor".
// Nothing is stored here; the screen keeps only the month she picked and the boxes she ticked, inside her hair record.
const DAY = 864e5;
export const WINDOW = Object.freeze({ farDays: 120, nearDays: 60 });
export const SOURCE = 'Malkud 2015, review of telogen effluvium (PMID 26500992).';
export const INTRO = 'Hair often sheds 2 to 4 months after something stressed the body. So the app looks at that window in your own log.';
export const NOT_A_CAUSE = 'These are things to tell a doctor. The app cannot say what caused your shedding.';
// Things a log rarely holds, so she is asked. Wording is hers to tick; each maps to nothing but a line for the doctor.
export const EVENTS = Object.freeze([
  { id: 'fever', label: 'An illness with a high fever' },
  { id: 'birth', label: 'Gave birth' },
  { id: 'surgery', label: 'Surgery or a hospital stay' },
  { id: 'diet', label: 'A strict diet or fast weight loss' },
  { id: 'medicine', label: 'Started or stopped a medicine or the pill' },
  { id: 'shock', label: 'A bereavement or other heavy stress' },
].map(Object.freeze));
const BLOODS = Object.freeze(['ferritin', 'hb', 'tsh', 'vitd', 'zinc', 'b12']);
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const words = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** 'YYYY-MM' -> the first day of that month, local noon; null if not a month in the last 3 years. */
export function onsetOf(month, now = Date.now()) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || '')); if (!m || +m[2] < 1 || +m[2] > 12) return null;
  const t = new Date(+m[1], +m[2] - 1, 1, 12).getTime(); return t <= now && now - t <= 3 * 365 * DAY ? t : null;
}
/** A first guess from her comb counts: the first week her count reached 1.5 times the average of her first three [J, the hair screen's own rule]. */
export function onsetFromCounts(counts = []) {
  const xs = [...counts].filter(c => c && Number.isFinite(c.n) && Number.isFinite(c.at)).sort((a, b) => a.at - b.at); if (xs.length < 5) return null;
  const base = xs.slice(0, 3).reduce((a, c) => a + c.n, 0) / 3; if (!(base > 0)) return null;
  const hit = xs.slice(3).find(c => c.n >= 1.5 * base); return hit ? hit.at : null;
}
/**
 * @param onsetAt  when the extra shedding started (ms)
 * @param src { logStart: ms of her first record of any kind, weekKey(t), foodWeeks?, wellWeeks?, stressWeeks? (maps weekKey -> true|false),
 *              bloods?: [{ id, name, value, date(ms), where: 'below'|'above'|'within'|null }], illSamples?: [ms], ticks?: [event ids] }
 * @returns { from, to, fromWords, toWords, found: [{ id, text }], notCovered: [text], covered: boolean, none: boolean }
 */
export function lookBack(onsetAt, src = {}) {
  if (!Number.isFinite(onsetAt)) return null;
  const from = onsetAt - WINDOW.farDays * DAY, to = onsetAt - WINDOW.nearDays * DAY, inWin = t => t >= from && t <= to;
  const found = [], notCovered = [], wk = src.weekKey || key;
  const weeks = []; for (let t = from; t <= to; t += 7 * DAY) weeks.push(wk(t));
  const scan = (map, id, some, label) => { if (!map) return notCovered.push(label);
    const known = weeks.filter(w => map[w] != null), yes = known.filter(w => map[w]);
    if (known.length < 3) notCovered.push(label); else if (yes.length) found.push({ id, text: some(yes.length, known.length) }); };
  scan(src.foodWeeks, 'food', (n, k) => `Eating well below your targets in ${n} of ${k} logged weeks.`, 'Food: fewer than 3 logged weeks in that window.');
  scan(src.wellWeeks, 'sleepStress', (n, k) => `Poor sleep or high stress in ${n} of ${k} weeks of check-ins.`, 'Sleep and stress: fewer than 3 weeks of check-ins in that window.');
  scan(src.stressWeeks, 'bodyStress', (n, k) => `High Body stress in ${n} of ${k} scored weeks.`, 'Body stress: fewer than 3 scored weeks in that window.');
  // Blood results a little wider than the window (30 days either side): a store such as iron moves slowly [J].
  const near = (src.bloods || []).filter(b => BLOODS.includes(b.id) && b.date >= from - 30 * DAY && b.date <= to + 30 * DAY);
  for (const b of near) if (b.where === 'below' || b.where === 'above') found.push({ id: `blood:${b.id}`, text: `${b.name} ${b.value} on ${words(b.date)}: ${b.where} your lab's range.` });
  if (!near.length) notCovered.push('Blood results: none saved near that window.');
  for (const t of src.illSamples || []) if (inWin(t)) found.push({ id: 'ill', text: `You said you were unwell near your blood sample of ${words(t)}.` });
  for (const e of EVENTS) if ((src.ticks || []).includes(e.id)) found.push({ id: `tick:${e.id}`, text: `${e.label} (you ticked this).` });
  const covered = Number.isFinite(src.logStart) && src.logStart <= to;
  return { from, to, fromWords: words(from), toWords: words(to), found, notCovered, covered, none: !found.length,
    logNote: covered ? '' : Number.isFinite(src.logStart) ? `Your log starts on ${words(src.logStart)}, after this window. So the app has little to look at.` : 'Your log holds nothing from this window.' };
}
/** The few lines to show a doctor, as plain text. */
export function doctorText(r, onsetAt) {
  if (!r) return '';
  return [`Extra hair shedding since about ${new Date(onsetAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}.`, `In the 2 to 4 months before (${r.fromWords} to ${r.toWords}):`,
    ...(r.found.length ? r.found.map(f => `- ${f.text}`) : ['- Nothing unusual in my app records.'])].join('\n');
}
