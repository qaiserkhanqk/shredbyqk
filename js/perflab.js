// Performance Lab, coach first. An athlete (or the club analyst) films one side-on video in the app; the server
// (server/body3d: SAM 3D Body + MHR + OpenSim, js/server3d.js) returns joint angles; the app drafts the athlete's
// version on its own (findings, a corrective programme, a retest date) from the rule table in js/perflab-rules.js.
// The FULL report and the draft go to the coach. The coach checks it and taps "Approve & send" (light edits
// allowed). Only then does the athlete see anything: the findings, the programme and their own progress.
// The athlete never sees the full report, the flags, the "why" numbers or an unapproved draft.
//
// Pure functions over a small database object, the same shape as the Supabase tables in
// supabase/migrations/20261210_perflab.sql, so the permission rules are unit tested here (tests/perflab.test.mjs)
// and enforced again by row-level security on the server. Local-only fallback: the object lives in localStorage
// (PERF_KEY) so the whole flow works on one device now, for demos.
// Wording: coaching and screening estimates, never a diagnosis; angles are "about"; no promised results.
import { MATTERS, RULES, RETEST, FINDINGS, GOOD_LINES, BANNED, WEAK_LINK, COVER_GRACE_DAYS } from './perflab-rules.js';
import { ageNow } from './aigate.js';
import { indexAtKneeBend } from './lab3d.js';
import { fromDeepResult } from './measure-envelope.js';

export const PERF_KEY = 'shred_perflab_v1';
export const PRESETS = { squat: 'Squat', sprint: 'Sprint', bowling: 'Fast bowling', kick: 'Kick', body: 'Whole-body report', other: 'Other movement' };
export const CONSENT_VERSION = 1;
export const ADULT_CONSENT = 'Your side-on video is sent to the app’s server, turned into joint-angle estimates and deleted straight away. Your coach sees the full report first and sends you a short plan. These are coaching and screening estimates, not a medical test.';
export const PARENT_CONSENT = 'Under 18: a parent or guardian must agree before any video is sent. The video is deleted after reading; the numbers go to the club coach only.';
export const SENT_LINE = 'Sent to your coach for review.';
// A sample is never sent anywhere (review 04E): it says so, rather than implying a coach received it (19 Dec 2026).
export const LOCAL_LINE = 'Saved on this phone. It has not been sent to a coach.'; // 23 Dec 2026: nothing left the phone
export const SAMPLE_LINE = 'Sample saved on this phone only. It was not sent to a club coach.';
const DAY = 864e5;
const SIDE = { L: 'left', R: 'right' };
const round = v => Math.round(+v);
const fin = v => v != null && Number.isFinite(+v);

/* ---------- Age and consent ---------- */

/** Whole years, from a date of birth (YYYY-MM-DD) or the app profile's { age, ageSetAt }; null when unknown. */
export function ageOf(a, now = Date.now()) {
  if (a?.dob) {
    const b = new Date(a.dob + 'T00:00:00Z'), n = new Date(now);
    if (isNaN(b)) return null;
    let y = n.getUTCFullYear() - b.getUTCFullYear();
    if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate())) y--;
    return y >= 0 ? y : null;
  }
  return ageNow(a, now);
}

/** May a video of this athlete be sent? { ok, need: null | 'age' | 'parent' | 'adult', minor } */
export function uploadGate(a, now = Date.now()) {
  const age = ageOf(a, now);
  if (age == null) return { ok: false, need: 'age', minor: null };
  if (age < 18) return a.parentConsentAt > 0 ? { ok: true, need: null, minor: true } : { ok: false, need: 'parent', minor: true };
  return a.adultConsentAt > 0 && a.consentVersion === CONSENT_VERSION ? { ok: true, need: null, minor: false } : { ok: false, need: 'adult', minor: false };
}
export const giveAdultConsent = (a, now = Date.now()) => (ageOf(a, now) >= 18 ? { ...a, adultConsentAt: now, consentVersion: CONSENT_VERSION } : a);
export function recordParentConsent(a, by, now = Date.now()) {
  const name = String(by || '').trim();
  if (!name) throw new Error('Add the parent or guardian’s name.');
  return { ...a, parentConsentAt: now, parentConsentBy: name.slice(0, 80) };
}
export const withdrawConsent = a => ({ ...a, adultConsentAt: null, consentVersion: null, parentConsentAt: null, parentConsentBy: null });

/* ---------- The full report (coach only) ---------- */

/** Every 'step'-th point so a curve is at most n points. */
const thin = (arr, n) => { if (!Array.isArray(arr)) return []; const s = Math.max(1, Math.ceil(arr.length / n)); return arr.filter((_, i) => i % s === 0).map(v => (fin(v) ? Math.round(v * 10) / 10 : null)); };

