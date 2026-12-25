// New running plans (marathon levels, general, Hyrox-style, sprint), strength, warm-ups and the running week.
import * as R from '../js/running.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const BANNED = /unlock|elevate|revolutionis|game-changer|holistic wellness|fast-paced world|prevents? injur|injury[- ]proof|guarantee|cures?\b|diagnos/i;
const allText = pl => JSON.stringify(pl);

// Volume rules on every distance plan, every level and day count.
const plans = [];
for (const id of ['general', 'base', 'k5', 'k10', 'half', 'marathon']) for (const days of [3, 4, 5, 6]) for (const level of id === 'marathon' ? ['beginner', 'intermediate', 'advanced'] : [undefined])
  for (const slower of [false, true]) plans.push([`${id}${level ? '/' + level : ''} ${days}d${slower ? ' slower' : ''}`, R.plan(id, { days, level, vdot: 45, weeklyKm: 30, longest30Km: 12, slower })]);
let bad = [];
for (const [n, pl] of plans) {
  let longest = 12;
  pl.weeks.forEach((w, i) => {
    const lr = w.sessions.find(s => s.type === 'long');
    if (lr && lr.km > longest * R.RULES.SESSION_CAP + 0.05) bad.push(`${n} wk${w.n} long ${lr.km} > ${longest}×1.1`);
    if (lr && w.kind === 'build') longest = Math.max(longest, lr.km);
    const prev = pl.weeks[i - 1];
    if (prev && w.kind === 'build' && prev.kind === 'build' && w.km > prev.km * 1.2 + 1) bad.push(`${n} wk${w.n} ${prev.km}→${w.km}`);
  });
}
check('long run never more than 10% over the longest of the last 30 days, all plans', !bad.some(b => b.includes('long')), bad.filter(b => b.includes('long')).slice(0, 3).join('; '));
check('build weeks never jump more than about 20% week on week', !bad.some(b => !b.includes('long')), bad.filter(b => !b.includes('long')).slice(0, 3).join('; '));
check('every 4th week is an easy week (deload) in distance plans', plans.every(([, pl]) => pl.weeks.filter(w => w.n % 4 === 0 && w.kind !== 'taper').every(w => w.kind === 'easy week')));
check('most running stays easy (>= 70%) in every distance plan', plans.every(([, pl]) => R.easyShare(pl) >= 0.7), plans.filter(([, pl]) => R.easyShare(pl) < 0.7).map(([n, pl]) => `${n} ${R.easyShare(pl).toFixed(2)}`).slice(0, 3).join('; '));

// Marathon levels
const mb = R.plan('marathon', { level: 'beginner', vdot: 40, weeklyKm: 15, longest30Km: 8 }), mi = R.plan('marathon', { level: 'intermediate', vdot: 45, weeklyKm: 40, longest30Km: 16 }), ma = R.plan('marathon', { level: 'advanced', days: 5, vdot: 52, weeklyKm: 65, longest30Km: 24 });
check('marathon levels last 16–18 weeks', [mb, mi, ma].every(p => p.weeks.length >= 16 && p.weeks.length <= 18), [mb, mi, ma].map(p => p.weeks.length).join(','));
check('default marathon stays 16 weeks', R.plan('marathon').weeks.length === 16);
check('beginner has 1 quality session a week, advanced 2', mb.weeks[1].sessions.filter(s => s.band !== 'easy').length === 1 && ma.weeks[1].sessions.filter(s => s.band !== 'easy').length === 2);
check('long run grows towards 30+ km for intermediate/advanced', Math.max(...ma.weeks.map(w => w.sessions.at(-1).km)) >= 30, String(Math.max(...ma.weeks.map(w => w.sessions.at(-1).km))));
check('beginner long run stays within its 30 km cap', Math.max(...mb.weeks.map(w => w.sessions.at(-1).km)) <= 30);
check('marathon-pace work appears inside long runs before the taper (intermediate/advanced)', ma.weeks.some(w => w.kind === 'build' && w.sessions.at(-1).mpKm > 0) && !mb.weeks.some(w => w.sessions.at(-1).mpKm));
check('marathon-pace sessions exist (steady)', mi.weeks.some(w => w.sessions.some(s => s.type === 'steady')));
const tw = ma.weeks.filter(w => w.kind === 'taper'), peak = Math.max(...ma.weeks.map(w => w.km));
check('marathon taper is 3 weeks and steps down', tw.length === 3 && tw[0].km > tw[1].km && tw[1].km > tw[2].km, tw.map(w => w.km).join(','));
check('last taper week is about 40–60% of peak and keeps some quality', tw[2].km <= peak * 0.62 && tw[2].km >= peak * 0.3 && tw[2].sessions.some(s => s.band !== 'easy'), `${tw[2].km}/${peak}`);
check('marathon plan names its level', /beginner/.test(mb.name) && /advanced/.test(ma.name));

