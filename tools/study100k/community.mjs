// study100k community pass (evaluator v2, §9A.2-3). Rank and award effects of the disputed training eligibility,
// measured with the build's own js/leaderboard.js ranked/monthTotals and js/awards.js proposeAwards.
// Communities are synthetic and per arm: the opted-in people of one shard, in manifest order, in groups of SIZE.
// Shards are fixed by manifest index, so the same people form the same communities in every arm (paired), and no
// record from one arm ever enters another arm's community (no leakage). Private members keep a local score, no rank.
import { START } from './sim2.mjs';

export const SIZE = 20; // [J] community size for the synthetic boards
const DAY = 864e5;

/** records: the shard's person records (schema 2). Adds rec.comp to each opted-in member. Returns the summary. */
export function communityPass(records, rows, A, { days = 365 } = {}) {
  const byId = new Map(rows.map(r => [r.id, r]));
  const members = records.filter(r => byId.get(r.id)?.competition === 'opt-in' && r.wk && r.wk.length);
  const weekKey = wi => A.LB.weekKey(START + wi * 7 * DAY + 3 * DAY);
  const rules = [['v1', 1, 2], ['v2', 7, 8]]; // indices into the sim2 wk row
  for (let c = 0; c * SIZE < members.length; c++) {
    const group = members.slice(c * SIZE, (c + 1) * SIZE);
    const maxW = Math.max(...group.flatMap(r => r.wk.map(w => w[0])));
    for (const [rule, iWith, iNo] of rules) {
      if (!group.some(r => r.wk.some(w => w.length > iWith))) continue;
      const score = new Map(group.map(r => [r.id, new Map(r.wk.map(w => [w[0], [w[iWith] ?? 0, w[iNo] ?? 0]]))]));
      // Weekly ranks with and without the disputed sets.
      for (let wi = 0; wi <= maxW; wi++) {
        const rowsW = group.map(r => ({ id: r.id, score: score.get(r.id).get(wi)?.[0] ?? 0 }));
        const rowsN = group.map(r => ({ id: r.id, score: score.get(r.id).get(wi)?.[1] ?? 0 }));
        if (rowsW.every((x, k) => x.score === rowsN[k].score)) continue;
        const rw = new Map(A.LB.ranked(rowsW).map(x => [x.id, x.rank])), rn = new Map(A.LB.ranked(rowsN).map(x => [x.id, x.rank]));
        for (const r of group) if (rw.get(r.id) !== rn.get(r.id)) { const k = (r.comp ||= { community: `${records[0]?.id}:${c}` }); k[rule + 'RankWeeks'] = (k[rule + 'RankWeeks'] || 0) + 1; }
      }
      // Monthly awards (proposeAwards with the eligibility rules of the build).
      if (typeof A.AW?.proposeAwards !== 'function') continue;
      const months = new Set(); for (let wi = 0; wi <= maxW; wi++) months.add(A.LB.monthOfWeek(START + wi * 7 * DAY + 3 * DAY));
      for (const month of months) {
        const weeks = A.LB.weeksOfMonth(month);
        const props = which => {
          const hist = [];
          for (const r of group) for (const [wi, v] of score.get(r.id)) hist.push({ client_id: r.id, week: weekKey(wi), score: v[which] });
          const tot = A.LB.monthTotals(hist, month);
          const mem = {};
          for (const r of group) mem[r.id] = { id: r.id, optedIn: true, joinedKey: new Date(START).toISOString().slice(0, 10), activeWeeks: [...score.get(r.id)].filter(([wi, v]) => weeks.includes(weekKey(wi)) && v[which] > 0).length };
          const res = A.AW.proposeAwards(tot.map(t => ({ client_id: t.client_id, score: t.score, exact: t.total })), mem, 'M' + month);
          const placed = new Map();
          for (const s of res.slots) { if (s.client_id) placed.set(s.client_id, s.place); for (const id of s.candidates || []) placed.set(id, 'tie' + s.place); }
          return placed;
        };
        const pw = props(0), pn = props(1);
        for (const r of group) {
          const a = pw.get(r.id) ?? null, b = pn.get(r.id) ?? null;
          if (a !== b) { const k = (r.comp ||= { community: `${records[0]?.id}:${c}` }); k[rule + 'AwardMonths'] = (k[rule + 'AwardMonths'] || 0) + 1; if (a != null && b == null) k[rule + 'AwardLost'] = (k[rule + 'AwardLost'] || 0) + 1; if (a == null && b != null) k[rule + 'AwardGained'] = (k[rule + 'AwardGained'] || 0) + 1; }
          if (a != null) { const k = (r.comp ||= { community: `${records[0]?.id}:${c}` }); k[rule + 'Awards'] = (k[rule + 'Awards'] || 0) + 1; }
        }
      }
    }
    for (const r of group) { r.comp ||= { community: `${records[0]?.id}:${c}` }; r.comp.size = group.length; }
  }
  return { communities: Math.ceil(members.length / SIZE), members: members.length };
}
