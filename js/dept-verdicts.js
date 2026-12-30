// Each department's short answer to "does the newest information change today's plan?" (QK, 29 Dec 2026: "those
// departments… should judge whether it is useful for us to change or shift the plan, alter the plan or no").
//
// No rule and no threshold lives here. The judging is done by the rules that already exist (js/brain-rules.js, read
// through today's decision); this file only says, department by department, what they concluded.
// Privacy: cycle, blood results, genes, skin and longevity answer only when the member allowed it (js/twin-consent.js
// RESULT_CATEGORIES), and then with the result word alone. Not allowed: no name is given, `other: true` only says that
// something else counted today. Pregnancy is never sent, allowed or not: a word that never changes would give it away.
// Pure. Tests: tests/twin-supervise.test.mjs.
import { RULES, SETTINGS, TIER } from './brain-rules.js';

export const RESULTS = Object.freeze(['see-doctor', 'hold', 'ease', 'raise', 'advice', 'no-change', 'cannot-tell']); // the first one that holds is the answer
/** Which department a rule area speaks for. An area missing here is private or has no page of its own: never named. */
const AREA = Object.freeze({ recovery: 'recovery', load: 'training', training: 'training', nutrition: 'food', rehab: 'rehab', mind: 'mind', heat: 'schedule', ramadan: 'schedule' });
const PRIVATE = Object.freeze({ cycle: 'cycle', bloods: 'bloods', dna: 'genes', skin: 'skin', hair: 'skin' }), NEVER = Object.freeze(['safety.pregnancy']);
export const PRIVATE_DEPTS = Object.freeze(['cycle', 'bloods', 'longevity', 'genes', 'skin']);
export const DEPTS = Object.freeze(['recovery', 'training', 'food', 'rehab', 'mind', 'schedule']);
const RULE = Object.fromEntries(RULES.map(r => [r.id, r]));

const ofChange = c => { const s = SETTINGS[c.setting]?.[c.value] || {}; if (c.tier <= TIER.safety && ['rest', 'rest-day'].includes(c.value)) return 'hold'; if ((s.load && s.load < 1) || s.setDelta < 0 || c.value === 'lighter') return 'ease'; if (s.setDelta > 0 || c.value === 'harder') return 'raise'; return 'advice'; };
const strongest = list => RESULTS.find(r => list.includes(r));

/**
 * @param d    js/brain-today.js decideToday()
 * @param has  { department: true when there is something of hers to judge }. Nothing recorded = 'cannot-tell', never "fine".
 * @param rev  the announcement this answer is based on (js/announce.js last().n)
 * @param held  { privateDepartment: true } when that page itself has activity on hold (js/exercise-safety.js urgentOpen)
 * @param allow { privateDepartment: true } from js/twin-consent.js permission().results
 * @returns { list: [{ dept, result, rev }], other: boolean }   result words only: no value, no reason, no rule name
 */
export function verdicts(d, { has = {}, rev = 0, allow = {}, held = {} } = {}) {
  const yes = PRIVATE_DEPTS.filter(x => allow?.[x] === true), all = [...DEPTS, ...yes];
  if (!d) return { list: all.map(dept => ({ dept, result: 'cannot-tell', rev })), other: false };
  const said = Object.fromEntries(all.map(x => [x, []])); let other = false;
  const priv = r => !r || !AREA[r.area] || (r.why || []).some(k => d.signals?.[k]?.private);
  // The private page behind this rule, when she allowed that page; null when nothing may be named.
  const page = r => { const x = r && !NEVER.includes(r.id) ? PRIVATE[r.area] : null; return x && yes.includes(x) ? x : null; };
  for (const c of d.changes || []) { if (c.undone) continue; const r = RULE[c.rule]; if (c.rule === 'coach.override') continue; if (priv(r)) { const x = page(r); if (x) said[x].push(ofChange(c)); else other = true; continue; } said[AREA[r.area]].push(ofChange(c)); }
  for (const x of yes) if (held?.[x]) said[x].push('hold');
  // A rule that stops the plan growing has judged too, even when it changed nothing itself.
  for (const id of d.fired || []) { const r = RULE[id], x = page(r); if (x && !said[x].length) said[x].push(r.blocksIncrease ? 'ease' : 'advice'); if (!r?.blocksIncrease || x) continue; if (priv(r)) other = true; else if (!said[AREA[r.area]].length) said[AREA[r.area]].push('ease'); }
  return { list: all.map(dept => ({ dept, result: strongest(said[dept]) || (has[dept] ? 'no-change' : 'cannot-tell'), rev })), other };
}
