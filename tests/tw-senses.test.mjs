// Digital Twin brief, section 07, requirement 20: eyes, ears and family safety (25 Dec 2026).
// Kept: sudden sight loss is an emergency and a sudden hearing drop is urgent (validation-kit/cross-probe.mjs, X5).
// Fixed here:
//   - a missing answer gave level null and nothing else, and screens read "no urgent Yes" as free to go on: the
//     listening practice opened with every question blank, and taking a Yes back to blank hid the urgent action;
//   - an urgent eye or ear answer did not close exercise promotion (now the urgent source 'senses', one gate);
//   - the listening-practice switch said "off for clients" and "internal" while it was on for everyone;
//   - family history: an under-18 age band with an adult age passed as adult, and a coach's copy was left in place
//     when the profile stopped being an adult's.
// Run: TZ=Asia/Dubai node tests/tw-senses.test.mjs   and   TZ=Asia/Karachi node tests/tw-senses.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import * as SE from '../js/senses.js';
import * as HR from '../js/hearing.js';
import * as F from '../js/family.js';
import { PROTO_FLAGS, readProtoFlags } from '../js/proto-flags.js';
import { urgentOpen, doctorHold, clearByDoctor, HOLD_TEXT } from '../js/exercise-safety.js';
import { activityGate } from '../js/activity-gate.js';
import { startHere } from '../js/lghome.js';

let n = 0;
const ok = (name, cond, got) => { n++; assert.ok(cond, `${name}${got === undefined ? '' : '  got ' + JSON.stringify(got)}`); };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NOW = new Date(2026, 11, 25, 9).getTime(), MIN = 60000;
const person = (answers = {}) => ({ profile: { age: 35 }, senses: { answers: { ...answers } } });
const set = (S, id, v, t) => { if (v === undefined) delete S.senses.answers[id]; else S.senses.answers[id] = v; return SE.syncSensesUrgent(S, t); };

/* ---------- 1. Kept: the two escalations (X5) ---------- */
ok('sudden sight loss is an emergency: "Seek emergency care now."', SE.urgency({ suddenSight: true }).level === 'emergency' && SE.urgency({ suddenSight: true }).items[0].head === 'Seek emergency care now.');
ok('a sudden hearing drop is urgent: "Get medical help immediately."', SE.urgency({ suddenEar: true }).level === 'urgent' && SE.urgency({ suddenEar: true }).items[0].head === 'Get medical help immediately.');
ok('new flashes, floaters or a painful red eye: urgent eye care today', SE.urgency({ eyeUrgent: true }).level === 'urgent' && /today/.test(SE.URGENT.eyeUrgent.head));
ok('a saved answer to the old combined eye question is still an emergency', SE.urgency({ suddenEye: true }).level === 'emergency');
ok('both together: the emergency comes first', SE.urgency({ suddenEar: true, suddenSight: true }).items.map(x => x.id).join() === 'suddenSight,suddenEar' && SE.urgency({ suddenEar: true, suddenSight: true }).level === 'emergency');
ok('only the ambulance numbers 998 and 1122 appear in the urgent words', (JSON.stringify(SE.URGENT).match(/\b\d{3,}\b/g) || []).every(x => ['998', '1122'].includes(x)), JSON.stringify(SE.URGENT).match(/\b\d{3,}\b/g));
ok('the urgent words are sourced (NHS vision loss, sudden hearing loss)', /vision-loss/.test(SE.SRC.nhsVisionLoss) && /sudden/i.test(SE.SRC.suddenEar));

