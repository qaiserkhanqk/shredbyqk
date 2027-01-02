// The training label for each part of the cycle (QK, 1 Jan 2027: "add low and high training for each menstrual cycle
// phase"). One small table, so a change is one word here: the Cycle page (phase-training.js) and Muhammad's answers
// (knowledge.js, muhammad-knowledge.js) are both built from it. No imports.
//
// All four are [J]: QK's product decision, not a finding. The studies do not support training by phase:
//   doi:10.1249/MSS.0000000000004031   24 women: lifting planned around phases gave no better muscle or strength
//   doi:10.1007/s40279-020-01319-3     78 studies: a trivial difference in performance; go by the individual
// So it is a guide on one page. It never changes weights, sets, food, the plan or a hold.
export const PHASE_TRAINING = Object.freeze({
  period: 'low',   // [J]
  before: 'high',  // [J] follicular
  fertile: 'high', // [J] around ovulation
  after: 'low',    // [J] luteal
});
export const LEVEL = Object.freeze({ low: 'Low', high: 'High', usual: 'Usual' });
/** For a clinician to look at. Live by QK's decision, and not signed by anyone. The app never marks it reviewed. */
export const TRAINING_ITEM = Object.freeze({ id: 'CY-PHASE-TRAIN', version: 1, evidence: 'J', status: 'not-reviewed (shown by owner decision, 1 Jan 2027)',
  source: 'Against it: doi:10.1249/MSS.0000000000004031; doi:10.1007/s40279-020-01319-3',
  rule: 'Show a Low or High training label for each estimated part of the cycle, as a guide only. Her own logged sessions replace it. High is never shown on a day with illness, injury, pain, soreness, a low check-in, low energy or an open health check.' });
const NAME = { period: 'your period', before: 'the days before ovulation', fertile: 'the fertile days' /* the page's own word; "around" here pulled a footballer's question away (1 Jan 2027) */, after: 'the days after ovulation' };
const ROMAN = { period: 'period ke din', before: 'ovulation se pehle ke din', fertile: 'ovulation ke aas paas ke din', after: 'ovulation ke baad ke din' };
const list = (level, names, and) => { const l = Object.keys(PHASE_TRAINING).filter(k => PHASE_TRAINING[k] === level).map(k => names[k]); return l.length > 1 ? `${l.slice(0, -1).join(', ')} ${and} ${l.at(-1)}` : l[0] || ''; };
const parts = (names, and, join) => ['low', 'high'].map(v => [LEVEL[v], list(v, names, and)]).filter(x => x[1]).map(([v, l]) => join(v, l)).join(', ');
/** Muhammad's sentence about the labels, from the same table as the page. One sentence: his answers are three at most. */
export const labelsLine = () => `The Cycle page shows a guide only, ${parts(NAME, 'and', (v, l) => `${v} for ${l}`)}, until your own logged pattern replaces it.`;
export const labelsLineRoman = () => `Cycle page sirf ek guide dikhata hai, ${parts(ROMAN, 'aur', (v, l) => `${l} ${v}`)}; kaafi sessions ke baad aap ka apna pattern us ki jagah aa jata hai.`;
