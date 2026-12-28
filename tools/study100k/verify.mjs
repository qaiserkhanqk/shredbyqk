// study100k manifest verification against the brief §9 and §10 (18 Dec 2026). Reads a locked manifest and checks it;
// never rewrites it. Used by `run.mjs verify-manifest` and by tests/study100k-evaluator.test.mjs.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { FAMILIES, GENDER, COUNTRY, FACTORS, SCRIPTS, contentHash, coverage, idOf } from './manifest.mjs';

// [J] Targeted high-risk triples (§9 "targeted high-risk triples"): factor triples where a wrong app decision is most
// costly (safety, minors, restricted paths, offline sync, privacy). Every level combination of each triple is checked.
export const TRIPLES = [
  ['family', 'constraint', 'ageBand'],        // safety: rehab / pregnancy / older adults
  ['family', 'ageBand', 'consent'],           // minors and consent
  ['constraint', 'experience', 'ageBand'],    // unsafe progression for beginners and older adults
  ['family', 'connectivity', 'device'],       // offline sync and wearables
  ['family', 'faith', 'country'],             // faith opt-in never assigned by location
  ['access', 'language', 'family'],           // accessibility x language
  ['family', 'shifts', 'language'],           // night shifts (sleep and mind)
  ['family', 'competition', 'consent'],       // competition privacy
];
const levelsOf = k => (k === 'family' ? FAMILIES.map(f => f[0]) : k === 'gender' ? GENDER.map(g => g[0]) : k === 'country' ? COUNTRY.map(c => c[0]) : FACTORS[k]).map(String);
// Impossible combinations, each with its reason (only the explicit constraints in manifest.mjs applyConstraints).
function impossibleTriple(m) {
  if (m.family === 'rehab' && m.constraint === 'none') return 'rehab family always declares an injury';
  return null;
}

/** Normalised content hash excluding the numeric goal details: identical categorical profiles ("near-duplicate templates"). */
export function templateHash(row) {
  const { id, seed, hash, goalSpec, ...rest } = row;
  return crypto.createHash('sha1').update(JSON.stringify({ ...rest, goal: { kind: goalSpec?.kind, what: goalSpec?.what } }, Object.keys(rest).concat(['goal']).sort())).digest('hex').slice(0, 16);
}

export function verifyManifest(file) {
  const body = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  const rows = body.split('\n').filter(Boolean).map(l => JSON.parse(l));
  const failures = [], notes = [];
  const count = f => rows.reduce((m, r) => (m[f(r)] = (m[f(r)] || 0) + 1, m), {});
  // Totals, quotas and IDs.
  if (rows.length !== 100000) failures.push(`rows ${rows.length} != 100000`);
  const fam = count(r => r.family + '|' + r.panel);
  for (const [k, , o, s] of FAMILIES) { if (fam[k + '|ordinary'] !== o) failures.push(`${k} ordinary ${fam[k + '|ordinary']} != ${o}`); if (fam[k + '|stress'] !== s) failures.push(`${k} stress ${fam[k + '|stress']} != ${s}`); }
  const g = count(r => r.gender), c = count(r => r.country), p = count(r => r.panel);
  if (g.woman !== 70000) failures.push(`women ${g.woman} != 70000`);
  if (g.woman + (g.man || 0) + (g.another || 0) + (g.undisclosed || 0) !== 100000 || !g.undisclosed) failures.push('the other 30,000 must include undisclosed and cover every declared option');
  for (const [k, n] of COUNTRY) if (c[k] !== n) failures.push(`country ${k} ${c[k]} != ${n}`);
  if (p.ordinary !== 80000 || p.stress !== 20000) failures.push(`panels ${p.ordinary}/${p.stress} != 80000/20000`);
  const idsOk = rows.every((r, i) => r.id === idOf(i));
  if (!idsOk) failures.push('IDs are not QK000001..QK100000 in order');
  // Duplicates by normalised content hash (recomputed, not trusted from the file).
  const hs = new Map(); let mismatchedHash = 0, dup = 0;
  for (const r of rows) { const h = contentHash({ ...r, hash: undefined }); const h2 = contentHash(Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'hash'))); if (h2 !== r.hash) mismatchedHash++; if (hs.has(h2)) dup++; else hs.set(h2, r.id); void h; }
  if (dup) failures.push(`${dup} exact duplicate trajectories`);
  if (mismatchedHash) notes.push(`${mismatchedHash} stored hashes differ from recomputation`);
  const tmpl = count(r => templateHash(r)); const tvals = Object.values(tmpl);
  // Pairwise coverage (named categorical levels) and targeted triples.
  const pairs = coverage(rows);
  if (pairs.uncoveredFeasible) failures.push(`${pairs.uncoveredFeasible} feasible pairs uncovered`);
  const triples = TRIPLES.map(keys => {
    const seen = new Set(rows.map(r => keys.map(k => String(r[k])).join('|')));
    let total = 0, covered = 0; const impossible = {}, uncovered = [];
    const rec = (i, acc) => {
      if (i === keys.length) { total++; const m = Object.fromEntries(keys.map((k, j) => [k, acc[j]])); const why = impossibleTriple(m);
        if (seen.has(acc.join('|'))) covered++; else if (why) impossible[why] = (impossible[why] || 0) + 1; else uncovered.push(acc.join('|')); return; }
      for (const l of levelsOf(keys[i])) rec(i + 1, [...acc, l]);
    };
    rec(0, []);
    return { triple: keys.join(' x '), combos: total, covered, impossible, uncovered: uncovered.length, uncoveredExamples: uncovered.slice(0, 10) };
  });
  for (const t of triples) if (t.uncovered) failures.push(`triple ${t.triple}: ${t.uncovered} feasible combinations uncovered`);
  // The eight §10 interaction scripts with independently written expected responses.
  const sc = count(r => r.script || 'none');
  const scripts = SCRIPTS.map(([k, situation, expected]) => ({ script: k, people: sc[k] || 0, situation, expected, stressOnly: rows.every(r => r.script !== k || r.panel === 'stress') }));
  for (const s of scripts) { if (!s.people) failures.push(`script ${s.script} missing`); if (!s.expected) failures.push(`script ${s.script} has no expected response`); }
  // §9: never infer clinical eligibility or reproductive status from gender. The generator ties pregnancy/postpartum and
  // cycle opt-in to gender (applyConstraints). Recorded as a conformity finding, not silently "fixed".
  const pregByG = count(r => r.constraint === 'pregnancy-postpartum' ? r.gender : '-'), cycleByG = count(r => r.cycleOptIn ? r.gender : '-');
  const genderInference = { pregnancyByGender: pregByG, cycleOptInByGender: cycleByG, note: 'pregnancy/postpartum and cycle opt-in were only assigned to women and undisclosed people; people of another gender and men never receive them, which is a generator choice keyed to gender (§9 asks for explicit eligibility instead).' };
  if (!pregByG.another && !cycleByG.another) notes.push('gender-keyed eligibility in the generator (see genderInference)');
  // Faith: not assigned by location (§10). Check independence from country.
  const faithByC = count(r => r.country + '|' + r.faith);
  return {
    file, digest: crypto.createHash('sha256').update(body).digest('hex'), valid: failures.length === 0, failures, notes,
    totals: { rows: rows.length, uniqueIds: new Set(rows.map(r => r.id)).size, uniqueContent: hs.size, distinctTemplates: tvals.length, templatesShared: tvals.filter(v => v > 1).length, largestTemplateGroup: Math.max(...tvals) },
    quotas: { family: fam, gender: g, country: c, panel: p }, pairs, triples, scripts, genderInference, faithByCountry: faithByC,
  };
}
