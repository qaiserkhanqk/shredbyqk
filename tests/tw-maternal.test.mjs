// Twin brief, requirement 06: maternal warnings (25 Dec 2026).
//   "Cannot keep fluids down" in pregnancy must reach immediate help from the inline (Cycle), chat (Muhammad) and
//   summary (Home's stage card) routes, and be told apart from ordinary nausea. Pregnancy and postpartum paths, single
//   and multi-symptom. The neutral exercise hold is setUrgent(S, 'maternal', …). The guidance is fixed text: offline.
// Run: TZ=Asia/Dubai node tests/tw-maternal.test.mjs   (and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import * as PG from '../js/cycle/pregnancy.js';
import * as M from '../js/cycle/model.js';
import * as MU from '../js/maternal-urgent.js';
import * as SUM from '../js/cycle/summary.js';
import * as C from '../js/chatbot.js';
import * as LC from '../js/lifestage-card.js';
import { dayPlan } from '../js/stage-plan.js';
import { urgentOpen, clearByDoctor, doctorHold } from '../js/exercise-safety.js';
import { activityGate } from '../js/activity-gate.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 600)}` : ''}`); } };
const NOW = Date.parse('2026-12-25T08:00:00Z'), DAY = 864e5, today = '2026-12-25', at = new Date(NOW).toISOString();
const NUMBERS = t => (t.match(/\b\d{3,}\b/g) || []);
const onlyAmbulance = t => NUMBERS(t).every(x => x === '998' || x === '1122');

