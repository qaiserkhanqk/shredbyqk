// Athlete section: every sport and role builds a valid programme from real library exercises.
import { SPORTS, PHASES, buildProgram, parseId, roleOf, WEEK } from '../js/athletes.js';
import { LIB } from '../js/library.js';
import { nextBlock } from '../js/refresh.js';
import { scheme } from '../js/programs.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

// 18 Dec 2026, deliberate change: QK asked for the four martial-arts profiles (wrestling, BJJ, taekwondo, Muay Thai).
check('sports: batch 1, marathon and HYROX (2026-12-02), four combat sports (2026-12-18)', SPORTS.map(s => s.id).join() === 'cricket,football,hockey,mma,boxing,wrestling,bjj,taekwondo,muayThai,padel,tennis,squash,marathon,hyrox', SPORTS.map(s => s.id).join());
check('cricket has the three fast-bowling actions', ['fastSide', 'fastFront', 'fastMixed'].every(r => roleOf('cricket', r)));
check('football has all eight positions (box-to-box and number 10 added 2026-12-06)', SPORTS.find(s => s.id === 'football').roles.length === 8);
const missing = SPORTS.flatMap(s => [...(s.protect || []), ...s.roles.flatMap(r => [...(r.power || []), ...(r.strength || []), ...(r.trunk || []), ...(r.protect || []), r.condition])].filter(id => id && !LIB[id]).map(id => `${s.id}:${id}`));
check('every exercise exists in the library', !missing.length, [...new Set(missing)].join(' '));

let n = 0, bad = [];
for (const s of SPORTS) for (const r of s.roles) for (const ph of PHASES) {
  const p = buildProgram(s.id, r.id, ph.id, LIB); n++;
  // Default level is competitive amateur (2026-12-09): off 4, pre 4, in 2, taper 2, return to play 3 (endurance roles: gym days only).
  const days = r.runs ? { off: 3, pre: 2, in: 2, peak: 2, rtp: 3 }[ph.id] : { ...WEEK.am, rtp: [1, 2, 3] }[ph.id].length;
  // Endurance sports add their run (or HYROX station) days after the gym days; those are single sessions.
  const runs = (r.runs?.[ph.id] || r.runs?.[{ peak: 'in', rtp: 'off' }[ph.id]])?.length || 0, isRun = d => /^(Running|HYROX)/.test(d.focus || '');
  if (!p || p.plan.length !== days + runs || p.plan.some(d => (d.items.length < 3 && !isRun(d)) || d.items.some(it => !LIB[it[0]]))) bad.push(`${s.id}/${r.id}/${ph.id}`);
}
check(`all ${n} sport × role × phase programmes are valid`, !bad.length, bad.join(' '));

