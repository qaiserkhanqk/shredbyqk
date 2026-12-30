// Athlete season planner (js/periodise.js): macro, meso, micro and the next-block decision.
// Run: node tests/periodise.test.mjs
import * as P from '../js/periodise.js';
import { SPORTS, buildProgram } from '../js/athletes.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const WEEK = 7 * 864e5, T0 = new Date(2026, 11, 7).getTime(); // a Monday

// Macro
const off = P.seasonPlan({ phase: 'off', start: T0, weeks: 10 });
check('off-season: general prep then max strength, filling the 10 weeks', off.map(b => b.block).join() === 'gpp,maxStrength' && off.reduce((a, b) => a + b.weeks, 0) === 10, JSON.stringify(off.map(b => [b.block, b.weeks])));
const pre = P.seasonPlan({ phase: 'pre', start: T0, weeks: 9 });
check('pre-season: strength-speed → speed-strength → speed', pre.map(b => b.block).join() === 'strengthSpeed,speedStrength,speed' && pre.reduce((a, b) => a + b.weeks, 0) === 9);
check('blocks run back to back with no gaps', off.every((b, i) => !i || b.start === off[i - 1].end) && off[0].start === T0);
check('every 4th week of a block is a deload', P.seasonPlan({ phase: 'off', start: T0, weeks: 12 }).every(b => b.deloads.every(w => w % 4 === 0)) && P.seasonPlan({ phase: 'off', start: T0, weeks: 12 })[0].deloads.includes(4));
const ev = P.seasonPlan({ phase: 'pre', start: T0, event: T0 + 12 * WEEK });
check('a key event adds a taper at the end, finishing on the event', ev[ev.length - 1].block === 'taper' && ev[ev.length - 1].end === T0 + 12 * WEEK && ev[ev.length - 1].weeks <= 2, JSON.stringify(ev.map(b => [b.block, b.weeks])));
check('in-season is one maintain block', P.seasonPlan({ phase: 'in', start: T0, weeks: 20 }).map(b => b.block).join() === 'maintain');
check('each block stays inside its own length range (except the last, which takes the rest)', off.slice(0, -1).every(b => b.weeks >= P.BLOCKS[b.block].weeks[0] && b.weeks <= P.BLOCKS[b.block].weeks[1]));

// Meso: where am I
const pos = P.position(off, T0 + 3 * WEEK + 864e5);
check('week 4 of general prep is a deload week', pos.block === 'gpp' && pos.week === 4 && pos.deload === true, JSON.stringify(pos));
check('after the first block, it moves to max strength, week 1', P.position(off, off[1].start + 864e5).block === 'maxStrength' && P.position(off, off[1].start + 864e5).week === 1);
check('past the end → still the last block, marked done', P.position(off, T0 + 30 * WEEK).done === true);
check('deload week: about 60% of the sets, same reps', P.dose('maxStrength', 'strength', 4)[0] === 2 && P.dose('maxStrength', 'strength', 3)[0] === 4 && P.dose('maxStrength', 'strength', 4)[1] === P.dose('maxStrength', 'strength', 3)[1]);
check('max strength is heavier and lower-rep than general prep', P.BLOCKS.maxStrength.dose.strength[1] === '3-5' && P.BLOCKS.gpp.dose.strength[1] === '8-10' && P.BLOCKS.maxStrength.rir < P.BLOCKS.gpp.rir);
check('taper: about half the strength sets of a normal week', P.BLOCKS.taper.dose.strength[0] <= P.BLOCKS.maxStrength.dose.strength[0] / 2);
check('every block explains why it is there', Object.values(P.BLOCKS).every(b => b.why.length > 30 && b.emphasis));

// Micro
const sat = P.microcycle({ matchDays: [6] });
const byDay = w => Object.fromEntries(w.map(x => [x.name, x.kind]));
check('one game on Saturday: heavy Tuesday (MD-4), power Thursday (MD-2), primer Friday, recovery Sunday', byDay(sat).Tuesday === 'A' && byDay(sat).Thursday === 'B' && byDay(sat).Friday === 'P' && byDay(sat).Saturday === 'X' && byDay(sat).Sunday === 'R', JSON.stringify(byDay(sat)));
const two = P.microcycle({ matchDays: [3, 6] });
check('two games (Wed, Sat): one strength session, at least 2 days before the next game, primers before each', two.filter(x => x.kind === 'A').length === 1 && two.filter(x => x.kind === 'P').length === 2 && two.filter(x => x.kind === 'X').length === 2 && two.filter(x => x.kind === 'B').length === 0, JSON.stringify(byDay(two)));
check('in season there is always at least one strength session', [[6], [3, 6], [0], [2, 5], [1, 4]].every(md => P.microcycle({ matchDays: md }).some(x => x.kind === 'A')));
check('no heavy session the day before or on a match day', [[6], [3, 6], [0], [2, 5]].every(md => { const w = P.microcycle({ matchDays: md }); return w.filter(x => x.kind === 'A').every(a => !md.includes(a.day) && !md.includes((a.day + 1) % 7)); }));
const none = P.microcycle({ matchDays: [], trainDays: [1, 3, 5], block: 'maxStrength' });
check('no games: the block\'s own training days', none.map(x => x.name).join() === 'Monday,Wednesday,Friday' && none.every(x => 'AB'.includes(x.kind)));

