// Athlete programming by training level (QK feedback 2026-12-09, item 14). Every sport × position × phase × level is
// checked against the ranges in docs/athlete-programming-logic.md (section 3): sessions a week, weekly working sets,
// weightlifting derivatives in pre-season for power sports, conditioning days, and no repeated exercise in a day.
import { SPORTS, PHASES, TIERS, WEEK, OLY_IDS, buildProgram, weeklySets, tierOf, LEVELS } from '../js/athletes.js';
import { LIB } from '../js/library.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

// The documented ranges. Sessions = gym + conditioning (+ run days for endurance roles).
export const SESSIONS = {
  rec: { off: [3, 3], pre: [3, 3], in: [2, 2], peak: [2, 2], rtp: [3, 3] },
  am: { off: [4, 4], pre: [4, 4], in: [2, 2], peak: [2, 2], rtp: [3, 3] },
  pro: { off: [5, 6], pre: [5, 5], in: [3, 3], peak: [2, 2], rtp: [3, 3] },
};
// Weekly working sets of gym work (strength, power, trunk, prevention), conditioning and drills not counted.
export const SETS = {
  rec: { off: [30, 70], pre: [25, 55], in: [15, 30], peak: [4, 12], rtp: [20, 45] },
  am: { off: [35, 75], pre: [40, 75], in: [15, 30], peak: [5, 12], rtp: [20, 45] },
  pro: { off: [55, 100], pre: [45, 85], in: [20, 35], peak: [5, 12], rtp: [20, 45] },
};
// Endurance roles (marathon, HYROX): gym days stay few, running carries the load.
const END_SETS = { off: [30, 50], pre: [15, 35], in: [10, 25], peak: [3, 12], rtp: [25, 40] };
const inRange = (x, [a, b]) => x >= a && x <= b;

const bad = { sessions: [], sets: [], dup: [], valid: [], oly: [], cond: [] };
let n = 0;
for (const t of TIERS) for (const s of SPORTS) for (const r of s.roles) for (const ph of PHASES) {
  const p = buildProgram(s.id, r.id, ph.id, LIB, null, { tier: t.id }); n++;
  const tag = `${t.id}/${s.id}/${r.id}/${ph.id}`;
  if (!p || !p.plan.length) { bad.valid.push(tag); continue; }
  if (p.plan.some(d => d.items.some(i => !LIB[i[0]] || !(i[1] >= 1)))) bad.valid.push(tag);
  if (p.plan.some(d => new Set(d.items.map(i => i[0])).size !== d.items.length)) bad.dup.push(tag);
  const gymCond = p.plan.filter(d => d.kind !== 'run').length, runs = p.plan.length - gymCond;
  if (r.runs) { if (!inRange(gymCond, [2, 3]) || (ph.id !== 'rtp' && runs < 1)) bad.sessions.push(`${tag}:${gymCond}+${runs}`); }
  else if (!inRange(p.plan.length, SESSIONS[t.id][ph.id]) || p.days !== p.plan.length) bad.sessions.push(`${tag}:${p.plan.length}`);
  const w = weeklySets(p, LIB);
  if (!inRange(w, r.runs ? END_SETS[ph.id] : SETS[t.id][ph.id])) bad.sets.push(`${tag}:${w}`);
  const ids = p.plan.flatMap(d => d.items.map(i => i[0]));
  if (!r.runs && ph.id === 'pre' && !ids.some(x => OLY_IDS.includes(x))) bad.oly.push(tag);
  if (!r.runs && ph.id === 'rtp' && ids.some(x => OLY_IDS.includes(x))) bad.oly.push(`${tag} (weightlifting in return to play)`);
  const cond = p.plan.filter(d => d.kind === 'conditioning').length;
  if (!r.runs && ph.id !== 'rtp' && ph.id !== 'peak' && cond !== (WEEK[t.id][ph.id].filter(k => /^C/.test(k)).length)) bad.cond.push(`${tag}:${cond}`);
}
check(`all ${n} sport × position × phase × level programmes build from library exercises`, !bad.valid.length, bad.valid.slice(0, 5).join(' '));
check('sessions a week sit inside the documented range for the level and phase', !bad.sessions.length, bad.sessions.slice(0, 6).join(' '));
check('weekly working sets sit inside the documented range', !bad.sets.length, bad.sets.slice(0, 6).join(' '));
check('no exercise is repeated within a day', !bad.dup.length, bad.dup.slice(0, 5).join(' '));
check('pre-season has a weightlifting derivative for every power sport, at every level; none in return to play', !bad.oly.length, bad.oly.slice(0, 5).join(' '));
check('conditioning days match the week template', !bad.cond.length, bad.cond.slice(0, 5).join(' '));

