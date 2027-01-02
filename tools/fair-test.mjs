// The fair test of One Scan: posture, moves, face and hair against the specialists (docs/fair-test.md). 1 Jan 2027.
// 1. node tools/fair-test.mjs --start              makes the folder and an empty pass-marks.json for the specialists
// 2. node tools/clip-mark-import.mjs <export.json> --out ~/shred-eval-data/fair-test
// 3. node tools/fair-test.mjs                      head counts only, until enough people are in; then the results
// Use a folder of its own: nobody in it may ever be trained on. What keeps it fair:
//  - No results before the planned number of people. Looking early and stopping on a good day fools the person looking.
//  - No pass or fail without pass marks, and marks dated after the first scan don't count.
//  - One scan for each person in every figure. Ten scans of one face are one person, not ten.
//  - Pass only when the whole 95% range is inside the mark [J]; fail only when all of it is outside; else not sure.
// It reads files and prints. It trains nothing and changes nothing in the app.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { homedir } from 'node:os';

/** People planned for each part, and for each skin tone group [J], from the build plan. */
export const PLAN = Object.freeze({ posture: 30, moves: 30, face: 100, hair: 100, group: 50 });
/** Empty on purpose. Claude does not choose these. Rates are 0 to 1; degrees are degrees; rankMatch is 0 to 1. */
export const MARKS = Object.freeze({
  setOn: null, setBy: [],
  posture: { mostDegreesOff: null, mostDegreesBetweenScans: null },
  moves: { mostDegreesOff: null, mostDegreesBetweenScans: null, leastCountsRight: null, leastSeenWhenThere: null, leastClearCalledClear: null },
  face: { mostWrongRefusals: null, mostCoversMissed: null, leastSignsFound: null, leastClearCalledClear: null },
  hair: { leastPartingMatch: null, leastCrownMatch: null },
});
/** Monk steps in three bands, so that a group can reach 50 people [J]. */
export const band = t => { const n = +(/^monk-(\d+)$/.exec(t || '')?.[1] || 0); return !n ? 'not said' : n <= 4 ? 'Monk 1 to 4' : n <= 7 ? 'Monk 5 to 7' : 'Monk 8 to 10'; };

/* ---------- Sums ---------- */
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
/** Wilson 95% range for k of n. */
export function rate(k, n) {
  if (!n) return null; const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return { k, n, value: p, lo: Math.max(0, c - h), hi: Math.min(1, c + h) };
}
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 95% range by drawing people again 2,000 times, always the same draws. */
export function spread(rows, f) {
  const value = f(rows); if (value == null) return null; const r = rng(7), got = [];
  for (let i = 0; i < 2000; i++) { const v = f(rows.map(() => rows[Math.floor(r() * rows.length)])); if (v != null) got.push(v); }
  got.sort((a, b) => a - b); return { n: rows.length, value, lo: got[Math.floor(got.length * .025)], hi: got[Math.ceil(got.length * .975) - 1] };
}
const ranks = a => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), out = []; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) out[s[k][1]] = (i + j - 1) / 2; i = j; } return out; };
/** Do the two put people in the same order? 1 the same, 0 no link. Used for hair, where the app and the lens have different units. */
export function rankMatch(rows) {
  if (rows.length < 3) return null; const a = ranks(rows.map(r => r.app)), b = ranks(rows.map(r => r.truth)), ma = mean(a), mb = mean(b); let n = 0, x = 0, y = 0;
  a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); x += (v - ma) ** 2; y += (b[i] - mb) ** 2; }); return x && y ? n / Math.sqrt(x * y) : null;
}
/** Agreement beyond chance between two yes/no lists. */
export function kappa(pairs) {
  if (!pairs.length) return null; const n = pairs.length, po = pairs.filter(([a, b]) => a === b).length / n, pa = pairs.filter(p => p[0]).length / n, pb = pairs.filter(p => p[1]).length / n, pe = pa * pb + (1 - pa) * (1 - pb); return pe === 1 ? null : (po - pe) / (1 - pe);
}
/** way: 'most' (must stay under) or 'least' (must stay over). */
export function verdict(r, mark, way) {
  if (!r) return 'nothing to score'; if (mark == null) return 'no pass mark set';
  const ok = way === 'most' ? [r.hi <= mark, r.lo > mark] : [r.lo >= mark, r.hi < mark]; return ok[0] ? 'pass' : ok[1] ? 'fail' : 'not sure: more people needed';
}

