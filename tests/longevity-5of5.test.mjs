// Longevity, 14 Dec 2026 5/5 work (longevity): the weakest lever, the score's range, the Fitness Age range, and the
// evidence labels. Run: node tests/longevity-5of5.test.mjs
import * as L from '../js/longevity.js';
import * as FA from '../js/fitnessage.js';
import { inputs, sleepSpread } from '../js/longevity-ui.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}  — ${typeof info === 'string' ? info : JSON.stringify(info).slice(0, 500)}`); } };
const DAY = 864e5, NOW = new Date('2026-12-14T10:00:00').getTime();
const base = { age: 40, sex: 'male', heightCm: 180, fitnessAge: 33, pushups: 34, strengthPerWeek: 2, steps: 9000, waist: 85, sleepSdMin: 25, sleepNights: 10 };

/* ---------- the five levers ---------- */
{
  const all = L.levers(base);
  check('five levers: fitness, strength, sleep regularity, steps, waist', all.map(l => l.id).join() === 'fitness,strength,sleep,steps,waist');
  check('every lever carries a PubMed source and is marked research-backed with our own scoring', all.every(l => /PMID \d{7,8}/.test(l.source) && l.basis === 'R' && l.scoring === 'J'));
  check('sources: Kodama (fitness), Momma + Leong (strength), Windred (sleep), Paluch (steps), Ashwell (waist)', /19454641/.test(all[0].source) && /35228201/.test(all[1].source) && /25982160/.test(all[1].source) && /37738616/.test(all[2].source) && /35247352/.test(all[3].source) && /22106927/.test(all[4].source));
  check('all in a good place → no lever, and it says so', (w => w.lever === null && /good place/.test(w.why))(L.weakestLever(base)));
  const pick = x => L.weakestLever({ ...base, ...x }).lever?.id;
  check('low steps → steps', pick({ steps: 3000 }) === 'steps');
  check('fitness age well above real age → fitness', pick({ fitnessAge: 55 }) === 'fitness');
  check('no strength sessions and few push-ups → strength', pick({ pushups: 4, strengthPerWeek: 0 }) === 'strength');
  check('waist over half of height → waist', pick({ waist: 104 }) === 'waist');
  check('sleep hours swinging by 2 hours a night → sleep regularity', pick({ sleepSdMin: 120 }) === 'sleep');
  check('two weak levers → the weaker one', pick({ steps: 6500, waist: 110 }) === 'waist' && pick({ steps: 2500, waist: 93 }) === 'steps');
  const w = L.weakestLever({ ...base, steps: 3000 });
  check('the pick comes with its number, the advice and the source', /3000 steps a day/.test(w.lever.value) && /7,000/.test(w.lever.text) && /35247352/.test(w.lever.source), w.lever);
}

/* ---------- unknown stays unknown ---------- */
{
  const w = L.weakestLever({ age: 40, sex: 'male', heightCm: 180, steps: 3000 });
  check('only steps known: steps is picked, the other four are listed as not measured', w.lever.id === 'steps' && w.unknown.map(u => u.id).join() === 'fitness,strength,sleep,waist', w);
  check('an unknown lever has score null, never 0', L.levers({ age: 40 }).every(l => l.score === null && l.known === false));
  check('nothing known → no lever, "not enough checks yet"', (x => x.lever === null && /Not enough checks/.test(x.why) && x.unknown.length === 5)(L.weakestLever({})));
  check('a missing lever is never picked over a measured weak one', L.weakestLever({ age: 40, sex: 'male', heightCm: 180, waist: 100 }).lever.id === 'waist');
  check('everything measured is fine but checks are missing → says to fill them in, does not call it all good', (x => x.lever === null && /fill in the checks/.test(x.why) && x.unknown.length === 3)(L.weakestLever({ age: 40, sex: 'male', heightCm: 180, steps: 9000, waist: 85 })));
  check('sleep with fewer than 7 nights → unknown', L.levers({ ...base, sleepSdMin: 150, sleepNights: 4 }).find(l => l.id === 'sleep').known === false);
  check('each unknown lever says what would fill it in', L.weakestLever({}).unknown.every(u => u.need && u.need.length > 8));
}

/* ---------- a safety hold always wins ---------- */
{
  const d = { ...base, fitnessAge: 60, pushups: 2, strengthPerWeek: 0, steps: 6000 };
  check('without a hold the weakest is a training lever', ['fitness', 'strength'].includes(L.weakestLever(d).lever.id));
  const h = L.weakestLever(d, { hold: true });
  check('with a hold: never fitness or strength; the non-training lever is offered and the hold is named', h.lever.id === 'steps' && /safety hold/.test(h.why), h);
  const only = L.weakestLever({ age: 40, sex: 'male', fitnessAge: 60 }, { hold: true });
  check('with a hold and only training levers known: no lever, rest comes first', only.lever === null && /safety hold/.test(only.why), only);
}

/* ---------- grip: recorded, cited, not scored ---------- */
{
  const s = L.levers({ ...base, grip: 38 }).find(l => l.id === 'strength');
  check('grip is noted as recorded but not scored', /Grip 38 kg is recorded but not scored/.test(s.note) && s.score === L.levers(base).find(l => l.id === 'strength').score);
}

