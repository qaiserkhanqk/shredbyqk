// English voice tiers (js/voicetier.js): how many foods would be logged wrongly, before and after.
// "Before" is what the meal card listed until now (every food the matcher read went on the card); "after" counts only
// SURE foods (UNSURE and NOT CAUGHT are never added). Wrong = an id not in the phrase's `expect` lists.
// Run: node tools/eval-voicetier.mjs <phrases.json> [transcripts.jsonl ...]
//   phrases.json: tools/eval-stt/phrases.json from the claude/fx-aieval branch (git show origin/claude/fx-aieval:tools/eval-stt/phrases.json)
//   transcripts.jsonl: lines { file: "<id>.wav", text } from tools/eval-stt (e.g. Apple's en-IN lane). Without them the
//   reference transcripts (roman) are scored.
import fs from 'node:fs';
import { parseMeal } from '../js/foodtext.js';
import { voiceFoodText } from '../js/voicefood.js';
import { tierText } from '../js/voicetier.js';

const [phrasesFile, ...lanes] = process.argv.slice(2);
if (!phrasesFile) { console.error('usage: node tools/eval-voicetier.mjs <phrases.json> [transcripts.jsonl ...]'); process.exit(1); }
const P = JSON.parse(fs.readFileSync(phrasesFile, 'utf8')).phrases.filter(p => p.expect?.length);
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
