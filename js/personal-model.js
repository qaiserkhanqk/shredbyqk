// Personal model (the adaptive learning core; js/learn.js stays the plan-shaping "what QK has learned"). One personal model per person, kept on the phone, built from that person's own logs.
// It learns baselines, finds and retires links, predicts a few low-risk things, and scores its own predictions.
//
// SHADOW MODE: nothing here changes a plan, a notification, a safety decision or anything the coach sees. The daily
// plan still comes only from js/brain-today.js. Client-facing suggestions stay behind LEARN_FLAGS.suggest (off) until
// privacy and clinical review. Pure: no DOM, no network, no model API. Tests: tests/personal-model.test.mjs.
//
// How it works, in plain terms:
//   - Every day it reads one row of that day's own logs (sleep, energy, mood, stress, HRV, training) and nothing later.
//     A missing value stays missing: an unlogged workout is "unknown", never "missed".
//   - Memory layers per signal: today-7 days, 8-56 days, 2-6 months, 6+ months. Recent days weigh more, and how fast
//     old days fade depends on the kind of signal (habits fade fast, body signals slower). Safety facts never fade.
//   - Links (e.g. "short nights → low energy") are checked weekly on the last 56 days AND the longer history. A link
//     must hold on two weekly reviews in a row before it counts (fewer false alarms), fades when recent days stop
//     supporting it, and comes back if the evidence returns. The person can confirm, reject or hide any link.
//   - Predictions say what, when, how sure, from how many days, and when they expire; with too little data they say so.
//   - Every prediction is scored against what actually happened next (Brier score), so we can see if it helps.
// Numbers are engineering settings, tested on invented people (tools/yearstudy). Never clinical claims.

export const LEARN_VERSION = 1;
// enabled: the whole personal model (set false to switch it off: no learning, nothing shown; the plan never depended on it).
// shadow: it may learn and show "What I've learned"; it never changes plans. suggest: client-facing offers (time of day).
export const LEARN_FLAGS = Object.freeze({ enabled: true, shadow: true, suggest: false });
const DAY = 864e5;

/** Memory layers in days back from today (configurable; evaluated in tools/yearstudy). */
export const LAYERS = Object.freeze({ immediate: [0, 7], short: [8, 56], medium: [57, 182], long: [183, 1e9] });
/** How fast old days lose weight (half-life in days) per kind of signal. null = never fades. */
export const HALF_LIFE = Object.freeze({ sleep: 42, hrv: 42, rhr: 42, energy: 28, mood: 28, stress: 28, sore: 21, rpe: 28, train: 21, safety: null });
export const KEEP_DAYS = 400;               // daily digest kept on the phone (about 13 months)
export const MIN_BASE = 14;                 // observations before a baseline is shown
const SHORT_NIGHT_H = 6;

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const dayIndex = k => Math.round(Date.parse(`${k}T00:00:00Z`) / DAY);
const keyOf = i => new Date(i * DAY).toISOString().slice(0, 10);

/** A fresh model. `since` is the first day it saw. */
export function newModel(since = null) {
  return { v: LEARN_VERSION, since, last: null, nextReview: null, rows: {}, links: {}, pred: newPred(), decisions: [], feedback: {}, schedule: null, reviews: 0 };
}

// ── 1. Observations ────────────────────────────────────────────────────────────────────────────────────────────────
const FIELDS = ['sleep', 'energy', 'mood', 'stress', 'hrv', 'sore', 'rpe', 'slot', 'done', 'minutes'];
/** Keep only known fields with real values. Missing stays missing (never 0). */
export function cleanRow(r = {}) {
  const o = {};
  for (const f of FIELDS) {
    const v = r[f];
    if (f === 'slot') { if (v === 'am' || v === 'pm') o.slot = v; }
    else if (f === 'done') { if (v === 0 || v === 1) o.done = v; }
    else if (isNum(v)) o[f] = v;
  }
  return o;
}

/**
 * Feed one day. Order matters and is enforced: first score yesterday's predictions against this row, then learn.
 * A row for a day already seen replaces it (late or corrected logs) without double counting the predictor.
 */
export function observe(M, day, row) {
  const r = cleanRow(row);
  if (M.last && day < M.last) { M.rows[day] = r; return M; } // late arrival for an old day: stored, used from next review
  if (!M.since) M.since = day;
  const fresh = M.last !== day;
  if (fresh && isNum(r.done) && r.slot) scoreAndLearn(M.pred, dayIndex(day), r.slot, r.done);
  M.rows[day] = r; M.last = day;
  const cut = keyOf(dayIndex(day) - KEEP_DAYS);
  for (const k of Object.keys(M.rows)) if (k < cut) delete M.rows[k];
  // Weekly review, also when days without any log were skipped.
  if (M.nextReview == null) M.nextReview = dayIndex(M.since) + 6;
  if (fresh && dayIndex(day) >= M.nextReview) { review(M, day); M.nextReview = dayIndex(day) + 7; }
  return M;
}

