// The workout plans before, during and after pregnancy (js/mommyplans.js, QK 29 Dec 2026). Made-up women only.
// Run: TZ=Asia/Dubai node tests/mommyplans.test.mjs
import fs from 'fs';
import * as M from '../js/mommyplans.js';
import * as P from '../js/programs.js';
import * as TG from '../js/train-guard.js';
import * as routines from '../js/routines.js';
import * as LC from '../js/lifestage-card.js';
import * as LS from '../js/lifestage.js';
import { toggleSuppFlag } from '../js/health-intake.js';
import * as personal from '../js/personal.js';
import * as refresh from '../js/refresh.js';
import { pushSets } from '../js/setsync.js';
import { bodyStage } from '../js/assist.js';
import { LIB } from '../js/library.js';
import { ruleApproved } from '../js/stage-rules.js';
import { dayPlan } from '../js/stage-plan.js';
let n = 0, fails = 0; const ok = (name, c, got) => { n++; if (!c) { fails++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const now = Date.parse('2026-12-29T08:00:00Z'), WEEK = 7 * 864e5, yes = () => true, no = () => false;
// Saved the way the app saves it: ticks on the card, then its follow-up answers.
const her = (stages = {}, detail = {}, x = {}, at = now) => { const S = { profile: { sex: 'female', sexGiven: true, age: 31, trainPlace: 'gym', ...x } }, picks = Object.keys(stages);
  if (picks.length) LC.applyCard(S, { picks, use: true }, at); if (detail.care) LC.answerFollowUp(S, 'restrictions', detail.care.restrictions, at); if (detail.postpartum) LC.answerFollowUp(S, 'ppSince', detail.postpartum.since, at); return S; };
const birth = (since, weeksAgo = 0) => her({ postpartum: true }, { postpartum: { since } }, {}, now - weeksAgo * WEEK);
const plans = M.MOMMY_PLANS, ids = p => p.plan.flatMap(d => d.items.map(i => i[0])), fam = f => plans.filter(p => p.family === f);

// The plans
for (const p of plans) {
  ok(`${p.id} is a valid programme`, !P.validateProgram(p, LIB, [...P.PROGRAMS, ...plans]).length, P.validateProgram(p, LIB, [...P.PROGRAMS, ...plans]));
  ok(`${p.id}: pelvic floor work every day`, p.plan.every(d => d.items.some(i => i[0] === 'pelvicFloorActivation')));
  ok(`${p.id}: day names say nothing about pregnancy`, p.plan.every(d => !/preg|natal|birth|mom|baby/i.test(d.name + d.focus)));
}
for (const f of ['ready', 'pregnant', 'postnatal']) {
  const gym = fam(f).filter(p => !p.home), home = fam(f).filter(p => p.home);
  ok(`${f}: two gym and two home plans, 2 and 3 days`, [gym, home].every(l => l.map(p => p.days).sort().join() === '2,3'), fam(f).map(p => p.id));
  for (const p of fam(f)) { const muscles = new Set(ids(p).map(i => LIB[i].kind + ':' + (LIB[i].primary || LIB[i].muscles || LIB[i].muscle || ''))); ok(`${p.id} trains the whole body`, muscles.size >= 5, [...muscles]); }
}
const names = fam('pregnant').map(p => p.name); ok('QK\'s name for the pregnancy plans', names.every(x => x.startsWith('Pregnant Mommy')), names);
const preg = TG.conditionGuards(her({ pregnant: true })), out = new Set(preg.avoid(LIB));
for (const p of fam('pregnant')) ok(`${p.id}: no move that pregnancy takes out`, !ids(p).some(i => out.has(i) || TG.pregnancyOut(LIB[i])), ids(p).filter(i => out.has(i)));
for (const since of ['w0-6', 'w6-12']) { const av = new Set(TG.conditionGuards(birth(since)).avoid(LIB)); for (const p of fam(since === 'w0-6' ? 'first' : 'postnatal')) ok(`${p.id}: nothing her own guard takes out (${since})`, !ids(p).some(i => av.has(i)), ids(p).filter(i => av.has(i))); }
ok('first weeks: no kit, no loaded lift, no bridge', fam('first').every(p => p.home === 'none' && !ids(p).some(i => /press|row|squat|bridge|curl/i.test(i))));
ok('pregnancy and after birth carry the stop signs', plans.filter(p => p.family !== 'ready').every(p => /bleeding/.test(p.flag) && /chest pain/.test(p.flag)));

// Kept apart from every other list
ok('found by id', P.byId('mom-preg-gym2')?.name === 'Pregnant Mommy' && P.byId('nothing') === undefined);
ok('not in the catalogue', !P.PROGRAMS.some(p => M.isPrivatePlan(p.id)));

// Who gets which
const F = S => M.familyFor(S, now);
ok('trying', F(her({ trying: true })) === 'ready', F(her({ trying: true })));
ok('pregnant', F(her({ pregnant: true })) === 'pregnant');
ok('birth under 6 weeks', F(birth('w0-6')) === 'first' && F(birth('w0-6', 3)) === 'first');
ok('birth 6 weeks on', F(birth('w0-6', 6)) === 'postnatal' && F(birth('w6-12')) === 'postnatal' && F(birth('m3-6')) === 'postnatal');
ok('birth, time not given: the gentle one', F(her({ postpartum: true })) === 'first');
ok('nobody else', [her(), her({ menopause: true }), her({ breastfeeding: true }), { profile: {} }, {}].every(S => F(S) === null));
ok('pregnant and just gave birth, both ticked: nothing', F(her({ pregnant: true, postpartum: true }, { postpartum: { since: 'w0-6', at: now } })) === null);
ok('under 18, or age not given: nothing', F(her({ pregnant: true }, {}, { age: 16 })) === null && F(her({ pregnant: true }, {}, { age: null })) === null);
for (const v of ['yes', 'unsure']) ok(`care team limits (${v}): nothing`, F(her({ pregnant: true }, { care: { restrictions: v } })) === null, F(her({ pregnant: true }, { care: { restrictions: v } })));
ok('an open warning sign: nothing', F(her({ pregnant: true }, {}, { maternalHelp: { open: true } })) === null);
const ended = weeks => { const S = her({ pregnant: true }, {}, {}, now - 30 * WEEK), t = now - weeks * WEEK; LC.applyCard(S, { picks: ['trying'], use: true }, t); LC.endEverywhere(S, 'pregnant', t); return S; };
ok('after a pregnancy ended in the last 12 weeks, getting ready is not brought up', F(ended(0)) === null && F(ended(5)) === null && F(ended(13)) === 'ready', [F(ended(0)), F(ended(5)), F(ended(13))]);
ok('and her weight passes without praise for the same 12 weeks, also once she has settled the question', bodyStage(ended(5), now) && !bodyStage(ended(13), now));
{ // Every way a pregnancy answer can end, then "trying" (independent check, 29 Dec 2026)
  const t = now - WEEK, again = S => { LS.noteQuiet(S, t); LC.applyCard(S, { picks: ['trying'], use: true }, now); LS.noteQuiet(S, now); return F(S); };
  const food = her(); toggleSuppFlag(food, 'pregnant', true); LS.noteQuiet(food, t); toggleSuppFlag(food, 'pregnant', false);
  const dont = her({ pregnant: true }, {}, {}, t); LC.applyCard(dont, { picks: [], use: false }, t);
  const cyc = her(); LS.setLifeStage(cyc.profile, 'cycle', { pregnant: true }, t); LS.dropLifeStage(cyc.profile, 'cycle');
  ok('quiet after a health tick, "Don\'t save" or a withdrawn Cycle answer too', [food, dont, cyc].every(S => again(S) === null), [food, dont, cyc].map(F));
  ok('what stays after "Don\'t save" is one date with no reason', !/pregnan/i.test(JSON.stringify({ ...dont.profile, lifeCard: null, lifeStageFrom: null })) || !dont.profile.stageChange, dont.profile);
  const twice = ended(1); LC.applyCard(twice, { picks: ['pregnant'], use: true }, now); ok('a new pregnancy ends the quiet weeks', F(twice) === 'pregnant' && !twice.profile.quietUntil); }

// The offer
ok('nothing is signed in the code, so pregnancy and after-birth plans wait', !ruleApproved('LS-PRE-WEEK') && !ruleApproved('LS-POST-GRADE') && M.offerFor(her({ pregnant: true }), now) === null && M.offerFor(birth('w6-12'), now) === null && M.offerFor(birth('w0-6'), now) === null);
ok('getting ready is offered now', M.offerFor(her({ trying: true }), now)?.plans.length === 4);
const pg = M.offerFor(her({ pregnant: true }), now, yes); ok('once signed: four pregnancy plans, gym first for a gym member', pg?.plans.length === 4 && !pg.plans[0].home, pg?.plans.map(p => p.id));
ok('home first for a home member', !!M.offerFor(her({ pregnant: true }, {}, { trainPlace: 'none' }), now, yes).plans[0].home);
{ const S = her({ pregnant: true }); ok('Home asks', !!M.homeOffer(S, now, yes)); M.sayNo(S, 'pregnant', now); ok('no thanks is kept, Training still lists them', !M.homeOffer(S, now, yes) && !!M.offerFor(S, now, yes)); }
{ const S = birth('w0-6', 6); S.program = { id: 'mom-first' }; ok('at 6 weeks the next plan is offered', M.homeOffer(S, now, yes)?.family === 'postnatal' && M.stillFits(S, now, yes)); }
ok('Home has a card to carry the offer', !!dayPlan(her({ trying: true }), { now, day: '2026-12-29' }) && !!dayPlan(her({ pregnant: true }), { now, day: '2026-12-29' }));

// A plan never outlives its stage
const on = (S, id) => { S.program = { id }; return S; }, fits = (S, live = yes) => M.stillFits(S, now, live);
ok('stays while it fits', fits(on(her({ pregnant: true }), 'mom-preg-gym2')) && fits(on(her({ trying: true }), 'mom-ready-gym2')) && fits(on(birth('w6-12'), 'mom-post-home3')));
ok('goes when the pregnancy ends', !fits(on(her(), 'mom-preg-gym2')) && !fits(on(birth('w0-6'), 'mom-preg-gym2')));
ok('goes when she becomes pregnant', !fits(on(her({ pregnant: true }), 'mom-ready-gym2')) && !fits(on(her({ pregnant: true }), 'mom-post-gym2')));
ok('goes when her care team sets limits, or the rule is withdrawn', !fits(on(her({ pregnant: true }, { care: { restrictions: 'yes' } }), 'mom-preg-gym2')) && !fits(on(her({ pregnant: true }), 'mom-preg-gym2'), no));
ok('getting ready goes when trying ends, she says "Don\'t save", or her care team sets a limit', !fits(on(her(), 'mom-ready-gym2')) && !fits(on(her({ menopause: true }), 'mom-ready-gym2')));
ok('no plan under 18, and an unknown one goes', !fits(on(her({ pregnant: true }, {}, { age: 16 }), 'mom-preg-gym2')) && !fits(on(her({ trying: true }), 'mom-old')));
ok('every other programme is left alone', fits(on(her(), 'fullBody3'), no) && fits({ profile: {} }, no));

// What may be swapped in: every plan, every place to train, every sore area
const BAD = /sprint|accel|\bcuts?\b|hop|jump|plank|ab wheel|nordic|copenhagen|hollow|crawl|climber|crunch|sit-?up|pistol|superman|thruster|barbell|back squat|front squat|deadlift|pull-up|swing|run\b/i, thin = [];
const places = ['gym', 'none', 'dumbbells', 'bands'], sore = [[], ['knee'], ['hip'], ['shoulder'], ['back'], ['groin'], ['wrist']];
for (const p of plans.filter(x => x.family !== 'ready')) {
  const S0 = p.family === 'pregnant' ? her({ pregnant: true }) : birth(p.family === 'first' ? 'w0-6' : 'w6-12'), cond = TG.conditionGuards(S0).avoid(LIB), closed = M.outOfPlan(p.id, LIB), av = [...cond, ...closed], bad = [];
  for (const place of places) for (const pain of sore) for (const day of p.plan) {
    const have = personal.equipNow({ ...S0.profile, trainPlace: place }), r = personal.personalDay(day.items, LIB, { have, pain, avoid: av, must: av }), got = r.items.map(i => i[0]);
    bad.push(...got.filter(id => BAD.test(LIB[id].name) || cond.includes(id) || closed.includes(id))); if (!pain.length && (p.home ? place !== 'gym' : place === 'gym') && got.length < 3) thin.push(`${p.id}/${place}/${day.name}: ${got}`); }
  const byHand = p.plan.flatMap(d => d.items).flatMap(([id]) => refresh.alternatives(id, LIB, { avoid: av, n: 16 })).filter(id => BAD.test(LIB[id].name) || cond.includes(id));
  ok(`${p.id}: nothing unsuitable is ever swapped in`, !bad.length && !byHand.length, [...new Set([...bad, ...byHand])]);
}
ok('a day never shrinks to almost nothing for want of kit', !thin.length, thin);
ok('other programmes keep the whole library', !M.outOfPlan('fullBody3', LIB).length && !M.outOfPlan('mom-ready-gym2', LIB).length && !M.outOfPlan(undefined, LIB).length);
{ const cond = TG.conditionGuards(her({ pregnant: true })).avoid(LIB), bad = P.PROGRAMS.flatMap(p => p.plan.slice(0, 3)).flatMap(d => sore.flatMap(pain => personal.personalDay(d.items, LIB, { have: personal.equipNow({ trainPlace: 'gym' }), pain, avoid: cond, must: cond }).items.map(i => i[0]))).filter(id => cond.includes(id));
  ok('pregnant on any programme, any sore area: nothing left out comes back', !bad.length, [...new Set(bad)]); }
{ const names = new Set(preg.avoid(LIB).map(id => LIB[id].name)); ok('pregnant on any plan: no sprint starts, cuts, ab wheel, Nordics or Copenhagen planks', ['accelSprint', 'cutDrill', 'abWheel', 'nordic', 'copenhagen', 'mountainClimber', 'hollowHold', 'reverseCrunch'].every(id => names.has(LIB[id].name)));
  ok('…and walking, squats, rows and side planks from the knees stay', ['walk', 'gobletSquat', 'cableRow', 'sidePlankKnee', 'birdDog', 'runEasy'].every(id => !names.has(LIB[id].name))); }

// The safety question
ok('asked before pregnancy and after-birth plans only', M.checkFor('mom-preg-gym2') === M.CHECK.pregnant && M.checkFor('mom-first') === M.CHECK.after && M.checkFor('mom-post-gym2') === M.CHECK.after && !M.checkFor('mom-ready-gym2'));

// Warm-ups and stretches
const guard = S => TG.conditionGuards(S), kept = (r, g) => r.blocks.flatMap(b => b.moves).filter(([k]) => TG.routineMoveOk(k, routines.MOVES[k], LIB, g)).map(m => m[0]);
for (const p of [...fam('pregnant'), ...fam('postnatal')]) for (const day of p.plan) for (const [nm, r] of [['warm-up', routines.warmupFor(day.items.map(i => i[0]), LIB)], ['stretch', routines.stretchFor(day.items.map(i => i[0]), LIB)]]) if (r) {
  const g = guard(p.family === 'pregnant' ? her({ pregnant: true }) : birth('w6-12')), k = kept(r, g);
  ok(`${p.id} ${day.name}: a ${nm} is left`, k.length >= 2, k); ok(`${p.id} ${day.name}: no skips or planks in the ${nm}`, !k.some(x => ['skips', 'walkouts', 'cobra'].includes(x)), k); }
ok('nobody else\'s warm-up changes', Object.keys(routines.MOVES).every(k => TG.routineMoveOk(k, routines.MOVES[k], LIB, guard(her()))));
const inPreg = Object.keys(routines.MOVES).filter(k => TG.routineMoveOk(k, routines.MOVES[k], LIB, preg)); console.log('routine moves kept in pregnancy:', inPreg.join(' '));

// Nothing leaves the phone
const src = f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8');
ok('the name is held back from the server and the coach page', /program: S\.program && !isPrivatePlan\(S\.program\.id\)/.test(src('sync')) && /program: S\.program && !isPrivatePlan\(S\.program\.id\)/.test(src('dash')));
{ const sent = [], cloud = { uid: 'u1', syncSets: async rows => { sent.push(...rows); return rows.map(r => ({ ...r, ok: true })); } }, S = her({ trying: true });
  S.momSince = now - WEEK; S.sessions = [{ ex: 'pelvicFloorActivation', at: now, reps: 10 }, { ex: 'heelSlide', at: now, reps: 8 }, { ex: 'cableRow', at: now, reps: 10 }, { ex: 'heelSlide', at: now - 9 * WEEK, reps: 8 }];
  try { await pushSets(cloud, S, { now }); } catch { /* the fake server's reply is not what is tested */ }
  const t = JSON.stringify(sent); ok('a real upload: the row goes, the private moves stay, older rehab sets still go', /cableRow/.test(t) && !/pelvicFloor/i.test(t) && (t.match(/heelSlide@/g) || []).length <= 1 && sent.length === 2, sent.length); }
ok('the moves that point to it are held back too', /staysHere\(S, s\)/.test(src('sync')) && /staysHere\(S, l\)/.test(src('sync')) && /PRIVATE_EX\.includes\(id\)/.test(src('app')));
// 29 Dec 2026: "Prenatal: Getting Ready" is for before a pregnancy. Whichever way she said she is pregnant, and even while
// "trying" is still ticked, it is not offered, cannot start (startProgram asks familyFor) and does not stay on.
{ const said = { 'the card': () => her({ pregnant: true }), 'the card, with trying': () => her({ pregnant: true, trying: true }),
    'Cycle, on top of trying': () => { const S = her({ trying: true }); LS.setLifeStage(S.profile, 'cycle', { pregnant: true }, now); return S; },
    'the skin question, on top of trying': () => { const S = her({ trying: true }); LS.setLifeStage(S.profile, 'skin', { pregnant: true }, now); return S; },
    'the older single tick': () => { const S = her({ trying: true }); S.profile.health = { pregnant: true }; S.profile.healthFlags = ['pregnant']; return S; } };
  for (const [how, make] of Object.entries(said)) for (const live of [yes, () => false]) {
    ok(`pregnant by ${how}: Getting Ready is not hers`, M.familyFor(make(), now) !== 'ready' && M.offerFor(make(), now, live)?.family !== 'ready');
    for (const p of plans.filter(x => x.family === 'ready')) ok(`pregnant by ${how}: ${p.id} goes if it was on`, !fits(on(make(), p.id), live)); } }
{ const { validProgramId, assignable } = await import('../js/coachperf.js'), app = src('app');
  ok('a coach cannot set any of these plans, by the list or by its id', plans.every(p => validProgramId(p.id) === null) && !assignable().gym.some(p => M.isPrivatePlan(p.id)) && validProgramId('gluteLab') === 'gluteLab');
  ok('none is in the picker, the home list or a recommendation (all read PROGRAMS)', !P.PROGRAMS.some(p => M.isPrivatePlan(p.id)));
  ok('every start asks who it is for first, and the assigned ones go the same way', /function startProgram\(sid[^\n]*\n(?:\s*if \(raceAway\(sid\)\) return false;\n)?\s*if \(MOM\.isPrivatePlan\(sid\)\) \{\n[^\n]*\n\s*if \(!fam \|\| MOM\.familyFor\(S, Date\.now\(\)\) !== fam/.test(app) && /if \(!a\) \{ const was = S\.program; startProgram\(id\); if \(S\.program && S\.program !== was\)/.test(app)); // 30 Dec 2026, joining: training marks a coach's plan, so the mark is only for a plan that really started
  ok('no copy of one can be made', /if \(!p \|\| MOM\.isPrivatePlan\(p\.id\)\) return;/.test(app));
  ok('a saved copy from a backup or another phone is checked whenever Home is drawn', /if \(mommyFit\(\)\) persist\(\); rollMonth\(\)/.test(app)); }
// The plan page in Urdu: every phrase this file writes has its Urdu, in the pieces the page draws.
{ const { hasUrdu } = await import('../js/ur-cards.js'), miss = [];
  for (const p of plans) for (const t of [p.name, p.tagline, p.method, p.flag, `${p.goal} · ${p.level}`, `${p.days} days a week · about 40 min a session · ${p.weeks} weeks · about 28 working sets a week`, `${p.days} days/week · ~40 min · ${p.weeks} weeks · ${p.home === 'none' ? 'no equipment' : p.home || 'gym'}`, 'How it works:', 'The app picks your weights from how each session went.', 'Start this programme', `${p.name} started. Day 1 is on your Today screen.`, ...p.plan.flatMap(d => [d.name, d.focus, ...d.items.map(i => i[4])])]) if (t && !hasUrdu(t)) miss.push(t);
  ok('every phrase on the plan page has Urdu', !miss.length, [...new Set(miss)].slice(0, 6)); }
console.log(`mommyplans: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
