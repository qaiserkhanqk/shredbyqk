// Weak links: the full loop from "the camera noticed something" to "it's in your plan", and back out again.
//  1. collect()  observations from what the app already records: camera sets (S.sessions[].faults, from the form
//                cues in js/exercises.js), the knee check (S.knees), the body map (S.profile.body), rehab range tests
//                (S.rehab) and the Combine single-leg jump (S.combine). Other tests (3D Lab, hip or upper-back
//                rotation) can add one with recordFinding(). Each observation: { at, kind, source, ex?, seen }.
//  2. confirm    a pattern becomes a weak link only when seen in CONFIRM_SETS sets (any sessions) in the last 4 weeks,
//                or once from a deliberate assessment. One noisy rep never counts: a set shows a fault only on 2+ reps
//                and 30%+ of its reps.
//  3. rules      js/correctives-rules.js: weak link → library exercises, dose, days a week, warm-up or end.
//  4. forSession() adds them to the coming sessions: at most MAX_PER_SESSION, highest priority first, never an
//                exercise already in the session, never one that loads a sore area, the person skips or can't do, and
//                nothing at all while a rehab warning sign has paused their programme. With a time cap, the last
//                accessory loses a set for each one added.
//  5. notices    one short card (Home and the workout): what we noticed, what was added, Undo / Not now.
//  6. retest     after 3–4 weeks the same movement is checked again; clean → the corrective comes out, with a notice.
//  7. coach      forSync() goes to the coach dashboard; applyCoachEdits() takes the coach's removals and edits.
// Confidence (14 Dec 2026 5/5 work (measurement)): only a camera result labelled good (js/measure-quality.js) can add or
// clear a weak link. A fair or poor one is practice feedback: it is left out here, both as "seen" and as "clean".
// Results saved before labels existed (no label at all) keep the old rule.
// Wording: "we noticed" and "pattern", never a diagnosis or a cause. Pure (no DOM); tests/weaklinks.test.mjs.
import { levelFrom } from './measure-quality.js';
import { RULES, RULE, MAX_PER_SESSION, CONFIRM_SETS, CONFIRM_WINDOW_DAYS, FAULT_MIN_REPS, FAULT_MIN_SHARE, RETEST_CLEAN, UNDO_WEEKS, NOT_NOW_WEEKS, TEST_LIMITS as T, kindOfFault } from './correctives-rules.js';
import { canDo, hurts } from './personal.js';
import { personalFor } from './bodymap.js';
import { canDrive, setLevel } from './measure-quality.js';
// A saved result may carry the 0–100 recording score (`quality`) and/or the good/fair/poor label (`level`): both must allow it.
const trusted = x => canDrive(x?.quality) && canDrive(x?.level);

const DAY = 864e5, WEEK = 7 * DAY;
export const NOTE_PREFIX = 'Added: ';

export function blank() { return { findings: [], active: {}, snooze: {}, cleared: {}, notices: [], coachAt: 0 }; }
export function ensure(S) {
  const w = (S.weakLinks ||= blank());
  for (const [k, v] of Object.entries(blank())) if (w[k] == null) w[k] = v;
  return w;
}

/** A set "shows" a fault only when it was on 2+ reps and 30%+ of the reps (one noisy rep is not a pattern). */
export const setShows = (n, reps) => n >= FAULT_MIN_REPS && (!(reps > 0) || n / reps >= FAULT_MIN_SHARE);

/** A finding from a test the app doesn't read itself yet (3D Lab, hip or upper-back rotation). Deliberate = assessment. */
export function recordFinding(S, f, now = Date.now()) {
  if (!RULE[f?.kind]) return null;
  const w = ensure(S), o = { at: f.at || now, kind: f.kind, source: f.source || 'assessment', seen: f.seen !== false, ...(f.ex ? { ex: f.ex } : {}), ...(f.test ? { test: f.test } : {}), ...(f.quality != null ? { quality: f.quality } : {}), ...(f.level != null ? { level: f.level } : {}) };
  w.findings.push(o); w.findings = w.findings.slice(-200);
  return o;
}

const lastOf = arr => (arr || []).filter(Boolean).sort((a, b) => (a.at || 0) - (b.at || 0));
/**
 * Every observation, newest last. Camera sets give one per weak link they check (seen or clean), so a re-check can
 * clear it; assessments give one per test result. Demo sets are ignored.
 */
