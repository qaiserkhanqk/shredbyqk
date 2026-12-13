// Sport weeks on one calendar (QK brief 13 Dec 2026, section 3). Synthetic athletes only.
import { SPORTS, PHASES, LEVELS, sportWeek, findSports, seasonChoices, tierOf, OLY_IDS, buildProgram, SESSION_MENU } from '../js/athletes.js';
import { LIB } from '../js/library.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const W = q => sportWeek({ lib: LIB, ...q });
const keysOn = (w, d) => w.calendar.find(c => c.day === d).items;
const gymKey = (w, d) => keysOn(w, d).find(i => i.type === 'gym')?.key;
const has = (w, d, type) => keysOn(w, d).some(i => i.type === type);

// ---- Every sport, role, level and season ----
const bad = [];
for (const sp of SPORTS) for (const r of sp.roles) for (const lv of LEVELS) for (const ph of PHASES) for (const matchDays of [[], [6]]) {
  const w = W({ sport: sp.id, role: r.id, level: lv.id, season: ph.id, practiceDays: [2], matchDays });
  const tag = `${sp.id}/${r.id}/${lv.id}/${ph.id}/${matchDays.length}m`;
  if (w.needs) { bad.push(`${tag} needs ${w.needs}`); continue; }
  if (w.calendar.length !== 7) bad.push(`${tag} calendar`);
  for (const d of w.program.plan) {
    const ids = d.items.map(it => it[0]);
    if (new Set(ids).size !== ids.length) bad.push(`${tag} repeat in ${d.name}`);
    if (ids.some(id => !LIB[id])) bad.push(`${tag} unknown id`);
  }
  for (const m of matchDays) {
    if (keysOn(w, m).some(i => i.type === 'gym')) bad.push(`${tag} gym on match day`);
    if (keysOn(w, (m + 6) % 7).some(i => i.type === 'gym' && ['S1', 'S2', 'PA', 'PB', 'U1', 'MA'].includes(i.key))) bad.push(`${tag} heavy day before match`);
  }
  const placed = w.calendar.reduce((a, c) => a + c.items.filter(i => ['gym', 'conditioning', 'run'].includes(i.type)).length, 0);
  if (placed !== w.program.plan.length && !w.warnings.length) bad.push(`${tag} placed ${placed}/${w.program.plan.length}`);
  if (w.counts.practice !== 1 || w.counts.matches !== matchDays.length) bad.push(`${tag} counts`);
  if (!w.olympic.swapped || w.olympic.used.length) bad.push(`${tag} olympic without competence`);
}
check('every sport, role, level and season builds a valid week on one calendar', !bad.length, bad.slice(0, 8).join(' | '));

// ---- Season: asked, explained, never defaulted ----
const noSeason = W({ sport: 'padel', level: 'club' });
check('no season: asks for it rather than defaulting to pre-season', noSeason.needs?.includes('season') && !noSeason.calendar);
check('season choices are explained in plain words', seasonChoices().length === PHASES.length && seasonChoices().every(s => s.words && s.words.length > 30));

// ---- Padel: roles and search ----
check('"paddle" finds Padel', findSports('paddle')[0]?.id === 'padel' && findSports('soccer')[0]?.id === 'football');
check('padel roles: left, right and both/unsure', ['left', 'right', 'both'].every(id => SPORTS.find(s => s.id === 'padel').roles.some(r => r.id === id)));
check('padel role unknown → balanced option', W({ sport: 'padel', level: 'club', season: 'off', sessions: 2 }).role === 'both');

// ---- Brief line 106: club padel player, 2 sessions plus Saturday play ----
const club = W({ sport: 'padel', role: 'right', level: 'club', season: 'off', practiceDays: [6], sessions: 2 });
check('club padel: Monday strength, Thursday power and movement, Saturday stays court play', gymKey(club, 1) === 'S1' && gymKey(club, 4) === 'P1' && has(club, 6, 'practice') && !has(club, 6, 'gym') && club.counts.gymSessions === 2, JSON.stringify(club.calendar.map(c => c.items.map(i => i.key || i.type))));
const mon = club.program.plan.find(d => d.key === 'S1').items.map(it => it[0]), thu = club.program.plan.find(d => d.key === 'P1').items.map(it => it[0]);
check('club padel Monday has trunk and shoulder work', mon.some(id => /chop|pallof|plank/i.test(id)) && mon.some(id => ['pronYTW', 'bandER'].includes(id)), mon.join());
check('club padel Thursday has lateral movement and power', thu.some(id => LIB[id] && /lateral|cut|505|skater|bound/i.test(id + LIB[id].name)) && thu.length >= 4, thu.join());
const club3 = W({ sport: 'padel', role: 'right', level: 'club', season: 'off', practiceDays: [6], sessions: 3 });
check('club padel: a third session is an explicit option', club.choices.sessions.includes(3) && club3.counts.gymSessions === 3 && !has(club3, 6, 'gym'));

// ---- Amateurs get a real 2- or 3-session choice (was always 4 off- and pre-season) ----
const amBad = [];
for (const sp of SPORTS) for (const r of sp.roles) for (const ph of ['off', 'pre']) for (const n of [2, 3]) {
  if (r.runs) continue;
  const w = W({ sport: sp.id, role: r.id, level: 'club', season: ph, sessions: n });
  const s = w.program.plan.filter(d => d.kind !== 'run').length;
  if (s !== n || w.sessions !== n) amBad.push(`${sp.id}/${r.id}/${ph}/${n}:${s}`);
}
check('amateurs: the chosen 2 or 3 sessions is honoured', !amBad.length, amBad.slice(0, 6).join(' '));
check('amateur menus offer 2 and 3 off- and pre-season', ['off', 'pre'].every(ph => SESSION_MENU.am[ph][2].length === 2 && SESSION_MENU.am[ph][3].length === 3));

