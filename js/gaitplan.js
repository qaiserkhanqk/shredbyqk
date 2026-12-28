// Gait check → running plan. Each finding from the running video (js/gait.js) or the sprint video (js/sprint.js)
// maps to specific drills and strength work that the runner can add to their plan, with the reason shown as
// "Added because your gait check showed …". Nothing is added without an explicit "Add to my plan"; anything added can
// be removed. A re-check is offered 4 weeks later and the before/after numbers are shown side by side as patterns.
// Pure, unit tested (tests/rundrills.test.mjs). Judgement calls: docs/running.md, marked [J].
import { BY_ID, forFinding } from './rundrills.js';

/** Finding title (as written by js/gait.js and js/sprint.js) → finding id. */
const MATCH = [
  [/low running cadence|slow cadence/i, 'lowCadence'], [/overstrid/i, 'overstride'], [/limited hip extension/i, 'hipExt'],
  [/stiff-knee swing/i, 'stiffSwing'], [/uneven steps/i, 'asym'], [/leaning forward/i, 'trunkLean'], [/hip drop/i, 'hipDrop'],
  [/knee drifts inward/i, 'valgus'], [/crossover/i, 'crossover'],
  [/upright too soon|first steps/i, 'accelUpright'], [/thigh (stays )?low|front-side/i, 'frontSide'], [/heel recovery|heel stays low/i, 'heelRecovery'],
  [/foot lands ahead|reaching/i, 'footAhead'], [/ground contact/i, 'longContact'], [/short steps|step length/i, 'shortSteps'],
];
export const findingId = title => (MATCH.find(([re]) => re.test(title || '')) || [])[1] || null;

/** What the runner sees for each finding: the plain-words pattern and the dose rule [J]. */
export const PLAIN = Object.freeze({
  lowCadence: 'fewer, longer steps than most runners at this speed', overstride: 'your foot landing well ahead of your hips',
  hipExt: 'your thigh not travelling far behind you at push-off', stiffSwing: 'your knee staying quite straight as the leg swings through',
  asym: 'a difference between your left and right steps', trunkLean: 'more forward lean than usual', hipDrop: 'your hip dropping on one side',
  valgus: 'your knee drifting inwards', crossover: 'your feet landing close to or across the midline',
  accelUpright: 'your body coming upright within the first few steps', frontSide: 'your thigh staying low in front as the other foot leaves the ground',
  heelRecovery: 'your heel staying low as the leg comes through', footAhead: 'your foot landing ahead of your hips at speed',
  longContact: 'long ground contacts', shortSteps: 'short steps for your speed',
});

/**
 * Add-ons for a gait or sprint result. One block per finding with drills, so the plan doesn't fill with duplicates:
 * a drill already used by an earlier finding is not repeated. Max 3 blocks, the first findings first [J].
 * @param r  a result from analyseGait or analyseSprint (needs findings[{ title, ok }], cadence optional)
 * @param source 'gait' | 'sprint'
 */
export function addonsFor(r, source = 'gait') {
  if (!r?.findings) return [];
  const used = new Set(), out = [];
  for (const f of r.findings) {
    if (f.ok) continue;
    const id = findingId(f.title); if (!id || out.some(o => o.id === id)) continue;
    const m = forFinding(id), drills = m.drills.filter(d => !used.has(d.id)).slice(0, 2), strength = m.strength.filter(s => !used.has(s.id)).slice(0, 2);
    if (!drills.length && !strength.length) continue;
    [...drills, ...strength].forEach(x => used.add(x.id));
    const target = (id === 'lowCadence' || id === 'overstride') && r.cadence > 0 ? { from: Math.round(r.cadence), to: [Math.round(r.cadence * 1.05), Math.round(r.cadence * 1.1)] } : null;
    out.push({ id, source, title: f.title, because: `Added because your ${source === 'sprint' ? 'sprint check' : 'gait check'} showed ${PLAIN[id]}.`,
      drills: drills.map(d => d.id), strength: strength.map(s => s.id), target,
      howOften: drills.length ? 'Drills in the warm-up of 2–3 runs a week; strength twice a week.' : 'Strength twice a week.' });
    if (out.length >= 3) break;
  }
  return out;
}

