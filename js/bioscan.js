// Biomechanics Scan (QK 2026-12-12): the monthly guided check that finds weak spots and puts them into the plan, so
// people who don't film their sets still get coached. The scan itself is the "Map my body" movement sequence
// (js/bodymap.js); when the server analysis is switched on (js/server3d.js, adults, consent) it also adds the 3D body.
//
// What this module adds on top of the body map:
//  1. schedule   due every SCAN_EVERY_DAYS; offered at the end of sign-up ("now or later"), and reminded at the gym
//                after the first logged set of a session, once per session, at most SKIP_LIMIT skips per cycle.
//  2. history    each scan is kept small (numbers and findings, never video) in S.bioScan.scans, last 12.
//  3. reconcile  the scan and the daily camera sets must never contradict each other. For each weak-link pattern the
//                scan's verdict is read together with the camera sets of the 30 days before it:
//                  agree      seen in both                       → added, "both show it"
//                  scanOnly   seen in the scan, sets steady/none → added (the scan is the deliberate test)
//                  underLoad  steady in the scan, 2+ sets saw it → kept, "may show under load or when tired"
//                  watch      steady in the scan, 1 set saw it   → not added, we keep watching
//                  clean      steady in both
//                  setsOnly   not part of the scan, sets saw it  → handled by the usual 2-set rule
//                js/weaklinks.js confirmed() applies the same "underLoad" rule, so the plan matches what the scan says.
//  4. compare    this scan against the last one ("Ankle bend 18° → 24°").
//  5. report     one "Biomechanics" card in the monthly report (js/brain-report.js).
// Wording: "pattern", "we noticed", never a diagnosis or a cause. Pure (no DOM); tests/bioscan.test.mjs.
import { RULE, CONFIRM_SETS, CONFIRM_WINDOW_DAYS } from './correctives-rules.js';
import { collect } from './weaklinks.js';

const DAY = 864e5;
export const SCAN_EVERY_DAYS = 30;
export const SKIP_LIMIT = 3;
export const NAME = 'Biomechanics Scan';

export function ensure(S) {
  const b = (S.bioScan ||= {});
  b.scans ||= []; b.skips ||= 0; b.cycleAt ||= 0;
  return b;
}

/** The latest scan: a saved Biomechanics Scan, or an older body map that counts as one. */
export function lastScan(S) {
  const s = S.bioScan?.scans || [];
  if (s.length) return s[s.length - 1];
  const b = S.profile?.body;
  return b?.ok && !b.demo && b.at ? { at: b.at, fromBodyMap: true, nums: numbersOf(b), findings: [] } : null;
}
export function dueAt(S) { const l = lastScan(S); return l ? l.at + SCAN_EVERY_DAYS * DAY : 0; }
export const isDue = (S, now = Date.now()) => now >= dueAt(S);

/* One reminder for the whole scan (One Scan, 1 Jan 2027), never one for each part. It counts from the last whole scan or the
 * last Biomechanics Scan, whichever is later. A whole scan counts even when the moves were left out or skipped, so nobody
 * whose moves are held is asked again and again. The moves keep their own date (isDue). */
export const wholeDueAt = S => Math.max(dueAt(S), S.bioScan?.fullAt ? S.bioScan.fullAt + SCAN_EVERY_DAYS * DAY : 0);
export const isWholeDue = (S, now = Date.now()) => now >= wholeDueAt(S);
export function markWhole(S, now = Date.now()) { const b = ensure(S); b.fullAt = now; delete b.homeLaterAt; }

/**
 * Show the gym reminder now? Only when the scan is due, after the person has logged a set in this session, once per
 * session, and not after SKIP_LIMIT "Later" taps in this cycle (the count resets when the next cycle starts).
 * ctx: { sessionKey, setsThisSession, minor? }
 */
export function shouldRemind(S, ctx = {}, now = Date.now()) {
  if (!isDue(S, now) || !(ctx.setsThisSession >= 1) || !ctx.sessionKey) return false;
  const b = S.bioScan || {};
  if (b.remindedFor === ctx.sessionKey) return false;
  if ((b.cycleAt || 0) >= dueAt(S) && (b.skips || 0) >= SKIP_LIMIT) return false;
  return true;
}
export function markReminded(S, sessionKey) { ensure(S).remindedFor = sessionKey; }
/** "Later": counts towards the skip limit of this cycle. */
export function skip(S, now = Date.now()) {
  const b = ensure(S), cyc = dueAt(S);
  if ((b.cycleAt || 0) < cyc) { b.cycleAt = cyc || now; b.skips = 0; }
  b.skips += 1;
  return b.skips;
}

/** The numbers a scan keeps from the body map (degrees, rounded). */
export function numbersOf(body) {
  const n = {};
  const put = (k, v) => { if (Number.isFinite(+v)) n[k] = Math.round(+v); };
  put('depth', body?.kneeMin); put('ankle', body?.shinAtDepth); put('reach', body?.shoulderFlex); put('hinge', body?.hingeMin);
  return n;
}
export const NUM_LABEL = { depth: 'Best squat depth (knee angle)', ankle: 'Ankle bend', reach: 'Overhead reach', hinge: 'Hip hinge' };
// Which way is better for each number: depth and hinge are joint angles (smaller = deeper), ankle and reach bigger.
const BETTER = { depth: 'down', ankle: 'up', reach: 'up', hinge: 'down' };

