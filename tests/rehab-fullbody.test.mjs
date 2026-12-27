// Rehab full-body upgrade (docs/research/rehab-evidence-2026-11-29.md): content integrity for every programme, the new
// goal types, the ACL return-to-sport gates, the surgeon-led lock, red-flag routing and the changed thresholds.
// Run: node tests/rehab-fullbody.test.mjs
import * as R from '../js/rehab.js';
import * as A from '../js/assess.js';
import { ROM_TESTS } from '../js/rom.js';
import { LIB } from '../js/library.js';
const { COND, CONDITIONS, AREAS, GENERAL_FLAGS, evaluatePhase, triage } = R;

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const section = (name, fn) => { try { fn(); } catch (e) { check(`${name}: runs`, false, e.stack.split('\n').slice(0, 2).join(' ')); } };
const day = 864e5, wk = 7 * day, now = Date.UTC(2026, 10, 29, 12);
const goodDays = (n = 3, during = 1, morning = 1) => Array.from({ length: n }, (_, i) => ({ at: now - (i + 1) * day, during, after: during, nextMorning: morning }));
const item = (ev, re) => ev.items.find(i => re.test(i.label)) || { met: false, label: '(missing)', detail: 'criterion missing', missing: true };
const unmet = ev => ev.items.filter(i => !i.met && !i.advisory).map(i => `${i.label} (${i.detail})`).join(' | ');
const who = { name: 'Sara Ahmed', role: 'Physiotherapist' };
const plan = (cond, phase, extra = {}) => ({ cond, phase, startedAt: now - 60 * wk, phaseStartedAt: now - 30 * wk, injured: 'L', diagnosed: true, checkins: goodDays(3, 0, 0), tests: [], psfs: [{ at: now, score: 9.5 }], kneeTests: [], strength: [], notes: [], ...extra });
const both = (test, L, Rv, method = 'self') => ({ at: now, test, L, R: Rv, method });
const dyn = (group, L, Rv) => both('dyn_' + group, L, Rv, 'dynamometer');
const crit = c => c.phases.flatMap(p => p.criteria);

// ---------------- 1. Every programme is well formed ----------------
section('Content', () => {
  const LEVELS = ['emergency', 'urgent', 'soon', 'assess'], TYPES = ['pain', 'psfs', 'since', 'test', 'lsi', 'kneeTest', 'strength', 'count', 'trend', 'selfCheck', 'clinician', 'sessions'];
  const ids = CONDITIONS.map(c => c.id);
  check('condition ids are unique', new Set(ids).size === ids.length);
  check(`${CONDITIONS.length} programmes: 60 to choose from (57 + OA class, RA, axSpA 2026-12-10), plus the retired combined OA programme kept for old plans`, CONDITIONS.length === 60 && !!COND.oa && COND.oa.legacy && !ids.includes('oa') && Object.keys(COND).length === 61);
  check('13 body areas, each with at least one named programme', AREAS.length === 13 && AREAS.every(a => CONDITIONS.some(c => c.area === a && !c.general)), AREAS.filter(a => !CONDITIONS.some(c => c.area === a && !c.general)).join());
  check('new areas present: Upper back, Wrist & hand, Pelvis, General', ['Upper back', 'Wrist & hand', 'Pelvis', 'General'].every(a => AREAS.includes(a)));
  const all = Object.values(COND);
  const bad = (fn) => all.filter(c => !fn(c)).map(c => c.id).join(', ');
  check('every programme has a name, about text, evidence and a valid area', !bad(c => c.name && c.about && c.evidence && AREAS.includes(c.area)), bad(c => c.name && c.about && c.evidence && AREAS.includes(c.area)));
  check('every programme has red flags with a question and a known level', !bad(c => c.flags.length && c.flags.every(f => f && typeof f.q === 'string' && f.q.endsWith('?') && LEVELS.includes(f.level))), bad(c => c.flags.length && c.flags.every(f => f && typeof f.q === 'string' && f.q.endsWith('?') && LEVELS.includes(f.level))));
  const dupFlags = all.filter(c => { const q = [...c.flags, ...GENERAL_FLAGS].map(f => f.q); return new Set(q).size !== q.length; }).map(c => c.id);
  check('no programme asks the same safety question twice (with the general questions added)', !dupFlags.length, dupFlags.join());
  check('every programme has 3+ phases with a name, a goal, exercises and goals', !bad(c => c.phases.length >= 3 && c.phases.every(p => p.name && p.goal && p.exercises.length >= 2 && p.criteria.length >= 1 && Number.isFinite(p.minWeeks) && p.minWeeks >= 0)), bad(c => c.phases.length >= 3 && c.phases.every(p => p.name && p.goal && p.exercises.length >= 2 && p.criteria.length >= 1 && Number.isFinite(p.minWeeks) && p.minWeeks >= 0)));
  const missing = all.flatMap(c => c.phases.flatMap(p => p.exercises.filter(([id, d]) => !LIB[id] || typeof d !== 'string' || !d).map(([id]) => `${c.id}:${id}`)));
  check('every exercise exists in the library and has a dose', !missing.length, missing.join(', '));
  const noGuide = [...new Set(all.flatMap(c => c.phases.flatMap(p => p.exercises.map(([id]) => id))))].filter(id => LIB[id] && !LIB[id].pattern && !LIB[id].guide);
  check('every voice-guided exercise used has coaching text', !noGuide.length, noGuide.join());
  const badType = all.flatMap(c => crit(c).filter(k => !TYPES.includes(k.type)).map(k => `${c.id}:${k.type}`));
  check('every goal has a known type', !badType.length, badType.join());
  const noLabel = all.flatMap(c => crit(c).filter(k => !['pain', 'psfs'].includes(k.type) && !k.label).map(k => `${c.id}:${k.type}`));
  check('every measured, self-check and clinician goal has a label', !noLabel.length, noLabel.join());
  const badRom = all.flatMap(c => [...c.tests, ...crit(c).filter(k => ['test', 'lsi'].includes(k.type)).map(k => k.test)].filter(t => !ROM_TESTS[t]).map(t => `${c.id}:${t}`));
  check('camera/sensor tests all exist (the screens look them up)', !badRom.length, badRom.join());
  const known = id => !!A.STRENGTH_TESTS[id] || (id.startsWith('dyn_') && !!A.DYNAMOMETER_GROUPS[id.slice(4)]);
  const badCheck = all.flatMap(c => crit(c).filter(k => ['strength', 'count', 'trend'].includes(k.type)).flatMap(k => [].concat(k.test, k.alt || [])).filter(id => !known(id)).map(id => `${c.id}:${id}`));
  check('strength, count and trend goals read checks that exist', !badCheck.length, badCheck.join());
  // The current screen lists strengthFor(area). A goal the person cannot enter would block the programme for ever.
  const unreachable = CONDITIONS.flatMap(c => R.checksFor(c).filter(id => !A.strengthFor(c.area).includes(id)).map(id => `${c.id}:${id}`));
  check('every self-entered check a programme needs is offered for its body area', !unreachable.length, unreachable.join(', '));
  const selfIds = all.flatMap(c => { const by = {}; for (const k of crit(c).filter(x => x.type === 'clinician')) (by[k.id] ||= new Set()).add(k.label); return Object.entries(by).filter(([, v]) => v.size > 1).map(([id]) => `${c.id}:${id}`); });
  check('clinician check ids are unique within a programme', !selfIds.length, selfIds.join());
  check('a phase with no minimum time exists only in surgeon-led programmes, held by a clinician check', all.every(c => c.phases.every(p => p.minWeeks > 0 || (c.surgeonLed === 'always' && p.criteria.some(k => k.type === 'clinician')))));
  check('every phase has a pain goal or a clinician check', all.every(c => c.phases.every(p => p.criteria.some(k => k.type === 'pain' || k.type === 'clinician'))));
  check('every pain limit is a number from 0 to 10 (the screens show it)', all.every(c => Number.isInteger(c.painLimit) && c.painLimit >= 0 && c.painLimit <= 10));
  const expected = ['sciatica', 'stenosis', 'thoracic', 'neckHeadache', 'cervicalRadic', 'whiplash', 'acJoint', 'shoulderInstability', 'bicepsTendon', 'wristSprain', 'carpalTunnel', 'deQuervain', 'thumbOA', 'hipOA', 'fai', 'groin', 'hipFlexor',
    'pelvicGirdle', 'kneeOA', 'aclNonOp', 'itbs', 'mcl', 'proxHamstring', 'achillesInsertional', 'cai', 'pttd', 'hallux', 'calfStrain', 'boneHealth', 'hypermobility', 'widespreadPain', 'postAnkleFracture', 'postTKR', 'postTHR', 'postCuffRepair', 'postMeniscusRepair'];
  check(`${expected.length} new programmes are all present`, expected.every(id => COND[id]), expected.filter(id => !COND[id]).join());
  const before = ['lbp', 'neck', 'frozenShoulder', 'cuff', 'tennisElbow', 'golfersElbow', 'glutealTendon', 'oa', 'pfp', 'patellarTendon', 'acl', 'pcl', 'meniscus', 'hamstring', 'achilles', 'ankleSprain', 'plantarHeel', 'shinSplints', 'kneeCheck', 'shoulderCheck', 'ankleCheck', 'hipCheck'];
  check('every programme id that existed before still opens', before.every(id => COND[id]));
  check('screens: every area has a movement-check queue (possibly empty) and Upper back maps to its programme', AREAS.every(a => Array.isArray(R.screenQueue(a))) && R.screenConditionFor('Upper back') === 'thoracic' && R.screenConditionFor('Wrist & hand') === null && R.screenQueue('Upper back').length === 0);
  check('strings the browser test relies on are unchanged', COND.pfp.name === 'Pain at the front of the knee (patellofemoral)' && COND.pfp.phases.length === 3 && COND.pfp.phases[0].exercises[0][0] === 'wallSit' && COND.pfp.phases[0].exercises[0][1] === '5×30 s at a pain-free depth'
    && COND.kneeCheck.name === 'Knee pain (movement check)' && COND.kneeCheck.phases.length === 3 && R.dose('5×30 s at a pain-free depth', 'gentle') === '4×30 s at a pain-free depth');
  check('rating question reads naturally for the new areas', /wrist or hand/.test(A.saneQuestion('Wrist & hand')) && /your body today/.test(A.saneQuestion('General')) && /upper back/.test(A.saneQuestion('Upper back')));
});