const mixed = buildProgram('cricket', 'fastMixed', 'off', LIB), side = buildProgram('cricket', 'fastSide', 'off', LIB);
const ids = p => p.plan.flatMap(d => d.items.map(i => i[0]));
check('mixed-action bowler gets more trunk-protection work than side-on', ids(mixed).filter(i => ['pallof', 'suitcaseCarry', 'backExtHold', 'sidePlank'].includes(i)).length > ids(side).filter(i => ['pallof', 'suitcaseCarry', 'backExtHold', 'sidePlank'].includes(i)).length);
check('mixed-action bowler is flagged for a technique review', /lumbar stress/.test(mixed.flag));
check('Nordic and Copenhagen run in every football phase', PHASES.every(ph => ['nordic', 'copenhagen'].every(x => ids(buildProgram('football', 'wide', ph.id, LIB)).includes(x))));
const off = buildProgram('football', 'cb', 'off', LIB), inn = buildProgram('football', 'cb', 'in', LIB);
const vol = p => p.plan.reduce((a, d) => a + d.items.reduce((b, i) => b + i[1], 0), 0);
check('in-season volume is well below off-season', vol(inn) < vol(off) * 0.6, `${vol(inn)} vs ${vol(off)}`);
check('pre-season power uses low reps', buildProgram('mma', 'striker', 'pre', LIB).plan[0].items.some(i => i[2] === '3-5'));
check('all-rounder volume is lower than a pure bowler', vol(buildProgram('cricket', 'allrounder', 'off', LIB)) < vol(side));
check('neck work in every MMA programme', PHASES.every(ph => ids(buildProgram('mma', 'allround', ph.id, LIB)).includes('neckIso')));
check('evidence gaps are carried for the app to show', /concussion/.test(buildProgram('mma', 'striker', 'off', LIB).gaps));
check('id round-trips', JSON.stringify(parseId('ath-cricket-fastMixed-pre')) === '{"sport":"cricket","role":"fastMixed","phase":"pre"}');
check('a monthly refresh works on athlete programmes', nextBlock(off, { block: 1, plan: off.plan }, { lib: LIB }).plan.length === off.plan.length);
check('timed and interval items are single pieces', ids(off).length && off.plan.flatMap(d => d.items).filter(i => LIB[i[0]].coach === 'intervals').every(i => i[1] === 1));
check('rep ranges feed the progression engine', scheme(4, '5-6') && off.plan[0].items[0][2] === '5-6');

// The strength base (QK, 2026-12-06): every field, court and combat role gets a heavy hinge, an upper pull, a press and a
// weightlifting derivative off-season; in-season the clean pull; none in return to play; endurance roles keep their plan.
{
  const ids = p => p.plan.flatMap(d => d.items.map(x => x[0]));
  const HINGE = ['deadlift', 'trapBarDeadlift'], PULL = ['pullUp', 'chinUp', 'bentRow', 'dbRow', 'cableRow', 'towelPullUp'], PRESS = ['press', 'landminePress', 'benchPress', 'dbBench', 'dbShoulderPress', 'xStandingDumbbellShoulderPress', 'yPushPress'];
  const miss = [];
  for (const s of SPORTS) for (const r of s.roles) {
    if (r.runs) continue;
    const off = ids(buildProgram(s.id, r.id, 'off', LIB)), inS = ids(buildProgram(s.id, r.id, 'in', LIB)), rtp = ids(buildProgram(s.id, r.id, 'rtp', LIB));
    const ok = HINGE.some(x => off.includes(x)) && PULL.some(x => off.includes(x)) && PRESS.some(x => off.includes(x)) && off.includes('yHangPowerClean') && inS.includes('yCleanPull') && !rtp.some(x => /^y(Hang)?(Power)?Clean/.test(x));
    if (!ok) miss.push(`${s.id}/${r.id}`);
  }
  check('base lifts: hinge, pull, press and hang power clean off-season; clean pull in-season; none in return to play', !miss.length, miss.join(', '));
  const gk = buildProgram('football', 'gk', 'off', LIB).plan.find(d => /Power/.test(d.name)).items.find(x => x[0] === 'yHangPowerClean');
  check('weightlifting is always sets of 3', gk && gk[2] === '3', JSON.stringify(gk));
  check('endurance roles keep their own plan (no weightlifting)', !ids(buildProgram('marathon', 'first', 'off', LIB)).includes('yHangPowerClean'));
}

// 18 Dec 2026: every programme id the app builds must parse back to its sport, role and phase, or the app cannot open
// it (muayThai's capital T broke parseId once; the unit tests built programmes directly and never noticed).
{
  const bad = [];
  for (const s of SPORTS) for (const r of s.roles) for (const ph of PHASES) { const id = `ath-${s.id}-${r.id}-${ph.id}`, g = parseId(id); if (!g || g.sport !== s.id || g.role !== r.id || g.phase !== ph.id) bad.push(id); }
  check('every sport × role × phase id parses back to itself', bad.length === 0, bad.slice(0, 5));
}

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('athletes: all pass');