export function collect(S, lib, now = Date.now()) {
  const out = [], since = now - 26 * WEEK;
  for (const s of S.sessions || []) {
    if (s.demo || !(s.at > since) || !(s.reps > 0) || s.manual) continue;
    if (!canDrive(setLevel(s))) continue; // camera couldn't see this set well: practice feedback, never a plan change
    const pat = lib[s.ex]?.pattern; if (!pat) continue;
    const seen = {};
    // 23 Dec 2026 (audit 02, fix 5): screening cues (knees moving in) are saved under `checks`, not `faults`
    // (js/exercises.js `screen: true`), so the camera never reached the knee corrective. Both are read; the higher count
    // wins. The same confirm rule applies (2+ reps and 30%+ of a set, in 2 sets). A coaching point, never a risk score.
    const tally = { ...(s.checks || {}) }; for (const [id, n] of Object.entries(s.faults || {})) tally[id] = Math.max(tally[id] || 0, n);
    for (const [id, n] of Object.entries(tally)) { const k = kindOfFault(id); if (k && RULE[k].camera[id] === pat && setShows(n, s.reps)) seen[k] = id; }
    for (const r of RULES) if (r.camera && Object.values(r.camera).includes(pat)) out.push({ at: s.at, kind: r.id, source: 'camera', ex: s.ex, seen: !!seen[r.id], ...(seen[r.id] ? { fault: seen[r.id] } : {}) });
  }
  // Knee check (js/kneetest.js): { at, L, R } mean knee angle in from the hip–ankle line, degrees.
  for (const k of lastOf(S.knees)) {
    if (!(k.at > since) || !trusted(k)) continue;
    const L = Number.isFinite(k.L) ? k.L : null, R = Number.isFinite(k.R) ? k.R : null; if (L == null && R == null) continue;
    out.push({ at: k.at, kind: 'kneeValgus', source: 'assessment', test: 'knee', seen: Math.max(L ?? -99, R ?? -99) > T.kneeFppaDeg });
    if (L != null && R != null) out.push({ at: k.at, kind: 'asymmetry', source: 'assessment', test: 'knee', seen: Math.abs(L - R) > T.kneeSideGapDeg });
  }
  // Body map (js/bodymap.js): tight ankles, overhead reach, knees drifting in at the bottom.
  const b = S.profile?.body;
  if (b?.ok && !b.demo) {
    const at = b.at || b.when || S.profile.bodyAt || 0, P = personalFor('squat', b);
    if (at > since) {
      if (b.shinAtDepth != null) out.push({ at, kind: 'ankleDF', source: 'assessment', test: 'bodymap', seen: !!P.tightAnkles });
      if (b.shoulderFlex != null) out.push({ at, kind: 'shoulderFlex', source: 'assessment', test: 'bodymap', seen: b.shoulderFlex < T.bodyMapReachDeg });
      if (b.kneeRatioBottom != null) out.push({ at, kind: 'kneeValgus', source: 'assessment', test: 'bodymap', seen: b.kneeRatioBottom < P.sqValgus });
    }
  }
  // Rehab range tests (js/rom.js results kept in the rehab plan or its intake screen).
  const tests = [...(S.rehab?.active?.tests || []), ...(S.rehab?.intake?.results || [])];
  for (const t of lastOf(tests)) {
    if (!(t.at > since)) continue;
    if ((t.method || 'camera') === 'camera' && !trusted(t)) continue; // phone-on-limb results have no camera label
    if (t.test === 'ankleDorsiflexion') {
      const lo = Math.min(...[t.value, t.L, t.R].filter(Number.isFinite)), lsi = Number.isFinite(t.L) && Number.isFinite(t.R) && Math.max(t.L, t.R) > 0 ? Math.min(t.L, t.R) / Math.max(t.L, t.R) * 100 : 100;
      if (Number.isFinite(lo)) out.push({ at: t.at, kind: 'ankleDF', source: 'assessment', test: 'range', seen: lo < T.ankleDeg || lsi < T.ankleLsi });
    }
    if (t.test === 'shoulderFlexion') { const v = Math.min(...[t.value, t.L, t.R].filter(Number.isFinite)); if (Number.isFinite(v)) out.push({ at: t.at, kind: 'shoulderFlex', source: 'assessment', test: 'range', seen: v < T.shoulderFlexDeg }); }
    // Rotation checks (camera or phone on the limb): either side low, or the two sides far apart.
    const rot = (kind, lim) => {
      const v = [t.value, t.L, t.R].filter(Number.isFinite); if (!v.length) return;
      const gap = Number.isFinite(t.L) && Number.isFinite(t.R) ? Math.abs(t.L - t.R) : 0;
      out.push({ at: t.at, kind, source: 'assessment', test: 'range', seen: Math.min(...v) < lim || gap > T.rotSideGapDeg });
    };
    if (t.test === 'hipInternalRotation') rot('hipIR', T.hipIRDeg);
    if (t.test === 'thoracicRotation') rot('thoracicRot', T.thoracicRotDeg);
  }
  // Combine single-leg jump: { L, R } heights; a gap over 15% of the better leg.
  const h = S.combine?.results?.slHop;
  if (h && h.L > 0 && h.R > 0 && (h.at || 0) > since && trusted(h)) out.push({ at: h.at, kind: 'hopAsym', source: 'assessment', test: 'hop', seen: Math.abs(h.L - h.R) / Math.max(h.L, h.R) * 100 > T.hopGapPct });
  out.push(...checkFindings(S, now));
  const extra = (S.weakLinks?.findings || []).filter(f => f.at > since && trusted(f));
  return [...out, ...extra].sort((a, b) => a.at - b.at);
}