// ---------------- 2. Wording ----------------
section('Wording', () => {
  const text = c => [c.name, c.about, c.maintenance, c.referral, c.preStart, c.riskScreen, c.safetyNet, ...(c.education || []), ...(c.stopIf || []), c.stopRule?.text,
    ...c.flags.flatMap(f => [f.q, f.why]), ...c.phases.flatMap(p => [p.name, p.goal, ...p.exercises.map(e => e[1]), ...p.criteria.map(k => k.label)])].filter(Boolean).join(' | ');
  const claims = /\bcur(e|es|ed|ing)\b|\bheals?\b|\bhealed\b|\bprevents?\b|\bwe treat\b|\btreats\b|\bguarantee|\bwill fix\b|\bwe diagnose\b|\bdiagnoses you\b/i;
  const hype = /unlock|elevate|revolutioni[sz]e|game-?changer|holistic wellness journey|fast-paced world/i;
  const hits = Object.values(COND).filter(c => claims.test(text(c)) || hype.test(text(c))).map(c => c.id);
  check('no programme claims to cure, heal, prevent or diagnose, and no hype words', !hits.length, hits.join());
  const lib = Object.values(LIB).filter(x => x.rehab).map(x => `${x.name} ${x.guide || ''} ${x.setup || ''}`).join(' | ');
  check('new library coaching text makes no cure, heal or diagnosis claim', !/\bcur(e|es|ed)\b|\bheals?\b|\bdiagnos/i.test(lib));
  check('no em dashes in programme text', !Object.values(COND).some(c => /—/.test(text(c) + c.evidence)));
  check('report disclaimer still says it is not a diagnosis', /It is not a diagnosis/.test(R.REPORT_DISCLAIMER));
  check('referral-first programmes say to see someone first, and say the programme is not a diagnosis', ['carpalTunnel', 'deQuervain', 'cervicalRadic', 'pelvicGirdle'].every(id => COND[id].referralFirst && /first/.test(COND[id].about) && R.programmeNotices(COND[id]).some(n => n.kind === 'referralFirst' && /not a diagnosis/.test(n.text))));
  check('back programmes carry the cauda equina safety-net text in their description', ['lbp', 'sciatica', 'stenosis'].every(id => /emergency help/.test(COND[id].about) && /passing urine/.test(COND[id].about)));
  check('nerve-root programmes have stop rules and a 6-week "not improving" line', ['sciatica', 'cervicalRadic', 'carpalTunnel'].every(id => COND[id].stopIf.length >= 3 && /6 weeks/.test(COND[id].referral)));
  check('weight advice sets no timeframe', ['kneeOA', 'hipOA'].every(id => !/\b(weeks?|months?|kg|lb)\b/i.test(COND[id].education.filter(t => /weight/.test(t)).join(' '))));
  check('bunion programme does not claim to change the toe', /does not aim to change the shape/.test(COND.hallux.about));
});

// ---------------- 3. Red flags route to the right level ----------------
section('Red flags', () => {
  const level = (cond, re, opts) => { const qs = [...COND[cond].flags, ...GENERAL_FLAGS]; const hit = qs.filter(f => re.test(f.q)); if (!hit.length) return 'NO SUCH QUESTION'; return triage(qs.map(f => ({ ...f, yes: re.test(f.q) })), opts); };
  check('back: urine or bowel change → emergency', level('lbp', /passing urine/) === 'emergency');
  check('back: saddle numbness or sexual change → emergency', level('lbp', /genitals or back passage.*sexual function/) === 'emergency');
  check('back: the first back question is an emergency one (the browser test answers yes to it)', COND.lbp.flags[0].level === 'emergency' && /bladder|bowel/.test(COND.lbp.flags[0].q));
  check('back: severe or worsening leg weakness → emergency', level('lbp', /Leg weakness that is severe/) === 'emergency');
  // 25 Dec 2026 (Injury & Recovery brief 05 B3, QA-002): the old line expected 'soon' (a doctor within 2 weeks, with a choice to
  // carry on). The brief makes leg symptoms on both sides an emergency route, so the expectation is now the stricter one.
  // The "soon" advice itself is unchanged and still checked.
  check('back: pain down both legs alone → emergency (no 2-week wait)', level('lbp', /both legs at the same time/) === 'emergency');
  check('the "soon" advice still says within 2 weeks and when to get emergency help', /within 2 weeks/.test(R.flagAdvice('soon').title) && /emergency help/.test(R.flagAdvice('soon').text));
  check('back: inflammatory pattern → assess', level('lbp', /before age 45/) === 'assess');
  check('back: infection risk → urgent', level('lbp', /weakened immune system/) === 'urgent');
  check('triage order: emergency > urgent > soon > assess', triage([{ yes: true, level: 'assess' }, { yes: true, level: 'soon' }]) === 'soon' && triage([{ yes: true, level: 'soon' }, { yes: true, level: 'urgent' }]) === 'urgent');
  check('a 2-week referral still applies to someone already diagnosed', triage([{ yes: true, level: 'soon' }], { diagnosed: true }) === 'soon');
  check('every flag level has advice', ['emergency', 'urgent', 'soon', 'assess'].every(l => R.FLAG_ADVICE[l]?.title && R.FLAG_ADVICE[l].text));
  check('the same back questions cover sciatica, stenosis, high hamstring, bone health and pelvis', ['sciatica', 'stenosis', 'proxHamstring', 'boneHealth', 'pelvicGirdle'].every(id => level(id, /passing urine/) === 'emergency'));
  check('neck: trauma → emergency, even after a self-reported diagnosis; skipped only once a clinician confirms it', level('neck', /fall, crash or blow to the head/) === 'emergency' && level('neck', /fall, crash or blow to the head/, { diagnosed: true }) === 'emergency' && level('neck', /fall, crash or blow to the head/, { diagnosed: true, confirmed: true }) === null);
  check('neck: spinal cord signs → urgent, on every neck and upper-back programme', ['neck', 'neckHeadache', 'cervicalRadic', 'whiplash', 'thoracic'].every(id => level(id, /Clumsy hands/) === 'urgent' && level(id, /Arm weakness that is getting worse/) === 'urgent'));
  check('headache: thunderclap and neurological signs → emergency', level('neckHeadache', /worst within a minute/) === 'emergency' && level('neckHeadache', /speech or vision changes/) === 'emergency');
  check('headache: new after 50, or worse lying down → urgent; changed pattern → assess', level('neckHeadache', /after age 50/) === 'urgent' && level('neckHeadache', /worse lying down/) === 'urgent' && level('neckHeadache', /pattern that has clearly changed/) === 'assess');
  check('whiplash: C-spine rule item → urgent', level('whiplash', /65 or older.*45°/) === 'urgent');
  check('upper back: chest symptoms → emergency', level('thoracic', /breathlessness, chest tightness/) === 'emergency');
  check('wrist: scaphoid tenderness → urgent, even after a self-reported diagnosis; skipped once a clinician confirms it', level('wristSprain', /base of the thumb/) === 'urgent' && level('wristSprain', /base of the thumb/, { diagnosed: true }) === 'urgent' && level('wristSprain', /base of the thumb/, { diagnosed: true, confirmed: true }) === null);
  check('wrist: deformity and infection → emergency; constant numbness → assess', level('wristSprain', /out of shape/) === 'emergency' && level('carpalTunnel', /cut or bite/) === 'emergency' && level('carpalTunnel', /Constant numbness/) === 'assess');
  check('knee: Ottawa knee items (55+, 4 steps, kneecap, fibula head, 90° bend) → urgent', level('pfp', /55 or older.*4 steps.*kneecap.*outside just below the knee.*right angle/) === 'urgent');
  check('ankle: Ottawa ankle wording (back edge or tip, lower 6 cm) and midfoot item → urgent', level('ankleSprain', /back edge or tip of either ankle bone \(the lower 6 cm\)/) === 'urgent' && level('ankleSprain', /outside middle of the foot.*inside top of the foot/) === 'urgent');
  check('calf clot → emergency for knee, ankle, hip and thigh, even when diagnosed', ['pfp', 'achilles', 'glutealTendon', 'hamstring', 'fai', 'calfStrain'].every(id => level(id, /calf swollen, hot or tender/, { diagnosed: true }) === 'emergency'));
  check('hip: stress fracture question → urgent', level('glutealTendon', /worse with running or hopping and now hurts when you walk/) === 'urgent');
  check('shin: compartment syndrome → emergency; exertional pattern → assess', level('shinSplints', /out of proportion/) === 'emergency' && level('shinSplints', /same point in every run/) === 'assess');
  check('stress-fracture sites → urgent, and energy availability → assess, on shin, heel, FAI and hip flexor programmes', ['shinSplints', 'plantarHeel', 'fai', 'hipFlexor', 'groin'].every(id => level(id, /front of the shin, the top of the inner midfoot/) === 'urgent' && level(id, /Missed or stopped periods/) === 'assess'));
  check('shoulder: nerve or tendon signs after a dislocation → urgent', level('cuff', /numbness on the outside of the upper arm/) === 'urgent');
  check('ACL and PCL: clot in the lung → emergency; wound infection → urgent', ['acl', 'pcl'].every(id => level(id, /coughing up blood/) === 'emergency' && level(id, /wound that is red/) === 'urgent'));
  const post = ['postAnkleFracture', 'postTKR', 'postTHR', 'postCuffRepair', 'postMeniscusRepair'];
  check('after surgery: infection → urgent, clot → emergency, restrictions not entered → assess', post.every(id => level(id, /wound that is red/) === 'urgent' && level(id, /sudden breathlessness or chest pain/) === 'emergency' && level(id, /restrictions/) === 'assess'));
  check('after surgery: infection and clot questions are asked at every weekly check-in (not marked as start-only)', post.every(id => COND[id].flags.filter(f => !f.unchecked && /wound that is red|sudden breathlessness/.test(f.q)).length === 2));
  check('pelvis: pregnancy warning signs → emergency; pregnant or recently gave birth → assess first', level('pelvicGirdle', /vaginal bleeding/) === 'emergency' && level('pelvicGirdle', /given birth in the last 12 months/) === 'assess');
  check('non-operative ACL: a knee that gave way → assess', level('aclNonOp', /given way or buckled/) === 'assess');
  check('big toe: sudden hot red joint → urgent; groin lump → assess', level('hallux', /hot, red, very painful big toe/) === 'urgent' && level('groin', /lump or bulge/) === 'assess');
});