/** Server result (server/body3d report) → the report stored for the coach. Numbers only, no video. */
export function buildReport(result, { preset = 'squat', arm = 'R' } = {}) {
  const s = result?.summary || {}, ser = result?.series || {};
  const curves = {}, unmeasured = new Set((s.rows || []).filter(r => r.measured === false).map(r => r.k));
  if (Array.isArray(ser.t)) { curves.t = thin(ser.t, 120); for (const k of Object.keys(ser)) if (k !== 't' && !unmeasured.has(k)) curves[k] = thin(ser[k], 120); }
  const out = {
    preset, presetName: PRESETS[preset] || PRESETS.other, arm, engine: result?.engine?.name || 'SAM 3D Body + OpenSim (server)', ...(result?.sample ? { sample: true } : {}),
    key: s.key ? { label: s.key.label, t: s.key.t ?? null } : null,
    // 26 Dec 2026 (audit M13): a row the server marked as not measured keeps its mark and loses any number left in it, so no
    // table, headline, comparison, curve, rule or drill can read it.
    rows: (s.rows || []).map(r => (r.measured === false ? { k: r.k, name: r.name, min: null, max: null, range: null, at: null, measured: false } : { k: r.k, name: r.name, min: r.min, max: r.max, range: r.range, at: r.at ?? null })),
    sides: (s.asym || []).filter(x => !(SIDE_KEYS[x.name] || []).some(k => unmeasured.has(k))).map(x => ({ name: x.name, left: x.left, right: x.right, diff: x.diff, pct: x.pct })),
    flags: (s.flags || []).filter(f => !(/^Bowling elbow/.test(f) && unmeasured.has('elbow' + arm))), notes: [...(s.notes || [])], curves,
    info: result?.info ? { frames: result.info.frames, duration: result.info.duration, trackedFraction: result.info.trackedFraction } : null,
    ...deepPart(result?.deep),
  };
  // Measurement envelope (js/measure-envelope.js): per-value source, timing, uncertainty method and use permissions.
  // Additive; only for Deep analysis results. Older servers send no timing record, which reads as 'unknown'.
  if (result?.deep) { const env = fromDeepResult(result); if (env) out.measurement = env; }
  if (out.runRows) { out.rows.push(...out.runRows); delete out.runRows; }
  return out;
}

/** Running numbers from a slow-motion Deep analysis clip become ordinary rows, so the sprint rules can read them. */
const RUN_ROWS = [['overstrideCm', 'Overstride at foot strike (cm)', 'overstrideCm'], ['shinStrikeDeg', 'Shin angle at foot strike', 'shinDeg'], ['contactMs', 'Ground contact time (ms)', 'contactMs']];

/** Deep analysis extras (server/deep): how it was measured, how sure we are per angle, what was hidden, key events. */
function deepPart(d) {
  if (!d || typeof d !== 'object') return {};
  const rel = {};
  for (const [k, r] of Object.entries(d.reliability || {})) if (r && typeof r === 'object') rel[k] = { name: r.name || null, sd: fin(r.sd) ? +(+r.sd).toFixed(1) : null, level: r.level || null, shown: r.shown !== false, note: r.note || null };
  const run = d.events?.running;
  const runRows = run?.available ? RUN_ROWS.filter(([, , src]) => fin(run[src])).map(([k, name, src]) => ({ k, name, min: run[src], max: run[src], range: 0, at: run[src] })) : [];
  return {
    deep: { method: d.method || null, methodText: d.methodText || '', grade: d.grade || 'coaching and screening grade estimate', hidden: [...(d.hidden || [])], reliability: rel, events: d.events || {} },
    ...(runRows.length ? { runRows } : {}),
  };
}

/**
 * A measurement at about 60° of knee bend (same side's knee) on the way down to the key moment, read from the stored
 * curves. null when there are no curves or the knee never came near 60°.
 */
export function atKneeBend(report, k) {
  const c = report?.curves, side = k.slice(-1), knee = c?.['knee' + side], vals = c?.[k];
  if (!Array.isArray(knee) || !Array.isArray(vals) || (side !== 'L' && side !== 'R')) return null;
  let end = knee.length - 1;
  if (report.key?.t != null && Array.isArray(c.t) && c.t.length) end = c.t.reduce((b, t, i) => (Math.abs(t - report.key.t) < Math.abs(c.t[b] - report.key.t) ? i : b), 0);
  else end = knee.reduce((b, v, i) => (fin(v) && (!fin(knee[b]) || v > knee[b]) ? i : b), 0);
  const i = indexAtKneeBend(knee, end); if (i < 0) return null;
  return fin(vals[i]) ? +vals[i] : null;
}

/**
 * May this measurement be used at all? One check shared by the cards, key numbers, rules, good lines and the release
 * check (13 Dec 2026 review, movement.md: a row the server marked hidden and unreliable still made a headline and three
 * drills). Explicit hidden or not-shown status beats a number in the row.
 */
export function usable(report, k) {
  const r = report?.rows?.find(x => x.k === k); if (!r) return false;
  if ((report.deep?.hidden || []).includes(k)) return false;
  if (report.deep?.reliability?.[k]?.shown === false) return false;
  if (r.measured === false) return false;
  return [r.min, r.max, r.at].some(fin);
}
/** Keys of the rows that may be used. */
export const usableKeys = report => (report?.rows || []).map(r => r.k).filter(k => usable(report, k));
// Left/right comparisons and the rows they are made from.
const SIDE_KEYS = { 'Knee bend': ['kneeL', 'kneeR'], 'Hip bend': ['hipL', 'hipR'], 'Knee alignment': ['valgusL', 'valgusR'] };
const sideUsable = (report, x) => { const ks = SIDE_KEYS[x.name]; return fin(x.diff) && (!ks || ks.every(k => usable(report, k))); };
// Movements with a key moment (deepest point, ball release). For these, 'key' means that moment only.
const KEYED = ['squat', 'bowling'];