/** Finding keys of a check's rule that these saved titles match. */
const keysOf = (rule, titles, view = null) => Object.keys(rule.from).filter(k => (!view || rule.from[k].view === view) && (titles || []).some(t => rule.from[k].match.test(t)));
const PHYSIO_FIRST = { front: /^Shoulders and hips both look uneven/, side: /^Your back looks strongly curved/ };
const recent = (at, now) => at > now - CONFIRM_WINDOW_DAYS * DAY && at <= now;
/** The newest posture photo of each view (S.scans; "both" is a front and a side photo together). */
function postureViews(S) {
  const v = {};
  for (const s of S.scans || []) if (Array.isArray(s?.findings) && ['front', 'side', 'both'].includes(s.view) && !s.demo) for (const k of s.view === 'both' ? ['front', 'side'] : [s.view]) if (!(v[k]?.at > s.at)) v[k] = s;
  return v;
}
/** The newest posture photo asks for a physio first: no exercises come from posture until a new photo says otherwise. */
export const postureNeedsPhysio = S => Object.entries(postureViews(S)).some(([view, s]) => s.findings.some(t => PHYSIO_FIRST[view].test(t)));
/**
 * One observation for a whole check. Front and side see different things, and a film may not be able to judge everything,
 * so each finding carries its own dates: `seenAt` (the newest film that showed it) and `cleanAt` (the newest film that
 * could judge it and did not show it). Only cleanAt may ever clear a finding.
 * views: { view: { at, findings, can(finding, key) } }, the newest film of each view.
 */
function fromViews(kind, views) {
  const rule = RULE[kind], seenAt = {}, cleanAt = {};
  for (const [view, x] of Object.entries(views)) {
    const shown = keysOf(rule, x.findings, view);
    for (const k of Object.keys(rule.from)) if (rule.from[k].view === view) { const can = !x.can || x.can(rule.from[k], k); if (shown.includes(k)) { if (can !== false) seenAt[k] = x.at; } else if (can === true) cleanAt[k] = x.at; }
  }
  return observe(kind, seenAt, cleanAt);
}
function observe(kind, seenAt, cleanAt) {
  const found = Object.keys(RULE[kind].from).filter(k => k in seenAt), at = Object.values(found.length ? seenAt : cleanAt);
  return at.length ? [{ at: Math.max(...at), kind, source: 'assessment', test: kind, seen: !!found.length, seenAt, cleanAt, ...(found.length ? { found } : {}) }] : [];
}
/**
 * May a walking film add exercises? No (QK, 1 Jan 2027: results only): 13 of 44 good walkers would have been given some from
 * one straight walk, and the knee and hip limits have not been checked against a lab. The result still shows. What an
 * earlier film added stays until a newer film clears it. ctx.walkAdds is for tests.
 */
export const WALK_ADDS = false;
/** What a walking film could judge: true = seen or clean both count, null = a finding counts but "clean" says nothing. */
const WALK_ROW = { hipDrop: 'Pelvic drop', kneeIn: 'Knee alignment', narrow: 'Step width', hipExt: 'Hip extension', uneven: 'Step length', stiffKnee: 'Knee bend in swing', lean: 'Trunk lean' };
// Side-on, the far leg is hidden, so most side films hold one leg. A finding on the left leg is cleared by a film of the left.
// Films saved before `legs` existed say it in words.
const oneLeg = g => (['L', 'R'].includes(g?.legs) ? g.legs : (m => (m ? (m[1] === 'left' ? 'L' : 'R') : null))((g?.findings || []).map(x => /^Only your (left|right) leg/.exec(x)).find(Boolean)));
const legOf = (g, k) => { const t = (g.findings || []).find(x => RULE.walking.from[k].match.test(x)), m = /\((left|right) side\)/.exec(t || ''); return m ? (m[1] === 'left' ? 'L' : 'R') : oneLeg(g); };
const walkCan = (g, films) => (f, k) => {
  if (f.timing && g.level !== 'good') return false; // too few frames a second to time steps
  if ((g.unread || []).includes(WALK_ROW[k])) return null;
  if (g.view !== 'side' || k === 'lean' || !(['L', 'R'].includes(g.legs) || (g.findings || []).some(t => /^Only your|^The leg we could see/.test(t)))) return true;
  if (f.timing) return null; // comparing the two sides needs both legs in one film
  const last = films.filter(x => x.at < g.at && x.view === 'side' && keysOf(RULE.walking, x.findings, 'side').includes(k)).sort((a, b) => b.at - a.at)[0];
  const leg = oneLeg(g); if (!last || !leg) return null;
  const was = legOf(last, k); if (was) return was === leg ? true : null;
  // Seen with both legs in the film: a clean film of each leg since then clears it.
  return films.some(x => x !== g && x.at > last.at && x.at < g.at && x.view === 'side' && (x.level === 'good' || x.angles === 'good') && oneLeg(x) && oneLeg(x) !== leg && !(x.unread || []).includes(WALK_ROW[k]) && !(x.findings || []).some(t => /^No steps found/.test(t))) ? true : null;
};
/** Posture photo, walking film and landing test (30 Dec 2026). Only the last 4 weeks: an old film is not how she moves now. */
function checkFindings(S, now) {
  const out = [];
  if (!postureNeedsPhysio(S)) out.push(...fromViews('posture', Object.fromEntries(Object.entries(postureViews(S)).filter(([, s]) => recent(s.at, now)))));
  // Walking: joint angles are read well at 30 frames a second, step timing is not (js/measure-quality.js KIND). A film
  // with no label, or with a leg it could not find stepping, is left out: neither seen nor clean.
  const walk = {};
  for (const g of S.gaits || []) if (g?.mode === 'walk' && !g.demo && recent(g.at, now) && (g.level === 'good' || g.angles === 'good') && ['front', 'side'].includes(g.view) && !(g.findings || []).some(t => /^No steps found/.test(t)) && !(walk[g.view]?.at > g.at))
    walk[g.view] = { at: g.at, findings: g.findings || [], can: walkCan(g, (S.gaits || []).filter(x => x?.mode === 'walk' && !x.demo)) };
  out.push(...fromViews('walking', walk));
  const l = lastOf(S.landings).filter(x => recent(x.at, now) && x.n >= T.landMin && x.level === 'good').pop();
  if (l && Number.isFinite(l.L) && Number.isFinite(l.R)) {
    const shown = { kneeIn: Math.max(l.L, l.R) > T.landKneeDeg, gap: Math.abs(l.L - l.R) > T.landGapDeg }, at = want => Object.fromEntries(Object.entries(shown).filter(([, v]) => v === want).map(([k]) => [k, l.at]));
    out.push(...observe('landing', at(true), at(false)));
  }
  return out;
}
/** Is a walking film clear enough for joint angles, whatever its frame rate means for step timing? */
export const angleLevel = q => (q ? levelFrom(q, 'angle').level : null);

