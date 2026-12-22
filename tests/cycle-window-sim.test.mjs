// The window simulation (tools/cycle-window-sim.mjs): it must be deterministic, must run the app's own code, and its
// headline figures are pinned so a change to the estimate shows up here and in docs/roadmap/cycle.md together.
// These are NOT quality thresholds chosen to look good: where the app does badly (irregular, changing length) the
// test pins that too. Synthetic women only; software evidence, not real-world evidence. 22 Dec 2026.
import assert from 'node:assert/strict';
import { simulate, markdown, SIM } from '../tools/cycle-window-sim.mjs';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };

const a = simulate(), b = simulate();
eq(JSON.stringify(a), JSON.stringify(b), 'same seed, same result');
ok(JSON.stringify(simulate({ seed: SIM.seed + 1, perGroup: 30 }).rows) !== JSON.stringify(simulate({ perGroup: 30 }).rows), 'a different seed gives different women');
const r = a.rows;
eq(Object.keys(r), ['regular', 'irregular', 'forgotten', 'forgottenAns', 'shortHistory', 'changing']);

// Pinned figures (the table in docs/roadmap/cycle.md). If the estimate changes on purpose, update both, with a dated note.
const pin = (g, f) => eq({ inside: r[g].insidePct, width: r[g].widthDays, app: r[g].appErr, naive: r[g].naiveErr, noDate: r[g].noDatePct }, f, `${g} figures`);
pin('regular', { inside: 88.5, width: 6.87, app: 1.73, naive: 2.11, noDate: 0 });
pin('irregular', { inside: 57.8, width: 11.48, app: 5.68, naive: 6.7, noDate: 16.3 });
pin('forgotten', { inside: 88.6, width: 7.05, app: 1.73, naive: 2.19, noDate: 30.4 });
pin('forgottenAns', { inside: 88.8, width: 6.93, app: 1.69, naive: 3.79, noDate: 7.9 });
pin('shortHistory', { inside: 91.7, width: 7.9, app: 1.75, naive: 2, noDate: 0 });
pin('changing', { inside: 81.1, width: 7.18, app: 2.11, naive: 2.19, noDate: 0 });
eq([r.regular.ahead2.insidePct, r.regular.ahead3.insidePct, r.changing.ahead2.insidePct, r.changing.ahead3.insidePct, r.irregular.ahead2.insidePct], [86.6, 86.1, 69.3, 59.5, 59.7], 'plan-ahead figures, the weak ones included');

// What the figures must keep saying, whatever the exact numbers.
for (const g of Object.keys(r)) ok(r[g].appErr <= r[g].naiveErr, `${g}: the app's date is no worse than "same as last cycle"`);
ok(r.irregular.insidePct < 70, 'irregular cycles: the window holds clearly less often, and the document says so');
ok(r.changing.ahead3.insidePct < r.regular.ahead3.insidePct - 15, 'a changing cycle length breaks the plan-ahead windows, and the document says so');
eq(r.shortHistory.ahead2.checks, 0, 'no plan-ahead window from fewer than 3 cycles');
eq(r.regular.missed.questionsAsked, 0, 'a steady logger is never asked whether she missed a period');
eq(r.forgotten.missed.questionsThatWereRightPct, 100, 'in the forgotten-log group every question was about a real missed log');
ok(r.forgotten.missed.askedOfThosePct < 100, 'and the app does not catch every missed log');
ok(r.irregular.missed.questionsAsked > 0 && r.irregular.missed.questionsThatWereRightPct === 0, 'irregular cycles: some questions are asked when nothing was missed (a cost, reported)');

const md = markdown(a);
ok(/synthetic women/.test(md) && md.split('\n').filter(l => l.startsWith('| ')).length >= 17, 'the Markdown table is complete');
console.log(`cycle-window-sim: all pass (${n})`);
