// The marker coverage table is built from the catalogue in this build, and every marker has a row (female brief,
// Layer 2, 23 Dec 2026). Fails when a catalogue marker has no notes entry, when the files on disk are out of date, or
// when a permitted action is not one of the five classes. Run: node tests/bloods2-coverage.test.mjs
import * as B from '../js/bloods.js';
import { NOTES, ACTIONS, coverageRow, coverageRows } from '../js/bloods-notes.js';
import { RULES, ruleApproved } from '../js/bloods-rules.js';
import { counts, coverageMd, reviewBlock, packWithBlock } from '../tools/bloods-coverage.mjs';
import * as BT from '../js/bloods-tests.js';
import * as ST from '../js/bloods-stage.js';
import { readFileSync } from 'node:fs';
let fails = 0, n = 0; const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const ids = B.MARKERS.map(m => m.id), rows = coverageRows(), c = counts();

ok('every catalogue marker has a notes entry', ids.every(id => NOTES[id]), ids.filter(id => !NOTES[id]));
ok('every notes entry is a catalogue marker (no stale rows)', Object.keys(NOTES).every(id => ids.includes(id)), Object.keys(NOTES).filter(id => !ids.includes(id)));
ok('a marker added to the catalogue without notes would be caught (coverageRow returns null)', coverageRow('not-a-marker') === null && rows.every(Boolean) && rows.length === ids.length);
ok('marker ids are unique', new Set(ids).size === ids.length);
ok('every row has a specimen, units, a one-sentence meaning, limits, a source, a review status and a trend rule', rows.every(r => r.specimen && r.units.length && r.meaning && r.limits && r.source && r.review && r.trend && r.context.length));
ok('the meaning is ONE sentence', rows.every(r => r.meaning.trim().split(/[.?!]\s+/).filter(Boolean).length === 1 && /\.$/.test(r.meaning)), rows.filter(r => r.meaning.trim().split(/[.?!]\s+/).filter(Boolean).length !== 1).map(r => r.id));
ok('the permitted action is exactly one of the five classes', ACTIONS.join('|') === 'display only|track|discuss with a clinician|eligible coaching suggestion|urgent escalation' && rows.every(r => ACTIONS.includes(r.action)));
ok('the class counts add up to the catalogue', ACTIONS.reduce((a, k) => a + c.by[k], 0) === ids.length && c.markers === ids.length);
ok('every source is labelled [J] or carries a reference', rows.every(r => /\[J\]|\[P\]|PMID/.test(r.source)));
ok('no meaning names a cause or a condition, and no banned word', !/accurate|validated|diagnose[sd]?\b|\btreat|cure|unlock|elevate|hormone score|\bBMI\b|means you have|caused by/i.test(JSON.stringify(rows.map(r => [r.meaning, r.limits])).replace(/never a diagnosis/g, '')));
// classes follow the code, not a typed list
{ const planMarkers = new Set(RULES.filter(r => !r.privateReview).flatMap(r => ['low', 'high'].some(s => !(r.doctorOnly || []).includes(s) && r[s]) ? r.markers : []));
  ok('"eligible coaching suggestion" = exactly the markers a plan rule can act on', rows.filter(r => r.action === 'eligible coaching suggestion').map(r => r.id).sort().join() === [...planMarkers].sort().join(), [...planMarkers]);
  ok('eligible is not live: no rule is reviewed, so every such row says "not reviewed"', c.reviewed === 0 && RULES.every(r => !ruleApproved(r.id)) && rows.filter(r => r.action === 'eligible coaching suggestion').every(r => /not reviewed/.test(r.review)));
  ok('ferritin is "discuss with a clinician" (reviewed privately, never a suggestion)', coverageRow('ferritin').action === 'discuss with a clinician');
  ok('plain and not-fasting insulin are display only; fasting insulin is not a coaching suggestion', coverageRow('insulin').action === 'display only' && coverageRow('rinsulin').action === 'display only' && coverageRow('finsulin').action === 'discuss with a clinician');
  ok('no reproductive hormone is a coaching suggestion', ST.REPRO.every(id => coverageRow(id).action === 'discuss with a clinician'));
  ok('cortisol and testosterone are never a coaching suggestion', ['cortisol', 'testo', 'ftesto', 'dheas', 'amh'].every(id => coverageRow(id).action === 'discuss with a clinician'));
  ok('every marker with an urgent line of its own says so', B.MARKERS.filter(m => m.urgent || m.review).every(m => coverageRow(m.id).urgent === true));
  ok('"urgent escalation" markers have an urgent line and no routine rule', rows.filter(r => r.action === 'urgent escalation').every(r => r.urgent && r.review === 'no rule') && c.by['urgent escalation'] > 0);
  ok('insulin trends are never mixed across the three states', ['insulin', 'rinsulin'].every(id => /never mixed/.test(coverageRow(id).trend)));
  ok('cycle-dependent hormones compare the same phase only; timed ones the same time of day', B.MARKERS.filter(m => m.phase).every(m => /same cycle phase/.test(coverageRow(m.id).trend)) && /time of day/.test(coverageRow('cortisol').trend));
  ok('reproductive hormones list "life stage at collection" as needed context', ST.REPRO.every(id => coverageRow(id).context.some(x => /life stage at collection/.test(x))));
  ok('every conversion listed is one the catalogue really has', rows.every(r => r.conversions.every(x => Object.keys(B.marker(r.id).toSI || {}).some(u => x.startsWith(u + ' →')))));
}
// the hormone list in the brief
{ const want = ['testo', 'ftesto', 'shbg', 'e2', 'progesterone', 'lh', 'fsh', 'prolactin', 'amh', 'dheas', 'cortisol', 'insulin', 'finsulin', 'rinsulin', 'tsh', 'ft4', 'ft3'];
  ok('total and free testosterone, SHBG, oestradiol, progesterone, LH, FSH, prolactin, AMH, DHEA-S, cortisol, insulin, TSH, free T4, free T3 are all in the catalogue and the table', want.every(id => B.marker(id) && coverageRow(id)), want.filter(id => !B.marker(id)));
  ok('newly added hormones carry no action rule', ['ftesto', 'e2', 'lh', 'fsh', 'amh', 'dheas', 'ft3'].every(id => !RULES.some(r => r.markers.includes(id)) && !B.marker(id).urgent)); }
