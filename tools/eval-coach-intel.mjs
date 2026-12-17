#!/usr/bin/env node
// Coach-intelligence before/after evaluation (QK master prompt rev 3, 17 Dec 2026, "First implementation priority").
// Deterministic: 200 seeded synthetic people, fixed "now" (Thursday 17 Dec 2026, local noon). It loads ONLY the
// modules of the checkout it is pointed at (js/barrier.js, js/opportunity.js, js/dash.js) and reports "not present"
// for any that are missing, so it runs on an old checkout and a new one alike.
//
//   node tools/eval-coach-intel.mjs <label> [--root <checkout>]
//   e.g. node tools/eval-coach-intel.mjs after
//        node tools/eval-coach-intel.mjs before --root /path/to/old/checkout
//
// Prints a plain table and writes docs/coach-intel/eval-<label>.json next to this tool.
// Ground truth: a planned day is "truly missed" only when the synthetic person explicitly skipped it. Rest weeks,
// travel, a late watch sync and simply not logging are not misses (the person trained or rested on purpose).
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const label = (args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--root') || 'run').replace(/[^\w.-]/g, '_');
const rootArg = args.includes('--root') ? args[args.indexOf('--root') + 1] : null;
const HERE = path.dirname(fileURLToPath(import.meta.url)), OWN = path.resolve(HERE, '..');
const ROOT = path.resolve(rootArg || OWN);

async function load(rel) {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) return null;
  try { return await import(pathToFileURL(f).href); } catch (e) { return { __error: String(e?.message || e) }; }
}
const BR = await load('js/barrier.js'), OPP = await load('js/opportunity.js'), DASH = await load('js/dash.js');
const present = m => m && !m.__error;

/* ---------- Seeded synthetic people ---------- */
const DAY = 864e5, NOW = new Date(2026, 11, 17, 12, 0, 0).getTime();
const pad = n => String(n).padStart(2, '0');
const keyOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayAt = (n, h) => { const d = new Date(NOW - n * DAY); d.setHours(h, 0, 0, 0); return d.getTime(); };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261217);
const pick = xs => xs[Math.floor(R() * xs.length)];
const PLANS = [[1, 3, 5], [1, 4], [0, 2, 4], [1, 2, 4, 6], [2, 4, 6], [1, 3, 5, 6], [0, 3]];
const KINDS = [ // [kind, how many]
  ['regular', 50],     // trains every planned day, logs in the app
  ['rest-week', 25],   // took last week off on purpose, said nothing
  ['travel', 20],      // travelling (profile.travel), trained in hotel gyms without logging
  ['late-sync', 30],   // trains with a watch; the last 3 days have not synced yet
  ['empty-logs', 25],  // trains but never logs anything
  ['true-skips', 35],  // said "Skipping today" on 2–4 planned days, trained the rest
  ['pain', 15],        // marked planned days as held for pain/illness, trained the rest
];
function makePerson(i, kind) {
  const days = pick(PLANS), minutes = pick([30, 45, 60, { 1: 60, 3: 45, 5: 60 }]);
  const S = { plan: { days, minutes: typeof minutes === 'object' ? Object.fromEntries(days.map(d => [d, pick([30, 45, 60])])) : minutes, setAt: NOW - (28 + Math.floor(R() * 30)) * DAY },
    sessions: [], outside: [], oppLog: [], runs: [], classes: [], profile: { startedAt: NOW - 60 * DAY }, ownerUid: `p${i}`, dayBrain: { days: {} } };
  const truth = new Set(); let lastOpen = NOW - Math.floor(R() * 2) * DAY;
  for (let n = 1; n <= 21; n++) {
    const t = dayAt(n, 18), k = keyOf(t); if (!days.includes(new Date(t).getDay())) continue;
    if (kind === 'regular') S.sessions.push({ at: t, id: `s${n}` });
    else if (kind === 'rest-week') { if (n > 7) S.sessions.push({ at: t }); else lastOpen = NOW - 8 * DAY; }
    else if (kind === 'travel') { S.profile.travel = { kind: 'hotel', until: NOW + 3 * DAY }; if (n > 10) S.sessions.push({ at: t }); lastOpen = NOW - 4 * DAY; }
    else if (kind === 'late-sync') { if (n > 3) S.outside.push({ start: dayAt(n, 7), end: dayAt(n, 8), type: 'strength' }); lastOpen = NOW - 4 * DAY; }
    else if (kind === 'empty-logs') { lastOpen = NOW - (3 + Math.floor(R() * 5)) * DAY; }
    else if (kind === 'true-skips') { if (n <= 14 && truth.size < 2 + Math.floor(R() * 3) && R() < 0.7) { truth.add(k); S.oppLog.push({ day: k, id: 'plan', status: 'missed', at: t + 3600e3 }); } else S.sessions.push({ at: t }); }
    else if (kind === 'pain') { S.profile.pain = ['knee']; if (n <= 10 && R() < 0.6) { S.oppLog.push({ day: k, id: 'plan', status: 'blocked', at: t }); S.dayBrain.days[k] = { ill: true }; } else S.sessions.push({ at: t }); }
  }
  if (kind === 'regular') lastOpen = Math.max(...S.sessions.map(s => s.at), NOW - DAY);
  return { id: `p${i}`, kind, S, truth, lastOpen };
}
const people = []; let i = 0;
for (const [kind, n] of KINDS) for (let j = 0; j < n; j++) people.push(makePerson(i++, kind));