/** The value of a measurement: at the key moment, max / min over the clip, or at about 60° of knee bend ('knee60'). */
export function metricValue(report, k, moment = 'key') {
  const r = report?.rows?.find(x => x.k === k); if (!r || !usable(report, k)) return null;
  if (moment === 'knee60') return atKneeBend(report, k);
  // A missing key-moment value is unknown: it is never replaced by the clip's maximum (13 Dec 2026 review).
  const v = moment === 'min' ? r.min : moment === 'max' ? r.max : r.at;
  return fin(v) ? +v : null;
}

const HEADLINE = { squat: ['kneeL', 'kneeR', 'trunkLean'], sprint: ['hipL', 'hipR', 'trunkLean'], bowling: ['sideBend', 'separation', 'kneeL', 'kneeR'], kick: ['hipL', 'hipR', 'separation'], other: ['kneeL', 'kneeR', 'trunkLean'] };
/** A few numbers to track over time: [{ k, label, v }] (rounded). */
export function keyNumbers(report) {
  const keys = HEADLINE[report?.preset] || HEADLINE.other;
  const moment = KEYED.includes(report?.preset) ? 'key' : 'max';
  return keys.map(k => { const r = report.rows.find(x => x.k === k); const v = metricValue(report, k, moment); return r && v != null ? { k, label: r.name, v: round(v) } : null; }).filter(Boolean);
}

/* ---------- The automatic draft (rule table) ---------- */

const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const applies = (rule, preset) => !rule.when?.length || rule.when.includes(preset);
const passes = (v, test) => (test.gt != null ? v > test.gt : test.lt != null ? v < test.lt : false);
const over = (v, test) => Math.abs(v - (test.gt ?? test.lt));
const metricName = (report, k) => report.rows.find(r => r.k === k)?.name || k;

/** Does this rule fire on this report? Returns { v, why, side, extra } or null. */
export function evaluate(rule, report) {
  if (!applies(rule, report.preset)) return null;
  if (rule.flagMatch) {
    const f = report.flags.find(x => rule.flagMatch.test(x)); if (!f) return null;
    const m = f.match(/about (\d+)/); const v = m ? +m[1] : null;
    return { v, why: `Server flag: “${f}”`, side: null };
  }
  const metrics = Array.isArray(rule.metric) ? rule.metric : [rule.metric];
  if (metrics[0].startsWith('asym:')) {
    const x = report.sides.find(s => s.name === metrics[0].slice(5)); if (!x || !sideUsable(report, x)) return null;
    if (!(x.diff > rule.test.gt && (rule.test.pct == null || x.pct >= rule.test.pct))) return null;
    const weak = x.left < x.right ? 'L' : 'R';
    return { v: round(x.diff), side: weak, metrics: SIDE_KEYS[x.name] || [], extra: { weak: SIDE[weak], strong: SIDE[weak === 'L' ? 'R' : 'L'] }, score: over(x.diff, rule.test),
      why: `${x.name}: left about ${round(x.left)}°, right about ${round(x.right)}°, a ${round(x.diff)}° (${x.pct}%) difference (rule: more than ${rule.test.gt}° and ${rule.test.pct}%).` };
  }
  // Several metrics (e.g. knee L and R for depth): the one furthest past the threshold.
  let best = null;
  for (const k of metrics) {
    let v = metricValue(report, k, rule.moment || 'key'); if (v == null) continue;
    if (rule.absolute) v = Math.abs(v);
    if (!passes(v, rule.test)) continue;
    const sc = over(v, rule.test); if (!best || sc > best.score) best = { k, v, score: sc };
  }
  // A list of alternatives (valgus OR hip in/out) is one measurement; a list of sides (knee L, knee R) fires on either.
  if (!best) return null;
  const when = rule.moment === 'max' ? 'highest over the clip' : rule.moment === 'min' ? 'lowest over the clip' : rule.moment === 'knee60' ? 'about 60° of knee bend on the way down' : (report.key?.label?.toLowerCase() || 'key moment');
  return { v: round(best.v), side: rule.side || null, score: best.score, k: best.k, metrics: [best.k],
    why: `${metricName(report, best.k)}: about ${round(best.v)}${rule.unit ?? '°'} at the ${when} (rule: ${rule.test.gt != null ? 'more than ' + rule.test.gt : 'less than ' + rule.test.lt}${rule.unit ?? '°'}).` };
}

/** Programme for a rule and movement: the movement's list, else the default. */
export const drillsFor = (rule, preset) => (rule.drills?.[preset] || rule.drills?.default || []).map(d => ({ ...d }));

/**
 * The automatic draft for a report: 3–5 findings ordered by priority, each with its programme and a "why" line,
 * plus a retest date. Coach-only findings (athlete:false) are returned separately in coachFlags.
 * lib: { id → { name } } to drop drills that aren't in the library.
 */
