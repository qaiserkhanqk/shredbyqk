// Sport depth: every phase, movement direction and physical segment, tests with sources. Run: node tests/sportdepth.test.mjs
import { SPORTS, PHASES, buildProgram, parseId, roleOf } from '../js/athletes.js';
import { DEPTH, DIRECTIONS, DIRECTION_IDS, SEGMENT_IDS, directionsFor, ranked, drillDose, rtpOpen, profile } from '../js/sportdepth.js';
import { LIB } from '../js/library.js';
import { WEIGHTS } from '../js/combine/combine.js';
import { MACRO, BLOCKS, seasonPlan } from '../js/periodise.js';
import { conditioning } from '../js/running.js';
import { sportIntent } from '../js/pa.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 300) : ''}`); };
const ids = p => p.plan.flatMap(d => d.items.map(i => i[0]));
const drillIds = new Set(Object.values(DIRECTIONS).flatMap(x => x.drills));
const dirOf = id => DIRECTION_IDS.find(k => DIRECTIONS[k].drills.includes(id));

// ----- Phases -----
check('five season phases: off, pre, in, taper/peak, return to play', PHASES.map(p => p.id).join() === 'off,pre,in,peak,rtp');
check('every sport describes every phase', SPORTS.every(s => PHASES.every(p => (s.season[p.id] || '').length > 20)), SPORTS.filter(s => PHASES.some(p => !s.season[p.id])).map(s => s.id).join());
check('ids round-trip for the new phases', parseId('ath-football-cam-peak')?.phase === 'peak' && parseId('ath-cricket-fastMixed-rtp')?.phase === 'rtp');
check('the season planner has a block for each new phase', MACRO.peak.join() === 'taper' && MACRO.rtp.join() === 'rtp' && BLOCKS.rtp.days === 3 && seasonPlan({ phase: 'rtp', start: 0 })[0].block === 'rtp');
check('conditioning has sessions in every phase', SPORTS.every(s => PHASES.every(p => conditioning(s.id, p.id).sessions.length)));

// ----- Every sport × position × phase still builds -----
let n = 0; const bad = [];
for (const s of SPORTS) for (const r of s.roles) for (const ph of PHASES) for (const week of [1, 3, 4]) {
  const p = buildProgram(s.id, r.id, ph.id, LIB, null, { week }); n++;
  if (!p || !p.plan.length || p.plan.some(d => d.items.some(it => !LIB[it[0]]) || new Set(d.items.map(i => i[0])).size !== d.items.length)) bad.push(`${s.id}/${r.id}/${ph.id}/w${week}`);
}
check(`all ${n} sport × position × phase × week programmes are valid, no repeated exercise in a day`, !bad.length, bad.join(' '));

// ----- Movement directions -----
check('four directions: linear speed, change of direction, lateral, vertical', DIRECTION_IDS.join() === 'linear,cod,lateral,vertical');
check('every direction drill is in the library', [...drillIds].every(id => LIB[id]), [...drillIds].filter(id => !LIB[id]).join());
check('every sport has movement needs for every position', SPORTS.every(s => s.roles.every(r => { const w = directionsFor(s.id, r.id); return w && DIRECTION_IDS.some(k => w[k] > 0); })));
check('football keeper: lateral and vertical first; winger: linear and change of direction first', ranked('football', 'gk').slice(0, 2).sort().join() === 'lateral,vertical' && ranked('football', 'wide').slice(0, 2).sort().join() === 'cod,linear');
const wide = buildProgram('football', 'wide', 'pre', LIB), gk = buildProgram('football', 'gk', 'pre', LIB);
check('pre-season winger trains top speed and cutting', ids(wide).includes('flySprint') && ids(wide).includes('cutDrill'), ids(wide).join());
check('pre-season keeper trains side-on movement and jumps', ids(gk).some(x => ['skaterBounds', 'lateralShuffle'].includes(x)) && ids(gk).includes('yFrontBoxJump'), ids(gk).join());
check('off-season speed work is technique-paced acceleration, not flying sprints', ids(buildProgram('football', 'wide', 'off', LIB)).includes('accelSprint') && !ids(buildProgram('football', 'wide', 'off', LIB)).includes('flySprint'));
check('marathon gets straight-line and springy jump work, never cutting or side-on', ids(buildProgram('marathon', 'time', 'pre', LIB)).filter(x => drillIds.has(x)).every(x => ['linear', 'vertical'].includes(dirOf(x))) && ids(buildProgram('marathon', 'first', 'pre', LIB)).filter(x => drillIds.has(x)).every(x => dirOf(x) === 'linear'));

