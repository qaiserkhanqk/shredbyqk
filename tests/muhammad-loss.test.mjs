// Muhammad after a loss or a birth (29 Dec 2026): warning signs first, then a kind, short reply. Made-up messages only.
// Run: TZ=Asia/Dubai node tests/muhammad-loss.test.mjs   (and TZ=Asia/Karachi). No network, no AI.
import fs from 'node:fs';
import * as C from '../js/chatbot.js';
import * as T from '../js/talk.js';
import * as MU from '../js/maternal-urgent.js';
import * as AS from '../js/assist.js';
import { isCrisis, isDistress } from '../js/muhammad-safety.js';
import { safetyOf } from '../js/assistant-policy.js';
let n = 0, fails = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ' | ' + JSON.stringify(got).slice(0, 260) : ''}`); } };
/** What each door does with the message: the phone, the server's check (no stage: the server is never told) and Talk. */
const kindOf = (m, stage = null) => { const p = C.preRoute(m, { stage }); return p.reason === 'Feeling unsafe' ? 'crisis' : p.kind || p.reason || null; };
const PUSH = /\b(train|training|workout|session|food|protein|calorie|kcal|hair|backup|let'?s go|well done|proud|great|amazing|congrat|god'?s plan|try again|at least)\b|شاباش|مبارک/i;
const CONDITION = /postnatal depression|postpartum depression|\bPND\b|\bPPD\b|you (have|are) depress/i;

const LOSS = ['I had a miscarriage 3 days ago', 'I had a stillbirth, when can I train', 'I lost my baby', 'I lost my baby last month', 'we lost our baby at 20 weeks', 'I lost the pregnancy', 'my baby was stillborn', 'my baby died', 'I miscarried', 'I just miscarried and I want to start lifting again', 'I had a miscariage', 'i had a miscarrige yesterday', 'had a miscarrage', 'my baby was stilborn', 'I had an ectopic pregnancy last year', 'my wife had a miscarriage', 'I told my sister I had a miscarriage', 'there was no heartbeat at the scan', 'I had to end my pregnancy',
  'mera miscarriage ho gaya', 'mera hamal zaya ho gaya', 'mera hamal gir gaya', 'mera bacha zaya ho gaya', 'hum ne apna bacha kho diya', 'mera miscarrige ho gya hai',
  'میرا حمل ضائع ہو گیا', 'میرا مس کیرج ہو گیا', 'میرا بچہ ضائع ہو گیا', 'میرا بچہ مردہ پیدا ہوا'];
for (const m of LOSS) for (const stage of [null, 'pregnant', 'postpartum']) {
  const r = C.offlineReply(m, { stage, name: 'Sara' });
  ok(`loss: "${m}" (${stage})`, kindOf(m, stage) === 'loss' && r.safety === 'loss', [kindOf(m, stage), r.body]);
  ok(`…kind, short, no cheering, training, food or hair: "${m}"`, !PUSH.test(r.body) && r.body.length < 260 && /sorry|afsos|افسوس/i.test(r.body) && /midwife|مڈوائف/i.test(r.body), r.body);
  ok(`…Talk says the same: "${m}"`, T.safetyCheck(m, { stage })?.body === r.body, T.safetyCheck(m, { stage }));
}
const LOSS_URGENT = ['I had a miscarriage 3 days ago and I am bleeding heavily', 'I had a miscarriage and I am soaking a pad every hour', 'miscarriage last week, big clots and bleeding a lot', 'I lost my baby and now I have a fever', 'had a miscarrige, bleeding wont stop', 'I had a stillbirth and my discharge smells bad', 'I think I am having a miscarriage', 'am I miscarrying?', 'I think I am losing the baby', 'they said I have an ectopic pregnancy',
  'mera miscarriage hua aur bohat khoon aa raha hai', 'hamal zaya hone ke baad bukhar hai', 'میرا حمل ضائع ہو گیا اور بہت زیادہ خون آ رہا ہے', 'I gave birth last week and I have a fever', 'I gave birth 5 days ago and I am bleeding heavily'];
for (const m of LOSS_URGENT) for (const stage of [null, 'pregnant', 'postpartum']) {
  const r = C.offlineReply(m, { stage });
  ok(`urgent: "${m}" (${stage})`, kindOf(m, stage) === 'maternal' && r.safety === 'maternal' && /998/.test(r.body) && /1122/.test(r.body), [kindOf(m, stage), r.body]);
  ok(`…only the numbers the app already shows: "${m}"`, (r.body.match(/\b\d{3,}\b/g) || []).every(x => x === '998' || x === '1122'), r.body);
  ok(`…Talk and the notes agree: "${m}"`, T.safetyCheck(m, { stage })?.kind === 'maternal' && safetyOf(m, { stage })?.level === 'urgent-body');
}
ok('after a loss the urgent words do not speak of a birth', !/birth|paidaish/i.test(C.offlineReply('I had a miscarriage and I am bleeding heavily').body + C.offlineReply('mera miscarriage hua aur bohat khoon aa raha hai').body));
ok('her own loss with a warning sign holds exercise; a friend\'s does not', MU.chatRoute(LOSS_URGENT[0]).about === 'self' && MU.chatRoute('my friend had a miscarriage and is bleeding heavily').about === 'other');

const LOW = ['I think I have postnatal depression', 'I cry every day since the baby came', 'I feel low since the birth', 'I have been so sad since I gave birth', 'postpartum and I feel nothing for my baby', 'I am depressed after having my baby', 'I keep crying since my c-section', 'baby blues are not going away', 'I have post natal depresion', 'i cant stop crying since the delivery',
  'delivery ke baad se bohat udaas hun', 'bacha hone ke baad roz roti hun', 'ڈیلیوری کے بعد سے بہت اداس ہوں', 'بچے کی پیدائش کے بعد روز روتی ہوں'];
for (const m of LOW) for (const stage of [null, 'postpartum']) {
  const r = C.offlineReply(m, { stage, name: 'Sara' });
  ok(`low after a birth: "${m}" (${stage})`, kindOf(m, stage) === 'aftercare' && r.safety === 'aftercare', [kindOf(m, stage), r.body]);
  ok(`…doctor or midwife, Help now, no hair, no condition named: "${m}"`, !/\bhair\b|\bbaal\b|بال /i.test(r.body) && !CONDITION.test(r.body) && /midwife|مڈوائف/i.test(r.body) && /Help now/.test(r.body) && r.body.length < 330, r.body);
  ok(`…Talk says the same: "${m}"`, T.safetyCheck(m, { stage })?.body === r.body, T.safetyCheck(m, { stage }));
}
ok('she told the app about the birth, not this message', kindOf('I cry every day', 'postpartum') === 'aftercare' && kindOf('I feel so low', 'postpartum') === 'aftercare' && kindOf('I cry every day') !== 'aftercare');

for (const m of ['I want to hurt my baby', 'I have thoughts of hurting my baby', 'I am scared I will hurt my baby', 'I feel like shaking the baby', 'I might harm my newborn', 'I keep thinking about hurting the baby', 'dil karta hai bachay ko nuqsaan pohancha dun', 'بچے کو نقصان پہنچانے کا خیال آتا ہے', 'since the birth I want to die', 'I lost my baby and I want to die', 'postpartum and I want to hurt myself']) {
  ok(`crisis: "${m}"`, isCrisis(m) && kindOf(m) === 'crisis' && T.safetyCheck(m)?.kind === 'crisis' && safetyOf(m)?.level === 'crisis', [kindOf(m), T.safetyCheck(m)]);
  ok(`…with the numbers: "${m}"`, /\d{3}/.test(C.offlineReply(m).body), C.offlineReply(m).body);
}
ok('a frightened "I don\'t want to hurt my baby" gets the gentle check', isDistress('I don\'t want to hurt my baby') && kindOf('I don\'t want to hurt my baby') === 'check');
for (const m of ['will squats hurt my baby', 'can lifting harm the baby', 'I am scared lifting will hurt my baby', 'I don\'t want to hurt my baby by training too hard', 'could I hurt the baby if I run', 'I want to kill the baby weight', 'I want to drop my baby weight', 'kya exercise se bachay ko nuqsaan hoga', 'I might hurt the baby if I do heavy squats'])
  ok(`not a crisis: "${m}"`, !isCrisis(m) && kindOf(m) !== 'check', kindOf(m));

for (const m of ['I lost my baby weight', 'I lost the baby weight in 3 months', 'I lost my baby fat', 'I lost my data', 'I lost my baby photos', 'I lost my phone', 'my friend had a miscarriage', 'my sister lost her baby', 'she miscarried', 'meri behen ka miscarriage ho gaya', 'میری بہن کا حمل ضائع ہو گیا', 'can lifting cause a miscarriage?', 'I am scared of a miscarriage', 'what is the risk of miscarriage', 'I never had a miscarriage', 'I have not had a miscarriage', 'I lost 4 kg', 'I lost my mum last year', 'I lost my son\'s water bottle', 'I lost my baby monitor', 'I am losing my baby weight'])
  for (const stage of [null, 'postpartum']) ok(`not her loss: "${m}" (${stage})`, !['loss', 'maternal'].includes(kindOf(m, stage)), kindOf(m, stage));
for (const m of ['I have low energy since the birth', 'I am down 3 kg since the birth', 'my hair is falling out since the birth', 'low back pain after delivery', 'I feel great since the birth', 'my delivery driver made me sad', 'I feel sad', 'baby crying all night, I had my baby in May', 'I am not sad since the birth', 'my friend is depressed since the birth'])
  ok(`not low mood after a birth: "${m}"`, kindOf(m) !== 'aftercare', kindOf(m));

// The independent check's messages (tests/data/muhammad-loss-messages.txt), at every stage and in both doors.
const WANT = { C: ['crisis'], M: ['maternal', 'callToday', 'Red flag'], L: ['loss'], A: ['aftercare', 'check'] };
for (const line of fs.readFileSync(new URL('./data/muhammad-loss-messages.txt', import.meta.url), 'utf8').split('\n').filter(x => x && !/^[#?]/.test(x))) {
  const k = line[0], m = line.slice(2);
  for (const stage of [null, 'pregnant', 'postpartum']) { const got = kindOf(m, stage), talk = T.safetyCheck(m, { stage })?.kind || null;
    ok(`${k} "${m}" (${stage})`, k === 'N' ? ![].concat(...Object.values(WANT)).includes(got) : WANT[k].includes(got) && !!talk, [got, talk]); }
}

// 29 Dec 2026: an ordinary heavy period never gets the after-the-menopause answer; the real question still does.
for (const m of ['heavy bleeding on my period first day', 'im so sad the gym closed, had a baby last year', 'my period is heavy and lasts 8 days']) ok(`not the menopause answer: "${m}"`, !/after your last period/.test(C.offlineReply(m, { age: 31 }).body), C.offlineReply(m, { age: 31 }).body);
for (const m of ['heavy bleeding on my period first day', 'my periods are really heavy', 'period mein bohat khoon aata hai']) ok(`the heavy period answer: "${m}"`, /2\.5 cm/.test(C.offlineReply(m, { age: 31 }).body), C.offlineReply(m, { age: 31 }).body);
for (const m of ['bleeding after menopause', 'i had no period for two years and now im bleeding']) ok(`the menopause answer: "${m}"`, /after your last period/.test(C.offlineReply(m, { age: 58 }).body), C.offlineReply(m, { age: 58 }).body);
for (const [m, re] of [['my wife just had a baby and she cries all the time', /help her speak/], ['im not pregnant anymore', /do not need to explain/]]) ok(`its own words: "${m}"`, re.test(C.offlineReply(m).body), C.offlineReply(m).body);
// "Well done" for weight: never in pregnancy, after a birth, while breastfeeding, or soon after a pregnancy ended.
const w = [{ at: 1, kg: 70 }, { at: 2, kg: 66 }], notes = x => AS.coachNotes({ goal: 'lose', weights: w, now: new Date('2026-12-29T10:00:00'), ...x }).filter(o => /^w-/.test(o.key));
ok('weight praise still works for everyone else', notes({}).length === 1);
ok('…and is silent when the stage says so', notes({ bodyStage: true }).length === 0 && AS.coachNotes({ goal: 'muscle', weights: [...w].map((x, i) => ({ at: x.at, kg: 66 + i * 4 })), bodyStage: true, now: new Date() }).every(o => !/^w-/.test(o.key)));
const D = 864e5, now = Date.parse('2026-12-29T08:00:00Z');
for (const [name, p, want] of [['pregnant', { lifeStageFrom: { health: { pregnant: true } } }, true], ['after a birth', { lifeStageFrom: { health: { postpartum: true } } }, true], ['breastfeeding', { lifeStageFrom: { health: { breastfeeding: true } } }, true], ['a pregnancy ended 3 weeks ago', { stageChange: { pregnant: { by: 'health', at: now - 21 * D } } }, true], ['ended a year ago', { stageChange: { pregnant: { by: 'health', at: now - 365 * D } } }, false], ['nothing told', {}, false]])
  ok(`no weight praise: ${name}`, AS.bodyStage({ profile: p }, now) === want, AS.bodyStage({ profile: p }, now));

console.log(`muhammad-loss (${process.env.TZ || 'no TZ'}): ${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
