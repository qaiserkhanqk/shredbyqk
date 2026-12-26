// 26 Dec 2026: small faults found by the comparison with other apps. Run: node tests/v340-small-faults.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as HM from '../js/hormones.js';
import { pushupNote } from '../js/fitnessage.js';
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), cyc = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8');
// the backup file holds what she typed, never what Apple Health holds
const st = HM.merge(HM.blank(), [{ date: '2026-12-01', kind: 'lh', result: 'positive', source: 'health' }, { date: '2026-12-02', kind: 'lh', result: 'negative', source: 'typed' },
  { date: '2026-12-01', kind: 'bbt', value: 36.5, source: 'health' }, { date: '2026-12-01', kind: 'pregnancy', result: 'positive', source: 'health' }]);
const out = HM.withoutHealth(st);
assert.deepEqual(out.strips.map(x => x.source), ['typed']); assert.equal(out.temps.length, 0); assert.equal(out.pregnancy, null);
assert.equal(st.strips.length, 2, 'the record on the phone is not touched'); assert.ok(st.pregnancy);
assert.match(app, /const backupData = .*hormones: S\.hormones \? withoutHealth\(S\.hormones\)/);
// a live page never tells a real member to use demo data
assert.doesNotMatch(cyc, /Use demo data/);
for (const n of [5, 25, 41]) assert.doesNotMatch(pushupNote(n).text, /96%/);
assert.match(pushupNote(41).text, /male firefighters/);
// the rehab pop-ups use the same pain rule as the main rehab screen
assert.equal((app.match(/painLight\(\{ \.\.\.k, usualMorning: p\.usualMorning \}, limitOf\(p\), \{ quota: isQuota/g) || []).length, 2);
console.log('v340-small-faults: all pass');