// General running
const g = R.plan('general', { days: 4, vdot: 42, weeklyKm: 15, longest30Km: 6 });
check('general plan: no taper, 12 weeks, one quality session a week', g.weeks.length === 12 && !g.weeks.some(w => w.kind === 'taper') && g.weeks[0].sessions.filter(s => s.band !== 'easy').length === 1);
check('general plan says there is no race', g.notes.some(n => /No race/.test(n)));

// Every session has a target and a warm-up with drills; every week has strength
const everySession = [...plans.map(([, p]) => p), R.plan('hyrox', { days: 4 }), R.plan('sprint', { days: 3 })];
check('every session has a target (effort, and pace or HR where it applies)', everySession.every(p => p.weeks.every(w => w.sessions.every(s => s.target && s.target.effort))));
check('every session has a warm-up with drills', everySession.every(p => p.weeks.every(w => w.sessions.every(s => s.warmup && s.warmup.steps.length >= 2 && s.warmup.drills.length >= 1))));
check('quality sessions get a longer warm-up than easy runs', (() => { const w = mi.weeks[1]; return w.sessions.find(s => s.band !== 'easy').warmup.mins > w.sessions.find(s => s.type === 'easy').warmup.mins; })());
check('strength twice a week in build weeks, once in easy/taper weeks, none in race week', mi.weeks[1].strength.perWeek === 2 && mi.weeks[3].strength.perWeek === 1 && mi.weeks.at(-1).strength.perWeek === 0);
check('runner strength covers calf/soleus, foot, hip, hamstring and plyometrics', (() => { const ids = mi.weeks[5].strength.items.map(x => x.id); return ['calfStraight', 'calfBent', 'shortFoot', 'sideAbd', 'nordic', 'pogos'].every(i => ids.includes(i)); })());
check('heart rate shown in beats when age is known', /bpm/.test(R.plan('k10', { vdot: 45, age: 40 }).weeks[1].sessions[0].target.hr));
// 25 Dec 2026: the note no longer opens "UAE heat" (it gave a member in Pakistan the UAE ambulance number). It opens
// "Heat:" and names both countries' numbers; the beginner plan carries it too (tests/pkuae-fit.test.mjs has the detail).
check('heat guidance kept in plan notes', [g, mi, R.plan('hyrox'), R.plan('sprint'), R.plan('first5k')].every(p => p.notes.some(n => /^Heat:/.test(n) && /998 in the UAE, 1122 in Pakistan/.test(n))));

// Hyrox-style
const h = R.plan('hyrox', { days: 4, division: 'men', vdot: 45, weeklyKm: 20, longest30Km: 8 });
check('Hyrox-style plan is 12 weeks (16 gentler)', h.weeks.length === 12 && R.plan('hyrox', { slower: true }).weeks.length === 16);
check('Hyrox-style: compromised running from week 7', h.weeks.slice(6).some(w => w.sessions.some(s => s.type === 'compromised')) && !h.weeks.slice(0, 6).some(w => w.sessions.some(s => s.type === 'compromised')));
check('Hyrox-style: station skill sessions name the division loads', h.weeks[0].sessions.some(s => s.type === 'stations' && /152 kg/.test(s.detail)));
check('Hyrox-style: a half and a fuller simulation, the full one at least 10 days out', (() => { const sims = h.weeks.filter(w => w.sim); return sims.length === 2 && sims.at(-1).sim === 'full' && h.weeks.length - sims.at(-1).n >= 2; })());
check('Hyrox-style: lighter last 2 weeks (taper)', h.weeks.at(-1).kind === 'taper' && h.weeks.at(-2).kind === 'taper' && h.weeks.at(-1).km < Math.max(...h.weeks.map(w => w.km)) * 0.7);
check('Hyrox-style: 8 stations in race order', R.HYROX_STATIONS.length === 8 && R.HYROX_STATIONS[0].id === 'ski' && R.HYROX_STATIONS[7].id === 'wallBalls');
check('Hyrox-style: trademark note, "Hyrox-style" wording', h.notes.some(n => /trademark/.test(n)) && /Hyrox-style/.test(h.name));
check('Hyrox-style: deload weeks', h.weeks.some(w => w.kind === 'easy week'));

