// Sprint strength (docs/athlete-programming-logic.md section 11): hip flexors, adductors and calves in sprint and speed
// programmes, with why-lines that explain the science and call the 2026 study a simulation.
import { LIB } from '../js/library.js';
import * as A from '../js/athletes.js';
import * as R from '../js/running.js';
import * as D from '../js/rundrills.js';
import { KNOWLEDGE } from '../js/knowledge.js';
import { knowledgeReply } from '../js/chatbot.js';
import { FEATURES } from '../js/muhammad-knowledge.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

check('library has banded hip flexion and the psoas march', LIB.bandHipFlexion && LIB.psoasMarch);
const speedDay = (sport, role, tier = 'am') => A.buildProgram(sport, role, 'pre', LIB, null, { tier }).plan.find(d => /^Speed/.test(d.name));
for (const [s, r] of [['football', 'wide'], ['football', 'st'], ['hockey', 'fwd'], ['cricket', 'fastSide']])
  for (const t of ['rec', 'am', 'pro']) { const d = speedDay(s, r, t), ids = d?.items.map(i => i[0]) || []; check(`${s} ${r} ${t}: speed day has hip flexion, Copenhagen and calf raise`, ['bandHipFlexion', 'copenhagen', 'singleCalf'].every(x => ids.includes(x)), ids.join()); }
for (const [s, r] of [['football', 'gk'], ['boxing', 'pressure'], ['tennis', 'allcourt'], ['cricket', 'keeper']])
  check(`${s} ${r}: no sprint strength added`, !speedDay(s, r)?.items.some(i => i[0] === 'bandHipFlexion'));
check('no exercise twice on the speed day', (() => { const ids = speedDay('football', 'fb').items.map(i => i[0]); return new Set(ids).size === ids.length; })());
check('programme says why, without app insides', /hip-flexor, inner-thigh and calf/.test(A.buildProgram('football', 'wide', 'pre', LIB).method) && !/threshold|7 m\/s/.test(A.SPRINT_WHY));
check('off- and in-season unchanged (no hip flexion)', ['off', 'in'].every(ph => !A.buildProgram('football', 'wide', ph, LIB).plan.some(d => d.items.some(i => i[0] === 'bandHipFlexion'))));

const sw = R.strengthWeek('sprint', 'build', 1).items.map(i => i.id);
check('sprint plan strength: hip flexion, Copenhagen, calf raise, Nordic', ['hipFlexBand', 'copenhagen', 'calfStraight', 'nordic'].every(x => sw.includes(x)), sw.join());
check('sprint plan why: calves, hip flexors, simulation, arms for balance', /calves/.test(R.SPRINT_WHY) && /hip-flexor/.test(R.SPRINT_WHY) && /simulation/.test(R.SPRINT_WHY) && /balanced/.test(R.SPRINT_WHY));
check('"front thigh stays low" offers hip-flexor strength', D.forFinding('frontSide').strength.some(s => s.id === 'hipFlexBand'));
check('hip-flexor why says it is a model, not a training study', /model, not yet a training study/.test(D.BY_ID.hipFlexBand.why) && /model, not yet a training study/.test(D.BY_ID.copenhagen.why));

const k = KNOWLEDGE.find(e => e.id === 'sprintMuscles');
check('Muhammad knows why: calves, hip flexors, simulation flagged', k && /calves/.test(k.a) && /hip flexors/.test(k.a) && /simulation/.test(k.more) && /PMID 22573774/.test(k.src));
check('"which muscles make me sprint faster?" → sprintMuscles', knowledgeReply('why train hip flexors to sprint faster?')?.entry === 'sprintMuscles', JSON.stringify(knowledgeReply('why train hip flexors to sprint faster?')?.entry));
const faq = FEATURES.flatMap(f => f.faqs).find(f => f.id === 'train.sprintmuscles');
check('FAQ in English and Roman Urdu, no tum/tu, no medical claims', faq && faq.en && faq.roman && !/\b(tum|tu|tera|tumhara)\b/i.test(faq.roman) && !/cure|treat|prevent|diagnos|guarantee/i.test(faq.en + faq.roman));
console.log(fails ? `sprintstrength: ${fails} FAILED` : 'sprintstrength: all pass');
if (fails) process.exit(1);