/**
 * Is this pattern confirmed? Only observations after `after` count (a cleared or undone link needs fresh evidence).
 * @returns null or { by: 'sets'|'assessment', n, at, ex, fault, test }
 */
export function confirmed(obs, kind, { now = Date.now(), after = 0 } = {}) {
  const mine = obs.filter(o => o.kind === kind && o.at > after);
  const test = [...mine].reverse().find(o => o.source !== 'camera');
  // The latest deliberate test decides for itself: seen once is enough, clean says no.
  // After an Undo or a clean re-check, a check brings back only what a newer photo or film shows.
  if (test?.seen) return { by: 'assessment', n: 1, at: test.at, test: test.test, ...(test.found ? { found: test.found.filter(k => test.seenAt[k] > after) } : {}) };
  const sets = mine.filter(o => o.source === 'camera' && o.seen && now - o.at <= CONFIRM_WINDOW_DAYS * DAY && (!test || o.at > test.at));
  if (sets.length >= CONFIRM_SETS) { const last = sets[sets.length - 1]; return { by: 'sets', n: sets.length, at: last.at, ex: last.ex, fault: last.fault }; }
  // A clean test doesn't cancel training sets that showed it in the weeks just before (QK 2026-12-12: the monthly
  // Biomechanics Scan and the daily camera must never contradict each other). The pattern may only show under load or
  // when tired, so it still counts, and the notice says so. Same rule as js/bioscan.js reconcile() 'underLoad'.
  if (test && !test.seen) {
    const before = mine.filter(o => o.source === 'camera' && o.seen && o.at <= test.at && test.at - o.at <= CONFIRM_WINDOW_DAYS * DAY && now - o.at <= 2 * CONFIRM_WINDOW_DAYS * DAY);
    if (before.length >= CONFIRM_SETS) { const last = before[before.length - 1]; return { by: 'sets', underLoad: true, n: before.length, at: last.at, ex: last.ex, fault: last.fault, test: test.test }; }
  }
  return null;
}

// The coming sessions that get this weak link: spread evenly over the programme's days, starting at the next one.
export function daysFor(link, planLen) {
  const n = Math.max(1, planLen || 1), per = Math.min(n, link.perWeek || n), start = ((link.startIndex || 0) % n + n) % n;
  return [...new Set(Array.from({ length: per }, (_, k) => (start + Math.round(k * n / per)) % n))];
}

/** Things that stop a rule entirely for this person right now, or null. */
export function blocked(rule, ctx = {}) {
  if (ctx.rehabPaused) return 'rehab-paused';
  if (rule.from && ctx.noPlan) return 'no-plan'; // nothing to add it to: the check's own page still shows what to do
  if ((ctx.coachCovers || []).includes(rule.id)) return 'perflab'; // the coach's Performance Lab programme owns it
  if ((rule.areas || []).some(a => (ctx.pain || []).includes(a))) return 'pain';
  if (ctx.rehabArea && (rule.rehab || []).includes(ctx.rehabArea)) return 'rehab';
  return null;
}
const open = (f, ctx) => !(f.same && (ctx.coachCovers || []).includes(f.same)) && !(f.areas || []).some(a => (ctx.pain || []).includes(a)) && !(ctx.rehabArea && (f.rehab || []).includes(ctx.rehabArea));
/** What a link really gets once every weak link has had its turn (at most MAX_PER_SESSION a session): { ids, days }. */
export function placed(state, lib, ctx = {}, ruleId) {
  const ids = new Set(), n = Math.max(1, ctx.planLen || 1); let days = 0;
  for (let d = 0; d < n; d++) { const mine = forSession([['', 1, '']], state, lib, { ...ctx, cap: null, dayIndex: d }).added.filter(a => a.rule === ruleId); if (mine.length) days++; for (const a of mine) ids.add(a.id); }
  return { ids: [...ids], days };
}
/**
 * The daily posture card: the check's routine under the same limits as a workout. Each exercise stays only while a finding
 * it answers is open for her, and what the workouts already hold (`skip`) is not asked for twice. P = S.posture.
 */
