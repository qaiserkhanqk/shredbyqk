// Specialist longevity reports (QK one-phone brief §7, 22 Dec 2026): methylation ("epigenetic") clocks, DunedinPACE,
// telomere length and genomic reports. An optional, private pathway kept apart from everything else. Pure.
//  - No specialist test is required for anything in the app.
//  - Real imports are OFF while the safeguards below are missing. The preview uses synthetic fixtures only.
//  - Raw genetic files never enter the general record: they are recognised and refused before anything is read.
//  - Nothing here names, invents or interprets a genetic variant, and no entry carries any weight in any score.
export const KINDS = Object.freeze({
  epigenetic: { name: 'Epigenetic age (methylation clock)', unit: 'years', needsMethod: true },
  dunedinpace: { name: 'DunedinPACE (pace of ageing)', unit: 'years per year', needsMethod: false },
  telomere: { name: 'Telomere length', unit: '', needsMethod: true }, // 27 Dec 2026: no assumed unit. A T/S ratio is not a length, so a missing unit is never filled in as kb
  genetic: { name: 'Genomic report', unit: '', needsMethod: false },
});
export const WEIGHT_IN_SCORES = 0; // QK decision: DNA and specialist reports carry zero weight in any score
/** What must exist before a real report may be saved. Each is false today; none is switched on from code alone. */
export const SAFEGUARDS = Object.freeze([
  { id: 'store', ok: false, text: 'a separate encrypted store for specialist and genetic data, apart from the main record' },
  { id: 'consent', ok: false, text: 'a specific consent screen for genetic data, with withdrawal that deletes it' },
  { id: 'deletion', ok: false, text: 'tested deletion from the phone, backups and any sync' },
  { id: 'review', ok: false, text: 'review of the wording by a clinical geneticist or genetic counsellor' },
  { id: 'legal', ok: false, text: 'a legal check of genetic-data rules for the UAE and Pakistan' },
]);
export const importState = () => { const missing = SAFEGUARDS.filter(s => !s.ok); return { enabled: missing.length === 0, missing: missing.map(s => s.text),
  text: missing.length ? 'Adding a real report is switched off for now. What you see here is an example with made-up figures.' : 'You can add a report.' }; };
/** Does this look like a raw genetic data file (genotype or sequence data)? By name or by its first lines. */
export function isRawGenetic({ name = '', head = '' } = {}) {
  if (/\.(vcf|bcf|bam|cram|sam|fastq|fq|fasta|fa|gvcf|idat|bed|bim|fam|ped|map|23andme)(\.gz|\.zip)?$/i.test(name)) return true;
  if (/genome_.*\.(txt|zip)$|ancestrydna.*\.(txt|zip)$|raw[_ -]?dna|raw[_ -]?data.*\.(txt|zip|csv)$/i.test(name)) return true;
  const h = String(head).slice(0, 4000);
  return /^##fileformat=VCF/m.test(h) || /^#\s*rsid\s+chromosome\s+position/im.test(h) || /^rs\d+[\t,]\s*(\d+|X|Y|MT)[\t,]\s*\d+[\t,]\s*[ACGTDI-]{1,2}\s*$/m.test(h) || /^@[\w:.-]+\n[ACGTN]{20,}\n\+/m.test(h);
}
/** Decide what to do with something the person tries to add. Nothing is read beyond the name and first lines. */
export function gate(file = {}) {
  if (isRawGenetic(file)) return { accept: false, why: 'raw-genetic', text: 'This looks like a raw genetic data file. The app does not read or keep raw genetic files. Keep it with the company that issued it.' };
  const st = importState();
  if (!st.enabled) return { accept: false, why: 'safeguards', text: st.text };
  return { accept: true, why: null, text: '' };
}
/** A typed summary line for the preview: exactly what was entered, never an interpretation. */
export function describe(e) {
  const K = KINDS[e?.kind]; if (!K) return null;
  const method = String(e.method || '').trim();
  return { kind: e.kind, name: K.name, method: method || (K.needsMethod ? 'method not named: cannot be compared with other clocks' : ''), value: e.value ?? '', unit: e.unit || K.unit || (e.kind === 'telomere' ? 'unit not stated' : ''), synthetic: e.synthetic === true,
    weight: WEIGHT_IN_SCORES, note: e.kind === 'genetic' ? 'Summary only. The app does not list, name or interpret genetic variants.' : 'Shown as reported. It does not change any result in the app.' };
}
/** Made-up examples for the preview and tests. Not real people, not real reports, no variants. */
export const SYNTHETIC = Object.freeze([
  Object.freeze({ kind: 'epigenetic', method: 'Example clock A (synthetic)', value: 41.2, unit: 'years', date: '2026-09-01', synthetic: true }),
  Object.freeze({ kind: 'dunedinpace', method: '', value: 0.97, unit: 'years per year', date: '2026-09-01', synthetic: true }),
  Object.freeze({ kind: 'telomere', method: 'Example qPCR (synthetic)', value: 6.8, unit: 'kb', date: '2026-09-01', synthetic: true }),
  Object.freeze({ kind: 'genetic', method: '', value: 'Report on file (synthetic)', unit: '', date: '2026-09-01', synthetic: true }),
]);
