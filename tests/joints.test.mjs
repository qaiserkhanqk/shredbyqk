// Joints, flares and medicines (js/joints.js). Run: node tests/joints.test.mjs
import * as JT from '../js/joints.js';
import { OXFORD, OXFORD_LICENCE } from '../js/joints-proms-data.js';
import { planChannel, CHANNELS } from '../js/localnotify.js';
import { rehabRecord, recordCsv } from '../js/rehab-share.js';
import fs from 'fs';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const throws = f => { try { f(); return false; } catch { return true; } };
const NOW = new Date(2026, 11, 10, 15, 0).getTime(), TODAY = JT.dateKey(NOW);
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }; };

// 1. Diary
{
  const J = JT.ensure({});
  const e = JT.logDay(J, { pain: '4', stiffMin: '30', fatigue: 6, swelling: true, sleep: 5, stress: 3, note: 'long day' }, NOW);
  check('diary saves one entry per day with every field', J.diary[TODAY] === e && e.pain === 4 && e.stiffMin === 30 && e.swelling === true && e.note === 'long day');
  JT.logDay(J, { pain: 2 }, NOW);
  check('saving the same day replaces it', Object.keys(J.diary).length === 1 && J.diary[TODAY].pain === 2 && J.diary[TODAY].stiffMin == null);
  check('pain outside 0–10 is refused', throws(() => JT.logDay(J, { pain: 11 }, NOW)));
  check('stiffness must be whole minutes 0–720', throws(() => JT.logDay(J, { stiffMin: -5 }, NOW)) && throws(() => JT.logDay(J, { stiffMin: 1000 }, NOW)));
  check('an empty entry is refused', throws(() => JT.logDay(J, {}, NOW)));
  check('a future day is refused', throws(() => JT.logDay(J, { date: JT.addDays(TODAY, 3), pain: 1 }, NOW)));
  JT.startFlare(J, TODAY, NOW);
  check('a second open flare is refused', throws(() => JT.startFlare(J, TODAY, NOW)));
  check('a flare cannot end before it started', throws(() => JT.endFlare(J, JT.addDays(TODAY, -1), NOW)));
  JT.endFlare(J, TODAY, NOW);
  check('flare start and end are kept', J.flares.length === 1 && J.flares[0].end === TODAY && !JT.openFlare(J));
}
// Build-up: patterns only, needs 2 flares with enough days.
{
  const J = JT.ensure({}), start = JT.addDays(TODAY, -90);
  const flares = [JT.addDays(start, 30), JT.addDays(start, 60)];
  for (let i = 0; i < 88; i++) {
    const k = JT.addDays(start, i), before = flares.some(f => k >= JT.addDays(f, -7) && k < f), inF = flares.some(f => k >= f && k <= JT.addDays(f, 4));
    JT.logDay(J, { date: k, pain: before ? 6 : inF ? 8 : 2, stiffMin: before ? 60 : 15, fatigue: 3, sleep: before ? 3 : 7, stress: 4, swelling: false }, NOW);
  }
  let b = JT.buildUp(J, { now: NOW });
  check('build-up is not shown before any flare is marked', !b.ready && /Needs at least 2 flares/.test(b.need));
  JT.startFlare(J, flares[0], NOW); JT.endFlare(J, JT.addDays(flares[0], 4), NOW);
  check('one flare is not enough', !JT.buildUp(J, { now: NOW }).ready);
  JT.startFlare(J, flares[1], NOW); JT.endFlare(J, JT.addDays(flares[1], 4), NOW);
  b = JT.buildUp(J, { now: NOW });
  const pain = b.measures.find(m => m.key === 'pain'), sleep = b.measures.find(m => m.key === 'sleep'), tired = b.measures.find(m => m.key === 'fatigue');
  check('two flares: the week before is compared with usual days', b.ready && b.flaresUsed === 2 && pain.before === 6 && pain.usual === 2 && pain.dir === 'higher' && sleep.dir === 'lower' && tired.dir === 'similar');
  check('day-by-day averages before flares', pain.byDay.length === 7 && pain.byDay.every(v => v === 6));
  const words = JT.buildUpWords(b).join(' ') + ' ' + JT.BUILDUP_NOTE;
  check('build-up words say patterns, never causes or predictions', /higher than on your usual days/.test(words) && /don't show what causes/.test(words) && !/\b(causes?d?|triggers?|predicts?)\b(?! a flare)/i.test(JT.buildUpWords(b).join(' ')));
}
// 2. Joint map
{
  const J = JT.ensure({});
  check('25 joints, both sides of every paired joint, front and back views', JT.JOINTS.length === 25 && JT.JOINTS.filter(j => j.id.endsWith('_L')).length === JT.JOINTS.filter(j => j.id.endsWith('_R')).length && JT.JOINTS.some(j => j.back && !j.front) && JT.JOINTS.some(j => j.front && !j.back));
  const kR = JT.JOINT_BY_ID.knee_R, kL = JT.JOINT_BY_ID.knee_L;
  check('front view: their right is on your left; back view: on your right', kR.front.x < 100 && kL.front.x > 100 && kR.back.x > 100 && kL.back.x < 100);
  check('hands and feet are grouped, not single finger joints', JT.JOINT_BY_ID.hand_L && /knuckles and finger joints/.test(JT.JOINT_BY_ID.hand_L.label) && !JT.JOINTS.some(j => /mcp|pip|finger_\d/i.test(j.id)));
  JT.setJointMarks(J, TODAY, 'knee_L', ['swollen', 'tender', 'bogus'], NOW);
  check('marks are cleaned and ordered', JSON.stringify(J.jointLog[TODAY].knee_L) === '["tender","swollen"]');
  check('words for the day', JT.dayWords(JT.marksOn(J, TODAY))[0] === 'Left knee (tender, swollen)');
  JT.setJointMarks(J, JT.addDays(TODAY, -3), 'knee_L', ['painful'], NOW); JT.setJointMarks(J, JT.addDays(TODAY, -40), 'wrist_R', ['painful'], NOW);
  const h = JT.heat(J, { now: NOW, days: 28 }), g = JT.heatGrid(J, { now: NOW, days: 28 });
  check('heat counts days in the last 4 weeks only', h.knee_L === 2 && !h.wrist_R);
  check('heat grid: 28 dates, a row per marked joint', g.dates.length === 28 && g.dates[27] === TODAY && g.rows.length === 1 && g.rows[0].cells[27].length === 2);
  JT.setJointMarks(J, TODAY, 'knee_L', [], NOW);
  check('clearing removes the joint and an empty day', !J.jointLog[TODAY]);
  check('unknown joint refused', throws(() => JT.setJointMarks(J, TODAY, 'tail', ['tender'], NOW)));
  const src = fs.readFileSync(new URL('../js/joints.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/joints-ui.js', import.meta.url), 'utf8');
  check('no disease-activity score anywhere (no DAS28, CDAI, SDAI)', !/DAS-?28|CDAI|SDAI|disease activity score\s*[:=]/i.test(src.replace(/no DAS28, CDAI or "joint count" index/, '')));
}
// 3. Medicines
{
  const J = JT.ensure({});
  check('a name and a valid time are required', throws(() => JT.addMed(J, { name: '', times: ['08:00'] })) && throws(() => JT.addMed(J, { name: 'X', times: ['8am'] })) && throws(() => JT.addMed(J, { name: 'X', times: [] })));
  const m = JT.addMed(J, { name: 'Tablet A', dose: '1 tablet, as my doctor said', times: ['20:00', '08:00', '08:00'], days: JT.ALL_DAYS }, NOW);
  check('dose is free text and times are deduplicated and sorted', m.dose === '1 tablet, as my doctor said' && JSON.stringify(m.times) === '["08:00","20:00"]');
  const doses = JT.dosesOn(J, TODAY);
  check('two doses today', doses.length === 2 && doses[0].time === '08:00');
  JT.markDose(J, doses[0].key, 'taken', NOW);
  check('marking taken is saved', JT.dosesOn(J, TODAY)[0].status === 'taken');
  const plan = JT.medPlan(J, { now: NOW, days: 7 });
  check('reminder plan: future doses only (today 20:00 + 6 days × 2)', plan.length === 13 && plan.every(x => x.at > NOW));
  check('lock screen text never names the medicine', plan.every(x => x.title === 'Reminder' && !/Tablet A/.test(x.title + x.body)));
  check('the meds channel is registered and capped', CHANNELS.meds && planChannel('meds', plan, NOW).length === 13 && planChannel('meds', plan, NOW)[0].id === CHANNELS.meds.base);
  const ids = Object.values(CHANNELS).map(c => [c.base, c.base + c.max - 1]);
  check('meds notification ids do not overlap other channels or rehab (8100–8139)', ids.every(([a, b], i) => ids.every(([c, d], k) => k === i || b < c || d < a)) && CHANNELS.meds.base > 8139);
  const s = JT.doseSummary(J, { now: NOW, days: 1 });
  check('summary counts taken and unmarked past doses', s[m.id].taken === 1 && s[m.id].unmarked === 0);
  check('no advice in the medicines note', /doesn't check names, doses or interactions/.test(JT.MEDS_NOTE) && !/should take|increase|reduce your dose/i.test(JT.MEDS_NOTE));
  const s2 = JT.selfLogSummary(J, { now: NOW });
  check('medicines are never in the shared summary', !JSON.stringify(s2).includes('Tablet A'));
}
// 4. Bone check
{
  const base = { age: 40, sex: 'female', fracture50: false, parentHip: false, steroids: false, smoker: false, alcohol: false, ra: false, falls: false, diagnosed: false };
  check('no factors: "No listed risk factors"', JT.boneCheck(base).result === 'none' && JT.boneCheck(base).text === 'No listed risk factors.');
  const r = JT.boneCheck({ ...base, parentHip: true, menopauseAge: 42 });
  check('any factor: "worth asking your doctor"', r.result === 'ask' && r.text === 'Worth asking your doctor about a bone-health check.' && r.factors.includes('Menopause before 45') && r.factors.includes('A parent broke a hip'));
  check('age alone: women 65+, men 75+ (NICE CG146)', JT.boneCheck({ ...base, age: 65 }).result === 'ask' && JT.boneCheck({ ...base, sex: 'male', age: 70 }).result === 'none' && JT.boneCheck({ ...base, sex: 'male', age: 75 }).result === 'ask');
  // 23 Dec 2026 (QK: no index name or number in front of the member): the same check, in plain words. The line itself
  // (under 18.5 kg/m²) did not move: 170 cm and 50 kg is 17.3, 54 kg is 18.7.
  check('low body weight from height and weight, in plain words', JT.boneCheck({ ...base, heightCm: 170, weightKg: 50 }).factors.includes('Low body weight for your height') && !JT.boneCheck({ ...base, heightCm: 170, weightKg: 54 }).factors.length);
  check('the bone check shows no index name or number', !/BMI|body mass|kg\/m|17\.3/i.test(JSON.stringify(JT.boneCheck({ ...base, heightCm: 170, weightKg: 50 }))));
  check('under 18 refused', throws(() => JT.boneCheck({ ...base, age: 16 })));
  check('already diagnosed: not for them', JT.boneCheck({ ...base, diagnosed: true }).result === 'diagnosed');
  const all = JSON.stringify(JT.boneCheck({ ...base, age: 80, smoker: true, steroids: true }));
  check('never a number, percentage or FRAX probability', !/%|probab|FRAX|\d+ ?in ?\d+/i.test(all));
}
// 6. Oxford scores behind a flag; free rating on
{
  const st = mem();
  const f = JT.readJointFlags(st);
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
  check('Oxford scores, FRAX wording and function rating all ON by default', f.oxfordScores === true && f.fraxWording === true && f.functionRating === true);
  // 18 Dec 2026, deliberate change: QK confirmed the Oxford Scores and FRAX licences. Was: "needs licence".
  check('the flag label names the licence holder', /licence confirmed by QK, 18 Dec 2026 \(Oxford University Innovation\)/.test(JT.JOINT_FLAGS.oxfordScores.licence) && OXFORD_LICENCE.status === 'licence confirmed by QK, 18 Dec 2026 (Oxford University Innovation)');
  check('flag can be switched on', JT.setJointFlag('oxfordScores', true, st).oxfordScores === true && JT.readJointFlags(st).oxfordScores === true);
  check('12 items each for knee and hip, in one data file', OXFORD.knee.items.length === 12 && OXFORD.hip.items.length === 12);
  check('scoring: 12 × 4 = 48, all 0 = 0', JT.oxfordTotal(Array(12).fill(4)) === 48 && JT.oxfordTotal(Array(12).fill(0)) === 0);
  check('up to 2 missing are filled with the mean; 3 missing gives no score', JT.oxfordTotal([4, 4, 4, 4, 4, 4, 4, 4, 4, 4, null, null]) === 48 && JT.oxfordTotal([4, 4, 4, 4, 4, 4, 4, 4, 4, null, null, null]) === null);
  const J = JT.ensure({});
  JT.rateFunction(J, 'knee_L', 6, NOW); JT.rateFunction(J, 'knee_L', '7', NOW + 1);
  check('function rating 0–10 saved per joint', JT.fnSeries(J, 'knee_L').map(r => r.value).join() === '6,7' && throws(() => JT.rateFunction(J, 'knee_L', 12, NOW)));
}
// 5. Review request queue
{
  const J = JT.ensure({});
  JT.requestReview(J, 'More swelling', NOW); JT.requestReview(J, 'More swelling this week', NOW + 5);
  check('one waiting request at a time (updated, not duplicated)', J.reviews.length === 1 && JT.pendingReview(J).reason === 'More swelling this week');
  check('what goes to the server', JT.reviewForSync(J).reason === 'More swelling this week' && /^\d{4}-/.test(JT.reviewForSync(J).at));
  JT.markReviewsSent(J, NOW + 10);
  check('marked sent only when told', !JT.pendingReview(J) && J.reviews[0].sentAt === NOW + 10);
  check('the note says not urgent care', /not urgent care/.test(JT.REVIEW_NOTE));
}
// Export into the rehab record
{
  const J = JT.ensure({});
  JT.logDay(J, { pain: 5, swelling: true, note: '=cmd' }, NOW); JT.startFlare(J, TODAY, NOW); JT.setJointMarks(J, TODAY, 'wrist_R', ['swollen'], NOW); JT.requestReview(J, 'please', NOW);
  const plan = { cond: 'kneeOA', startedAt: NOW - 864e5 * 10, phase: 0, tests: [], checkins: [], notes: [], selfLog: JT.selfLogSummary(J, { now: NOW }) };
  let rec; try { rec = rehabRecord(plan, {}, NOW); } catch (e) { rec = { err: e.message }; }
  check('the shared record holds the self-log', rec.selfLog && rec.selfLog.diary.length === 1 && rec.selfLog.joints[0].label === 'Right wrist', JSON.stringify(rec).slice(0, 200));
  if (rec.selfLog) {
    const csv = recordCsv(rec);
    check('CSV export has diary, flare, joint map and review rows', /diary,diary pain,,5,self/.test(csv) && /flare,flare started/.test(csv) && /joint map,Right wrist,,swollen,self/.test(csv) && /review request/.test(csv));
    check('a formula-looking note is escaped in CSV', /"'=cmd"/.test(csv));
  }
}
// 7. Transparency (EULAR points)
{
  const t = JT.TRANSPARENCY.map(x => x.h).join('|');
  check('who made it, funding, evidence, data, contact, not a replacement for care', ['Who made it', 'Who pays', 'Evidence', 'Your data', 'contact', 'Not a replacement'].every(w => t.includes(w)));
  const text = JT.TRANSPARENCY.map(x => x.p).join(' ');
  check('no accuracy, validated or cure claims', !/\baccurate\b|\bvalidated\b|\bcures?\b|\bprevents?\b|\bheals?\b/i.test(text));
}
console.log(fails ? `${fails} FAILED of ${n}` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
