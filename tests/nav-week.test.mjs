// QK's 2026-12-09 phone test, section A items 4 and 5: bodyweight rep ranges, the missed-day swap and Monday weeks.
import { lowLoad, fitReps, fitItem, HARDER } from '../js/reprange.js';
import { LIB } from '../js/library.js';
import { byId, currentDay, missedSwap } from '../js/programs.js';
import { buildProgram, SPORTS } from '../js/athletes.js';
import { bwTarget } from '../js/personal.js';
import { dayStrip } from '../js/history.js';
import { weekOf } from '../js/brief.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const D = 864e5;

// ---- 4. Rep ranges ----
check('glute bridge is low-load', lowLoad(LIB.gluteBridge) === 'easy');
check('glute bridge 6 → 12-20', fitReps(LIB.gluteBridge, '6') === '12-20', fitReps(LIB.gluteBridge, '6'));
check('glute bridge 3-5 → 12-20', fitReps(LIB.gluteBridge, '3-5') === '12-20');
check('glute bridge 15 stays', fitReps(LIB.gluteBridge, '15') === '15');
check('single-leg bridge 6/side → 10-15/side', fitReps(LIB.singleLegBridge, '6/side') === '10-15/side', fitReps(LIB.singleLegBridge, '6/side'));
check('push-ups get a moderate range', fitReps(LIB.pushUp, '5') === '8-12', fitReps(LIB.pushUp, '5'));
check('barbell lifts keep heavy ranges', fitReps(LIB.squat, '5') === '5' && fitReps(LIB.hipThrust, '6') === '6');
check('Nordic curls and pull-ups keep low reps', fitReps(LIB.nordic, '5') === '5' && fitReps(LIB.pullUp, '5') === '5');
check('timed work untouched', fitReps(LIB.gluteBridge, '30s') === '30s');
check('fitItem keeps sets, rest and note', JSON.stringify(fitItem(['gluteBridge', 3, '6', 90, 'n'], LIB)) === '["gluteBridge",3,"12-20",90,"n"]');
check('every HARDER id exists', Object.keys(HARDER).every(id => LIB[id]));
// No programme, athlete or template, prescribes a heavy range for an easy bodyweight exercise any more.
const bad = [];
for (const sp of SPORTS) for (const r of sp.roles) for (const ph of ['off', 'pre', 'in', 'peak', 'rtp']) {
  const p = buildProgram(sp.id, r.id, ph, LIB); if (!p) continue;
  for (const d of p.plan) for (const it of d.items) if (fitItem(it, LIB) !== it) bad.push(`${sp.id}/${ph}:${it[0]} ${it[2]}`);
}
check('athlete programmes: no heavy range on low-load work', !bad.length, bad.slice(0, 5).join(', '));
// Easy sets at the top: a harder version is offered.
const now = Date.now(), sets = [20, 21, 22].map((reps, i) => ({ ex: 'gluteBridge', reps, at: now - D + i * 1000 }));
const t = bwTarget(sets, 'gluteBridge', { sets: 3, lo: 12, hi: 20 });
check('20+ reps on every set → harder version suggested', !!t?.harder && /Single-leg Glute Bridge/.test(t.why), JSON.stringify(t));

// ---- 5. Missed day: the key session runs, the other drops ----
const H = byId('raceReady'), mon = new Date(2026, 10, 30, 10).getTime(); // Monday 30 Nov 2026, 10:00
const wd = [1, 3, 5, 6]; // Mon, Wed, Fri, Sat
// Engine done Monday, Strength missed Wednesday; Friday's due session is Strength, next is Compromised run (key).
const act = { start: mon - 7 * D, log: [{ day: 0, at: mon }] };
const fri = mon + 4 * D;
const sw = missedSwap(H, act, { weekdays: wd, now: fri });
check('missed Wednesday is found', sw && sw.missedDays.join() === '3', JSON.stringify(sw));
check('key session (Compromised run) runs, Strength drops', sw && H.plan[sw.index].name === 'Compromised run' && H.plan[sw.dropped].name === 'Strength', JSON.stringify(sw));
check('no swap when nothing was missed', missedSwap(H, act, { weekdays: wd, now: mon + 2 * D }) === null);
check('no swap without chosen weekdays', missedSwap(H, act, { weekdays: [], now: fri }) === null);
// Missed session more important than the next: it runs, the next drops, and the rotation skips it after logging.
const act2 = { start: mon - 7 * D, log: [{ day: 1, at: mon }] }; // Strength done Mon; Compromised run missed Wed
const sw2 = missedSwap(H, act2, { weekdays: wd, now: fri, rank: () => 0 });
check('missed key session kept, next drops', sw2 && sw2.index === 2 && sw2.dropped === 3, JSON.stringify(sw2));
const after = currentDay(H, { log: [...act2.log, { day: 2, at: fri, dropped: 3 }] });
check('dropped session is skipped by the rotation', after.doneToday === false || after.index === 2);
const nextDay = currentDay(H, { log: [{ day: 2, at: fri - 3 * D, dropped: 3 }] });
check('after a drop, the rotation continues past it', nextDay.index === 0, JSON.stringify(nextDay));
check('higher rank wins without a key day', (() => { const P = { plan: [{ name: 'A', items: [] }, { name: 'B', items: [] }] }; const r = missedSwap(P, { start: mon - 7 * D, log: [{ day: 1, at: mon }] }, { weekdays: wd, now: fri, rank: i => i }); return r && r.index === 1 && r.dropped === 0; })());
// The calendar strip continues after the dropped session.
const strip = dayStrip({ plan: H.plan, log: act2.log, weekdays: wd, start: act2.start, nextIndex: 2, after: 4, now: fri, back: 4, ahead: 8 });
const fut = strip.filter(c => c.state === 'plan').map(c => c.split);
check('strip: today the key session, then Engine (Long run left out)', fut[0] === 'Compromised run' && fut[1] === 'Engine', fut.join(','));

// ---- 5. Weeks run Monday to Sunday in local time ----
const monEarly = new Date(2026, 11, 7, 1, 30).getTime(), sunLate = new Date(2026, 11, 6, 23, 30).getTime();
check('an early Monday session is in the new week', weekOf(monEarly) === weekOf(sunLate) + 1);
check('Sunday night is in the same week as the Monday before', weekOf(sunLate) === weekOf(new Date(2026, 10, 30, 0, 30).getTime()));

console.log(fail ? `\n${fail} FAILED` : '\nall nav/week checks passed');
process.exit(fail ? 1 : 0);
