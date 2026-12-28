// Training guards (js/train-guard.js): one beginner answer, sore areas from Profile + sign-up + rehab, rehab's effect on
// the gym session, condition guards and their review register. Run: node tests/train-guard.test.mjs
import * as TG from '../js/train-guard.js';
import * as P from '../js/personal.js';
import { LIB } from '../js/library.js';
import { AREAS, CONDITIONS as REHAB } from '../js/rehab.js';
import { recommend } from '../js/programs.js';
import { CONDITIONS } from '../js/health-profile.js';
let fail = 0, n = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, extra); } };
const HAVE = ['barbell', 'dumbbells', 'machines', 'bench', 'pullup', 'bands', 'cable', 'kettlebell', 'cardio'];

/* 1. beginner */
check('sign-up "starting" is a beginner', TG.isBeginner({ trainingAge: 'starting' }) && TG.isBeginner({ profile: { trainingAge: 'Starting' } }));
check('Profile "new" is a beginner', TG.isBeginner({ experience: 'new' }));
check('an explicit Profile answer wins over sign-up', !TG.isBeginner({ experience: 'some', trainingAge: 'starting' }));
check('regular, returning and unanswered are not', !TG.isBeginner({ trainingAge: 'regular' }) && !TG.isBeginner({ trainingAge: 'returning' }) && !TG.isBeginner({}) && !TG.isBeginner(null));
check('cautious first month honours the sign-up answer', P.cautious({ trainingAge: 'starting' }) && !P.cautious({ trainingAge: 'regular', age: 30 }));

/* 2. sign-up labels → builder keys, for every rehab area */
for (const a of AREAS) check(`area "${a}" maps to builder keys (General maps to none)`, a === 'General' ? TG.areaKeys(a).length === 0 : TG.areaKeys(a).length > 0 && TG.areaKeys(a).every(k => P.PAIN[k]), JSON.stringify(TG.areaKeys(a)));
check('lower-case keys and lists are accepted too', TG.areaKeys('knee').join() === 'knee' && TG.areaKeys(['Knee', 'back']).join() === 'knee,back' && TG.areaKeys(null).length === 0);
check('sign-up limit is applied after sign-up', TG.painAreas({ profile: { limitation: { area: 'Lower back', at: 1 } } }).join() === 'back');
check('…in the journey helper\'s copied form too', TG.painAreas({ profile: { limitation: 'knee', pain: ['knee'] } }).join() === 'knee');
check('"none" at sign-up adds nothing', TG.painAreas({ profile: { limitation: { area: 'Knee' }, limitationNone: true } }).length === 0);
check('Profile sore areas are kept', TG.painAreas({ profile: { pain: ['shoulder'] } }).join() === 'shoulder');
const rec = recommend({ goal: 'muscle', equipment: 'gym', injuries: ['Knee'] }, { lib: LIB }), recKey = recommend({ goal: 'muscle', equipment: 'gym', injuries: ['knee'] }, { lib: LIB }), recNone = recommend({ goal: 'muscle', equipment: 'gym' }, { lib: LIB });
check('recommend(): the sign-up label gives the same answer as the builder key', JSON.stringify(rec) === JSON.stringify(recKey));
check('recommend(): and that answer differs from no injury at all (the label is no longer dropped)', JSON.stringify(rec) !== JSON.stringify(recNone));

/* 3. an active rehab programme changes the gym session: every condition's area */
const DAY = [['squat', 4, '5', 180], ['legPress', 3, '10', 90], ['lunge', 3, '10', 90], ['rdl', 3, '8', 90], ['calfRaise', 3, '12', 60], ['press', 3, '8', 90], ['bench', 3, '8', 120], ['deadlift', 3, '5', 180], ['pushUp', 3, '12', 60], ['closeGrip', 3, '8', 90], ['shrug', 3, '12', 60], ['runEasy', 1, '20 min', 0], ['boxJump', 3, '5', 60], ['crunch', 3, '15', 45]].filter(i => LIB[i[0]]);
check('the test day has the lifts it needs', DAY.length >= 11, DAY.map(i => i[0]).join());
const byArea = {};
for (const c of REHAB) {
  const S = { profile: {}, rehab: { active: { cond: c.id, checkins: [] } } }, areas = TG.painAreas(S, { rehabArea: c.area });
  if (c.area === 'General') { check(`rehab ${c.id} (General): no area swap`, areas.length === 0); continue; }
  const pd = P.personalDay(DAY, LIB, { have: HAVE, pain: areas });
  (byArea[c.area] ||= []).push(c.id);
  check(`rehab ${c.id} (${c.area}): at least one exercise is swapped or left out`, pd.swaps.length > 0, areas.join());
  check(`rehab ${c.id}: nothing left in the session loads the area`, pd.items.filter(it => !/^Rehab/.test(it[4] || '')).every(it => !P.hurts(LIB, it[0], areas)), pd.items.map(i => i[0]).join());
}
check('every rehab area except General was exercised', AREAS.filter(a => a !== 'General').every(a => byArea[a]?.length), Object.keys(byArea).join());
const kneeDay = P.personalDay(DAY, LIB, { have: HAVE, pain: ['knee'] }), kneeGone = kneeDay.swaps.map(s => s.from);
check('a sore knee changes squats, the leg press and running', ['squat', 'legPress', 'runEasy'].filter(id => LIB[id]).every(id => kneeGone.includes(id)), kneeGone.join());
check('a sore knee is given hip-led work, not another knee-led move', kneeDay.swaps.filter(s => s.to && (LIB[s.from].kind || 'gym') === 'gym').every(s => !['squat', 'lunge', 'kneeExt'].includes(LIB[s.to].pattern)), JSON.stringify(kneeDay.swaps));
for (const k of Object.keys(P.PAIN)) { const a = P.PAIN[k]; check(`sore area ${k}: every listed exercise exists`, [...a.avoidIds, ...a.rehab, ...(a.alt || []), ...(a.prefer || [])].every(id => LIB[id])); check(`sore area ${k}: its own gentle moves are not blocked by it`, [...a.rehab, ...(a.alt || [])].every(id => !P.hurts(LIB, id, [k]))); }
check('seven new areas exist', ['ankle', 'shin', 'calf', 'hamstring', 'groin', 'neck'].every(k => P.PAIN[k]) && Object.keys(P.PAIN).length === 12);

