// Joint-pain flags from the end of a workout reach the coach's weekly summary (profiles.pain_flags).
import { record, forSync } from '../js/jointflag.js';
import { weeklySummary } from '../js/weekly-summary.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) fails++; };
const D = 864e5, now = new Date('2026-12-05T18:00:00').getTime();
const ex = Object.keys(LIB)[0];

let list = record([], ex, 'elbow', now - 1 * D);
list = record(list, ex, 'elbow', now - 3 * D);
list = record(list, ex, 'knee', now - 20 * D); // too old
const out = forSync(list, LIB, { now });
check('only the last 14 days are sent', out.length === 2);
check('newest first', out[0].at > out[1].at);
check('the shape the summary reads: { at, ex, joint }', out.every(f => typeof f.at === 'number' && f.ex === LIB[ex].name && f.joint === 'elbow'));
check('no flags sends an empty list', Array.isArray(forSync(undefined, LIB, { now })) && forSync(undefined, LIB, { now }).length === 0);

const s = weeklySummary({ id: 'c1', name: 'Test', painFlags: out, sets: [], food: [] }, { now });
const line = s.lines.find(l => /Pain flagged/.test(l.text));
check('the weekly summary shows the flags', !!line && /2 times/.test(line.text) && /elbow/.test(line.text));
const old = weeklySummary({ id: 'c1', name: 'Test', painFlags: [{ at: now - 10 * D, ex: 'x', joint: 'knee' }], sets: [], food: [] }, { now });
check('a flag older than this week is not in this week\'s summary', !old.lines.some(l => /Pain flagged/.test(l.text)));

console.log(fails ? `painsync: ${fails} failed` : 'painsync: all pass');
process.exit(fails ? 1 : 0);