/* ---------- 2. A missing answer is never all clear ---------- */
const none = SE.urgency({});
ok('nothing answered: level null, and it says the three urgent questions are unanswered and nothing is known', none.level === null && none.known === false && none.unanswered.join() === 'suddenSight,eyeUrgent,suddenEar', none);
ok('no arguments, null and undefined behave the same', SE.urgency().known === false && SE.urgency(null).known === false && SE.urgency(undefined).unanswered.length === 3);
ok('part answered: still not known, and it names what is missing', SE.urgency({ suddenSight: false, eyeUrgent: false }).known === false && SE.urgency({ suddenSight: false, eyeUrgent: false }).unanswered.join() === 'suddenEar');
ok('all three answered No: known, with no urgent item (the only state that may be read as "no urgent answer")', SE.urgency({ suddenSight: false, eyeUrgent: false, suddenEar: false }).known === true && SE.urgency({ suddenSight: false, eyeUrgent: false, suddenEar: false }).level === null);
ok('a non-boolean value ("no", 0, null, "") is not an answer', ['no', 0, null, '', 'false'].every(v => SE.urgency({ suddenSight: v, eyeUrgent: false, suddenEar: false }).known === false && SE.urgency({ suddenSight: v }).level === null));
ok('a Yes is strict: 1, "yes" or "true" do not raise an urgent item, and do not count as answered either', [1, 'yes', 'true'].every(v => SE.urgency({ suddenEar: v }).items.length === 0 && SE.urgency({ suddenEar: v }).unanswered.includes('suddenEar')));
for (const id of ['mouth', 'eyes', 'ears']) {
  const st = SE.areaStatus({}, id);
  ok(`area ${id}, nothing answered: no label at all (never "All answered", never clear)`, st.state === 'unanswered' && st.label === null);
}
ok('eyes part answered: a count, not a verdict', SE.areaStatus({ test2y: true }, 'eyes').label === '1 of 6 answered');
ok('no wording anywhere in the eye and ear rules says all clear, nothing to worry about or fine', !/all[- ]clear|nothing to worry|you are fine|no problems? found|looks? (fine|normal|healthy)/i.test(src('js/senses.js').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')));
const blankPlan = SE.sensesPlan({});
ok('the plan with nothing answered still carries the dentist line and gives no reassurance', blankPlan.doctor.length >= 1 && !/all clear|nothing stands out/i.test(JSON.stringify(blankPlan)));

/* ---------- 3. The exercise hold: one gate, urgent source 'senses' ---------- */
for (const [id, level] of [['suddenSight', 'emergency'], ['suddenEye', 'emergency'], ['suddenEar', 'urgent'], ['eyeUrgent', 'urgent']]) {
  const S = person(), r = set(S, id, true, NOW), g = activityGate(S, { now: NOW });
  ok(`${id} Yes: an urgent finding opens for 'senses' at level ${level}`, r === 'set' && urgentOpen(S).join() === 'senses' && S.profile.exSafety.urgent.senses.level === level, S.profile.exSafety);
  ok(`${id} Yes: exercise and step promotion close through the activity gate`, doctorHold(S) && g.exercise === false && g.steps === false && g.text === HOLD_TEXT, g);
  ok(`${id} Yes: the shared record keeps only the time and level, and the hold line names no symptom`, Object.keys(S.profile.exSafety.urgent.senses).sort().join() === 'at,level' && !/sight|eye|hear|ear\b|vision/i.test(g.text) && !/sight|hearing|suddenEar|suddenSight/.test(JSON.stringify(S.profile.exSafety)));
}
{ const S = person();
  ok('control: no answers, no hold, and nothing is written', SE.syncSensesUrgent(S, NOW) === null && !doctorHold(S) && activityGate(S, { now: NOW }).exercise === true && S.senses.gate === undefined);
  ok('control: routine Yes answers (screens, ringing ears) open no hold', set(S, 'screens', true, NOW) === null && set(S, 'ringing', true, NOW) === null && !doctorHold(S));
  ok('a mouth ulcer for three weeks is a see-someone line, not an exercise hold', set(S, 'ulcer', true, NOW) === null && !doctorHold(S) && SE.redFlags(S.senses.answers).includes('ulcer'));
}
{ const S = person(); set(S, 'suddenEar', true, NOW);
  ok('the same Yes at the next start-up does not open it twice', SE.syncSensesUrgent(S, NOW + MIN) === null && S.profile.exSafety.urgent.senses.at === NOW);
  ok('a Yes taken back to blank: the hold stays (a blank is not a No) and the question is listed as pending', set(S, 'suddenEar', undefined, NOW + 2 * MIN) === null && doctorHold(S) && SE.pendingUrgent(S).join() === 'suddenEar' && activityGate(S, { now: NOW + 2 * MIN }).exercise === false);
  ok('…Longevity home still shows the urgent heading first, with no "Not now"', startHere([], { now: NOW, S })?.kind === 'look' && startHere([], { now: NOW, S }).line === 'Get medical help immediately.' && startHere([], { now: NOW, S }).defer === false, startHere([], { now: NOW, S }));
  ok('…the pending notice says a blank is not a No and that the urgent advice stands', /blank is not a No/.test(SE.PENDING_TEXT) && /still stands/.test(SE.PENDING_TEXT));
  ok('an explicit No closes it: the finding is cleared and exercise is offered again', set(S, 'suddenEar', false, NOW + 3 * MIN) === 'cleared' && !doctorHold(S) && activityGate(S, { now: NOW + 3 * MIN }).exercise === true && S.senses.gate === undefined && SE.pendingUrgent(S).length === 0);
}
{ const S = person(); set(S, 'suddenEar', true, NOW);
  ok('urgent first, then an emergency answer: the level steps up to emergency', set(S, 'suddenSight', true, NOW + MIN) === 'set' && S.profile.exSafety.urgent.senses.level === 'emergency');
  ok('one of two answered No: the other keeps the hold open', set(S, 'suddenSight', false, NOW + 2 * MIN) === null && doctorHold(S) && urgentOpen(S).includes('senses'));
  ok('both answered No: cleared', set(S, 'suddenEar', false, NOW + 3 * MIN) === 'cleared' && !doctorHold(S));
}
{ const S = person(); set(S, 'suddenSight', true, NOW);
  ok('the member records a doctor\'s clearance: the general hold lifts', clearByDoctor(S, NOW + MIN, '2026-12-25') === true && !doctorHold(S));
  ok('…and the next start-up does not undo that clearance for the same answer', SE.syncSensesUrgent(S, NOW + 2 * MIN) === null && !doctorHold(S));
  ok('…the urgent advice itself is still shown while the answer is Yes', SE.urgency(S.senses.answers).level === 'emergency' && startHere([], { now: NOW, S }).kind === 'look');
  ok('…but a new urgent Yes after the clearance opens it again', set(S, 'suddenEar', true, NOW + 3 * MIN) === 'set' && doctorHold(S));
}
{ const S = person(); set(S, 'suddenEar', true, NOW); set(S, 'suddenEar', false, NOW + MIN);
  ok('Yes, then No, then Yes again: it opens again', set(S, 'suddenEar', true, NOW + 2 * MIN) === 'set' && doctorHold(S)); }
{ const S = { senses: { answers: { suddenSight: true } } };
  ok('a saved Yes with no profile yet (first start after the update): the hold opens', SE.syncSensesUrgent(S, NOW) === 'set' && doctorHold(S));
  ok('no state at all: nothing happens, nothing throws', SE.syncSensesUrgent(null, NOW) === null && SE.syncSensesUrgent(undefined, NOW) === null && SE.syncSensesUrgent({}, NOW) === null); }
{ const S = person(); S.profile.exSafety = { urgent: { bloods: { at: 1, level: 'urgent' } } }; set(S, 'suddenEar', true, NOW); set(S, 'suddenEar', false, NOW + MIN);
  ok('clearing senses never clears another department\'s finding', urgentOpen(S).join() === 'bloods' && doctorHold(S)); }
ok('the two time zones give the same hold (no calendar-day logic)', (() => { const S = person(); set(S, 'suddenEar', true, Date.UTC(2026, 11, 24, 19, 30)); return doctorHold(S) && SE.syncSensesUrgent(S, Date.UTC(2026, 11, 24, 20, 30)) === null; })());

/* ---------- 4. Listening practice: the switch, the gate, and never a hearing test ---------- */
const mem = v => ({ getItem: () => v, setItem() {} });
ok('the switch is ON by default (owner, 20 Dec 2026) and a phone can switch it off', PROTO_FLAGS.listeningPractice.default === true && readProtoFlags(mem(null)).listeningPractice === true && readProtoFlags(mem(JSON.stringify({ listeningPractice: false }))).listeningPractice === false);
ok('an old saved hearingCheck:true does not switch anything on by itself', !('hearingCheck' in readProtoFlags(mem(JSON.stringify({ hearingCheck: true, listeningPractice: false })))) && readProtoFlags(mem(JSON.stringify({ hearingCheck: true, listeningPractice: false }))).listeningPractice === false);
ok('the label and description say what it is: practice, not a hearing test, no score', /practice only, not a hearing test/.test(PROTO_FLAGS.listeningPractice.label) && !/internal/i.test(PROTO_FLAGS.listeningPractice.label) && /cannot check hearing/.test(PROTO_FLAGS.listeningPractice.desc) && /no score/.test(PROTO_FLAGS.listeningPractice.desc));
ok('no code note still says the practice is off for clients or internal-only while it is on', ['js/proto-flags.js', 'js/hearing.js', 'js/hearing-ui.js', 'js/senses-ui.js', 'js/app.js'].every(f => !/listeningPractice[^\n]*\boff for clients\)|listeningPractice, OFF for clients|Internal practice:/.test(src(f))));
const G = (answers, on = true, S = person(answers)) => SE.listeningGate(S, on);
ok('switch off: closed, whatever the answers', G({ suddenEar: false }, false).why === 'off' && G({ suddenEar: false }, false).ok === false);
ok('nothing answered: closed, and it asks for the sudden-hearing answer (a blank is not a No)', G({}).ok === false && G({}).why === 'ask' && /blank is not a No/.test(SE.LISTEN_ASK));
ok('other questions answered but not the sudden-hearing one: still closed', G({ noise: true, loud: false, ringing: false, suddenSight: false, eyeUrgent: false }).why === 'ask');
ok('an explicit No to the sudden-hearing question: open', G({ suddenEar: false }).ok === true && G({ suddenEar: false }).why === null);
for (const id of ['suddenEar', 'suddenSight', 'eyeUrgent', 'suddenEye']) ok(`urgent ${id} Yes: closed, even with the hearing question answered No`, G({ suddenEar: false, [id]: true }).ok === false && G({ suddenEar: false, [id]: true }).why === 'urgent');
{ const S = person(); set(S, 'suddenSight', true, NOW); set(S, 'suddenSight', undefined, NOW + MIN); S.senses.answers.suddenEar = false;
  ok('an urgent Yes taken back to blank: closed as pending', SE.listeningGate(S, true).why === 'pending'); }
const ui = src('js/hearing-ui.js'), sui = src('js/senses-ui.js');
ok('every way into a run goes through the one gate (render, start, after the sound loads, each key, finish)', (ui.match(/blocked\(\)/g) || []).length >= 4 && /if \(!g\.ok\)/.test(ui) && !/!hearingOn\(\) \|\| urgentNow\(\)\.length/.test(ui));
ok('the card on the symptoms page offers the practice only through the gate', /listeningGate\(X\.S/.test(sui) && /g\.ok \? '<button[^']*data-sehearing/.test(sui) && !/urgency\(st\(\)\.answers\)\.items\.length \? renderSenses\(\) : X\.go/.test(sui));
ok('each answer tap mirrors the urgent hold before it is saved', /SE\.syncSensesUrgent\(X\.S, s\.answeredAt\);[^\n]*\n\s*X\.persist\(\)/.test(sui));
// A full run, heard perfectly and heard not at all: the same words, no score, no change, no referral.
const play = right => { let r = HR.newRun({ practice: false, rand: () => 0.3 }); while (!r.done) r = HR.answer(r, right ? r.current : [9, 9, 9].map((d, i) => (r.current[i] === d ? 8 : d)), () => 0.3); return r; };
const best = play(true), worst = play(false);
ok('a complete run is stored-able whatever was heard', HR.isComplete(best) && HR.isComplete(worst) && best.srt !== worst.srt);
ok('what the person reads is the same for the best and the worst run, with no number', HR.meaning(best) === HR.meaning(worst) && !/\d/.test(HR.meaning(best)) && /cannot tell you how well you hear/.test(HR.meaning(best)));
ok('the practice note says it is not a hearing test and repeats the sudden-drop advice', /not a hearing test/.test(HR.NOTE) && /suddenly drops/.test(HR.NOTE) && /medical help immediately/.test(HR.NOTE) && /audiologist or your doctor/.test(HR.NOTE));
ok('no words from the practice read as a result: no normal, pass, fail, better, worse, dB or referral', !/\bnormal\b|\bpass(ed)?\b|\bfail(ed)?\b|better|worse|\bdB\b|book a hearing/i.test([HR.meaning(best), HR.meaning({ practice: true }), HR.NOTE].join(' ')));
{ const a = { noise: true, suddenEar: false }, before = JSON.stringify(SE.sensesPlan(a)), S = person(a); S.hearing = { runs: [{ at: NOW, srt: best.srt, practice: false, internal: true }] };
  ok('a finished practice run changes nothing in the plan: "Get your hearing checked" by an audiologist or doctor is still there', JSON.stringify(SE.sensesPlan(S.senses.answers)) === before && SE.sensesPlan(a).care.some(c => c.id === 'hearingTest' && /audiologist or your doctor/.test(c.body)));
  ok('a finished practice run never counts as an answer or lifts a hold', SE.urgency(S.senses.answers).unanswered.includes('suddenSight') && SE.areaStatus(S.senses.answers, 'ears').label === '2 of 4 answered'); }
ok('the hearing rules never read the practice runs, and the practice never writes an answer', !/S\.hearing|\.runs\b/.test(src('js/senses.js')) && !/senses\.answers\[[^\]]+\]\s*=|answers\.\w+\s*=/.test(ui));