// ---------------- 4. New goal types pass and fail correctly ----------------
section('Goal types', () => {
  const C = (criteria, extra = {}) => ({ id: 'x', painLimit: 3, phases: [{ name: 'p', minWeeks: 1, goal: 'g', exercises: [], criteria }], ...extra });
  const ev = (criteria, p) => evaluatePhase(C(criteria), 0, plan('x', 0, p), now);
  // strength: injured side as a % of the other side
  const s80 = [{ type: 'strength', test: 'slBridge', min: 80, label: 'Bridge 80%' }];
  check('strength: 8 of 10 reps (80%) passes', item(ev(s80, { strength: [both('slBridge', 8, 10)] }), /Bridge/).met);
  check('strength: 7 of 10 reps (70%) fails and shows the %', !item(ev(s80, { strength: [both('slBridge', 7, 10)] }), /Bridge/).met && /^70%/.test(item(ev(s80, { strength: [both('slBridge', 7, 10)] }), /Bridge/).detail));
  check('strength: one side only → "test both sides"', item(ev(s80, { strength: [{ at: now, test: 'slBridge', L: 9, method: 'self' }] }), /Bridge/).detail === 'test both sides');
  check('strength: sides tested on separate days are combined', item(ev(s80, { strength: [{ at: now - day, test: 'slBridge', R: 10, method: 'self' }, { at: now, test: 'slBridge', L: 9, method: 'self' }] }), /Bridge/).met);
  check('strength: the latest reading decides (an old pass does not stand)', !item(ev(s80, { strength: [both('slBridge', 10, 10), both('slBridge', 5, 10)] }), /Bridge/).met);
  check('strength: no injured side set → asks for it', item(ev(s80, { injured: null, strength: [both('slBridge', 10, 10)] }), /Bridge/).detail === 'set your injured side');
  check('strength: the healthy side being weaker does not block (right side injured, 10 of 8)', item(ev(s80, { injured: 'R', strength: [both('slBridge', 8, 10)] }), /Bridge/).met);
  const dynOnly = [{ type: 'strength', test: 'dyn_kneeExt', min: 90, label: 'Quad 90%' }];
  check('strength (clinician only): no dynamometer reading → "needs a clinician strength test"', /needs a clinician strength test/.test(item(ev(dynOnly, {}), /Quad/).detail) && item(ev(dynOnly, {}), /Quad/).clinicianOnly);
  check('strength (clinician only): a reading not entered in clinician mode does not count', !item(ev(dynOnly, { strength: [both('dyn_kneeExt', 40, 40, 'self')] }), /Quad/).met);
  check('strength (clinician only): dynamometer 36 of 40 kg (90%) passes; 35 (88%) fails', item(ev(dynOnly, { strength: [dyn('kneeExt', 36, 40)] }), /Quad/).met && !item(ev(dynOnly, { strength: [dyn('kneeExt', 35, 40)] }), /Quad/).met);
  const either = [{ type: 'strength', test: ['dyn_kneeFlex', 'slBridge'], min: 80, label: 'Hamstring 80%' }];
  check('strength (either): bridge reps pass when there is no dynamometer reading', item(ev(either, { strength: [both('slBridge', 9, 10)] }), /Hamstring/).met);
  check('strength (either): a clinician reading, when present, decides over the home test', !item(ev(either, { strength: [both('slBridge', 10, 10), dyn('kneeFlex', 20, 30)] }), /Hamstring/).met);
  const timed = [{ type: 'strength', test: 'hopTimed6m', min: 90, label: 'Timed hop 90%' }];
  check('strength: a timed test counts lower as better (2.2 s against 2.0 s = 91% passes; 2.5 s = 80% fails)', item(ev(timed, { strength: [both('hopTimed6m', 2.2, 2.0)] }), /Timed/).met && !item(ev(timed, { strength: [both('hopTimed6m', 2.5, 2.0)] }), /Timed/).met);
  // count: reps, seconds or a rating against a minimum
  const c30 = [{ type: 'count', test: 'slBalanceEC', min: 30, label: 'Balance 30 s', both: true }];
  check('count (both sides): 30 s on each leg passes', item(ev(c30, { strength: [both('slBalanceEC', 30, 31)] }), /Balance/).met);
  check('count (both sides): 30 s on one leg and 20 s on the other fails', !item(ev(c30, { strength: [both('slBalanceEC', 30, 20)] }), /Balance/).met);
  check('count (both sides): one leg tested → "test both sides"', item(ev(c30, { strength: [{ at: now, test: 'slBalanceEC', L: 30, method: 'self' }] }), /Balance/).detail === 'test both sides');
  const c1 = [{ type: 'count', test: 'slBalance', min: 30, label: 'Stand 30 s' }];
  check('count (injured side): the healthy side cannot pass it', !item(ev(c1, { strength: [{ at: now, test: 'slBalance', R: 30, method: 'self' }] }), /Stand/).met && item(ev(c1, { strength: [{ at: now, test: 'slBalance', L: 30, method: 'self' }] }), /Stand/).met);
  const hold = [{ type: 'count', test: 'deepNeckFlexHold', min: 30, label: 'Hold 30 s' }];
  check('count (no sides): a single value is read whichever side it was saved under', item(ev(hold, { strength: [{ at: now, test: 'deepNeckFlexHold', R: 31, method: 'self' }] }), /Hold/).met && !item(ev(hold, { strength: [{ at: now, test: 'deepNeckFlexHold', L: 12, method: 'self' }] }), /Hold/).met);
  check('count: nothing recorded → not met, "not done yet"', item(ev(hold, {}), /Hold/).detail === 'not done yet');
  // trend: change from the first reading
  const up = [{ type: 'trend', test: 'walkTime', pct: 20, label: 'Walk up 20%' }], down = [{ type: 'trend', test: 'headacheDays', pct: -30, label: 'Headaches down 30%' }], pts = [{ type: 'trend', test: 'aslr', by: -1, label: 'Leg lift 1 easier' }];
  const series = (test, vals) => vals.map((v, i) => ({ at: now - (vals.length - i) * wk, test, L: v, method: 'self' }));
  check('trend up: 10 → 12 min (+20%) passes; 10 → 11 fails', item(ev(up, { strength: series('walkTime', [10, 12]) }), /Walk/).met && !item(ev(up, { strength: series('walkTime', [10, 11]) }), /Walk/).met);
  check('trend down: 5 → 3 headache days (−40%) passes; 5 → 4 fails', item(ev(down, { strength: series('headacheDays', [5, 6, 3]) }), /Headaches/).met && !item(ev(down, { strength: series('headacheDays', [5, 4]) }), /Headaches/).met);
  check('trend in points: 4 → 3 passes; 4 → 4 fails', item(ev(pts, { strength: series('aslr', [4, 3]) }), /Leg lift/).met && !item(ev(pts, { strength: series('aslr', [4, 4]) }), /Leg lift/).met);
  check('trend: a single reading is not enough', !item(ev(up, { strength: series('walkTime', [30]) }), /Walk/).met && /record it again/.test(item(ev(up, { strength: series('walkTime', [30]) }), /Walk/).detail));
  // selfCheck: a yes/no the person answers
  const sc = [{ type: 'selfCheck', id: 'noLocking', label: 'No locking' }];
  check('self-check: not answered → not met', !item(ev(sc, {}), /locking/).met && item(ev(sc, {}), /locking/).detail === 'not answered yet');
  check('self-check: "yes" this week passes', item(ev(sc, { selfChecks: [{ at: now - day, id: 'noLocking', yes: true }] }), /locking/).met);
  check('self-check: "no" fails', !item(ev(sc, { selfChecks: [{ at: now - day, id: 'noLocking', yes: false }] }), /locking/).met);
  check('self-check: the latest answer decides', !item(ev(sc, { selfChecks: [{ at: now - 3 * day, id: 'noLocking', yes: true }, { at: now - day, id: 'noLocking', yes: false }] }), /locking/).met);
  check('self-check: a "yes" over 2 weeks old must be answered again', !item(ev(sc, { selfChecks: [{ at: now - 20 * day, id: 'noLocking', yes: true }] }), /locking/).met);
  check('self-check: a "yes" from an earlier phase does not carry over', !item(ev(sc, { phaseStartedAt: now - 2 * day, startedAt: now - 9 * wk, selfChecks: [{ at: now - 5 * day, id: 'noLocking', yes: true }] }), /locking/).met);
  check('self-check: another check\'s "yes" does not count', !item(ev(sc, { selfChecks: [{ at: now - day, id: 'other', yes: true }] }), /locking/).met);
  // clinician: only a clinician-mode tick
  const cl = [{ type: 'clinician', id: 'ok', label: 'Clinician cleared it' }];
  check('clinician check: not met without a tick, and says where to get it', !item(ev(cl, {}), /cleared/).met && /clinician mode/.test(item(ev(cl, {}), /cleared/).detail));
  check('clinician check: met once ticked, and names who ticked it', item(ev(cl, { signOffs: { ok: { at: now, by: 'Sara Ahmed' } } }), /cleared/).met && /Sara Ahmed/.test(item(ev(cl, { signOffs: { ok: { at: now, by: 'Sara Ahmed' } } }), /cleared/).detail));
  check('clinician check: a patient self-check answer with the same id does not tick it', !item(ev(cl, { selfChecks: [{ at: now, id: 'ok', yes: true }] }), /cleared/).met);
  // advisory goals never hold anyone back
  const adv = [{ type: 'pain', max: 3 }, { type: 'kneeTest', max: 10, label: 'Knee drift under 10°', advisory: true }];
  const e = ev(adv, { kneeTests: [{ at: now, L: 25, R: 5 }] });
  check('advisory goal: shown as not met, marked advisory, and does not block', !item(e, /drift/).met && item(e, /drift/).advisory && e.allMet);
  // measurement error: "retest", never "failed", when the gap is inside the app's margin
  const t130 = [{ type: 'test', test: 'kneeFlexion', op: '>=', v: 130, label: 'Knee bends 130' }];
  const near = item(ev(t130, { tests: [{ at: now, test: 'kneeFlexion', side: 'L', value: 126, method: 'sensor' }] }), /bends/);
  check('test goal: 126° against 130° by phone sensor (margin 5°) → not met, flagged "retest"', !near.met && near.retest && /Retest/.test(near.detail) && !/fail/i.test(near.detail));
  const far = item(ev(t130, { tests: [{ at: now, test: 'kneeFlexion', side: 'L', value: 110, method: 'sensor' }] }), /bends/);
  check('test goal: 110° against 130° is plainly short (no retest flag)', !far.met && !far.retest);
  check('test goal: the camera margin is wider (123° by camera is a retest, by sensor it is short)', item(ev(t130, { tests: [{ at: now, test: 'kneeFlexion', side: 'L', value: 123 }] }), /bends/).retest && !item(ev(t130, { tests: [{ at: now, test: 'kneeFlexion', side: 'L', value: 123, method: 'sensor' }] }), /bends/).retest);
  check('test goal: a count (sit-to-stands) has no angle margin', !item(ev([{ type: 'test', test: 'chairStand30', op: '>=', v: 12, label: 'Stands 12' }], { injured: null, tests: [{ at: now, test: 'chairStand30', value: 11 }] }), /Stands/).retest);
  const l90 = [{ type: 'lsi', test: 'shoulderFlexion', min: 90, label: 'Raise within 10%' }];
  const lsiNear = item(ev(l90, { tests: [{ at: now, test: 'shoulderFlexion', L: 150, R: 170, method: 'sensor' }] }), /Raise/);
  check('side-to-side goal: 150° against 170° (needs 153°, margin 5°) → "retest", not a fail', !lsiNear.met && lsiNear.retest && /^88%/.test(lsiNear.detail));
  check('side-to-side goal: 120° against 170° is plainly short', !item(ev(l90, { tests: [{ at: now, test: 'shoulderFlexion', L: 120, R: 170, method: 'sensor' }] }), /Raise/).retest);
  check('gapVerdict: met, retest, short', A.gapVerdict(0, 5) === 'met' && A.gapVerdict(3, 5) === 'retest' && A.gapVerdict(6, 5) === 'short' && A.errorBand('hop') === 0 && A.errorBand('kneeFlexion', 'sensor') === 5);
  check('ankle: phone-sensor margin is 4° (working value)', A.errorFor('ankleDorsiflexion', 'sensor') === 4 && A.errorFor('ankleDorsiflexion', 'camera') === 10);
  // camera readings never decide the ankle, and never decide goals marked sensorOnly
  const ank = [{ type: 'lsi', test: 'ankleDorsiflexion', min: 90, label: 'Ankle 90%' }];
  const cam = item(ev(ank, { tests: [{ at: now, test: 'ankleDorsiflexion', L: 40, R: 40 }] }), /Ankle/);
  check('ankle goal: equal camera readings do not pass it, and the person is told to use the phone on the limb', !cam.met && /camera readings don't count/.test(cam.detail));
  check('ankle goal: phone-on-shin readings pass it', item(ev(ank, { tests: [{ at: now, test: 'ankleDorsiflexion', L: 38, R: 40, method: 'sensor' }] }), /Ankle/).met);
  const ankAlt = [{ type: 'lsi', test: 'ankleDorsiflexion', min: 90, label: 'Ankle 90%', sensorOnly: true, alt: 'kneeToWall' }];
  check('ankle goal: a tape-measured knee-to-wall distance can stand in (9 of 10 cm passes; 8 fails)', item(ev(ankAlt, { strength: [both('kneeToWall', 9, 10)] }), /Ankle/).met && !item(ev(ankAlt, { strength: [both('kneeToWall', 8, 10)] }), /Ankle/).met);
  const so = [{ type: 'test', test: 'shoulderFlexion', op: '>=', v: 160, label: 'Raise 160', sensorOnly: true }];
  check('sensor-only goal: a camera 170° does not pass; a sensor 165° does', !item(ev(so, { tests: [{ at: now, test: 'shoulderFlexion', side: 'L', value: 170 }] }), /Raise/).met && item(ev(so, { tests: [{ at: now, test: 'shoulderFlexion', side: 'L', value: 165, method: 'sensor' }] }), /Raise/).met);
});

// ---------------- 5. ACL: the return-to-sport gates ----------------
section('ACL', () => {
  const acl = COND.acl, last = acl.phases.length - 1;
  check('ACL has 4 phases and is surgeon-led after surgery', acl.phases.length === 4 && acl.postOp && acl.surgeonLed === 'ifSurgery' && acl.name === 'ACL injury or reconstruction');
  const hopsOk = ['hopSingle', 'hopTriple', 'hopCrossover'].map(t => both(t, 140, 150));
  const full = { surgeryAt: now - 44 * wk, phaseStartedAt: now - 10 * wk, checkins: goodDays(3, 0, 0), psfs: [{ at: now, score: 9.5 }], tests: [{ at: now, test: 'landingFPPA', L: 6, R: 6 }],
    strength: [dyn('kneeExt', 37, 40), ...hopsOk, both('hopTimed6m', 2.1, 2.0), { at: now, test: 'sportReadiness', L: 70, method: 'self' }] };
  let ev = evaluatePhase(acl, last, plan('acl', last, full), now);
  check('return to sport passes with every gate met (quad 93%, 4 hops, readiness 70, 10 months)', ev.allMet, unmet(ev));
  const without = (re) => ({ ...full, strength: full.strength.filter(r => !re.test(r.test)) });
  ev = evaluatePhase(acl, last, plan('acl', last, without(/^dyn_kneeExt$/)), now);
  check('return to sport is blocked with no clinician thigh-strength reading', !ev.allMet && /needs a clinician strength test/.test(item(ev, /quadriceps\) 90%/).detail), unmet(ev));
  ev = evaluatePhase(acl, last, plan('acl', last, { ...without(/^dyn_kneeExt$/), strength: [...without(/^dyn_kneeExt$/).strength, both('slSitToStand', 20, 20), both('dyn_kneeExt', 40, 40, 'self')] }), now);
  check('a perfect home sit-to-stand test, or a reading not entered by a clinician, cannot pass the thigh-strength gate', !ev.allMet && !item(ev, /quadriceps\) 90%/).met);
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, strength: [dyn('kneeExt', 34, 40), ...full.strength.slice(1)] }), now);
  check('thigh strength 85% blocks return to sport (needs 90%)', !ev.allMet && /^85%/.test(item(ev, /quadriceps\) 90%/).detail));
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, surgeryAt: now - 30 * wk }), now);
  check('return to sport is blocked at 7 months even with every test passed', !ev.allMet && !item(ev, /9 months/).met && ev.items.filter(i => !i.met && !i.advisory).length === 1, unmet(ev));
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, surgeryAt: undefined }), now);
  check('return to sport is blocked with no surgery date', !ev.allMet && /add your surgery or injury date/.test(item(ev, /9 months/).detail));
  for (const t of ['hopSingle', 'hopTriple', 'hopCrossover', 'hopTimed6m']) {
    ev = evaluatePhase(acl, last, plan('acl', last, without(new RegExp(`^${t}$`))), now);
    check(`return to sport is blocked without the ${t} test`, !ev.allMet && ev.items.filter(i => !i.met && !i.advisory).length === 1);
  }
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, strength: [...full.strength.filter(r => r.test !== 'hopTriple'), both('hopTriple', 120, 150)] }), now);
  check('one hop test at 80% blocks return to sport', !ev.allMet && /^80%/.test(item(ev, /^Triple hop/).detail));
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, strength: [...full.strength.filter(r => r.test !== 'sportReadiness'), { at: now, test: 'sportReadiness', L: 40, method: 'self' }] }), now);
  check('a readiness rating of 40/100 blocks return to sport (needs 60)', !ev.allMet && !item(ev, /readiness/).met);
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, tests: [{ at: now, test: 'landingFPPA', L: 25, R: 6 }] }), now);
  check('the camera landing-drift check is advisory: 25° is shown but does not block', ev.allMet && item(ev, /Landing knee drift/).advisory && !item(ev, /Landing knee drift/).met);
  ev = evaluatePhase(acl, last, plan('acl', last, { ...full, tests: [{ at: now, test: 'hop', side: 'L', value: 150 }, { at: now, test: 'hop', side: 'R', value: 150 }], strength: full.strength.filter(r => !/^hop/.test(r.test)) }), now);
  check('camera hop distance no longer counts towards return to sport', !ev.allMet && ev.items.filter(i => /hop/i.test(i.label) && !i.met).length === 4);
  // Starting to run (leaving phase 2) needs 70% thigh strength from a clinician and no swelling
  const p2 = { phaseStartedAt: now - 7 * wk, checkins: goodDays(3, 1, 1), tests: [{ at: now, test: 'kneeFlexion', side: 'L', value: 135, method: 'sensor' }], selfChecks: [{ at: now - day, id: 'noSwell', yes: true }] };
  ev = evaluatePhase(acl, 1, plan('acl', 1, p2), now);
  check('running phase cannot start without a clinician thigh-strength reading', !ev.allMet && !item(ev, /quadriceps\) 70%/).met);
  ev = evaluatePhase(acl, 1, plan('acl', 1, { ...p2, strength: [dyn('kneeExt', 27, 40)] }), now);
  check('thigh strength 68% does not open the running phase', !ev.allMet && /^68%/.test(item(ev, /quadriceps\) 70%/).detail));
  ev = evaluatePhase(acl, 1, plan('acl', 1, { ...p2, strength: [dyn('kneeExt', 29, 40)] }), now);
  check('thigh strength 73%, no swelling, 135° bend and low pain open the running phase', ev.allMet, unmet(ev));
  ev = evaluatePhase(acl, 1, plan('acl', 1, { ...p2, strength: [dyn('kneeExt', 29, 40)], selfChecks: [{ at: now - day, id: 'noSwell', yes: false }] }), now);
  check('swelling after training keeps the running phase closed', !ev.allMet);
  ev = evaluatePhase(acl, 1, plan('acl', 1, { ...p2, strength: [dyn('kneeExt', 29, 40)], kneeTests: [{ at: now, L: 30, R: 4 }] }), now);
  check('the single-leg squat knee-drift check is advisory in the ACL programme', ev.allMet && item(ev, /knee drift/).advisory);
  // Non-operative pathway and the give-way stop rule
  const non = COND.aclNonOp;
  check('non-operative ACL is its own 4-phase programme with no months-since-surgery rule', non.phases.length === 4 && !non.surgeonLed && !crit(non).some(k => k.type === 'since') && R.pathwayFor('acl', { postOp: false }) === 'aclNonOp' && R.pathwayFor('acl', { postOp: true }) === 'acl' && R.pathwayFor('pfp', { postOp: false }) === 'pfp');
  check('non-operative ACL asks about giving way in every phase', non.phases.every(p => p.criteria.some(k => k.type === 'selfCheck' && k.id === 'noGiveWay' && k.stopOnNo)));
  const p = plan('aclNonOp', 0, { phaseStartedAt: now - 3 * wk, checkins: goodDays(3, 1, 1), tests: [{ at: now, test: 'kneeExtension', side: 'L', value: 1, method: 'sensor' }, { at: now, test: 'kneeFlexion', side: 'L', value: 130, method: 'sensor' }] });
  R.recordSelfCheck(p, 'noGiveWay', true, now - day);
  check('non-operative ACL phase 1 passes with no giving way', evaluatePhase(non, 0, p, now).allMet && R.canAdvance(p, evaluatePhase(non, 0, p, now)), unmet(evaluatePhase(non, 0, p, now)));
  R.recordSelfCheck(p, 'noGiveWay', false, now);
  ev = evaluatePhase(non, 0, p, now);
  check('the knee giving way pauses the programme and says to see the surgeon', !!p.paused && /surgeon about reconstruction/.test(R.advanceBlock(p)) && !ev.allMet && ev.items.some(i => i.paused) && !R.canAdvance(p, ev) && p.notes.some(n => /paused/i.test(n.text)));
  R.recordSelfCheck(p, 'noGiveWay', true, now + day);
  check('a later "yes" from the patient does not lift the pause', !!p.paused && !!R.advanceBlock(p));
  let threw = false; try { R.applyClinician(p, { type: 'resume' }, who, now); } catch { threw = true; }
  check('a clinician must give a reason to restart a paused programme', threw && !!p.paused);
  R.applyClinician(p, { type: 'resume', reason: 'Reviewed with the surgeon; continue rehab' }, who, now + 2 * day);
  check('a clinician can restart it, and it is logged under their name', !p.paused && p.notes.some(n => /Sara Ahmed.*restarted/.test(n.text)));
  threw = false; try { R.recordSelfCheck(p, 'notACheck', true, now); } catch { threw = true; }
  check('an unknown self-check id is refused', threw);
  const fin = plan('aclNonOp', 3, { checkins: goodDays(3, 0, 0), strength: [dyn('kneeExt', 38, 40), ...hopsOk, both('hopTimed6m', 2.1, 2.0), { at: now, test: 'sportReadiness', L: 80, method: 'self' }], selfChecks: [{ at: now - day, id: 'noGiveWay', yes: true }] });
  check('non-operative ACL: return to activity needs a clinician sign-off as well', !evaluatePhase(non, 3, fin, now).allMet && evaluatePhase(non, 3, fin, now).items.filter(i => !i.met && !i.advisory).every(i => i.clinician === 'rtsClear'));
  R.applyClinician(fin, { type: 'signOff', id: 'rtsClear' }, who, now);
  check('non-operative ACL: with the sign-off, every check is met', evaluatePhase(non, 3, fin, now).allMet, unmet(evaluatePhase(non, 3, fin, now)));
  check('hamstring-graft note is carried, and Nordic curls are left out for a hamstring graft until allowed', /hamstring/.test(acl.graftNote) && !R.phaseExercises(acl, 2, { graft: 'hamstring' }).some(([id]) => id === 'nordic') && R.phaseExercises(acl, 2, { graft: 'patellar' }).some(([id]) => id === 'nordic') && R.phaseExercises(acl, 2, { graft: 'hamstring', nordicAllowed: true }).some(([id]) => id === 'nordic'));
  check('readiness is a single 0–100 self-rating, not a questionnaire', A.STRENGTH_TESTS.sportReadiness.kind === 'score' && A.STRENGTH_TESTS.sportReadiness.sides === false && !/ACL-RSI/i.test(JSON.stringify(A.STRENGTH_TESTS)));
});

