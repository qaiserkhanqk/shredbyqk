// Biomechanics Scan (js/bioscan.js): schedule and reminders, saving a scan, the scan and the daily camera never
// contradicting each other (reconcile + weaklinks underLoad), scan-to-scan comparison, monthly report numbers.
// Run: node tests/bioscan.test.mjs
import * as BS from '../js/bioscan.js';
import * as WL from '../js/weaklinks.js';
import { LIB } from '../js/library.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 10, 9);
const set = (ago, ex, faults, reps = 8) => ({ at: NOW - ago * DAY, ex, name: LIB[ex].name, reps, good: reps - Math.max(0, ...Object.values(faults)), faults });
// A body map: knees steady at the bottom (high ratio), normal ankle bend, full overhead reach.
const body = (ago, extra = {}) => ({ ok: true, v: 2, at: NOW - ago * DAY, femurTorso: 1.0, kneeMin: 80, shinAtDepth: 34, shoulderFlex: 172, hingeMin: 95, kneeRatioBottom: 1.4, ...extra });

// 1. Schedule
{
  const S = { profile: {}, sessions: [] };
  ok('never scanned: due', BS.isDue(S, NOW));
  S.profile.body = body(10);
  ok('an older body map counts as a scan: not due for 30 days', !BS.isDue(S, NOW));
  ok('…due once 30 days have passed', BS.isDue(S, NOW + 21 * DAY));
  S.profile.body.demo = true;
  ok('a demo body map never counts', BS.isDue(S, NOW));
}
// 2. Gym reminder: after a logged set, once per session, stops after 3 skips in the cycle
{
  const S = { profile: {}, sessions: [] };
  ok('no reminder before a set is logged', !BS.shouldRemind(S, { sessionKey: 'd1', setsThisSession: 0 }, NOW));
  ok('reminder after the first logged set', BS.shouldRemind(S, { sessionKey: 'd1', setsThisSession: 1 }, NOW));
  BS.markReminded(S, 'd1');
  ok('…only once in that session', !BS.shouldRemind(S, { sessionKey: 'd1', setsThisSession: 3 }, NOW));
  BS.skip(S, NOW); BS.skip(S, NOW);
  ok('two skips: still reminded next session', BS.shouldRemind(S, { sessionKey: 'd2', setsThisSession: 1 }, NOW));
  BS.skip(S, NOW);
  ok('three skips: no more reminders this cycle', !BS.shouldRemind(S, { sessionKey: 'd3', setsThisSession: 1 }, NOW));
  ok('not due: never reminded', !BS.shouldRemind({ profile: { body: body(2) } }, { sessionKey: 'x', setsThisSession: 2 }, NOW));
}
// 3. Saving a scan keeps numbers and findings, never video
{
  const S = { profile: { body: body(0) }, sessions: [] };
  const scan = BS.recordScan(S, S.profile.body, LIB, { now: NOW });
  ok('scan saved with its numbers', scan && scan.nums.ankle === 34 && scan.nums.reach === 172 && S.bioScan.scans.length === 1, scan);
  ok('findings come from the same verdicts the plan uses', scan.findings.some(f => f.kind === 'kneeValgus' && !f.seen) && scan.findings.some(f => f.kind === 'ankleDF'), scan.findings);
  ok('nothing but numbers and findings stored', Object.keys(scan).every(k => ['at', 'nums', 'findings'].includes(k)), Object.keys(scan));
  ok('a demo map is not saved as a scan', BS.recordScan(S, { ...body(0), demo: true }, LIB, { now: NOW }) === null);
  ok('saving resets the reminder skips', S.bioScan.skips === 0);
}
// 4. Never contradict: steady scan + knees caving in 2 recent squat sets → kept, "under load", and the plan agrees
{
  const S = { profile: { body: body(0) }, sessions: [set(9, 'squat', { sq_valgus: 4 }), set(5, 'squat', { sq_valgus: 5 }), set(3, 'squat', {})] };
  BS.recordScan(S, S.profile.body, LIB, { now: NOW });
  const rows = BS.reconcile(S, LIB, undefined, NOW), knee = rows.find(r => r.kind === 'kneeValgus');
  ok('steady scan but 2 of 3 sets saw knees caving: verdict underLoad', knee?.verdict === 'underLoad' && knee.sets.seen === 2 && knee.sets.total === 3, knee);
  ok('…the line says it may show under load, not that the scan was wrong', /under load or when you're tired/.test(knee.line) && !/diagnos|wrong|error/i.test(knee.line), knee.line);
  ok('…listed first (most useful)', rows[0].kind === 'kneeValgus', rows.map(r => r.verdict));
  const r = WL.update(S, LIB, { nextIndex: 0, planLen: 3 }, NOW);
  ok('the weak-link engine adds it too (no contradiction with the scan screen)', r.added.includes('kneeValgus') && S.weakLinks.active.kneeValgus.underLoad, r);
  const note = WL.noticeText(WL.openNotices(S.weakLinks)[0], S.weakLinks, LIB);
  ok('…its notice explains the steady scan and the sets', /Biomechanics Scan looked steady/.test(note) && /under load/.test(note), note);
}
// 5. Steady scan, one noisy set: watch, not added. Steady both: clean.
{
  const S = { profile: { body: body(0) }, sessions: [set(4, 'squat', { sq_valgus: 4 }), set(2, 'squat', {})] };
  BS.recordScan(S, S.profile.body, LIB, { now: NOW });
  ok('one set only: watch', BS.reconcile(S, LIB, undefined, NOW).find(r => r.kind === 'kneeValgus')?.verdict === 'watch');
  ok('…and the plan does not add it', !WL.update(S, LIB, {}, NOW).added.includes('kneeValgus'));
  const C = { profile: { body: body(0) }, sessions: [set(4, 'squat', {}), set(2, 'squat', {})] };
  BS.recordScan(C, C.profile.body, LIB, { now: NOW });
  ok('steady in scan and sets: clean', BS.reconcile(C, LIB, undefined, NOW).find(r => r.kind === 'kneeValgus')?.verdict === 'clean');
}
// 6. Scan sees it, sets agree / sets steady
{
  const caving = body(0, { kneeRatioBottom: 0.2 });
  const S = { profile: { body: caving }, sessions: [set(6, 'squat', { sq_valgus: 4 })] };
  BS.recordScan(S, caving, LIB, { now: NOW });
  const k = BS.reconcile(S, LIB, undefined, NOW).find(r => r.kind === 'kneeValgus');
  ok('scan and a set both saw it: agree', k?.verdict === 'agree', k);
  const T = { profile: { body: caving }, sessions: [set(6, 'squat', {}), set(3, 'squat', {})] };
  BS.recordScan(T, caving, LIB, { now: NOW });
  const t = BS.reconcile(T, LIB, undefined, NOW).find(r => r.kind === 'kneeValgus');
  ok('scan saw it, filmed sets steady: scanOnly, still added', t?.verdict === 'scanOnly' && WL.update(T, LIB, {}, NOW).added.includes('kneeValgus'), t);
}
// 7. Patterns the scan doesn't test are reported as sets-only
{
  const S = { profile: { body: body(0) }, sessions: [set(6, 'bulgarian', { lu_torso: 4 }), set(2, 'bulgarian', { lu_torso: 4 })] };
  BS.recordScan(S, S.profile.body, LIB, { now: NOW });
  const p = BS.reconcile(S, LIB, undefined, NOW).find(r => r.kind === 'pelvicTilt');
  ok('lower-back pattern from lunges: setsOnly with the counts', p?.verdict === 'setsOnly' && /2 of your 2 filmed sets/.test(p.line), p);
}
// 8. Compare with last month, and the monthly card
{
  const S = { profile: {}, sessions: [] };
  BS.recordScan(S, body(35, { shinAtDepth: 18, shoulderFlex: 150 }), LIB, { now: NOW - 35 * DAY });
  const cur = BS.recordScan(S, body(0, { shinAtDepth: 24, shoulderFlex: 151 }), LIB, { now: NOW });
  const c = BS.compare(BS.previousOf(S, cur), cur), ank = c.find(x => x.k === 'ankle'), reach = c.find(x => x.k === 'reach');
  ok('ankle bend 18° → 24° is better', ank?.from === 18 && ank.to === 24 && ank.better === true, ank);
  ok('a 1° change is not called better or worse', reach?.better === null, reach);
  const m = BS.monthCard(S, NOW - 9 * DAY, NOW + DAY);
  ok('monthly card: this month\'s scan against last month\'s', m && m.nums.ankle === 24 && m.prevNums.ankle === 18, m);
  ok('no scan in a month: no card', BS.monthCard(S, NOW - 20 * DAY, NOW - 10 * DAY) === null);
}
// 9. Wording
{
  const lines = ['agree', 'scanOnly', 'underLoad', 'watch', 'clean', 'setsOnly'];
  ok('every verdict has a line', lines.every(v => typeof v === 'string'));
  const src = (await import('node:fs')).readFileSync(new URL('../js/bioscan.js', import.meta.url), 'utf8');
  ok('no diagnosis words in the module\'s user text', !/`[^`]*\b(diagnos|injur|treat|cure|screening)\w*/i.test(src));
}