export function postureCard(P, lib, ctx = {}, skip = []) {
  if (ctx.rehabPaused) return [];
  const from = Object.values(RULE.posture.from), seen = Object.values(P?.views || {}).flat().filter(f => f && !f.good && f.ids?.length);
  return (P?.routine || []).filter(([id]) => {
    if (skip.includes(id) || !usable(lib, id, ctx)) return false;
    const mine = seen.filter(f => f.ids.some(x => x[0] === id)).map(f => from.find(r => r.match.test(f.title))).filter(Boolean), of = mine.length ? mine : from.filter(r => r.add.some(a => a.id === id));
    return !of.length || (mine.length ? of.some(r => open(r, ctx)) : of.every(r => open(r, ctx))); // older data does not say which finding it was for
  });
}
/** Can this exercise go into their sessions? Equipment, sore areas, skips, high-impact swaps. */
export function usable(lib, id, ctx = {}) {
  return !!lib[id] && canDo(lib, id, ctx.have) && !hurts(lib, id, ctx.pain || []) && !(ctx.avoid || []).includes(id) && !(ctx.impact || []).includes(id);
}
/** The exercises a rule adds for this person (perSession of them), in order. */
export function pick(rule, lib, ctx = {}, found = null) {
  if (rule.from) {
    // One from each finding first, then a second. A finding stands down where she is sore or in rehab, on its own.
    const used = new Set(ctx.taken || []), lists = (found || []).map(k => rule.from[k]).filter(f => f && open(f, ctx)).map(f => ({ f, l: f.add.filter(a => usable(lib, a.id, ctx)) })), out = [];
    for (let i = 0; i < 3; i++) for (const { f, l } of lists) { const a = l[i]; if (a && !used.has(a.id) && out.length < rule.perSession) { used.add(a.id); out.push({ ...a, areas: f.areas, rehab: f.rehab, ...(f.same ? { same: f.same } : {}), for: Object.keys(rule.from).find(k => rule.from[k] === f) }); } }
    return out;
  }
  return rule.add.filter(a => usable(lib, a.id, ctx)).slice(0, rule.perSession || 1).map(a => ({ ...a }));
}

// Exercises another weak link already has, or that the coach took out: a check never adds the same one again.
const takenBy = (w, id) => Object.values(w.active).filter(a => a.id !== id).flatMap(a => a.items.map(i => i.id));
/** Tell her what was added; an older card about the same rule is no longer true, so it goes. */
function announceAdded(w, n) { for (const x of w.notices) if (x.rule === n.rule && x.kind === 'added' && !x.done) x.done = 'replaced'; w.notices.push({ id: `add_${n.rule}_${n.at}`, kind: 'added', ...n }); }
/** A check's exercises cut to what the workouts have room for. The link must already be in w.active. false = no room. */
function fit(w, lib, ctx, a) {
  const p = placed(w, lib, ctx, a.id); a.items = a.items.filter(i => p.ids.includes(i.id)); a.days = Math.min(a.perWeek, p.days);
  return a.items.length > 0;
}
const saidFor = items => [...new Set(items.map(i => i.for).filter(Boolean))];
/** Re-check of a posture, walking or landing link: each finding is judged only by a film that could see it. */
function recheck(w, rule, act, o, lib, ctx, now, removed, mayAdd = true) {
  const trained = saidFor(act.items), fresh = Object.keys(rule.from).filter(k => o?.seenAt[k] >= act.retestAt), left = trained.filter(k => !(o?.cleanAt[k] >= act.retestAt));
  const takeOut = since => {
    delete w.active[rule.id]; w.cleared[rule.id] = since; removed.push(rule.id);
    for (const x of w.notices) if (x.rule === rule.id && x.kind === 'added' && !x.done) x.done = 'replaced';
    const were = act.shown || act.items.map(i => i.id); // only what was really in her workouts is said to be taken out
    if (were.length) w.notices.push({ id: `rm_${rule.id}_${now}`, at: now, kind: 'removed', rule: rule.id, items: were, ex: null, found: trained });
  };
  if (!fresh.length) { if (left.length) act.due = true; else takeOut(now); return; } // due: still waiting for a film that can judge these
  if (blocked(rule, ctx)) return; // nothing changes, and nothing is announced, while it stands down
  // Everything she trains for is clean, and something else shows. If that cannot be added (sore, no room), the old
  // exercises still come out; the new finding stays open to be added later.
  const since = act.retestAt - 1, over = trained.every(k => !fresh.includes(k) && !left.includes(k)), keep = () => { if (over) takeOut(since); };
  act.retestAt = now + rule.retestWeeks * WEEK; act.rechecks = (act.rechecks || 0) + 1; act.due = false;
  // It can now show something else: the exercises follow it, and she is told. A coach's edit stays.
  const found = Object.keys(rule.from).filter(k => fresh.includes(k) || left.includes(k)); if (act.coachEdited || !mayAdd) return keep();
  const items = pick(rule, lib, { ...ctx, taken: takenBy(w, rule.id) }, found), next = { ...act, found, items };
  if (!items.length || String(items.map(i => i.id)) === String(act.items.map(i => i.id))) return keep();
  if (!fit({ ...w, active: { ...w.active, [rule.id]: next } }, lib, ctx, next) || String(next.items.map(i => i.id)) === String(act.items.map(i => i.id))) return keep();
  delete next.shown; w.active[rule.id] = next; announceAdded(w, { at: now, rule: rule.id, items: next.items.map(i => i.id), ex: null, found: saidFor(next.items) });
}
/**
 * Bring the weak links up to date: confirm new ones, re-check active ones after their retest date, drop what is clean.
 * ctx: { have, pain, avoid, impact, rehabPaused, rehabArea, coachCovers, nextIndex, planLen, coached }.
 * @returns { added: [ruleId], removed: [ruleId] }
 */
