// Specialist longevity pathway (QK one-phone brief §7, 22 Dec 2026). Run: node tests/specialist.test.mjs
import * as SP from '../js/specialist.js';
import { LG_FLAGS } from '../js/lg-flags.js';
import { lgModel } from '../js/lg-model.js';
import { readFileSync, readdirSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };

ok('the pathway is behind its own switch, off as shipped', LG_FLAGS.specialist === false);
ok('covers methylation clocks, DunedinPACE, telomere length and genomic reports', Object.keys(SP.KINDS).join() === 'epigenetic,dunedinpace,telomere,genetic');
ok('real imports are disabled while any safeguard is missing', SP.importState().enabled === false && SP.importState().missing.length === SP.SAFEGUARDS.length && SP.SAFEGUARDS.length >= 4);
ok('no safeguard is marked done (none has been built or reviewed)', SP.SAFEGUARDS.every(s => s.ok === false));
ok('the reason given is plain and names made-up figures', /switched off for now/.test(SP.importState().text) && /made-up/.test(SP.importState().text));
ok('zero weight in every score', SP.WEIGHT_IN_SCORES === 0 && SP.SYNTHETIC.map(SP.describe).every(d => d.weight === 0));

/* Raw genetic files never get in */
for (const [name, head] of [['sample.vcf', ''], ['sample.vcf.gz', ''], ['genome_Test_Person_v5_Full.txt', ''], ['AncestryDNA.txt', ''], ['reads.fastq', ''], ['x.bam', ''], ['export.txt', '# rsid\tchromosome\tposition\tgenotype\nrs0000001\t1\t12345\tAG'], ['data.csv', '##fileformat=VCFv4.2\n#CHROM\tPOS'], ['a.txt', 'rs0000002,7,555,CT']])
  ok(`raw genetic file refused: ${name}`, SP.isRawGenetic({ name, head }) && SP.gate({ name, head }).accept === false && SP.gate({ name, head }).why === 'raw-genetic' && /does not read or keep raw genetic files/.test(SP.gate({ name, head }).text));
ok('an ordinary lab PDF is not mistaken for genetic data', !SP.isRawGenetic({ name: 'blood-report-2026-12-12.pdf', head: 'HbA1c 5.6 %' }) && !SP.isRawGenetic({ name: 'methylation-summary.pdf', head: 'Epigenetic age 41.2 years' }));
ok('…but is still not imported while safeguards are missing', SP.gate({ name: 'methylation-summary.pdf', head: '' }).accept === false && SP.gate({ name: 'methylation-summary.pdf' }).why === 'safeguards');

/* Fixtures and wording */
ok('every fixture is labelled synthetic', SP.SYNTHETIC.length === 4 && SP.SYNTHETIC.every(f => f.synthetic === true && SP.describe(f).synthetic === true));
ok('no variant, gene or rsID appears in any fixture or description', !/\brs\d+\b|\b(APOE|MTHFR|BRCA\d?|FTO|ACTN3|COMT|TP53)\b|\bc\.\d+|p\.[A-Z][a-z]{2}\d+/i.test(JSON.stringify(SP.SYNTHETIC) + JSON.stringify(SP.SYNTHETIC.map(SP.describe))));
ok('a genomic report is a summary only and says variants are not listed or interpreted', /does not list, name or interpret genetic variants/.test(SP.describe({ kind: 'genetic', value: 'x' }).note));
ok('a clock with no named method says it cannot be compared', /cannot be compared/.test(SP.describe({ kind: 'epigenetic', value: 40 }).method));
ok('an unknown kind is not described', SP.describe({ kind: 'astrology' }) === null && SP.describe(null) === null);

/* Kept separate from the general record and from every result */
{
  const S = { profile: { sex: 'male', age: 40 }, longevity: { bloods: [] }, readiness: [] }, before = JSON.stringify(lgModel(S, { now: Date.UTC(2026, 11, 22) }));
  const T = { ...S, specialist: SP.SYNTHETIC.slice(), lg: { specialist: SP.SYNTHETIC.slice() } };
  ok('specialist entries change none of the four results or the next action', JSON.stringify(lgModel(T, { now: Date.UTC(2026, 11, 22) })) === before);
  const users = readdirSync('js').filter(f => f.endsWith('.js') && /from '\.\/specialist\.js'/.test(readFileSync('js/' + f, 'utf8')));
  // 23 Dec 2026: deliberate change. js/genes.js (the gene guide and the member's own private note) now imports the
  // raw-data check and the zero weight from this module, so both screens refuse the same input. Still no coach, AI,
  // score, sync, report or analytics code.
  ok('only the Longevity preview screen and the gene guide use the specialist module (no coach, AI, score, sync, report or analytics code)', users.join() === 'genes.js,lg-ui.js', users);
  const ui = readFileSync('js/lg-ui.js', 'utf8');
  ok('the screen never writes a specialist entry to the saved record', !/S\.(lg|longevity)[^;\n]*specialist[^;\n]*=|persist\(\)[^\n]*demoSpecialist|demoSpecialist[^\n]*persist\(\)/.test(ui));
  ok('the real-report button is disabled and says so; no file input exists for it', /id="lg4SpImport" \$\{st\.enabled \? '' : 'disabled aria-disabled="true"'\}/.test(ui) && !/type="file"[^>]*lg4Sp|lg4Sp[^>]*type="file"/.test(ui));
  ok('says it is optional and that raw genetic files are never read or kept', /Optional\. Nothing in the app needs one of these tests/.test(ui) && /Raw genetic data files are never read or kept/.test(ui));
}
console.log(`specialist: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