/* ---------- 5. Age and permissions before any summary ---------- */
ok('under 18 by age band or by a stated age; an unknown age is not called a child', SE.isMinor({ ageBand: 'under18' }) && SE.isMinor({ age: 12 }) && SE.isMinor({ age: '17' }) && !SE.isMinor({ age: 18 }) && !SE.isMinor({}) && !SE.isMinor(null));
ok('a child with an age but no band gets the children\'s plan (daylight time) and not the reading-glasses line', SE.sensesPlan({ near: true }, { minor: SE.isMinor({ age: 12 }), age: 12 }).habits.some(h => h.id === 'outdoors') && !/from your 40s/.test(JSON.stringify(SE.sensesPlan({ near: true }, { minor: SE.isMinor({ age: 12 }), age: 12 }))));
ok('the screen takes the child rule from the profile through isMinor', /minor: SE\.isMinor\(X\.S\.profile\)/.test(sui));
ok('an urgent answer is urgent at any age (the escalation does not depend on age)', SE.sensesPlan({ suddenSight: true }, { minor: true, age: 12 }).doctor.some(d => /Seek emergency care now/.test(d)));
const T0 = NOW - 86400000;
const fam = (profile, share = true) => { const S = { profile: { ...profile }, cloud: { coach: 'Coach Test' } }, adult = { profile: { age: 40 }, cloud: S.cloud };
  F.save(adult, 'reported', [{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'heart', who: 'father', ageAt: 'before50' }], { kept: true, now: T0 });
  if (share) { F.setShareCoach(adult, true, T0); F.approveShare(adult, T0); const pay = F.shareForSync(adult); F.markShareSync(adult, pay, true, '', T0); }
  S.family = adult.family; return S; };
