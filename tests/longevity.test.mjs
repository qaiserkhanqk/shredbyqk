// Longevity tests and score (js/longevity.js) and the blood test log (js/bloods.js).
// Run: node tests/longevity.test.mjs
import * as L from '../js/longevity.js';
import * as B from '../js/bloods.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const NOW = new Date(2026, 10, 29).getTime(), DAY = 864e5;

// Tests log
const log = [{ id: 'srt', value: 8, at: NOW - 5 * DAY }, { id: 'srt', value: 6, at: NOW - 40 * DAY }, { id: 'pushups', value: 20, at: NOW - 120 * DAY }];
check('latest result of a test wins', L.latest(log, 'srt', NOW).value === 8);
check('a result older than 90 days no longer counts', L.latest(log, 'pushups', NOW) === null);
check('every test says how to do it safely', L.TESTS.every(t => t.how.length > 40 && t.unit));

// Domains
const fit = L.domains({ age: 40, sex: 'male', heightCm: 178, fitnessAge: 35, pushups: 35, strengthPerWeek: 2, srt: 9, oneLeg: 10, steps: 9000, waist: 86, restHr: 58, sleepQ: 2 });
check('a fit 40-year-old scores high in every domain', Object.keys(L.WEIGHTS).every(k => fit[k] >= 80), JSON.stringify(fit));
const unfit = L.domains({ age: 40, sex: 'male', heightCm: 178, fitnessAge: 52, pushups: 5, strengthPerWeek: 0, srt: 5, oneLeg: 4, steps: 2500, waist: 108, restHr: 88, sleepQ: 6 });
check('an unfit profile scores low in every domain', Object.keys(L.WEIGHTS).every(k => unfit[k] <= 50), JSON.stringify(unfit));
check('waist to height: 86 / 178 = 0.48 → full marks; 0.61 → none', fit.whtr === 0.48 && fit.shape === 100 && unfit.shape === 0);
check('steps: 2,000 → 0, 8,000+ → 100, 5,000 → 50', L.domains({ steps: 2000 }).movement === 0 && L.domains({ steps: 12000 }).movement === 100 && L.domains({ steps: 5000 }).movement === 50);
check('push-up target falls with age and is lower for women', L.pushupTarget(25, 'male') === 40 && L.pushupTarget(60, 'male') < 30 && L.pushupTarget(25, 'female') < L.pushupTarget(25, 'male'));
check('no data → no domain score (never a made-up number)', Object.keys(L.WEIGHTS).every(k => L.domains({ age: 40 })[k] === null));

// Score
check('score needs 4 of the 6 domains', L.score(L.domains({ age: 40, heightCm: 178, steps: 8000, waist: 86, restHr: 60 })).score === null && L.score(L.domains({ age: 40, heightCm: 178, steps: 8000, waist: 86, restHr: 60 })).need === 1);
check('fit profile: score 85+; unfit: under 40', L.score(fit).score >= 85 && L.score(unfit).score < 40, `${L.score(fit).score} ${L.score(unfit).score}`);
check('weights add up to 100', Object.values(L.WEIGHTS).reduce((a, b) => a + b, 0) === 100);
check('next action: the weakest domain, with something to do', L.nextAction({ ...fit, movement: 30 }).domain === 'movement' && /7,000 steps/.test(L.nextAction({ ...fit, movement: 30 }).text));
check('all strong (85+ everywhere) → no nagging', L.nextAction({ ...fit, cardio: 90 }) === null);
check('cautions: resting pulse 104 → see a doctor', L.cautions({ restHr: 104 }).some(x => /doctor/.test(x)) && L.cautions({ restHr: 62 }).length === 0);
const words = JSON.stringify([L.LABELS, L.TESTS, L.nextAction({ ...fit, movement: 30 }), L.nextAction({ ...fit, shape: 10 })]);
check('no lifespan, "biological age" or risk promises in the wording', !/live longer|years of life|biological age|your risk|add years/i.test(words));