// ----- Progression inside a block -----
const r = w => drillDose('pre', 'linear', w).rounds;
check('drills progress week by week (more rounds), then a lighter deload week 4', r(1) < r(2) && r(2) < r(3) && r(4) < r(3) && drillDose('pre', 'linear', 4).deload, [1, 2, 3, 4].map(r).join());
check('in-season and taper drills stay short and flat', drillDose('in', 'cod', 3).rounds === drillDose('in', 'cod', 1).rounds && drillDose('peak', 'linear', 1).rounds <= 3);
const wk = (p, w) => p.plan.flatMap(d => d.items).find(i => i[0] === 'flySprint')?.[1];
check('…and the programme carries it: week 3 has more sprint rounds than week 1', wk(buildProgram('football', 'wide', 'pre', LIB, null, { week: 3 })) > wk(buildProgram('football', 'wide', 'pre', LIB, null, { week: 1 })));

// ----- Taper / peak -----
const vol = p => p.plan.reduce((a, d) => a + d.items.reduce((b, i) => b + i[1], 0), 0);
const pre = buildProgram('football', 'cb', 'pre', LIB), peak = buildProgram('football', 'cb', 'peak', LIB);
check('taper: two short days, clearly less work than pre-season, weights kept heavy (low reps)', peak.plan.length === 2 && vol(peak) < vol(pre) * 0.7 && peak.plan[0].items.some(i => i[2] === '2-3') && peak.weeks === 2, `${vol(peak)} vs ${vol(pre)}`);

// ----- Return to play -----
check('return to play opens straight running first, then landing, cutting, side-on', rtpOpen(1).join() === 'linear' && rtpOpen(2).includes('vertical') && !rtpOpen(2).includes('cod') && rtpOpen(3).includes('cod') && rtpOpen(4).includes('lateral'));
const rtp = w => buildProgram('football', 'wide', 'rtp', LIB, null, { week: w }).plan.find(d => d.name === 'Move again').items.map(i => i[0]).filter(x => drillIds.has(x)).map(dirOf);
check('…week 1 movement day has only straight running; week 3 adds cutting; week 4 adds lateral', rtp(1).join() === 'linear' && rtp(3).includes('cod') && !rtp(3).includes('lateral') && rtp(4).includes('lateral'), [1, 3, 4].map(w => rtp(w).join('+')).join(' | '));
check('…three days, comfortable weights (8–10 reps), no jumps in week 1', buildProgram('football', 'st', 'rtp', LIB, null, { week: 1 }).plan.length === 3 && buildProgram('football', 'st', 'rtp', LIB, null, { week: 1 }).plan[0].items[0][2] === '8-10' && !ids(buildProgram('football', 'st', 'rtp', LIB, null, { week: 1 })).some(x => ['jumpSquat', 'yFrontBoxJump'].includes(x)));
check('Nordic and Copenhagen in every football phase, return to play included', PHASES.every(ph => ['nordic', 'copenhagen'].every(x => ids(buildProgram('football', 'fb', ph.id, LIB)).includes(x))));