/**
 * Save a finished scan from a body map result. Its findings are what the weak-link engine reads from that body map
 * (collect(), test 'bodymap'), so the scan and the plan use the very same verdicts. Optional server3d: a small result
 * from js/server3d.js historyEntry() (no video).
 */
export function recordScan(S, body, lib, { server3d = null, now = Date.now() } = {}) {
  if (!body?.ok || body.demo) return null;
  const at = body.at || now;
  const findings = collect(S, lib, now).filter(o => o.source === 'assessment' && o.test === 'bodymap' && o.at === at).map(o => ({ kind: o.kind, seen: !!o.seen }));
  const b = ensure(S);
  const scan = { at, nums: numbersOf(body), findings, ...(server3d ? { server3d } : {}) };
  b.scans = [...b.scans.filter(s => s.at !== at), scan].slice(-12);
  b.skips = 0; b.cycleAt = 0; delete b.remindedFor;
  return scan;
}

/**
 * Read the scan together with the camera sets of the CONFIRM_WINDOW_DAYS before it.
 * @returns [{ kind, label, scan: 'seen'|'clean'|null, sets: { seen, total }, verdict, line }]
 */
export function reconcile(S, lib, scan = lastScan(S), now = Date.now()) {
  if (!scan) return [];
  const from = scan.at - CONFIRM_WINDOW_DAYS * DAY;
  const cam = collect(S, lib, now).filter(o => o.source === 'camera' && o.at > from && o.at <= scan.at + DAY);
  const kinds = new Set([...(scan.findings || []).map(f => f.kind), ...cam.filter(o => o.seen).map(o => o.kind)]);
  const out = [];
  for (const kind of kinds) {
    const r = RULE[kind]; if (!r) continue;
    const f = (scan.findings || []).find(x => x.kind === kind);
    const mine = cam.filter(o => o.kind === kind), seen = mine.filter(o => o.seen).length;
    const sets = { seen, total: mine.length };
    const v = verdictOf(f ? (f.seen ? 'seen' : 'clean') : null, sets);
    out.push({ kind, label: r.label, short: r.short, scan: f ? (f.seen ? 'seen' : 'clean') : null, sets, verdict: v, line: lineFor(v, r, sets) });
  }
  const order = { agree: 0, underLoad: 1, scanOnly: 2, setsOnly: 3, watch: 4, clean: 5 };
  return out.sort((a, b) => order[a.verdict] - order[b.verdict] || RULE[a.kind].priority - RULE[b.kind].priority);
}

export function verdictOf(scan, sets) {
  if (scan === 'seen') return sets.seen ? 'agree' : 'scanOnly';
  if (scan === 'clean') return sets.seen >= CONFIRM_SETS ? 'underLoad' : sets.seen ? 'watch' : 'clean';
  return 'setsOnly';
}

const sets = n => `${n} set${n === 1 ? '' : 's'}`;
const filmed = n => `${n} filmed set${n === 1 ? '' : 's'}`;
function lineFor(v, r, s) {
  const L = r.label;
  if (v === 'agree') return `Your scan showed ${L}, and so did ${s.seen} of your ${filmed(s.total)}. We've added exercises for it.`;
  if (v === 'scanOnly') return s.total >= CONFIRM_SETS
    ? `Your scan showed ${L}. Your recent filmed sets looked steadier, so it may show most in slower, deeper reps. We've added exercises for it.`
    : `Your scan showed ${L}. We've added exercises for it.`;
  if (v === 'underLoad') return `Your scan looked steady, but ${L} showed in ${s.seen} of your ${sets(s.total)}. It may show up under load or when you're tired, so the exercises stay in your plan.`;
  if (v === 'watch') return `Steady in your scan. It showed once in your training sets, so we'll keep an eye on it.`;
  if (v === 'clean') return `Steady in your scan and in your filmed sets.`;
  return `We noticed ${L} in ${s.seen} of your ${filmed(s.total)}. The scan doesn't test this movement.`;
}

/** This scan against the one before: [{ k, label, from, to, better }] (better: true, false or null when unchanged). */
export function compare(prev, cur) {
  if (!prev?.nums || !cur?.nums) return [];
  return Object.keys(NUM_LABEL).filter(k => prev.nums[k] != null && cur.nums[k] != null).map(k => {
    const d = cur.nums[k] - prev.nums[k];
    return { k, label: NUM_LABEL[k], from: prev.nums[k], to: cur.nums[k], better: Math.abs(d) < 3 ? null : (BETTER[k] === 'up') === d > 0 };
  });
}

/** The scan before `scan` (for compare). */
export function previousOf(S, scan) {
  const s = (S.bioScan?.scans || []).filter(x => x.at < (scan?.at || 0));
  return s[s.length - 1] || null;
}

/** Monthly report card numbers for month [from, to): the latest scan in it against the one before. */
export function monthCard(S, from, to) {
  const s = (S.bioScan?.scans || []).filter(x => x.at >= from && x.at < to);
  if (!s.length) return null;
  const cur = s[s.length - 1], prev = previousOf(S, cur);
  return { at: cur.at, nums: cur.nums, prevNums: prev?.nums || null, found: (cur.findings || []).filter(f => f.seen).length, prevFound: prev ? (prev.findings || []).filter(f => f.seen).length : null };
}
