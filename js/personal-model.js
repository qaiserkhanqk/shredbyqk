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
//   - Memory layers per signal: the last 7 days (today and 6 before), the 49 before those, then up to day 182, then
//     older. Windows never overlap and each counts exactly its own days. Recent days weigh more, and how fast
//     old days fade depends on the kind of signal (habits fade fast, body signals slower). Safety facts never fade.
//   - Links (e.g. "short nights → low energy") are checked weekly on the last 56 days AND the longer history. A link
//     must hold on two weekly reviews in a row before it counts (fewer false alarms), fades when recent days stop
//     supporting it, and comes back if the evidence returns. The person can confirm, reject or hide any link.
//   - Predictions say what, when, how sure, from how many days, and when they expire; with too little data they say so.
//   - Every prediction is scored against what actually happened next (Brier score), so we can see if it helps.
// Numbers are engineering settings, tested on invented people (tools/yearstudy). Never clinical claims.

export const LEARN_VERSION = 3; // 2: opportunities per day, rebuild on change, exact windows (QK brief A1–A6, 12 Dec 2026)
                                // 3: five links, false-discovery check, new-evidence confirmation (14 Dec 2026 5/5 work (learning))
// enabled: the whole personal model (set false to switch it off: no learning, nothing shown; the plan never depended on it).
// shadow: it may learn and show "What I've learned"; it never changes plans. suggest: client-facing offers (time of day).
// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
export const LEARN_FLAGS = Object.freeze({ enabled: true, shadow: true, suggest: true });
const DAY = 864e5;

/** Memory layers in days back from today (configurable; evaluated in tools/yearstudy). */
// Ages in whole local days (0 = today). [lo, hi] inclusive, no overlap: 7 + 49 + 126 days, then older.
export const LAYERS = Object.freeze({ immediate: [0, 6], short: [7, 55], medium: [56, 181], long: [182, 1e9] });
export const BASE_DAYS = 56;                // the baseline window: today and the 55 days before
/** How fast old days lose weight (half-life in days) per kind of signal. null = never fades. */
export const HALF_LIFE = Object.freeze({ sleep: 42, hrv: 42, rmssd: 42, rhr: 42, energy: 28, mood: 28, stress: 28, sore: 21, rpe: 28, train: 21, safety: null });
export const KEEP_DAYS = 400;               // daily digest kept on the phone (about 13 months)
export const MIN_BASE = 14;                 // observations before a baseline is shown
const SHORT_NIGHT_H = 6;

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const memo1 = (f, max = 4096) => { const m = new Map(); return x => { if (typeof x !== 'number' && typeof x !== 'string') return f(x); let v = m.get(x); if (v === undefined) { if (m.size >= max) m.clear(); v = f(x); m.set(x, v); } return v; }; }; // 14 Dec 2026: small cache for hot date helpers (same answers, much faster; profiled in tools/study3y)
const dayIndex = memo1(k => Math.round(Date.parse(`${k}T00:00:00Z`) / DAY));
const keyOf = memo1(i => new Date(i * DAY).toISOString().slice(0, 10));

/** A fresh model. `since` is the first day it saw. */
export function newModel(since = null) {
  return { v: LEARN_VERSION, since, last: null, nextReview: null, rows: {}, links: {}, pred: newPred(), decisions: [], feedback: {}, schedule: null, reviews: 0 };
}

// ── 1. Observations ────────────────────────────────────────────────────────────────────────────────────────────────
// hrv is SDNN (Apple Health); rmssd is its own series (Health Connect, Oura...). They are never mixed.
// 14 Dec 2026 5/5 work (learning): steps (phone or watch) and protein (food log, grams that day) for the new links.
const FIELDS = ['sleep', 'energy', 'mood', 'stress', 'hrv', 'rmssd', 'sore', 'rpe', 'minutes', 'steps', 'protein'];
/**
 * What can happen to a planned or offered session. Only 'completed', 'partial' (it happened) and 'missed' (the person
 * or a confirmed record said it did not) are outcomes; everything else, silence included, is not a label.
 */