export function draftFor(report, { lib = null, now = Date.now(), rules = RULES } = {}) {
  const hits = [], coachFlags = [];
  // No usable measurement (empty rows, nothing tracked, everything hidden): a retake or a manual review, with no praise
  // and no drills (13 Dec 2026 review, movement.md: empty rows produced two positive lines).
  const ok = usableKeys(report), unusable = (report?.rows || []).map(r => r.k).filter(k => !ok.includes(k));
  if (!ok.length || report?.info?.trackedFraction === 0) return { findings: [], coachFlags: [], retestAt: now + RETEST.soonerDays * DAY, rulesVersion: 1, retake: true, unusable };
  // A squat or bowling test whose key moment (deepest point, release) is unknown for every measurement: the rules read
  // that moment, so nothing can be judged and nothing can be praised either.
  if (KEYED.includes(report.preset) && !ok.some(k => fin(report.rows.find(r => r.k === k).at))) return { findings: [], coachFlags: [], retestAt: now + RETEST.soonerDays * DAY, rulesVersion: 1, retake: true, keyMissing: true, unusable };
  for (const rule of rules) {
    const e = evaluate(rule, report); if (!e) continue;
    const text = fill(rule.text, { v: e.v ?? '', side: SIDE[e.side] || '', ...(e.extra || {}) });
    if (rule.athlete === false) { coachFlags.push({ rule: rule.id, text, why: e.why }); continue; }
    const drills = drillsFor(rule, report.preset).filter(d => !lib || lib[d.id]);
    hits.push({ rule: rule.id, priority: rule.priority, score: e.score || 0, text, why: e.why, drills, swap: (rule.swap || []).filter(id => !lib || lib[id]), ...(e.metrics ? { metrics: e.metrics } : {}) });
  }
  // Knee-in on both sides, or ankle on both: keep both (they are side-specific programmes) but share drills once.
  hits.sort((a, b) => a.priority - b.priority || b.score - a.score);
  const findings = hits.slice(0, FINDINGS.max).map(({ score, ...f }) => f);
  // Few findings: add true, positive lines (no drills) to reach the minimum.
  if (findings.length < FINDINGS.min) for (const g of goodLines(report, findings)) { if (findings.length >= FINDINGS.min) break; findings.push(g); }
  const sooner = findings.some(f => f.priority === 1);
  const retestAt = now + (sooner ? RETEST.soonerDays : RETEST.days) * DAY;
  return { findings, coachFlags, retestAt, rulesVersion: 1, ...(unusable.length ? { unusable } : {}) };
}

function goodLines(report, have) {
  const ids = new Set(have.map(f => f.rule)), out = [];
  const sides = report.sides.filter(x => sideUsable(report, x));
  if (sides.length && !ids.has('asymKnee') && !ids.has('asymHip')) out.push({ rule: 'good:noAsym', priority: 9, text: GOOD_LINES.noAsym, why: sides.map(s => `${s.name}: ${round(s.diff)}° difference`).join('; '), drills: [], swap: [] });
  const knee = Math.max(metricValue(report, 'kneeL') ?? -1, metricValue(report, 'kneeR') ?? -1);
  if (report.preset === 'squat' && knee >= 80 && !ids.has('shallowSquat')) out.push({ rule: 'good:depth', priority: 9, text: fill(GOOD_LINES.depthOk, { v: round(knee) }), why: `Knee bend at the deepest point about ${round(knee)}°.`, drills: [], swap: [] });
  const lean = metricValue(report, 'trunkLean');
  if (report.preset === 'squat' && lean != null && lean <= 45 && !ids.has('trunkLeanSquat')) out.push({ rule: 'good:trunk', priority: 9, text: fill(GOOD_LINES.trunkOk, { v: round(lean) }), why: `Trunk lean at the deepest point about ${round(lean)}°.`, drills: [], swap: [] });
  // Sport-specific true lines: only when the matching rule did not fire and the number is on the good side of it.
  const line = (rule, key, v, why) => out.push({ rule, priority: 9, text: fill(GOOD_LINES[key], { v: round(v) }), why, drills: [], swap: [] });
  const hipMax = Math.max(metricValue(report, 'hipL', 'max') ?? -1, metricValue(report, 'hipR', 'max') ?? -1);
  if (report.preset === 'sprint' && hipMax >= 70 && !ids.has('kneeDriveSprint')) line('good:kneeDrive', 'kneeDriveOk', hipMax, `Hip bend at its highest about ${round(hipMax)}° (rule: under 70° is flagged).`);
  const leanMax = metricValue(report, 'trunkLean', 'max');
  if (report.preset === 'sprint' && leanMax != null && leanMax >= 15 && !ids.has('trunkUprightSprint')) line('good:trunkSprint', 'trunkSprintOk', leanMax, `Trunk lean at its most about ${round(leanMax)}° (rule: under 15° is flagged).`);
  const sb = metricValue(report, 'sideBend');
  if (report.preset === 'bowling' && sb != null && Math.abs(sb) <= 40 && !ids.has('sideBendBowling')) line('good:sideBend', 'sideBendOk', Math.abs(sb), `Side-bend at release about ${round(Math.abs(sb))}° (rule: over 40° is flagged).`);
  const sep = metricValue(report, 'separation', 'max');
  if (['bowling', 'kick'].includes(report.preset) && sep != null && Math.abs(sep) >= 20 && !ids.has('separationLow')) line('good:separation', 'separationOk', Math.abs(sep), `Hip–shoulder separation at its most about ${round(Math.abs(sep))}° (rule: under 20° is flagged).`);
  out.push({ rule: 'good:steady', priority: 9, text: GOOD_LINES.steady, why: 'Baseline for the next test.', drills: [], swap: [] });
  // Last resort, only when no rule fired at all: a plain "keep going" line with the usual retest interval.
  if (!have.length) out.push({ rule: 'good:maintain', priority: 9, text: fill(GOOD_LINES.maintain, { d: Math.round(RETEST.days / 7) }), why: 'No rule fired; retest on the usual interval.', drills: [], swap: [] });
  return out;
}

