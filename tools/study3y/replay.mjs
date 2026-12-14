// study3y: replay one person and print their own aggregates (for chasing a failure from the report).
// Usage: TZ=Asia/Dubai node tools/study3y/replay.mjs <id> [--seed 20261214] [--filter regex]
import { runBoth, newAgg } from './sim.mjs';
import { personSeed } from './rng.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const id = +process.argv[2], G = newAgg(), r = runBoth(id, personSeed(+arg('seed', 20261214), id), G, {}), re = new RegExp(arg('filter', '^(must0|crash|harness)'));
console.log(JSON.stringify({ outcome: r, counters: Object.fromEntries(Object.entries(G.n).filter(([k]) => re.test(k))), samples: G.samples }, null, 1));
