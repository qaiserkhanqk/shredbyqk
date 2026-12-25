// Cycle status (js/cycle/status.js + status-rules.js): one test per status for what is shown and hidden, the PMOS
// (previously called PCOS) rules and the old-name mapping, the pill hiding ovulation prediction, pregnancy pausing
// phase training, the irregular-periods card (3 months with a high load, and not otherwise), the sign-up answers
// reaching the existing situations, and the no-diagnosis / no-contraception wording guards.
// Run: node tests/cycle-status.test.mjs
import * as CS from '../js/cycle/status.js';
import { RULES, AFFECTS, CONTRACEPTION, IRREGULAR_CARD, ALIASES } from '../js/cycle/status-rules.js';
import { setupHTML, nextSetup } from '../js/cycle/setup-ui.js';
import { contraceptionClaim } from '../js/hormones.js';
import * as M from '../js/cycle/model.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
const T = '2026-12-10', add = (k, d) => new Date(Date.parse(k + 'T12:00Z') + d * 864e5).toISOString().slice(0, 10);
const regular = [add(T, -84), add(T, -56), add(T, -28), add(T, -1)];
const st = (setup, starts = regular, situation = {}) => CS.statusOf(setup ? CS.cleanSetup(setup, '2026-06-01T00:00:00Z') : null, { starts, today: T, situation });

/* ---------- One test per status: shown and hidden ---------- */
{
  const s = st(null);
  ok('natural: period estimate, fertile window, LH window, ovulation confirmation and phase cards shown', s.status === 'natural' && s.show.periodPrediction === true && s.show.fertileWindow && s.show.lhWindow && s.show.ovulationConfirm && s.show.phaseCards);
  ok('copper coil counts as a natural cycle', st({ contraception: 'copperIud' }).status === 'natural');
}
for (const c of ['pill', 'implant', 'hormonalIud']) {
  const s = st({ contraception: c });
  ok(`${c}: no ovulation prediction, no fertile window, no phase cards; symptoms and bleeds kept`, s.status === 'hormonal' && !s.show.fertileWindow && !s.show.lhWindow && !s.show.phaseCards && s.show.symptoms && s.show.bleedPatterns);
}
ok('the pill: says why in one line', st({ contraception: 'pill' }).lines[0] === 'No ovulation estimate or window: hormonal contraception usually stops ovulation.');
{
  const s = st({ affects: ['pregnant'], contraception: 'pill' });
  ok('pregnant (wins over everything): predictions and phase training paused', s.status === 'pregnant' && s.paused && !s.show.periodPrediction && !s.show.phaseCards && !s.show.fertileWindow);
  ok('pregnant: "talk to your doctor or midwife about training in pregnancy", and no pregnancy training', s.lines.some(l => /Talk to your doctor or midwife about training in pregnancy/.test(l)) && !s.lines.some(l => /\b(sets?|reps?|squat|kegel|workout)\b/i.test(l)));
  ok('a pregnancy started in the existing pregnancy mode pauses the same way', st(null, regular, { pregnant: true }).status === 'pregnant');
}
{
  const b = st({ affects: ['breastfeeding'] }, [add(T, -20)]);
  ok('breastfeeding: paused until periods return and 2 cycles are logged', b.status === 'postpartum' && b.paused && !b.show.periodPrediction);
  ok('…with a gentle return-to-training note and "check with your doctor"', b.lines.some(l => /build up gently, and check with your doctor/.test(l)));
  const back = CS.statusOf(CS.cleanSetup({ affects: ['recentBaby'] }, '2026-08-01T00:00:00Z'), { starts: ['2026-09-20', '2026-10-19', '2026-11-17'], today: T });
  ok('recently had a baby: periods back with 2 cycles logged → estimates again, low confidence', back.status === 'postpartum' && !back.paused && back.show.periodPrediction === 'low');
}
{
  const s = st({ affects: ['perimenopause'] });
  ok('perimenopause: estimates low confidence, no window, symptoms carry on', s.status === 'perimenopause' && s.show.periodPrediction === 'low' && !s.show.fertileWindow && s.show.symptoms);
}
{
  const s = st({ affects: ['pmos'] });
  ok('PMOS: no fertile window, no LH window, ovulation confirmation on, phase cards on', s.status === 'pmos' && !s.show.fertileWindow && !s.show.lhWindow && s.show.ovulationConfirm && s.show.phaseCards);
  ok('PMOS: explains LH tests can mislead and suggests the doctor for certainty', s.lines.some(l => /misleading or several positives/.test(l)) && s.lines.some(l => /mid-luteal progesterone blood test or ultrasound/.test(l)));
  ok('PMOS shown as "PMOS (previously called PCOS)"', s.label === 'PMOS (previously called PCOS)' && /PMOS, previously called PCOS/.test(AFFECTS.pmos));
  ok('an old stored "pcos" answer maps to pmos', CS.cleanSetup({ affects: ['pcos'] }).affects.join() === 'pmos' && st({ affects: ['pcos'] }).status === 'pmos');
  ok('search accepts both names', ['PCOS', 'pmos', 'Polycystic ovary syndrome', 'polyendocrine metabolic ovarian syndrome'].every(t => CS.conditionFor(t) === 'pmos') && CS.conditionFor('thyroid') === 'thyroid');
  ok('toggling the old id works on the new one', CS.toggleAffect(['pcos'], 'pmos').length === 0 && CS.toggleAffect([], 'pcos').join() === 'pmos');
}
{
  const s = st({ affects: ['thyroid'] });
  ok('thyroid: tracked as usual, TSH trend shown', s.status === 'thyroid' && s.show.fertileWindow && s.show.tshTrend && !s.lines.some(l => /thyroid levels can affect/.test(l)));
  const irr = st({ affects: ['thyroid'] }, ['2026-06-01', '2026-06-25', '2026-08-25', '2026-09-20']);
  ok('thyroid with irregular cycles: "talk to your doctor; thyroid levels can affect cycles"', irr.lines.includes('Your cycles look irregular. Talk to your doctor; thyroid levels can affect cycles.'));
}
{
  const s = st({ regularity: 'irregular' });
  ok('irregular declared: low-confidence estimate, no fertile window', s.status === 'irregular' && s.show.periodPrediction === 'low' && !s.show.fertileWindow);
  ok('no periods declared: same status', st({ regularity: 'none' }).status === 'irregular');
}