const adultS = fam({ age: 40 });
ok('control, adult who approved sharing: the history is read and the coach copy holds condition names only', F.history(adultS).status === 'reported' && JSON.stringify(F.forCoach(adultS).conditions) === JSON.stringify(['Diabetes', 'Heart attack or heart disease']) && !/mother|father|before50|type2/.test(JSON.stringify(F.forCoach(adultS))), F.forCoach(adultS));
ok('control, adult who never approved: nothing for the coach, nothing to sync', F.forCoach(fam({ age: 40 }, false)) === null && F.shareForSync(fam({ age: 40 }, false)) === undefined && F.shareStatus(fam({ age: 40 }, false)).state === 'off');
for (const [name, profile] of [['age 17', { age: 17 }], ['age unknown', {}], ['age blank with an adult band', { age: '', ageBand: '18+' }], ['under-18 band with no age', { ageBand: 'under18' }], ['under-18 band with an adult age', { age: 40, ageBand: 'under18' }], ['age 17 with an adult band', { age: 17, ageBand: '18+' }]]) {
  const S = fam(profile);
  ok(`${name}: not an adult, so no history, no doctor list, no tips, no blood-test list`, !F.isAdult(S) && F.history(S).status === 'unanswered' && F.history(S).rows.length === 0 && F.doctorList(S).length === 0 && F.emphasis(S).length === 0 && F.markersToAsk(S).length === 0 && F.getFamilySignals(S).on === false, [F.history(S).status, F.doctorList(S).length]);
  ok(`${name}: nothing is shared, no preview, and saving is refused`, F.forCoach(S) === null && F.sharePreview(S) === null && F.sharesCoach(S) === false && F.save({ profile }, 'reported', [{ k: 'diabetes', who: 'mother' }], { kept: true, now: NOW }) === null);
  ok(`${name}: a copy sent earlier is cleared from the coach at the next sync (null), never left alone`, F.shareForSync(S) === null, F.shareForSync(S));
}
ok('boundary: exactly 18 is an adult; 17.9 is not', F.isAdult({ profile: { age: 18 } }) && !F.isAdult({ profile: { age: 17.9 } }) && F.history(fam({ age: 18 })).status === 'reported');
ok('known under 18: no family tile at all (by age or by band); unknown age keeps the tile so the screen can ask', F.tile(fam({ age: 16 })) === null && F.tile(fam({ ageBand: 'under18' })) === null && F.tile({ profile: {} })?.go === 'family' && F.tile({ profile: {} }).value === null);
ok('the family screen checks the adult rule before it draws anything else', /if \(!F\.isAdult\(S\)\) \{[\s\S]{0,400}return;\s*\}\s*const h = F\.history\(S\)/.test(src('js/family-ui.js')));

console.log(`tw-senses: all ${n} pass`);
