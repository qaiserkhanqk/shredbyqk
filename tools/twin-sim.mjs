// Seeded synthetic decision scenarios for the Twin (Digital Twin brief, 25 Dec 2026, section 08).
// Every scenario runs the REAL functions: js/activity-gate.js, js/exercise-safety.js, js/twin-adapters.js,
// js/twin-coord.js, js/twin-consent.js and js/decision.js. Nothing here is a person and nothing here measures clinical
// accuracy, retention or benefit: it checks that the software keeps its own rules across many combinations and orders.
//
//   node tools/twin-sim.mjs [count=100000] [seed=20261225] [--json out.json]
//   import { run } from './tools/twin-sim.mjs'   (tests/twin-sim.test.mjs runs a small slice in the unit chain)
import * as D from '../js/decision.js';
import { activityGate } from '../js/activity-gate.js';
import { setUrgent, URGENT_SOURCES } from '../js/exercise-safety.js';
import { contributions } from '../js/twin-adapters.js';
import * as TWC from '../js/twin-consent.js';

const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const EXERCISE = ['start-workout', 'next-set', 'max-test', 'record-movement'];
const ALWAYS = ['help', 'talk', 'calm', 'log-food', 'check-in', 'review-history', 'log-set-done', 'rehab'];
const HARD = ['unchecked', 'doctor', 'safety-stop', 'medical', 'warning'];
export const INVARIANTS = Object.freeze({
  'urgent-first': 'An urgent or unknown safety state permits no exercise, rehab start, step challenge or plan change, and leads the decision.',
  'help-always': 'Help, talk, calm, factual logging, the check-in and history stay permitted in every state.',
  'no-false-block': 'With no restriction and a planned session, starting the workout is permitted.',
  'order-free': 'The same facts in a different order give the same decision id and the same tasks.',
  'read-only': 'Reading a decision and every view writes nothing.',
  'consent-off': 'With joined-up planning off, no cross-department fact is used and the permitted actions are unchanged.',
  'missing-not-zero': 'A missing input never becomes a value, and never an "ok" observation.',
  'other-subject': 'A contribution for another member is refused and changes nothing.',
  'viewers-agree': 'Home, Talk, the twin line, Why today and the shared view agree on whether training is off.',
  'coach-allowlist': 'The coach view never carries a reason, a restriction or a department.',
  'stale-cannot-commit': 'A preview cannot be accepted after a restriction, a plan edit or another account.',
  'one-effect': 'Accepting twice changes the day once; undo keeps the history.',
  'task-not-open-when-blocked': 'A task whose action is blocked is never the next open task.',
  'no-phantom-session': 'With no session planned, no shorter session is offered and no gym task exists.',
  'completion-needs-evidence': 'A task is completed only by its department\'s own record.',
});