// the generated files
{ const md = coverageMd(), onDisk = read('../docs/founder/2026-12-23-female/bloods/marker-coverage.md');
  ok('marker-coverage.md on disk is exactly what this build generates', onDisk === md);
  ok('the table has one row per marker', ids.every(id => md.includes(`(\`${id}\`)`)) && (md.match(/^\| .* \(`[a-z0-9]+`\) \|/gm) || []).length === ids.length, (md.match(/^\| .* \(`[a-z0-9]+`\) \|/gm) || []).length);
  ok('the real counts are printed', md.includes(`**${c.markers}**`) && md.includes(`**${c.rules}** =`) && md.includes(`**${c.reviewed}** of ${c.rules}`) && ACTIONS.every(a => md.includes(`${a} **${c.by[a]}**`)));
  ok('it says it is not a clinical review', /It is not a clinical review, and no row here has been approved by a clinician/.test(md));
  const pack = read('../docs/clinical-review/bloods.md');
  ok('the clinical pack holds the current Layer 2 block', pack.includes(reviewBlock()) && packWithBlock(pack) === pack);
  ok('the pack has a sign-off row for every new rule id', [...BT.DISCUSS.map(d => d.id), ...ST.RULES.map(r => r.id)].every(id => pack.includes('`' + id + '`')), [...BT.DISCUSS.map(d => d.id), ...ST.RULES.map(r => r.id)].filter(id => !pack.includes('`' + id + '`')));
  ok('every reviewer line in the pack is blank', !/Reviewed by:\s*[A-Za-z0-9]/.test(pack) && (pack.match(/Reviewed by: _{5,}/g) || []).length >= 4);
  ok('the pack labels every new threshold [J] or [Q]', /\[J\]/.test(reviewBlock()) && /\[Q\]/.test(reviewBlock()) && !/PMID \d/.test(reviewBlock()));
  ok('refreshing the block twice changes nothing', packWithBlock(packWithBlock(pack)) === pack);
}
console.log(`counts: ${c.markers} markers · ${c.rules} plan rules (${c.reviewed} reviewed) · ${ACTIONS.map(a => `${a} ${c.by[a]}`).join(' · ')}`);
console.log(fails ? `bloods2-coverage: ${fails} FAILED of ${n}` : `bloods2-coverage: all ${n} pass`); process.exit(fails ? 1 : 0);