// The next block from the situation
check('Combine says force is the limiter → max strength', P.nextBlock({ phase: 'off', limiter: 'strength' }).block === 'maxStrength');
check('Combine says speed is the limiter, pre-season → speed block', P.nextBlock({ phase: 'pre', limiter: 'speed' }).block === 'speed');
check('speed limiter in the off-season → strength first, and it says why', P.nextBlock({ phase: 'off', limiter: 'speed' }).block === 'maxStrength' && /base that speed is built on/.test(P.nextBlock({ phase: 'off', limiter: 'speed' }).reason));
check('event in 2 weeks → taper, whatever else', P.nextBlock({ phase: 'pre', limiter: 'strength', weeksToEvent: 2 }).block === 'taper');
check('run down → a deload week first', P.nextBlock({ phase: 'off', readiness: 'recover', lastBlock: 'gpp' }).deload === true);
check('in season → maintain', P.nextBlock({ phase: 'in', limiter: 'power' }).block === 'maintain');
check('no Combine yet → the usual order', P.nextBlock({ phase: 'off', lastBlock: 'gpp' }).block === 'maxStrength' && P.nextBlock({ phase: 'off' }).block === 'gpp');
check('every decision gives a plain reason', [{ phase: 'off' }, { phase: 'pre', limiter: 'power' }, { phase: 'in' }, { phase: 'off', readiness: 'recover' }].every(s => P.nextBlock(s).reason.length > 20));
// 29 Dec 2026: block order by sport, strength first for new lifters, and exercises that follow the block.
const ATH = await import('../js/athletes.js');
const order = o => P.seasonPlan({ phase: 'pre', start: T0, weeks: 12, ...o }).map(b => b.block).join();
check('runners and HYROX never get a speed-strength or speed block', ['marathon', 'hyrox'].every(sport => order({ sport }) === 'maxStrength'));
check('grapplers, strikers and field sports each get their own order', order({ sport: 'wrestling' }) === 'maxStrength,strengthSpeed' && order({ sport: 'boxing' }) === 'strengthSpeed,speedStrength' && order({ sport: 'football' }) === 'strengthSpeed,speedStrength,speed');
check('new to lifting: general base then max strength, in every sport', ATH.SPORTS.every(s => order({ sport: s.id, novice: true }) === 'gpp,maxStrength'));
check('new to lifting: the Combine cannot send them to a speed block', ['power', 'speed', 'agility'].every(limiter => ['gpp', 'maxStrength'].includes(P.nextBlock({ phase: 'pre', limiter, novice: true }).block)));
check('a runner limited by speed is not sent to a block runners do not use', P.nextBlock({ phase: 'pre', limiter: 'speed', sport: 'marathon' }).block === 'maxStrength');
const heavy = ['trapBarJump', 'hyroxSledPush', ...ATH.OLY_IDS]; let same = [], heavyLate = [], empty = [], jumps = [];
for (const s of ATH.SPORTS) for (const r of s.roles) if (!r.runs) for (const tier of ['rec', 'am', 'pro']) {
  const B = block => ATH.buildProgram(s.id, r.id, 'pre', LIB, null, { tier, block, week: 1 }), ids = p => p.plan.flatMap(d => d.items.map(x => x[0]));
  const a = ids(B('strengthSpeed')), b = ids(B('speedStrength')), c = ids(B('speed')), tag = `${s.id} ${r.id} ${tier}`;
  if (a.join() === b.join()) same.push(tag); if (!a.includes('trapBarJump')) jumps.push(tag);
  const power = new Set((r.power || []).concat(ATH.OLY_IDS)); if ([...b, ...c].some(x => heavy.includes(x) && power.has(x) && !(r.strength || []).includes(x))) heavyLate.push(tag);
  for (const p of [B('strengthSpeed'), B('speedStrength'), B('speed')]) if (p.plan.some(d => d.items.length < 3)) empty.push(tag);
}
check('strength-speed and speed-strength give different exercises for every role', !same.length, same);
check('strength-speed has a heavy, fast jump', !jumps.length, jumps);
check('no heavy pulls or loaded sleds as power work in the light blocks', !heavyLate.length, heavyLate);
check('no session is left with under 3 exercises', !empty.length, empty);

// The block sets the sets and reps of the athlete's programme
const sp = SPORTS[0], role = sp.roles[0];
const base = buildProgram(sp.id, role.id, 'off', LIB), gpp = buildProgram(sp.id, role.id, 'off', LIB, null, { block: 'gpp', week: 1 }), mx = buildProgram(sp.id, role.id, 'off', LIB, null, { block: 'maxStrength', week: 1 }), dl = buildProgram(sp.id, role.id, 'off', LIB, null, { block: 'maxStrength', week: 4 });
const firstStrength = pr => pr.plan[0].items[0];
check('same exercises in every block; the block changes the sets and reps', gpp.plan[0].items.map(i => i[0]).join() === mx.plan[0].items.map(i => i[0]).join() && firstStrength(gpp)[2] === '8-10' && firstStrength(mx)[2] === '3-5', `${firstStrength(gpp)} | ${firstStrength(mx)}`);
check('deload week of the block: fewer sets, same reps', firstStrength(dl)[1] < firstStrength(mx)[1] && firstStrength(dl)[2] === firstStrength(mx)[2], `${firstStrength(dl)} vs ${firstStrength(mx)}`);
check('the programme says which block and week it is', mx.block.name === 'Max strength' && mx.block.week === 1 && base.block === undefined);
check('every sport and role builds in every block', SPORTS.every(s2 => s2.roles.every(r => Object.keys(P.BLOCKS).every(b => { const pr = buildProgram(s2.id, r.id, 'off', LIB, null, { block: b, week: 2 }); return pr && pr.plan.every(d => (d.items.length >= 3 || /^(Running|HYROX)/.test(d.focus || '')) && d.items.every(i => i[1] >= 1)); }))));
console.log(fails ? `${fails} FAILED` : 'periodise: all pass');
process.exit(fails ? 1 : 0);