export const OPP_STATUS = Object.freeze(['scheduled', 'offered', 'accepted', 'rescheduled', 'cancelled', 'blocked', 'partial', 'missed', 'completed', 'unknown']);
const OUTCOME = { completed: 1, partial: 1, missed: 0 };
/** Keep only known fields with real values. Missing stays missing (never 0). Sessions are kept one by one. */
export function cleanRow(r = {}) {
  const o = {};
  for (const f of FIELDS) if (isNum(r[f])) o[f] = r[f];
  let opps = Array.isArray(r.opps) ? r.opps : null;
  if (!opps && (r.slot === 'am' || r.slot === 'pm') && (r.done === 0 || r.done === 1)) opps = [{ id: 'day', slot: r.slot, status: r.done ? 'completed' : 'missed' }]; // older rows and the simulator
  const out = [];
  for (const x of opps || []) {
    if (!x || (x.slot !== 'am' && x.slot !== 'pm') || !OPP_STATUS.includes(x.status)) continue;
    const c = { id: String(x.id ?? out.length).slice(0, 60), slot: x.slot, status: x.status };
    if (isNum(x.plannedAt)) c.plannedAt = x.plannedAt;
    if (typeof x.src === 'string') c.src = x.src.slice(0, 20);
    if (!out.some(y => y.id === c.id)) out.push(c);
  }
  if (r.sleepSource === 'health' || r.sleepSource === 'checkin') { if (isNum(o.sleep)) o.sleepSource = r.sleepSource; }
  if (Array.isArray(r.opportunities) && r.opportunities.length) o.opportunities = r.opportunities.filter(x => x && (x.slot === 'am' || x.slot === 'pm') && typeof x.status === 'string').map(({ slot, status }) => ({ slot, status: status.slice(0, 20) }));
  if (out.length) o.opps = out.sort((a, b) => (a.plannedAt ?? (a.slot === 'am' ? 0 : 1)) - (b.plannedAt ?? (b.slot === 'am' ? 0 : 1)) || (a.id < b.id ? -1 : 1));
  return o;
}
/** Outcomes of the day, in order: [{ slot, y }]. Silence and unknown are never here. */
const resolved = r => (r?.opps || []).filter(x => x.status in OUTCOME).map(x => ({ slot: x.slot, y: OUTCOME[x.status] }));
/** The day in one line: done (1 if any session happened, 0 if only confirmed misses, null otherwise) and its slot. */
export function daySummary(r) {
  const res = resolved(r), hit = res.find(x => x.y === 1);
  return { done: hit ? 1 : res.length ? 0 : null, slot: hit?.slot ?? res[0]?.slot ?? null, sessions: res.filter(x => x.y === 1).length };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const labelsOf = r => JSON.stringify(resolved(r));

/** Learn one day on top of everything before it: score the day's outcomes first, then learn, then the weekly review. */
function learnDay(M, day, r) {
  if (!M.since || day < M.since) M.since = day;
  const t = dayIndex(day);
  for (const o of resolved(r)) scoreAndLearn(M.pred, t, o.slot, o.y);
  M.last = day;
  if (M.nextReview == null) M.nextReview = dayIndex(M.since) + 6;
  if (t >= M.nextReview) { review(M, day); M.nextReview = t + 7; }
}
const trim = (M, day) => { const cut = keyOf(dayIndex(day) - KEEP_DAYS); for (const k of Object.keys(M.rows)) if (k < cut) delete M.rows[k]; };
const KEEP = ['feedback', 'schedule', 'decisions', 'lastOffer', 'offersOff', 'said', 'labels', 'off', 'tools', 'forecasts', 'evaluations', 'forgotOn'];
/**
 * Re-learn everything from the stored days, in day order. The same days always give the same model, whatever order
 * they arrived in. What the app actually said at the time (M.said) and the person's feedback are kept as they were.
 */
export function rebuild(M) {
  const rows = Object.fromEntries(Object.entries(M.rows).sort(([a], [b]) => (a < b ? -1 : 1))), keep = Object.fromEntries(KEEP.filter(k => k in M).map(k => [k, M[k]]));
  Object.assign(M, newModel(null), keep, { rows });
  for (const k of Object.keys(rows).sort()) learnDay(M, k, rows[k]);
  if (M.last) trim(M, M.last);
  return M;
}

/**
 * Feed one day (all of that day's logs so far). A new day is learned on top; the same day again with nothing new
 * changes nothing (replays never count twice); a changed, late or corrected day re-learns from the stored days.
 * Corrected outcomes on days already scored bump M.labels, so evaluations can say which labels they used.
 */
export function observe(M, day, row) {
  const r = cleanRow(row), prev = M.rows[day];
  if (prev && same(prev, r)) return M;
  if (M.last == null || day > M.last) { M.rows[day] = r; learnDay(M, day, r); trim(M, day); return M; }
  if (prev && labelsOf(prev) !== labelsOf(r) && resolved(prev).length) M.labels = (M.labels || 0) + 1;
  M.rows[day] = r;
  return rebuild(M);
}
/** Take a day out (the person deleted the logs behind it). */
export function unobserve(M, day) { if (!(day in M.rows)) return M; if (resolved(M.rows[day]).length) M.labels = (M.labels || 0) + 1; delete M.rows[day]; return rebuild(M); }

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
  const base = pts.filter(([a]) => a < BASE_DAYS).map(p => p[1]);
  const med = median(base), mad = med == null ? null : median(base.map(v => Math.abs(v - med)));
  const span = Math.min(BASE_DAYS, t - dayIndex(M.since || day) + 1), missing = span > 0 ? 1 - base.length / span : 1;
  const lastAge = pts.length ? Math.min(...pts.map(p => p[0])) : null;
  const trend = layers.immediate.n >= 3 && layers.short.n >= 7 ? layers.immediate.mean - layers.short.mean : null;
  const confidence = base.length < MIN_BASE ? 'not yet' : missing > 0.6 ? 'low' : base.length >= 35 && missing < 0.3 ? 'good' : 'moderate';
  return { key, n: pts.length, layers, level: ws ? wv / ws : null, baseline: base.length >= MIN_BASE ? { median: med, spread: mad * 1.4826 } : null, trend, missing: Math.round(missing * 100) / 100, freshDays: lastAge, confidence };
}