// ---------------- 6. Surgeon-led programmes ----------------
section('Surgeon-led', () => {
  const post = ['postAnkleFracture', 'postTKR', 'postTHR', 'postCuffRepair', 'postMeniscusRepair'];
  check('post-surgery and post-fracture programmes are always surgeon-led, marked post-op, and ask for the date', post.every(id => COND[id].surgeonLed === 'always' && COND[id].postOp && COND[id].needsDate && R.isSurgeonLed(COND[id], {})));
  check('ACL and PCL are surgeon-led only when the person had surgery', ['acl', 'pcl'].every(id => R.isSurgeonLed(COND[id], { postOp: true }) && R.isSurgeonLed(COND[id], { surgeryAt: now }) && !R.isSurgeonLed(COND[id], { postOp: false })) && !R.isSurgeonLed(COND.pfp, { postOp: true }));
  check('each post-surgery programme lists the limits a clinician enters', post.every(id => COND[id].clinicianFields.length >= 2) && COND.postTHR.clinicianFields.includes('precautions') && COND.postMeniscusRepair.clinicianFields.includes('flexionLimitDeg'));
  for (const id of post) {
    const c = COND[id], p = plan(id, 0, { postOp: true, surgeryAt: now - 40 * wk });
    // Make every check of phase 1 pass, so only the lock is left.
    for (const k of c.phases[0].criteria) {
      if (k.type === 'clinician') (p.signOffs ||= {})[k.id] = { at: now, by: 'Sara Ahmed' };
      if (k.type === 'test') p.tests.push({ at: now, test: k.test, side: 'L', value: k.op === '>=' ? k.v + 20 : 0, method: 'sensor' });
    }
    const ev = evaluatePhase(c, 0, p, now);
    check(`${id}: with every check met, the patient still cannot move on (restrictions not entered)`, ev.allMet && !R.canAdvance(p, ev) && /restrictions come first/.test(R.advanceBlock(p)), unmet(ev));
    let threw = false; try { R.applyClinician(p, { type: 'approvePhase' }, who, now); } catch (e) { threw = /restrictions first/i.test(e.message); }
    check(`${id}: a clinician cannot approve before the restrictions are entered`, threw && !p.approval);
    threw = false; try { R.applyClinician(p, { type: 'setPhase', phase: 1, reason: 'Ready' }, who, now); } catch (e) { threw = /restrictions first/i.test(e.message); }
    check(`${id}: a clinician cannot set the phase before the restrictions are entered`, threw && p.phase === 0);
    R.applyClinician(p, { type: 'restrictions', text: 'Partial weight-bearing for 2 more weeks' }, who, now);
    check(`${id}: with restrictions entered but no approval, still locked`, !R.canAdvance(p, ev) && /sets your phases/.test(R.advanceBlock(p)) && p.restrictions.by === 'Sara Ahmed');
    R.applyClinician(p, { type: 'approvePhase' }, who, now);
    check(`${id}: after clinician approval the patient can move on`, R.canAdvance(p, ev) && R.advanceBlock(p) === null && p.notes.some(n => /approved moving on from phase 1/.test(n.text)));
    p.phase = 1; p.phaseStartedAt = now;
    check(`${id}: the approval is for one phase only`, /sets your phases/.test(R.advanceBlock(p)));
  }
  // The patient's own answers cannot stand in for the clinician.
  const p = plan('postTKR', 0, { postOp: true, selfChecks: [{ at: now, id: 'progress', yes: true }], tests: [{ at: now, test: 'kneeFlexion', side: 'L', value: 100, method: 'sensor' }, { at: now, test: 'kneeExtension', side: 'L', value: 2, method: 'sensor' }] });
  let ev = evaluatePhase(COND.postTKR, 0, p, now);
  check('post-op phase 1: bend and straighten goals met, but the clinician check is not, so not all met', !ev.allMet && item(ev, /bends 90/).met && item(ev, /within 5/).met && !item(ev, /Clinician cleared/).met);
  check('post-op phase 1 has no time check (the surgeon\'s dates drive it)', !ev.items.some(i => /week/.test(i.label)));
  // Entering restrictions: fields, "none", and the note box
  const q = plan('postMeniscusRepair', 0, { postOp: true });
  let threw = false; try { R.applyClinician(q, { type: 'restrictions', text: '  ' }, who, now); } catch { threw = true; }
  check('empty restrictions are refused', threw && !q.restrictions);
  R.applyClinician(q, { type: 'restrictions', fields: { weightBearing: 'partial', flexionLimitDeg: 90, notes: '' } }, who, now);
  check('restrictions can be entered as fields, and are logged', q.restrictions.fields.flexionLimitDeg === 90 && !('notes' in q.restrictions.fields) && /flexionLimitDeg: 90/.test(q.restrictions.text) && q.notes.some(n => /restrictions recorded/.test(n.text)));
  check('a knee-bend limit is added to the dose of knee-bending exercises', R.phaseExercises(COND.postMeniscusRepair, 0, q).find(([id]) => id === 'heelSlide')[1].includes('no further than 90°') && !R.phaseExercises(COND.postMeniscusRepair, 0, q).find(([id]) => id === 'quadSet')[1].includes('90°'));
  const n = plan('postTHR', 0, { postOp: true });
  R.applyClinician(n, { type: 'note', text: 'Restrictions: no hip bend past 90°, no crossing legs' }, who, now);
  check('a clinician note starting "Restrictions:" is stored as the restrictions (works with the existing note box)', n.restrictions?.text === 'no hip bend past 90°, no crossing legs');
  const none = plan('postCuffRepair', 0, { postOp: true });
  R.applyClinician(none, { type: 'restrictions', none: true }, who, now);
  check('"no restrictions" can be recorded', none.restrictions.text === 'none');
  R.applyClinician(none, { type: 'setPhase', phase: 2, reason: 'Surgeon: start resistance work' }, who, now);
  check('setting the phase forward ticks the clinician checks of the phases left behind', none.phase === 2 && none.signOffs.activeStart?.by === 'Sara Ahmed' && none.signOffs.resistStart?.by === 'Sara Ahmed');
  threw = false; try { R.applyClinician(none, { type: 'signOff', id: 'nope' }, who, now); } catch { threw = true; }
  check('signing off an unknown check is refused', threw);
  check('clinicianChecksFor lists the checks of a phase and who ticked them', R.clinicianChecksFor(COND.postCuffRepair, 0, none)[0].id === 'activeStart' && R.clinicianChecksFor(COND.postCuffRepair, 0, none)[0].signed.by === 'Sara Ahmed' && R.clinicianChecksFor(COND.postCuffRepair, 2, none).length === 0);
  // ACL after surgery is locked; without surgery it is not
  const a = plan('acl', 0, { postOp: true, surgeryAt: now - 4 * wk, phaseStartedAt: now - 3 * wk, checkins: goodDays(3, 1, 1), selfChecks: [{ at: now - day, id: 'noLag', yes: true }], tests: [{ at: now, test: 'kneeExtension', side: 'L', value: 1 }, { at: now, test: 'kneeFlexion', side: 'L', value: 125 }] });
  ev = evaluatePhase(COND.acl, 0, a, now);
  check('ACL after surgery: phase 1 checks met, but the patient cannot move on without the clinician', ev.allMet && !R.canAdvance(a, ev), unmet(ev));
  check('ACL without surgery: the same plan is not surgeon-locked', R.canAdvance({ ...a, postOp: false, surgeryAt: undefined, injuryAt: now - 4 * wk }, ev));
  R.applyClinician(a, { type: 'restrictions', none: true }, who, now); R.applyClinician(a, { type: 'approvePhase' }, who, now);
  check('ACL after surgery: restrictions then approval open the next phase', R.canAdvance(a, ev));
  R.applyClinician(a, { type: 'diagnose', cond: 'postMeniscusRepair' }, who, now);
  check('switching programme clears approvals given for the old one', a.approval === null && Object.keys(a.signOffs).length === 0);
  // Other locks still work, and the order is sensible
  check('a self-picked named condition still stays in phase 1 until confirmed', /stays in phase 1 until a physio or doctor confirms it/.test(R.advanceBlock({ cond: 'itbs', phase: 0, diagnosed: false })));
  check('back, neck and upper-back pain can be started without a diagnosis', ['lbp', 'neck', 'thoracic'].every(id => R.advanceBlock({ cond: id, phase: 0, diagnosed: false }) === null));
  check('movement-check hold wording is unchanged', /until a physio has assessed you/.test(R.advanceBlock({ cond: 'kneeCheck', phase: 0, physioAdvised: true, diagnosed: false })));
  check('pelvic girdle pain waits for a clinician even if the person says it was diagnosed', /pelvic health physiotherapist/.test(R.advanceBlock({ cond: 'pelvicGirdle', phase: 0, diagnosed: true })) && R.advanceBlock({ cond: 'pelvicGirdle', phase: 0, diagnosed: true, confirmedBy: 'Sara Ahmed' }) === null);
  check('care plan says the surgeon or physio sets the phases', /surgeon or physio sets when you move phase/.test(R.carePlan(COND.postTKR, R.consult({ restPain: 2, worstPain: 4, settle: 'hours', daysAvailable: 3, goal: 'daily' })).expect));
  const rep = R.reportText(R.reportData(n, {}, now));
  check('report shows the restrictions and that they were entered in clinician mode, unverified', /Restrictions entered: no hip bend past 90°/.test(rep) && /not verified by the app/.test(rep));
});

