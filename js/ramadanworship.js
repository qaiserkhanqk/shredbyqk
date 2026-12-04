// The worship side of Ramadan: a Quran khatam planner, the Ramadan day count and duas for the faith card on Home,
// a private daily check-in, and when to train around iftar and taraweeh.
// Pure module: no DOM, no storage, no clock unless one is passed in. Run: node tests/ramadanworship.test.mjs
//
// Sources
// - Pages and juz: the 604-page Madani mushaf, from the Tanzil data bundled in data/quran/ (data/quran/pages.json,
//   built by tools/build-quran-pages.mjs). Nothing here retypes Quran text.
// - Iftar dua: Sunan Abi Dawud 2357, narrated by Ibn 'Umar (graded hasan by al-Albani).
// - Laylat al-Qadr dua: Jami' at-Tirmidhi 3513, narrated by 'A'ishah (at-Tirmidhi: hasan sahih). Also Ibn Majah 3850.
// - Eid greeting: the Companions said "Taqabbal Allahu minna wa minkum" to each other on Eid, reported by Jubayr ibn
//   Nufayr; Ibn Hajar graded the chain hasan in Fath al-Bari (Book of the Two Eids).
// No rulings: nothing here says who should fast, what breaks a fast, or what anyone owes. No streaks, no scores.
import { fmtTime } from './prayer.js';

export const TOTAL_PAGES = 604;
export const RAMADAN_DAYS = 30;           // the count assumes 30; the month ends with the moon sighting (29 or 30)
const DAY = 864e5, MIN = 60e3;
const pad = n => String(n).padStart(2, '0');

/** Local calendar day as 'YYYY-MM-DD'. */
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** Whole days from one day key to another (local days, so a clock change does not shift it). */
export const daysBetween = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => +x - (i === 1))) - Date.UTC(...a.split('-').map((x, i) => +x - (i === 1)))) / DAY);

/* ---------- 1. Khatam planner ---------- */
export const PLAN_DAYS = [10, 15, 20, 30, 40, 60];
/** A new plan: finish the Quran in `days` days, starting today. marks: { dayKey: last page finished by the end of that day }. */
export const newPlan = ({ days = 30, now = Date.now() } = {}) => ({ days: Math.max(1, Math.round(days)), start: dayKey(now), marks: {} });

/** Last page finished before `key` (0 if none). */
export function reachedBefore(plan, key) {
  let p = 0;
  for (const [k, v] of Object.entries(plan?.marks || {})) if (k < key) p = Math.max(p, v);
  return p;
}
/** Last page finished so far, today included. */
export const reached = plan => Math.max(0, ...Object.values(plan?.marks || {}));

/**
 * Today's portion. The pages still to read are spread evenly over the days left, so a quiet day just makes
 * the next few a little longer. Never more than what is left; the last day takes the rest.
 * @returns {{ finished: boolean, day, of, daysLeft, from, to, pages, readToday, doneToday, next }}
 *   day: 1-based day of the plan; next: the first unread page (null when finished)
 */
export function todayPortion(plan, now = Date.now()) {
  const key = dayKey(now), before = Math.min(TOTAL_PAGES, reachedBefore(plan, key)), upto = Math.max(before, plan.marks?.[key] || 0);
  const idx = Math.max(0, daysBetween(plan.start, key)), day = idx + 1;
  if (before >= TOTAL_PAGES) return { finished: true, day, of: plan.days, daysLeft: 0, from: null, to: null, pages: 0, readToday: 0, doneToday: true, next: null };
  // After the last planned day, keep the plan's own pace for what is left (no catching up in one go).
  const daysLeft = Math.max(1, plan.days - idx), left = TOTAL_PAGES - before;
  const count = idx >= plan.days ? Math.min(left, Math.ceil(TOTAL_PAGES / plan.days)) : daysLeft === 1 ? left : Math.max(1, Math.round(left / daysLeft));
  const from = before + 1, to = Math.min(TOTAL_PAGES, before + count);
  return { finished: upto >= TOTAL_PAGES, day, of: plan.days, daysLeft, from, to, pages: to - from + 1, readToday: upto - before, doneToday: upto >= to, next: upto >= TOTAL_PAGES ? null : upto + 1 };
}

