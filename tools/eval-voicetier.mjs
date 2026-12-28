// English voice tiers (js/voicetier.js): how many foods would be logged wrongly, before and after.
// "Before" is what the meal card listed until now (every food the matcher read went on the card); "after" counts only
// SURE foods (UNSURE and NOT CAUGHT are never added). Wrong = an id not in the phrase's `expect` lists.
// Run: node tools/eval-voicetier.mjs <phrases.json> [transcripts.jsonl ...]
//      node tools/eval-voicetier.mjs --gen [--root <older checkout>]   (generated set from the whole food database,
//      tools/voice-gen-phrases.mjs; scored with this code for no country and each country, and with the older
//      checkout's code as "before" when --root is given)
//   phrases.json: tools/eval-stt/phrases.json from the claude/fx-aieval branch (git show origin/claude/fx-aieval:tools/eval-stt/phrases.json)
//   transcripts.jsonl: lines { file: "<id>.wav", text } from tools/eval-stt (e.g. Apple's en-IN lane). Without them the
//   reference transcripts (roman) are scored.
import fs from 'node:fs';
import { parseMeal } from '../js/foodtext.js';
import { voiceFoodText } from '../js/voicefood.js';
import { tierText } from '../js/voicetier.js';

/** Score the generated set with one copy of the code: SURE-but-wrong, found as SURE, found SURE or one tap away. */
export async function genScore(rows, { root = null, cc = null } = {}) {
  const VT = root ? await import(`${root}/js/voicetier.js`) : await import('../js/voicetier.js');
  const N = root ? await import(`${root}/js/nutrition.js`) : await import('../js/nutrition.js');
  if (VT.loadMishears) await VT.loadMishears(root ? () => import(`${root}/js/food-mishear.js`) : undefined);
  N.setHomeCountry?.(cc);
  const t = { n: 0, of: 0, sure: 0, tap: 0, wrong: 0, list: [], byKind: {} };
  for (const p of rows) {
    const r = VT.tierText(p.roman);
    const sure = [...new Set(r.sure.filter(i => i.ref.t === 'dish').map(i => i.ref.id))];
    const tap = [...new Set([...sure, ...r.unsure.flatMap(g => g.choices.map(c => c.ref.id))])];
    const ok = new Set(p.expect.flat()), wrong = sure.filter(i => !ok.has(i));
    const k = (t.byKind[p.kind] ||= { of: 0, sure: 0, tap: 0, wrong: 0 });
    const hs = p.expect.filter(g => g.some(i => sure.includes(i))).length, ht = p.expect.filter(g => g.some(i => tap.includes(i))).length;
    t.n++; t.of += p.expect.length; t.sure += hs; t.tap += ht; t.wrong += wrong.length;
    k.of += p.expect.length; k.sure += hs; k.tap += ht; k.wrong += wrong.length;
    if (wrong.length) t.list.push(`"${p.roman}" → ${wrong.join(',')}`);
  }
  N.setHomeCountry?.(null);
  return t;
}
const pct = (a, b) => `${(100 * a / b).toFixed(1)}%`;
const args = process.argv.slice(2);
if (args[0] === '--gen' && import.meta.url === `file://${process.argv[1]}`) {
  const root = args.includes('--root') ? args[args.indexOf('--root') + 1] : null;
  const { generate } = await import('./voice-gen-phrases.mjs');
  const rows = generate();
  console.log(`generated: ${rows.length} phrases`, Object.entries(rows.reduce((a, p) => ((a[p.kind] = (a[p.kind] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', '));
  const runs = [...(root ? [['before (' + root.split('/').pop() + ')', { root }]] : []), ['after, no country', {}], ['after, UAE', { cc: 'AE' }], ['after, Pakistan', { cc: 'PK' }], ['after, UK', { cc: 'GB' }], ['after, USA', { cc: 'US' }]];
  for (const [name, o] of runs) {
    const t = await genScore(rows, o);
    console.log(`${name}: SURE-but-wrong ${t.wrong}, sure ${pct(t.sure, t.of)}, within one tap ${pct(t.tap, t.of)} (${t.of} foods)`);
    for (const [k, v] of Object.entries(t.byKind)) console.log(`    ${k}: sure ${pct(v.sure, v.of)}, one tap ${pct(v.tap, v.of)}, wrong ${v.wrong}`);
    if (t.list.length) console.log('  wrong:', t.list.slice(0, process.env.VERBOSE ? 999 : 15).join(' | '));
  }
  process.exit(0);
}
const [phrasesFile, ...lanes] = args;
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain && !phrasesFile) { console.error('usage: node tools/eval-voicetier.mjs <phrases.json> [transcripts.jsonl ...] | --gen [--root <dir>]'); process.exit(1); }
const P = isMain ? JSON.parse(fs.readFileSync(phrasesFile, 'utf8')).phrases.filter(p => p.expect?.length) : [];
const before = t => [...new Set(parseMeal(voiceFoodText(t)).items.filter(i => i.ref.t === 'dish').map(i => i.ref.id))];
const after = t => [...new Set(tierText(t).sure.filter(i => i.ref.t === 'dish').map(i => i.ref.id))];
// One tap away: SURE, or among the "Did you mean" choices.
const oneTap = t => { const r = tierText(t); return [...new Set([...r.sure.map(i => i.ref.id), ...r.unsure.flatMap(g => g.choices.map(c => c.ref.id))])]; };
function score(ids, p) {
  const ok = new Set(p.expect.flat()), hit = p.expect.filter(g => g.some(i => ids.includes(i))).length;
  return { hit, of: p.expect.length, wrong: ids.filter(i => !ok.has(i)) };
}
export function run(sets) {
  const out = {};
  for (const [name, rows] of Object.entries(sets)) {
    const t = { n: 0, of: 0, before: { hit: 0, wrong: 0, list: [] }, after: { hit: 0, wrong: 0, list: [] }, tap: { hit: 0 } };
    for (const { p, text } of rows) {
      t.n++; t.of += p.expect.length;
      for (const [k, f] of [['before', before], ['after', after]]) { const s = score(f(text), p); t[k].hit += s.hit; t[k].wrong += s.wrong.length; if (s.wrong.length) t[k].list.push(`${p.id}: ${s.wrong.join(',')}`); }
      t.tap.hit += score(oneTap(text), p).hit;
    }
    out[name] = t;
  }
  return out;
}
if (isMain) main();
function main() {
const sets = { 'reference (roman)': P.map(p => ({ p, text: p.roman })) };
for (const f of lanes) {
  const byId = Object.fromEntries(fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l)).map(r => [String(r.file).replace(/\.\w+$/, ''), r.text || '']));
  sets[f.split('/').pop().replace(/\.jsonl$/, '')] = P.filter(p => byId[p.id] != null).map(p => ({ p, text: byId[p.id] }));
}
const res = run(sets);
for (const [name, t] of Object.entries(res)) {
  console.log(`${name}: ${t.n} phrases, ${t.of} foods`);
  console.log(`  before: ${t.before.wrong} wrong foods on the card, ${t.before.hit}/${t.of} found`);
  console.log(`  after:  ${t.after.wrong} SURE-but-wrong, ${t.after.hit}/${t.of} found as SURE, ${t.tap.hit}/${t.of} SURE or one tap away`);
  if (t.after.list.length) console.log('  after wrong:', t.after.list.join(' | '));
  if (process.env.VERBOSE) console.log('  before wrong:', t.before.list.join(' | '));
}
}