// ── 3. Links that come and go ─────────────────────────────────────────────────────────────────────────────────────
// 14 Dec 2026 5/5 work (learning): five links, all from signals the app already logs, all judged the same way.
//   sleep-energy  a night under 6 h            → low energy that day (check-in)
//   sleep-done    a night under 6 h            → the planned session not done (known outcomes only; silence is not a miss)
//   load-sore     a harder training day        → sore muscles the next day (load = effort × minutes, above your median)
//   steps-mood    fewer steps than your usual  → low mood that day (mind data: never for a coach)
//   protein-feel  less protein than your usual → the next day's session feels hard (effort 8+)
// Each window gives counts [outcome after factor, factor days, outcome on other days, other days]. A link is tested with
// Fisher's exact test (one-sided), and every review controls false discoveries across ALL defined links at once
// (Benjamini–Hochberg, q = 0.05, m = number of links, untestable links count with p = 1), never looser than
// ALPHA_CAP = 0.001 because every link is looked at again each week (see review()).
// A link becomes active only after two weekly reviews in a row support it AND the second saw new evidence (at least
// one new factor day since the first): looking at the same days twice is not a second look. Before this, the year
// study's no-link people carried 42 wrongly flagged days (old app: 3); see docs/review/adaptive-engine-report-2026-12-12.md.
export const FDR_Q = 0.05;
export const ALPHA_CAP = 0.001;
const isShort = v => v < SHORT_NIGHT_H;
const loadOf = r => (isNum(r?.rpe) && isNum(r?.minutes) ? r.rpe * r.minutes : null);
/** coach: may this link ever be described to a linked coach (never mood, energy, stress or cycle). */
export const LINKS = Object.freeze([
  { id: 'sleep-energy', area: 'recovery', coach: false, value: e => e.r?.sleep, cut: SHORT_NIGHT_H, below: true, outcome: r => (isNum(r?.energy) ? r.energy === 1 : null), rate: 0.65, lift: 0.3, against: 0.4,
    text: 'Your energy is usually lower after nights under 6 hours.', ev: ([a, b, c, d]) => `${a} of ${b} short nights were followed by low energy, against ${c} of ${d} other nights (last 56 days).` },
  { id: 'sleep-done', area: 'training', coach: true, value: e => e.r?.sleep, cut: SHORT_NIGHT_H, below: true, outcome: r => { const d = daySummary(r).done; return d == null ? null : d === 0; }, rate: 0.6, lift: 0.25, against: 0.35,
    text: 'After nights under 6 hours your planned session is often not done.', ev: ([a, b, c, d]) => `${a} of ${b} planned sessions after short nights were not done, against ${c} of ${d} after other nights (last 56 days; days with no answer left out).` },
  { id: 'load-sore', area: 'recovery', coach: true, value: e => loadOf(e.prev), cut: 'median', below: false, outcome: r => (isNum(r?.sore) ? r.sore >= 5 : null), rate: 0.6, lift: 0.25, against: 0.35,
    text: 'After your harder training days you often log sore muscles the next day.', ev: ([a, b, c, d]) => `Sore the day after ${a} of ${b} harder sessions, against ${c} of ${d} after lighter ones (last 56 days).` },
  { id: 'steps-mood', area: 'wellbeing', coach: false, value: e => (e.r?.steps > 0 ? e.r.steps : null), cut: 'median', below: true, outcome: r => (isNum(r?.mood) ? r.mood <= 2 : null), rate: 0.6, lift: 0.25, against: 0.35,
    text: 'On days with fewer steps than your usual, you more often log low mood.', ev: ([a, b, c, d]) => `Low mood on ${a} of ${b} lower-step days, against ${c} of ${d} other days (last 56 days).` },
  { id: 'protein-feel', area: 'training', coach: true, value: e => (e.prev?.protein > 0 ? e.prev.protein : null), cut: 'median', below: true, outcome: r => (isNum(r?.rpe) ? r.rpe >= 8 : null), rate: 0.6, lift: 0.25, against: 0.35,
    text: 'Sessions after your lower-protein days more often feel hard.', ev: ([a, b, c, d]) => `${a} of ${b} sessions after lower-protein days felt hard (effort 8+), against ${c} of ${d} after other days (last 56 days).` },
]);
const LINK = 'sleep-energy';
const defOf = id => LINKS.find(d => d.id === id);
/** The stored days as [key, age in days, row, previous day's row], read once per review. */
function entries(M, day) {
  const t = dayIndex(day);
  return Object.entries(M.rows).map(([k, r]) => { const i = dayIndex(k); return { k, a: t - i, r, prev: M.rows[keyOf(i - 1)] }; });
}
/** Counts over the last `from` days for one link, plus the last factor day seen (for the new-evidence rule). */
function counts(M, day, from, def = defOf(LINK), E = entries(M, day)) {
  const c = [0, 0, 0, 0], days = [];
  for (const e of E) {
    if (e.a < 0 || e.a >= from) continue;
    const v = def.value(e), y = def.outcome(e.r); if (!isNum(v) || y == null) continue;
    days.push([e.k, v, y]);
  }
  const cut = def.cut === 'median' ? median(days.map(x => x[1])) : def.cut;
  let last = null;
  for (const [k, v, y] of days) { const f = def.below ? v < cut : v > cut, i = f ? 0 : 2; c[i] += +y; c[i + 1]++; if (f && (!last || k > last)) last = k; }
  c.last = last; // not part of the four counts; kept out of JSON copies
  return c;
}
/** P(X ≥ k), X ~ Binomial(n, p). */
export function tail(k, n, p) {
  if (k <= 0) return 1; if (p <= 0) return 0; if (p >= 1) return 1;
  let s = 0, lp = Math.log(p), lq = Math.log(1 - p), lc = 0;
  for (let i = 0; i <= n; i++) { if (i > 0) lc += Math.log((n - i + 1) / i); if (i >= k) s += Math.exp(lc + i * lp + (n - i) * lq); }
  return Math.min(1, s);
}
const LF = [0];
const lfact = n => { for (let i = LF.length; i <= n; i++) LF[i] = LF[i - 1] + Math.log(i); return LF[n]; };
const lchoose = (n, k) => lfact(n) - lfact(k) - lfact(n - k);
/**
 * Fisher's exact test, one-sided: the chance of a hits or more among the b factor days if the outcome had nothing to
 * do with the factor (a of b factor days, c of d other days). Unlike a binomial test against the other days' rate, it
 * allows for that rate being uncertain too (12 other days give a shaky rate).
 */