// ── 2. Baselines and memory layers ─────────────────────────────────────────────────────────────────────────────────
const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
/**
 * Everything known about one signal as of `day`: each memory layer, a recency-weighted level, a robust baseline
 * (median and spread of the last 56 days), trend, coverage, freshness and a plain confidence word.
 */
export function signal(M, key, day) {
  const t = dayIndex(day), hl = HALF_LIFE[key] ?? 28;
  const pts = Object.entries(M.rows).map(([k, r]) => [t - dayIndex(k), r[key]]).filter(([a, v]) => a >= 0 && isNum(v));
  const layer = ([lo, hi]) => { const v = pts.filter(([a]) => a >= lo && a <= hi).map(p => p[1]); return v.length ? { n: v.length, mean: v.reduce((s, x) => s + x, 0) / v.length } : { n: 0, mean: null }; };
  const layers = Object.fromEntries(Object.entries(LAYERS).map(([k, w]) => [k, layer(w)]));
  let ws = 0, wv = 0;
  for (const [a, v] of pts) { const w = hl ? 2 ** (-a / hl) : 1; ws += w; wv += w * v; }
  const base = pts.filter(([a]) => a <= 56).map(p => p[1]);
  const med = median(base), mad = med == null ? null : median(base.map(v => Math.abs(v - med)));
  const span = Math.min(56, t - dayIndex(M.since || day) + 1), missing = span > 0 ? 1 - base.length / span : 1;
  const lastAge = pts.length ? Math.min(...pts.map(p => p[0])) : null;
  const trend = layers.immediate.n >= 3 && layers.short.n >= 7 ? layers.immediate.mean - layers.short.mean : null;
  const confidence = base.length < MIN_BASE ? 'not yet' : missing > 0.6 ? 'low' : base.length >= 35 && missing < 0.3 ? 'good' : 'moderate';
  return { key, n: pts.length, layers, level: ws ? wv / ws : null, baseline: base.length >= MIN_BASE ? { median: med, spread: mad * 1.4826 } : null, trend, missing: Math.round(missing * 100) / 100, freshDays: lastAge, confidence };
}

// ── 3. Links that come and go (short nights → low energy) ─────────────────────────────────────────────────────────
// Counts over a window: [low after short, short nights, low after normal, normal nights].
function counts(M, day, from) {
  const t = dayIndex(day), c = [0, 0, 0, 0];
  for (const [k, r] of Object.entries(M.rows)) {
    const a = t - dayIndex(k); if (a < 0 || a > from || !isNum(r.sleep) || !isNum(r.energy)) continue;
    const i = r.sleep < SHORT_NIGHT_H ? 0 : 2; c[i] += +(r.energy === 1); c[i + 1]++;
  }
  return c;
}
/** P(X ≥ k), X ~ Binomial(n, p). */
export function tail(k, n, p) {
  if (k <= 0) return 1; if (p <= 0) return 0; if (p >= 1) return 1;
  let s = 0, lp = Math.log(p), lq = Math.log(1 - p), lc = 0;
  for (let i = 0; i <= n; i++) { if (i > 0) lc += Math.log((n - i + 1) / i); if (i >= k) s += Math.exp(lc + i * lp + (n - i) * lq); }
  return Math.min(1, s);
}
/** Judge one window: 'support', 'against' (enough days, no link), or 'sparse' (too few days to say). */
export function judge([a, b, c, d]) {
  if (b < 7 || d < 12) return 'sparse';
  const rate = a / b, base = (c + 1) / (d + 2), lift = rate - base;
  if (rate >= 0.6 && lift >= 0.25 && tail(a, b, Math.max(base, 0.05)) < 0.01) return 'support';
  if (rate <= 0.4 || lift <= 0.1) return 'against';
  return 'unclear';
}
const LINK = 'sleep-energy';
/** Weekly review: recent 56 days lead; the long history can only support, never override, a recent 'against'. */
function review(M, day) {
  M.reviews++;
  const recent = judge(counts(M, day, 56)), long = judge(counts(M, day, 182));
  const L = M.links[LINK] ||= { id: LINK, status: 'none', streak: 0, since: null, history: [] };
  const fb = M.feedback[LINK];
  const vote = recent === 'support' || (recent !== 'against' && recent !== 'sparse' && long === 'support') ? 1 : recent === 'against' ? -1 : 0;
  L.streak = vote === 0 ? L.streak : Math.sign(L.streak) === vote ? L.streak + vote : vote;
  L.counts = counts(M, day, 56); L.checked = day;
  const to = s => { if (L.status !== s) { L.history.push({ day, from: L.status, to: s }); L.status = s; L.since = day; } };
  if (L.status === 'none' || L.status === 'retired') { if (L.streak >= 2) to('active'); else if (L.streak === 1) to(L.status === 'retired' ? 'retired' : 'candidate'); }
  else if (L.status === 'candidate') { if (L.streak >= 2) to('active'); else if (L.streak < 0) to('none'); }
  else if (L.status === 'active') { if (L.streak <= -1) to('fading'); }
  else if (L.status === 'fading') { if (L.streak <= -2) to('retired'); else if (L.streak >= 1) to('active'); }
  if (L.history.length > 24) L.history.splice(0, L.history.length - 24);
  if (fb?.verdict === 'reject' && L.status === 'active' && day < fb.until) L.hidden = true; else delete L.hidden;
}
/** Active, not hidden by the person: this is what may be shown. */
export const linkOn = (M, id = LINK) => M.links[id]?.status === 'active' && !M.links[id].hidden && M.feedback[id]?.verdict !== 'hide';