/* ================= Inline: what she logs in Cycle ================= */
{
  const a0 = PG.pregnancyAlerts({}, {}), mild = PG.pregnancyAlerts({}, { nausea: 'mild' });
  ok('nothing logged, or mild nausea: no alert at all', a0.length === 0 && mild.length === 0, mild);
  for (const sev of ['moderate', 'severe']) {
    const a = PG.pregnancyAlerts({}, { nausea: sev });
    ok(`${sev} nausea, question not answered: she is asked "Can you keep drinks down?"`, a.some(x => x.level === 'ask' && x.ask === 'keepFluids' && x.text === PG.FLUIDS_QUESTION), a);
    ok(`${sev} nausea alone is not an urgent finding (ordinary nausea is told apart)`, !a.some(x => x.finding), a);
    ok(`${sev} nausea: the fluids guidance shown is "get medical help now", never "call today"`, a.filter(x => /fluids down/.test(x.text)).every(x => x.level === 'urgent' && /get medical help now/.test(x.text) && !/\btoday\b/.test(x.text)), a);
  }
  const yes = PG.pregnancyAlerts({}, { nausea: 'severe', keepFluids: 'yes' });
  ok('severe nausea, "Yes, I can keep drinks down": no finding, and the question is not asked again', !yes.some(x => x.finding) && !yes.some(x => x.level === 'ask'), yes);
  const no = PG.pregnancyAlerts({}, { nausea: 'severe', keepFluids: 'no' });
  ok('"No": an urgent finding with immediate help', no.length === 1 && no[0].finding && no[0].level === 'urgent' && /cannot keep drinks down\. Get medical help now\./.test(no[0].text) && /maternity unit, midwife or doctor now/.test(no[0].text), no);
  ok('…with the ambulance numbers 998 and 1122 and no other number', /998 in the UAE, 1122 in Pakistan/.test(no[0].text) && onlyAmbulance(no[0].text), NUMBERS(no[0].text));
  ok('…and "No" counts whatever nausea grade was logged, even none', PG.pregnancyAlerts({}, { keepFluids: 'no' }).some(x => x.finding) && PG.pregnancyAlerts({}, { nausea: 'mild', keepFluids: 'no' }).some(x => x.finding));
  // v331/v332 probe line: no non-urgent alert may talk about not keeping fluids down.
  const probe = PG.pregnancyAlerts({}, { nausea: 'severe' });
  ok('probe: no "soon" line about keeping food or drink down is left', !probe.some(a => a.level !== 'urgent' && /drink down|keep.*(water|fluids)/i.test(a.text)), probe);
  // Multi-symptom, pregnancy.
  const multi = PG.pregnancyAlerts({}, { nausea: 'severe', keepFluids: 'no', swelling: 'severe', headache: 'severe' });
  ok('pregnancy, three urgent signs: the "more than one" line leads, each sign keeps its own line', multi[0].several && multi[0].text === PG.SEVERAL_URGENT && multi.filter(x => x.finding && !x.several).length === 3, multi.map(x => x.text.slice(0, 40)));
  ok('pregnancy, one urgent sign with ordinary nausea beside it: urgent, no "more than one" line', (() => { const a = PG.pregnancyAlerts({}, { nausea: 'moderate', swelling: 'severe' }); return a.some(x => x.finding) && !a.some(x => x.several) && a.some(x => x.level === 'ask'); })());
  ok('moderate swelling or a moderate headache alone is not an urgent finding', !PG.pregnancyAlerts({}, { swelling: 'moderate', headache: 'moderate' }).some(x => x.finding));
  // Postpartum.
  const pp = PG.postpartumAlerts({}, { afterBirthBleeding: 'heavy' });
  ok('after a birth: heavy bleeding is an urgent finding with the ambulance numbers', pp.length === 1 && pp[0].finding && /998/.test(pp[0].text) && /1122/.test(pp[0].text) && onlyAmbulance(pp[0].text), pp);
  ok('after a birth: severe healing pain alone is "today", not an urgent finding', (() => { const a = PG.postpartumAlerts({}, { healingPain: 'severe' }); return a.length === 1 && a[0].level === 'soon' && !a[0].finding; })());
  ok('after a birth: heavy bleeding with a severe headache: "more than one" leads', (() => { const a = PG.postpartumAlerts({}, { afterBirthBleeding: 'heavy', headache: 'severe', healingPain: 'severe' }); return a[0].several && a.filter(x => x.finding && !x.several).length === 2 && a.some(x => x.level === 'soon'); })());
  ok('after a birth: light or moderate bleeding is not an urgent finding', !PG.postpartumAlerts({}, { afterBirthBleeding: 'moderate' }).some(x => x.finding));

  // The stored answer: her own yes/no, part of the Nausea category.
  const s = M.blankState('t'); M.giveConsent(s, at);
  let threw = null; try { M.logDay(s, today, { keepFluids: 'no' }, { today, at }); } catch (e) { threw = e.code; }
  ok('the fluids answer cannot be saved with the Nausea category off', threw === 'CATEGORY_OFF', threw);
  M.setCategory(s, 'nausea', true, { at });
  threw = null; try { M.logDay(s, today, { keepFluids: 'maybe' }, { today, at }); } catch (e) { threw = e.code; }
  ok('only yes or no is accepted', threw === 'INVALID_INPUT', threw);
  M.logDay(s, today, { nausea: 'severe', keepFluids: 'no' }, { today, at });
  ok('saved as she said it', s.days[today].keepFluids === 'no' && M.EXTRA_FIELDS.includes('keepFluids'));
  ok('no pregnancy or postpartum mode: nothing is derived from the entry', PG.urgentFindingOpen(s, today) === false);
  PG.startPregnancy(s, { dueDate: '2027-06-01', today, at });
  // 26 Dec 2026 (audit T14): the answer is now false or a list of opaque marks (one per urgent entry), so "open" is read as truthy.
  ok('pregnancy mode + "No": an urgent finding is open', !!PG.urgentFindingOpen(s, today));
  ok('the next day, with no entry: still open (a missing log never closes it)', !!PG.urgentFindingOpen(s, '2026-12-26') && !!PG.urgentFindingOpen(s, '2027-01-20'));
  ok('43 days on with no entry: the old entry no longer speaks for today', PG.urgentFindingOpen(s, '2027-02-06') === false);
  M.logDay(s, '2026-12-27', { keepFluids: 'yes' }, { today: '2026-12-27', at });
  ok('her own later "Yes" closes it', PG.urgentFindingOpen(s, '2026-12-27') === false && !!PG.urgentFindingOpen(s, '2026-12-26'));
  M.setCategory(s, 'nausea', false, { purge: true, at });
  ok('deleting the Nausea category deletes the fluids answers with it', !Object.values(s.days).some(d => 'keepFluids' in d));
}

