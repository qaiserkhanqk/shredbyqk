import { visibleTests } from './fitnessage.js';
// "Your picture": how much of a person's data is linked to Shred, and the bloods loop (upload → act → retest → see the
// change). Pure functions over the app state S; no DOM, no storage, no clock unless passed `now`.
// The number counts sources, never health: "this shows how complete your picture is, not how healthy you are".
// There is deliberately no score out of 100 here (a health score would be a claim). Drawn by js/picture-ui.js.
import { reportDays, changesSinceLast, usableLog } from './bloods.js';

export const DAY = 864e5;
const WEEK = 7 * DAY;
/** A blood report older than this is "time to retest" in the loop (12 weeks; most people retest every 3–12 months). */
export const RETEST_DAYS = 84;

const lastAt = xs => xs.reduce((m, x) => (Number.isFinite(+x?.at) && +x.at > m ? +x.at : m), 0) || null;
const dayAt = k => { const [y, m, d] = String(k).split('-').map(Number); return y && m && d ? new Date(y, m - 1, d, 12).getTime() : null; };
const lastDayKey = obj => Object.keys(obj || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().pop() || null;

/** "today", "yesterday", "5 days ago", "3 weeks ago", "4 months ago", "over a year ago". */
export function ago(at, now = Date.now()) {
  const d = Math.max(0, Math.floor((now - at) / DAY));
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  if (d < 365) return `${Math.round(d / 30.4)} months ago`;
  return 'over a year ago';
}

/**
 * Every source, in the order shown. Each: id, title, friction (the cost of connecting, answered inline), staleDays
 * (older than this is "out of date"), where to go (screen id for data-go, plus an element to show there), and
 * last(S) → the time of the latest data, or null. relevant(S, o) → false hides the row and leaves it out of the count.
 */
export const SOURCES = Object.freeze([
  { id: 'health', title: o => o.platform === 'android' ? 'Health Connect' : 'Apple Health', friction: 'Free. About 1 minute.',
    staleDays: 7, go: 'progress', focus: '#healthCard',
    // Connected once the person has chosen what to share; "out of date" when it hasn't been read for a week.
    last: S => { const h = S.health || {}; return (h.granted?.length || Object.keys(h.asked || {}).length) ? (+h.at || Date.now()) : null; },
    appOnly: true },
  { id: 'sleep', title: () => 'Sleep', friction: 'Free. 20 seconds each morning, or from your watch.', staleDays: 14, go: 'today', focus: '#morningCheck|#readyCard', click: true,
    last: S => { const r = lastAt((S.readiness || []).filter(x => x.sleepQ || x.sleepH)); const k = lastDayKey(S.health?.data?.nights), t = lastDayKey(S.sleepLog?.nights); return Math.max(r || 0, k ? dayAt(k) : 0, t ? dayAt(t) : 0) || null; } },
  { id: 'bloods', title: () => 'Blood tests', friction: 'Free to add. About 2 minutes with your lab report.', staleDays: 365, go: 'bloods', focus: '#bdAdd',
    last: S => lastAt(usableLog(S.longevity?.bloods || [])) },
  { id: 'weight', title: () => 'Weight', friction: 'Free. 10 seconds on any scale.', staleDays: 14, go: 'food', focus: '#foodWeight',
    last: S => lastAt([...(S.food?.weights || []), ...(S.scans || []).filter(x => +x.weight > 0)]) },
  // "Strength test" row removed with the "Your checks" card (QK 2026-12-10); saved results stay in S.longevity.tests.
  { id: 'fitage', relevant: S => !S.prefs?.hideFitnessAge, title: () => 'Fitness age', friction: 'Free. About 3 minutes.', staleDays: 90, go: 'fitage',
    last: (S,o) => lastAt(visibleTests(S,o.now)) },
  { id: 'skin', title: () => 'Face scan', friction: 'Free. About 2 minutes, on this phone.', staleDays: 90, go: 'skincheck',
    last: S => lastAt((S.skinCheck?.checks || []).filter(c => c.lightOk !== false && c.quality !== 'poor')) }, // a failed-quality check is not a scan (19 Dec 2026)
  { id: 'hair', title: () => 'Hair', friction: 'Free. About 2 minutes.', staleDays: 90, go: 'hair',
    last: S => { const h = S.beauty?.hair || {}; return lastAt([...(h.counts || []), ...(h.pulls || []), ...(h.photos || [])]); } },
  { id: 'cycle', title: () => 'Cycle', friction: 'Free. Turn it on in Settings, about 1 minute.', staleDays: null,
    // Cycle data is encrypted in its own store, so only "tracking on or off" is known here.
    relevant: (S, o) => !!o.cycleOn || S.profile?.sex === 'female',
    go: o => (o.cycleOn ? 'cycle' : 'progress'), focus: o => (o.cycleOn ? null : '#profileCard'),
    last: (S, o) => (o.cycleOn ? o.now : null) },
  { id: 'joints', title: () => 'Joints diary', friction: 'Free. 30 seconds a day.', staleDays: 14, go: 'rehab', focus: '#jtCard',
    // Only for people who use the joints diary.
    relevant: S => Object.keys(S.joints?.diary || {}).length > 0 || (S.joints?.flares || []).length > 0,
    last: S => { const k = lastDayKey(S.joints?.diary); return k ? dayAt(k) : lastAt(S.joints?.flares || []); } },
]);

/**
 * One row per source: { id, title, state: 'on' | 'stale' | 'off' | 'app', last, ago, status, friction, go, focus, click }.
 * 'app' = can only be connected in the phone app (Apple Health on the website); shown, never counted.
 * opts: { now, platform: 'ios' | 'android' | null, cycleOn }.
 */
export function sources(S = {}, opts = {}) {
  const o = { now: Date.now(), platform: null, cycleOn: false, ...opts };
  return SOURCES.filter(s => !s.relevant || s.relevant(S, o)).map(s => {
    const at = s.last(S, o), go = typeof s.go === 'function' ? s.go(o) : s.go, focus = typeof s.focus === 'function' ? s.focus(o) : (s.focus || null);
    const state = s.appOnly && !o.platform ? 'app' : !at ? 'off' : s.staleDays && o.now - at > s.staleDays * DAY ? 'stale' : 'on';
    const when = at && s.id !== 'cycle' ? ago(at, o.now) : null;
    const status = state === 'app' ? 'Only in the Shred app on iPhone.'
      : state === 'off' ? 'Not yet.'
      : state === 'stale' ? `Out of date. Updated ${when}.`
      : s.id === 'cycle' ? 'Connected. Tracking is on.' : `Connected. Updated ${when}.`;
    return { id: s.id, title: s.title(o), state, last: at || null, ago: when, status, friction: s.friction, go, focus, click: !!s.click };
  });
}

/** The big honest number: connected (up to date or out of date) of the sources that apply. */
export function picture(S = {}, opts = {}) {
  const rows = sources(S, opts), counted = rows.filter(r => r.state !== 'app');
  const on = counted.filter(r => r.state === 'on').length, stale = counted.filter(r => r.state === 'stale').length;
  return { connected: on + stale, total: counted.length, upToDate: on, stale, rows, next: counted.find(r => r.state === 'off') || counted.find(r => r.state === 'stale') || null };
}

export const LOOP = Object.freeze(['Upload', 'Act', 'Retest', 'See the change']);

/**
 * Where the person is in the bloods loop. step: 0 upload, 1 act, 2 retest, 3 see the change.
 * done: which steps are behind them. reports: how many report days. dueAt: when a retest makes sense.
 */
export function bloodLoop(log = [], sex, now = Date.now()) {
  log = usableLog(log);
  const days = reportDays(log), last = lastAt(log);
  if (!days.length || !last) return { step: 0, done: [false, false, false, false], reports: 0, lastAt: null, dueAt: null, changed: 0 };
  const dueAt = last + RETEST_DAYS * DAY, due = now >= dueAt, ch = days.length > 1 ? changesSinceLast(log, sex) : null;
  const changed = ch ? ch.items.filter(i => i.dir !== 'same').length : 0;
  if (days.length === 1) return due ? { step: 2, done: [true, true, false, false], reports: 1, lastAt: last, dueAt, changed: 0 }
    : { step: 1, done: [true, false, false, false], reports: 1, lastAt: last, dueAt, changed: 0 };
  // Two or more reports: the change is there to see; once the newest is old enough, the loop comes round to a retest.
  return due ? { step: 2, done: [true, true, false, true], reports: days.length, lastAt: last, dueAt, changed }
    : { step: 3, done: [true, true, true, false], reports: days.length, lastAt: last, dueAt, changed };
}

/** One plain sentence for where the person is in the loop. */
export function loopLine(l, now = Date.now()) {
  if (l.step === 0) return 'Upload a lab report to start. Shred reads it on your phone.';
  if (l.step === 1) { const w = Math.max(1, Math.round((l.dueAt - now) / WEEK)); return `Keep up your training, food and sleep. Talk to your doctor about anything outside the range. A retest makes sense in about ${w} week${w === 1 ? '' : 's'}.`; }
  if (l.step === 2) return `Your last report was ${ago(l.lastAt, now)}. Time to retest, if your doctor agrees, then upload it here.`;
  return l.changed ? `${l.changed} result${l.changed === 1 ? '' : 's'} moved since your last report. See what changed below.` : 'Your results held steady since your last report. See them below.';
}
