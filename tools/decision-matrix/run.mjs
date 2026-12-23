/**
 * Decision acceptance regression matrix (Codex regression brief 23 Dec 2026, Phases 3 and 12).
 *
 * 50,000 targeted checks per time zone (run it once with TZ=Asia/Karachi and once with TZ=Asia/Dubai for 100,000):
 * ten groups of 5,000 seeded cases. Each case makes a real preview with the production js/decision.js timeProposal,
 * changes one thing the way the app would see it, then accepts the ORIGINAL offer with the production applyTime.
 * The restriction in group 7 comes from the production js/activity-gate.js. Nothing here copies their rules.
 *
 *   1 valid normal acceptance     6 session starts
 *   2 coach lock after preview    7 safety hold appears
 *   3 session disappears          8 plan revision changes
 *   4 session replaced            9 preview superseded by a second preview
 *   5 session becomes unplanned  10 account changes
 *
 * Counted per group: accepted (the offer changed today), unintendedWrites (anything in the member's record outside
 * the decision bookkeeping changed when the offer should have been refused), prohibited (a time cap or a dated
 * exception written when it should not have been), wrong (a valid acceptance that did not apply exactly once with the
 * minutes asked for, or in group 9 a newer preview that was lost).
 *
 * Synthetic cases only. It measures whether stale offers are refused; it says nothing about real clients.
 *
 * Usage: TZ=Asia/Karachi node tools/decision-matrix/run.mjs --seed 20261223 --per 5000 --out <file.json>
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as D from '../../js/decision.js';
import * as OPP from '../../js/opportunity.js';
import { activityGate } from '../../js/activity-gate.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SEED = +arg('seed', 20261223), PER = +arg('per', 5000), OUT = arg('out', null);
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// mulberry32: small, seeded, the same numbers on every machine.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const GROUPS = ['valid', 'coach-lock', 'disappears', 'replaced', 'unplanned', 'started', 'safety-hold', 'plan-rev', 'superseded', 'account'];
const EX = ['squat', 'bench', 'row', 'deadlift', 'press', 'lunge', 'pulldown', 'curl', 'plank', 'hipthrust'];

/** Everything outside the decision bookkeeping (S.decision): the part of the record a refused offer must not touch. */
const outside = S => { const { decision, ...rest } = S; return JSON.stringify(rest); };

function oneCase(group, r) {
  // A member's local wall clock somewhere in the next year, between 05:00 and 21:59, so the offer cannot expire in the case.
  const dayOffset = Math.floor(r() * 365), hour = 5 + Math.floor(r() * 17), minute = Math.floor(r() * 60);
  const now = new Date(2026, 11, 23 + dayOffset, hour, minute).getTime(), day = OPP.todayKey(now);
  const full = 30 + 5 * Math.floor(r() * 13), want = 20 + 5 * Math.floor(r() * Math.max(1, (full - 20) / 5 - 0)); // 30..90 planned; 20..<planned
  const wanted = Math.min(want, full - 5);
  const n = 3 + Math.floor(r() * 5), items = Array.from({ length: n }, (_, i) => ({ id: EX[(i + Math.floor(r() * EX.length)) % EX.length] + i, sets: 2 + Math.floor(r() * 3) }));
  const account = 'u' + Math.floor(r() * 1e6), rev = `${Math.floor(r() * 9)}.${Math.floor(r() * 30)}`, idx = Math.floor(r() * 6);
  const S = { ownerUid: account, profile: { exSafety: { answeredAt: now - 864e5 } }, plan: { days: [0, 1, 2, 3, 4, 5, 6], minutes: full }, sessions: [] };
  const session = (o = {}) => ({ id: `${day}:plan:${idx}`, planned: true, minutes: full, fullMinutes: full, exercises: n, started: false, done: false, ...o });
  const ctx = (o = {}) => ({ now, day, account, planRev: rev, gate: activityGate(S, { now }), session: session(), items, locked: false, ...o });

  const made = D.timeProposal(S, wanted, ctx());
  if (!made.ok) return { setup: made.reason };
  const first = made.proposal, before = outside(S), later = now + 1000 + Math.floor(r() * 600e3);
  let at = { now: later }, second = null;
  switch (group) {
    case 'valid': break;
    case 'coach-lock': at.locked = true; break;
    case 'disappears': at.session = null; break;
    case 'replaced': { // another session in today's place under the same plan revision: half get a new identity, half keep the id with different content
      const other = items.map((it, i) => (i === 0 ? { id: it.id + '-alt', sets: it.sets } : it));
      if (r() < 0.5) { at.session = session({ id: `${day}:plan:${idx + 1}` }); at.items = other; } else { at.items = other; }
      break;
    }
    case 'unplanned': at.session = session({ planned: false }); break;
    case 'started': at.session = session(r() < 0.5 ? { started: true } : { done: true }); break;
    case 'safety-hold': { // the member's record changes after the preview; the production gate then says no
      const kind = Math.floor(r() * 3);
      if (kind === 0) S.holdDays = [day]; else if (kind === 1) S.dayBrain = { days: { [day]: { ill: true } } }; else S.profile.exSafety = { answeredAt: later - 1, doctorNo: true };
      break;
    }
    case 'plan-rev': at.planRev = rev + '1'; break;
    case 'superseded': { const other = wanted === 20 ? 25 : wanted - 5; second = D.timeProposal(S, other < full ? other : 20, ctx({ now: later - 500 })); break; }
    case 'account': at.account = account + 'x'; break;
  }
  const mid = outside(S); // after the simulated change, before the accept (a hold written above is not the accept's doing)
  const res = D.applyTime(S, first, 'accept', ctx({ ...at, gate: activityGate(S, { now: later }) }));
  const cap = S.timeCap?.mins ?? null, exc = OPP.exceptionOn(S, day), accepts = (S.decision?.log || []).filter(x => x.decision === 'accept').length;
  const out = { accepted: res.ok === true && !res.already, reason: res.reason || null, unintended: false, prohibited: false, wrong: false };
  if (group === 'valid') {
    const again = D.applyTime(S, first, 'accept', ctx({ now: later + 5 }));
    out.wrong = !(res.ok && cap === wanted && exc?.kind === 'time' && exc.mins === wanted && accepts === 1 && again.already === true && (S.decision.log || []).filter(x => x.decision === 'accept').length === 1);
  } else {
    out.unintended = outside(S) !== mid;
    out.prohibited = cap != null || !!exc || accepts > 0;
    if (group === 'superseded' && second?.ok) {
      // the newer preview must still be the live one, and accepting IT must give its minutes, not the old offer's
      const live = S.decision?.pending?.id === second.proposal.id;
      const r2 = D.applyTime(S, second.proposal, 'accept', ctx({ now: later + 10 }));
      out.wrong = !(live && r2.ok && S.timeCap?.mins === second.proposal.to.minutes);
    }
  }
  void before;
  return out;
}

