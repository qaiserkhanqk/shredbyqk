// Walk one invented person through the year with the personal model, showing at each checkpoint only what was known
// that day (nothing later). Default PK0767 (a walking routine that flips from morning to evening on day 183).
//   node tools/yearstudy/demo-person.mjs <work-dir> [PK0767]
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import * as PM from '../../js/personal-model.js';

const [dir, id = 'PK0767'] = process.argv.slice(2);
const p = JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, `${id}.json.gz`))));
const START = Date.UTC(2025, 11, 13), key = t => new Date(START + t * 864e5).toISOString().slice(0, 10);
const CHECK = [7, 30, 60, 90, 116, 150, 183, 196, 230, 275, 320, 365];
const M = PM.newModel(null), pct = x => x == null ? '–' : Math.round(x * 100) + '%';
console.log(`${id}: invented person, ${p.sex === 'f' || p.sex === 'female' ? 'woman' : 'man'} aged ${p.age}. Walking group: ${p.walkGroup}. Sleep-energy group: ${p.group}.`);
console.log('Each line uses only days 1..N. Shadow mode: nothing here changed the plan.\n');
for (let t = 0; t < p.days.length; t++) {
  const d = p.days[t];
  PM.observe(M, key(t), { sleep: d[1], energy: d[2], slot: d[11], done: d[12] });
  if (!CHECK.includes(t + 1)) continue;
  const day = key(t), sh = PM.scheduleShift(M, day), L = M.links['sleep-energy'];
  const am = PM.predict(M, key(t + 1), 'am'), pm = PM.predict(M, key(t + 1), 'pm');
  const off = PM.timingOffer(M, day), best = off ? (off.slot === 'am' ? 'morning' : 'evening') : null;
  console.log(`Day ${String(t + 1).padStart(3)} (${day})  walks: morning ${am.p != null ? pct(am.p) : 'not enough data'}, evening ${pm.p != null ? pct(pm.p) : 'not enough data'}` +
    `${best ? `  → ${best === "evening" ? "an" : "a"} ${best} time could be OFFERED (${off.counts[0][0]}/${off.counts[0][1]} mornings, ${off.counts[1][0]}/${off.counts[1][1]} evenings in 8 weeks; needs the person's yes)` : ''}${sh ? `  · timing shift seen (${sh.source})` : ''}` +
    `  · short nights→low energy: ${L?.status || 'none'}`);
  if (p.update && t + 1 === p.update[0]) console.log(`           family history updated (${p.update[1]}): goes to the private "discuss with your doctor" list only; no plan change.`);
}
const sc = PM.scores(M);
console.log(`\nWalk predictions scored after day 30: ${sc.n}. Brier ${sc.brier.toFixed(3)} vs ${sc.frozen.toFixed(3)} for a model frozen after 30 days (lower is better).`);
