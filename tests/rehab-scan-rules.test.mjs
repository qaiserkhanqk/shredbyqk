// Scan-report tick-list rules (js/rehab-scan-rules.js): strictest wins, blanks mean the most protected answer, rules
// only ever hold back (never move on), flag off by default, unsigned until QK and the physio sign the form.
// Run: node tests/rehab-scan-rules.test.mjs
import * as R from '../js/rehab-scan-rules.js';
import * as IM from '../js/rehab-imaging.js';
import { LIB } from '../js/library.js';
import { CONDITIONS } from '../js/rehab.js';
import fs from 'fs';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const DAY = 864e5, NOW = new Date('2026-12-17T10:00:00Z').getTime();
const iso = t => new Date(t).toISOString().slice(0, 10);
const item = (ticks, { daysAgo = 3, review = null } = {}) => ({ id: 'i' + Math.random(), at: NOW - daysAgo * DAY, takenOn: iso(NOW - daysAgo * DAY), ticks, review });
const dec = (ticks, o = {}) => R.decide([item(ticks, o)], { now: NOW, phase: o.phase ?? 0 });

// 21 Dec 2026, QK: "switch on each and every feature… so I can test it". Scan rules run ON FOR REVIEW before the form is
// signed (SCAN_REVIEW). They only make a programme more cautious. The signature itself is still never supplied by data.
const st = mem();
// 25 Dec 2026 (Injury & Recovery brief, section G, baseline finding "the two switches default on and the sign-off was
// empty"): review mode is off again and the switch ships off. Was: default === true, SCAN_REVIEW.on === true and
// scanRulesOn(st) true. Unsigned rules do not steer a programme; what they held back is kept as limits
// (tests/rehab-limits.test.mjs: nothing is released by this change).
check('scan rules are OFF while the form is unsigned (default off, review mode off)', IM.IMAGING_FLAGS.scanRules.default === false && R.SCAN_REVIEW.on === false && R.signedOff() === false && IM.scanRulesOn(st) === false);
IM.setImagingFlag('scanRules', true, st); IM.setImagingFlag('imagingReport', false, st);
check('scanRules alone does nothing without the scan-report flag', IM.scanRulesOn(st) === false);
IM.setImagingFlag('imagingReport', true, st);
check('an owner can still switch the rules off on a phone', IM.scanRulesOn({ getItem: () => JSON.stringify({ imagingReport: true, scanRules: false }) }) === false);
check('local data cannot supply the signature', (() => { IM.scanRulesOn({ getItem: () => JSON.stringify({ imagingReport: true, scanRules: true, qk: true, physio: true, at: NOW }) }); return R.signedOff() === false; })());
check('unreadable storage falls back to the shipped default (off; 25 Dec 2026, was on for review)', IM.scanRulesOn({ getItem: () => { throw Error(); } }) === false);
check('a saved switch cannot turn unsigned rules on', IM.scanRulesOn({ getItem: () => JSON.stringify({ imagingReport: true, scanRules: true }) }) === false);
const hold = item({ fractureHealing: { bone: 'central' } });
// 25 Dec 2026: the rule itself is unchanged and still checked directly (it no longer runs through the switch).
const gated = R.decide([hold], { now: NOW });
check('the draft rule: a central fracture stops the start and sends the person to a doctor (more cautious, never less)', IM.scanRulesOn(st) === false && !!gated?.stop && !R.phaseAllowed(gated, 0) && R.filterExercises([['walk', 'x']], gated).length === 0);
check('reports and their ticks remain available for review', IM.imagingOn(st) && hold.ticks.fractureHealing.bone === 'central');
check('form is not signed off yet', R.signedOff() === false && R.SIGNOFF.qk === null && R.SIGNOFF.physio === null);

// Library: every exercise a rule names exists, and every rule-touched phase exercise is spelled right
const known = new Set([...Object.keys(LIB), ...CONDITIONS.flatMap(c => c.phases.flatMap(p => p.exercises.map(([id]) => id)))]);
const missing = R.groupedIds().filter(id => !known.has(id));
check('every grouped exercise exists in the library', !missing.length, missing.join(', '));

