#!/usr/bin/env node
// Knee cave (valgus) check on synthetic squats and lunges, with people who differ in stance width, toe-out and how
// their knees travel over the feet (tools/lib/motion-synth.mjs, o.who). Before this (2026-12-11) every synthetic
// squatter stood the same way and pushed the knees out the same amount, so a fixed knee-width line looked better than
// it is: a real person squatting toes-forward with the knees over the feet reads about 1.0, the same as mild cave.
//
// Reports:
//   - cave caught, by size (mild / moderate / severe), by shape (at the bottom / on the way up / one knee) and by view;
//   - cave that starts part-way through a set (first reps clean, then caving), caught against the person's own reps;
//   - good reps flagged, by stance (false alarms), by view;
//   - side-on sets: the check must say nothing (side-on can't see knee cave).
//
//   node tools/eval-kneecave.mjs                  summary
//   node tools/eval-kneecave.mjs --quick          smaller grid (what tests/kneecave.test.mjs runs)
//   node tools/eval-kneecave.mjs --json out.json  full results
//   node tools/eval-kneecave.mjs --compare docs/motion-eval/kneecave-before.json
//
// Synthetic people only. These numbers show whether the logic does what it means to, not how well it works on real
// people, real clothes or a real phone. Real front-view clips: docs/motion-training-plan.md #1.
import { writeFileSync, readFileSync } from 'node:fs';
import { makeSet, BODIES, rng } from './lib/motion-synth.mjs';
import { runSet, scoreSet } from './lib/motion-run.mjs';
import { exFor } from '../js/library.js';

const RULE = { squat: 'sq_valgus', lunge: 'lu_valgus' };
const EX = { squat: 'squat', lunge: 'reverseLunge' };
// Cave sizes, metres towards the midline at the knee at full depth (shin about 0.43 m on an average body, so about
// 5°, 8° and 12° of the shin tipping in).
export const SEV = { mild: 0.035, moderate: 0.06, severe: 0.09 };
// Stances. Each person in a group gets a random toe-out, knee tracking and knee push inside the group's range.
export const STANCES = {
  squat: {
    'narrow, toes forward': { stance: [0.065, 0.075], toeOut: [0, 5] },
    'hip-width, toes forward': { stance: [0.085, 0.095], toeOut: [0, 5] },
    'shoulder-width, toes out 15°': { stance: [0.095, 0.105], toeOut: [12, 18] },
    'wide, toes out 30°': { stance: [0.13, 0.15], toeOut: [25, 35] },
  },
  lunge: {
    'narrow track, toes forward': { stance: [0.035, 0.05], toeOut: [0, 5] },
    'hip-width track, toes forward': { stance: [0.055, 0.07], toeOut: [0, 5] },
    'wide track, toes out': { stance: [0.075, 0.09], toeOut: [12, 22] },
  },
};
const NOISE = {
  clean: { noise: { jitter: 0.003 } },
  noisy: { noise: { jitter: 0.008, vis: 0.06 }, dropouts: { rate: 0.25, len: 5 } },
};
const BODY_NAMES = ['average', 'tall', 'short'];

/** A person from a stance group: knees anywhere from a little inside the toe line to a little outside it. */
function person(range, R) {
  return { stance: R.range(...range.stance), toeOut: R.range(...range.toeOut), track: R.range(0.8, 1.2), push: R.range(0, 0.02) };
}

let seedN = 1;
function run(pattern, who, cond, reps) {
  const set = makeSet({ pattern, reps, who, body: BODIES[cond.body], cam: { yaw: cond.yaw, dist: cond.dist, mirror: !!cond.mirror }, ...NOISE[cond.n], seed: seedN++ });
  return { set, run: runSet(set.frames, exFor(EX[pattern])) };
}
const flagged = (p, id) => p.faults.includes(id);

