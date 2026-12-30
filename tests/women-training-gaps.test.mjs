// Training and rehab after a birth, in pregnancy and with menopause bone limits (29 Dec 2026). Made-up women only.
// Run: TZ=Asia/Dubai node tests/women-training-gaps.test.mjs
import * as TG from '../js/train-guard.js';
import * as L from '../js/library.js';
import * as R from '../js/rehab.js';
import { resolve } from '../js/stage-resolver.js';
import * as LC from '../js/lifestage-card.js';
const LIB = L.LIB || L.default || Object.values(L).find(v => v && v.squat);
let n = 0, fails = 0; const ok = (name, c, got) => { n++; if (!c) { fails++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const from = (...x) => ({ profile: { sex: 'female', age: 32, lifeStageFrom: Object.assign({}, ...x) } });
const g = S => TG.conditionGuards(S), av = S => new Set(g(S).avoid(LIB));
const both = from({ health: { pregnant: true } }, { cycle: { postpartum: true } }), preg = from({ health: { pregnant: true } }), birth = from({ health: { postpartum: true } }), none = from();
ok('birth said in one place, pregnant in another: no running until she answers', g(both).noRun && av(both).has('runEasy'), g(both).noRun);
ok('…and pregnancy limits stay too', av(both).has('gluteBridge') && av(both).has('jumpSquat'));
ok('…the page answers the same as the resolver', resolve(both).restrictions.noRun === true && resolve(preg).restrictions.noRun === g(preg).noRun && resolve(birth).restrictions.noRun === g(birth).noRun);
ok('pregnancy alone is still not a running ban', !g(preg).noRun && !av(preg).has('runEasy'));
const oly = Object.values(LIB).filter(x => x.kind === 'olympic'); ok('there are Olympic lifts to test', oly.length > 0);
for (const x of oly) { const loaded = !['Bodyweight', 'No equipment', 'Band'].includes(x.equipment); ok(`after a birth, heavy ${x.name} gets the same limit as other lifts`, TG.moderateItems([[x.id, 5, '2', 180]], LIB, g(birth))[0][2] === (loaded ? '8-12' : '2')); }
ok('nobody else is touched', TG.moderateItems([[oly[0].id, 5, '2', 180]], LIB, g(none))[0][2] === '2');
for (const id of ['bridgeLongLever', 'hamIso', 'mcgillCurlUp', 'pronePressUp', 'kneeRolls', 'kneeToChest', 'gluteBridge', 'deadBug']) ok(`pregnant: ${LIB[id].name} is out`, av(preg).has(id));
for (const id of ['birdDog', 'sideLyingAbd', 'clamshell', 'sitToStand', 'cableRow', 'dbRow', 'latPulldown', 'pallofBand', 'wallPushUp', 'splitSquatSupported', 'pelvicFloorActivation', 'catCamel', 'gobletSquat', 'walk', 'bandSeatedRow', 'sidePlankKnee', 'legPress']) ok(`pregnant: ${LIB[id].name} stays`, !av(preg).has(id));
// Rehab: every phase of every programme, the rows the app keeps in pregnancy.
let empty = 0; for (const c of Array.isArray(R.CONDITIONS) ? R.CONDITIONS : Object.values(R.CONDITIONS)) c.phases.forEach((p, i) => { const left = R.phaseExercises(c, i, { noImpact: true }).filter(([id]) => !TG.pregnancyOut(LIB[id])); if (!left.length) { empty++; console.log('  note: nothing left in pregnancy for', c.id, 'phase', i + 1); } ok(`rehab ${c.id} ${i + 1}: nothing on the back`, !left.some(([id]) => av(preg).has(id))); });
console.log('phases with nothing left:', empty);
// Menopause: "Has a doctor given you bone or joint limits?"
const now = Date.parse('2026-12-29T08:00:00Z');
const meno = v => { const S = from(); LC.saveCard?.(S, ['menopause'], now); S.profile.lifeCard = { ...(S.profile.lifeCard || {}), v: S.profile.lifeCard?.v || 1, at: now, consent: { plan: true }, stages: { menopause: true }, detail: { midlife: { boneLimits: v } } }; return S; };
ok('yes: her care team\'s limits come first', g(meno('yes')).active.includes('stage.care-limit') && g(meno('yes')).noMax && av(meno('yes')).has('runEasy') && resolve(meno('yes')).restrictions.careLimit, g(meno('yes')).active);
ok('not sure: no sit-ups or all-out tests, the rest stays', g(meno('unsure')).noMax && !g(meno('unsure')).active.includes('stage.care-limit') && !av(meno('unsure')).has('runEasy') && av(meno('unsure')).size > 0 && g(meno('unsure')).notes.includes(TG.JOINT_SAY), g(meno('unsure')));
ok('no: nothing changes', !g(meno('no')).noMax && av(meno('no')).size === 0);
ok('not low bone density in words she never said', !g(meno('unsure')).notes.some(x => /bone density/.test(x)));
console.log(`women-training-gaps: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