// No ticks
check('no reports: nothing applies', R.decide([], { now: NOW }) === null);
check('report without ticks: nothing applies', R.decide([{ id: 'x', at: NOW }], { now: NOW }) === null);

// Stops
check('spine/pelvis/hip break: do not start', dec({ fractureHealing: { bone: 'central' } }).stop?.level === 'assess');
check('break with bone not given: do not start (blank = most protected)', !!dec({ fractureHealing: {} }).stop);
check('full tendon rupture: urgent stop', dec({ tendon: { kind: 'full' } }).stop?.level === 'urgent');
check('knee locks: urgent stop', dec({ meniscus: { kind: 'wear', locking: 'yes' } }).stop?.level === 'urgent');
check('traumatic meniscus tear: see specialist first', dec({ meniscus: { kind: 'injury', locking: 'no' } }).stop?.level === 'assess');
check('cord mentioned: urgent stop', dec({ disc: { cord: 'yes' } }).stop?.level === 'urgent');
check('high-risk stress fracture: urgent stop', dec({ stressFracture: { site: 'high' } }).stop?.level === 'urgent');
check('stress fracture site unknown: stop', !!dec({ stressFracture: {} }).stop);
check('high ankle sprain: stop', !!dec({ ligamentPartial: { where: 'highAnkle' } }).stop);
check('several ligaments: stop', !!dec({ ligamentFull: { which: 'multi' } }).stop);
check('"something else": stop', !!dec({ other: {} }).stop);
check('inflammatory arthritis: stop (rheumatology plan first)', !!dec({ arthritis: { kind: 'inflam' } }).stop);
check('a stop hides every exercise', R.filterExercises([['walk', '10 min'], ['quadSet', '3x10']], dec({ other: {} })).length === 0);

// Strictest wins
const two = R.decide([item({ arthritis: { kind: 'oa' } }), item({ tendon: { kind: 'full' } })], { now: NOW });
check('a stop on one report beats a note on another', two.stop?.level === 'urgent');
const caps = R.decide([item({ noRunning: { weeks: 6 } }), item({ tendon: { kind: 'tendinopathy' } })], { now: NOW });
check('lowest phase cap wins (phase 1 over phase 2)', caps.cap === 0);
check('blocked exercises are the union', caps.block.includes('runEasy') && caps.block.includes('calfStretch'));
const urg = R.decide([item({ other: {} }), item({ disc: { cord: 'yes' } })], { now: NOW });
check('most urgent stop wins', urg.stop.level === 'urgent');

// Blanks are the most protected answer
check('weight-bearing not given = no weight: standing work blocked', dec({ weightBearing: {} }).block.includes('walk') && dec({ weightBearing: {} }).cap === 0);
check('full weight still blocks jumping', dec({ weightBearing: { status: 'fwb' } }).block.includes('hopDrill'));
check('surgery date not given counts from today', dec({ surgery: { op: 'aclr' } }).block.includes('runEasy'));
check('unknown operation: surgeon plan first (stop)', !!dec({ surgery: { op: 'other' } }).stop);

// Time floors
check('ACL reconstruction: no running at 10 weeks', dec({ surgery: { op: 'aclr', opDate: iso(NOW - 70 * DAY) } }).block.includes('runEasy'));
check('ACL reconstruction: running allowed after 12 weeks (cutting still held)', (() => { const d = dec({ surgery: { op: 'aclr', opDate: iso(NOW - 90 * DAY) } }, { review: { clears: true } }); return !d.block.includes('runEasy') && d.block.includes('cuttingDrill'); })());
check('ACL reconstruction: sport drills held until 9 months', dec({ surgery: { op: 'aclr', opDate: iso(NOW - 250 * DAY) } }).block.includes('hopDrill'));
check('meniscus repair: no hopping before week 21', dec({ surgery: { op: 'meniscusRepair', opDate: iso(NOW - 140 * DAY) } }).block.includes('hopDrill'));
check('no-running instruction is never shortened', dec({ noRunning: { weeks: 8 } }, { daysAgo: 50 }).block.includes('runEasy'));
check('no-running instruction ends on time', !dec({ noRunning: { weeks: 4 } }, { daysAgo: 35 }).block.includes('runEasy'));
check('weeks out of range are clamped (no 0-week lock)', dec({ noRunning: { weeks: 0 } }).block.includes('runEasy'));
// 25 Dec 2026 (Injury & Recovery brief, section G): a blank number of weeks used to become 6 weeks. Now it has no end.
check('no-running with no time given never ends by itself (was: 6 weeks made up)', dec({ noRunning: {} }, { daysAgo: 60 }).block.includes('runEasy') && dec({ noRunning: { weeks: '' } }, { daysAgo: 170 }).block.includes('runEasy') && dec({ noRunning: { weeks: 'soon' } }, { daysAgo: 100 }).cap === 1);
check('and a clinician "mark as read" tick does not end it either', dec({ noRunning: {} }, { daysAgo: 60, review: { clears: true } }).block.includes('runEasy'));
check('the words do not name a number of weeks that was never given', !/\d+ weeks/.test(dec({ noRunning: {} }).blockWhy.join(' ')));

