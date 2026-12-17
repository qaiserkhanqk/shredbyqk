// False-link rate of the "Your patterns" finder (js/brain-patterns.js) on invented people with NO link at all: every
// day's sleep, mood, energy, soreness, cravings, breakouts, effort and food are drawn independently, so every
// non-cycle pattern it reports is a false one. 14 Dec 2026 5/5 work (learning).
//   node tools/yearstudy/pattern-false-links.mjs [people=500] [path/to/brain-patterns.js]
// The second argument lets the same people be run through an older copy of the file (before/after comparisons).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const N = +(process.argv[2] || 500), file = path.resolve(process.argv[3] || new URL('../../js/brain-patterns.js', import.meta.url).pathname);
const BP = await import(pathToFileURL(file).href);
const DAY = 864e5, NOW = Date.parse('2026-12-14T09:00:00+04:00'), key = t => new Date(t + 4 * 36e5).toISOString().slice(0, 10);
const rng = n => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
export function person(i, days = 150) {
  const r = rng((Math.imul(i, 2654435761) ^ 77) >>> 0), S = { moodLog: [], readiness: [], loads: [], health: { data: { nights: {} } } }, food = {};
  const pShort = 0.15 + 0.25 * r(), pLowMood = 0.1 + 0.3 * r(), pLowEn = 0.1 + 0.3 * r(), pSore = 0.1 + 0.4 * r(), pX = 0.1 + 0.3 * r(), logs = 0.5 + 0.45 * r();
  for (let d = days; d >= 1; d--) {
    const at = NOW - d * DAY, k = key(at);
    if (r() < logs) {
      S.moodLog.push({ day: k, at, mood: r() < pLowMood ? 2 : 4, energy: r() < pLowEn ? 1 : 2, x: { irritability: r() < pX ? 2 : 0, cravings: r() < pX ? 2 : 0, breakouts: r() < pX / 2 } });
      S.readiness.push({ at, soreness: r() < pSore ? 6 : 2, sleepH: r() < pShort ? 5 : 7.5 });
    }
    if (r() < 0.4) S.loads.push({ at: at + 3600e3, rpe: 4 + Math.floor(r() * 5) });
    food[k] = { glycaemic: Math.round(r() * 100), dairy: Math.round(r() * 100) };
  }
  return { S, food };
}
let flagged = 0, links = 0; const byId = {};
for (let i = 1; i <= N; i++) {
  const { S, food } = person(i), items = BP.findPatterns(S, { now: NOW, food }).items.filter(x => x.kind !== 'cycle');
  if (items.length) flagged++;
  for (const x of items) { links += Math.max(1, x.outcomes.length); byId[x.id] = (byId[x.id] || 0) + 1; }
}
console.log(JSON.stringify({ file: path.relative(process.cwd(), file), people: N, peopleWithAFalseLink: flagged, rate: +(flagged / N).toFixed(3), falseLinks: links, byPattern: byId }));
