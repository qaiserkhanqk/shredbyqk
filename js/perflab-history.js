// Performance Lab: an athlete's own results over time (five-star build-out, 22 Dec 2026; docs/roadmap/perflab.md).
//
// Reads what the Athlete Combine already stores (S.combine.history / results / checks, S.trials) and answers, per test:
//   - what was measured on which day (one row per test day);
//   - the personal best;
//   - the change since the last test day, and whether that change is bigger than the test's own noise;
//   - how much this athlete's results differ when they test more than once on the same day ("your spread");
//   - when a re-test is worth doing;
//   - left against right, with which leg is lower and how that has moved;
//   - how many recordings were not read, and why.
// Nothing here scores anybody: no band, norm or limiter is worked out in this file (js/combine/combine.js owns those,
// with its under-16 rule). No existing formula, band or threshold is changed.
//
// Lines in this file and where they come from:
//   RETEST (28 and 42 days)   the Performance Lab's own retest rule, js/perflab-rules.js ([J] there). Not a new number.
//   "bigger than the noise"   the principle is Hopkins WG, "Measures of reliability in sports medicine and science",
//                             Sports Med 2000;30(1):1-15 (PMID 10907753): a change inside the test's own trial-to-trial error cannot
//                             be told apart from noise. HOW the noise is estimated here is [J] (our judgement):
//                             the larger of (a) the athlete's own same-day spread and (b) the two readings' camera
//                             timing limits added together. It is deliberately the cautious choice.
//   MIN_REPEAT_DAYS = 1 [J]   one day with two or more readings is enough to show a spread, said as "from 1 day".
//   STREAK_HINT = 2 [J]       two unread recordings in a row bring up one filming fix.
// Phone-camera numbers are estimates. Nothing here has been checked against lab equipment.
// Pure: no DOM, no storage, no clock reads (the caller passes `now`). Tests: tests/perflab-history.test.mjs.
import { TESTS, valueOf } from './combine/combine.js';
import { asymmetryPct } from './combine/tests.js';
import { RETEST } from './perflab-rules.js';
import { groupTrials } from './trials.js';

export const DAY_MS = 86400000;
export const MIN_REPEAT_DAYS = 1; // [J]
export const STREAK_HINT = 2;     // [J]
export const CAMERA_LINE = 'Phone-camera readings are estimates. They have not been checked against lab equipment.';
// Said wherever a joint angle is shown (build 2, 23 Dec 2026). One phone camera reads a flat picture of a body that
// moves in three directions. Studies of single-camera knee angles in fast movements report errors of 15 to 25 degrees
// (Yue 2026, PMID 42976294, as recorded in docs/audit/2026-12-22). The app's own readings have not been compared
// with lab equipment, so the line makes no claim about size of error for this app. No "accurate", no "validated".
export const ANGLE_LINE = 'Angles from one phone camera are rough estimates. They have not been checked against lab equipment and can be many degrees out.';

const fin = Number.isFinite;
const pad = n => String(n).padStart(2, '0');
/** Local calendar day, 'YYYY-MM-DD'. */
export const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round = (v, dp = 1) => (fin(v) ? Math.round(v * 10 ** dp) / 10 ** dp : null);
/** Decimal places a test is shown with (the same as the Combine screen: RSI 2, everything else 1). */
// 5-0-5 times differ in hundredths of a second, so one decimal place would hide every change (and print a noise of "0.0 s").
export const dpFor = id => (id === 'hops' || id === 's505' ? 2 : 1);
export const unitFor = id => TESTS[id]?.unit || '';
/** A value with its unit, as the Combine screen writes it. */
export function fmtValue(id, v) {
  if (!fin(v)) return '–';
  const n = Number.isInteger(v) ? String(v) : v.toFixed(dpFor(id));
  return `${n} ${unitFor(id)}`.trim();
}
/** Is a better than b for this test? */
export const better = (id, a, b) => (TESTS[id]?.higher ? a > b : a < b);
/** Where a stored reading came from: lab equipment, typed in, or the camera. */
export const sourceOf = (id, h) => (h?.lab ? 'lab' : TESTS[id]?.kind === 'manual' ? 'typed' : TESTS[id]?.kind === 'lab' ? 'lab' : 'camera');