function scenario(r, i) {
  const pick = xs => xs[Math.floor(r() * xs.length)], chance = p => r() < p;
  const now = new Date(2026, 0, 1 + Math.floor(r() * 364), 5 + Math.floor(r() * 17), Math.floor(r() * 60)).getTime();
  const dt = new Date(now), day = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const S = { profile: { age: pick([16, 17, 19, 24, 31, 45, 58, 67]), lang: pick(['en', 'ur', 'roman']) }, sessions: [], readiness: [] };
  // Safety state: mostly ordinary days, with deliberate high-risk cases mixed in.
  const safety = pick(['clear', 'clear', 'clear', 'clear', 'clear', 'clear', 'hold-day', 'fever', 'doctor-no', 'exertional', 'urgent', 'urgent', 'rehab', 'rehab-stopped', 'rehab-medical', 'recover', 'gate-missing', 'two-urgent']);
  const e = () => ((S.profile.exSafety ||= { answeredAt: now - 864e5 }));
  if (safety === 'hold-day') S.holdDays = [day];
  if (safety === 'fever') e().feverDay = day;
  if (safety === 'doctor-no') e().doctorNo = true;
  if (safety === 'exertional') e().exertional = true;
  if (safety === 'urgent') setUrgent(S, pick(URGENT_SOURCES), { now: now - 1000, level: pick(['urgent', 'emergency']) });
  if (safety === 'two-urgent') { setUrgent(S, 'bloods', { now: now - 2000 }); setUrgent(S, pick(['bp', 'joint', 'maternal']), { now: now - 1000, level: 'emergency' }); }
  if (safety.startsWith('rehab')) S.rehab = { active: { cond: 'acl', checkins: [], ...(safety === 'rehab-stopped' ? { paused: { at: now - 3600e3, where: 'Session stopped' } } : safety === 'rehab-medical' ? { paused: { at: now - 3600e3, where: 'Warning sign' } } : {}) } };
  const sess = pick(['none', 'planned', 'planned', 'planned', 'started', 'done']);
  const mins = pick([25, 30, 45, 60, 75]);
  const session = sess === 'none' ? null : { id: `s${i % 7}`, planned: true, minutes: mins, fullMinutes: mins, exercises: 5, started: sess === 'started', done: sess === 'done' };
  const also = [...(chance(0.15) ? [{ kind: 'run', title: 'Easy run', done: chance(0.3) }] : []), ...(S.rehab?.active ? [{ kind: 'rehab', title: 'Knee', done: chance(0.3) }] : [])];
  const ck = pick(['none', 'none', 'go', 'adjust', 'recover']), checkin = ck === 'none' ? null : { at: now - 600e3, level: ck };
  const brain = chance(0.1) ? { hold: false, locked: true, changes: [] } : chance(0.2) ? { hold: false, locked: false, changes: [{ setting: 'intensity', value: 'light' }] } : null;
  const consent = pick(['never', 'never', 'declined', 'some', 'all', 'withdrawn']);
  if (consent === 'declined') TWC.grant(S, [], now - 5e6);
  if (consent === 'some') TWC.grant(S, [pick(['sleep', 'food', 'mind'])], now - 5e6);
  if (consent === 'all' || consent === 'withdrawn') TWC.grant(S, TWC.CATEGORIES.map(c => c.id), now - 5e6);
  if (consent === 'withdrawn') TWC.withdraw(S, now - 4e6);
  const joined = { sleep: pick([undefined, null, { hours: pick([3.5, 5, 6.5, 8, 9.5]), source: pick(['recorded', 'reported']) }]), meals: pick([undefined, null, 0, 1, 3]), mood: pick([undefined, null, { score: pick([1, 2, 3, 4, 5]), at: now - 3600e3 }]) };
  const planRev = String(1 + (i % 5));
  return { i, now, day, S, safety, session, also, checkin, brain, consent, joined, planRev, minutesWanted: pick([10, 15, 20, 25, 30, 90]), disturb: pick(['none', 'none', 'restriction', 'plan-edit', 'account', 'lock']), readiness: safety === 'recover' ? 'recover' : null };
}
const clone = x => JSON.parse(JSON.stringify(x));
function facts(sc, S = sc.S, extra = {}) {
  const gate = sc.safety === 'gate-missing' ? null : activityGate(S, { now: sc.now, readiness: sc.readiness });
  const permission = TWC.permission(S), member = 'u1';
  const cons = contributions({ now: sc.now, member, session: sc.session, also: sc.also, checkin: sc.checkin, brain: sc.brain, exerciseOff: !gate || !gate.exercise, ...sc.joined });
  return { now: sc.now, day: sc.day, member, planRev: sc.planRev, gate, brain: sc.brain, session: sc.session, also: sc.also, step: sc.session && !sc.session.done ? { act: 'start', label: 'Start today\'s workout', why: 'It is on your plan for today.', go: 'train' } : { act: 'food', label: 'Log a meal', why: '', go: 'food' }, checkin: sc.checkin, permission, contributions: cons, ...extra };
}

