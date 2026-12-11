// Thresholds QK signed off on 11 Dec 2026 after checking them against AddBiomechanics lab data
// (docs/norms-addbiomechanics-2026-12-11.md). Each check pins one changed line so it can't drift back unnoticed.
// The combine landing and sprint lines are pinned in tests/combine-screens.test.mjs.
import { RULES } from '../js/perflab-rules.js';
import * as P from '../js/perflab.js';
import { personalFor, fitLines, TIGHT_SHIN_DEG } from '../js/bodymap.js';
import { analyseGait, simulateWalker, overstrideLimit, OVERSTRIDE_LEG, CADENCE_LOW_MIN_SPEED } from '../js/gait.js';
import { indexAtKneeBend, KNEE_REF_DEG, KNEE_REF_TOL } from '../js/lab3d.js';
import { analyseSprint, simulateSprinter, SPRINT_LEAN_DEG, SPRINT_FOOT_AHEAD } from '../js/sprint.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + (typeof extra === 'string' ? extra : JSON.stringify(extra))}`); if (!ok) fail++; };
const rule = id => RULES.find(r => r.id === id);

// ---- Performance Lab squat rules
check('trunkLeanSquat: more than 65° (was 45°)', rule('trunkLeanSquat').test.gt === 65);
check('ankleL / ankleR: under 18° (was 25°)', rule('ankleL').test.lt === 18 && rule('ankleR').test.lt === 18);
check('kneeInL / kneeInR: read at about 60° of knee bend, not at the deepest point', rule('kneeInL').moment === 'knee60' && rule('kneeInR').moment === 'knee60' && KNEE_REF_DEG === 60 && KNEE_REF_TOL === 15);
const sq = v => P.buildReport(P.sampleResult('squat', v), { preset: 'squat' });
const fires = (id, rep) => !!P.evaluate(rule(id), rep);
check('trunk lean 60° no longer flagged, 66° is', !fires('trunkLeanSquat', sq({ trunkLean: 60 })) && fires('trunkLeanSquat', sq({ trunkLean: 66 })));
check('ankle 20° no longer flagged, 17° is', !fires('ankleL', sq({ ankleL: 20 })) && fires('ankleL', sq({ ankleL: 17 })));

// ---- "Typical" reference values are the lab medians
const typ = sq({});
const at = k => typ.rows.find(r => r.k === k).at;
check('sample squat: typical trunk lean 59°, ankle 25° (lab medians)', at('trunkLean') === 59 && at('ankleL') === 25 && at('ankleR') === 25);
check('typical sample squat draws no trunk or ankle finding', !fires('trunkLeanSquat', typ) && !fires('ankleL', typ) && !fires('ankleR', typ));

// ---- Knee in at about 60° of knee bend
const knee = [0, 10, 20, 30, 40, 50, 59, 70, 80, 90, 100, 90, 60, 30, 0];
check('indexAtKneeBend: finds the frame nearest 60° on the way down to the deepest point', indexAtKneeBend(knee, 10) === 6);
check('indexAtKneeBend: nothing when the knee never comes within 15° of 60°', indexAtKneeBend([0, 10, 20, 30, 40], 4) === -1);
// A report whose hip-in reads 30° at the deepest point (depth artefact) but only 4° at 60° of knee bend, and the reverse.
const curveRep = (hipAdd) => ({ preset: 'squat', key: { label: 'Deepest point', t: 1 }, flags: [], sides: [],
  rows: [{ k: 'kneeL', name: 'Knee bend, left', min: 0, max: 100, range: 100, at: 100 }, { k: 'hipAddL', name: 'Hip in/out, left (in +)', min: 0, max: 30, range: 30, at: hipAdd.at(-1) }],
  curves: { t: knee.slice(0, 11).map((_, i) => i / 10), kneeL: knee.slice(0, 11), hipAddL: hipAdd } });
const depthOnly = curveRep([0, 0, 1, 2, 3, 4, 4, 10, 18, 25, 30]), cave60 = curveRep([0, 2, 4, 6, 9, 11, 12, 12, 12, 12, 12]);
check('knee in: 30° at the bottom but 4° at 60° knee bend is not flagged', P.atKneeBend(depthOnly, 'hipAddL') === 4 && !fires('kneeInL', depthOnly));
check('knee in: 12° at 60° knee bend is flagged, and the why line says where it was read', fires('kneeInL', cave60) && /about 60° of knee bend/.test(P.evaluate(rule('kneeInL'), cave60).why));
check('knee in: a report without curves never fires', !fires('kneeInL', { ...cave60, curves: {} }));