// Blood log
const g = B.readResult({ id: 'glucose', value: 99, unit: 'mg/dL' });
check('glucose 99 mg/dL is stored as 5.5 mmol/L', g.ok && Math.abs(g.entry.si - 5.49) < 0.02);
check('units convert both ways (cholesterol 200 mg/dL = 5.2 mmol/L)', Math.abs(B.toSI(B.marker('chol'), 'mg/dL', 200) - 5.17) < 0.01 && B.show(B.marker('chol'), 'mg/dL', 5.17) === 200);
check('vitamin D 30 ng/mL = 75 nmol/L; HbA1c 48 mmol/mol = 6.5%', Math.round(B.toSI(B.marker('vitd'), 'ng/mL', 30)) === 75 && Math.abs(B.toSI(B.marker('hba1c'), 'mmol/mol', 48) - 6.54) < 0.02);
check('a wrong unit is caught (glucose 99 mmol/L)', !B.readResult({ id: 'glucose', value: 99, unit: 'mmol/L' }).ok && /unit/.test(B.readResult({ id: 'glucose', value: 99, unit: 'mmol/L' }).error));
check('within the typical range → says so, names no condition', B.assess(g.entry, 'male').level === 'within');
const hi = B.readResult({ id: 'ldl', value: 4.1, unit: 'mmol/L' }).entry;
check('above the range → "talk to your doctor about results outside the range"', B.assess(hi, 'male').level === 'outside' && /Talk to your doctor about results outside the range/.test(B.assess(hi, 'male').text));
const lab = B.readResult({ id: 'ldl', value: 4.1, unit: 'mmol/L', labLow: 0, labHigh: 4.5 }).entry;
check('the lab\'s own range wins over the typical one', B.assess(lab, 'male').level === 'within' && /your lab's range/.test(B.assess(lab, 'male').text));
check('LDL 5.2 → book a doctor soon', B.assess(B.readResult({ id: 'ldl', value: 5.2, unit: 'mmol/L' }).entry, 'male').level === 'review');
const urgent = B.assess(B.readResult({ id: 'glucose', value: 25, unit: 'mmol/L' }).entry, 'male');
check('glucose 25 mmol/L → urgent: doctor or emergency department today, with the ambulance numbers', urgent.level === 'urgent' && /today/.test(urgent.text) && /998/.test(urgent.text) && /1122/.test(urgent.text));
check('haemoglobin 65 g/L → urgent; 6.5 g/dL is the same result', B.assess(B.readResult({ id: 'hb', value: 65, unit: 'g/L' }).entry, 'female').level === 'urgent' && B.assess(B.readResult({ id: 'hb', value: 6.5, unit: 'g/dL' }).entry, 'female').level === 'urgent');
check('ranges by sex: haemoglobin 125 is within for a woman, below for a man', B.assess(B.readResult({ id: 'hb', value: 125, unit: 'g/L' }).entry, 'female').level === 'within' && B.assess(B.readResult({ id: 'hb', value: 125, unit: 'g/L' }).entry, 'male').level === 'outside');
const blog = [{ ...g.entry, at: NOW - 200 * DAY }, { ...B.readResult({ id: 'glucose', value: 5.0, unit: 'mmol/L' }).entry, at: NOW }, { ...hi, at: NOW }];
check('trend: change since the last result', Math.abs(B.trend(blog, 'glucose')[1].change + 0.49) < 0.02);
check('latest of each test, the ones needing attention first', B.latestAll(blog, 'male')[0].marker.id === 'ldl' && B.latestAll(blog, 'male').length === 2);
const allText = JSON.stringify(B.MARKERS.map(m => m.name)) + [urgent.text, B.assess(hi, 'male').text].join(' ');
check('never a diagnosis, supplement or medicine advice', !/diabet|deficien|anaemi|anemi|supplement|take \w+ (tablet|pill)|you have/i.test(allText));
check('every marker has units, a typical range (or is a hormone read only against the lab range) and plausible limits', B.MARKERS.every(m => m.units.length && (m.typical || m.hormone) && m.plausible[0] < m.plausible[1]));

console.log(fails ? `${fails} FAILED` : 'longevity: all pass');
process.exit(fails ? 1 : 0);