/** The person's say: 'confirm', 'reject' (hidden 90 days unless it keeps coming back) or 'hide' (never shown). */
export function feedback(M, id, verdict, day) {
  M.feedback[id] = { verdict, day, until: verdict === 'reject' ? keyOf(dayIndex(day) + 90) : null };
  if (verdict !== 'confirm' && M.links[id]) M.links[id].hidden = true;
  return M.feedback[id];
}

// ── 4. Predictions, scored against what happened ──────────────────────────────────────────────────────────────────
// Will a planned activity at this time of day get done? A mix of four views, weighted by how well each predicted
// lately: all history, last 35 days, last 77 days, and both times pooled. Brier score tracked for it and for a
// "frozen after 30 days" comparator, on the same opportunities.
function newPred() { return { mix: [0.35, 0.35, 0.15, 0.15], all: [[0, 0], [0, 0]], recent: [], n: 0, brier: 0, frozen: [[0, 0], [0, 0]], brierFrozen: 0, bins: Array.from({ length: 5 }, () => [0, 0, 0]), first: null } }
const beta = ([y, n], p = 2) => (y + p) / (n + 2 * p);
function views(P, t, i) {
  const win = d => beta(P.recent.reduce((a, x) => x.i === i && x.t >= t - d ? [a[0] + x.y, a[1] + 1] : a, [0, 0]), 1.5);
  return [beta(P.all[i]), win(35), win(77), beta([P.all[0][0] + P.all[1][0], P.all[0][1] + P.all[1][1]])];
}
const mixP = (P, t, i) => views(P, t, i).reduce((s, v, k) => s + v * P.mix[k], 0);
function scoreAndLearn(P, t, slot, y) {
  const i = slot === 'pm' ? 1 : 0, v = views(P, t, i), p = v.reduce((s, x, k) => s + x * P.mix[k], 0);
  if (P.first == null) P.first = t;
  if (t - P.first >= 30) { // score only once there is something to predict from (same rule as the year study)
    P.n++; P.brier += (p - y) ** 2; P.brierFrozen += (beta(P.frozen[i]) - y) ** 2;
    const b = P.bins[Math.min(4, Math.floor(p * 5))]; b[0]++; b[1] += p; b[2] += y;
  } else { P.frozen[i][0] += y; P.frozen[i][1]++; }
  const w = P.mix.map((m, k) => m * (y ? v[k] : 1 - v[k])), s = w.reduce((a, b) => a + b, 0);
  P.mix = w.map(x => 0.99 * x / s + 0.01 / 4);
  P.all[i][0] += y; P.all[i][1]++; P.recent.push({ i, y, t });
  while (P.recent.length && P.recent[0].t < t - 77) P.recent.shift();
}
/**
 * Chance a planned session at `slot` gets done, for `day` (24-hour horizon). Insufficient data says so instead of a
 * number. `calibrated` is true only after 60 scored predictions that beat the frozen comparator.
 */