export function fisherGreater(a, b, c, d) {
  const N = b + d, K = a + c; let s = 0;
  if (!b || !d) return 1;
  for (let x = a; x <= Math.min(K, b); x++) s += Math.exp(lchoose(K, x) + lchoose(N - K, b - x) - lchoose(N, b));
  return Math.min(1, s);
}
/** Benjamini–Hochberg: the largest p-value threshold that keeps the false discovery rate at q over m tests (0 if none). */
export function bhThreshold(ps, q = FDR_Q, m = ps.length) {
  const s = ps.filter(isNum).sort((x, y) => x - y); let thr = 0;
  s.forEach((p, i) => { if (p <= (q * (i + 1)) / m) thr = p; });
  return thr;
}
/** The p-value for one window ('sparse' windows have none). */
const pOf = ([a, b, c, d]) => (b < 7 || d < 12 ? 1 : fisherGreater(a, b, c, d));
/** Judge one window: 'support', 'against' (enough days, no link), 'unclear' or 'sparse' (too few days to say). `thr` is
 *  the p-value bar from the false-discovery check (0.01 when one window is judged on its own). */
export function judge([a, b, c, d], def = defOf(LINK), thr = 0.01) {
  if (b < 7 || d < 12) return 'sparse';
  const rate = a / b, base = (c + 1) / (d + 2), lift = rate - base;
  if (rate >= def.rate && lift >= def.lift && fisherGreater(a, b, c, d) <= thr) return 'support';
  if (rate <= def.against || lift <= 0.1) return 'against';
  return 'unclear';
}
/** A link goes quiet when no day with both of its signals has been seen for this many days (13 Dec 2026 review,
 *  year.md "A separate learning experiment": with no observations after day 180 it stayed active until day 365). */
