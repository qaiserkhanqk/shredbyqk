// 25 Dec 2026 (Digital Twin brief 07.18, genetics upload): a genetics file stays out of general Bloods parsing.
// Checked on this build: it was already correct (js/blood-upload-guard.js, 23 Dec 2026; tests/bloods2-guard.test.mjs
// covers the guard itself). This file pins the probe's case (a bare VCF header line) and the whole path to the saved
// log, so a later change to the reader or the import cannot let a genotype reach the blood record or its alerts.
// Synthetic text only.
import assert from 'node:assert/strict';
import { readReport, readSections } from '../js/bloodread.js';
import { draftFrom, applySave, planSave, pendingEntries } from '../js/bloodimport.js';
import { looksGenetic, GENETIC_TEXT } from '../js/blood-upload-guard.js';
import * as BP from '../js/bloodsplan.js';
import { activityGate } from '../js/activity-gate.js';

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const now = Date.parse('2026-12-25T08:00:00Z');
const VCF = ['##fileformat=VCFv4.2', '##source=synthetic', '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tSAMPLE', '1\t100001\trs0000001\tA\tG\t50\tPASS\t.\tGT\t0/1', '2\t200003\trs0000003\tC\tT\t50\tPASS\t.\tGT\t1/1'];
const RAW = ['# rsid\tchromosome\tposition\tgenotype', 'rs0000001\t1\t100001\tAA', 'rs0000002\t1\t100002\tAG', 'rs0000003\t2\t200003\tCC', 'rs0000004\t3\t300004\tGT', 'rs0000005\tX\t400005\t--'];
// A genetics file that also carries lines shaped like urgent blood results: none of them may be read.
const BAIT = ['Potassium 6.9 mmol/L 3.5 - 5.1', 'Glucose 40 mg/dL 70 - 99', 'Patient Name: Synthetic Person', 'Collected: 20/12/2026'];
const BLOOD = ['Synthetic Lab', 'Collected: 20/12/2026', 'Potassium 4.4 mmol/L 3.5 - 5.1', 'Vitamin D 62 nmol/L 50 - 250'];
const state = () => ({ profile: { sex: 'female', age: 31, healthConfirmedNone: true }, longevity: { bloods: [] } });

t('the probe case: one VCF header line is refused as genetic', () => {
  const s = readSections(['##fileformat=VCFv4.2'], now);
  assert.equal(s.rejected, 'genetic'); assert.deepEqual(s.collections, []); assert.deepEqual(s.other, []); assert.equal(s.patient, null); assert.equal(s.lines, 0);
  assert.equal(readReport(['##fileformat=VCFv4.2'], now).rejected, 'genetic');
});
t('a VCF and a raw genotype export: no row, no "other" line, no name, from either reader', () => {
  for (const L of [VCF, RAW]) {
    const s = readSections(L, now), r = readReport(L, now);
    assert.equal(s.rejected, 'genetic'); assert.equal(s.collections.length + s.other.length + (s.members || []).length, 0); assert.equal(s.patient, null);
    assert.equal(r.rejected, 'genetic'); assert.equal(r.found.length + r.needUnit.length + r.unreadable.length, 0); assert.equal(r.date, null);
  }
});
t('blood-shaped lines inside a genetics file are not read: no potassium, no glucose, no patient name', () => {
  for (const L of [[...VCF, ...BAIT], [...BAIT, ...RAW], [...RAW.slice(0, 3), ...BAIT, ...RAW.slice(3)]]) {
    const s = readSections(L, now), r = readReport(L, now), d = draftFrom(L, { now });
    assert.equal(s.rejected, 'genetic'); assert.equal(r.found.length, 0); assert.equal(d.collections.length, 0); assert.equal(d.other.length, 0); assert.equal(d.patient, null);
    assert.ok(!/rs0000|Potassium|6\.9|Synthetic Person|100001|VCF/i.test(JSON.stringify({ c: d.collections, o: d.other, p: d.patient })));
  }
});
t('saving such a draft adds nothing to the blood log, opens no alert and no exercise hold', () => {
  const S = state(), d = draftFrom([...VCF, ...BAIT], { now });
  assert.equal(pendingEntries(d, now).length ?? 0, 0);
  const plan = planSave(S.longevity.bloods, d, { now }); if (plan.ok) applySave(S, d, { now });
  assert.equal(S.longevity.bloods.length, 0); assert.equal((S.longevity.otherRows || []).length, 0);
  BP.update(S, now); assert.equal(BP.safetyAlertsFor(S, now).length, 0); assert.equal(activityGate(S, { now }).exercise, true);
  assert.ok(!/rs0000|VCF|100001/i.test(JSON.stringify(S)));
});
t('a file name alone is enough, before the file is opened', () => {
  for (const name of ['genome.vcf', 'sample.vcf.gz', 'reads.fastq', 'x.bam']) assert.equal(looksGenetic([], { name }).genetic, true, name);
  assert.equal(looksGenetic([], { name: 'blood-report.pdf' }).genetic, false);
});
t('the answer and the message carry none of the file', () => {
  assert.deepEqual(Object.keys(looksGenetic(VCF)).sort(), ['genetic', 'why']); assert.match(GENETIC_TEXT, /Nothing from it was read or kept/);
});
t('positive control: a real blood report is still read, and stray genotype-shaped lines in it are dropped, not kept', () => {
  const r = readReport(BLOOD, now); assert.equal(r.rejected, undefined); assert.deepEqual(r.found.map(f => f.id).sort(), ['k', 'vitd']);
  const d = draftFrom([...BLOOD, 'rs0000001 1 100001 AA'], { now }); assert.equal(d.collections.length, 1); assert.ok(!d.other.some(o => /rs0000/.test(o.line)));
});
console.log(`tw-genetics-upload: all ${n} pass`);