export function predict(M, day, slot) {
  const P = M.pred, i = slot === 'pm' ? 1 : 0, n = P.all[i][1];
  if (n < 8) return { what: `session done (${slot})`, state: 'insufficient', n, need: 8 - n };
  const p = mixP(P, dayIndex(day), i);
  const calibrated = P.n >= 60 && P.brier / P.n < (P.brierFrozen / P.n) * 0.97;
  return { what: `session done (${slot})`, horizon: '24h', p: Math.round(p * 100) / 100, n, basis: `${n} logged ${slot === 'pm' ? 'afternoon/evening' : 'morning'} sessions`, calibrated, confidence: n >= 30 && calibrated ? 'moderate' : 'low', expires: keyOf(dayIndex(day) + 1), limits: 'From your own logs only; days you did not log are left out.' };
}
/** The engine's raw chance for a slot, even with little data (for evaluation harnesses; the app uses predict()). */
export const chance = (M, day, slot) => mixP(M.pred, dayIndex(day), slot === 'pm' ? 1 : 0);
/** Prequential scores: mean Brier for the engine and the frozen comparator, plus a reliability table. */
export function scores(M) {
  const P = M.pred; if (!P.n) return { n: 0 };
  return { n: P.n, brier: P.brier / P.n, frozen: P.brierFrozen / P.n, bins: P.bins.map(([k, sp, sy]) => k ? { n: k, said: sp / k, happened: sy / k } : { n: 0 }) };
}

// ── 5. Schedule changes (morning → evening) ───────────────────────────────────────────────────────────────────────
/** Compare where done sessions fell in the last 28 days vs the 28 before. A person's own "my schedule changed" wins. */
export function scheduleShift(M, day) {
  if (M.schedule?.told && dayIndex(day) - dayIndex(M.schedule.day) < 28) return { slot: M.schedule.slot, source: 'you told us' };
  const t = dayIndex(day), win = [[0, 0], [0, 0]];
  for (const [k, r] of Object.entries(M.rows)) {
    const a = t - dayIndex(k); if (a < 0 || a >= 56 || r.done !== 1 || !r.slot) continue;
    win[a < 28 ? 0 : 1][r.slot === 'pm' ? 1 : 0]++;
  }
  const share = ([am, pm]) => am + pm >= 6 ? pm / (am + pm) : null, now = share(win[0]), before = share(win[1]);
  if (now == null || before == null || Math.abs(now - before) < 0.4) return null;
  return { slot: now > before ? 'pm' : 'am', now: win[0], before: win[1], source: 'your logs' };
}
export function tellSchedule(M, day, slot) { M.schedule = { told: true, day, slot }; }
/**
 * May we OFFER a different time of day for a habit (never move it automatically)? Only when the last 8 weeks show a
 * clear gap (25+ points, 8+ logged days at each time), both 4-week halves agree, and no offer was made in 8 weeks.
 * Returns { slot, counts } or null. Client-facing only when LEARN_FLAGS.suggest is on (off until review).
 */
export function timingOffer(M, day) {
  const t = dayIndex(day), half = [[[0, 0], [0, 0]], [[0, 0], [0, 0]]], all = [[0, 0], [0, 0]];
  for (const [k, r] of Object.entries(M.rows)) {
    const a = t - dayIndex(k); if (a < 0 || a >= 56 || !r.slot || !isNum(r.done)) continue;
    const i = r.slot === 'pm' ? 1 : 0; half[a < 28 ? 0 : 1][i][0] += r.done; half[a < 28 ? 0 : 1][i][1]++; all[i][0] += r.done; all[i][1]++;
  }
  const rate = ([y, n]) => (y + 1) / (n + 2), gap = c => rate(c[0]) - rate(c[1]), g = gap(all);
  const agree = half.every(h => h.every(c => c[1] >= 4) && Math.sign(gap(h)) === Math.sign(g) && Math.abs(gap(h)) >= 0.1);
  if (all[0][1] < 8 || all[1][1] < 8 || Math.abs(g) < 0.25 || !agree) return null;
  if (M.lastOffer && t - dayIndex(M.lastOffer.day) < 56 && M.lastOffer.slot === (g > 0 ? 'am' : 'pm')) return null;
  return { slot: g > 0 ? 'am' : 'pm', counts: all };
}
/** Record that an offer was shown (and the answer, if any): 'yes', 'no' or 'later'. */
export function offerShown(M, day, slot, answer = null) { M.lastOffer = { day, slot, answer }; }

// ── 6. Decisions and what happened after ─────────────────────────────────────────────────────────────────────────
/** Store today's final plan decision (from brain-today) so "How your plan has evolved" and outcomes can use it. */
export function noteDecision(M, d) {
  const changes = (d.changes || []).filter(c => !c.undone).map(c => ({ setting: c.setting, value: c.value, rule: c.rule, text: c.text }));
  const prev = M.decisions.find(x => x.day === d.day);
  const rec = { day: d.day, changes, locked: !!d.locked, hold: !!d.hold };
  if (prev) Object.assign(prev, rec); else M.decisions.push(rec);
  if (M.decisions.length > 120) M.decisions.splice(0, M.decisions.length - 120);
  return rec;
}
/** Plan changes with what happened that day: done, not logged, or a stated skip. Associations only, never causes. */
export function outcomes(M) {
  return M.decisions.filter(x => x.changes.length).map(x => ({ ...x, done: M.rows[x.day]?.done ?? null, rpe: M.rows[x.day]?.rpe ?? null }));
}