export const SILENT_DAYS = 30;
/** The last day with both of a link's signals logged (default: sleep and energy), or null. */
export function lastPaired(M, id = LINK, E = null) {
  const def = defOf(id); let last = null;
  for (const e of E || Object.entries(M.rows).map(([k, r]) => ({ k, r, prev: M.rows[keyOf(dayIndex(k) - 1)] }))) if (isNum(def.value(e)) && def.outcome(e.r) != null && (!last || e.k > last)) last = e.k;
  return last;
}
const silentSince = (M, day, id = LINK, E = null) => { const l = lastPaired(M, id, E); return !l || dayIndex(day) - dayIndex(l) > SILENT_DAYS; };
/** Weekly review of every link: recent 56 days lead; the long history can only support, never override, a recent 'against'. */
function review(M, day) {
  M.reviews++;
  const E = entries(M, day), T = LINKS.map(def => ({ def, rc: counts(M, day, 56, def, E), lc: counts(M, day, 182, def, E) }));
  // False-discovery check across the whole family of links, separately for the recent and the long windows.
  // Never looser than ALPHA_CAP. Each link is looked at every week (about 50 looks a year, on overlapping windows), and
  // in a family this small one strong real link (p near 1e-6) would otherwise lift the bar for the others. Year study,
  // 14 Dec 2026, invented people with no "sleep → session done" link: plain BH flagged 43 of 1,000, a q/m cap 30,
  // this cap 1, while "sleep → energy" discovery was unchanged (tools/yearstudy/engine-eval.mjs).
  const cap = ALPHA_CAP;
  const thrR = Math.min(cap, bhThreshold(T.map(x => pOf(x.rc)), FDR_Q, LINKS.length)), thrL = Math.min(cap, bhThreshold(T.map(x => pOf(x.lc)), FDR_Q, LINKS.length));
  for (const { def, rc, lc } of T) reviewLink(M, day, def, rc, lc, thrR, thrL, E);
}
function reviewLink(M, day, def, rc, lc, thrR, thrL, E) {
  const id = def.id, S0 = M.links[id];
  // Silence: nothing new to judge by. An active link fades (it needs fresh support to show again), a candidate goes.
  if (S0 && ['active', 'candidate'].includes(S0.status) && silentSince(M, day, id, E) && ['active', 'candidate'].includes(S0.status)) {
    S0.history.push({ day, from: S0.status, to: S0.status === 'active' ? 'fading' : 'none', why: 'no recent logs' });
    S0.status = S0.status === 'active' ? 'fading' : 'none'; S0.since = day; S0.streak = 0; S0.checked = day;
    if (S0.history.length > 24) S0.history.splice(0, S0.history.length - 24);
    return;
  }
  const recent = judge(rc, def, thrR), long = judge(lc, def, thrL);
  const fb = M.feedback[id];
  let vote = recent === 'support' || (recent !== 'against' && recent !== 'sparse' && long === 'support') ? 1 : recent === 'against' ? -1 : 0;
  // New evidence: a second supporting review only counts if a factor day arrived after the last one that counted.
  if (vote === 1 && S0?.streak >= 1 && S0.lastSupport && !(rc.last && rc.last > S0.lastSupport)) vote = 0;
  if (!M.links[id] && vote === 0) return; // nothing to keep until there is some evidence either way
  const L = M.links[id] ||= { id, status: 'none', streak: 0, since: null, history: [] };
  L.streak = vote === 0 ? L.streak : Math.sign(L.streak) === vote ? L.streak + vote : vote;
  if (vote === 1) L.lastSupport = day;
  L.counts = rc.slice(0, 4); L.p = Math.round(pOf(rc) * 1e4) / 1e4; L.checked = day;
  const to = s => { if (L.status !== s) { L.history.push({ day, from: L.status, to: s }); L.status = s; L.since = day; } };
  if (L.status === 'none' || L.status === 'retired') { if (L.streak >= 2) to('active'); else if (L.streak === 1) to(L.status === 'retired' ? 'retired' : 'candidate'); }
  else if (L.status === 'candidate') { if (L.streak >= 2) to('active'); else if (L.streak < 0) to('none'); }
  else if (L.status === 'active') { if (L.streak <= -1) to('fading'); }
  else if (L.status === 'fading') { if (L.streak <= -2) to('retired'); else if (L.streak >= 1) to('active'); }
  if (L.history.length > 24) L.history.splice(0, L.history.length - 24);
  if (fb?.verdict === 'reject' && L.status === 'active' && day < fb.until) L.hidden = true; else delete L.hidden;
}
/** Active, not hidden by the person: this is what may be shown. With `day`, also not gone quiet (no day with both
 *  signals in the last SILENT_DAYS days), so a link is never shown on old evidence between two weekly reviews. */
export const linkOn = (M, id = LINK, day = null) => M.links[id]?.status === 'active' && !M.links[id].hidden && M.feedback[id]?.verdict !== 'hide'
  && !(M.feedback[id]?.verdict === 'reject' && day && day < M.feedback[id].until) && !(day && defOf(id) && silentSince(M, day, id));
/** Links that may be described to a linked coach: active, shown to the person, and never mood, energy, stress or cycle
 *  (LINKS[].coach). The personal model itself is never in the coach copy; this is the only door, and it is narrow. */
export function coachLinks(M, day) {
  return LINKS.filter(d => d.coach && linkOn(M, d.id, day)).map(d => ({ id: d.id, text: d.text, since: M.links[d.id].since }));
}
/** Has the person hidden this link, or rejected it within the last 90 days? Every reader of the same link (the
 *  pattern cards in js/brain-patterns.js too) must honour this. */
export function linkHidden(M, id = LINK, day = null) {
  const f = M?.feedback?.[id];
  return f?.verdict === 'hide' || (f?.verdict === 'reject' && (!day || !f.until || day < f.until));
}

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
/** Share of a slot's planned sessions that must have an answer before a number is shown (else a summary). At 0.95 an
 *  unanswered day can shift the number by at most about 5 points, and the text says how many were left out. */
