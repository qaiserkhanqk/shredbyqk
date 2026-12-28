// Study finding I (19 Dec 2026): the V300 100k run reported 47 "false" habit achievements. Replays showed two causes,
// neither a false win shown to a client:
//  1. Simulator: the behaviour-goal truth was checked only on Sundays the person was active, so a fourth qualifying week
//     ending on the day someone left was never seen (QK001534, QK015498). Fixed in evaluator 2.1.1 (sim2 behaviourTruth).
//  2. App record: a withdrawn goal kept collecting evidence, so it gained an "achieved" date from sessions logged after
//     the client gave it up (QK000094). The screen said withdrawn; fixed in js/goalrecord.js (withdrawal stops the clock).
// 19 Dec 2026, evaluator 2.1.2: habit truth follows goalrecord (sessions; only fully paused weeks rest), and a missed
// win is "no evidence" when the app's own evidence never showed the target met. Replays the people against this tree. Needs the locked study manifest; skips (and says so) without it.
// Run: TZ=Asia/Dubai node tests/study100k-habit-truth.test.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const man = path.join(os.homedir(), 'shredbyqk-study100k', 'manifest.ndjson.gz');
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
if (!fs.existsSync(man)) { console.log('study100k-habit-truth: skipped (no locked manifest at ~/shredbyqk-study100k)'); process.exit(0); }
const replay = id => JSON.parse(execFileSync(process.execPath, [path.join(root, 'tools/study100k/run.mjs'), 'replay', '--root', root, '--id', id, '--set', 'central', '--days', '365'],
  { env: { ...process.env, TZ: 'Asia/Dubai' }, maxBuffer: 64 << 20 }).toString()).result;
{
  const r = replay('QK001534');
  ok('QK001534 quiet breaks: the fourth week ends the Sunday she leaves; truth sees it, so the app is right (TP)', r.goal.achievedDay === 76 && r.goal.app.cls === 'TP', r.goal);
}
{
  const r = replay('QK015498');
  ok('QK015498 sessions: reached the week he left; scored TP, not false praise', r.goal.achievedDay != null && r.goal.app.cls === 'TP', r.goal);
}
{
  const r = replay('QK000094');
  ok('QK000094 withdrawn goal: no achieved date from sessions after withdrawal (TN)', r.goal.app.firstDay == null && r.goal.app.cls === 'TN' && r.goal.outcome === 'missed-then-withdrawn', r.goal);
}
{
  const r = replay('QK069052');
  ok('QK069052 sessions: target met in week 4, then an approved pause before Sunday; the week still counts (TP)', r.goal.achievedDay != null && r.goal.app.cls === 'TP', r.goal);
}
{
  const r = replay('QK090495');
  ok('QK090495 quiet breaks: one break, then a pause from Tuesday breaks the run as goalrecord does (TN, evaluator 2.1.2)', r.goal.app.cls === 'TN', r.goal);
}
{
  const r = replay('QK000043');
  ok('QK000043 weight: reached on day 28 and graduated the same day; no qualifying weigh-in average exists, so it is "no evidence", not an app miss', r.goal.achievedDay === 28 && r.goal.app.cls === 'FN' && r.goal.app.unrecorded === true && r.goal.app.evidenceMet === false, r.goal);
}
{
  const r = replay('QK007541');
  ok('QK007541 squat: reached, then the goal was withdrawn the next day; post-withdrawal sets do not count (no evidence)', r.goal.app.unrecorded === true && r.goal.app.evidenceMet === false, r.goal);
}
console.log(`study100k-habit-truth: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
