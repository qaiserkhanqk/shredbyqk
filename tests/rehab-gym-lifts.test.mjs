// The gym session follows the order of the member's own lower-back rehab plan (user test, 30 Dec 2026).
import { readFileSync } from 'node:fs';
import * as TG from '../js/train-guard.js';
import * as C from '../js/classes.js';
import * as P from '../js/personal.js';
import { LIB } from '../js/library.js';
import { COND } from '../js/rehab.js';
let bad = 0; const check = (n, ok, x = '') => { console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ' ' + JSON.stringify(x)}`); if (!ok) bad++; };
const S = (cond, phase, x = {}) => ({ profile: {}, rehab: { active: { cond, phase, ...x } } });
const out = (c, ph, x) => TG.rehabLiftsOut(S(c, ph, x), COND[c], LIB);
const heavy = [['squat', 4, '5', 180], ['deadlift', 3, '3', 180], ['bulgarian', 3, '8/side', 90], ['sidePlank', 2, '30 s', 60]];
const day = (c, ph, x) => { const o = out(c, ph, x); return P.personalDay(heavy, LIB, { have: ['barbell', 'dumbbells', 'bench', 'machines', 'cables', 'kettlebell', 'pullup'], pain: TG.painAreas(S(c, ph, x), { rehabArea: COND[c].area }), avoid: o, must: o }).items.map(i => i[0]); };
for (const c of ['lbp', 'sciatica', 'stenosis']) {
  const last = COND[c].phases.length - 1, d = day(c, 0);
  check(`${c}, phase 1: no loaded squat, lunge or hinge in the day`, d.length > 0 && !d.some(id => out(c, 0).includes(id)) && !d.includes('squat') && !d.includes('bulgarian') && !d.includes('deadlift'), d);
  check(`${c}, phase 1: a squat is not swapped for a jump`, !d.some(id => LIB[id].kind === 'plyo' || /jump/i.test(LIB[id].name)), d);
  check(`${c}, phase 2: goblet squat allowed, barbell squat not`, !out(c, 1).includes('gobletSquat') && out(c, 1).includes('squat') && out(c, 1).includes('rdl') && out(c, 1).includes('bulgarian'));
  check(`${c}, last phase: the barbell squat is back`, !out(c, last).length && day(c, last).includes('squat'));
}
check('a missing phase counts as the first', out('lbp', undefined).includes('squat'));
check('bodyweight work and rehab moves stay', !out('lbp', 0).some(id => LIB[id].rehab || (/^Bodyweight$/.test(LIB[id].equipment) && LIB[id].kind !== 'plyo' && !/\b(jump|bound|hop)/i.test(LIB[id].name))));
const ph = out('lbp', 2, { physioAdvised: true });
check('"see a physio first" open: no weights for the legs, in any phase', ['squat', 'legPress', 'hipThrust', 'legExtension', 'rdl', 'calfRaise'].every(id => ph.includes(id)) && !ph.includes('bench'), ph.slice(0, 5));
check('…and cleared once a clinician has assessed them', !out('lbp', 2, { physioAdvised: true, diagnosed: true }).length);
check('…and it says why', /physio first/.test(TG.rehabAdjust(S('lbp', 0, { physioAdvised: true })).note));
check('a shoulder programme changes no leg lift', !out('rotatorCuff' in COND ? 'rotatorCuff' : Object.values(COND).find(c => c.area === 'Shoulder').id, 0, { physioAdvised: true }).length);
{ // 31 Dec 2026: day one of an ACL programme got a Spanish squat hold on top of its own rehab session.
  const kit = ['barbell', 'dumbbells', 'bench', 'machines', 'cable', 'bands', 'pullup'], bench = [['benchPress', 4, '8', 120], ['cableRow', 3, '10', 90]];
  const go = covered => P.personalDay(bench, LIB, { have: kit, pain: ['knee'], covered }).items.map(i => i[0]);
  check('a sore knee with no programme: the general easy moves are added', go([]).some(id => LIB[id].rehab), go([]));
  check('a knee on a rehab programme: none are added, and the lifts stay', JSON.stringify(go(['knee'])) === JSON.stringify(['benchPress', 'cableRow']), go(['knee']));
  const src = readFileSync('js/app.js', 'utf8');
  check('every gym day in the app passes the area on rehab', (src.match(/personal\.personalDay\(/g) || []).length === (src.match(/covered: rehabCovered\(\)/g) || []).length); }
{ const { nameInLine } = await import('../js/name-line.js');
  check('a name inside a sentence keeps its capitals', nameInLine('ACL injury without surgery') === 'ACL injury without surgery' && nameInLine('Lower back pain') === 'lower back pain' && nameInLine('Outer knee pain when running (ITB syndrome)') === 'outer knee pain when running (ITB syndrome)');
  check('the morning answer redraws Training and Home', /#saveMorning'\)\.onclick[\s\S]{0,900}renderRehab\(\); renderToday\(\)/.test(readFileSync('js/app.js', 'utf8'))); }
check('no rehab programme: nothing left out', !TG.rehabLiftsOut({ profile: {} }, null, LIB).length);
const app = readFileSync('js/app.js', 'utf8');
check('the app adds these to what every session must leave out', /const condAvoid = \(\) => \(condNow\(\), \[\.\.\.condMemo\.avoid, \.\.\.rehabOutNow\(\)\]\);/.test(app));
check('the hybrid list and the hybrid workout use one fitting', /fitGym: raw => hybridFit\(raw\)\.items/.test(app) && /const x = hybridFit\(hyGym\.items\)/.test(app));
// Independent check, 30 Dec 2026.
for (const id of ['lateralLunge', ...(LIB.gRackPull ? ['gRackPull'] : []) /* off until QK reviews its guide */, 'hyroxSledPush', 'hyroxSledPull', 'kbSwing', 'thruster']) check(`${id} is left out in phases 1 and 2 and before the physio visit`, [0, 1].every(n => out('lbp', n).includes(id)) && ph.includes(id));
const o0 = out('lbp', 0), inClass = C.CLASSES.flatMap(c => C.timeline(c, { out: o0, quiet: true, pain: ['back'] }).segs.map(s => C.MOVES[s.move]).filter(Boolean));
check('no class gives a left-out lift or a jump', inClass.length > 50 && !inClass.some(m => o0.includes(m.lib) || m.jump));
check('classes are unchanged without a rehab programme', C.CLASSES.every(c => JSON.stringify(C.timeline(c)) === JSON.stringify(C.timeline(c, { out: [] }))));
check('next month is written without the rehab phase\'s list', /nextBlock\(wk,[^\n]*avoid: avoidPlan\(\)/.test(app) && !/const avoidPlan = [^\n]*(rehabOutNow|condAvoid)/.test(app));
check('undoing a cardio set also takes the day out', /cdundo\)\); unlogProgramDay\(\);/.test(app));
const T = Date.now(), WK = 7 * 864e5, two = ex => [{ ex, kg: 40, reps: 8, at: T - 5 * WK }, { ex, kg: 42, reps: 8, at: T - WK }];
check('weak points: no data is "not enough", three lifts over six weeks is enough', !P.weakBasis([]) && !P.weakBasis(two('squat')) && P.weakBasis([...two('squat'), ...two('bench'), ...two('row')]));
process.exit(bad ? 1 : 0);