export function evaluate({ quick = false, patterns = ['squat', 'lunge'] } = {}) {
  seedN = 1;
  const R = rng(20261211), out = {};
  // Views where the check is meant to work: squats square on and three-quarter; lunges square on (or a little off).
  const VIEWS = { squat: [0, 45, -45], lunge: [0, 20] }, perGroup = quick ? 2 : 4;
  const conds = yaw => (quick ? [{ yaw, body: 'average', dist: 3.0, n: 'clean' }, { yaw, body: 'short', dist: 3.0, n: 'noisy' }]
    : [{ yaw, body: 'average', dist: 2.6, n: 'clean' }, { yaw, body: 'tall', dist: 4.5, n: 'clean' }, { yaw, body: 'short', dist: 3.0, n: 'noisy' }, { yaw, body: 'average', dist: 3.5, n: 'noisy', mirror: true }]);
  for (const pattern of patterns) {
    const id = RULE[pattern], o = out[pattern] = { good: {}, goodByView: {}, cave: {}, caveByView: {}, late: {}, side: { reps: 0, flagged: 0 }, counted: { want: 0, got: 0 } };
    const people = Object.entries(STANCES[pattern]).flatMap(([g, range]) => Array.from({ length: perGroup }, (_, i) => ({ g, who: person(range, R), body: BODY_NAMES[i % 3] })));
    const tally = (map, key, hit) => { const s = map[key] ||= { reps: 0, hit: 0 }; s.reps++; if (hit) s.hit++; };
    for (const P of people) for (const yaw of VIEWS[pattern]) for (const c of conds(yaw)) {
      const cond = { ...c, body: c.n === 'noisy' ? c.body : P.body };
      // Good set: 5 reps, one paused at the bottom, one slow.
      const good = [{}, { pauseBottom: 1.0 }, {}, {}, { slow: 1.5 }].map(r => ({ fault: null, ...r }));
      let { set, run: r } = run(pattern, P.who, cond, good);
      let sc = scoreSet(r, set.tl.seg, () => ({ counted: true }));
      o.counted.want += sc.expected; o.counted.got += sc.counted;
      for (const p of sc.perRep) if (p.got) { tally(o.good, P.g, flagged(p, id)); tally(o.goodByView, String(yaw), flagged(p, id)); }
      // Cave sets: every rep caves; three shapes.
      for (const [lvl, sev] of Object.entries(SEV)) for (const shape of ['bottom', 'up', 'one knee']) {
        if (quick && shape === 'one knee' && lvl !== 'moderate') continue;
        const fault = { kind: shape === 'up' ? 'valgusUp' : 'valgus', sev, one: shape === 'one knee' };
        ({ set, run: r } = run(pattern, P.who, cond, [0, 1, 2, 3].map(() => ({ fault }))));
        sc = scoreSet(r, set.tl.seg, () => ({ counted: true }));
        for (const p of sc.perRep) if (p.got) { tally(o.cave, `${lvl} · ${shape}`, flagged(p, id)); tally(o.caveByView, `${lvl} · ${yaw}`, flagged(p, id)); tally(o.cave, lvl, flagged(p, id)); }
      }
      // Cave that starts part-way through: two clean reps, then three caving (mild, moderate).
      for (const lvl of ['mild', 'moderate']) {
        const fault = { kind: 'valgusUp', sev: SEV[lvl] };
        ({ set, run: r } = run(pattern, P.who, cond, [{ fault: null }, { fault: null }, { fault }, { fault }, { fault }]));
        sc = scoreSet(r, set.tl.seg, () => ({ counted: true }));
        for (const p of sc.perRep) if (p.got) tally(o.late, p.rep.fault ? `${lvl} cave (reps 3–5)` : 'clean (reps 1–2)', flagged(p, id));
      }
    }
    // Side-on (and three-quarter for lunges): severe cave and good reps; the check must stay silent.
    for (const P of people.slice(0, quick ? 3 : people.length)) for (const yaw of pattern === 'lunge' ? [90, -90, 45, -45] : [90, -90]) {
      for (const fault of [null, { kind: 'valgus', sev: SEV.severe }]) {
        const { set, run: r } = run(pattern, P.who, { yaw, body: P.body, dist: 3.0, n: 'clean' }, [0, 1, 2, 3].map(() => ({ fault })));
        const sc = scoreSet(r, set.tl.seg, () => ({ counted: true }));
        for (const p of sc.perRep) if (p.got) { o.side.reps++; if (flagged(p, id)) o.side.flagged++; }
      }
    }
  }
  return out;
}