export function update(S, lib, ctx = {}, now = Date.now()) {
  const w = ensure(S), obs = collect(S, lib, now), added = [], removed = [];
  for (const rule of RULES) {
    const act = w.active[rule.id], mayAdd = rule.id !== 'walking' || (ctx.walkAdds ?? WALK_ADDS);
    if (act) {
      if (act.coachRemoved) continue;
      if (rule.id === 'posture' && postureNeedsPhysio(S)) { // a newer photo asks for a physio first
        delete w.active[rule.id]; removed.push(rule.id);
        w.notices.push({ id: `stop_${rule.id}_${now}`, at: now, kind: 'physio', rule: rule.id, items: act.items.map(i => i.id), ex: null });
        continue;
      }
      if (now < act.retestAt) continue;
      if (rule.from) { recheck(w, rule, act, [...obs].reverse().find(o => o.kind === rule.id && o.seenAt), lib, ctx, now, removed, mayAdd); continue; }
      // Re-check: the same movement after the retest date (or a newer test).
      const after = obs.filter(o => o.kind === rule.id && o.at >= act.retestAt), seenAgain = after.some(o => o.seen);
      const cleanSets = after.filter(o => !o.seen && o.source === 'camera').length, cleanTest = after.some(o => !o.seen && o.source !== 'camera');
      if (seenAgain) { act.retestAt = now + rule.retestWeeks * WEEK; act.rechecks = (act.rechecks || 0) + 1; act.due = false; continue; }
      if (cleanTest || cleanSets >= RETEST_CLEAN) {
        delete w.active[rule.id]; w.cleared[rule.id] = now; removed.push(rule.id);
        w.notices.push({ id: `rm_${rule.id}_${now}`, at: now, kind: 'removed', rule: rule.id, items: act.items.map(i => i.id), ex: act.ex || null });
        continue;
      }
      act.due = true; // waiting for the re-check
      continue;
    }
    if (!mayAdd) continue;
    const sn = w.snooze[rule.id]; if (sn && now < sn.until) continue;
    const after = Math.max(w.cleared[rule.id] || 0, sn?.at || 0);
    const c = confirmed(obs, rule.id, { now, after }); if (!c) continue;
    const why = blocked(rule, ctx);
    // A pattern seen where the person has pain (QK 2026-12-12: "the brain assigns them a rehab workout"): no correctives
    // on a sore area, but one offer to start the matching rehab programme (its safety questions come first). Once per
    // rule until it is cleared; never for someone whose rehab is already running.
    if (why === 'pain' && !ctx.rehabArea && (rule.rehab || []).length && !(w.rehabOffered ||= {})[rule.id]) {
      w.rehabOffered[rule.id] = now;
      w.notices.push({ id: `rehab_${rule.id}_${now}`, at: now, kind: 'rehab', rule: rule.id, items: [], ex: c.ex || null, area: rule.rehab[0] });
    }
    if (why) continue;
    const items = pick(rule, lib, rule.from ? { ...ctx, taken: takenBy(w, rule.id) } : ctx, c.found); if (!items.length) continue;
    w.active[rule.id] = { id: rule.id, since: now, by: c.by, ...(c.underLoad ? { underLoad: true } : {}), n: c.n, ex: c.ex || null, test: c.test || null, ...(c.found ? { found: c.found } : {}), items, perWeek: rule.perWeek,
      startIndex: ctx.nextIndex || 0, retestAt: now + rule.retestWeeks * WEEK, coached: !!ctx.coached };
    if (rule.from && !fit(w, lib, ctx, w.active[rule.id])) { delete w.active[rule.id]; continue; } // no room yet: nothing is announced
    added.push(rule.id);
    announceAdded(w, { at: now, rule: rule.id, items: w.active[rule.id].items.map(i => i.id), ex: c.ex || null, ...(rule.from ? { found: saidFor(w.active[rule.id].items) } : {}) });
  }
  // A stronger rule can take a check's place later: the days and names in its card follow what she really gets now, and a
  // card about exercises that are in no workout goes. A stand-down (soreness, rehab) is not a lost place.
  for (const a of Object.values(w.active)) if (RULE[a.id]?.from && !a.coachRemoved && !blocked(RULE[a.id], ctx) && a.items.some(i => open(i, ctx))) {
    const p = placed(w, lib, ctx, a.id); a.days = Math.min(a.perWeek, p.days); a.shown = p.ids;
    if (!p.ids.length) { for (const x of w.notices) if (x.rule === a.id && x.kind === 'added' && !x.done) x.done = 'noroom'; }
    // Back in a workout: the card comes back too, so she sees why and can undo it.
    else { const x = w.notices.filter(n => n.rule === a.id && n.kind === 'added').pop(); if (x?.done === 'noroom') delete x.done; }
  }
  w.notices = w.notices.slice(-20);
  return { added, removed };
}

