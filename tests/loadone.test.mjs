// One load-spike rule (js/loadone.js) used by the readiness card, the brain rule, the load screen and the coach alert.
// Run: TZ=Asia/Dubai node tests/loadone.test.mjs
import * as L from '../js/loadone.js';
import { loadSpike, recommendToday } from '../js/load.js';
import { TL } from '../js/trainload.js';
import { RULES as BRAIN } from '../js/brain-rules.js';
import { RULES as COACH, perfSummary } from '../js/coachperf.js';
import { readFileSync } from 'node:fs';
let fail = 0, n = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, extra); } };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 12).getTime();
const weeks = (cur, prev) => [...[1, 2, 3].flatMap(w => [0, 2, 4].map(d => ({ at: NOW - (w * 7 + d) * DAY, rpe: 10, minutes: prev / 30 }))), ...[0, 2, 4].map(d => ({ at: NOW - d * DAY, rpe: 10, minutes: cur / 30 }))];

check('one threshold: 1.3', L.SPIKE === 1.3 && TL.ratioWatch === L.SPIKE && COACH.acwr === L.SPIKE);
const br = BRAIN.find(r => r.id === 'recovery.load-spike');
check('the brain rule uses the same threshold and holds increases', br.when.v === L.SPIKE && br.blocksIncrease === true);
check('no other spike number is left in the four files', ['load.js', 'brain-rules.js', 'coachperf.js'].every(f => !/acwr[^\n]{0,40}1\.5|ratio > 1\.[35]\b/.test(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'))));
let r = L.acuteChronic(weeks(1260, 900), NOW);
check('1.4 × the recent weeks is a spike', r.spike && r.ratio === 1.4 && r.pct === 40 && r.thisWeek === 1260 && r.chronic === 900, JSON.stringify(r));
r = L.acuteChronic(weeks(1170, 900), NOW);
check('exactly 1.3 is not', !r.spike && r.ratio === 1.3);
check('too little history: not known, never a spike', (x => x.ratio === null && !x.spike && x.pct === null)(L.acuteChronic(weeks(900, 30), NOW)));
check('load.js loadSpike is the same function', JSON.stringify(loadSpike(weeks(1260, 900), NOW).ratio) === '1.4' && loadSpike(weeks(1260, 900), NOW).spike);
check('entries can carry points directly', L.acuteChronic([...weeks(0, 900).filter(x => x.minutes), { at: NOW, au: 1350 }], NOW).ratio === 1.5);
const line = L.spikeLine(L.acuteChronic(weeks(1260, 900), NOW));
check('the member line says "above your recent weeks", never injury or risk', /40% above your recent weeks/.test(line) && !/injur|risk/i.test(line) && L.spikeLine({ spike: false }) === '', line);
const rec = recommendToday({ check: null, sessions: weeks(1260, 900), now: NOW });
check('the readiness card uses that line', rec.level === 'adjust' && rec.reasons.some(x => /above your recent weeks/.test(x)) && !/injur|risk/i.test(rec.reasons.join(' ')), rec.reasons.join(' | '));
check('a short night offers, with no injury wording', (x => /lighter session is an option/.test(x.reasons.join(' ')) && !/injur|risk/i.test(x.reasons.join(' ')))(recommendToday({ check: null, band: { sleep: { hours: 5, source: 'Apple Health' } }, now: NOW })));

/* what counts as load */
// 27 Dec 2026 (safety brief): the past check-in now says how the exercises felt, as the app writes it; without that answer it is a note, not a session (tests/sa-activity-credit.test.mjs).
const S = { loads: [{ at: NOW - 2 * DAY, rpe: 6, minutes: 50 }], run: { log: [{ at: NOW - DAY, km: 5, key: '1-0' }, { at: NOW - 2 * DAY + 3600e3, km: 4, key: '1-1' }] }, rehab: { active: { checkins: [{ at: NOW - 3 * DAY, during: 2 }, { at: NOW + DAY }] } } };
const e = L.loadEntries(S, { now: NOW });
check('a ticked run with no rating counts, as an estimate', e.some(x => x.kind === 'run' && x.est && x.minutes === Math.round(5 * L.EST.runMinPerKm)));
check('a ticked run within 3 hours of a rated session is not counted twice', e.filter(x => x.kind === 'run').length === 1);
check('a rehab session counts, as an estimate; a future one does not', e.filter(x => x.kind === 'rehab').length === 1 && e.find(x => x.kind === 'rehab').est);
check('rated sessions are untouched and nothing is written to S.loads', e.filter(x => !x.est).length === 1 && S.loads.length === 1);
check('the coach payload leaves rehab sessions out', L.loadEntries(S, { now: NOW, rehab: false }).every(x => x.kind !== 'rehab'));
check('spikeOf reads all of it', L.spikeOf({ loads: weeks(900, 900), run: { log: [{ at: NOW - DAY, km: 20 }] } }, NOW).thisWeek > 900);
check('coach summary still builds', !!perfSummary({ loads: weeks(1260, 900), readiness: [] }, NOW));
console.log(fail ? `${fail} of ${n} FAILED` : `loadone: all ${n} pass`); process.exit(fail ? 1 : 0);