/* ---------- Reading the scans ---------- */
const ans = (c, key) => c.answers.find(a => a.key === key), tru = (c, key) => c.truths.find(t => t.key === key && t.verdict !== 'cant-tell');
const refused = c => /refused/.test(ans(c, 'read')?.label || '');
/** Was the face clear, by the specialists? For a refusal: wrong to refuse means it was clear. null: not agreed or can't tell. */
const clear = c => { const t = tru(c, 'read'); return !t ? null : refused(c) ? t.value === false : t.value === true; };
const byTime = cs => [...cs].sort((a, b) => (a.at || 0) - (b.at || 0));
/** The first scan of each person that fits. */
const firsts = (cs, ok = () => true) => { const seen = new Map(); for (const c of byTime(cs)) if (!seen.has(c.person) && ok(c)) seen.set(c.person, c); return [...seen.values()]; };
const same = (a, b) => a.meta?.phone === b.meta?.phone && a.meta?.light === b.meta?.light && Math.abs(a.at - b.at) < 864e5;

export function posture(cs) {
  const keys = [...new Set(cs.flatMap(c => c.answers.filter(a => a.key.startsWith('angle:')).map(a => a.key)))], out = {};
  for (const key of keys) {
    const rows = firsts(cs, c => ans(c, key) && tru(c, key)).map(c => ({ app: ans(c, key).value, truth: tru(c, key).value }));
    const twice = []; for (const p of new Set(cs.map(c => c.person))) { const mine = byTime(cs.filter(c => c.person === p && ans(c, key))), a = mine[0], b = mine.slice(1).find(x => same(a, x)); if (b) twice.push({ app: ans(a, key).value, truth: ans(b, key).value }); }
    const off = r => (r.length ? mean(r.map(x => Math.abs(x.app - x.truth))) : null);
    out[key.slice(6)] = { off: spread(rows, off), lean: rows.length ? mean(rows.map(x => x.app - x.truth)) : null, between: spread(twice, off) };
  }
  return out;
}
/** Moves: the angles as for posture; the squat count, right or not; heels and knees, yes or no. */
export function moves(cs) {
  const both = key => firsts(cs, c => ans(c, key) && tru(c, key)).map(c => [ans(c, key).value, tru(c, key).value]), count = both('count:squats'), signs = {};
  for (const key of ['heels', 'knees']) { const rows = both('sign:' + key), there = rows.filter(r => r[1] === true), not = rows.filter(r => r[1] === false); signs[key] = { found: rate(there.filter(r => r[0] === true).length, there.length), clear: rate(not.filter(r => r[0] !== true).length, not.length) }; }
  return { angles: posture(cs), count: rate(count.filter(r => +r[0] === +r[1]).length, count.length), signs };
}
export function face(cs) {
  const good = firsts(cs, c => clear(c) === true), bad = firsts(cs, c => clear(c) === false), read = firsts(cs, c => !refused(c) && clear(c) === true);
  const signs = [...new Set(cs.flatMap(c => c.answers.filter(a => a.key.startsWith('sign:')).map(a => a.key)))], out = {};
  for (const key of signs) {
    const rows = read.filter(c => ans(c, key) && tru(c, key)).map(c => [ans(c, key).value === true, tru(c, key).value === true]), there = rows.filter(r => r[1]), not = rows.filter(r => !r[1]);
    const two = read.map(c => ['A', 'B'].map(b => c.marks?.find(m => m.by === b)?.truths.find(t => t.key === key && t.verdict !== 'cant-tell'))).filter(x => x[0] && x[1]).map(x => x.map(t => t.value === true));
    out[key.slice(5)] = { found: rate(there.filter(r => r[0]).length, there.length), clear: rate(not.filter(r => !r[0]).length, not.length), doctors: two.length ? { n: two.length, same: two.filter(x => x[0] === x[1]).length, beyondChance: kappa(two) } : null };
  }
  return { wrongRefusals: rate(good.filter(refused).length, good.length), coversMissed: rate(bad.filter(c => !refused(c)).length, bad.length), signs: out };
}
export function hair(cs) {
  const row = key => spread(firsts(cs, c => ans(c, key) && tru(c, key)).map(c => ({ app: ans(c, key).value, truth: tru(c, key).value })), rankMatch);
  return { parting: row('width:parting'), crown: row('share:crown') };
}
/** Wrong refusals in each group, side by side. Under 50 people a group is marked too small to compare. */
export function byGroup(cs, people, pick) {
  const out = {}; for (const c of cs) (out[pick(c, people.find(p => p.code === c.person))] ||= []).push(c);
  return Object.fromEntries(Object.entries(out).sort().map(([k, list]) => { const r = face(list).wrongRefusals; return [k, { ...r, n: r?.n || 0, enough: (r?.n || 0) >= PLAN.group }]; }));
}
/** Everything, or only the head counts while people are still coming in. */
export function score({ clips = [], people = [], marks = null }) {
  clips = clips.filter(c => c.fair === true); // only people who agreed to this test
  const out = {}, start = Math.min(...clips.map(c => c.at || Infinity)), set = marks?.setOn ? Date.parse(marks.setOn + 'T23:59:59') : NaN;
  out.marks = !marks || !Number.isFinite(set) || !marks.setBy?.length ? 'none' : set < start ? 'before' : 'late';
  const M = out.marks === 'before' ? { ...MARKS, ...marks } : MARKS;
  const rows = (got, m) => Object.entries(got).flatMap(([k, v]) => [[`${k}: degrees off`, v.off, verdict(v.off, m.mostDegreesOff, 'most'), v.lean], [`${k}: degrees between two scans`, v.between, verdict(v.between, m.mostDegreesBetweenScans, 'most')]]);
  for (const kind of ['posture', 'moves', 'face', 'hair']) {
    const all = clips.filter(c => c.kind === kind), cs = all.filter(c => c.settled !== false), n = new Set(cs.map(c => c.person)).size, o = out[kind] = { people: n, need: PLAN[kind], scans: all.length, waiting: all.length - cs.length, ready: n >= PLAN[kind] && cs.length === all.length };
    if (!o.ready) continue;
    if (kind === 'posture' || kind === 'moves') o.refused = cs.filter(refused).length;
    if (kind === 'posture') o.rows = rows(posture(cs), M.posture);
    if (kind === 'moves') { const m = moves(cs), name = { heels: 'Rising onto the toes', knees: 'Knees moving inwards' }; o.rows = [...rows(m.angles, M.moves), ['Squats counted right', m.count, verdict(m.count, M.moves.leastCountsRight, 'least')],
      ...Object.entries(m.signs).flatMap(([k, v]) => [[`${name[k]}: seen when it happened`, v.found, verdict(v.found, M.moves.leastSeenWhenThere, 'least')], [`${name[k]}: not reported when it didn't`, v.clear, verdict(v.clear, M.moves.leastClearCalledClear, 'least')]])]; }
    if (kind === 'face') { const f = face(cs); o.rows = [['Clear faces wrongly refused', f.wrongRefusals, verdict(f.wrongRefusals, M.face.mostWrongRefusals, 'most')], ['Covered or unclear faces let through', f.coversMissed, verdict(f.coversMissed, M.face.mostCoversMissed, 'most')],
      ...Object.entries(f.signs).flatMap(([k, v]) => [[`${k}: found when the doctors saw it`, v.found, verdict(v.found, M.face.leastSignsFound, 'least')], [`${k}: not shown when they didn't`, v.clear, verdict(v.clear, M.face.leastClearCalledClear, 'least')]])];
      o.doctors = Object.fromEntries(Object.entries(f.signs).map(([k, v]) => [k, v.doctors])); o.tone = byGroup(cs, people, (c, p) => band(p?.tone)); o.hairType = byGroup(cs, people, (c, p) => p?.hair || 'not said'); o.phone = byGroup(cs, people, c => c.meta?.phone || 'not said'); o.light = byGroup(cs, people, c => c.meta?.light || 'not said'); }
    if (kind === 'hair') { const h = hair(cs); o.rows = [['Parting width follows the lens', h.parting, verdict(h.parting, M.hair.leastPartingMatch, 'least')], ['Scalp at the crown follows the lens', h.crown, verdict(h.crown, M.hair.leastCrownMatch, 'least')]]; }
  }
  return out;
}