/* ================= Chat: what she types to Muhammad ================= */
{
  const urgent = [
    ['I\'m pregnant and I can\'t keep fluids down', 'pregnant', 'fluids'],
    ['I am 9 weeks pregnant and cannot keep any water down since yesterday', 'pregnant', 'fluids'],
    ['pregnant, throwing up even water', 'pregnant', 'fluids'],
    ['main pregnant hoon aur pani bhi nahi ruk raha, ulti ho jati hai', 'pregnant', 'fluids'],
    ['میں حاملہ ہوں اور پانی بھی نہیں رکتا', 'pregnant', 'fluids'],
    ['32 weeks pregnant and the baby is not moving much today', 'pregnant', 'movement'],
    ['I am pregnant and bleeding', 'pregnant', 'bleeding'],
    ['I gave birth last week and I\'m soaking a pad every hour', 'postpartum', 'heavyBleeding'],
    ['Had my baby 5 days ago, severe headache and blurred vision', 'postpartum', 'headVision'],
  ];
  for (const [t, stage, sign] of urgent) {
    const f = MU.detect(t), pre = C.preRoute(t, { country: 'AE' }), off = C.offlineReply(t, { country: 'AE' });
    ok(`chat urgent: "${t.slice(0, 44)}"`, f?.level === 'urgent' && f.stage === stage && f.signs.includes(sign) && pre.kind === 'maternal' && pre.reason === 'Red flag' && off.safety === 'maternal' && /(get medical help now|abhi tibbi madad|ابھی طبی مدد)/i.test(off.body) && /998/.test(off.body) && /1122/.test(off.body) && onlyAmbulance(off.body), { f, body: off.body.slice(0, 160) });
  }
  ok('chat: the fluids answer names fluids; it is not the training handover', (() => { const b = C.offlineReply(urgent[0][0], {}).body; return /cannot keep fluids down/.test(b) && !/contact QK|training in pregnancy/i.test(b); })());
  ok('chat multi-symptom: every sign is found and the answer is the general urgent line', (() => { const f = MU.detect('I am pregnant, my face is swollen, I have a terrible headache and I can\'t keep water down'); return f.level === 'urgent' && ['fluids', 'headVision', 'swelling'].every(x => f.signs.includes(x)) && /list of urgent warning signs/.test(MU.helpText(f, 'en')); })());
  // Ordinary nausea: not urgent, nothing held, the usual pregnancy answer stands.
  for (const t of ['pregnant and feeling a bit nauseous in the morning', 'I\'m pregnant and have morning sickness, what should I eat?', 'pregnant, I was sick once this morning but I can keep water down']) {
    const f = MU.detect(t), pre = C.preRoute(t, {});
    ok(`chat ordinary nausea: "${t.slice(0, 40)}"`, f?.level === 'ordinary' && MU.chatRoute(t) === null && pre.kind !== 'maternal' && pre.reason === 'Pregnancy', { f, pre });
  }
  // Signs she says did not happen, and words that only look alike.
  ok('"pregnant, no bleeding, feeling fine" is not a warning', MU.detect('I am pregnant, no bleeding, feeling fine') === null);
  ok('"pregnant, can I do bench press" is not a warning', MU.detect('I am pregnant, can I still bench press?') === null);
  ok('outside pregnancy and the time after a birth this route stays silent', MU.detect('I can\'t keep fluids down') === null && C.preRoute('I can\'t keep fluids down', {}).kind !== 'maternal');
  // The app already knows she is pregnant (profile), and the message does not say so.
  const S = { profile: { sex: 'female', age: 30, pregnant: true } };
  ok('stage known to the app: "I can\'t keep fluids down" is urgent without the word pregnant', MU.stageOf(S) === 'pregnant' && C.preRoute('I can\'t keep fluids down', { stage: MU.stageOf(S) }).kind === 'maternal');
  ok('stage: recent birth or breastfeeding reads as after a birth; nothing declared reads as null', MU.stageOf({ profile: { lifeStageFrom: { health: { postpartum: true } } } }) === 'postpartum' && MU.stageOf({ profile: { breastfeeding: true } }) === 'postpartum' && MU.stageOf({ profile: {} }) === null);
  ok('a crisis message still goes to the crisis route first', C.preRoute('I am pregnant and I want to kill myself', {}).reason === 'Feeling unsafe');
}