// ---- Brief line 106: professional padel, five-day build, optional sixth ----
const pro5 = W({ sport: 'padel', level: 'pro', season: 'pre', practiceDays: [2, 6], days: 5 });
check('pro padel 5 days: Mon lower power, Tue court technique, Wed upper and trunk, Fri reactive footwork and court intervals, Sat match simulation',
  gymKey(pro5, 1) === 'PA' && keysOn(pro5, 2).some(i => i.name === 'Court technique') && gymKey(pro5, 3) === 'U1' && gymKey(pro5, 5) === 'SP' && keysOn(pro5, 6).some(i => i.name === 'Match simulation') && pro5.counts.trainingDays === 5,
  JSON.stringify(pro5.calendar.map(c => c.items.map(i => i.key || i.name))));
check('pro padel Friday ends with court intervals', pro5.program.plan.find(d => d.key === 'SP').items.at(-1)[0] === 'turn505');
const pro6 = W({ sport: 'padel', level: 'pro', season: 'pre', practiceDays: [2, 6], days: 6 });
check('pro padel 6 days: an optional easy technical day only where it fits', pro6.counts.trainingDays === 6 && pro6.calendar.some(c => c.items.some(i => i.type === 'technical' && i.optional)));
check('pro off-season can be 5 or 6 training days', [5, 6].every(n => W({ sport: 'football', level: 'pro', season: 'off', practiceDays: [], days: n }).counts.trainingDays === n));
const unprepared = W({ sport: 'padel', level: 'pro', season: 'pre', practiceDays: [2, 6], days: 6, prepared: false });
check('a professional not yet prepared does not get the 5–6 day block', unprepared.counts.trainingDays < 6 && unprepared.warnings.length);

// ---- Practice, matches and doubles on the same calendar ----
const busy = W({ sport: 'football', level: 'club', season: 'off', practiceDays: [1, 2, 3, 4, 5], sessions: 3 });
check('doubles are placed only when needed and counted', busy.counts.doubles >= 1 && busy.counts.doubles === busy.calendar.filter(c => c.items.length >= 2).length && busy.notes.some(n => /double/.test(n)));

// ---- Competition week with two matches ----
const one = W({ sport: 'football', level: 'club', season: 'in', practiceDays: [2, 4], matchDays: [6] });
const twoM = W({ sport: 'football', level: 'club', season: 'in', practiceDays: [2, 4], matchDays: [3, 6] });
check('two matches give a materially different week', twoM.counts.gymSessions < one.counts.gymSessions && twoM.counts.matches === 2 && twoM.notes.some(n => /Two matches/.test(n)), `${one.counts.gymSessions} vs ${twoM.counts.gymSessions}`);
check('two matches in pre-season switch to maintenance, not the build', W({ sport: 'football', level: 'pro', season: 'pre', matchDays: [2, 6] }).phase === 'in');

// ---- Olympic lifts only with explicit competence ----
const noOly = W({ sport: 'football', level: 'pro', season: 'pre', days: 5 });
const oly = W({ sport: 'football', level: 'pro', season: 'pre', days: 5, olympic: true });
check('without stated competence: no weightlifting derivative, a jump or throw instead', !noOly.olympic.used.length && noOly.program.plan.some(d => d.items.some(it => ['trapBarJump', 'jumpSquat', 'yStandingTwoArmOverheadThrow'].includes(it[0]))));
check('with stated competence: weightlifting derivatives are used', oly.olympic.used.length > 0 && oly.olympic.used.every(id => OLY_IDS.includes(id)));
check('app.js callers keep the old default (buildProgram without olympic)', buildProgram('football', SPORTS.find(s => s.id === 'football').roles[0].id, 'pre', LIB, null, { tier: 'pro' }).plan.some(d => d.items.some(it => OLY_IDS.includes(it[0]))));

// ---- HYROX: no doubled runs ----
for (const lv of ['rec', 'club', 'pro']) for (const ph of ['off', 'pre', 'in']) for (const role of SPORTS.find(s => s.id === 'hyrox').roles) {
  const w = W({ sport: 'hyrox', role: role.id, level: lv, season: ph, sessions: 2, days: 6 });
  const runIds = id => LIB[id] && (LIB[id].kind === 'run' || /^run|^hyroxRun$/.test(id));
  const gymRuns = w.program.plan.filter(d => d.kind === 'gym').some(d => d.items.some(it => runIds(it[0])));
  const twoRunsADay = w.calendar.some(c => c.items.filter(i => i.type === 'run').length > 1);
  const carry = w.program.plan.some(d => d.items.some(it => it[0] === 'hyroxFarmers')) && w.program.plan.some(d => d.items.some(it => it[0] === 'farmerCarry'));
  check(`HYROX ${role.id}/${lv}/${ph}: no run stacked on a gym day or doubled on one day, no repeated carry`, !gymRuns && !twoRunsADay && !carry);
}

// ---- Level change re-derives the tier ----
check('a tier derived from an old level follows a new level', tierOf({ tier: 'am', tierFrom: 'club', level: 'pro' }) === 'pro' && tierOf({ tier: 'am', level: 'pro' }) === 'am' && tierOf({ level: 'rec' }) === 'rec');

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('sport-weeks: all pass');