/* ---------- Files and words ---------- */
export function read(dir) {
  const clips = []; for (const side of ['train', 'test']) { const d = join(dir, side); if (!existsSync(d)) continue; for (const f of readdirSync(d)) if (f.endsWith('.json') && f !== 'labels.json') clips.push(JSON.parse(readFileSync(join(d, f), 'utf8'))); }
  const get = f => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : null); return { clips, people: get('people.json') || [], marks: get('pass-marks.json') };
}
export function report(o) {
  const L = [{ none: 'Pass marks: not set. Results can be shown, but nothing can pass or fail.', late: 'Pass marks were set after the first scan, so they are not used. Nothing can pass or fail.', before: 'Pass marks were set before the first scan.' }[o.marks]];
  const num = (r, pct) => (!r ? 'nothing to score' : pct ? `${r.k} of ${r.n}, ${Math.round(r.value * 100)}% (could be ${Math.round(r.lo * 100)}% to ${Math.round(r.hi * 100)}%)` : `${r.value.toFixed(2)} (could be ${r.lo.toFixed(2)} to ${r.hi.toFixed(2)}), ${r.n} people`);
  for (const k of ['posture', 'moves', 'face', 'hair']) {
    const p = o[k]; L.push('', `${k[0].toUpperCase() + k.slice(1)}: ${p.people} of ${p.need} people, ${p.scans} scans${p.waiting ? `, ${p.waiting} still need another marker` : ''}`); if (!p.ready) { L.push('  No results yet: the test is not finished.'); continue; }
    for (const [name, r, v, lean] of p.rows) L.push(`  ${name}: ${num(r, r?.k != null)}. ${v}${lean != null ? `. On average the app reads ${Math.abs(lean).toFixed(1)}° ${lean < 0 ? 'low' : 'high'}` : ''}`);
    if (p.refused) L.push(`  The app could not read ${p.refused} of the ${p.scans} scans. Those are not in the figures above.`);
    if (p.doctors) for (const [s, d] of Object.entries(p.doctors)) if (d) L.push(`  ${s}: the two doctors agreed on ${d.same} of ${d.n}. The app cannot be judged more strictly than that.`);
    for (const [g, name] of [['tone', 'Skin tone'], ['hairType', 'Hair type'], ['phone', 'Phone'], ['light', 'Light']]) if (p[g]) for (const [x, r] of Object.entries(p[g])) L.push(`  Wrongly refused, ${name.toLowerCase()} ${x}: ${r.enough ? num(r, true) : `${r.n} people, too few to compare`}`);
  }
  return L.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), at = args.indexOf('--in'), dir = resolve(at >= 0 ? args[at + 1] || '' : join(homedir(), 'shred-eval-data/fair-test')), start = args.includes('--start');
  if (args.length !== (at >= 0 ? 2 : 0) + (start ? 1 : 0)) { console.log('Usage: node tools/fair-test.mjs [--start] [--in folder]'); process.exit(1); }
  if (dir.split(sep).some((_, i, a) => existsSync(join(a.slice(0, i + 1).join(sep) || sep, '.git')))) { console.log('That folder is inside a code project. Choose one outside it, so nothing is ever published.'); process.exit(1); }
  const f = join(dir, 'pass-marks.json');
  if (start) { if (existsSync(f)) console.log('There is a pass-marks.json already. Left as it is.'); else { mkdirSync(dir, { recursive: true, mode: 0o700 }); writeFileSync(f, JSON.stringify(MARKS, null, 1)); console.log(`Made ${f}. The specialists fill it in before the first scan.`); } }
  else if (!existsSync(dir)) { console.log('No fair test yet. Begin with --start.'); process.exit(1); } else console.log(report(score(read(dir))));
}