/** Turn add-on ids into display lines: name, dose, evidence. */
export function addonLines(a) {
  const line = id => { const x = BY_ID[id]; return x ? { id, name: x.name, dose: id === 'metronome' && a.target ? `${x.dose}, beat at ${a.target.to[0]}–${a.target.to[1]} steps a minute` : x.dose, evidence: x.evidence, why: x.why } : null; };
  return { drills: a.drills.map(line).filter(Boolean), strength: a.strength.map(line).filter(Boolean) };
}

/** Save chosen add-ons on the run store (S.run). Same finding again replaces the old block. */
export function applyAddons(run, addons, ids = addons.map(a => a.id), { at = Date.now(), gaitAt = at } = {}) {
  run.addons = (run.addons || []).filter(a => !ids.includes(a.id));
  for (const a of addons.filter(x => ids.includes(x.id))) run.addons.push({ ...a, at, gaitAt });
  return run.addons;
}
export const removeAddon = (run, id) => { run.addons = (run.addons || []).filter(a => a.id !== id); return run.addons; };

/** Drill ids (for warm-ups) and strength ids from the saved add-ons. */
export function addonIds(run) {
  const a = run?.addons || [];
  return { drills: [...new Set(a.flatMap(x => x.drills))], strength: [...new Set(a.flatMap(x => x.strength))], target: a.find(x => x.target)?.target || null };
}

/* ---------- 4-week re-check ---------- */
export const RECHECK_DAYS = 28;
/** Is a re-check due? Due 4 weeks after the gait check that the add-ons came from, until a newer check exists. */
export function recheckDue(run, gaits = [], now = Date.now()) {
  const a = (run?.addons || []).filter(x => x.source !== 'sprint'); if (!a.length) return null;
  const from = Math.min(...a.map(x => x.gaitAt || x.at)), newer = gaits.some(g => g.mode === 'run' && g.at > from + 864e5);
  if (newer) return null;
  const due = from + RECHECK_DAYS * 864e5;
  return { due, ready: now >= due, daysLeft: Math.max(0, Math.ceil((due - now) / 864e5)) };
}

/** Numbers to keep from a gait result, so a later check can be compared. */
export function snapshot(r) {
  const n = { cadence: r.cadence ? Math.round(r.cadence) : null };
  for (const m of r.metrics || []) {
    const nums = String(m.value).match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
    const key = { 'Hip extension': 'hipExt', 'Knee bend at landing': 'contactKnee', 'Knee bend in swing': 'swingKnee', 'Trunk lean': 'trunk', 'Pelvic drop': 'pelvicDrop', 'Knee alignment': 'kneeIn', 'Step width': 'stepWidth' }[m.label];
    if (!key || !nums.length) continue;
    n[key] = key === 'trunk' || key === 'stepWidth' ? nums[0] : key === 'pelvicDrop' || key === 'kneeIn' ? Math.max(...nums) : Math.min(...nums);
  }
  return n;
}
const ROWS = [
  ['cadence', 'Step rate', 'steps/min', 'up'], ['hipExt', 'Hip extension (lower side)', '°', 'up'], ['contactKnee', 'Knee bend at landing', '°', 'up'],
  ['swingKnee', 'Knee bend in swing', '°', 'up'], ['trunk', 'Trunk lean', '°', null], ['pelvicDrop', 'Hip drop (larger side)', '°', 'down'],
  ['kneeIn', 'Knee drift (larger side)', '%', 'down'], ['stepWidth', 'Step width', '% hip width', null],
];
/**
 * Before/after rows. A change smaller than the camera's typical spread is called "about the same" [J]: step rate 3/min,
 * angles 5°, percentages 3. Wording is about patterns in the video, never "improved accuracy" or a diagnosis.
 */
export function compare(before, after) {
  const noise = { cadence: 3, stepWidth: 8, kneeIn: 3 };
  const rows = [];
  for (const [k, label, unit, good] of ROWS) {
    const a = before?.[k], b = after?.[k]; if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    const d = b - a, same = Math.abs(d) < (noise[k] ?? 5);
    const word = same ? 'about the same' : good ? ((good === 'up') === d > 0 ? 'moved the way the drills aim for' : 'moved the other way') : d > 0 ? 'higher' : 'lower';
    rows.push({ key: k, label, unit, before: a, after: b, change: same ? 0 : Math.round(d * 10) / 10, word });
  }
  return { rows, note: 'These are patterns in two phone videos, filmed on different days. Speed, shoes, tiredness and camera position all change them, so a single difference is a guide, not a verdict.' };
}
