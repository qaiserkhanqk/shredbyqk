// Unpack a "Teach the app" export (js/clip-mark.js exportPack) for scoring and, later, training. 30 Dec 2026.
// Usage: node tools/clip-mark-import.mjs <clips-to-train-….json> [--out ~/shred-eval-data/learn] [--side test|train]
// Writes one file per clip plus labels.json (lifting clips, the format tools/eval-motion-real.mjs reads), split by person
// into train/ and test/. Tune on train/ only; test/ is people the model has never seen. Keep the folder outside git.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { LEARN_VERSION, sideOf } from '../js/clip-mark.js';

const CODE = /^P\d{2,6}$/;
/** Someone removed on the phone leaves the training folder too. → clips deleted */
export function dropRemoved(out, codes = []) {
  const gone = new Set(codes); let n = 0; if (!gone.size) return 0;
  for (const side of ['train', 'test']) for (const code of gone) if (CODE.test(code)) rmSync(join(out, side, 'pictures', code), { recursive: true, force: true }); // every picture of one person is in one folder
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
    s.clips.push(c); if (c.label && !c.fair) s.labels.push({ ...c.label, file: `${c.id}.json` });
  }
  return out;
}
/** Face and scalp pictures (1 Jan 2027): one folder for each person, on that person's side. Only pictures whose clip is in the same export. → [{ side, person, file, data }] */
export function pictureFiles(pack, gone = new Set()) {
  const out = [];
  for (const x of pack.pictures || []) {
    const c = pack.clips.find(k => k.id === x.clip && k.person === x.person), d = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(x.data || '');
    if (!c || gone.has(x.person)) continue; if (!CODE.test(x.person) || !/^[a-z0-9_-]+$/i.test(x.clip) || !/^[a-z]+$/.test(x.view) || !d) throw new Error('Unsafe picture');
    out.push({ side: sideOf(x.person), person: x.person, file: `${x.clip}-${x.view}.jpg`, data: d[1] });
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
  if (!args[0] || (args.length > 1 && (args.length !== 3 || args[1] !== '--out'))) { console.log('Usage: node tools/clip-mark-import.mjs <export.json> [--out folder]'); process.exit(1); }
  const out = resolve(opt('--out') || join(homedir(), 'shred-eval-data/learn'));
  if (out.split(sep).some((_, i, a) => existsSync(join(a.slice(0, i + 1).join(sep) || sep, '.git')))) { console.log('That folder is inside a code project. Choose one outside it, so clips are never published.'); process.exit(1); }
  const pack = JSON.parse(readFileSync(args[0], 'utf8')), gone = rememberRemoved(out, pack.removed), p = plan({ ...pack, clips: pack.clips.filter(c => !gone.has(c.person)) }), dropped = dropRemoved(out, [...gone]);
  if (dropped) console.log(`${dropped} clips of removed people deleted`);
  const pics = pictureFiles(pack, gone); for (const x of pics) { const dir = join(out, x.side, 'pictures', x.person); mkdirSync(dir, { recursive: true, mode: 0o700 }); writeFileSync(join(dir, x.file), Buffer.from(x.data, 'base64'), { mode: 0o600 }); }
  if (pics.length) console.log(`${pics.length} pictures of ${new Set(pics.map(x => x.person)).size} people`);
  const who = join(out, 'people.json'), known = existsSync(who) ? JSON.parse(readFileSync(who, 'utf8')) : []; writeFileSync(who, JSON.stringify([...known.filter(q => !pack.people.some(x => x.code === q.code)), ...pack.people].filter(q => !gone.has(q.code)), null, 1));
  for (const [side, d] of Object.entries(p)) {
    const dir = join(out, side); mkdirSync(dir, { recursive: true });
    for (const c of d.clips) writeFileSync(join(dir, `${c.id}.json`), JSON.stringify({ ...c.session, at: c.at, truths: c.truths, answers: c.answers, readings: c.readings || [], area: c.area, kind: c.kind, person: c.person, ...(c.fair ? { fair: true } : {}), ...(c.marks ? { marks: c.marks, settled: c.settled, open: c.open } : {}) }));
    const at = join(dir, 'labels.json'), old = existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')) : [], ids = new Set(d.labels.map(l => l.file));
    writeFileSync(at, JSON.stringify([...old.filter(l => !ids.has(l.file)), ...d.labels], null, 1));
    console.log(`${side}: ${d.clips.length} clips from ${new Set(d.clips.map(c => c.person)).size} people, ${d.labels.length} lifting sets ready to score`);
  }
}