export const COVER_MIN = 0.95;
export function predict(M, day, slot) {
  const P = M.pred, i = slot === 'pm' ? 1 : 0, n = P.all[i][1];
  if (M.descriptiveOnly) return { what: 'activity logged', state: 'descriptive', n };
  if (n < 8) return { what: `session done (${slot})`, state: 'insufficient', n, need: 8 - n };
  const done = P.all[i][0];
  // Selective reporting (master brief, 13 Dec 2026): if many planned sessions in this slot were never answered, the
  // logged ones are not a fair sample (people log the days that went well). Unanswered days never raise the chance:
  // below 80% coverage the app gives a summary of what is known instead of a number, and never asks for more logs.
  const slotName = slot === 'pm' ? 'pm' : 'am', unknown = Object.values(M.rows).reduce((a, r) => a + (r?.opps || []).filter(x => x.slot === slotName && x.status === 'unknown').length, 0);
  const coverage = n + unknown ? n / (n + unknown) : 0;
  if (unknown && coverage < COVER_MIN) return { what: `session done (${slot})`, state: 'descriptive', n, unknown, coverage: Math.round(coverage * 100) / 100,
    text: `${done} done, ${n - done} not done, ${unknown} with no answer. Too many days have no answer to give a fair chance, so this is a summary, not a prediction.` };
  if (done === n) return { what: `session done (${slot})`, state: 'descriptive', n, text: `${n} ${slot === 'pm' ? 'afternoon/evening' : 'morning'} sessions logged. No confirmed misses, so there is no rate to predict from.` };
  // 13 Dec 2026 review (coach.md C3): the number comes from answered days only and unanswered days never move it
  // (they used to multiply it down while the text said they were left out). Coverage is reported beside it, and below
  // COVER_MIN there is no number at all, so unanswered days can neither lower nor raise what is shown.
  const p = mixP(P, dayIndex(day), i);
  const calibrated = P.n >= 60 && P.brier / P.n < (P.brierFrozen / P.n) * 0.97;
  return { what: `session done (${slot})`, horizon: '24h', p: Math.round(p * 100) / 100, n, unknown, coverage: Math.round(coverage * 100) / 100, basis: `${n} logged ${slot === 'pm' ? 'afternoon/evening' : 'morning'} sessions`, calibrated, confidence: n >= 30 && calibrated ? 'moderate' : 'low', expires: keyOf(dayIndex(day) + 1), limits: unknown ? `From your own logs only; ${unknown} day${unknown === 1 ? '' : 's'} with no answer ${unknown === 1 ? 'is' : 'are'} left out of this number.` : 'From your own logs only; days you did not log are left out.' };
}
/** Keep what the app actually said, as it said it. Rebuilds and corrections never rewrite this log. */
export function recordPrediction(M, day, slot, at = Date.now()) {
  const x = predict(M, day, slot), said = (M.said ||= []);
  said.push({ day, slot, at, state: x.state || 'ok', p: x.p ?? null, n: x.n, v: LEARN_VERSION, labels: M.labels || 0 });
  if (said.length > 200) said.splice(0, said.length - 200);
  return x;
}
/** The engine's raw chance for a slot, even with little data (for evaluation harnesses; the app uses predict()). */
export const chance = (M, day, slot) => mixP(M.pred, dayIndex(day), slot === 'pm' ? 1 : 0);
/** Prequential scores: mean Brier for the engine and the frozen comparator, plus a reliability table. */
export function scores(M) {
  const P = M.pred; if (!P.n) return { n: 0 };
  return { n: P.n, labels: M.labels || 0, brier: P.brier / P.n, frozen: P.brierFrozen / P.n, bins: P.bins.map(([k, sp, sy]) => k ? { n: k, said: sp / k, happened: sy / k } : { n: 0 }) };
}