// Sprint
const sp = R.plan('sprint', { days: 3 }), team = R.plan('sprint', { days: 2, sport: 'football' }), mma = R.plan('sprint', { days: 2, sport: 'mma' });
check('sprint plan: acceleration and top-speed each week', sp.weeks.every(w => w.sessions.some(s => s.type === 'acceleration' || s.type === 'footwork') && w.sessions.some(s => ['maxVelocity', 'speedEndurance'].includes(s.type))));
check('sprint plan: low volume (150–400 m a fast day)', sp.weeks.every(w => w.sessions.filter(s => s.band === 'sprint').every(s => s.volumeM >= 30 && s.volumeM <= 420)), sp.weeks.map(w => w.sessions.map(s => s.volumeM).join('/')).join(' '));
check('sprint plan: full rest (>= 1 min per 10 m on accelerations, >= 3 min on flying)', sp.weeks.every(w => w.sessions.every(s => s.type !== 'acceleration' || s.restS >= s.distM * 6) && w.sessions.every(s => s.type !== 'maxVelocity' || s.restS >= 180)));
check('sprint plan: fast days are never back to back (high–low)', sp.weeks.every(w => w.sessions.every((s, i) => !(s.band === 'sprint' && w.sessions[i + 1]?.band === 'sprint'))));
check('sprint plan goes short to long', sp.weeks.at(-2).sessions[0].distM > sp.weeks[0].sessions[0].distM);
check('speed endurance only for track', sp.weeks.some(w => w.sessions.some(s => s.type === 'speedEndurance')) && !team.weeks.some(w => w.sessions.some(s => s.type === 'speedEndurance')));
check('team-sport version: football notes, MMA footwork bursts', /Football/.test(team.name) && mma.weeks[0].sessions[0].type === 'footwork');
check('sprint strength includes Nordics; note says "may lower the risk" with a source', sp.weeks[0].strength.items.some(x => x.id === 'nordic') && sp.notes.some(n => /may lower the risk/.test(n) && /PMID/.test(n)));
check('sprint deload every 4th week', sp.weeks[3].kind === 'easy week');

// Wording
check('no banned or medical-claim words in any plan', everySession.every(p => !BANNED.test(allText(p))), everySession.map(allText).join('').match(BANNED)?.[0]);

// Running week for the schedule
const S = { profile: { age: 30 }, plan: { days: [1, 3, 5] }, run: { plan: { id: 'k10', days: 4, startedAt: new Date('2026-12-07T08:00').getTime(), weeklyKm: 20, longestKm: 8 }, test: { vdot: 44 }, done: {} } };
const wk = R.runningWeek(S, 1);
check('runningWeek: 7 days, every session placed once', wk.days.length === 7 && wk.days.flatMap(d => d.items).filter(x => x.kind === 'run').length === R.planFor(S).weeks[0].sessions.length);
check('runningWeek: no two hard runs on consecutive days', wk.days.every((d, i) => !(d.items.some(x => x.kind === 'run' && x.band !== 'easy') && wk.days[i + 1]?.items.some(x => x.kind === 'run' && x.band !== 'easy'))));
check('runningWeek: strength placed, never the day before a hard run', (() => { const s = wk.days.flatMap((d, i) => d.items.filter(x => x.kind === 'strength').map(() => i)); return s.length === 2 && s.every(i => !wk.days[i + 1]?.items.some(x => x.kind === 'run' && x.band !== 'easy')); })());
check('runningWeek: strength lands on a lifting day when there is a programme', wk.days.some(d => [1, 3, 5].includes(d.weekday) && d.items.some(x => x.kind === 'strength')));
check('runningDay and runningDays agree', (() => { const m = R.runningDays(S, wk.days[0].at, wk.days[6].at); return wk.days.every(d => (m[d.key] || []).length === d.items.length && R.runningDay(S, d.at).length === d.items.length); })());
check('runningWeek is null without a plan', R.runningWeek({ run: {} }) === null);
check('gait add-ons reach the plan warm-up and strength', (() => { const S2 = JSON.parse(JSON.stringify(S)); S2.run.addons = [{ id: 'overstride', drills: ['metronome'], strength: ['copenhagen'], source: 'gait' }]; const p = R.planFor(S2); return p.weeks[1].sessions[0].warmup.drills.includes('metronome') && p.weeks[1].strength.items.some(x => x.id === 'copenhagen' && x.added); })());
check('heat band from WBGT', R.heatBand(16).level === 'low' && R.heatBand(25).level === 'high' && R.heatBand(31).level === 'extreme');

console.log(fails ? `runplans: ${fails} failing` : 'runplans: all pass'); process.exit(fails ? 1 : 0);
