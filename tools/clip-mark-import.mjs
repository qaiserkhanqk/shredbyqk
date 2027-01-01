// Unpack a "Teach the app" export (js/clip-mark.js exportPack) for scoring and, later, training. 30 Dec 2026.
// Usage: node tools/clip-mark-import.mjs <clips-to-train-….json> [--out ~/shred-eval-data/learn] [--side test|train]
// Writes one file per clip plus labels.json (lifting clips, the format tools/eval-motion-real.mjs reads), split by person
// into train/ and test/. Tune on train/ only; test/ is people the model has never seen. Keep the folder outside git.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { LEARN_VERSION, sideOf } from '../js/clip-mark.js';

/** Someone removed on the phone leaves the training folder too. → clips deleted */
export function dropRemoved(out, codes = []) {
  const gone = new Set(codes); let n = 0; if (!gone.size) return 0;
  for (const side of ['train', 'test']) {
    const dir = join(out, side); if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) { if (!f.endsWith('.json') || f === 'labels.json') continue; if (gone.has(JSON.parse(readFileSync(join(dir, f), 'utf8')).person)) { rmSync(join(dir, f)); n++; } }
    const at = join(dir, 'labels.json'); if (existsSync(at)) writeFileSync(at, JSON.stringify(JSON.parse(readFileSync(at, 'utf8')).filter(l => !gone.has(l.person)), null, 1));
  }
  return n;
}
/** Removed people stay removed: an older export imported later must not bring them back. Codes only, no names. Anything already trained may include them, so it goes too. → every code removed so far */
export function rememberRemoved(out, codes = []) {
  const at = join(out, 'removed.json'), before = existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')) : [], all = new Set([...before, ...(codes || [])]);
  if (all.size > before.length) { mkdirSync(out, { recursive: true }); writeFileSync(at, JSON.stringify([...all])); rmSync(join(out, 'trained.json'), { force: true }); }
  return all;
}
export function plan(pack) {
  if (pack?.v !== LEARN_VERSION) throw new Error('Not a Teach the app export, or a different version');
  const out = { train: { clips: [], labels: [] }, test: { clips: [], labels: [] } };
  for (const c of pack.clips) {
    if (!/^[a-z0-9_-]+$/i.test(c.id) || !/^P\d{2,6}$/.test(c.person)) throw new Error('Unsafe clip name');
    const s = out[sideOf(c.person)]; // worked out again here, so an edited file cannot move a person across
    s.clips.push(c); if (c.label) s.labels.push({ ...c.label, file: `${c.id}.json` });
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
  if (!args[0]) { console.log('Usage: node tools/clip-mark-import.mjs <export.json> [--out folder]'); process.exit(1); }
  const out = resolve(opt('--out') || join(homedir(), 'shred-eval-data/learn'));
  if (out.split(sep).some((_, i, a) => existsSync(join(a.slice(0, i + 1).join(sep) || sep, '.git')))) { console.log('That folder is inside a code project. Choose one outside it, so clips are never published.'); process.exit(1); }
  const pack = JSON.parse(readFileSync(args[0], 'utf8')), gone = rememberRemoved(out, pack.removed), p = plan({ ...pack, clips: pack.clips.filter(c => !gone.has(c.person)) }), dropped = dropRemoved(out, [...gone]);
  if (dropped) console.log(`${dropped} clips of removed people deleted`);
  for (const [side, d] of Object.entries(p)) {
    const dir = join(out, side); mkdirSync(dir, { recursive: true });
    for (const c of d.clips) writeFileSync(join(dir, `${c.id}.json`), JSON.stringify({ ...c.session, truths: c.truths, answers: c.answers, readings: c.readings || [], area: c.area, kind: c.kind, person: c.person }));
    const at = join(dir, 'labels.json'), old = existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')) : [], ids = new Set(d.labels.map(l => l.file));
    writeFileSync(at, JSON.stringify([...old.filter(l => !ids.has(l.file)), ...d.labels], null, 1));
    console.log(`${side}: ${d.clips.length} clips from ${new Set(d.clips.map(c => c.person)).size} people, ${d.labels.length} lifting sets ready to score`);
  }
}