/* ---------- Coach edits and approval ---------- */

/** Check a draft before it goes to the athlete. lib: the exercise library. Returns a list of problems (empty = fine). */
export function checkDraft(draft, lib = null) {
  const errs = [], f = draft?.findings || [], unusable = draft?.unusable || [];
  if (draft?.retake) errs.push(draft.keyMissing ? 'The key moment of this test wasn\'t found, so nothing can be judged: ask for a retake or review the video yourself.' : 'No usable measurements in this test: ask for a retake or review the video yourself.');
  if (f.length < 1) errs.push('Add at least one finding.');
  if (f.length > FINDINGS.max) errs.push(`At most ${FINDINGS.max} findings.`);
  f.forEach((x, i) => {
    const t = String(x.text || '').trim();
    if (!t) errs.push(`Finding ${i + 1} is empty.`);
    if (t.length > 280) errs.push(`Finding ${i + 1} is too long (280 characters at most).`);
    const bad = t.match(BANNED); if (bad) errs.push(`Finding ${i + 1}: rephrase “${bad[0]}”. These are coaching estimates, not medical findings.`);
    for (const d of x.drills || []) if (lib && !lib[d.id]) errs.push(`Finding ${i + 1}: “${d.id}” isn’t in the exercise library.`);
    if ((x.drills || []).length > 4) errs.push(`Finding ${i + 1}: four exercises at most.`);
    const bad2 = (x.metrics || []).filter(k => unusable.includes(k));
    if (bad2.length) errs.push(`Finding ${i + 1} rests on a measurement that wasn't reliable enough to show (${bad2.join(', ')}). Remove it or retest.`);
  });
  if (!(draft?.retestAt > 0)) errs.push('Pick a retest date.');
  return errs;
}
export function editFinding(draft, i, text) { const d = structuredClone(draft); if (d.findings[i]) d.findings[i].text = String(text); return d; }
export function removeFinding(draft, i) { const d = structuredClone(draft); d.findings.splice(i, 1); return d; }
export function removeDrill(draft, i, j) { const d = structuredClone(draft); d.findings[i]?.drills.splice(j, 1); return d; }
export function swapDrill(draft, i, j, id) {
  const d = structuredClone(draft), f = d.findings[i]; if (!f?.drills[j]) return d;
  const old = f.drills[j].id; f.drills[j] = { ...f.drills[j], id };
  f.swap = [...(f.swap || []).filter(x => x !== id), old];
  return d;
}

/**
 * The athlete's version: findings (text only) and the programme, the retest date and the key numbers to track.
 * Nothing else from the report: no flags, no rows, no curves, no "why" lines, no coach-only findings.
 */
export function athleteVersion(test, draft, lib = null, { by = null, now = Date.now() } = {}) {
  return {
    testId: test.id, athleteId: test.athleteId, clubId: test.clubId, at: test.at, preset: test.preset, presetName: PRESETS[test.preset] || PRESETS.other,
    findings: draft.findings.map(f => ({ text: String(f.text).trim(), matters: MATTERS[f.rule] || null, weakLink: WEAK_LINK[f.rule] || null, drills: (f.drills || []).map(d => ({ id: d.id, name: lib?.[d.id]?.name || d.id, sets: d.sets, reps: d.reps, perWeek: d.perWeek })) })),
    retestAt: draft.retestAt, keyNumbers: (test.keyNumbers || []).map(k => ({ k: k.k, label: k.label, v: k.v })),
    releasedBy: by, releasedAt: now,
    // A sample keeps its origin through approval (journey brief check 11, 19 Dec 2026): the released version still
    // says "invented numbers", so it never looks like a real measurement once a coach has passed it on.
    ...(isSample(test) ? { sample: true } : {}),
  };
}

/** Invented demo numbers (sampleResult), at any stage: the test, its report or the released version. */
export const isSample = x => !!(x && (x.sample || x.report?.sample));

/**
 * The everyday weak links the coach's latest released programme already covers, and until when (its retest date plus
 * a grace period). { kinds: [], until: 0 } when there is none. reports: athleteView().reports (newest first).
 */
export function coachCovers(reports = [], now = Date.now()) {
  // A sample is a demonstration, not a programme: it never stands the app's own correctives down (journey brief check
  // 11, 19 Dec 2026). Only real released programmes count.
  const r = [...(reports || [])].filter(x => !isSample(x)).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  const until = r?.retestAt ? r.retestAt + COVER_GRACE_DAYS * DAY : 0;
  if (!r || now >= until) return { kinds: [], until: 0 };
  const kinds = [...new Set((r.findings || []).filter(f => f.drills?.length).map(f => f.weakLink || null).filter(Boolean))];
  return { kinds, until };
}

