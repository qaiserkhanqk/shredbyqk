// Score QK's own labelled clips with the live coach's code: rep count and fault checks against what a coach saw.
// The clips are session exports from the app's diagnostics panel (landmarks only, no video: js/diagnostics.js).
// Recording plan and labelling steps: docs/motion-training-plan.md. Nothing here is in the repo; keep the clips in
// ~/shred-eval-data/motion/ (outside git).
//
// Usage:  node tools/eval-motion-real.mjs [~/shred-eval-data/motion/labels.json] [--trace]
// labels.json: [{ "file": "squat-front-01.json", "exercise": "squat", "reps": 8,
//                 "faults": { "sq_valgus": [3, 4, 5] },   // rule id → the rep numbers (1-based) that showed it
//                 "angle": 0, "distanceM": 3, "light": "indoor", "notes": "" }]
// Every fault a clip is labelled for counts as missed if the right rep did not show it; every other fault the app
// shows on a rep is a false alarm. Reps are matched in order (rep n = the n-th counted rep).
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { framesFromSession } from '../js/diagnostics.js';
import { exFor } from '../js/library.js';
import { runSet } from './lib/motion-run.mjs';

export function scoreClip(json, label) {
  const ex = exFor(label.exercise || json.meta?.exercise); if (!ex) throw new Error('Unknown exercise ' + label.exercise);
  const run = runSet(framesFromSession(json), ex, { w: json.meta?.w || 720, h: json.meta?.h || 1280 });
  const got = run.reps.map(r => new Set([...r.faults, ...r.checks]));
  const want = Array.from({ length: label.reps }, (_, i) => new Set(Object.entries(label.faults || {}).filter(([, reps]) => reps.includes(i + 1)).map(([id]) => id)));
  const rules = {}, open = new Set(label.unsettled || []); // the marker could not tell: neither a hit, a miss nor a false alarm
  for (const g of got) for (const id of open) g.delete(id);
  const stat = id => (rules[id] ||= { tp: 0, fn: 0, fp: 0 });
  for (let i = 0; i < Math.max(got.length, want.length); i++) {
    const g = got[i] || new Set(), w = want[i] || new Set();
    for (const id of w) stat(id)[g.has(id) ? 'tp' : 'fn']++;
    for (const id of g) if (!w.has(id)) stat(id).fp++;
  }
  return { counted: run.reps.length, reps: label.reps, locked: run.locked, rules, cleanFlagged: open.size ? 0 : want.filter((w, i) => !w.size && got[i]?.size).length, clean: open.size ? 0 : want.filter(w => !w.size).length };
}

function main() {
  const args = process.argv.slice(2), at = resolve(args.find(a => !a.startsWith('--')) || join(homedir(), 'shred-eval-data/motion/labels.json'));
  if (!existsSync(at)) { console.log(`No labels at ${at}. See docs/motion-training-plan.md for how to record and label clips.`); return; }
  const labels = JSON.parse(readFileSync(at, 'utf8')), all = {}, rows = [];
  let clean = 0, cleanFlagged = 0;
  for (const l of labels) {
    const f = join(dirname(at), l.file);
    if (!existsSync(f)) { rows.push({ clip: l.file, note: 'missing file' }); continue; }
    const r = scoreClip(JSON.parse(readFileSync(f, 'utf8')), l);
    clean += r.clean; cleanFlagged += r.cleanFlagged;
    for (const [id, s] of Object.entries(r.rules)) { const a = all[id] ||= { tp: 0, fn: 0, fp: 0 }; a.tp += s.tp; a.fn += s.fn; a.fp += s.fp; }
    rows.push({ clip: l.file, exercise: l.exercise, angle: l.angle ?? '', light: l.light ?? '', reps: l.reps, counted: r.counted, locked: r.locked });
  }
  console.table(rows);
  console.table(Object.entries(all).map(([rule, s]) => ({ rule, recall: s.tp + s.fn ? Math.round(100 * s.tp / (s.tp + s.fn)) : '–', precision: s.tp + s.fp ? Math.round(100 * s.tp / (s.tp + s.fp)) : '–', ...s })));
  console.log(`Clean reps flagged: ${cleanFlagged}/${clean}${clean ? ` (${Math.round(100 * cleanFlagged / clean)}%)` : ''}. Real clips from a few people: a check, not a validation.`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