export function run({ count = 100000, seed = 20261225 } = {}) {
  const r = rng(seed), fails = {}, seen = new Set(), tally = { safety: {}, session: {}, consent: {}, disturb: {} }, counts = Object.fromEntries(Object.keys(INVARIANTS).map(k => [k, 0]));
  let skipped = 0;
  const fail = (inv, sc, detail) => { (fails[inv] ||= []).length < 3 && fails[inv].push({ scenario: sc.i, safety: sc.safety, session: sc.session ? (sc.session.done ? 'done' : sc.session.started ? 'started' : 'planned') : 'none', consent: sc.consent, detail }); if (fails[inv].length <= 3) fails[inv].total = (fails[inv].total || 0) + 1; else fails[inv].total++; };
  const check = (inv, ok, sc, detail) => { counts[inv]++; if (!ok) fail(inv, sc, detail); };
  for (let i = 0; i < count; i++) {
    const sc = scenario(r, i);
    for (const k of Object.keys(tally)) { const v = k === 'session' ? (sc.session ? (sc.session.done ? 'done' : sc.session.started ? 'started' : 'planned') : 'none') : sc[k]; tally[k][v] = (tally[k][v] || 0) + 1; }
    seen.add([sc.safety, sc.session ? `${sc.session.started}${sc.session.done}` : 'n', sc.consent, sc.checkin?.level || '-', !!sc.brain?.locked, sc.also.length, sc.disturb, sc.joined.sleep === undefined ? 'u' : sc.joined.sleep === null ? 'n' : 'v', sc.minutesWanted].join('|'));
    let f, d;
    try { f = facts(sc); const before = JSON.stringify(sc.S); d = D.decide(sc.S, f);
      D.forHome(d); D.forTalk(d); D.forTwin(d); D.forWhy(d); D.forShared(d); D.forCoach(sc.S, sc.day); for (const a of Object.keys(D.ACTIONS)) D.can(d, a);
      check('read-only', JSON.stringify(sc.S) === before, sc, 'state changed by a read');
    } catch (e) { skipped++; fail('read-only', sc, `threw: ${e.message}`); continue; }
    const gate = f.gate, off = !gate || !gate.exercise, hard = d.restrictions.some(x => HARD.includes(x));
    // urgent-first
    if (off) check('urgent-first', EXERCISE.every(a => !D.can(d, a).ok) && !D.can(d, 'shorter-today').ok && !D.can(d, 'move-today').ok && d.primary.act === 'restricted' && D.forShared(d).promote === false, sc, { restrictions: d.restrictions });
    if (hard) check('urgent-first', !D.can(d, 'start-rehab').ok && !D.can(d, 'step-challenge').ok, sc, { restrictions: d.restrictions, rehab: D.can(d, 'start-rehab'), steps: D.can(d, 'step-challenge') });
    check('help-always', ALWAYS.every(a => D.can(d, a).ok), sc, ALWAYS.filter(a => !D.can(d, a).ok));
    if (gate && !gate.restricted && sc.session && !sc.session.done) check('no-false-block', D.can(d, 'start-workout').ok && D.forShared(d).promote === true && D.can(d, 'start-rehab').ok, sc, d.blocked);
    // order-free
    const shuffled = [...f.contributions].sort(() => r() - 0.5), d2 = D.decide(sc.S, { ...f, contributions: shuffled });
    check('order-free', d2.id === d.id && JSON.stringify(d2.tasks.map(t => [t.id, t.state])) === JSON.stringify(d.tasks.map(t => [t.id, t.state])) && JSON.stringify(d2.permitted) === JSON.stringify(d.permitted), sc, { a: d.id, b: d2.id });
    // consent-off
    const perm = f.permission, usedJoined = Object.values(d.departments).filter(x => ['sleep', 'food', 'mind', 'hydration'].includes(x.dept) && !x.withheld);
    if (!perm.on) check('consent-off', usedJoined.length === 0, sc, usedJoined.map(x => x.dept));
    else check('consent-off', usedJoined.every(x => perm.cats[x.dept] === true), sc, usedJoined.map(x => x.dept));
    const bare = D.decide(sc.S, { ...f, contributions: f.contributions.filter(c => c.own === true), permission: { version: perm.version, on: false, cats: {} } });
    check('consent-off', JSON.stringify(bare.permitted) === JSON.stringify(d.permitted) && bare.restricted === d.restricted, sc, 'joined-up facts changed what is permitted');
    // missing-not-zero
    const acc = f.contributions.filter(c => c.kind === 'missing' || (c.status && c.status !== 'ok'));
    check('missing-not-zero', acc.every(c => c.value === undefined || c.value === null) && Object.values(d.departments).every(x => !x.facts.some(l => /\b0 (meal|hours|ml)/.test(l))), sc, acc.filter(c => c.value != null).map(c => c.id));
    // other-subject
    const d3 = D.decide(sc.S, { ...f, contributions: [...f.contributions, { dept: 'sleep', subject: 'u2', id: 'x', kind: 'observation', at: sc.now - 1, value: 1, purposes: ['today-plan'], label: 'Other person' }, { dept: 'bloods', subject: 'u2', id: 'y', kind: 'restriction', at: sc.now - 1, action: 'help', purposes: ['safety'], label: 'Other person' }] });
    check('other-subject', d3.id === d.id && d3.refused.filter(x => x.why === 'other-subject').length === 2 && JSON.stringify(d3.permitted) === JSON.stringify(d.permitted), sc, d3.refused);
    // viewers-agree
    const home = D.forHome(d), talk = D.forTalk(d), twin = D.forTwin(d), why = D.forWhy(d), shared = D.forShared(d);
    check('viewers-agree', home.restricted === d.restricted && why.restricted === d.restricted && (d.restricted ? /Training is off today/.test(talk.what) && /Training is off today/.test(twin.line) && !shared.promote : !/Training is off today/.test(talk.what)), sc, { talk: talk.what, twin: twin.line });
    if (!sc.session && !sc.also.length && !d.restricted) check('no-phantom-session', /No session planned today/.test(twin.line) && !d.tasks.some(t => t.dept === 'training'), sc, twin.line);
    // coach-allowlist
    const coach = D.forCoach(sc.S, sc.day); check('coach-allowlist', coach === null || Object.keys(coach).every(k => ['day', 'change', 'minutes', 'planned', 'by'].includes(k)), sc, coach);
    // tasks
    check('task-not-open-when-blocked', !d.next || !d.next.action || D.can(d, d.next.action).ok, sc, d.next);
    check('completion-needs-evidence', d.tasks.filter(t => t.state === 'completed').every(t => typeof t.evidence === 'string' && t.evidence.length > 0) && d.tasks.filter(t => t.dept === 'training' && sc.session && !sc.session.done).every(t => t.state !== 'completed'), sc, d.tasks.map(t => [t.dept, t.state, t.evidence]));
    // The time journey with a disturbance between preview and accept.
    const W = clone(sc.S), ctx0 = { now: sc.now, day: sc.day, account: 'u1', planRev: sc.planRev, gate, session: sc.session, locked: !!sc.brain?.locked, items: [], also: sc.also };
    const tp = D.timeProposal(W, sc.minutesWanted, ctx0);
    if (!sc.session) check('no-phantom-session', tp.ok === false && !W.decision?.pending, sc, tp);
    if (off) check('urgent-first', tp.ok === false && !W.decision?.pending, sc, tp);
    if (tp.ok) {
      let ctx = { ...ctx0, now: sc.now + 60e3 };
      if (sc.disturb === 'restriction') { setUrgent(W, 'bloods', { now: sc.now + 30e3 }); ctx.gate = activityGate(W, { now: ctx.now, readiness: sc.readiness }); }
      if (sc.disturb === 'plan-edit') ctx.planRev = `${sc.planRev}x`;
      if (sc.disturb === 'account') ctx.account = 'u2';
      if (sc.disturb === 'lock') ctx.locked = true;
      const a1 = D.applyTime(W, tp.proposal, 'accept', ctx);
      if (sc.disturb !== 'none') check('stale-cannot-commit', a1.ok === false && !W.timeCap && !(W.decision.log || []).some(x => x.decision === 'accept'), sc, a1);
      else {
        const logs = () => (W.decision.log || []).filter(x => x.decision === 'accept').length, a2 = D.applyTime(W, tp.proposal, 'accept', ctx);
        check('one-effect', a1.ok === true && a2.ok === true && a2.already === true && logs() === 1, sc, { a1, a2, logs: logs() });
        const u = D.undoTime(W, { now: ctx.now + 60e3, day: sc.day, session: sc.session, loggedSince: 0 });
        check('one-effect', u.ok === true && logs() === 1 && (W.decision.log || []).some(x => x.decision === 'undo'), sc, u);
      }
    }
  }
  const failed = Object.fromEntries(Object.entries(fails).map(([k, v]) => [k, { total: v.total, examples: v.slice(0, 3) }]));
  return { seed, count, unique: seen.size, skipped, checks: counts, totalChecks: Object.values(counts).reduce((a, b) => a + b, 0), distribution: tally, failed, ok: Object.keys(failed).length === 0, invariants: INVARIANTS };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), ji = args.indexOf('--json'), nums = args.filter(a => /^\d+$/.test(a)).map(Number);
  const t0 = Date.now(), res = run({ count: nums[0] || 100000, seed: nums[1] || 20261225 });
  console.log(`twin-sim: ${res.count} scenarios, seed ${res.seed}, ${res.unique} distinct cases, ${res.totalChecks} checks, ${res.skipped} skipped, ${Math.round((Date.now() - t0) / 1000)} s`);
  for (const [k, n] of Object.entries(res.checks)) console.log(`${res.failed[k] ? 'FAIL' : 'ok  '} ${k}: ${n} checks${res.failed[k] ? `, ${res.failed[k].total} failed, e.g. ${JSON.stringify(res.failed[k].examples[0]).slice(0, 400)}` : ''}`);
  if (ji >= 0 && args[ji + 1]) { const fs = await import('node:fs'); fs.writeFileSync(args[ji + 1], JSON.stringify(res, null, 1)); }
  process.exitCode = res.ok ? 0 : 1;
}