// ---------------- 7. Changed thresholds in existing programmes ----------------
section('Thresholds', () => {
  const con = (o = {}) => R.consult({ restPain: 2, worstPain: 5, settle: 'hours', nightPain: false, duration: 'acute', goal: 'sport', daysAvailable: 3, ...o });
  // Hamstring
  const ham = COND.hamstring;
  check('hamstring: pain limit is 3 (was 0), 4 when pain settles quickly, 2 on a gentle start', ham.painLimit === 3 && R.carePlan(ham, con()).painLimit === 3 && R.carePlan(ham, con({ worstPain: 3, settle: 'minutes', restPain: 1 })).painLimit === 4 && R.carePlan(ham, con({ settle: 'nextDay' })).painLimit === 2);
  let ev = evaluatePhase(ham, 0, plan('hamstring', 0, { checkins: goodDays(3, 3, 1), psfs: [{ at: now, score: 6 }] }), now);
  check('hamstring: exercise pain of 3/10 no longer blocks phase 1', ev.allMet, unmet(ev));
  ev = evaluatePhase(ham, 0, plan('hamstring', 0, { checkins: goodDays(3, 5, 1), psfs: [{ at: now, score: 6 }] }), now);
  check('hamstring: exercise pain of 5/10 still blocks', !ev.allMet);
  ev = evaluatePhase(ham, 1, plan('hamstring', 1, { checkins: goodDays(3, 2, 1), psfs: [{ at: now, score: 8 }], strength: [both('slBridge', 7, 10)] }), now);
  check('hamstring phase 2: strength 70% of the other leg blocks (needs 80%)', !ev.allMet && /^70%/.test(item(ev, /Hamstring strength 80/).detail));
  ev = evaluatePhase(ham, 1, plan('hamstring', 1, { checkins: goodDays(3, 2, 1), psfs: [{ at: now, score: 8 }], strength: [both('slBridge', 8, 10)] }), now);
  check('hamstring phase 2: strength 80% passes', ev.allMet, unmet(ev));
  const sprint = v => ({ at: now, test: 'sprintStep', L: v, method: 'self' });
  const p3 = v => plan('hamstring', 2, { checkins: goodDays(3, 2, 1), strength: [both('slBridge', 19, 20), sprint(v)], selfChecks: [{ at: now - day, id: 'noSharpSprint', yes: true }, { at: now - day, id: 'hTest', yes: true }] });
  check('hamstring phase 3: sprint ladder at 90% blocks; at 100% with 95% strength and both self-checks it passes', !evaluatePhase(ham, 2, p3(90), now).allMet && evaluatePhase(ham, 2, p3(100), now).allMet, unmet(evaluatePhase(ham, 2, p3(100), now)));
  check('hamstring phase 3: needs strength 90%, the sprint ladder and the kick self-check', ['Hamstring strength 90', 'Sprint ladder finished', 'kicking the straight leg'].every(t => crit(ham).some(k => k.label?.includes(t))) && ham.phases[1].exercises.some(([id]) => id === 'nordic') && ham.phases[2].exercises.some(([id, d]) => id === 'runSprints' && /70%, 80%, 90%, then 100%/.test(d)));
  // Lower back
  check('lower back: the 70° forward-bend gate is gone; bend is still recorded', !crit(COND.lbp).some(k => k.test === 'trunkFlexion') && COND.lbp.tests.includes('trunkFlexion'));
  ev = evaluatePhase(COND.lbp, 1, plan('lbp', 1, { injured: null, checkins: goodDays(3, 2, 1), psfs: [{ at: now, score: 7.5 }], tests: [{ at: now, test: 'trunkFlexion', value: 30 }] }), now);
  check('lower back phase 2: passes on pain and daily activities with a 30° forward bend', ev.allMet, unmet(ev));
  const persistent = con({ duration: 'persistent' });
  check('pain over 3 months sets quota progression at the start, with the persistent-pain cards', persistent.progression === 'quota' && R.carePlan(COND.lbp, persistent).progression === 'quota' && R.carePlan(COND.lbp, persistent).education.length === 5 && R.PERSISTENT_PAIN_CARDS.length === 5 && /planned amount/.test(R.carePlan(COND.lbp, persistent).expect));
  check('quota applies to back, neck and upper-back pain and always to widespread pain; never to ACL or tendon programmes', ['lbp', 'neck', 'thoracic'].every(id => R.isQuota(COND[id], { consult: persistent }) && !R.isQuota(COND[id], { consult: con() })) && R.isQuota(COND.widespreadPain, {}) && ['acl', 'achilles', 'hamstring', 'postTKR'].every(id => !R.isQuota(COND[id], { consult: persistent })) && R.carePlan(COND.acl, persistent).progression === 'criteria');
  const many = n => Array.from({ length: n }, (_, i) => ({ at: now - (i + 1) * day, during: 6, after: 6, nextMorning: 2 }));
  const qp = extra => plan('lbp', 2, { injured: null, consult: persistent, usualMorning: 2, sessionsPerWeek: 3, psfs: [{ at: now, score: 9.2 }], checkins: many(8), ...extra });
  ev = evaluatePhase(COND.lbp, 2, qp(), now);
  check('quota: exercise pain of 6/10 does not block when there was no flare-up the next morning and the sessions were done', ev.allMet && !!item(ev, /No flare-up lasting into the next morning/).met && item(ev, /Planned sessions done/).met, unmet(ev));
  ev = evaluatePhase(COND.lbp, 2, qp({ consult: con() }), now);
  check('the same check-ins block someone whose pain is recent (pain-based rule)', !ev.allMet && !item(ev, /^Pain 2\/10/).met);
  ev = evaluatePhase(COND.lbp, 2, qp({ checkins: many(8).map((k, i) => (i === 0 ? { ...k, nextMorning: 6 } : k)) }), now);
  check('quota: a flare-up that lasts into the next morning blocks', !ev.allMet && /1 flare-up/.test(item(ev, /No flare-up/).detail));
  ev = evaluatePhase(COND.lbp, 2, qp({ checkins: many(3) }), now);
  check('quota: too few sessions in the last 2 weeks blocks (the planned amount was not done)', !ev.allMet && !item(ev, /Planned sessions done/).met);
  check('quota traffic light: high pain on the day is green; still sore the next morning is red', R.painLight({ during: 8, after: 8, nextMorning: 2, usualMorning: 2 }, 3, { quota: true }).light === 'green' && R.painLight({ during: 2, after: 2, nextMorning: 6, usualMorning: 2 }, 3, { quota: true }).light === 'red' && R.painLight({ during: 8, after: 8, nextMorning: 2, usualMorning: 2 }, 3).light === 'red');
  check('widespread pain: progress is by planned amount, with a numeric pain limit for the screens', COND.widespreadPain.progression === 'quota' && COND.widespreadPain.phases[0].criteria.some(k => k.id === 'baseline') && COND.widespreadPain.phases[1].criteria.some(k => k.id === 'quota'));
  check('sciatica is a programme with leg-pain self-checks, a pain limit of 4 and the back red flags', COND.sciatica.area === 'Lower back' && COND.sciatica.painLimit === 4 && COND.sciatica.flags === COND.lbp.flags && COND.sciatica.phases[0].criteria.some(k => k.id === 'legStable'));
  // Patellofemoral
  const pfp = COND.pfp;
  check('patellofemoral: leg extension is 90° to 45° only (was 0–45°)', pfp.phases[0].exercises.find(([id]) => id === 'legExtension')[1] === '3×12, from knee bent at 90° to about 45° only');
  ev = evaluatePhase(pfp, 1, plan('pfp', 1, { checkins: goodDays(3, 2, 1), psfs: [{ at: now, score: 8 }], kneeTests: [{ at: now, L: 22, R: 5 }], strength: [both('stepDown30', 19, 20)], selfChecks: [{ at: now - day, id: 'stepDownOk', yes: true }] }), now);
  check('patellofemoral phase 2: knee drift of 22° is advisory; step-down count 95% and the self-check pass it', ev.allMet && item(ev, /knee drift/).advisory && !item(ev, /knee drift/).met, unmet(ev));
  ev = evaluatePhase(pfp, 1, plan('pfp', 1, { checkins: goodDays(3, 2, 1), psfs: [{ at: now, score: 8 }], kneeTests: [{ at: now, L: 2, R: 2 }], strength: [both('stepDown30', 15, 20)], selfChecks: [{ at: now - day, id: 'stepDownOk', yes: true }] }), now);
  check('patellofemoral phase 2: a perfect knee-drift reading cannot pass it when the step-down count is 75%', !ev.allMet);
  // Rotator cuff
  const cuff = COND.cuff;
  check('rotator cuff: at least 12 weeks in total (2+5+5), gated on strength 80% then 90%', cuff.phases.reduce((s, p) => s + p.minWeeks, 0) === 12 && cuff.phases[1].criteria.some(k => k.type === 'strength' && k.min === 80) && cuff.phases[2].criteria.some(k => k.type === 'strength' && k.min === 90));
  check('rotator cuff: side-raise symmetry is 90% (was 95%) and angle goals need the phone on the arm', cuff.phases[2].criteria.find(k => k.type === 'lsi').min === 90 && crit(cuff).filter(k => ['test', 'lsi'].includes(k.type)).every(k => k.sensorOnly));
  const cp = s => plan('cuff', 1, { checkins: goodDays(3, 2, 1), psfs: [{ at: now, score: 8 }], tests: [{ at: now, test: 'shoulderFlexion', side: 'L', value: 170, method: 'sensor' }], strength: s });
  check('rotator cuff phase 2: full range but 70% strength blocks; 85% passes; a clinician reading of 82% passes too', !evaluatePhase(cuff, 1, cp([both('armHold', 21, 30)]), now).allMet && evaluatePhase(cuff, 1, cp([both('armHold', 26, 30)]), now).allMet && evaluatePhase(cuff, 1, cp([dyn('shoulderER', 9, 11)]), now).allMet);
  // Tendons
  check('Achilles: separate programmes for the middle of the tendon and the heel bone; no heel drops off a step at the heel bone', COND.achilles.painLimit === 5 && COND.achillesInsertional.painLimit === 5 && COND.achilles.phases.some(p => p.exercises.some(([id]) => id === 'heelDrop')) && !COND.achillesInsertional.phases.some(p => p.exercises.some(([id]) => id === 'heelDrop')) && COND.achillesInsertional.phases.every(p => p.exercises.filter(([id]) => /calf|Calf/.test(id) && id !== 'seatedCalf').every(([, d]) => /flat ground/.test(d))));
  const ach = m => plan('achilles', 0, { checkins: [...[8, 9, 10].map(d => ({ at: now - d * day, during: 3, after: 3, nextMorning: 2 })), ...[1, 2, 3].map(d => ({ at: now - d * day, during: 3, after: 3, nextMorning: m }))], psfs: [{ at: now, score: 6 }] });
  check('Achilles: morning stiffness rising by more than 1 point week to week holds the phase', evaluatePhase(COND.achilles, 0, ach(3), now).allMet && !evaluatePhase(COND.achilles, 0, ach(4), now).allMet && R.morningTrend(ach(4), now).rising && !R.morningTrend(ach(3), now).rising, unmet(evaluatePhase(COND.achilles, 0, ach(3), now)));
  check('patellar tendon: heavy slow phase is 6 weeks, jumping is its own phase, and a decline-squat next-day check gates progress', COND.patellarTendon.phases.length === 4 && COND.patellarTendon.phases[1].minWeeks === 6 && COND.patellarTendon.phases.slice(1).every(p => p.criteria.some(k => k.id === 'declineOk')));
  // Ankle
  const sp = COND.ankleSprain;
  check('ankle sprain: balance goal in phase 2, no hops before the last phase (JOSPT 2021, 17 Dec); a hop battery at return', sp.phases[1].criteria.some(k => k.test === 'slBalanceEC' && k.both) && !sp.phases[1].criteria.some(k => k.test === 'sideHop') && !sp.phases.slice(0, 2).some(ph => ph.exercises.some(([id]) => /hop/i.test(id))) && ['hopSingle', 'sideHop', 'figure8Hop'].every(t => sp.phases[2].criteria.some(k => k.test === t && k.min === 90)) && /8 weeks/.test(sp.maintenance));
  ev = evaluatePhase(sp, 2, plan('ankleSprain', 2, { checkins: goodDays(3, 0, 0), strength: [both('hopSingle', 140, 150), both('sideHop', 28, 30), both('figure8Hop', 11, 10)] }), now);
  // 27 Dec 2026 (safety brief, QA-029): the three hop checks still pass; both ankles could be equally weak, so a physio confirms
  // strength before the programme is finished. That is the only thing left open.
  check('ankle sprain return: single hop 93%, side hop 93%, figure-of-8 91% pass, and only the physio\'s confirmation is left', ev.items.filter(i => i.check).every(i => i.met) && ev.items.filter(i => !i.met && !i.advisory).length === 1 && ev.items.find(i => i.reviewNeeded)?.met === false, unmet(ev));
  ev = evaluatePhase(sp, 2, plan('ankleSprain', 2, { checkins: goodDays(3, 0, 0), strength: [both('hopSingle', 140, 150), both('sideHop', 20, 30), both('figure8Hop', 11, 10)] }), now);
  check('ankle sprain return: side hop 67% blocks', !ev.allMet);
  check('chronic ankle instability programme exists with balance, reach and hop goals', COND.cai.area === 'Ankle & foot' && COND.cai.phases[1].criteria.some(k => k.test === 'starReach') && COND.cai.phases[2].criteria.some(k => k.id === 'noAnkleGiveWay'));
  // Osteoarthritis split
  check('hip and knee osteoarthritis are separate programmes with their own area and safety questions', COND.kneeOA.area === 'Knee' && COND.hipOA.area === 'Hip' && COND.hipOA.flags.some(f => /hip|groin/i.test(f.q)) && !COND.hipOA.tests.includes('kneeFlexion') && !COND.hipOA.phases.some(p => p.exercises.some(([id]) => id === 'legExtension' || id === 'quadSet')));
  check('both cite NICE and the 2019 ACR guideline, and the old combined programme is no longer offered', ['kneeOA', 'hipOA'].every(id => /NICE NG226/.test(COND[id].evidence) && /2019 American College of Rheumatology/.test(COND[id].evidence)) && !CONDITIONS.includes(COND.oa) && COND.oa.replacedBy.join() === 'kneeOA,hipOA');
  // Elbow
  check('tennis and golfer\'s elbow: pain-free grip 70% then 90% of the other hand', ['tennisElbow', 'golfersElbow'].every(id => COND[id].phases[1].criteria.some(k => k.type === 'strength' && k.min === 70 && /Pain-free grip/.test(k.label)) && COND[id].phases[2].criteria.some(k => k.type === 'strength' && k.min === 90)) && COND.golfersElbow.phases[1].minWeeks === 6 && COND.tennisElbow.phases[1].exercises.some(([id]) => id === 'facePull'));
  const te = (l, r, m) => plan('tennisElbow', 1, { checkins: goodDays(3, 3, 1), psfs: [{ at: now, score: 8 }], strength: [m ? dyn('grip', l, r) : both('gripScale', l, r)] });
  check('tennis elbow phase 2: grip 60% blocks; 75% on a bathroom scale passes; a clinician reading works too', !evaluatePhase(COND.tennisElbow, 1, te(12, 20), now).allMet && evaluatePhase(COND.tennisElbow, 1, te(15, 20), now).allMet && evaluatePhase(COND.tennisElbow, 1, te(30, 40, true), now).allMet);
  // Others
  check('meniscus: a no-locking self-check in every phase, at least 2 sessions a week, ESCAPE cited', COND.meniscus.phases.every(p => p.criteria.some(k => k.id === 'noLocking')) && R.carePlan(COND.meniscus, con({ daysAvailable: 1 })).sessionsPerWeek >= 2 && /ESCAPE/.test(COND.meniscus.evidence));
  check('shin splints: stress-fracture questions, a hop self-check in phase 1 and graded running in phase 3', COND.shinSplints.flags.some(f => /front of the shin, the top of the inner midfoot/.test(f.q)) && COND.shinSplints.phases[0].criteria.some(k => k.id === 'hopClear') && COND.shinSplints.phases[2].exercises.some(([id]) => id === 'runEasy'));
  check('gluteal tendon: education card, no clamshells, and a 30-second single-leg stance goal', COND.glutealTendon.education.length === 3 && !COND.glutealTendon.phases.some(p => p.exercises.some(([id]) => id === 'clamshell')) && COND.glutealTendon.phases[1].criteria.some(k => k.type === 'count' && k.test === 'slBalance' && k.min === 30));
  check('frozen shoulder cites UK FROST; plantar heel pain has the stress-fracture questions and the every-other-day dose', /UK FROST/.test(COND.frozenShoulder.evidence) && COND.plantarHeel.flags.some(f => /Missed or stopped periods/.test(f.q)) && /every other day/.test(COND.plantarHeel.phases[1].exercises[0][1]));
  check('neck: 30-second head-lift hold goal and routing questions to the closer-fitting programmes', COND.neck.phases[1].criteria.some(k => k.type === 'count' && k.test === 'deepNeckFlexHold' && k.min === 30) && COND.neck.route.map(r => r.cond).join() === 'cervicalRadic,whiplash,neckHeadache' && COND.neck.route.every(r => COND[r.cond]));
  check('bone health: no sit-ups or crunches in the programme, and impact is left out after a spine fracture', !COND.boneHealth.phases.some(p => p.exercises.some(([id]) => /situp|crunch|curlUp/i.test(id))) && COND.boneHealth.noExercises.length === 3 && !R.phaseExercises(COND.boneHealth, 1, { vertebralFracture: true }).some(([id]) => id === 'heelDropImpact') && R.phaseExercises(COND.boneHealth, 1, {}).some(([id]) => id === 'heelDropImpact'));
  check('care plan: the 9-month line only appears where a programme has a months-since rule', /at least 9 months/.test(R.carePlan(COND.acl, con()).expect) && !/9 months/.test(R.carePlan(COND.postTKR, con()).expect) && !/9 months/.test(R.carePlan(COND.pfp, con()).expect));
  check('selfChecksFor and checksFor describe what a screen must ask', R.selfChecksFor(COND.meniscus, 0, { selfChecks: [{ at: now, id: 'noLocking', yes: true }] })[0].last.yes === true && R.checksFor(COND.acl).join() === 'hopSingle,hopTriple,hopCrossover,hopTimed6m,sportReadiness' && R.checksFor(COND.cai).includes('kneeToWall'));
});

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
