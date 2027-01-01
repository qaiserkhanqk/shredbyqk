// Walking: results only, no exercises added (QK, 1 Jan 2027: "yes, results only"). 13 of 44 good walkers would have been given
// exercises from one straight walk. One switch: WALK_ADDS in js/weaklinks.js. Run: node tests/walk-results-only.test.mjs
import test from 'node:test'; import a from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as WL from '../js/weaklinks.js'; import { RULE } from '../js/correctives-rules.js'; import { LIB } from '../js/library.js'; import { practiceNote } from '../js/measure-quality.js';
const DAY = 864e5, NOW = Date.UTC(2027, 0, 1, 9), CTX = { planLen: 3, nextIndex: 0 }, app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const TITLE = { hipDrop: 'Hip drop on the left', kneeIn: 'Knee drifts inward (left)', narrow: 'Narrow, crossover steps', hipExt: 'Limited hip extension (left side)', uneven: 'Uneven steps (step length differs 14%)', stiffKnee: 'Stiff-knee swing', lean: 'Leaning forward' };
const walk = (k, at = NOW) => ({ at, mode: 'walk', view: RULE.walking.from[k].view, findings: [TITLE[k]], level: 'good', angles: 'good', legs: 'both' });
const S0 = x => ({ profile: {}, sessions: [], ...x }), run = (S, ctx = {}, now = NOW) => WL.update(S, LIB, { ...CTX, ...ctx }, now);
test('the switch is off', () => a.equal(WL.WALK_ADDS, false));
for (const k of Object.keys(RULE.walking.from)) test(`${RULE.walking.from[k].view} view, ${k}: nothing added, nothing announced, not even a rehab offer on a sore area`, () => {
  const on = S0({ gaits: [walk(k)] }); run(on, { walkAdds: true }); a.ok(on.weakLinks.active.walking, 'with the switch on it would be added, so this film is a real case');
  for (const ctx of [{}, { pain: RULE.walking.from[k].areas }]) { const S = S0({ gaits: [walk(k)] }); run(S, ctx); a.ok(!S.weakLinks.active.walking); a.equal(S.weakLinks.notices.length, 0); a.equal(S.gaits.length, 1, 'the result itself is kept'); }
});
test('posture and landing still add theirs, beside a walking finding', () => { const S = S0({ gaits: [walk('stiffKnee')], scans: [{ at: NOW, view: 'side', findings: ['Forward head posture'] }], landings: [{ at: NOW, L: 14, R: 13, asym: 1, n: 3, level: 'good' }] }); run(S); a.deepEqual(Object.keys(S.weakLinks.active).sort(), ['landing', 'posture']); });
const earlier = () => { const S = S0({ gaits: [walk('stiffKnee')] }); run(S, { walkAdds: true }); return S; }, ids = S => S.weakLinks.active.walking?.items.map(i => i.id), late = NOW + 29 * DAY;
test('added before today: not taken out silently, still in the workout', () => { const S = earlier(), had = ids(S); run(S, {}, NOW + DAY); a.deepEqual(ids(S), had); a.ok(WL.forSession([['squat', 4, '6', 150]], S.weakLinks, LIB, { ...CTX, dayIndex: 0 }).added.some(x => x.rule === 'walking')); });
test('…a newer film can take them out, with a notice, but never bring new ones', () => {
  const S = earlier(); S.gaits.push({ ...walk('stiffKnee', late), findings: ['Balanced, efficient gait'] }); run(S, {}, late); a.ok(!ids(S)); a.equal(S.weakLinks.notices.at(-1).kind, 'removed');
  const T = earlier(), had = ids(T); T.gaits.push({ ...walk('hipExt', late), findings: [TITLE.hipExt, TITLE.stiffKnee] }); run(T, {}, late); a.deepEqual(ids(T), had);
  const U = earlier(); U.gaits.push(walk('hipExt', late)); run(U, {}, late); a.ok(!ids(U)); run(U, {}, late + DAY); a.ok(!ids(U), 'and the new finding is not added the day after either');
});
test('a fair walking film says it will not change the plan, and the app asks for that wording', () => { a.match(practiceNote({ level: 'fair' }, { angles: false }), /won't change your plan/); a.match(app, /practiceNote\(r\?\.quality, \{ angles: WALK_ADDS && /); });