// Clinician clearance lifts only the "until cleared" holds
const healing = { fractureHealing: { bone: 'leg' } };
check('healing leg break: phase 1 cap', dec(healing).cap === 0);
check('cleared at 4 weeks: the 6-week floor still holds', dec(healing, { daysAgo: 28, review: { clears: true } }).cap === 0);
check('cleared at 8 weeks: phase cap lifts', dec(healing, { daysAgo: 56, review: { clears: true } }).cap == null);
check('cleared at 8 weeks: 12-week impact floor still holds', dec(healing, { daysAgo: 56, review: { clears: true } }).block.includes('hopDrill'));
check('read without lifting holds: they stay', dec(healing, { daysAgo: 56, review: { clears: false } }).cap === 0);

// "Until phase 3" holds
check('partial sprain: hops blocked before phase 3', dec({ ligamentPartial: { grade: '1', where: 'ankle' } }, { phase: 1 }).block.includes('hopDrill'));
check('partial sprain: hops open at phase 3', !dec({ ligamentPartial: { grade: '1', where: 'ankle' } }, { phase: 2 }).block.includes('hopDrill'));

// Notes, refer list
check('disc without leg pain: note only, no blocks', (() => { const d = dec({ disc: { limb: 'no', cord: 'no' } }); return !d.stop && !d.block.length && d.notes.length === 1; })());
check('osteoarthritis: scan severity does not change the start', dec({ arthritis: { kind: 'oa' } }).cap == null);
check('common stop-and-see-a-doctor signs always listed', R.COMMON_REFER.every(x => dec({ arthritis: { kind: 'oa' } }).refer.includes(x)));

// Stale reports
check('report over 6 months old: ignored', R.decide([item({ tendon: { kind: 'full' } }, { daysAgo: 200 })], { now: NOW }) === null);

// Never moves anyone on
check('phaseAllowed blocks moving above the cap', R.phaseAllowed({ cap: 0 }, 1) === false && R.phaseAllowed({ cap: 1 }, 1) === true);
check('phaseAllowed: no rules = no effect', R.phaseAllowed(null, 3) === true);
check('filterExercises never adds', R.filterExercises([['walk', 'x']], { block: [] }).length === 1);
const src = fs.readFileSync(new URL('../js/rehab-scan-rules.js', import.meta.url), 'utf8');
check('rules never set plan.phase or write storage', !/\.phase\s*=[^=]|localStorage|fetch\(|indexedDB/.test(src));

// Every row has at least one source or a [J] mark on each part (for the review form)
const parts = R.formRows(NOW).flatMap(r => r.cases.flatMap(c => c.parts.map(p => ({ r: r.id, p }))));
const unsourced = parts.filter(({ p }) => !(p.src?.length || p.j)).map(({ r, p }) => r + ':' + (p.why || p.stop?.why || p.note || 'refer').slice(0, 40));
check('every part has a source or a judgement mark', !unsourced.length, [...new Set(unsourced)].join(' | '));

// Words
const strings = (src.match(/'(?:[^'\\]|\\.)*'|`[^`]*`/g) || []).join(' ').toLowerCase();
const banned = ['diagnose', ' treat', 'cure', 'accurate', 'validated', 'unlock', 'elevate', 'game-changer'].filter(w => strings.includes(w));
check('no banned words in client-facing text', !banned.length, banned.join(', '));

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