/**
 * One session with its corrective exercises in. items: [[id, sets, reps, rest, note?, group?]].
 * ctx: as update(), plus dayIndex, planLen, cap (minutes; null = no cap).
 * @returns { items, added: [{ rule, id, where }], shortened: [{ id, from, to }] }
 */
export function forSession(items, state, lib, ctx = {}) {
  const res = { items: (items || []).map(it => it.slice()), added: [], shortened: [] };
  if (!state?.active || !items?.length || ctx.rehabPaused) return res;
  const links = Object.values(state.active).filter(a => !a.coachRemoved && RULE[a.id] && !blocked(RULE[a.id], ctx))
    .filter(a => daysFor(a, ctx.planLen).includes(((ctx.dayIndex || 0) % Math.max(1, ctx.planLen || 1))))
    .sort((a, b) => RULE[a.id].priority - RULE[b.id].priority || a.since - b.since);
  const have = new Set(res.items.map(it => it[0])), warm = [], end = [];
  for (const a of links) for (const it of a.items) {
    if (res.added.length >= MAX_PER_SESSION) break;
    if (have.has(it.id) || !usable(lib, it.id, ctx) || !open(it, ctx)) continue;
    have.add(it.id);
    const row = [it.id, it.sets, String(it.reps), it.where === 'warmup' ? 30 : 45, `${NOTE_PREFIX}${RULE[a.id].short.toLowerCase()}${RULE[a.id].note ? ` · ${RULE[a.id].note.toLowerCase()}` : ''}`];
    (it.where === 'warmup' ? warm : end).push(row); res.added.push({ rule: a.id, id: it.id, where: it.where });
  }
  if (!res.added.length) return res;
  // Warm-up correctives go after any pain-rehab moves at the very start; the rest go at the end.
  const lead = res.items.findIndex(it => !/^Rehab/.test(it[4] || ''));
  const at = lead < 0 ? res.items.length : lead;
  res.items = [...res.items.slice(0, at), ...warm, ...res.items.slice(at), ...end];
  // Fixed time: each corrective takes a set off the last accessory that still has 3+ (never a main lift).
  if (ctx.cap) {
    const isOurs = it => String(it[4] || '').startsWith(NOTE_PREFIX) || /^Rehab/.test(it[4] || '');
    const main = res.items.filter(it => !isOurs(it)).slice(0, 2).map(it => it[0]);
    for (let k = 0; k < res.added.length; k++) {
      const i = res.items.map((it, j) => j).reverse().find(j => !isOurs(res.items[j]) && !main.includes(res.items[j][0]) && +res.items[j][1] > 2);
      if (i == null) break;
      res.shortened.push({ id: res.items[i][0], from: +res.items[i][1], to: +res.items[i][1] - 1 });
      res.items[i] = [res.items[i][0], +res.items[i][1] - 1, ...res.items[i].slice(2)];
    }
  }
  return res;
}

/** Undo: take it out now and don't add it again for 8 weeks. Not now: take it out, ask again in 2 weeks. */
export function dismiss(S, ruleId, how = 'undo', now = Date.now()) {
  const w = ensure(S), act = w.active[ruleId];
  delete w.active[ruleId];
  w.snooze[ruleId] = { at: now, until: now + (how === 'undo' ? UNDO_WEEKS : NOT_NOW_WEEKS) * WEEK, how };
  for (const n of w.notices) if (n.rule === ruleId && n.kind === 'added') n.done = how;
  return !!act;
}
export function seen(S, noticeId) { const n = ensure(S).notices.find(x => x.id === noticeId); if (n) n.done = n.done || 'ok'; return !!n; }
/** Notices still to show, newest first. */
export const openNotices = state => (state?.notices || []).filter(n => !n.done && (n.kind !== 'added' || (state.active?.[n.rule] && !state.active[n.rule].coachRemoved))).reverse();