/** Extra fields kept with a new history row from 22 Dec 2026: both legs for a left/right test, and the camera's frame
 *  rate and timing limit (in the test's own unit) when the analysis gave them. Older rows simply lack them. */
export function historyExtra(res, meta = null) {
  const out = {};
  if (res && fin(res.L) && fin(res.R) && res.L > 0 && res.R > 0) { out.L = res.L; out.R = res.R; }
  if (meta && fin(meta.p) && meta.p > 0) out.p = meta.p;
  if (meta && fin(meta.fps) && meta.fps > 0) out.fps = Math.round(meta.fps);
  return out;
}

export const sourceWord = s => (s === 'lab' ? 'lab equipment' : s === 'typed' ? 'typed in' : 'camera');
/** Every stored reading of one test, oldest first. Nonsense rows are dropped, never guessed. */
export function seriesFor(c, id) {
  if (!TESTS[id]) return [];
  const out = [];
  for (const h of c?.history?.[id] || []) {
    if (!h || !fin(h.v) || !fin(h.at) || h.at <= 0) continue;
    if (out.some(x => x.at === h.at && x.v === h.v)) continue;
    out.push({ at: h.at, v: h.v, day: dayKey(h.at), source: sourceOf(id, h),
      ...(fin(h.L) && fin(h.R) ? { L: h.L, R: h.R } : {}), ...(fin(h.p) && h.p > 0 ? { p: h.p } : {}), ...(fin(h.fps) && h.fps > 0 ? { fps: h.fps } : {}) });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** One row per test day. The day's value is the best reading (the usual "best of the attempts"), except for the
 *  left/right gap, where picking the smallest gap would flatter: there it is the last reading of the day. */
export function sessions(id, series) {
  const days = new Map();
  for (const r of series) { if (!days.has(r.day)) days.set(r.day, []); days.get(r.day).push(r); }
  return [...days.entries()].map(([day, rows]) => {
    const pick = id === 'slHop' ? rows[rows.length - 1] : rows.reduce((a, b) => (better(id, b.v, a.v) ? b : a));
    const vs = rows.map(r => r.v);
    return { day, at: pick.at, v: pick.v, n: rows.length, min: Math.min(...vs), max: Math.max(...vs), source: pick.source,
      ...(pick.L != null ? { L: pick.L, R: pick.R } : {}), ...(pick.p ? { p: pick.p } : {}), ...(pick.fps ? { fps: pick.fps } : {}) };
  }).sort((a, b) => a.at - b.at);
}

/** The best day so far. The left/right gap has no "best": a small gap is not an achievement to chase by itself. */
export function personalBest(id, sess) {
  if (id === 'slHop' || !sess.length) return null;
  return sess.reduce((a, b) => (better(id, b.v, a.v) ? b : a));
}

/** How much this athlete's readings differ on days with two or more of them: the middle of those days' ranges. */
export function ownSpread(id, series) {
  if (id === 'slHop') return null; // a gap built from two legs: its repeat spread is not the spread of one reading
  const days = new Map();
  for (const r of series) { if (r.source === 'lab') continue; if (!days.has(r.day)) days.set(r.day, []); days.get(r.day).push(r.v); }
  const ranges = [...days.values()].filter(v => v.length >= 2).map(v => Math.max(...v) - Math.min(...v));
  if (ranges.length < MIN_REPEAT_DAYS) return null;
  return { typical: round(median(ranges), dpFor(id)), days: ranges.length, largest: round(Math.max(...ranges), dpFor(id)) };
}

/**
 * Is the change from one test day to the next bigger than the test's own noise?
 * @returns { delta, noise, call: 'beyond' | 'within' | 'unknown', improved: true | false | null, basis: [text] }
 *   'unknown' = nothing is known about this test's noise yet (no repeat day, no camera timing limit), or the two
 *   readings came from different sources (mixed: { from, to }): no verdict.
 */
export function changeCall(id, from, to, spread = null) {
  if (!from || !to || !fin(from.v) || !fin(to.v)) return null;
  const delta = round(to.v - from.v, 2), basis = [];
  let noise = null;
  if (spread?.typical != null) { noise = spread.typical; basis.push(`your own same-day spread (${fmtValue(id, spread.typical)}, from ${spread.days} day${spread.days > 1 ? 's' : ''})`); }
  if (from.p && to.p) {
    const cam = round(from.p + to.p, 2);
    if (noise == null || cam > noise) noise = cam;
    basis.push(`the camera's timing limit on the two recordings (${fmtValue(id, cam)} together)`);
  }
  const improved = delta === 0 ? null : better(id, to.v, from.v);
  // Like with like only: a force-plate jump and a camera jump are different measurements, so no verdict across them.
  if (from.source && to.source && from.source !== to.source) return { delta, noise, call: 'unknown', improved, basis, mixed: { from: from.source, to: to.source } };
  if (noise == null) return { delta, noise: null, call: 'unknown', improved, basis };
  return { delta, noise, call: Math.abs(delta) > noise ? 'beyond' : 'within', improved, basis };
}
/** The change in a sentence. Never "better" or "worse" for a change inside the noise. */
export function changeText(id, ch) {
  if (!ch) return '';
  const d = `${ch.delta > 0 ? '+' : ''}${fmtValue(id, ch.delta)}`;
  if (ch.mixed) return `${d} since last time, but the two were measured differently (${sourceWord(ch.mixed.from)} then, ${sourceWord(ch.mixed.to)} now), so they are not like for like.`;
  if (ch.delta === 0) return 'The same as last time.';
  // The gap is built from two jumps, so "test twice on the same day" would not teach the app its spread.
  if (ch.call === 'unknown' && id === 'slHop') return `${d} since last time. The gap comes from two jumps, so it moves more from test to test than one jump does: look at the direction over several test days.`;
  if (ch.call === 'unknown') return `${d} since last time. The app can't yet say if that is a real change: test twice on the same day once, so it learns how much your results vary.`;
  if (ch.call === 'within') return `${d} since last time. That is inside this test's own noise (about ${fmtValue(id, ch.noise)}), so treat it as no change yet.`;
  return `${d} since last time: ${ch.improved ? 'an improvement' : 'a drop'} bigger than this test's own noise (about ${fmtValue(id, ch.noise)}).`;
}

/** When to test again. Uses the Performance Lab's own retest rule (js/perflab-rules.js RETEST), not a new number. */
export function retest(lastAt, now) {
  if (!fin(lastAt) || !fin(now)) return null;
  const days = Math.max(0, Math.floor((now - lastAt) / DAY_MS));
  const state = days < RETEST.soonerDays ? 'early' : days <= RETEST.days ? 'window' : 'due';
  const wk = n => Math.round(n / 7);
  const text = state === 'early' ? `Tested ${days === 0 ? 'today' : `${days} day${days > 1 ? 's' : ''} ago`}. Training changes take about ${wk(RETEST.soonerDays)} to ${wk(RETEST.days)} weeks to show: re-test from ${fmtDate(lastAt + RETEST.soonerDays * DAY_MS)}. A repeat before then is still useful: it shows how much your results vary.`
    : state === 'window' ? `Tested ${days} days ago: a good time to re-test (${wk(RETEST.soonerDays)} to ${wk(RETEST.days)} weeks after the last one).`
    : `Tested ${days} days ago: a re-test is due (more than ${wk(RETEST.days)} weeks).`;
  return { days, state, text, from: lastAt + RETEST.soonerDays * DAY_MS, by: lastAt + RETEST.days * DAY_MS };
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '5 Dec 2026' in local time, the same on every device (no locale lookups). */
export const fmtDate = ts => { const d = new Date(ts); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

/* ---------- left against right ---------- */
const lower = (L, R) => (L === R ? null : L < R ? 'L' : 'R');
export const legWord = s => (s === 'L' ? 'left' : s === 'R' ? 'right' : '');
/** One left/right reading in a sentence: both numbers, which is lower and by how much. No judgement words. */
export function sideText(id, L, R, unit = null) {
  const u = unit || (id === 'slHop' ? 'cm' : unitFor(id)), gap = asymmetryPct(L, R), low = lower(L, R);
  if (gap == null) return '';
  return `Left ${L} ${u}, right ${R} ${u}: ${low ? `the ${legWord(low)} is ${gap}% lower` : 'no gap'}.`;
}
/**
 * Left against right for every test that stores both sides (the single-leg jump, and sided lab results).
 * @returns [{ id, name, unit, L, R, gap, lower, at, text, rows: [{ at, day, L, R, gap, lower }], swapped, target }]
 *   rows = earlier days that kept both legs (older saves kept only the gap, so they show the gap alone).
 */
export function asymmetries(c) {
  const out = [];
  for (const id of Object.keys(TESTS)) {
    const res = c?.results?.[id];
    if (!res || !(res.L > 0) || !(res.R > 0)) continue;
    const unit = id === 'slHop' ? 'cm' : unitFor(id), sess = sessions(id, seriesFor(c, id));
    const rows = sess.map(s => ({ at: s.at, day: s.day, L: s.L ?? null, R: s.R ?? null,
      gap: s.L != null ? asymmetryPct(s.L, s.R) : id === 'slHop' ? s.v : null, lower: s.L != null ? lower(s.L, s.R) : null }));
    const withSide = rows.filter(r => r.lower), last2 = withSide.slice(-2);
    out.push({ id, name: TESTS[id].name, unit, L: res.L, R: res.R, gap: asymmetryPct(res.L, res.R), lower: lower(res.L, res.R),
      at: Math.max(res.atL || 0, res.atR || 0) || rows.at(-1)?.at || null, text: sideText(id, res.L, res.R, unit), rows,
      swapped: last2.length === 2 && last2[0].lower !== last2[1].lower,
      // The Combine's own line for this test (its third "how" step), repeated word for word rather than restated.
      target: id === 'slHop' ? TESTS.slHop.how[2] : '' });
  }
  return out;
}

/* ---------- recordings that were not read ---------- */
const FIXES = [
  [/frames a second|slow.?motion|fps/i, 'Film it in slow motion: Record in the Shred app switches to it by itself, or upload a slow-motion video.'],
  [/cut off|keep recording|until you/i, 'Keep recording for two seconds after you finish, so the landing is in the video.'],
  [/in view|whole body|feet|can.?t see|not see|visible|out of (the )?frame/i, 'Move the phone back until your whole body and both feet stay in the picture, with the phone still on the floor or a tripod.'],
  [/light|dark|bright/i, 'Film in good light, with the light in front of you rather than behind.'],
  [/cone|tap/i, 'Check both cones are in the picture and tap them on the video before the timing starts.'],
];
/** One filming fix for a "not read" reason. Falls back to the test's own filming steps. */
export const fixFor = reason => (FIXES.find(([re]) => re.test(String(reason || '')))?.[1] || 'Open the filming steps on this test and set the phone up the same way before the next try.');
/**
 * What happened to this athlete's recordings of one test (js/trials.js keeps the newest 60 across all tests).
 * @returns { accepted, notRead, practice, lastReason, lastAt, streak, hint }   streak = unread recordings in a row, newest first
 */
export function attempts(S, id) {
  const g = groupTrials(S, id), bad = [...g.failed, ...g.held].sort((a, b) => b.at - a.at);
  const real = [...g.accepted, ...bad].sort((a, b) => b.at - a.at);
  let streak = 0; for (const t of real) { if (t.status === 'accepted') break; streak++; }
  return { accepted: g.accepted.length, notRead: bad.length, practice: g.practice.length, lastReason: bad[0]?.reason || '', lastAt: bad[0]?.at || null,
    streak, hint: streak >= STREAK_HINT ? fixFor(bad[0]?.reason) : '' };
}

/* ---------- everything for one athlete ---------- */
/**
 * @returns { tests: [{ id, name, unit, higher, series, sessions, latest, previous, first, best, isBest, change, sinceFirst,
 *   spread, retest, attempts }], sides: asymmetries(c), counts: { tests, days, bests }, empty }
 */
export function overview(c, S = {}, now = Date.now()) {
  const ids = Object.keys(TESTS).filter(id => seriesFor(c, id).length);
  const tests = ids.map(id => {
    const series = seriesFor(c, id), sess = sessions(id, series), latest = sess.at(-1), previous = sess.at(-2) || null, first = sess[0];
    const best = personalBest(id, sess), spread = ownSpread(id, series);
    return { id, name: TESTS[id].name, unit: unitFor(id), higher: !!TESTS[id].higher, series, sessions: sess, latest, previous, first, best,
      // A first-ever result is not called a personal best: there is nothing to beat yet.
      isBest: !!best && sess.length > 1 && best.day === latest.day,
      change: previous ? changeCall(id, previous, latest, spread) : null,
      sinceFirst: sess.length > 2 ? round(latest.v - first.v, 2) : null,
      spread, retest: retest(latest.at, now), attempts: attempts(S, id) };
  }).sort((a, b) => b.latest.at - a.latest.at);
  // Tests with unread recordings but no saved result yet still deserve their reason on screen.
  const pending = Object.keys(TESTS).filter(id => !ids.includes(id)).map(id => ({ id, name: TESTS[id].name, attempts: attempts(S, id) })).filter(x => x.attempts.notRead);
  const days = new Set(tests.flatMap(t => t.sessions.map(s => s.day)));
  return { tests, pending, sides: asymmetries(c), counts: { tests: tests.length, days: days.size, bests: tests.filter(t => t.isBest).length }, empty: !tests.length };
}

/** The one-line summary for the Combine dashboard card. */
export function summaryLine(o) {
  if (o.empty) return 'No saved results yet. After your first test, your history, personal bests and left/right gaps appear here.';
  const due = o.tests.filter(t => t.retest?.state === 'due').length, win = o.tests.filter(t => t.retest?.state === 'window').length;
  return [`${o.counts.tests} test${o.counts.tests > 1 ? 's' : ''} over ${o.counts.days} day${o.counts.days > 1 ? 's' : ''}`,
    o.counts.bests ? `${o.counts.bests} personal best${o.counts.bests > 1 ? 's' : ''} on your latest test${o.counts.bests > 1 ? 's' : ''}` : '',
    due ? `${due} due a re-test` : win ? `${win} ready to re-test` : ''].filter(Boolean).join(' · ') + '.';
}

/** Points for a small trend line: x 0–1 by date, y 0–1 by value (1 = the top of the picture = the better end). */
export function trendPoints(id, sess) {
  if (sess.length < 2) return [];
  const t0 = sess[0].at, t1 = sess.at(-1).at, vs = sess.map(s => s.v), lo = Math.min(...vs), hi = Math.max(...vs);
  return sess.map(s => {
    const y = hi === lo ? 0.5 : (s.v - lo) / (hi - lo);
    return { x: t1 === t0 ? 0.5 : round((s.at - t0) / (t1 - t0), 4), y: round(TESTS[id].higher ? y : 1 - y, 4) };
  });
}