const act = (o = {}) => ({ profile: {}, rehab: { active: { cond: 'pfp', checkins: [], ...o } } });
check('no programme: nothing', TG.rehabAdjust({ profile: {} }) === null);
check('active programme: no added sets, not lighter', (r => r.noAdd && r.load === 1 && !r.hold)(TG.rehabAdjust(act(), { light: 'green' })));
check('red pain light: lighter, one set fewer, no added sets', (r => r.load < 1 && r.setDelta === -1 && r.noAdd && !r.hold)(TG.rehabAdjust(act(), { light: 'red' })));
check('paused programme: hold', TG.rehabAdjust(act({ paused: { where: 'Session stopped' } })).hold === true);
check('open warning sign: hold, even with no programme', TG.rehabAdjust({ profile: {} }, { warning: true }).hold === true);
check('combine: rehab blocks an added set from learning', P.combine({ load: 1, setDelta: 1 }, TG.rehabAdjust(act())).setDelta === 0);
check('combine: a hold from rehab wins', P.combine({ load: 1, setDelta: 1 }, TG.rehabAdjust(act({ paused: {} }))).hold === true);
check('combine: without rehab the added set stands (unchanged behaviour)', P.combine({ load: 1, setDelta: 1 }).setDelta === 1);
check('a hold leaves only rehab and mobility', P.readyItems([['squat', 3, '5'], ['chinTuck', 2, '10', 45, 'Rehab: easy']], { hold: true }, LIB).length === 1);

