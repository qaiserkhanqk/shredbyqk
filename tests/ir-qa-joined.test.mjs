// Injury & Recovery brief §07, after the four helpers were joined (25 Dec 2026, coordinator).
// tests/ir-qa-pending.test.mjs lists the brief's cases the code did not meet when each helper worked alone, and exits 1
// while any remain. Seven of them are met on the joined build. This file holds those seven in the unit run, so a later
// change cannot quietly undo them; the six still pending stay printed there with their owner, and stay out of this list
// until their fix or a clinician's values exist. Do not remove a line here to make the run pass.
// Run: TZ=Asia/Dubai node tests/ir-qa-joined.test.mjs   (and again with TZ=Asia/Karachi)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const out = spawnSync(process.execPath, [fileURLToPath(new URL('./ir-qa-pending.test.mjs', import.meta.url))], { encoding: 'utf8', env: process.env }).stdout || '';
const MET = [
  'QA-002 pain down both legs is rated urgent or emergency, not "soon"',
  'QA-002 a self-reported diagnosis does not skip it',
  'G4 no completion while the final checks are unanswered',
  'G5 no completion from a paused programme or before the last phase',
  'QA-026 no routine completion while two red days in a row are unreviewed',
  'QA-020 saved switches alone do not turn on scan rules that nobody has signed',
  'QA-015 the live list never shows "to 70–90°" beside a 60° limit',
];
let fail = 0;
for (const name of MET) { const line = out.split('\n').find(l => l.includes(name)) || ''; const ok = line.startsWith('FIXED'); if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); }
const total = out.split('\n').filter(l => /^(FIXED|PENDING)/.test(l)).length;
const sane = total === 13; if (!sane) fail++; console.log(`${sane ? 'PASS' : 'FAIL'} the pending list still holds 13 cases (found ${total})`);
console.log(fail ? `ir-qa-joined: ${fail} FAILED` : `ir-qa-joined: ALL PASS (${MET.length + 1})`);
process.exit(fail ? 1 : 0);
