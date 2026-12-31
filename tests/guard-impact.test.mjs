// Jumps, sprawls and swings for the people they do not suit (user test, 30 Dec 2026): a 70-year-old with high blood
// pressure kept jump squats and burpees; in pregnancy a burpee was swapped for a sprawl and kettlebell swings stayed;
// after a birth mountain climbers stayed. Run: node tests/guard-impact.test.mjs
import { readFileSync } from 'node:fs';
import * as TG from '../js/train-guard.js';
import { easyOnly } from '../js/run-guard.js';
import * as P from '../js/personal.js';
import * as C from '../js/classes.js';
import { PROGRAMS } from '../js/programs.js';
import { LIB } from '../js/library.js';
let fail = 0, n = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, extra); } };
const HAVE = ['barbell', 'dumbbells', 'machines', 'bench', 'pullup', 'bands', 'cable', 'kettlebell', 'cardio'];
const all = Object.values(LIB), ids = re => all.filter(x => re.test(x.name) && !x.rehab).map(x => x.id);
const JUMPS = ids(/burpee|jump squat|box jump|tuck jump|\bbounds?\b/i), SPRAWL = ids(/sprawl/i), SWING = ids(/(kettlebell|vertical).*swing/i), CLIMB = ids(/mountain climber/i), LEGSWING = ids(/leg swings|pendulum/i);
check('the library has the moves this test is about', [JUMPS, SPRAWL, SWING, CLIMB].every(a => a.length), JSON.stringify([JUMPS, SPRAWL, SWING, CLIMB]));
const out = S => new Set(TG.conditionGuards(S, { now: Date.parse('2026-12-30') }).avoid(LIB)), has = (s, a) => a.every(i => s.has(i)), none = (s, a) => a.every(i => !s.has(i));
const well = out({ profile: { age: 35 } }), old = out({ profile: { age: 70 } }), bp = out({ profile: { age: 45, healthFlags: ['bp'] } }), ok = out({ profile: { age: 45, healthFlags: ['bp'], exerciseCleared: true } });
check('35 and well: nothing taken out', well.size === 0, [...well].slice(0, 5).join());
check('64: nothing taken out for age', out({ profile: { age: 64 } }).size === 0);
check('70: no jumps, burpees or sprawls', has(old, [...JUMPS, ...SPRAWL])); check('70: ordinary strength work stays', none(old, ['squat', 'gobletSquat', 'legPress', 'dbRow'].filter(i => LIB[i])));
check('high blood pressure, no clearance: no jumps, burpees or sprawls', has(bp, [...JUMPS, ...SPRAWL])); check('…and back once a doctor has cleared them', none(ok, JUMPS));
const preg = out({ profile: { age: 30, sex: 'f', pregnant: true } });
check('pregnant: no sprawls or kettlebell swings', has(preg, [...SPRAWL, ...SWING]), [...SPRAWL, ...SWING].filter(i => !preg.has(i)).join()); check('pregnant: gentle leg swings are not taken for kettlebell swings', LEGSWING.every(i => !TG.pregnancyOut(LIB[i])), LEGSWING.join());
const day = [['burpee', 3, '10', 60], ['kbSwing', 3, '12', 60], ['gobletSquat', 3, '10', 60]].filter(i => LIB[i[0]]);
const pd = P.personalDay(day, LIB, { have: HAVE, pain: [], avoid: [], must: [...preg] }); check('pregnant: a swap never brings one back', pd.items.every(i => !preg.has(i[0])), pd.items.map(i => i[0]).join());
const birth = out({ profile: { age: 31, sex: 'f', birthSince: { since: 'm3-6', at: 0 }, lifeStageFrom: { cycle: { postpartum: true } } } }); // some months ago; not said is the stricter first-weeks case (tests/birth-weeks.test.mjs)
check('after a birth: no sprawls, mountain climbers, swings or sit-ups', has(birth, [...SPRAWL, ...CLIMB, ...SWING, ...ids(/^sit-?ups?$|^crunch(es)?$|v-?up/i)]), [...SPRAWL, ...CLIMB, ...SWING].filter(i => !birth.has(i)).join());
// Classes, and what stands in for a move that is out.
const WHO = { 'aged 70': { age: 70 }, 'high blood pressure': { age: 45, healthFlags: ['bp'] }, pregnant: { age: 30, sex: 'f', pregnant: true }, 'after a birth': { age: 31, sex: 'f', lifeStageFrom: { cycle: { postpartum: true } } } };
const NEVER = { all: /jump|burpee|skaters|high knees|butt kicks/i, pregnant: /bridge|crunch|russian|flutter|superman|climber|bear crawl|swing/i, 'after a birth': /crunch|russian|climber|bear crawl|swing/i };
const called = t => [...new Set(t.segs.flatMap(s => s.moves ? s.moves.map(m => m[0]) : s.move ? [s.move] : []))];
for (const [who, profile] of Object.entries(WHO)) {
  const g = TG.conditionGuards({ profile }, { now: Date.parse('2026-12-30') }), bad = k => TG.classMoveOut(k, C.MOVES[k], LIB, g);
  const wrong = C.CLASSES.flatMap(c => [[], ['knee'], ['wrist'], ['knee', 'wrist']].flatMap(pain => [[], ['xBodyweightSquat', 'pushUp']].flatMap(o => called(C.timeline(c, { quiet: true, pain, out: o, bad })).map(k => C.MOVES[k].name).filter(m => NEVER.all.test(m) || NEVER[who]?.test(m)))));
  check(`${who}: no class calls a move that is out, sore or in rehab too`, !wrong.length, [...new Set(wrong)].join());
  const days = PROGRAMS.flatMap(p => (p.plan || []).map(d => d.items)), must = g.avoid(LIB), back = days.flatMap(it => P.personalDay(it, LIB, { have: HAVE, must }).items).map(i => i[0]).filter(i => must.includes(i));
  check(`${who}: no programme day keeps or swaps in a move that is out`, !back.length, [...new Set(back)].join());
}
// The stand-in is never harder than the move it replaces.
{ const kits = [HAVE, ['dumbbells'], []], HARD = /interval|sprint|\brun\b|wall balls|sled|thruster|archer|pistol|cossack|mountain climber|leg raise|mid-thigh pull|jump|burpee/i;
  for (const [who, profile] of Object.entries(WHO)) { const must = TG.conditionGuards({ profile }, { now: Date.parse('2026-12-30') }).avoid(LIB);
    const hard = kits.flatMap(have => PROGRAMS.flatMap(p => (p.plan || []).flatMap(d => P.personalDay(d.items, LIB, { have, must }).swaps))).filter(s => s.why === 'condition' && s.to && HARD.test(LIB[s.to].name)).map(s => `${LIB[s.from].name} → ${LIB[s.to].name}`);
    check(`${who}: no hard move stands in for one that is out`, !hard.length, [...new Set(hard)].join('; ')); }
  const birthOut = [...out({ profile: WHO['after a birth'] })], easy = P.personalDay([['runLong', 1, '50 min', 0]], LIB, { have: HAVE, must: birthOut }).items[0];
  check('after a birth: a 50-minute run becomes one easy walk of 20 minutes', easy?.[0] === 'walk' && easy[1] === 1 && easy[2] === '20 min', JSON.stringify(easy)); }