/* ---------- Measures ---------- */
const lookbackKeys = new Set(Array.from({ length: 14 }, (_, n) => keyOf(NOW - (n + 1) * DAY)));
const res = { label, root: ROOT === OWN ? '(this checkout)' : ROOT, people: people.length, now: new Date(NOW).toString(),
  modules: { 'js/barrier.js': present(BR) ? 'present' : BR?.__error ? 'error' : 'not present', 'js/opportunity.js': present(OPP) ? 'present' : OPP?.__error ? 'error' : 'not present', 'js/dash.js': present(DASH) ? 'present' : DASH?.__error ? 'error' : 'not present' } };
const track = S => { if (present(OPP) && OPP.trackPlan) OPP.trackPlan(S, S.plan.setAt); };

if (present(BR)) {
  let falseDays = 0, falsePeople = 0, askedSilent = 0, recurringFromSilence = 0, trueTotal = 0, trueCaught = 0, truePeople = 0, truePeopleAsked = 0;
  const byKind = {};
  for (const p of people) {
    const S = structuredClone(p.S); track(S);
    const flagged = new Set(BR.missedDays(S, NOW).map(keyOf)), wrong = [...flagged].filter(k => !p.truth.has(k)).length;
    const asked = !!BR.due(S, NOW), truthIn = [...p.truth].filter(k => lookbackKeys.has(k));
    falseDays += wrong; if (wrong && asked && truthIn.length < 2) falsePeople++;
    trueTotal += truthIn.length; trueCaught += truthIn.filter(k => flagged.has(k)).length;
    if (truthIn.length >= 2) { truePeople++; if (asked) truePeopleAsked++; }
    const k = (byKind[p.kind] ||= { people: 0, falseMissedDays: 0, askedWithoutRealSkips: 0, inactiveOrSlipping: 0 }); k.people++; k.falseMissedDays += wrong;
    if (!truthIn.length && asked) {
      askedSilent++; k.askedWithoutRealSkips++;
      for (const id of ['time', 'energy']) { const pr = BR.proposal(S, id, { now: NOW }); if (pr?.kind === 'change') recurringFromSilence++; }
    }
  }
  res.a_falseMissedDays = falseDays; res.a_peopleAskedWithoutRealSkips = falsePeople;
  res.b_trueSkipsCaught = `${trueCaught} of ${trueTotal}`; res.b_trueSkipsCaughtCount = trueCaught; res.b_trueSkipsTotal = trueTotal; res.b_peopleWith2SkipsAsked = `${truePeopleAsked} of ${truePeople}`;
  res.c_peopleAskedFromSilence = askedSilent; res.c_recurringChangesProposedFromSilence = recurringFromSilence;
  res.byKind = byKind;

  // (d) Stale undo: accept a weekly change, edit the plan later in Training days, then press the old Undo.
  { const S = { plan: { days: [1, 3, 5], minutes: 60, setAt: NOW - 28 * DAY }, sessions: [], profile: {}, ownerUid: 'x' }; track(S);
    let p = BR.proposal(S, 'energy', { scope: 'forward', now: NOW }); if (BR.review) p = BR.review(S, p, NOW); BR.accept(S, p, NOW); track(S);
    S.plan.days = [2, 4]; track(S); BR.undo(S, NOW + 60e3);
    res.d_staleUndoOverwritesNewerEdit = JSON.stringify(S.plan.days) === '[2,4]' ? 'no' : 'yes'; }
  // (e) One-off change: "just today" for "Not enough time".
  { const S = { plan: { days: [1, 3, 5], minutes: 60, setAt: NOW - 28 * DAY }, sessions: [], profile: {}, ownerUid: 'x' }; track(S);
    const before = JSON.stringify({ d: S.plan.days, m: S.plan.minutes });
    const p = BR.proposal(S, 'time', { scope: 'today', now: NOW }); BR.accept(S, p, NOW);
    res.e_oneOffChangeMutatesBaseWeek = JSON.stringify({ d: S.plan.days, m: S.plan.minutes }) === before ? 'no' : 'yes'; }
} else { for (const k of ['a_falseMissedDays', 'b_trueSkipsCaught', 'c_recurringChangesProposedFromSilence', 'd_staleUndoOverwritesNewerEdit', 'e_oneOffChangeMutatesBaseWeek']) res[k] = 'not present'; }

