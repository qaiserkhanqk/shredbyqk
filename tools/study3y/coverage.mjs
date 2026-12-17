// study3y: which exported functions of js/ were really called. V8's own call counters (node:inspector, function level),
// started inside each worker before the app modules are imported. No app file is touched or wrapped.
import inspector from 'node:inspector';
import fs from 'node:fs';
import path from 'node:path';
let session = null;
const post = (m, p) => new Promise((res, rej) => session.post(m, p, (e, r) => (e ? rej(e) : res(r))));
export async function startCoverage() { session = new inspector.Session(); session.connect(); await post('Profiler.enable'); await post('Profiler.startPreciseCoverage', { callCount: false, detailed: false }); }
/** ['brain-today.js::decideToday', ...] for every function of js/ that ran at least once. */
export async function takeCoverage() { if (!session) return []; const r = await post('Profiler.takePreciseCoverage'), out = [];
  for (const s of r.result) { const i = s.url.indexOf('/js/'); if (i < 0 || s.url.includes('node_modules')) continue; const f = s.url.slice(i + 4); for (const fn of s.functions) if (fn.functionName && fn.ranges[0]?.count > 0) out.push(`${f}::${fn.functionName}`); }
  return out; }
// The modules whose job is to adapt something to the person. Anything here that is never loaded or never reached is listed.
export const ADAPTIVE = ['brain-signals.js', 'brain-rules.js', 'brain-today.js', 'brain-outcomes.js', 'brain-patterns.js', 'brain-report.js', 'bodyload.js', 'personal-model.js', 'personal-model-app.js', 'experiment.js', 'adapt.js', 'energy.js', 'dietplan.js', 'nutrition.js', 'food.js',
  'progression.js', 'personal.js', 'readyone.js', 'running.js', 'habits.js', 'coach-habits.js', 'measure-quality.js', 'weaklinks.js', 'bloodsplan.js', 'supplements.js', 'chatbot.js', 'mind.js', 'family.js', 'hair.js', 'skin.js', 'skinroutine.js', 'longevity.js', 'weekly-summary.js',
  'cycle/model.js', 'cycle/predict.js', 'cycle/status.js', 'cycle/evidence.js', 'learn.js', 'season.js', 'hybrid.js', 'heavier.js', 'signals.js', 'weeknote.js', 'aigate.js'];
export function coverageTable(jsDir, reached) {
  const set = new Set(reached), loaded = new Set(reached.map(x => x.split('::')[0])), rows = [];
  for (const f of ADAPTIVE) { const file = path.join(jsDir, f); if (!fs.existsSync(file)) { rows.push({ file: f, state: 'no such file', exported: 0, reached: 0, missed: [] }); continue; }
    const src = fs.readFileSync(file, 'utf8'), names = [...src.matchAll(/^export (?:async )?function\*? ([A-Za-z0-9_$]+)|^export const ([A-Za-z0-9_$]+) = (?:async )?(?:\(|[A-Za-z0-9_$]+ =>|function)/gm)].map(m => m[1] || m[2]);
    const hit = names.filter(x => set.has(`${f}::${x}`)); rows.push({ file: f, state: loaded.has(f) ? 'loaded' : 'never loaded', exported: names.length, reached: hit.length, missed: names.filter(x => !hit.includes(x)) }); }
  return rows;
}