/** Record that the reader has finished up to `page` today (never moves backwards). Returns a new plan. */
export function markRead(plan, page, now = Date.now()) {
  const key = dayKey(now), p = Math.max(0, Math.min(TOTAL_PAGES, Math.round(page)));
  return { ...plan, marks: { ...plan.marks, [key]: Math.max(plan.marks?.[key] || 0, reachedBefore(plan, key), p) } };
}
/** Undo today's marks back to `page` (e.g. a tick tapped by mistake). Earlier days are kept. */
export function unmarkTo(plan, page, now = Date.now()) {
  const key = dayKey(now), marks = { ...plan.marks }, floor = reachedBefore(plan, key);
  if (page <= floor) delete marks[key]; else marks[key] = page;
  return { ...plan, marks };
}

export const AFTER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const AFTER_NAME = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
/** Split pages from..to into up to five pieces, one after each prayer; earlier prayers take any extra page. Empty pieces are left out. */
export function splitAroundPrayers(from, to) {
  const n = to - from + 1; if (!(n > 0)) return [];
  const base = Math.floor(n / 5), extra = n % 5, out = [];
  let p = from;
  AFTER.forEach((k, i) => { const c = base + (i < extra ? 1 : 0); if (c) { out.push({ after: k, label: `After ${AFTER_NAME[k]}`, from: p, to: p + c - 1 }); p += c; } });
  return out;
}

/** Where a page starts, from data/quran/pages.json: { s, a }. */
export const pageStart = (table, page) => { const e = table?.pages?.[page - 1]; return e ? { s: e[0], a: e[1] } : null; };
/** Juz (1–30) that a page belongs to. */
export function juzOf(table, page) { let j = 1; (table?.juz || []).forEach((p, i) => { if (page >= p) j = i + 1; }); return j; }
/** "Juz 12" or "Juz 12–13" for a range of pages. */
export const juzLabel = (table, from, to) => { const a = juzOf(table, from), b = juzOf(table, to); return a === b ? `Juz ${a}` : `Juz ${a}–${b}`; };
/** The page a reading position (surah, ayah) is on, or null. */
export function pageOf(table, s, a) {
  const P = table?.pages || []; let lo = 0, hi = P.length - 1, ans = null;
  while (lo <= hi) { const m = (lo + hi) >> 1, [ps, pa] = P[m]; if (ps < s || (ps === s && pa <= a)) { ans = m + 1; lo = m + 1; } else hi = m - 1; }
  return ans;
}

/** One calm line about the plan. Never mentions missed days. */
export function planLine(portion) {
  if (portion.finished) return 'You have read the whole Quran. Alhamdulillah.';
  if (portion.doneToday) return `Today's portion is read. ${portion.daysLeft > 1 ? `${portion.daysLeft - 1} more day${portion.daysLeft > 2 ? 's' : ''} in the plan.` : ''}`.trim();
  const of = portion.day > portion.of ? 'at your own pace' : `day ${portion.day} of ${portion.of}`;
  return `Pages ${portion.from}–${portion.to} today (${portion.pages} page${portion.pages > 1 ? 's' : ''}), ${of}. What is left is spread evenly over the days ahead.`;
}

/* ---------- 2. Ramadan day count and duas ---------- */
/** The first day of Ramadan mode as a day key. Older profiles only kept `until` (30 days after switching on). */
export const ramadanStart = r => dayKey(r.start ?? r.until - RAMADAN_DAYS * DAY);
/** { day, left, lastTen, label } for the day of Ramadan on `now`; afterMaghrib counts the coming night. */
export function ramadanDay(r, now = Date.now(), { afterMaghrib = false } = {}) {
  const day = Math.max(1, Math.min(RAMADAN_DAYS, daysBetween(ramadanStart(r), dayKey(now)) + 1)), left = RAMADAN_DAYS - day;
  const label = day <= 28 ? `Day ${day} of Ramadan · ${left} days left` : day === 29 ? 'Day 29 of Ramadan · Eid comes with the new moon' : 'Day 30 of Ramadan';
  // The Islamic night comes before its day: the night of the 21st begins at Maghrib on the 20th.
  return { day, left, lastTen: day >= 21 || (day === 20 && afterMaghrib), label };
}
/** Eid greeting for three days after Ramadan mode ends, if it ran for most of the month (not switched off early). */
export function eidOn(r, now = Date.now()) {
  if (!r?.until || now < r.until || now >= r.until + 3 * DAY) return false;
  return daysBetween(ramadanStart(r), dayKey(r.until)) >= 28;
}