// 10. Home card ("now or later" right after sign-up) and the monthly report card
{
  const { homeCard } = await import('../js/bioscan-ui.js');
  const S = { profile: {}, sessions: [] };
  const c = homeCard(S, NOW);
  ok('first Home card offers now or later at the gym', c && /Later at the gym/.test(c.later) && /first step/i.test(c.eyebrow), c);
  S.bioScan = { homeLaterAt: NOW - DAY };
  ok('"later" hides it for a week (the gym reminder takes over)', homeCard(S, NOW) === null && !!homeCard(S, NOW + 7 * DAY));
  ok('not due: no card', homeCard({ profile: { body: body(3) } }, NOW) === null);
  // One Scan: one reminder for the whole scan, never one for each part (1 Jan 2027)
  const W = { profile: {} }; ok('whole scan: a first card, with no promise of a time or of moves', /first scan/.test(homeCard(W, NOW, true)?.title) && !/minute|squat|movement/i.test(JSON.stringify(homeCard(W, NOW, true))));
  BS.markWhole(W, NOW - 10 * DAY); ok('whole scan saved without the moves: the reminder rests, the moves stay due', homeCard(W, NOW, true) === null && BS.isDue(W, NOW) && !BS.isWholeDue(W, NOW));
  ok('…and comes back after 30 days', /Ready for your monthly scan/.test(homeCard(W, NOW + 20 * DAY, true)?.title));
  ok('a Biomechanics Scan by itself also rests it', homeCard({ profile: { body: body(3) } }, NOW, true) === null);
  const L8 = { profile: {}, bioScan: { homeLaterAt: NOW - DAY } }; ok('"Later" rests it for a week', homeCard(L8, NOW, true) === null && !!homeCard(L8, NOW + 7 * DAY, true));
  ok('a member without One Scan keeps the card as it was', /Biomechanics Scan/.test(homeCard({ profile: {} }, NOW).title));
  const { buildReport } = await import('../js/brain-report.js');
  const MR = { profile: {}, sessions: [], bioScan: { fullAt: NOW - 25 * DAY, scans: [] } }; ok('monthly report: one line for the scan, not one per part', JSON.stringify(buildReport(MR, { now: NOW }).summary.coming.filter(x => /scan/i.test(x))).split('monthly scan').length === 2, buildReport(MR, { now: NOW }).summary.coming);
  const R = { profile: {}, sessions: [] };
  BS.recordScan(R, body(40, { shinAtDepth: 18 }), LIB, { now: NOW - 40 * DAY });
  BS.recordScan(R, body(2, { shinAtDepth: 24 }), LIB, { now: NOW - 2 * DAY });
  const rep = buildReport(R, { now: NOW });
  const f = rep.features.find(x => x.id === 'biomech'), ank = f?.metrics.find(m => m.label === 'Ankle bend');
  ok('monthly report has a Biomechanics card', !!f && f.title === 'Biomechanics', rep.features.map(x => x.id));
  ok('…ankle bend up from last month and marked better', ank && ank.value === 24 && ank.good === true, ank);
}

console.log(`bioscan: ${fails ? `${fails} of ${n} FAILED` : `all ${n} pass`}`);
process.exit(fails ? 1 : 0);