const nameOf = (lib, id) => lib[id]?.name || id;
const list = names => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** "We noticed X in your split squats, so we've added Y to your plan." Plain words, no diagnosis, no promise. */
export function noticeText(n, state, lib) {
  const r = RULE[n.rule]; if (!r) return '';
  const a = state?.active?.[n.rule], where = n.ex ? `in your ${nameOf(lib, n.ex)} sets` : a?.test || r.test ? `in ${a?.test === 'bodymap' ? 'your Biomechanics Scan' : r.test}` : '';
  const now = state?.active?.[n.rule]?.shown, names = (n.kind === 'added' && now?.length ? n.items.filter(id => now.includes(id)) : n.items).map(id => nameOf(lib, id));
  const said = r.from && n.found?.length ? list(n.found.map(k => r.from[k]?.say).filter(Boolean)) : r.label;
  if (n.kind === 'physio') return `Your newest posture photo is one for a physio to look at first, so we've taken ${list(names)} out of your plan.`;
  if (n.kind === 'removed') return `Your re-check looked steady: we didn't see ${said} ${where}. We've taken ${list(names)} out of your plan.`;
  if (n.kind === 'rehab') return `We noticed ${r.label} ${where}, and you've told us that area hurts. Rather than add exercises to a sore area, a rehab plan for your ${(n.area || r.rehab[0]).toLowerCase()} can take you step by step. It starts with a few safety questions.`;
  if (n.kind === 'coach') return `Your coach changed the ${r.short.toLowerCase()} exercises in your plan.`;
  const spots = [...new Set((a?.items || []).map(i => i.where))].map(w => (w === 'warmup' ? 'your warm-up' : 'the end of your session'));
  if (a?.underLoad) return `Your ${a.test === 'bodymap' ? 'Biomechanics Scan' : 'check'} looked steady, but we noticed ${r.label} in ${a.n} of your ${n.ex ? nameOf(lib, n.ex) + ' ' : ''}sets. It may show up under load or when you're tired, so we've added ${list(names)} to ${list(spots) || 'your plan'}, ${a.perWeek || r.perWeek} days a week.`;
  return `We noticed ${said} ${where}, so we've added ${list(names)} to ${list(spots) || 'your plan'}, ${a?.days || a?.perWeek || r.perWeek} day${(a?.days || 2) === 1 ? '' : 's'} a week.${r.goesWith ? ' ' + r.goesWith : ''}${r.needs3d ? ' This is read with the iPhone\'s 3D tracking only.' : ''}`;
}
/** The short line under the notice: when the re-check is, and that it's a pattern, not a verdict. */
export function retestText(a, lib) {
  if (!a) return '';
  const r = RULE[a.id], what = a.ex ? `film a set of ${nameOf(lib, a.ex)}` : `repeat ${r.test || 'the check'}`;
  const d = new Date(a.retestAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return a.due ? `Time to re-check: ${what}${a.id === 'walking' ? ', filmed from the same side as before' : ''}. If it looks steady, we'll take these out.` : `We'll check again from ${d}: ${what}. It's a pattern we noticed, not a diagnosis.`;
}

/* ---------- Coach ---------- */
/** What the coach dashboard sees: the active weak links, no raw data. */
export function forSync(state) {
  return Object.values(state?.active || {}).map(a => ({ rule: a.id, label: RULE[a.id]?.short || a.id, since: a.since, retestAt: a.retestAt, by: a.by, ex: a.ex || null,
    removed: !!a.coachRemoved, items: a.items.map(i => ({ id: i.id, sets: i.sets, reps: i.reps, where: i.where })) }));
}
/**
 * The coach's changes: { at, edits: { ruleId: { remove: true } | { items: { exId: { sets, reps } } } } }. Applied once per
 * saved version. A removal keeps the link (so it isn't re-added) but takes its exercises out of every session.
 */
export function applyCoachEdits(S, row, now = Date.now()) {
  const w = ensure(S), at = +new Date(row?.at || 0); if (!row?.edits || !(at > (w.coachAt || 0))) return [];
  const changed = [];
  for (const [rid, e] of Object.entries(row.edits)) {
    const a = w.active[rid]; if (!a) continue;
    if (e.remove) { if (!a.coachRemoved) { a.coachRemoved = now; changed.push(rid); } continue; }
    for (const it of a.items) { const x = e.items?.[it.id]; if (!x) continue; if (+x.sets > 0 && +x.sets <= 6) it.sets = +x.sets; if (x.reps && String(x.reps).length <= 12) it.reps = String(x.reps); changed.push(rid); a.coachEdited = true; }
  }
  w.coachAt = at;
  for (const rid of new Set(changed)) w.notices.push({ id: `coach_${rid}_${now}`, at: now, kind: 'coach', rule: rid, items: w.active[rid]?.items.map(i => i.id) || [] });
  return [...new Set(changed)];
}