// ----- Football in full -----
const fb = SPORTS.find(s => s.id === 'football');
check('football: eight positions, incl. box-to-box midfielder and number 10', fb.roles.map(x => x.id).join() === 'gk,cb,fb,cdm,cm,cam,wide,st', fb.roles.map(x => x.id).join());
check('…every position has Combine weights', fb.roles.every(x => WEIGHTS[`football:${x.id}`]));
check('…all six physical segments described', SEGMENT_IDS.every(k => (DEPTH.football.segments[k] || '').length > 30));
const fbt = DEPTH.football.tests;
check('…tests cover sprint, top speed, jump, change of direction, COD deficit, Yo-Yo, Nordic, single-leg symmetry', ['sprint10', 'fly10', 'cmj', 's505', 'codDeficit', 'yoyo', 'nordic', 'slHop'].every(id => fbt.some(t => t.id === id)));
check('…every test has a reference and a dated source', fbt.every(t => t.ref && /\b(19|20)\d\d\b/.test(t.src) && t.how));
check('…a return-to-play ladder with a source', DEPTH.football.rtp.length >= 4 && /Buckthorpe/.test(DEPTH.football.rtpSrc));
const pf = profile('football', 'cam');
check('profile for the UI: 4 directions with need, 6 segments, tests, ladder', pf.directions.length === 4 && pf.segments.length === 6 && pf.tests.length === fbt.length && pf.rtp.length);
check('Muhammad hears "I play number 10" and "box to box"', sportIntent('I play football as a number 10')?.role === 'cam' && sportIntent('i play box to box midfield in football')?.role === 'cm');
check('…and "coming back from injury" or "taper"', sportIntent('I play football as a winger, coming back from injury')?.phase === 'rtp' && sportIntent('I play football, striker, taper before the final')?.phase === 'peak');

const FULL = SPORTS.map(s => s.id);

// ----- Every sport in full (FULL grows as each sport gets its depth) -----
for (const id of FULL) {
  const sp = SPORTS.find(s => s.id === id), dp = DEPTH[id];
  check(`${sp.name}: every position has its own movement needs`, sp.roles.every(r => dp.roles?.[r.id] && DIRECTION_IDS.some(k => dp.roles[r.id][k] > 0)), sp.roles.filter(r => !dp.roles?.[r.id]).map(r => r.id).join());
  check(`${sp.name}: every position has Combine weights`, sp.roles.every(r => WEIGHTS[`${id}:${r.id}`]));
  check(`${sp.name}: all six physical segments described`, SEGMENT_IDS.every(k => (dp.segments?.[k] || '').length > 30));
  check(`${sp.name}: at least five field tests, each with a reference, a dated source and how to do it`, (dp.tests || []).length >= 5 && dp.tests.every(t => t.ref && /\b(19|20)\d\d\b/.test(t.src) && t.how));
  check(`${sp.name}: a return-to-play ladder with a source`, (dp.rtp || []).length >= 4 && /\b(19|20)\d\d\b/.test(dp.rtpSrc || ''));
  check(`${sp.name}: the UI profile has 4 directions, 6 segments, the tests and the ladder`, (pr => pr.directions.length === 4 && pr.segments.length === 6 && pr.tests.length === dp.tests.length && pr.rtp.length)(profile(id, sp.roles[0].id)));
}

// ----- Words -----
const words = JSON.stringify(DEPTH) + SPORTS.map(s => JSON.stringify(s.season) + s.roles.map(x => x.desc).join(' ')).join(' ') + Object.values(LIB).filter(x => drillIds.has(x.id)).map(x => x.guide).join(' ');
check('no banned words, no medical promises', !/unlock|elevate|revolution|game-changer|guarantee|\bcure|\bheal(s|ing)?\b|\bprevents?\b/i.test(words), (words.match(/unlock|elevate|revolution|game-changer|guarantee|\bcure|\bheal(s|ing)?\b|\bprevents?\b/gi) || []).join());
console.log(fails ? `${fails} FAILED` : 'sportdepth: all pass'); if (fails) process.exit(1);