check('no limits: classes are as written', C.CLASSES.every(c => JSON.stringify(C.timeline(c)) === JSON.stringify(C.timeline(c, { bad: k => TG.classMoveOut(k, C.MOVES[k], LIB, TG.conditionGuards({ profile: { age: 35 } })) }))));
// Independent check, 30 Dec 2026: names the first lists missed.
{ const DR = ['accelSprint', 'cutDrill', 'turn505', 'courtBursts', 'lateralShuffle', 'ghosting', 'aSkip', 'run_bSkip', 'run_skipHeight', 'run_highKnees', 'run_strides', 'hopDrill', 'cuttingDrill', 'heelFlicks'];
  for (const [who, profile] of Object.entries(WHO)) { const o = out({ profile }); check(`${who}: sprint starts, cuts, skips and hops are out`, has(o, DR), DR.filter(i => !o.has(i)).join()); }
  check('70 and high blood pressure: chin tucks and easy runs stay', none(old, ['chinTuck', 'deepNeckFlexHold', 'runEasy', 'walk']) && none(bp, ['chinTuck', 'runEasy']));
  check('after a birth: lying leg raise and flutter kicks are out, dead bug and quad set stay', has(birth, ['legRaise', 'flutterKicks']) && none(birth, ['deadBug', 'quadSet', 'straightLegRaise']));
  check('pregnant: mat Pilates is out', all.filter(x => x.kind === 'pilates').every(x => preg.has(x.id)));
  const G = profile => TG.conditionGuards({ profile }); check('70: running stays easy until cleared; 35 and a cleared 70 do not change', easyOnly(G({ age: 70 })) && !easyOnly(G({ age: 35 })) && !easyOnly(G({ age: 70, exerciseCleared: true })));
  const D = new Set(['accelSprint', 'cutDrill', 'lateralShuffle', 'ghosting', 'flySprint', 'decelDrill']), odd = PROGRAMS.flatMap(p => (p.plan || []).flatMap(d => [[], ['dumbbells'], ['bands']].flatMap(have => P.personalDay(d.items, LIB, { have }).swaps))).filter(s => D.has(s.to) && !D.has(s.from));
  check('nobody: a calf raise or hip move is never swapped for a sprint drill', !odd.length, JSON.stringify(odd.slice(0, 3))); }