export const DUAS = Object.freeze({
  iftar: Object.freeze({
    id: 'iftar', when: 'At iftar',
    ar: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الأَجْرُ إِنْ شَاءَ اللَّهُ',
    tr: 'Dhahaba al-zama\'u wabtallat al-\'uruqu wa thabata al-ajru in sha\' Allah',
    en: 'The thirst has gone, the veins are moistened, and the reward is confirmed, if Allah wills.',
    source: 'Sunan Abi Dawud 2357, from Ibn \'Umar. Graded hasan by al-Albani.',
  }),
  qadr: Object.freeze({
    id: 'qadr', when: 'The last ten nights',
    ar: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
    tr: 'Allahumma innaka \'afuwwun tuhibbu al-\'afwa fa\'fu \'anni',
    en: 'O Allah, You are Pardoning and You love to pardon, so pardon me.',
    source: 'Jami\' at-Tirmidhi 3513, from \'A\'ishah, who asked what to say if she knew which night was Laylat al-Qadr. At-Tirmidhi: hasan sahih.',
  }),
  eid: Object.freeze({
    id: 'eid', when: 'Eid Mubarak',
    ar: 'تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ',
    tr: 'Taqabbal Allahu minna wa minkum',
    en: 'May Allah accept from us and from you.',
    source: 'What the Companions said to each other on Eid, reported by Jubayr ibn Nufayr. Ibn Hajar graded the chain hasan (Fath al-Bari).',
  }),
});

/**
 * Which dua the card shows now. The iftar dua from 30 minutes before Maghrib to an hour after it
 * (without prayer times: 5–8 pm); otherwise the Laylat al-Qadr dua in the last ten nights; otherwise none.
 */
export function duaNow(day, now = Date.now(), maghrib = null) {
  const t = +now, m = maghrib ? +maghrib : null;
  const nearIftar = m ? t >= m - 30 * MIN && t <= m + 60 * MIN : (h => h >= 17 && h < 20)(new Date(t).getHours());
  if (nearIftar) return DUAS.iftar;
  if (day.lastTen) return DUAS.qadr;
  return null;
}

/* ---------- 3. Private daily check-in ---------- */
export const CHECKS = Object.freeze([
  { id: 'fasted', label: 'Fasted' },
  { id: 'fajr', label: 'Fajr' }, { id: 'dhuhr', label: 'Dhuhr' }, { id: 'asr', label: 'Asr' }, { id: 'maghrib', label: 'Maghrib' }, { id: 'isha', label: 'Isha' },
  { id: 'quran', label: 'Quran portion' }, { id: 'taraweeh', label: 'Taraweeh' }, { id: 'charity', label: 'One act of charity' },
]);
/** Toggle one item for a day. log: { dayKey: { id: true } }. Returns a new log; days older than 60 are dropped. */
export function toggleCheck(log = {}, id, now = Date.now()) {
  if (!CHECKS.some(c => c.id === id)) return log;
  const key = dayKey(now), day = { ...(log[key] || {}) };
  if (day[id]) delete day[id]; else day[id] = true;
  const out = {};
  for (const [k, v] of Object.entries({ ...log, [key]: day })) if (daysBetween(k, key) <= 60 && Object.keys(v).length) out[k] = v;
  return out;
}
/** One gentle line for today. Only counts today: no streaks, nothing carried over. */
export function checkLine(day = {}) {
  const n = CHECKS.filter(c => day[c.id]).length;
  return n ? `${n} ticked today. May Allah accept it from you.` : 'Tick what you did today, and skip what does not apply to you. Only you see this.';
}

/* ---------- 4. Training around iftar and taraweeh ---------- */
/**
 * When to train on a Ramadan day. An hour after Maghrib for iftar, then until Isha (when taraweeh starts).
 * If that leaves 40 minutes or more, suggest it; otherwise (or as well) a light session after taraweeh.
 * @param t { maghrib: Date, isha: Date }  @param o { settleMin = 60, taraweehMin = 60 }
 * @returns { kind: 'iftar'|'taraweeh', from: Date, to: Date|null, line }
 */
export function trainingWindow(t, { settleMin = 60, taraweehMin = 60 } = {}) {
  if (!t?.maghrib || !t?.isha) return null;
  const from = new Date(+t.maghrib + settleMin * MIN), to = new Date(+t.isha - 5 * MIN), after = new Date(+t.isha + taraweehMin * MIN);
  if (to - from >= 40 * MIN) return { kind: 'iftar', from, to, line: `Best time to train today: ${fmtTime(from)} to ${fmtTime(to)}, an hour after iftar and before Isha and taraweeh. Or a light session after taraweeh, from about ${fmtTime(after)}.` };
  return { kind: 'taraweeh', from: after, to: null, line: `Isha comes soon after iftar today, so train after taraweeh, from about ${fmtTime(after)}. Keep it light and short.` };
}