if (present(DASH)) {
  let flagged = 0, nudged = 0, n = 0;
  const BAD = new Set(['inactive', 'slipping', 'missed']);
  for (const p of people.filter(x => ['late-sync', 'rest-week', 'travel'].includes(x.kind))) {
    const S = structuredClone(p.S); track(S); n++;
    const sets = [...S.sessions, ...S.outside.map(w => ({ at: w.start }))].filter(s => s.at <= p.lastOpen).map(s => ({ at: new Date(s.at).toISOString(), ex: 'squat', name: 'Squat', kg: 60, reps: 8, good: 8 }));
    const care = DASH.careSummary ? DASH.careSummary(S, NOW) : null;
    const card = DASH.clientCard({ id: p.id, name: p.id, weekly_goal: S.plan.days.length, care }, sets, [{ at: new Date(p.lastOpen).toISOString() }], [], { now: NOW });
    if (BAD.has(card.status)) { flagged++; res.byKind?.[p.kind] && res.byKind[p.kind].inactiveOrSlipping++; }
    if (DASH.needsYou && DASH.needsYou([card]).some(x => /nudge|encourage/i.test(x.action))) nudged++;
  }
  res.f_dashFlagsForLateSyncRestOrTravel = `${flagged} of ${n}`; res.f_dashFlagCount = flagged; res.f_dashNudgesSuggested = nudged; res.f_population = n;
} else res.f_dashFlagsForLateSyncRestOrTravel = 'not present';

/* ---------- Report ---------- */
const rows = [
  ['Modules', Object.entries(res.modules).map(([k, v]) => `${k.replace('js/', '')}: ${v}`).join(', ')],
  ['People (seeded)', res.people],
  ['(a) "Missed" days flagged that were not missed', res.a_falseMissedDays],
  ['    people asked "What got in the way?" without 2 real skips', res.a_peopleAskedWithoutRealSkips ?? '—'],
  ['(b) True skips caught', res.b_trueSkipsCaught],
  ['    people with 2+ real skips who were asked', res.b_peopleWith2SkipsAsked ?? '—'],
  ['(c) Recurring plan changes proposed from silence', res.c_recurringChangesProposedFromSilence],
  ['    people asked from silence', res.c_peopleAskedFromSilence ?? '—'],
  ['(d) Stale undo overwrites a newer edit', res.d_staleUndoOverwritesNewerEdit],
  ['(e) One-off change mutates the base week', res.e_oneOffChangeMutatesBaseWeek],
  ['(f) Coach flags (inactive/slipping/missed) for late sync, rest or travel', res.f_dashFlagsForLateSyncRestOrTravel],
  ['    nudges suggested to the coach for them', res.f_dashNudgesSuggested ?? '—'],
];
const w = Math.max(...rows.map(r => r[0].length));
console.log(`Coach-intelligence evaluation: ${label}  (${res.root})`);
console.log('-'.repeat(w + 24));
for (const [k, v] of rows) console.log(`${k.padEnd(w)}  ${v}`);
if (res.byKind) { console.log('\nBy kind of person (false "missed" days · asked without real skips · coach flags):'); for (const [k, v] of Object.entries(res.byKind)) console.log(`  ${k.padEnd(11)} ${String(v.people).padStart(3)} people  ${String(v.falseMissedDays).padStart(4)} · ${String(v.askedWithoutRealSkips).padStart(3)} · ${String(v.inactiveOrSlipping).padStart(3)}`); }
const outDir = path.join(OWN, 'docs', 'coach-intel'); fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `eval-${label}.json`), JSON.stringify(res, null, 2) + '\n');
console.log(`\nWrote docs/coach-intel/eval-${label}.json`);