/* ---------- The database (local fallback; same shape as the Supabase tables) ---------- */
// db = { clubs: [{ id, name, ownerId, retestDays }], staff: [{ clubId, userId, role: 'coach'|'analyst' }],
//        athletes: [{ id, clubId, userId, name, dob | age+ageSetAt, team, position, heightCm, consent fields }],
//        tests: [{ id, clubId, athleteId, recordedBy, at, preset, engine, keyNumbers, report, draft, status }],
//        releases: [athleteVersion] }

export const emptyDb = () => ({ clubs: [], staff: [], athletes: [], tests: [], releases: [] });
let seq = 0;
const newId = p => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const isStaff = (db, uid, clubId) => db.clubs.some(c => c.id === clubId && c.ownerId === uid) || db.staff.some(s => s.clubId === clubId && s.userId === uid);
export const isCoach = (db, uid, clubId) => db.clubs.some(c => c.id === clubId && c.ownerId === uid) || db.staff.some(s => s.clubId === clubId && s.userId === uid && s.role === 'coach');
export const athleteOf = (db, uid) => db.athletes.filter(a => a.userId && a.userId === uid);
export const staffClubs = (db, uid) => db.clubs.filter(c => isStaff(db, uid, c.id));

/** Save a new test from the server result. by: who filmed (the athlete or club staff). Returns { db, test }. */
export function addTest(db, { athleteId, by, result, preset = 'squat', arm = 'R', lib = null, now = Date.now() }) {
  const a = db.athletes.find(x => x.id === athleteId); if (!a) throw new Error('Athlete not found.');
  if (!(a.userId === by || isStaff(db, by, a.clubId))) throw new Error('Only the athlete or their club staff can add a test.');
  const gate = uploadGate(a, now); if (!gate.ok) throw new Error('Consent is needed before a test can be sent.');
  const report = buildReport(result, { preset, arm });
  const test = { id: newId('t'), clubId: a.clubId, athleteId, recordedBy: by, at: now, preset, engine: report.engine, keyNumbers: keyNumbers(report), report, draft: draftFor(report, { lib, now }), status: 'review', ...(report.sample ? { sample: true } : {}) };
  return { db: { ...db, tests: [...db.tests, test] }, test };
}

/**
 * Save a whole-body report (js/combine/bodyreport.js: bodyReport + bodyDraft) for coach review, preset 'body'.
 * No video leaves the phone for this, so adults need no upload consent; under-18s still need the parent's or guardian's
 * agreement before anything goes to a coach (Performance Lab rule for minors). Nothing reaches the athlete until approve().
 */
export function addBodyReport(db, { athleteId, by, report, draft, keyNumbers: keys = [], now = Date.now() }) {
  const a = db.athletes.find(x => x.id === athleteId); if (!a) throw new Error('Athlete not found.');
  if (!(a.userId === by || isStaff(db, by, a.clubId))) throw new Error('Only the athlete or their club staff can add a report.');
  const age = ageOf(a, now);
  if (age == null) throw new Error('The athlete\'s age is needed first.');
  if (age < 18 && !(a.parentConsentAt > 0)) throw new Error('Under 18: a parent or guardian must agree first.');
  if (!report || !draft) throw new Error('Nothing to send yet.');
  const test = { id: newId('t'), clubId: a.clubId, athleteId, recordedBy: by, at: now, preset: 'body', engine: 'Phone tests and movement checks', keyNumbers: keys, report, draft: structuredClone(draft), status: 'review' };
  return { db: { ...db, tests: [...db.tests, test] }, test };
}

/** Tests the coach (or analyst) can see: their clubs only. Athletes get nothing from here. */
export const testsForStaff = (db, uid) => db.tests.filter(t => isStaff(db, uid, t.clubId));
export const canSeeTest = (db, uid, t) => isStaff(db, uid, t.clubId);

/** Coach saves edits to the draft (still unreleased). */
export function saveDraft(db, uid, testId, draft) {
  const t = db.tests.find(x => x.id === testId); if (!t) throw new Error('Test not found.');
  if (!isCoach(db, uid, t.clubId)) throw new Error('Only the club coach can edit this.');
  return { ...db, tests: db.tests.map(x => (x.id === testId ? { ...x, draft: structuredClone(draft) } : x)) };
}

/** Approve & send: checks the draft, writes the athlete's version, marks the test released. */
export function approve(db, uid, testId, { draft = null, lib = null, now = Date.now() } = {}) {
  const t = db.tests.find(x => x.id === testId); if (!t) throw new Error('Test not found.');
  if (!isCoach(db, uid, t.clubId)) throw new Error('Only the club coach can approve and send.');
  const d = draft || t.draft, errs = checkDraft(d, lib); if (errs.length) { const e = new Error(errs[0]); e.errors = errs; throw e; }
  const rel = athleteVersion(t, d, lib, { by: uid, now });
  return { ...db, tests: db.tests.map(x => (x.id === testId ? { ...x, draft: structuredClone(d), status: 'released', releasedAt: now } : x)), releases: [...db.releases.filter(r => r.testId !== testId), rel] };
}