/* 4. condition guards */
const g = (profile, extra = {}) => TG.conditionGuards({ profile, ...extra });
check('nothing declared: nothing changes', (x => !x.active.length && !x.info.length && !x.minReps && !x.noMax && x.avoid(LIB).length === 0)(g({})));
const bp = g({ healthFlags: ['bp'] });
check('blood pressure: 8-rep floor, no max test, no added sets, breath line', bp.minReps === 8 && bp.noMax && bp.noAdd && /hold your breath/.test(bp.notes.join(' ')));
check('heart condition and the older "heart" tick do the same', g({ healthFlags: ['cardiac'] }).minReps === 8 && g({ health: { bpMeds: true } }).minReps === 8 && TG.conditionGuards({ profile: {}, food: { supp: { flags: ['heart'] } } }).minReps === 8);
check('a recorded clearance lifts the blood-pressure guard only', g({ healthFlags: ['bp', 'exerciseCleared'] }).minReps === 0 && g({ healthFlags: ['bp'], exerciseCleared: true }).minReps === 0);
check('sets under 8 reps on loaded lifts become 8-12; others are untouched', (it => it[0][2] === '8-12' && it[1][2] === '10' && it[2][2] === '5')(TG.moderateItems([['squat', 4, '5', 180], ['legPress', 3, '10', 90], ['pushUp', 3, '5', 60]], LIB, bp)));
check('no guard: items untouched', TG.moderateItems([['squat', 4, '5', 180]], LIB, g({}))[0][2] === '5');
const dm = g({ healthFlags: ['diabetes'], meds: 'insulin' });
check('diabetes with medicine: hypo line, no session change', dm.active.includes('diabetes.hypo-aware') && /fast sugar/.test(dm.notes.join(' ')) && dm.minReps === 0 && !dm.noMax);
check('diabetes alone (no medicine declared): no hypo line', !g({ healthFlags: ['diabetes'] }).active.includes('diabetes.hypo-aware'));
check('insulin or sulfonylurea id alone triggers it', g({ healthFlags: ['insulin'] }).active.length === 1 && g({ healthFlags: ['sulfonylurea'] }).active.length === 1);
const preg = g({ pregnant: true }), pav = preg.avoid(LIB);
check('pregnancy: supine bench, crunches, jumps and Olympic lifts are out', ['bench', 'crunch', 'jumpSquat', 'yPowerClean', 'burpee'].filter(id => LIB[id]).every(id => pav.includes(id)), pav.length);
check('pregnancy: side-lying, seated and standing work stays', ['sideLyingAbd', 'seatedLegCurl', 'press', 'gobletSquat', 'latPulldown'].filter(id => LIB[id]).every(id => !pav.includes(id)));
check('pregnancy: no max test, moderate reps, no added sets', preg.noMax && preg.minReps === 8 && preg.noAdd);
check('pregnancy via the health question chip', g({ healthFlags: ['pregnant'] }).active.includes('pregnancy.safer'));
const pp = g({ lifeStageFrom: { cycle: { postpartum: true } } });
// 23 Dec 2026 (female brief, deliberate change, docs/clinical-review/life-stage.md LS-PP-1@2): the general "a doctor has
// cleared me to exercise" no longer lifts the after-birth rule. Before, this line asserted that it did. Running and
// impact now come back only with her approval statement for this recovery plus a clear readiness check (LS-PP-2,
// tested in tests/female-acceptance.test.mjs test 3). The change only ever blocks more.
check('postpartum: no jumping, no max, and a general exercise clearance does not lift it', pp.active.includes('postpartum.safer') && pp.avoid(LIB).includes('jumpSquat') && pp.noMax && g({ lifeStageFrom: { cycle: { postpartum: true } }, exerciseCleared: true }).active.includes('postpartum.safer') && g({ lifeStageFrom: { cycle: { postpartum: true } }, exerciseCleared: true }).noMax);
const os = g({ healthFlags: ['osteoporosis'] }), oav = os.avoid(LIB);
check('osteoporosis: sit-ups, crunches and twists are out; squats stay', ['crunch', 'situp', 'russianTwist'].filter(id => LIB[id]).every(id => oav.includes(id)) && !oav.includes('squat') && os.noMax);
check('the bone-health rehab programme counts as the same', TG.conditionGuards({ profile: {}, rehab: { active: { cond: 'boneHealth' } } }).active.includes('osteoporosis.no-flexion'));
const tj = g({ healthFlags: ['jointReplacement'] });
check('joint replacement: no jumping or running', tj.avoid(LIB).includes('runEasy') && tj.avoid(LIB).includes('jumpSquat') && TG.conditionGuards({ profile: {}, rehab: { active: { cond: 'postTKR' } } }).active.includes('joint-replacement.low-impact'));
check('asthma: one line, no session change', (x => x.notes.length === 1 && /reliever/.test(x.notes[0]) && !x.minReps && !x.noMax)(g({ healthFlags: ['asthma'] })));
check('65 and over: no all-out tests', g({ age: 66 }).noMax && !g({ age: 64 }).noMax);
check('16 and 17: no adult bands', g({ age: 16 }).noAdultBands && g({ age: 17 }).noAdultBands && !g({ age: 18 }).noAdultBands);
check('max test: blocked with a reason, allowed otherwise', !TG.maxTestAllowed({ profile: { healthFlags: ['bp'] } }).ok && TG.maxTestAllowed({ profile: {} }).ok && !TG.maxTestAllowed({ profile: {}, rehab: { active: { paused: {} } } }).ok);

/* 5. the two tiers and the register */
check('no rule has a reviewer recorded by the app', Object.values(TG.RULE_REVIEW).every(r => r.status === 'not-reviewed' && r.by === null && r.reg === null) && TG.GUARDS.every(x => !TG.ruleApproved(x.id)));
check('prescriptive rules show only as general information with "ask"', (x => x.info.includes('bp.aerobic-dose') && x.infoNotes.every(l => /^General information:/.test(l) && /Ask your/.test(l)))(bp));
check('a prescriptive rule changes nothing in the session', (x => x.info.length > 0 && !x.active.length && !x.minReps && x.avoid(LIB).length === 0)(g({ healthFlags: ['arthritis'] })));
check('every guard has an id, a tier, a rule, a member line and a source', TG.GUARDS.every(x => x.id && ['safer', 'prescriptive'].includes(x.tier) && x.rule && x.say && x.source && ['abstract', 'full-text', 'J'].includes(x.evidence)));
check('every source carries a PMID', Object.values(TG.SOURCES).every(s => /PMID \d{6,8}/.test(s)));
const BANNED = /\b(accurate|validated|diagnose|treats?|cure|unlock|elevate|revolutionise|game-changer|risk)\b/i;
check('member lines use none of the banned words, and never "risk"', TG.GUARDS.every(x => !BANNED.test(x.say)), TG.GUARDS.filter(x => BANNED.test(x.say)).map(x => x.id).join());
check('new condition ids are registered in the shared health profile', ['osteoporosis', 'jointReplacement', 'arthritis', 'insulin', 'sulfonylurea', 'exerciseCleared'].every(id => CONDITIONS.some(c => c.id === id)));
check('the register lists every guard', TG.guardRegister().length === TG.GUARDS.length);
console.log(fail ? `${fail} of ${n} FAILED` : `train-guard: all ${n} pass`); process.exit(fail ? 1 : 0);
