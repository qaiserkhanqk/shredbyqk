// Brain lessons talk about research, never about the reader's own brain changing (department finding B1, brief §7A
// "Clinical content", 18 Dec 2026). The old exercise lesson said older adults "grew their hippocampus" and asked
// "what happened to the memory centre of people who did cardio? It grew". The educational point stays, with its
// citation (Erickson KI et al., PNAS 2011;108(7):3017-3022), framed as a group average seen on research scans.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/brain-claims.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { LESSONS } from '../js/brain.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 300) : ''}`); };
const text = l => [l.title, ...l.body, l.action, l.quiz.q, ...l.quiz.options].join(' ');
const ex = LESSONS.find(l => l.id === 'exercise');
// Phrases that say a specific brain structure grew, shrank or changed size (in the reader, or as a bare fact).
const STRUCTURE_CHANGE = /\b(grew|grow|grows|growing|shrank|shrink|shrinks|thicken\w*|bigger|larger)\b[^.]{0,60}\b(hippocamp\w*|memory centre|cortex|amygdala|grey matter|gray matter|brain)\b|\b(hippocamp\w*|memory centre|cortex|amygdala|grey matter|gray matter)\b[^.]{0,30}\b(grew|grow|grows|shrank|shrinks)\b/i;
const YOUR_BRAIN_CHANGES = /\b(your|you)\b[^.]{0,20}\bbrain\b[^.]{0,30}\b(grow|grew|change[sd]?|rewir\w*|younger|bigger|stronger)\b|\b(grows|grow|rewires?|changes?)\s+your\s+(brain|memory centre|hippocampus)\b|keep your brain young/i;

check('the exercise lesson keeps its point and its citation (Erickson 2011, PNAS)', /Erickson/.test(text(ex)) && /PNAS 2011/.test(text(ex)) && /2%/.test(text(ex)) && /1\.4%/.test(text(ex)), text(ex));
check('…framed as a group average from research scans, and says the app does not measure your brain', /on average/i.test(text(ex)) && /scans/i.test(text(ex)) && /does not measure your brain/i.test(text(ex)));
check('…no "grew / shrank" verb attached to a brain structure', !STRUCTURE_CHANGE.test(text(ex)), text(ex).match(STRUCTURE_CHANGE)?.[0]);
check('…the title does not promise growth', !/grow/i.test(ex.title), ex.title);
check('…the quiz asks what the scans showed, not "it grew"', !/It grew|It shrank/.test(ex.quiz.options.join('|')) && /scans/i.test(ex.quiz.q));
check('no lesson says a brain structure grew or shrank', LESSONS.every(l => !STRUCTURE_CHANGE.test(text(l))), LESSONS.filter(l => STRUCTURE_CHANGE.test(text(l))).map(l => l.id));
check('no lesson says the reader\'s own brain grows, changes, rewires or gets younger', LESSONS.every(l => !YOUR_BRAIN_CHANGES.test(text(l))), LESSONS.filter(l => YOUR_BRAIN_CHANGES.test(text(l))).map(l => `${l.id}: ${text(l).match(YOUR_BRAIN_CHANGES)[0]}`));
// The same check over every quoted string in app code (Muhammad's knowledge, longevity, mind and brain copy).
const files = readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js'));
const hits = [];
for (const f of files) {
  const lines = readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8').split('\n');
  lines.forEach((ln, i) => { if (/^\s*(\/\/|\*|\/\*)/.test(ln)) return; for (const m of ln.matchAll(/(['"`])((?:(?!\1).){12,})\1/g)) if (STRUCTURE_CHANGE.test(m[2]) || YOUR_BRAIN_CHANGES.test(m[2])) hits.push(`${f}:${i + 1}: ${m[2].slice(0, 120)}`); });
}
// A line that bans the phrase (a "never say" list) is fine: it only names it.
const real = hits.filter(h => !/never say|banned|don't say|do not say|BANNED|NEVER|\bNo\b[^:]*claims/i.test(h));
check('no app copy anywhere says a brain structure grew/shrank or that your brain changes', real.length === 0, real.join(' | '));
console.log(fails ? `brain-claims: ${fails} FAILED` : 'brain-claims: all pass');
if (fails) process.exit(1);