/** What an athlete (signed in as uid) may see: their approved versions only, newest first, plus how many wait. */
export function athleteView(db, uid) {
  const mine = new Set(athleteOf(db, uid).map(a => a.id));
  return {
    reports: db.releases.filter(r => mine.has(r.athleteId)).sort((a, b) => b.at - a.at).map(r => structuredClone(r)),
    waiting: db.tests.filter(t => mine.has(t.athleteId) && t.status !== 'released').length,
  };
}

/* ---------- History, compare and the squad ---------- */

/** One athlete's tests, oldest first, with key numbers and the coach's notes (for the coach). */
export const history = (db, athleteId, preset = null) => db.tests.filter(t => t.athleteId === athleteId && (!preset || t.preset === preset)).sort((a, b) => a.at - b.at);

/** Baseline vs latest, per key number: [{ k, label, base, latest, change }]. */
export function compare(base, latest) {
  if (!base || !latest) return [];
  return (latest.keyNumbers || []).map(k => { const b = (base.keyNumbers || []).find(x => x.k === k.k); return b ? { k: k.k, label: k.label, base: b.v, latest: k.v, change: k.v - b.v } : null; }).filter(Boolean);
}

/** The athlete's own progress from approved versions only: per movement, first vs latest key numbers. */
export function athleteProgress(reports) {
  const by = {};
  // Samples earn no progress (journey brief check 11, 19 Dec 2026): invented numbers are never a "first vs latest".
  for (const r of [...reports].filter(x => !isSample(x)).sort((a, b) => a.at - b.at)) (by[r.preset] ||= []).push(r);
  return Object.entries(by).filter(([, rs]) => rs.length >= 2).map(([preset, rs]) => ({ preset, presetName: PRESETS[preset] || preset, tests: rs.length, from: rs[0].at, to: rs.at(-1).at, rows: compare(rs[0], rs.at(-1)) }));
}

/** Squad overview for a club: who's tested, who has flags, who waits for review, who's due a retest. */
export function squadOverview(db, clubId, now = Date.now()) {
  const club = db.clubs.find(c => c.id === clubId), days = club?.retestDays || RETEST.days;
  return db.athletes.filter(a => a.clubId === clubId).map(a => {
    const T = history(db, a.id), last = T.at(-1);
    const retestAt = last?.draft?.retestAt || (last ? last.at + days * DAY : null);
    const flags = last ? (last.draft?.findings || []).filter(f => !String(f.rule).startsWith('good:')).length + (last.draft?.coachFlags || []).length : 0;
    return { id: a.id, name: a.name, team: a.team || '', tests: T.length, last: last?.at || null, lastPreset: last?.preset || null, flags,
      toReview: T.filter(t => t.status !== 'released').length, due: !last ? 'never' : now >= retestAt ? 'due' : 'ok', retestAt, gate: uploadGate(a, now) };
  }).sort((x, y) => (y.toReview - x.toReview) || (y.flags - x.flags) || String(x.name).localeCompare(y.name));
}

/* ---------- Local storage and a demo club ---------- */

export function loadDb(storage = globalThis.localStorage) {
  try { const d = JSON.parse(storage?.getItem(PERF_KEY) || 'null'); if (d?.clubs) return { ...emptyDb(), ...d }; } catch {}
  return null;
}
export function saveDb(db, storage = globalThis.localStorage) { try { storage?.setItem(PERF_KEY, JSON.stringify(db)); } catch {} }

export const LOCAL_COACH = 'local-coach', LOCAL_ME = 'local-me', DEMO_CLUB = 'demo-club';
/** A demo club: the coach on this device, this phone's user as an athlete, and sample athletes (invented numbers). */
export function demoDb(profile = {}, now = Date.now()) {
  const db = emptyDb();
  db.clubs.push({ id: DEMO_CLUB, name: 'Demo club', ownerId: LOCAL_COACH, retestDays: RETEST.days });
  db.athletes.push({ id: 'ath-me', clubId: DEMO_CLUB, userId: LOCAL_ME, name: profile.name || 'You (this phone)', age: profile.age ?? null, ageSetAt: profile.ageSetAt ?? null, team: 'Demo' });
  const sample = [['ath-s1', 'Bowler A', 'Cricket U19', '2009-03-02', { parentConsentAt: now - 30 * DAY, parentConsentBy: 'Parent A' }], ['ath-s2', 'Forward B', 'Football', '1999-06-10', { adultConsentAt: now - 30 * DAY, consentVersion: CONSENT_VERSION }], ['ath-s3', 'Sprinter C', 'Athletics', '2001-01-20', { adultConsentAt: now - 90 * DAY, consentVersion: CONSENT_VERSION }]];
  for (const [id, name, team, dob, c] of sample) db.athletes.push({ id, clubId: DEMO_CLUB, userId: null, name, team, dob, ...c });
  const t = (athleteId, days, preset, result, status) => {
    const report = buildReport(result, { preset }), at = now - days * DAY;
    const test = { id: `demo-${athleteId}-${days}`, clubId: DEMO_CLUB, athleteId, recordedBy: LOCAL_COACH, at, preset, engine: report.engine, keyNumbers: keyNumbers(report), report, draft: draftFor(report, { now: at }), status, ...(report.sample ? { sample: true } : {}) };
    db.tests.push(test);
    if (status === 'released') db.releases.push(athleteVersion(test, test.draft, null, { by: LOCAL_COACH, now: at }));
  };
  t('ath-s1', 50, 'bowling', sampleResult('bowling', { sideBend: 48, separation: 16, elbowFlag: 12 }), 'released');
  t('ath-s1', 3, 'bowling', sampleResult('bowling', { sideBend: 41, separation: 22, elbowFlag: 9 }), 'review');
  t('ath-s2', 20, 'kick', sampleResult('kick', { kneeL: 92, kneeR: 108, separation: 18 }), 'review');
  t('ath-s3', 60, 'sprint', sampleResult('sprint', { hipL: 66, hipR: 70, trunkLean: 12 }), 'released');
  return db;
}