/* ---------- the score: range and label ---------- */
{
  const full = L.domains({ ...base, srt: 9, oneLeg: 10, restHr: 58, sleepQ: 2 }), s = L.score(full);
  check('all six domains → lo = hi = score', s.score != null && s.lo === s.score && s.hi === s.score, s);
  const part = L.score({ cardio: 80, strength: 70, movement: 60, shape: 90, balance: null, recovery: null });
  check('two domains missing → a range that contains the score', part.score != null && part.lo < part.score && part.hi > part.score && part.hi - part.lo === 25, part);
  check('fewer than 4 domains → no score and no range', (x => x.score === null && x.lo === null && x.hi === null)(L.score({ cardio: 80, strength: 70, movement: null, shape: null, balance: null, recovery: null })));
  check('the score is labelled as our own summary, not an age or a medical test', /our judgement, not from a study/.test(L.SCORE_NOTE) && /not an age/.test(L.SCORE_NOTE));
  check('weights still add to 100', Object.values(L.WEIGHTS).reduce((a, b) => a + b, 0) === 100);
}

/* ---------- Fitness Age: the range around the estimate ---------- */
{
  check('standard errors are the published ones (Nes 2011)', L.VO2_SEE.male === 5.70 && L.VO2_SEE.female === 5.14 && /21502897/.test(readFileSync(new URL('../js/longevity.js', import.meta.url), 'utf8')));
  const vo2 = FA.refVo2(45, 'male'), r = L.fitnessAgeRange({ vo2, sex: 'male' });
  check('a 45-year-old man at the average: the range straddles 45 and is honest about being wide', r && r.ageLo < 45 && r.ageHi > 45 && r.ageHi - r.ageLo >= 10, r);
  check('the text says estimate, not measurement, and gives both ends', /not a measurement/.test(r.text) && r.text.includes(String(r.ageLo)) && r.text.includes(String(r.ageHi)));
  check('higher fitness gives a younger range', L.fitnessAgeRange({ vo2: vo2 + 8, sex: 'male' }).ageHi < r.ageHi);
  check('kept inside the reference ages', (x => x.ageLo >= FA.MIN_AGE && x.ageHi <= FA.MAX_AGE)(L.fitnessAgeRange({ vo2: 70, sex: 'female' })) && (x => x.ageLo >= FA.MIN_AGE && x.ageHi <= FA.MAX_AGE)(L.fitnessAgeRange({ vo2: 12, sex: 'female' })));
  check('no sex or no estimate → no range (never a guess)', L.fitnessAgeRange({ vo2, sex: undefined }) === null && L.fitnessAgeRange({ sex: 'male' }) === null);
}

/* ---------- wording and evidence labels ---------- */
{
  const src = readFileSync(new URL('../js/longevity.js', import.meta.url), 'utf8');
  check('every domain in the header carries [R], [C] or [J]', ['cardio fitness', 'push-ups', 'sitting-rising', 'one-leg stance', 'steps', 'strength work', 'grip strength', 'waist ÷ height', 'resting pulse', 'sleep regularity'].every(k => new RegExp(`${k.replace('÷', '÷')}\\s+\\[[RCJ]\\]`).test(src)));
  check('bands and weights are declared as our judgement', /\[J\] ALL scoring bands, the six weights/.test(src));
  const words = JSON.stringify([L.LEVERS, L.LEVER_NOTE, L.SCORE_NOTE, L.weakestLever({ ...base, steps: 3000 }), L.fitnessAgeRange({ vo2: 40, sex: 'male' })]);
  check('no banned words; no life-expectancy or "biological age" claim', !/diagnos|\bcure|\btreat|validated|accurate|optimal|live longer|add years|biological age|your risk/i.test(words), words.match(/diagnos|\bcure|\btreat|validated|accurate|optimal|live longer|add years|biological age|your risk/i));
  check('the note says groups, not you', /large groups/.test(L.LEVER_NOTE) && /not what will happen to you/.test(L.LEVER_NOTE));
}

/* ---------- the screen's inputs ---------- */
{
  const nights = hs => hs.map((h, i) => ({ at: NOW - i * DAY - 3600e3, sleepH: h, sleepQ: 3 }));
  check('7 steady nights → small spread', (x => x.sleepNights === 7 && x.sleepSdMin <= 10)(sleepSpread({ readiness: nights([7, 7, 7.1, 7, 6.9, 7, 7]) }, NOW)));
  check('swinging nights → large spread', sleepSpread({ readiness: nights([4, 9, 5, 9.5, 4.5, 8, 5, 9]) }, NOW).sleepSdMin > 100);
  check('6 nights → unknown (null), with the count', (x => x.sleepSdMin === null && x.sleepNights === 6)(sleepSpread({ readiness: nights([7, 7, 7, 7, 7, 7]) }, NOW)));
  check('nights older than 14 days are not used', sleepSpread({ readiness: nights([7, 7, 7, 7, 7, 7, 7]).map(r => ({ ...r, at: r.at - 20 * DAY })) }, NOW).sleepSdMin === null);
  const S = { profile: { age: 40, sex: 'male', heightCm: 180 }, readiness: nights([4, 9, 5, 9.5, 4.5, 8, 5, 9]), food: { steps: {} }, sessions: [], longevity: { tests: [] } };
  const w = L.weakestLever(inputs(S, NOW));
  check('end to end: only irregular sleep is known → sleep regularity is the lever', w.lever?.id === 'sleep' && w.unknown.length === 4, w);
  const ui = readFileSync(new URL('../js/longevity-ui.js', import.meta.url), 'utf8');
  // 26 Dec 2026, deliberate (QK: extremely simple screens, no sources or lists of what is needed): the lever card left the screen; its rule stays, tested above.
  check('the Longevity screen shows no lever card, no sources and no list of what is missing', ['id="lgLever"', 'lgLeverUnknown', 'LEVER_NOTE', 'lgPicture', 'lgChanged'].every(x => !ui.includes(x)));
}

console.log(`longevity-5of5: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
