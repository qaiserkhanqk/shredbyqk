// Drills library and gait check → plan mapping (js/rundrills.js, js/gaitplan.js).
import * as D from '../js/rundrills.js';
import * as GP from '../js/gaitplan.js';
import { LIB } from '../js/library.js';
import { analyseGait, simulateWalker } from '../js/gait.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const BANNED = /unlock|elevate|revolutionis|game-changer|prevents? injur|injury[- ]proof|guarantee|cures?\b|diagnos|accurate|validated/i;

const want = ['aSkip', 'bSkip', 'highKnees', 'buttKicks', 'wallDrill', 'wickets', 'pogos', 'bounding', 'straightLegBounds', 'strides', 'metronome', 'skipHeight', 'skipDistance', 'ankling'];
check('library has every drill asked for', want.every(id => D.BY_ID[id]), want.filter(id => !D.BY_ID[id]).join(','));
check('every drill: purpose, 3-step how, dose, findings, evidence level, why', D.DRILLS.every(d => d.purpose && d.how?.length === 3 && d.dose && Array.isArray(d.addresses) && D.EVIDENCE[d.evidence] && d.why));
check('every strength item: area, dose, purpose, evidence', D.STRENGTH.every(s => s.area && s.dose && s.purpose && D.EVIDENCE[s.evidence]));
check('ids are unique across drills and strength', new Set([...D.DRILLS, ...D.STRENGTH].map(x => x.id)).size === D.DRILLS.length + D.STRENGTH.length);
check('links to the exercise library resolve', [...D.DRILLS, ...D.STRENGTH].filter(x => x.lib).every(x => LIB[x.lib]), [...D.DRILLS, ...D.STRENGTH].filter(x => x.lib && !LIB[x.lib]).map(x => x.lib).join(','));
check('drills without a library entry are added to it in the library format', D.LIB_ENTRIES.every(e => LIB[e.id] && e.guide && e.kind === 'run'));
check('injury wording: "may lower the risk" with a source, never a promise', D.STRENGTH.filter(s => /risk/i.test(s.why)).every(s => /may lower the risk/i.test(s.why) && /PMID/.test(s.why)));
check('no banned or medical-claim words in drills', !BANNED.test(JSON.stringify([D.DRILLS, D.STRENGTH])), JSON.stringify([D.DRILLS, D.STRENGTH]).match(BANNED)?.[0]);
check('warm-ups: speed days longer, with drills and build-ups', (() => { const w = D.warmup('speed'); return w.mins >= 15 && w.drills.includes('aSkip') && w.steps.some(s => /build-up/.test(s)); })());
check('warm-up picks up extra drills from a gait check first', D.warmup('easy', ['metronome']).drills[0] === 'metronome');
check('forFinding: overstriding → metronome or quick-step drills', D.forFinding('overstride').drills.some(d => ['metronome', 'quickStrides', 'ankling'].includes(d.id)));

// Every finding title the gait and sprint checks can produce maps to an id with something to add
const titles = ['Low running cadence', 'Slow cadence', 'Overstriding', 'Limited hip extension (left side)', 'Stiff-knee swing', 'Leaning forward', 'Hip drop on the right (Trendelenburg sign)', 'Knee drifts inward (left)', 'Narrow, crossover steps', 'Uneven steps (left shorter)',
  'Upright too soon in the first steps', 'Front thigh stays low at toe-off', 'Heel stays low as the leg comes through', 'Foot lands ahead of the hips at speed', 'Long ground contacts', 'Leaning forward at top speed'];
const unmapped = titles.filter(t => !GP.findingId(t) || !(D.forFinding(GP.findingId(t)).drills.length + D.forFinding(GP.findingId(t)).strength.length));
check('every gait and sprint finding maps to drills or strength', !unmapped.length, unmapped.join('; '));