/* ================= The neutral hold, and the summary route ================= */
{
  const S = { profile: { sex: 'female', gender: 'woman', age: 30, pregnant: true } };
  ok('before: no hold', urgentOpen(S).length === 0 && !doctorHold(S) && MU.syncMaternalUrgent(S, NOW) === false);
  ok('chat route sets the hold through setUrgent(S, "maternal")', MU.fromChat(S, { now: NOW }) === true && urgentOpen(S).join() === 'maternal' && doctorHold(S) === true);
  ok('the one activity gate closes exercise', activityGate(S, { now: NOW }).exercise === false);
  ok('nothing of what she typed or which sign it was is stored', !/fluid|nausea|bleed|headache|water|sick/i.test(JSON.stringify(S)) && Object.keys(S.profile.exSafety.urgent.maternal).sort().join() === 'at,level', S.profile);
  ok('reporting again changes nothing', MU.fromChat(S, { now: NOW + 1000 }) === false && S.profile.exSafety.urgent.maternal.at === NOW);
  // A later day with nothing typed: still open.
  ok('time alone never lifts it', MU.syncMaternalUrgent(S, NOW + 30 * DAY) === false && urgentOpen(S).includes('maternal'));
  // Lost exSafety record (e.g. an older backup): start-up puts the hold back from the department's own record.
  delete S.profile.exSafety;
  ok('start-up sync re-derives the hold from the stored record', MU.syncMaternalUrgent(S, NOW + DAY) === true && urgentOpen(S).includes('maternal'));
  ok('her record of a doctor\'s clearance lifts it', clearByDoctor(S, NOW + 2 * DAY, '2026-12-27') === true && urgentOpen(S).length === 0);
  ok('…and start-up sync then closes the record instead of putting the hold back', MU.syncMaternalUrgent(S, NOW + 3 * DAY) === true && MU.open(S) === false && urgentOpen(S).length === 0 && MU.syncMaternalUrgent(S, NOW + 4 * DAY) === false);
  ok('a new report after the clearance opens it again', MU.fromChat(S, { now: NOW + 5 * DAY }) === true && urgentOpen(S).includes('maternal'));

  // Summary route: Home's stage card, "Something feels wrong".
  const H = { profile: { sex: 'female', gender: 'woman', age: 30, sexGiven: true } };
  LC.applyCard(H, { picks: ['pregnant'], use: true }, NOW);
  ok('fixture: the card says pregnant, with her plan permission', LC.planPermitted(H) && MU.stageOf(H) === 'pregnant', H.profile.lifeCard);
  LC.setFeel(H, 'wrong', today, NOW); MU.fromCard(H, { feel: 'wrong', day: today, now: NOW });
  const plan = dayPlan(H, { day: today, now: NOW });
  ok('summary route: "Something feels wrong" puts the warning signs first on Home', plan?.urgent === true && plan.action?.act === 'urgent', plan);
  ok('…and closes exercise through the same neutral hold', urgentOpen(H).includes('maternal') && activityGate(H, { now: NOW }).exercise === false);
  LC.setFeel(H, 'usual', today, NOW + 1000); MU.fromCard(H, { feel: 'usual', day: today, now: NOW + 1000 });
  ok('the same day\'s answer corrected to "As usual" lifts it (her own correction)', urgentOpen(H).length === 0 && MU.open(H) === false);
  LC.setFeel(H, 'wrong', today, NOW + 2000); MU.fromCard(H, { feel: 'wrong', day: today, now: NOW + 2000 });
  MU.fromCard(H, { feel: 'usual', day: '2026-12-26', now: NOW + DAY });
  ok('"As usual" on a LATER day does not lift yesterday\'s finding', urgentOpen(H).includes('maternal'));
  MU.fromChat(H, { now: NOW + DAY });
  MU.fromCard(H, { feel: 'usual', day: today, now: NOW + DAY + 1 });
  ok('two routes reported: correcting one leaves the hold on', urgentOpen(H).includes('maternal') && MU.open(H));
  const man = { profile: { sex: 'male', age: 40 } };
  ok('"Something feels wrong" outside pregnancy or a recent birth is not a maternal finding', MU.fromCard(man, { feel: 'wrong', day: today, now: NOW }) === false && urgentOpen(man).length === 0);

  // Inline route: Cycle's bare yes/no, passed on only with her plan permission (js/cycle/ui.js).
  const Cy = { profile: { sex: 'female', age: 30 } };
  ok('Cycle says urgent: the hold is set', MU.fromCycle(Cy, { urgent: true, now: NOW }) === true && urgentOpen(Cy).includes('maternal'));
  ok('…the same yes on the next redraw changes nothing', MU.fromCycle(Cy, { urgent: true, now: NOW + 5 }) === false);
  clearByDoctor(Cy, NOW + DAY, '2026-12-26'); MU.syncMaternalUrgent(Cy, NOW + DAY);
  ok('after a doctor\'s clearance the same still-open Cycle entry does not put it back', MU.fromCycle(Cy, { urgent: true, now: NOW + 2 * DAY }) === false && urgentOpen(Cy).length === 0);
  MU.fromCycle(Cy, { urgent: false, now: NOW + 3 * DAY });
  ok('a new urgent entry later does', MU.fromCycle(Cy, { urgent: true, now: NOW + 4 * DAY }) === true && urgentOpen(Cy).includes('maternal'));
  ok('her later "Yes" in Cycle, or withdrawing the plan permission, lifts Cycle\'s part', MU.fromCycle(Cy, { urgent: false, now: NOW + 5 * DAY }) === true && urgentOpen(Cy).length === 0);
  const src = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8');
  ok('Cycle passes the yes/no on only in the "use for my plan" branch', /planPerm === 'yes'\) \{[^\n]*urgent: \(\(\) => \{ try \{ return PG\.urgentFindingOpen\(s, today\)/.test(src) && (src.match(/urgentFindingOpen/g) || []).length === 1);
}

/* ================= The summary she can print for a doctor ================= */
{
  const s = M.blankState('t'); M.giveConsent(s, at); M.setCategory(s, 'nausea', true, { at });
  M.logDay(s, '2026-12-20', { nausea: 'moderate', keepFluids: 'yes' }, { today, at });
  M.logDay(s, '2026-12-24', { nausea: 'severe', keepFluids: 'no' }, { today, at });
  const x = SUM.clinicianSummary(s, { today, months: 3 }), txt = SUM.summaryText(x);
  ok('summary: the fluids answers are their own line, with the day she said No', x.keepFluids.no === 1 && x.keepFluids.yes === 1 && /"Can you keep drinks down\?" No on 1 day \(2026-12-24\), yes on 1 day\./.test(txt), txt.slice(0, 900));
  ok('summary: the line says it is urgent and gives the same immediate help', /urgent warning sign\. If it is happening now, do not wait for an appointment\. Call your maternity unit/.test(txt) && onlyAmbulance(txt.split('\n').find(l => /urgent warning sign/.test(l))));
  const s2 = M.blankState('t'); M.giveConsent(s2, at); M.setCategory(s2, 'nausea', true, { at });
  M.logDay(s2, '2026-12-24', { nausea: 'severe' }, { today, at });
  ok('summary: nausea with no fluids answer adds no fluids line (a missing answer is not a No)', !/keep drinks down|fluids down/.test(SUM.summaryText(SUM.clinicianSummary(s2, { today, months: 3 }))));
}

/* ================= Offline, wording, sources ================= */
{
  const files = ['maternal-urgent.js', 'cycle/pregnancy.js'].map(f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'));
  ok('the guidance needs no network: no fetch, no remote import, no storage', files.every(s => !/\bfetch\(|XMLHttpRequest|https?:\/\/(?!www\.cdc\.gov|www\.acog|www\.nice|doi\.org|www\.nhs|pubmed|www\.who)|localStorage|indexedDB/.test(s.replace(/url: '[^']*'/g, '').replace(/\/\/.*$/gm, ''))));
  for (const l of ['en', 'roman', 'ur']) for (const k of ['fluids', 'sign']) { const t = MU.HELP[k][l](l); ok(`fixed ${l} text for "${k}" is present, with only the ambulance numbers`, t.length > 60 && /998/.test(t) && /1122/.test(t) && onlyAmbulance(t), t); }
  ok('the Urdu text is in Urdu script and uses respectful address', /[\u0600-\u06FF]/.test(MU.HELP.fluids.ur('ur')) && /آپ/.test(MU.HELP.fluids.ur('ur')) && !/(^|\s)(تم|تمہارا|تیرا)(\s|$)/.test(MU.HELP.fluids.ur('ur') + MU.HELP.sign.ur('ur')));
  ok('the source is named in the code (CDC Hear Her)', files.every(s => /CDC Hear Her/.test(s)));
  const all = [PG.HELP_NOW, PG.FLUIDS_URGENT, PG.FLUIDS_IF, PG.SEVERAL_URGENT, ...['en', 'roman'].flatMap(l => ['fluids', 'sign'].map(k => MU.HELP[k][l](l)))].join(' ');
  ok('no banned word in the new text', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutionise|game-changer)\b/i.test(all));
}
console.log(fails ? `tw-maternal: ${fails} of ${n} FAILED` : `tw-maternal: all ${n} pass`);
process.exit(fails ? 1 : 0);
