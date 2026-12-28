// Mind shadow evaluation harness (launch brief §07). Run: node tests/mind-shadow.test.mjs
import * as SH from '../tools/lib/mind-shadow.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); if (!ok) fails++; };

check('proposed rule is off in the app', SH.PROPOSED_RULE_ENABLED === false);
check('no thresholds until a reviewer sets them', SH.THRESHOLDS === null);
const data = SH.syntheticSample();
const r = SH.evaluate(data);
check('verdict says not evaluated for release without thresholds', /NOT EVALUATED FOR RELEASE/.test(r.verdict));
check('deterministic: same input, same report', JSON.stringify(SH.evaluate(SH.syntheticSample())) === JSON.stringify(r));
// Person-level split: nobody in two parts.
const parts = data.people.map(p => SH.splitOf(p.pid)); check('every person in exactly one split', parts.every(x => ['train', 'tune', 'heldout'].includes(x)) && r.split.train + r.split.tune + r.split.heldout === data.people.length);
// No future data: changing a later day never changes an earlier decision.
const p0 = data.people.find(p => SH.splitOf(p.pid) === 'heldout'), before = SH.runPerson(p0, SH.RULES.proposed).slice(0, 30).map(x => x.prompt);
const altered = { ...p0, days: p0.days.map((d, i) => (i >= 30 ? { ...d, mood: 1 } : d)) };
check('no future leakage: later days do not change earlier decisions', JSON.stringify(SH.runPerson(altered, SH.RULES.proposed).slice(0, 30).map(x => x.prompt)) === JSON.stringify(before));
// Unknown labels are not negatives.
const one = { pid: 'x', days: [1, 1, 1, 1].map((m, i) => ({ day: `2026-10-0${i + 1}`, mood: m, label: null })) };
const rows = SH.runPerson(one, SH.RULES.baseline);
check('a missing label is unknown, never a false positive', rows.every(x => x.label === null));
// Equal burden respected.
check('every rule within the same prompt budget', Object.values(r.rules).every(v => v.overall.promptsPerPersonWeek <= r.budgetPerWeek + 1e-9), JSON.stringify(Object.fromEntries(Object.entries(r.rules).map(([k, v]) => [k, v.overall.promptsPerPersonWeek]))));
// Abstains when there is no check-in that day (unknown stays unknown).
check('abstains on a day without a check-in', SH.RULES.selfReport([], '2026-10-01') === null && SH.RULES.baseline([], '2026-10-01') === null);
// Subgroups present with their own n.
check('subgroups reported with sample sizes (language, device, minors, shift work, sparse)', ['lang', 'device', 'minor', 'shift', 'sparse'].every(k => Object.values(r.rules.proposed.subgroups[k]).every(s => s.persons >= 1)));
check('Wilson interval sane', (() => { const w = SH.wilson(5, 10); return w.lo < 0.5 && w.hi > 0.5; })());
process.exit(fails ? 1 : 0);