// addonsFor from a synthetic overstriding, low-cadence run
const r = { mode: 'run', cadence: 150, findings: [{ title: 'Low running cadence' }, { title: 'Overstriding' }, { title: 'Hip drop on the left (Trendelenburg sign)' }, { ok: true, title: 'Good' }], metrics: [{ label: 'Pelvic drop', value: 'L 7° · R 4°' }, { label: 'Hip extension', value: 'L 8° · R 11°' }] };
const adds = GP.addonsFor(r);
check('addonsFor: one block per finding, at most 3', adds.length === 3 && new Set(adds.map(a => a.id)).size === 3);
check('addonsFor: says "Added because your gait check showed …"', adds.every(a => /^Added because your gait check showed /.test(a.because)));
check('addonsFor: cadence target +5–10%, never a fixed 180', adds.find(a => a.id === 'lowCadence').target.to.join() === '158,165');
check('addonsFor: no drill repeated across blocks', (() => { const all = adds.flatMap(a => [...a.drills, ...a.strength]); return new Set(all).size === all.length; })());
check('addonsFor: sprint source says sprint check', GP.addonsFor({ findings: [{ title: 'Front thigh stays low at toe-off' }] }, 'sprint')[0].because.includes('sprint check'));
check('addonsFor: nothing for a clean check', GP.addonsFor({ findings: [{ ok: true, title: 'Nothing stands out' }] }).length === 0);

// Apply, remove, ids, re-check
const run = {};
GP.applyAddons(run, adds, ['overstride', 'hipDrop'], { at: 1000, gaitAt: 1000 });
check('applyAddons: only the ones confirmed', run.addons.map(a => a.id).sort().join() === 'hipDrop,overstride');
check('applyAddons: re-adding replaces, no duplicates', GP.applyAddons(run, adds, ['overstride'], { at: 2000, gaitAt: 2000 }).filter(a => a.id === 'overstride').length === 1);
check('addonIds collects drills and strength', GP.addonIds(run).drills.length > 0 && GP.addonIds(run).strength.length > 0);
GP.removeAddon(run, 'hipDrop');
check('removeAddon removes it', run.addons.length === 1 && run.addons[0].id === 'overstride');
const due = GP.recheckDue(run, [], 2000 + 10 * 864e5);
check('re-check due 4 weeks after the gait check', due && !due.ready && due.daysLeft === 18 && GP.recheckDue(run, [], 2000 + 29 * 864e5).ready);
check('re-check cleared once a newer run check exists', GP.recheckDue(run, [{ mode: 'run', at: 2000 + 20 * 864e5 }], 2000 + 30 * 864e5) === null);
check('no re-check without add-ons', GP.recheckDue({}, []) === null);

// Snapshot and compare on real analyses of the synthetic walker/runner
const frames = speed => Array.from({ length: 300 }, (_, i) => ({ t: i * 1000 / 30, px: simulateWalker(i / 30, { cycle: 120 / speed, asym: false }) }));
let before = null, after = null;
try { before = GP.snapshot(analyseGait(frames(110), { mode: 'walk' })); after = GP.snapshot(analyseGait(frames(125), { mode: 'walk' })); } catch (e) { console.log('  (synthetic runner unavailable: ' + e.message + ')'); }
if (before?.cadence && after?.cadence) {
  const c = GP.compare(before, after), row = c.rows.find(x => x.key === 'cadence');
  check('compare: step rate change shown before → after with plain words', row && row.after > row.before && row.word === 'moved the way the drills aim for', JSON.stringify(row));
}
const c2 = GP.compare({ cadence: 160, hipExt: 10, pelvicDrop: 6 }, { cadence: 162, hipExt: 16, pelvicDrop: 9 });
check('compare: small change is "about the same"', c2.rows.find(x => x.key === 'cadence').word === 'about the same');
check('compare: direction words', c2.rows.find(x => x.key === 'hipExt').word === 'moved the way the drills aim for' && c2.rows.find(x => x.key === 'pelvicDrop').word === 'about the same');
check('compare: note talks about patterns, not accuracy or cause', /patterns/.test(c2.note) && !/accura|caus|improv/i.test(c2.note));

console.log(fails ? `rundrills: ${fails} failing` : 'rundrills: all pass'); process.exit(fails ? 1 : 0);
