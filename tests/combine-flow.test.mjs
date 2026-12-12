// What happens after a Combine test (QK, 2026-12-10, items 8–9): result → what it means → "Add to my programme" with
// the exercises and what will change → confirmed → in the programme. Plus the plausibility check for a jump that is
// far too low to be real (6.7 cm saved for a 92 kg adult), and the filming tips.
// Run: node tests/combine-flow.test.mjs
import { HOW_IT_WORKS, filmTips, jumpCheck, nextStep, applyOffer, removeExtra } from '../js/combine/flow.js';
import { programFocus, LIMITER_WORK } from '../js/combine/combine.js';
import { buildProgram } from '../js/athletes.js';
import { LIB } from '../js/library.js';
import { readFileSync } from 'node:fs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// 1. Plausibility
check('jump check: 6.7 cm CMJ for an adult → re-test, not saved', /hasn't been saved/.test(jumpCheck('cmj', 6.7, { age: 30 }) || ''), jumpCheck('cmj', 6.7, { age: 30 }));
check('jump check: 27 cm CMJ is fine', jumpCheck('cmj', 27, { age: 30 }) === null);
check('jump check: under-16s and unknown ages are not judged', jumpCheck('cmj', 6.7, { age: 12 }) === null && jumpCheck('cmj', 6.7, {}) === null);
check('jump check: single-leg jump has its own lower line (4 cm)', jumpCheck('slHop', 3, { age: 30 }) && jumpCheck('slHop', 8, { age: 30 }) === null);
check('jump check: other tests are never judged', jumpCheck('hops', 0.5, { age: 30 }) === null);

// 2. Tips: distance, phone height, side-on, which leg
const tips = filmTips('slHop', 'R').join(' ');
check('tips: distance, phone height, side-on or facing, which leg, clothes, frame rate', /2–3 metres/.test(tips) && /knee height/.test(tips) && /Side-on/.test(tips) && /facing the phone also works/.test(tips) && /right leg/.test(tips) && /Ordinary clothes/.test(tips) && /30 fps still works/.test(tips), tips);
check('how it works: 3 steps, the last one says nothing changes without a yes', HOW_IT_WORKS.length === 3 && /Nothing changes unless you say yes/.test(HOW_IT_WORKS[2]));

// 3. QK's state after the reactive hops: power is the limiter and already applied; the hops result (RSI 1.08) offers
// its own work (pogo jumps, lateral bounds) with what will change.
const lib = LIB;
const qk = { sport: 'mma', role: 'allround', sex: 'm', age: 30, massKg: 92, ready: true, results: { cmj: { value: 6.7 }, hops: { value: 1.08 } }, history: {}, checks: {} };
qk.focusApplied = programFocus(qk);
const n = nextStep(qk, 'hops', lib);
check('hops: says what it means in plain words (band + why)', /Reactive strength: priority/.test(n.meaning) && /spring/.test(n.meaning), n.meaning);
check('hops: names the #1 limiter', /explosive power/.test(n.limiterLine), n.limiterLine);
check('hops: offers to add its work, naming the exercises', n.offer?.kind === 'extra' && n.offer.ex.join() === LIMITER_WORK.reactive.ex.join() && n.offer.exNames.every(x => !/^[a-z]+[A-Z]/.test(x)), JSON.stringify(n.offer));
check('hops: says exactly what will change', /will be added near the start of each gym session/.test(n.offer.change) && /rest of each session stays the same/.test(n.offer.change), n.offer.change);
const cmjN = nextStep(qk, 'cmj', lib);
check('jump: power is already the applied limiter → "already in your programme"', cmjN.offer?.kind === 'have', JSON.stringify(cmjN.offer));

// 4. Yes → in the programme; remove → gone again.
const applied = applyOffer(qk.focusApplied, n.offer, programFocus(qk));
check('confirm: limiter kept, reactive work added as extra', applied.limiter?.name === 'Explosive power' && applied.extra?.[0]?.quality === 'reactive', JSON.stringify(applied));
const prog = buildProgram('mma', 'allround', 'pre', lib, applied);
const dayItems = prog.plan.filter(d => d.kind === 'gym').map(d => d.items.map(x => x[0]));
check('programme: every gym session now includes the added pogo jumps', dayItems.length > 0 && dayItems.every(ids => ids.includes('pogoJumps')), JSON.stringify(dayItems.slice(0, 2)));
check('programme: the method line mentions the work they added', /work you added for reactive strength/.test(prog.method), prog.method);
const again = nextStep({ ...qk, focusApplied: applied }, 'hops', lib, applied);
check('after yes: the hops result says it is already in the programme', again.offer?.kind === 'have');
const removed = removeExtra(applied, 'reactive');
check('remove: the added work goes, the limiter stays', !removed.extra && removed.limiter?.name === 'Explosive power');

// 5. A strong result: nothing to add.
const strong = { ...qk, results: { cmj: { value: 50 }, hops: { value: 2.6 } } };
strong.focusApplied = programFocus(strong);
check('strong hops result: nothing to add', nextStep(strong, 'hops', lib).offer?.kind === 'none');

// 6. The flow is written down, and the wording follows the rules.
const doc = readFileSync(new URL('../docs/combine-flow.md', import.meta.url), 'utf8');
check('docs/combine-flow.md explains the flow in steps', /## The flow/.test(doc) && /Add to my programme/.test(doc) && /re-test/i.test(doc));
const words = [...HOW_IT_WORKS, ...filmTips('cmj'), n.meaning, n.offer.change, jumpCheck('cmj', 6.7, { age: 30 }), doc].join(' ');
check('wording: no diagnose/treat/cure/accurate/validated claims, no "causes"', !/\b(diagnoses|treats|cures|accurate|validated|causes)\b/i.test(words.replace(/not a diagnosis|doesn't diagnose|not validated|isn't validated/gi, '')));

console.log(fails ? `${fails} FAILED` : 'combine-flow: all pass'); process.exit(fails ? 1 : 0);