// ── 7. How mature is the model, per area (evidence, not days) ────────────────────────────────────────────────────
export function maturity(M, day) {
  const s = k => signal(M, k, day), P = M.pred;
  const base = k => !!s(k).baseline && s(k).missing <= 0.5;
  const sustained = id => M.links[id]?.status === 'active' && dayIndex(day) - dayIndex(M.links[id].since) >= 14;
  const changed = Object.values(M.links).some(l => l.history.some(h => h.to === 'retired' || (h.from === 'fading' && h.to === 'active')));
  const calibrated = P.n >= 60 && P.brier < P.brierFrozen * 0.95;
  const outcomesN = outcomes(M).filter(o => o.done != null).length;
  const lvl = (l2, l3, l4, l5) => !l2 ? 1 : !l3 ? 2 : !l4 ? 3 : !l5 ? 4 : 5;
  return {
    recovery: lvl(base('sleep') || base('hrv'), sustained(LINK), calibrated, changed && outcomesN >= 10),
    wellbeing: lvl(base('energy') || base('mood') || base('stress'), sustained(LINK), false, false),
    training: lvl(base('rpe') || P.all[0][1] + P.all[1][1] >= MIN_BASE, !!scheduleShift(M, day) || sustained(LINK), calibrated, outcomesN >= 10 && changed),
  };
}

// ── 8. "What I've learned about you" (plain words, with the evidence) ─────────────────────────────────────────────
export function insights(M, day) {
  const out = [], L = M.links[LINK];
  if (L && linkOn(M)) {
    const [a, b, c, d] = L.counts;
    out.push({ id: LINK, kind: 'link', text: 'Your energy is usually lower after nights under 6 hours.', evidence: `${a} of ${b} short nights were followed by low energy, against ${c} of ${d} other nights (last 56 days).`, since: L.since, can: ['confirm', 'reject', 'hide'] });
  }
  const sh = scheduleShift(M, day);
  if (sh && sh.source === 'your logs') out.push({ id: 'schedule', kind: 'schedule', text: sh.slot === 'pm' ? 'Lately you train more in the afternoon or evening than in the morning.' : 'Lately you train more in the morning than later in the day.', evidence: `Last 4 weeks: ${sh.now[0]} morning, ${sh.now[1]} later. The 4 weeks before: ${sh.before[0]} morning, ${sh.before[1]} later.`, since: day, can: ['confirm', 'reject'] });
  for (const k of ['sleep', 'energy', 'stress']) {
    const g = signal(M, k, day);
    if (g.baseline && g.trend != null && g.baseline.spread > 0 && Math.abs(g.trend) >= g.baseline.spread) out.push({ id: `trend.${k}`, kind: 'trend', text: `Your ${k === 'sleep' ? 'sleep' : k} this week is ${g.trend > 0 ? 'higher' : 'lower'} than your usual.`, evidence: `Last 7 days ${g.layers.immediate.mean.toFixed(1)} vs ${g.layers.short.mean.toFixed(1)} over the 7 weeks before (${g.layers.short.n} days).`, since: day, can: ['hide'] });
  }
  return out.filter(x => M.feedback[x.id]?.verdict !== 'hide');
}
/** Links that used to hold and stopped (shown under "No longer true"). */
export const retired = M => Object.values(M.links).filter(l => l.status === 'retired').map(l => ({ id: l.id, since: l.since }));

/** Withdrawal of everything: wipe all that was learned, the digest and the feedback. The app's own logs have their own delete paths. */
export function forget(M) { Object.assign(M, newModel(null)); return M; }
/**
 * Withdrawal of one kind of data (e.g. Apple Health switched off): remove those fields from every stored day and
 * re-learn from what is left, so a revoked source can never come back through the model. Feedback is kept.
 */
export function purge(M, fields) {
  const rows = Object.entries(M.rows).sort(([a], [b]) => (a < b ? -1 : 1)), keep = { feedback: M.feedback, schedule: M.schedule, decisions: M.decisions };
  Object.assign(M, newModel(null), keep);
  for (const [k, r] of rows) { const o = { ...r }; for (const f of fields) delete o[f]; observe(M, k, o); }
  return M;
}