/* ---------- PMOS ignores LH-only positives ---------- */
{
  const starts = ['2026-09-01', '2026-10-05', '2026-11-08'];
  const strips = [{ date: '2026-09-14', kind: 'lh', result: 'positive' }, { date: '2026-09-20', kind: 'lh', result: 'positive' }, { date: '2026-10-25', kind: 'pdg', result: 'positive' }];
  const temps = []; for (let i = 0; i < 10; i++) temps.push({ date: add('2026-11-08', i), kind: 'wrist', value: 34.6 });
  for (let i = 10; i < 16; i++) temps.push({ date: add('2026-11-08', i), kind: 'wrist', value: 34.95 });
  const rows = CS.ovulationByCycle({ starts, strips, temps, today: T });
  // 25 Dec 2026 (Twin brief 07): the next two used to expect `confirmed === true` from one PdG strip or a temperature
  // pattern. A home strip or thermometer cannot confirm ovulation; the safer outcome is asserted: never confirmed.
  ok('LH positives alone (twice): nothing confirmed, and the line says an LH test alone shows nothing', rows[0].confirmed === false && rows[0].lhOnly && /positive LH test alone does not show that ovulation happened/.test(rows[0].text));
  ok('a positive PdG strip is listed as logged and confirms nothing', rows[1].confirmed === false && rows[1].by === 'pdg' && /does not confirm ovulation/.test(rows[1].text));
  ok('a sustained wrist-temperature rise is listed as logged and confirms nothing', rows[2].confirmed === false && rows[2].by === 'temperature' && /does not confirm ovulation/.test(rows[2].text));
}