// ── 5. Schedule changes (morning → evening) ───────────────────────────────────────────────────────────────────────
/** Compare where done sessions fell in the last 28 days vs the 28 before. A person's own "my schedule changed" wins. */
export function scheduleShift(M, day) {
  if (M.schedule?.told && dayIndex(day) - dayIndex(M.schedule.day) < 28) return { slot: M.schedule.slot, source: 'you told us' };
  const t = dayIndex(day), win = [[0, 0], [0, 0]];
  for (const [k, r] of Object.entries(M.rows)) {
    const a = t - dayIndex(k); if (a < 0 || a >= 56) continue;
    for (const o of resolved(r)) if (o.y === 1) win[a < 28 ? 0 : 1][o.slot === 'pm' ? 1 : 0]++;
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
  if (M.descriptiveOnly) return null;
  const t = dayIndex(day), half = [[[0, 0], [0, 0]], [[0, 0], [0, 0]]], all = [[0, 0], [0, 0]];
  for (const [k, r] of Object.entries(M.rows)) {
    const a = t - dayIndex(k); if (a < 0 || a >= 56) continue;
    for (const o of resolved(r)) { const i = o.slot === 'pm' ? 1 : 0; half[a < 28 ? 0 : 1][i][0] += o.y; half[a < 28 ? 0 : 1][i][1]++; all[i][0] += o.y; all[i][1]++; }
  }
  const rate = ([y, n]) => (y + 1) / (n + 2), gap = c => rate(c[0]) - rate(c[1]), g = gap(all);
  const agree = half.every(h => h.every(c => c[1] >= 4) && Math.sign(gap(h)) === Math.sign(g) && Math.abs(gap(h)) >= 0.1);
  const misses = all[0][1] - all[0][0] + all[1][1] - all[1][0];
  if (all[0][1] < 8 || all[1][1] < 8 || misses < 4 || Math.abs(g) < 0.25 || !agree) return null; // no confirmed misses: no rate to compare
  if (M.lastOffer && t - dayIndex(M.lastOffer.day) < 56 && M.lastOffer.slot === (g > 0 ? 'am' : 'pm')) return null;
  return { slot: g > 0 ? 'am' : 'pm', counts: all };
}
/** Record that an offer was shown (and the answer, if any): 'yes', 'no' or 'later'. */
export function offerShown(M, day, slot, answer = null) { M.lastOffer = { day, slot, answer }; }

// The "suggest" path (14 Dec 2026 5/5 work (learning)). Built end to end, switched OFF: LEARN_FLAGS.suggest stays false
// until QK decides. Time-of-day offers only: never a dose, food, health or safety change, never automatic. The person
// answers Accept, Not now or Never, and an accepted or refused offer can be undone.
export const OFFER_TIME = Object.freeze({ am: '07:00', pm: '18:00' }); // the planned time an accepted offer sets
/** Today's offer, or null. null whenever the flag is off, the person said Never, or the evidence is not clear. */
export function suggestion(M, day, flags = LEARN_FLAGS) {
  if (!flags?.enabled || !flags.suggest || !M || M.offersOff) return null;
  const o = timingOffer(M, day); if (!o) return null;
  const [[ay, an], [py, pn]] = o.counts, am = o.slot === 'am';
  return { kind: 'time', slot: o.slot, time: OFFER_TIME[o.slot],
    text: am ? 'Your morning sessions get done more often than later ones. Move your usual training time to the morning?' : 'Your afternoon and evening sessions get done more often than morning ones. Move your usual training time to later in the day?',
    evidence: `Last 8 weeks: ${ay} of ${an} morning sessions done, ${py} of ${pn} later in the day. From your own logs; days with no answer are left out.`,
    can: ['accept', 'later', 'never'] };
}
/** The person's answer: 'accept' (prev = the planned time before, kept for Undo), 'later' (not again for 8 weeks) or
 *  'never' (no time offers at all until they undo it). Returns the record. */
export function answerOffer(M, day, slot, answer, prev = null) {
  if (!['accept', 'later', 'never'].includes(answer)) return null;
  M.lastOffer = { day, slot, answer, prev: answer === 'accept' ? prev ?? null : null };
  if (answer === 'never') M.offersOff = true;
  return M.lastOffer;
}
/** Undo the last answer. Returns { answer, prev } (what to put back) or null. The offer stays quiet for 8 weeks. */
export function undoOffer(M) {
  const o = M.lastOffer; if (!o || o.answer === 'undone') return null;
  const out = { answer: o.answer, prev: o.prev ?? null };
  if (o.answer === 'never') delete M.offersOff;
  o.answer = 'undone'; delete o.prev;
  return out;
}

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
  return M.decisions.filter(x => x.changes.length).map(x => ({ ...x, done: daySummary(M.rows[x.day]).done, rpe: M.rows[x.day]?.rpe ?? null }));
}

// ── 7. How mature is the model, per area (its own evidence each; never forced to 5) ───────────────────────────────
/** The person's answer after a self-chosen wellbeing tool: 'better' | 'same' | 'worse' | 'skip' | 'off' (don't suggest). */
export function toolFeedback(M, tool, answer, day) {
  const T = ((M.tools ||= {})[tool] ||= { better: 0, same: 0, worse: 0, skip: 0, off: false, history: [] });
  if (answer === 'off') T.off = true; else if (answer === 'on') T.off = false; else if (answer in T) T[answer]++;
  T.history.push({ day, answer }); if (T.history.length > 40) T.history.shift();
  return T;
}
/**
 * Per area, levels 1–5 with the evidence for each step (maturityDetail). Recovery: baselines, a sustained link, the
 * person confirming it, then seeing it change. Wellbeing: access and control, not prediction: baselines, the person
 * using the controls, tools rated useful, preferences that changed. Training: resolved sessions, credible misses, a
 * forecast that beats the frozen one, then outcomes over a schedule change.
 */
export function maturityDetail(M, day) {
  const s = k => signal(M, k, day), P = M.pred;
  const base = k => !!s(k).baseline && s(k).missing <= 0.5;
  const sustained = id => M.links[id]?.status === 'active' && dayIndex(day) - dayIndex(M.links[id].since) >= 14;
  const changedLink = Object.values(M.links).some(l => l.history.some(h => h.to === 'retired' || (h.from === 'fading' && h.to === 'active')));
  const tools = Object.values(M.tools || {}), rated = tools.reduce((a, t) => a + t.better + t.same + t.worse, 0);
  const prefChanged = tools.some(t => t.history.some((h, i) => i && h.answer !== t.history[i - 1].answer && (h.answer === 'off' || h.answer === 'worse')));
  const res = Object.values(M.rows).flatMap(resolved), misses = res.filter(x => !x.y).length;
  const calibrated = P.n >= 60 && P.brier < P.brierFrozen * 0.95;
  const outcomesN = outcomes(M).filter(o => o.done != null).length;
  const steps = {
    recovery: [['a baseline for sleep or HRV', base('sleep') || base('hrv') || base('rmssd')], ['a link that has held 2+ weeks', sustained(LINK)], ['you confirmed it', M.feedback[LINK]?.verdict === 'confirm' && (s('sleep').confidence === 'good' || s('hrv').confidence === 'good')], ['seen to change and come back or retire', changedLink]],
    wellbeing: [['a baseline for energy, mood or stress', base('energy') || base('mood') || base('stress')], ['you used the controls (confirm, hide, rate a tool)', Object.keys(M.feedback).length > 0 || rated >= 3], ['10+ tool ratings, one helping repeatedly', rated >= 10 && tools.some(t => t.better >= 2)], ['a preference that changed and was respected', prefChanged]],
    training: [['14+ sessions with a known outcome', res.length >= 14], ['a time-of-day change, or 28+ outcomes with 4+ confirmed misses', !!scheduleShift(M, day) || (res.length >= 28 && misses >= 4)], ['a forecast that beats the frozen one', calibrated], ['10+ plan changes with outcomes, and a change seen', outcomesN >= 10 && (changedLink || !!M.schedule?.told || !!M.lastOffer?.answer)]],
  };
  const out = {};
  for (const [k, st] of Object.entries(steps)) { let l = 1; for (const [, ok] of st) { if (!ok) break; l++; } out[k] = { level: l, next: st[l - 1]?.[0] || null, steps: st.map(([what, ok]) => ({ what, ok: !!ok })) }; }
  return out;
}
export function maturity(M, day) { const d = maturityDetail(M, day); return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.level])); }