const pct = s => (s?.reps ? Math.round(1000 * s.hit / s.reps) / 10 : null);
export function summarise(res) {
  const S = {};
  for (const [pattern, o] of Object.entries(res)) S[pattern] = {
    caught: Object.fromEntries(['mild', 'moderate', 'severe'].map(l => [l, pct(o.cave[l])])),
    byShape: Object.fromEntries(Object.entries(o.cave).filter(([k]) => k.includes('·')).map(([k, v]) => [k, pct(v)])),
    byView: Object.fromEntries(Object.entries(o.caveByView).map(([k, v]) => [k, pct(v)])),
    late: Object.fromEntries(Object.entries(o.late).map(([k, v]) => [k, pct(v)])),
    falseByStance: Object.fromEntries(Object.entries(o.good).map(([k, v]) => [k, pct(v)])),
    falseByView: Object.fromEntries(Object.entries(o.goodByView).map(([k, v]) => [k, pct(v)])),
    falseAll: pct(Object.values(o.good).reduce((a, s) => ({ reps: a.reps + s.reps, hit: a.hit + s.hit }), { reps: 0, hit: 0 })),
    side: o.side.reps ? Math.round(1000 * o.side.flagged / o.side.reps) / 10 : null,
    counted: o.counted.want ? Math.round(1000 * o.counted.got / o.counted.want) / 10 : null,
  };
  return S;
}

function show(S, B) {
  const v = (k, sect, key) => (B ? `${B[k]?.[sect]?.[key] ?? '–'} → ${S[k][sect][key] ?? '–'}` : `${S[k][sect][key] ?? '–'}`);
  const lines = [];
  for (const k of Object.keys(S)) {
    lines.push(`\n${k.toUpperCase()}  (good reps counted: ${B ? `${B[k]?.counted ?? '–'} → ` : ''}${S[k].counted}% of reps; side-on reps flagged (lunge: and three-quarter): ${B ? `${B[k]?.side ?? '–'} → ` : ''}${S[k].side}%)`);
    lines.push('  Cave caught, % of caving reps:');
    for (const l of ['mild', 'moderate', 'severe']) lines.push(`    ${l.padEnd(34)} ${v(k, 'caught', l)}`);
    for (const key of Object.keys(S[k].byShape)) lines.push(`    ${key.padEnd(34)} ${v(k, 'byShape', key)}`);
    for (const key of Object.keys(S[k].byView)) lines.push(`    view ${key.padEnd(29)} ${v(k, 'byView', key)}`);
    lines.push('  Cave starting part-way through a set, % flagged:');
    for (const key of Object.keys(S[k].late)) lines.push(`    ${key.padEnd(34)} ${v(k, 'late', key)}`);
    lines.push('  Good reps flagged (false alarms), %:');
    for (const key of Object.keys(S[k].falseByStance)) lines.push(`    ${key.padEnd(34)} ${v(k, 'falseByStance', key)}`);
    for (const key of Object.keys(S[k].falseByView)) lines.push(`    view ${key.padEnd(29)} ${v(k, 'falseByView', key)}`);
    lines.push(`    ${'all'.padEnd(34)} ${B ? `${B[k]?.falseAll ?? '–'} → ` : ''}${S[k].falseAll}`);
  }
  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2), quick = args.includes('--quick');
  const jsonAt = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
  const cmpAt = args.includes('--compare') ? args[args.indexOf('--compare') + 1] : null;
  const t0 = Date.now(), res = evaluate({ quick }), S = summarise(res);
  const B = cmpAt ? JSON.parse(readFileSync(cmpAt, 'utf8')).summary : null;
  console.log(`Knee cave on synthetic people (${quick ? 'quick' : 'full'} grid, ${((Date.now() - t0) / 1000).toFixed(1)} s). Not real people.${B ? ' Before → after.' : ''}`);
  console.log(show(S, B));
  if (jsonAt) writeFileSync(jsonAt, JSON.stringify({ when: new Date().toISOString(), quick, summary: S, raw: res }, null, 1));
}
if (import.meta.url === `file://${process.argv[1]}`) main();