// ---- Body map: tight ankles
check('tight ankles: shin under 17° (was 28°)', TIGHT_SHIN_DEG === 17);
const body = shin => ({ ok: true, femurTorso: 0.85, kneeMin: 70, leanAtDepth: 40, shinAtDepth: shin, heelRise: 0 });
check('tight ankles: 22° shin is no longer tight, 16° is', !personalFor('squat', body(22)).tightAnkles && personalFor('squat', body(16)).tightAnkles);
const typBody = { ok: true, femurTorso: 0.85, kneeMin: 70, leanAtDepth: 59, shinAtDepth: 23, heelRise: 0 };
check('body map typical lean/shin are the lab medians: a lab-median body gets no "changed" lean line', !fitLines('squat', typBody).some(l => /Forward lean/.test(l)), fitLines('squat', typBody));

// ---- Running (gait.js)
const run = (opts, gaitOpts) => analyseGait(Array.from({ length: 300 }, (_, i) => ({ t: i / 30 * 1000, px: lean(simulateWalker(i / 30, { asym: false, ...opts }), opts.lean) })), { mode: 'run', ...gaitOpts });
function lean(px, deg) { if (deg == null) return px; const r = deg * Math.PI / 180; for (const i of [11, 12]) px[i] = { ...px[i], x: px[23].x + 150 * Math.sin(r), y: px[23].y - 150 * Math.cos(r) }; return px; }
const low = cyc => run({ cycle: cyc });
const slow = run({ cycle: 0.8 }), slowKnown = run({ cycle: 0.8 }, { speed: 2 }), slowFast = run({ cycle: 0.8 }, { speed: 3 });
const lowCad = r => r.findings.some(f => /Low running cadence/.test(f.title));
check(`cadence about ${Math.round(slow.cadence)}: flagged when speed is unknown (160 line kept)`, slow.ok && slow.cadence < 160 && lowCad(slow), slow.findings.map(f => f.title));
check('cadence under 160 at 2 m/s: not flagged (slow jog)', !lowCad(slowKnown) && slowKnown.metrics.find(m => m.label === 'Cadence').ok && CADENCE_LOW_MIN_SPEED === 2.5);
check('cadence under 160 at 3 m/s: flagged', lowCad(slowFast));
const quick = low(0.6), cad = quick.metrics.find(m => m.label === 'Cadence');
check(`cadence about ${Math.round(quick.cadence)} (over 190) is never marked out of range`, quick.cadence > 190 && cad.ok, cad);
const t18 = run({ lean: 18 }), t22 = run({ lean: 22 }), trunkM = r => r.metrics.find(m => m.label === 'Trunk lean');
check('running trunk lean 2–20° (was 2–15°): 18° is in range, 22° is not', trunkM(t18).norm === '2–20°' && trunkM(t18).ok && !trunkM(t22).ok && t22.findings.some(f => /Leaning forward/.test(f.title)), [trunkM(t18), trunkM(t22)]);
check('overstride: 0.40 leg lengths with no speed (was 0.32)', OVERSTRIDE_LEG === 0.4 && overstrideLimit(null) === 0.4);
check('overstride: scales with speed (0.30 at 2 m/s, 0.40 at 4 m/s, 0.47 at 5 m/s)', overstrideLimit(2) === 0.3 && overstrideLimit(4) === 0.4 && overstrideLimit(5) === 0.47 && overstrideLimit(9) === 0.5);

// ---- Sprint (sprint.js): same lines as the combine sprint screen
check('sprint: trunk lean 20°, foot ahead 0.35', SPRINT_LEAN_DEG === 20 && SPRINT_FOOT_AHEAD === 0.35);
const sprintAt = lean => analyseSprint(Array.from({ length: 384 }, (_, i) => ({ t: i / 240 * 1000, px: simulateSprinter(i / 240, { lean }) })), { phase: 'maxv' });
const sp = r => r.findings.some(f => f.id === 'trunkLean');
check('sprint: 18° lean at top speed not flagged, 24° is', !sp(sprintAt(18)) && sp(sprintAt(24)));

console.log(fail ? `norms-signoff: ${fail} failed` : 'norms-signoff: all pass');
process.exit(fail ? 1 : 0);