/* ---------- Irregular-periods card: 3 months, high load; never otherwise ---------- */
{
  const now = Date.parse(T + 'T12:00:00Z'), DAY = 864e5;
  const busy = Array.from({ length: 24 }, (_, i) => now - i * DAY); // 6 days a week
  const light = Array.from({ length: 8 }, (_, i) => now - i * 3 * DAY);
  const food = d => Array.from({ length: 14 }, (_, i) => ({ at: now - i * DAY, kcal: d }));
  const L = CS.trainingLoad({ trainingDays: busy, now }), Lo = CS.trainingLoad({ trainingDays: light, now });
  ok('training load: 6 days a week is high, 2 is not', L.high && !Lo.high);
  const lastPeriod = ['2026-07-01', '2026-08-01', '2026-09-01'];
  const card = CS.irregularCard({ status: 'natural', starts: lastPeriod, today: T, load: L, energy: null });
  // 25 Dec 2026 (Twin brief 08): replaced. These two checks rewarded reading a gap in the log as missed periods and
  // flagging the coach. A missing log never establishes a missed period: until she answers Cycle's own question the
  // card says only what the log shows; with her answer it reads as before. Nothing flags the coach.
  ok('a gap in the log alone, with a high training load: the card says only that nothing was logged', card?.gapOnly === true && /No period has been logged for 3 months\. That may only mean one was not logged\./.test(card.text) && card.text !== IRREGULAR_CARD, card);
  const cardYes = CS.irregularCard({ status: 'natural', starts: lastPeriod, today: T, load: L, energy: null, gapConfirmed: true });
  ok('fires as before once she has confirmed she had no period', cardYes?.text === IRREGULAR_CARD && cardYes.gapOnly === false, cardYes);
  ok('…the card text is exactly as agreed', IRREGULAR_CARD === 'Your periods have been irregular for 3 months. Talk to a doctor, and let\'s check you\'re eating enough for your training.');
  ok('…and never flags the coach (replaced 25 Dec 2026, Twin brief 08: no permission names this flag)', card.coachFlag === false && cardYes.coachFlag === false);
  ok('not with a normal load and normal eating', CS.irregularCard({ status: 'natural', starts: lastPeriod, today: T, load: Lo, energy: { low: false } }) === null);
  ok('not at 2 months', CS.irregularCard({ status: 'natural', starts: ['2026-09-01', '2026-10-01'], today: '2026-12-05', load: L }) === null);
  ok('not with regular periods', CS.irregularCard({ status: 'natural', starts: regular, today: T, load: L }) === null);
  for (const s of ['hormonal', 'pregnant', 'postpartum', 'perimenopause', 'pmos', 'thyroid'])
    ok(`not when ${s} is declared (it explains the change)`, CS.irregularCard({ status: s, starts: lastPeriod, today: T, load: L }) === null);
  const ea = CS.energyAvailability({ food: food(1300), trainingDays: busy, weightKg: 60, now });
  ok('energy availability: 1300 kcal with 6 sessions a week at 60 kg is low', ea.low && ea.ea < 30, ea);
  ok('…2400 kcal is not', !CS.energyAvailability({ food: food(2400), trainingDays: light, weightKg: 60, now }).low);
  ok('…fires on low energy with a normal load', !!CS.irregularCard({ status: 'natural', starts: lastPeriod, today: T, load: Lo, energy: ea }));
  ok('…too little food logged: no energy judgement', CS.energyAvailability({ food: food(1300).slice(0, 3), trainingDays: busy, weightKg: 60, now }) === null);
  ok('very irregular cycles (52 then 24 days) over 3+ months count', !!CS.irregularCard({ status: 'irregular', starts: ['2026-07-01', '2026-08-22', '2026-09-15', '2026-11-20'], today: T, load: L }));
  ok('"no periods" declared, nothing logged for 3 months since the answer', !!CS.irregularCard({ status: 'irregular', starts: [], today: T, setupAt: '2026-08-01T00:00:00Z', regularity: 'none', load: L }));
}

/* ---------- Answers → the existing situations ---------- */
{
  const s = M.blankState('u'); M.giveConsent?.(s); s.consent ||= { at: '2026-01-01' };
  const set = (st2, k, on) => { if (on) st2.situation[k] = true; else delete st2.situation[k]; (st2.situationLog ||= []).push({ key: k, on }); };
  CS.applySetup(s, { contraception: 'pill', affects: ['breastfeeding'] }, set);
  ok('pill + breastfeeding switch on hormonalContraception and postpartum', s.situation.hormonalContraception && s.situation.postpartum);
  CS.applySetup(s, { contraception: 'no', affects: ['none'] }, set);
  ok('changing the answers switches them off again', !s.situation.hormonalContraception && !s.situation.postpartum);
  s.situation.other = true; CS.applySetup(s, { contraception: 'copperIud' }, set);
  ok('a box she ticked herself is left alone', s.situation.other === true);
  ok('"None" clears the others, and another choice clears "None"', CS.toggleAffect(['pmos', 'thyroid'], 'none').join() === 'none' && CS.toggleAffect(['none'], 'thyroid').join() === 'thyroid');
  ok('single answers toggle off when tapped again', nextSetup({ contraception: 'pill' }, 'contraception', 'pill').contraception === null);
}

/* ---------- Wording ---------- */
{
  const all = [...Object.values(RULES).flatMap(r => [r.label, ...r.lines, r.irregularLine || '']), IRREGULAR_CARD, ...Object.values(AFFECTS), ...Object.values(CONTRACEPTION),
    setupHTML({}).replace(/<[^>]+>/g, ' ')];
  ok('no diagnosis or cause in any text', all.every(t => !CS.diagnosisClaim(t)), all.filter(CS.diagnosisClaim));
  ok('guard catches diagnoses and causes', ['You have PMOS.', 'You may have RED-S.', 'This is caused by your thyroid.', 'Irregular periods are a sign of PCOS.', 'We diagnose low energy.'].every(CS.diagnosisClaim));
  ok('no "safe days", contraception or fertility advice', all.every(t => !contraceptionClaim(t)));
  ok('"talk to your doctor" for anything medical', ['pregnant', 'postpartum', 'pmos', 'thyroid'].every(k => RULES[k].lines.concat(RULES[k].irregularLine || []).some(l => /doctor/i.test(l))) && /Talk to a doctor/.test(IRREGULAR_CARD));
  const src = readFileSync(new URL('../js/hormones-ui.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/cycle/status.js', import.meta.url), 'utf8');
  ok('screen strings in the new code pass both guards', (src.match(/'[^'\n]{20,}'|`[^`\n]{20,}`/g) || []).filter(t => !/\\b|RED-\?S|caused by\|/.test(t)).every(t => !contraceptionClaim(t)));
}

console.log(fails ? `cycle-status: ${fails} of ${n} FAILED` : `cycle-status: all ${n} pass`);
process.exit(fails ? 1 : 0);