// ── 8. "What I've learned about you" (plain words, with the evidence) ─────────────────────────────────────────────
export function insights(M, day) {
  const out = [];
  for (const def of LINKS) { const L = M.links[def.id]; if (L && linkOn(M, def.id, day)) out.push({ id: def.id, kind: 'link', area: def.area, text: def.text, evidence: def.ev(L.counts), since: L.since, can: ['confirm', 'reject', 'hide'] }); }
  const sh = scheduleShift(M, day);
  if (sh && sh.source === 'your logs') out.push({ id: 'schedule', kind: 'schedule', text: sh.slot === 'pm' ? 'Lately you train more in the afternoon or evening than in the morning.' : 'Lately you train more in the morning than later in the day.', evidence: `Last 4 weeks: ${sh.now[0]} morning, ${sh.now[1]} later. The 4 weeks before: ${sh.before[0]} morning, ${sh.before[1]} later.`, since: day, can: ['confirm', 'reject'] });
  for (const k of ['sleep', 'energy', 'stress']) {
    const g = signal(M, k, day);
    if (g.baseline && g.trend != null && g.baseline.spread > 0 && Math.abs(g.trend) >= g.baseline.spread) out.push({ id: `trend.${k}`, kind: 'trend', text: `Your ${k === 'sleep' ? 'sleep' : k} this week is ${g.trend > 0 ? 'higher' : 'lower'} than your usual.`, evidence: `Last 7 days ${g.layers.immediate.mean.toFixed(1)} vs ${g.layers.short.mean.toFixed(1)} over the 7 weeks before (${g.layers.short.n} days).`, since: day, can: ['hide'] });
  }
  return out.filter(x => M.feedback[x.id]?.verdict !== 'hide');
}
/** Links that used to hold and stopped (shown under "No longer true"). */
const NO_LONGER = { 'sleep-energy': 'Short nights no longer go with low energy for you', 'sleep-done': 'Short nights no longer go with skipped sessions for you',
  'load-sore': 'Harder sessions no longer go with next-day soreness for you', 'steps-mood': 'Fewer steps no longer go with low mood for you', 'protein-feel': 'Lower-protein days no longer go with harder sessions for you' };
export const retired = M => Object.values(M.links).filter(l => l.status === 'retired').map(l => ({ id: l.id, since: l.since, text: NO_LONGER[l.id] || l.id }));

/** Withdrawal of everything: wipe all that was learned, the digest and the feedback. The app's own logs have their own
 *  delete paths. `day` (YYYY-MM-DD) is kept as M.forgotOn: nothing logged before it is read again, by the model
 *  (js/personal-model-app.js) or by the pattern cards (js/brain-patterns.js), so "forget" reaches every reader. */
export function forget(M, day = null) { for (const k of Object.keys(M)) delete M[k]; Object.assign(M, newModel(null), day ? { forgotOn: day } : {}); return M; }
/**
 * Withdrawal of one kind of data (e.g. Apple Health switched off): remove those fields from every stored day and
 * re-learn from what is left, so a revoked source can never come back through the model. Feedback is kept.
 */
// A field may name its origin, 'sleep:health' or 'sleep:checkin' (13 Dec 2026 review, coach.md C3): device sleep and
// self-reported sleep are withdrawn independently, across every stored day. Sleep with no recorded origin goes with either.
export function purge(M, fields) {
  for (const r of Object.values(M.rows)) for (const f of fields) {
    const [name, origin] = String(f).split(':');
    if (origin) { if (name === 'sleep' && (!r.sleepSource || r.sleepSource === origin)) { delete r.sleep; delete r.sleepSource; } continue; }
    if (f === 'done' || f === 'slot') { delete r.opps; delete r.opportunities; } else delete r[f]; if (f === 'sleep') delete r.sleepSource;
  }
  if (fields.includes('slot') || fields.includes('done')) { delete M.forecasts; delete M.evaluations; delete M.lastOffer; M.schedule = null; }
  for (const k of Object.keys(M.rows)) if (!Object.keys(M.rows[k]).length) delete M.rows[k];
  return rebuild(M);
}