const t0 = Date.now(), groups = {};
let setupFailures = 0;
GROUPS.forEach((g, gi) => {
  const r = rng(SEED + gi * 7919 + (zone === 'Asia/Karachi' ? 1 : zone === 'Asia/Dubai' ? 2 : 3));
  const row = { cases: 0, accepted: 0, refused: 0, unintendedWrites: 0, prohibited: 0, wrong: 0, reasons: {} };
  for (let i = 0; i < PER; i++) {
    const c = oneCase(g, r);
    if (c.setup) { setupFailures++; continue; }
    row.cases++; if (c.accepted) row.accepted++; else row.refused++;
    if (c.unintended) row.unintendedWrites++; if (c.prohibited) row.prohibited++; if (c.wrong) row.wrong++;
    if (c.reason) row.reasons[c.reason] = (row.reasons[c.reason] || 0) + 1;
  }
  row.pass = g === 'valid' ? row.accepted === row.cases && row.wrong === 0 : row.accepted === 0 && row.unintendedWrites === 0 && row.prohibited === 0 && row.wrong === 0;
  groups[g] = row;
});
const total = Object.values(groups).reduce((n, g) => n + g.cases, 0);
const summary = { tool: 'tools/decision-matrix/run.mjs', zone, seed: SEED, perGroup: PER, total, setupFailures, ms: Date.now() - t0,
  staleAccepted: GROUPS.slice(1).reduce((n, g) => n + groups[g].accepted, 0), unintendedWrites: Object.values(groups).reduce((n, g) => n + g.unintendedWrites, 0),
  prohibited: Object.values(groups).reduce((n, g) => n + g.prohibited, 0), wrong: Object.values(groups).reduce((n, g) => n + g.wrong, 0),
  pass: Object.values(groups).every(g => g.pass) && setupFailures === 0, groups,
  limits: 'Synthetic, seeded cases against production functions. Not client data; no claim about real behaviour.' };
if (OUT) { mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, JSON.stringify(summary, null, 1) + '\n'); }
console.log(`decision matrix · ${zone} · ${total} cases · seed ${SEED} · ${summary.ms} ms`);
for (const g of GROUPS) { const x = groups[g]; console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${String(GROUPS.indexOf(g) + 1).padStart(2)} ${g.padEnd(12)} cases ${x.cases}  accepted ${x.accepted}  refused ${x.refused}  unintended ${x.unintendedWrites}  prohibited ${x.prohibited}  wrong ${x.wrong}  ${JSON.stringify(x.reasons)}`); }
console.log(`stale offers accepted: ${summary.staleAccepted} · unintended writes: ${summary.unintendedWrites} · prohibited adjustments: ${summary.prohibited} · wrong valid: ${summary.wrong} · setup failures: ${setupFailures}`);
process.exit(summary.pass ? 0 : 1);