/**
 * A synthetic server result in the server's format (server/body3d/body3d/report.py), for the demo button and tests.
 * v: overrides of values at the key moment / maxima. Clearly invented: not a measurement of anyone.
 */
export function sampleResult(preset = 'squat', v = {}) {
  const names = { kneeL: 'Knee bend, left', kneeR: 'Knee bend, right', hipL: 'Hip bend, left', hipR: 'Hip bend, right', trunkLean: 'Trunk lean (forward +)', sideBend: 'Trunk side-bend (left +)', separation: 'Hip–shoulder separation', hipAddL: 'Hip in/out, left (in +)', hipAddR: 'Hip in/out, right (in +)', ankleL: 'Ankle bend, left', ankleR: 'Ankle bend, right', elbowL: 'Elbow bend, left', elbowR: 'Elbow bend, right' };
  const base = {
    // Squat trunk lean and ankle bend are the AddBiomechanics lab medians (59°, 25°), signed off by QK 11 Dec 2026.
    squat: { kneeL: 100, kneeR: 102, hipL: 95, hipR: 96, trunkLean: 59, hipAddL: 5, hipAddR: 4, ankleL: 25, ankleR: 25 },
    sprint: { kneeL: 110, kneeR: 112, hipL: 80, hipR: 82, trunkLean: 25, separation: 20 },
    bowling: { elbowL: 40, elbowR: 15, kneeL: 25, kneeR: 40, sideBend: 30, trunkLean: 30, separation: 30 },
    kick: { kneeL: 100, kneeR: 102, hipL: 90, hipR: 92, separation: 30, trunkLean: 20, sideBend: 15 },
    other: { kneeL: 90, kneeR: 90, hipL: 90, hipR: 90, trunkLean: 20 },
  }[preset] || {};
  const vals = { ...base, ...Object.fromEntries(Object.entries(v).filter(([k]) => names[k])) };
  const key = preset === 'squat' ? { i: 45, t: 1.5, label: 'Deepest point' } : preset === 'bowling' ? { i: 60, t: 2, label: 'Ball release (bowling hand highest)' } : null;
  const rows = Object.entries(vals).map(([k, x]) => ({ k, name: names[k], min: Math.round(x * 0.1), max: x, range: Math.round(x * 0.9), at: key ? x : null }));
  const asym = [], flags = [];
  for (const [a, b, nm] of [['kneeL', 'kneeR', 'Knee bend'], ['hipL', 'hipR', 'Hip bend']]) if (a in vals && b in vals) {
    const A = vals[a], B = vals[b], d = Math.abs(A - B), pct = Math.round(d / Math.max(1, A, B) * 100);
    asym.push({ name: nm, left: A, right: B, diff: d, pct });
    if (d >= 10 && pct >= 10) flags.push(`${nm}: about ${Math.round(d)}° difference between left and right. Worth checking strength and mobility on the ${A < B ? 'left' : 'right'}.`);
  }
  if (preset === 'bowling' && v.elbowFlag != null) flags.push(`Bowling elbow: straightened about ${v.elbowFlag}° in the last 0.15 s before release. One camera can't judge this reliably: screening only, official tests use accredited labs.`);
  const t = Array.from({ length: 90 }, (_, i) => +(i / 30).toFixed(3));
  const series = { t, ...Object.fromEntries(Object.entries(vals).map(([k, x]) => [k, t.map((_, i) => +(x * (0.5 - 0.5 * Math.cos(i / 89 * 2 * Math.PI))).toFixed(1))])) };
  // A sample says so everywhere it shows (ChatGPT review 04E, 2026-12-12): invented numbers never look like a server result.
  const out = { sample: true, engine: { name: 'Sample (invented numbers)' }, summary: { preset, key, rows, asym, flags, notes: ['Sample with invented numbers, to show how the flow works. Not a measurement.', 'Coaching and screening grade. Not a medical test.'] }, series, info: { frames: 90, hz: 30, duration: 3, trackedFraction: 1 } };
  // v.running = { overstrideCm, shinDeg, contactMs }: a sample Deep analysis slow-motion sprint (js/deep.js).
  if (v.running) out.deep = { method: 'one-camera', methodText: 'Sample', grade: 'coaching and screening grade estimate', hidden: [], reliability: {}, events: { running: { available: true, ...v.running } } };
  return out;
}