// QK's asks, one by one.
const pro = (sp, role, ph) => buildProgram(sp, role, ph, LIB, null, { tier: 'pro' });
const am = (sp, role, ph) => buildProgram(sp, role, ph, LIB, null, { tier: 'am' });
const rec = (sp, role, ph) => buildProgram(sp, role, ph, LIB, null, { tier: 'rec' });
const kinds = p => p.plan.reduce((a, d) => (a[d.kind] = (a[d.kind] || 0) + 1, a), {});
const off = pro('football', 'cb', 'off');
check('professional off-season: 4 strength/power sessions and 2 conditioning sessions', kinds(off).gym === 4 && kinds(off).conditioning === 2, JSON.stringify(kinds(off)));
const pre = pro('football', 'cb', 'pre'), preIds = pre.plan.flatMap(d => d.items.map(i => i[0]));
check('professional pre-season: at least three different weightlifting derivatives', OLY_IDS.filter(x => preIds.includes(x)).length >= 3, OLY_IDS.filter(x => preIds.includes(x)).join());
check('…and sport-specific conditioning (repeated sprints for football)', preIds.includes('condRSA'));
check('…and fewer strength sets than the off-season (strength tapers as power rises)', weeklySets(pre, LIB) < weeklySets(off, LIB), `${weeklySets(pre, LIB)} vs ${weeklySets(off, LIB)}`);
check('in-season: 2–3 sessions at every level', TIERS.every(t => { const d = buildProgram('hockey', SPORTS.find(s => s.id === 'hockey').roles[0].id, 'in', LIB, null, { tier: t.id }).days; return d >= 2 && d <= 3; }));
check('taper: 2 short sessions, well under in-season sets', pro('tennis', SPORTS.find(s => s.id === 'tennis').roles[0].id, 'peak').days === 2 && weeklySets(pro('football', 'cb', 'peak'), LIB) < weeklySets(pro('football', 'cb', 'in'), LIB) * 0.6);
check('recreational stays lower than competitive, competitive lower than professional (off-season sets)', SPORTS.every(s => s.roles.filter(r => !r.runs).every(r => weeklySets(rec(s.id, r.id, 'off'), LIB) <= weeklySets(am(s.id, r.id, 'off'), LIB) && weeklySets(am(s.id, r.id, 'off'), LIB) < weeklySets(pro(s.id, r.id, 'off'), LIB))));
check('combat and racket sports get their own conditioning (fight rounds, bag rounds, court bursts, ghosting)', pro('mma', 'striker', 'pre').plan.some(d => d.items.some(i => i[0] === 'fightRounds')) && pro('boxing', SPORTS.find(s => s.id === 'boxing').roles[0].id, 'pre').plan.some(d => d.items.some(i => i[0] === 'boxRounds')) && pro('padel', SPORTS.find(s => s.id === 'padel').roles[0].id, 'pre').plan.some(d => d.items.some(i => i[0] === 'courtBursts')) && pro('squash', SPORTS.find(s => s.id === 'squash').roles[0].id, 'pre').plan.some(d => d.items.some(i => i[0] === 'ghosting')));
check('weightlifting is sets of 3 (2 in the taper)', [pro('cricket', 'fastSide', 'pre'), am('football', 'gk', 'off')].every(p => p.plan.flatMap(d => d.items).filter(i => OLY_IDS.includes(i[0])).every(i => i[2] === '3')) && pro('football', 'cb', 'peak').plan.flatMap(d => d.items).filter(i => OLY_IDS.includes(i[0])).every(i => i[2] === '2'));
check('the method says how many sessions of each kind', /Professional: 4 gym sessions, 2 conditioning a week\./.test(off.method), off.method);

// The Combine focus still opens every gym day; conditioning days get it only when it is conditioning.
const focus = { limiter: { name: 'Power', cat: 'power', ex: ['trapBarJump', 'yFrontBoxJump'] }, fixes: [{ title: 'Stiff landing', ex: ['gobletSquat'] }] };
const fp = buildProgram('football', 'wide', 'off', LIB, focus, { tier: 'pro' });
check('Combine limiter opens every gym day at every level; fixes follow it', fp.plan.filter(d => d.kind === 'gym').every(d => d.items[0][0] === 'trapBarJump' && d.items.some(i => i[0] === 'gobletSquat')));
const sp = buildProgram('football', 'wide', 'off', LIB, { limiter: { name: 'Top speed', cat: 'condition', ex: ['yFastSkipping', 'runSprints'] }, fixes: [] }, { tier: 'pro' });
check('…a speed limiter also opens the conditioning days', sp.plan.filter(d => d.kind === 'conditioning').every(d => d.items[0][0] === 'yFastSkipping'));

// Level from sign-up.
check('sign-up levels map to training levels (semi-pro, club and school → competitive amateur)', tierOf({ level: 'pro' }) === 'pro' && tierOf({ level: 'semi' }) === 'am' && tierOf({ level: 'club' }) === 'am' && tierOf({ level: 'school' }) === 'am' && tierOf({ level: 'rec' }) === 'rec' && tierOf({}) === 'am' && tierOf({ level: 'pro', tier: 'rec' }) === 'rec');
check('recreational can be picked at sign-up', LEVELS.some(l => l.id === 'rec'));
check('the saved programme id is unchanged by level (saved progress keeps working)', off.id === 'ath-football-cb-off' && rec('football', 'cb', 'off').id === off.id && off.athlete.tier === 'pro');

console.log(fail ? `${fail} FAILED` : 'athprog: all pass');
process.exit(fail ? 1 : 0);