// Hard intervals, tempo, thrusters and wall balls (30 Dec 2026).
{ const HARDW = ['runIntervals', 'runTempo', 'bikeIntervals', 'cond4x4', 'cond3030', 'cond1515', 'fightRounds', 'boxRounds', 'thruster', 'hyroxWallBalls'], EASY = ['walk', 'hyroxRow', 'yBicyclingStationary', 'gobletSquat'];
  check('the library still has the hard work this test is about', [...HARDW, ...EASY].every(i => LIB[i]), [...HARDW, ...EASY].filter(i => !LIB[i]).join());
  check('pregnant: hard intervals, tempo, thrusters and wall balls are out; easy running, walking, bike and rower stay', has(preg, HARDW) && none(preg, [...EASY, 'runEasy']), HARDW.filter(i => !preg.has(i)).join());
  check('after a birth: the same is out, and the walk, bike and rower stay', has(birth, HARDW) && none(birth, EASY), HARDW.filter(i => !birth.has(i)).join());
  for (const [who, o] of [['pregnant', preg], ['after a birth', birth]]) for (const have of [HAVE, ['barbell'], ['dumbbells'], ['none']]) for (const id of ['hyroxWallBalls', 'thruster']) {
    const r = P.personalDay([[id, 4, '20', 60]], LIB, { have, must: [...o] }).items[0], eq = r && LIB[r[0]].equipment; check(`${who}, ${have[0]}: ${id} becomes an unloaded move`, !!r && !/barbell|dumbbell|machine|cable|kettlebell/i.test(eq || ''), JSON.stringify([r, eq])); }
  check('35 and well, 70, and high blood pressure keep their interval runs and thrusters', [well, old, bp].every(o => none(o, ['runIntervals', 'cond4x4', 'thruster']))); }
// A hybrid week hides the gym card, and with it went "Check with your doctor or physio first".
{ const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8'), rule = css.split('\n').find(l => l.startsWith('#train[data-kind="hybrid"] :is(')) || '';
  check('hybrid week: the hold and the unchecked-injury card are never hidden', rule.includes('#nextCard:not([data-kind="hold"], [data-kind="pain-check"])'), rule); }
console.log(fail ? `${fail} of ${n} FAILED` : `guard-impact: ${n} checks passed`); process.exit(fail ? 1 : 0);
