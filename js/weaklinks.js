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
  const extra = (S.weakLinks?.findings || []).filter(f => f.at > since && trusted(f));
  return [...out, ...extra].sort((a, b) => a.at - b.at);
}

/**
 * Is this pattern confirmed? Only observations after `after` count (a cleared or undone link needs fresh evidence).
 * @returns null or { by: 'sets'|'assessment', n, at, ex, fault, test }
 */
export function confirmed(obs, kind, { now = Date.now(), after = 0 } = {}) {
  const mine = obs.filter(o => o.kind === kind && o.at > after);
  const test = [...mine].reverse().find(o => o.source !== 'camera');
  // The latest deliberate test decides for itself: seen once is enough, clean says no.
  if (test?.seen) return { by: 'assessment', n: 1, at: test.at, test: test.test };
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
  if ((ctx.coachCovers || []).includes(rule.id)) return 'perflab'; // the coach's Performance Lab programme owns it
  if ((rule.areas || []).some(a => (ctx.pain || []).includes(a))) return 'pain';
  if (ctx.rehabArea && (rule.rehab || []).includes(ctx.rehabArea)) return 'rehab';
  return null;
}
/** Can this exercise go into their sessions? Equipment, sore areas, skips, high-impact swaps. */
export function usable(lib, id, ctx = {}) {
  return !!lib[id] && canDo(lib, id, ctx.have) && !hurts(lib, id, ctx.pain || []) && !(ctx.avoid || []).includes(id) && !(ctx.impact || []).includes(id);
}
/** The exercises a rule adds for this person (perSession of them), in order. */
export function pick(rule, lib, ctx = {}) {
  return rule.add.filter(a => usable(lib, a.id, ctx)).slice(0, rule.perSession || 1).map(a => ({ ...a }));
}

/**
 * Bring the weak links up to date: confirm new ones, re-check active ones after their retest date, drop what is clean.
 * ctx: { have, pain, avoid, impact, rehabPaused, rehabArea, coachCovers, nextIndex, planLen, coached }.
 * @returns { added: [ruleId], removed: [ruleId] }
 */
export function update(S, lib, ctx = {}, now = Date.now()) {
  const w = ensure(S), obs = collect(S, lib, now), added = [], removed = [];
  for (const rule of RULES) {
    const act = w.active[rule.id];
    if (act) {
      if (act.coachRemoved) continue;
      if (now < act.retestAt) continue;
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
    const items = pick(rule, lib, ctx); if (!items.length) continue;
    w.active[rule.id] = { id: rule.id, since: now, by: c.by, ...(c.underLoad ? { underLoad: true } : {}), n: c.n, ex: c.ex || null, test: c.test || null, items, perWeek: rule.perWeek,
      startIndex: ctx.nextIndex || 0, retestAt: now + rule.retestWeeks * WEEK, coached: !!ctx.coached };
    added.push(rule.id);
    w.notices.push({ id: `add_${rule.id}_${now}`, at: now, kind: 'added', rule: rule.id, items: items.map(i => i.id), ex: c.ex || null });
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
    if (have.has(it.id) || !usable(lib, it.id, ctx)) continue;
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
export const openNotices = state => (state?.notices || []).filter(n => !n.done && (n.kind !== 'added' || state.active?.[n.rule])).reverse();

const nameOf = (lib, id) => lib[id]?.name || id;
const list = names => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** "We noticed X in your split squats, so we've added Y to your plan." Plain words, no diagnosis, no promise. */
export function noticeText(n, state, lib) {
  const r = RULE[n.rule]; if (!r) return '';
  const a = state?.active?.[n.rule], where = n.ex ? `in your ${nameOf(lib, n.ex)} sets` : a?.test || r.test ? `in ${a?.test === 'bodymap' ? 'your Biomechanics Scan' : r.test}` : '';
  const names = n.items.map(id => nameOf(lib, id));
  if (n.kind === 'removed') return `Your re-check looked steady: we didn't see ${r.label} ${where}. We've taken ${list(names)} out of your plan.`;
  if (n.kind === 'rehab') return `We noticed ${r.label} ${where}, and you've told us that area hurts. Rather than add exercises to a sore area, a rehab plan for your ${(n.area || r.rehab[0]).toLowerCase()} can take you step by step. It starts with a few safety questions.`;
  if (n.kind === 'coach') return `Your coach changed the ${r.short.toLowerCase()} exercises in your plan.`;
  const spots = [...new Set((a?.items || []).map(i => i.where))].map(w => (w === 'warmup' ? 'your warm-up' : 'the end of your session'));
  if (a?.underLoad) return `Your ${a.test === 'bodymap' ? 'Biomechanics Scan' : 'check'} looked steady, but we noticed ${r.label} in ${a.n} of your ${n.ex ? nameOf(lib, n.ex) + ' ' : ''}sets. It may show up under load or when you're tired, so we've added ${list(names)} to ${list(spots) || 'your plan'}, ${a.perWeek || r.perWeek} days a week.`;
  return `We noticed ${r.label} ${where}, so we've added ${list(names)} to ${list(spots) || 'your plan'}, ${a?.perWeek || r.perWeek} days a week.${r.goesWith ? ' ' + r.goesWith : ''}${r.needs3d ? ' This is read with the iPhone\'s 3D tracking only.' : ''}`;
}
/** The short line under the notice: when the re-check is, and that it's a pattern, not a verdict. */
export function retestText(a, lib) {
  if (!a) return '';
  const r = RULE[a.id], what = a.ex ? `film a set of ${nameOf(lib, a.ex)}` : `repeat ${r.test || 'the check'}`;
  const d = new Date(a.retestAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return a.due ? `Time to re-check: ${what}. If it looks steady, we'll take these out.` : `We'll check again from ${d}: ${what}. It's a pattern we noticed, not a diagnosis.`;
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
    for (const it of a.items) { const x = e.items?.[it.id]; if (!x) continue; if (+x.sets > 0 && +x.sets <= 6) it.sets = +x.sets; if (x.reps && String(x.reps).length <= 12) it.reps = String(x.reps); changed.push(rid); }
  }
  w.coachAt = at;
  for (const rid of new Set(changed)) w.notices.push({ id: `coach_${rid}_${now}`, at: now, kind: 'coach', rule: rid, items: w.active[rid]?.items.map(i => i.id) || [] });
  return [...new Set(changed)];
}
