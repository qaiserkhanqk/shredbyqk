// The lifelong record: where this person started, where they are now, every win along the way, and what still
// needs work. Body, strength, sleep, stress, recovery, brain and calm, not only workouts.
//
// Built to last for years on a phone: one small summary per month (a few hundred bytes, kept forever) and a dated
// list of wins. Ten years is about 120 summaries: tens of kilobytes. Raw sets older than 13 months are slimmed
// (camera detail removed, weight and reps kept), so charts and totals still work.
// Pure functions, tested in tests/learn.test.mjs and tests/brief-replay-1212.test.mjs.
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { e1rm } from './progression.js';
import { pageNights } from './daily-inputs.js';
import { realGames, checkKey } from './alertness.js'; // 26 Dec 2026: played games only; alertness checks compared like with like

const DAY = 864e5;
const real = s => s && !s.demo;
const pad = n => String(n).padStart(2, '0');
const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const monthKey = t => dk(t).slice(0, 7);
/** A test for "is this time in month mk?" (device time zone), the same answer as monthKey(t) === mk. A stored time is a
 *  number, so it is compared with the month's first and last instant instead of being formatted (26 Dec 2026). */
export function inMonthOf(mk) {
  const [y, m] = String(mk).split('-').map(Number), a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime();
  return t => (typeof t === 'number' ? t >= a && t < b : monthKey(t) === mk);
}
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
const weightsOf = S => [...(S.food?.weights || []), ...(S.scans || []).filter(s => +s.weight > 0).map(s => ({ at: s.at, kg: +s.weight }))].filter(w => w.kg > 0).sort((a, b) => a.at - b.at);
const life = S => (S.life ||= { months: {}, wins: [], start: null, firsts: {} });

/** The check (length and version) used most in a list of alertness results; the newer one on a tie. */
const mainCheck = list => { const n = {}; let top; for (const g of list) { const k = checkKey(g); n[k] = (n[k] || 0) + 1; if (top == null || n[k] >= n[top]) top = k; } return top; };
/** Alertness results are compared only with the same check; every other game by its name. */
const gameKey = g => (g.game === 'pvt' ? `pvt|${checkKey(g)}` : g.game);
/** One month in a few numbers. Every field is null when there was nothing to measure. */
export function monthSummary(S, mk) {
  const inM = inMonthOf(mk);
  const sets = (S.sessions || []).filter(s => real(s) && inM(s.at));
  const days = new Set(sets.map(s => dk(s.at))).size;
  const kg = Math.round(sets.reduce((a, s) => a + (s.kg > 0 && s.reps > 0 ? s.kg * s.reps : 0), 0));
  const cam = sets.filter(s => s.faults && s.reps > 0), form = cam.length ? Math.round(cam.reduce((a, s) => a + (s.good || 0), 0) / cam.reduce((a, s) => a + s.reps, 0) * 100) : null;
  const lifts = {};
  for (const s of sets) { const v = e1rm(s.kg, s.reps); if (v && v > (lifts[s.ex] || 0)) lifts[s.ex] = Math.round(v * 2) / 2; }
  const top = Object.fromEntries(Object.entries(lifts).sort((a, b) => b[1] - a[1]).slice(0, 6));
  const ws = weightsOf(S).filter(w => inM(w.at));
  const rs = (S.readiness || []).filter(r => inM(r.at)), hrs = [...rs.map(r => +r.sleepH), ...pageNights(S).filter(x => inM(x.at)).map(x => x.h)].filter(h => h > 0);
  const rough = rs.filter(r => r.feel === 'rough' || (r.sleepQ ?? 0) >= 6 || (r.fatigue ?? 0) >= 6).length;
  const stress = rs.map(r => r.stress).filter(v => v > 0);
  const games = realGames(S.brain?.games).filter(g => inM(g.at) && g.score != null), brain = {};
  for (const g of games) { const b = (brain[g.game] ||= { n: 0, best: g.score, sum: 0 }); b.n++; b.sum += g.score; b.best = Math.max(b.best, g.score); }
  for (const b of Object.values(brain)) { b.avg = r1(b.sum / b.n); delete b.sum; }
  const checks = games.filter(g => g.game === 'pvt'), reactKey = mainCheck(checks), pvt = checks.filter(g => checkKey(g) === reactKey).map(g => g.median);
  const calm = (S.calm || []).filter(c => inM(c.at)), eased = calm.filter(c => c.before != null && c.after != null).map(c => c.before - c.after);
  const jumps = (S.jumps || []).filter(j => inM(j.at) && j.cm > 0).map(j => j.cm);
  const pains = (S.rehab?.active?.checkins || []).filter(k => inM(k.at)).map(k => Math.max(k.during ?? 0, k.after ?? 0));
  const food = new Set(eatenEntries(S.food?.log).filter(e => inM(e.at)).map(e => dk(e.at))).size;
  return {
    m: mk, days, sets: sets.length, kg, form, lifts: top,
    w: ws.length ? r1(avg(ws.map(w => w.kg))) : null, wEnd: ws.length ? ws[ws.length - 1].kg : null,
    checks: rs.length, sleepH: r1(avg(hrs)), stress: r1(avg(stress)), goodDays: rs.length ? Math.round((1 - rough / rs.length) * 100) : null,
    brainDays: new Set(games.map(g => dk(g.at))).size, brain, reactMs: pvt.length ? Math.round(avg(pvt)) : null, ...(pvt.length ? { reactKey } : {}),
    calm: calm.length, calmEase: r1(avg(eased)), foodDays: food,
    jumpCm: jumps.length ? r1(Math.max(...jumps)) : null, pain: pains.length ? r1(avg(pains)) : null,
  };
}

const monthsBetween = (a, b) => { const out = []; let [y, m] = a.split('-').map(Number); while (`${y}-${pad(m)}` <= b) { out.push(`${y}-${pad(m)}`); if (++m > 12) { m = 1; y++; } } return out; };
function firstAt(S) {
  const ts = [S.profile?.startedAt, ...(S.sessions || []).filter(real).map(s => s.at), ...weightsOf(S).map(w => w.at), ...(S.readiness || []).map(r => r.at),
    ...(S.brain?.games || []).map(g => g.at), ...(S.jumps || []).map(j => j.at), ...(S.calm || []).map(c => c.at), ...(S.food?.log || []).map(e => e.at)].filter(t => t > 0);
  return ts.length ? Math.min(...ts) : null;
}

/**
 * Keep the record up to date: save every finished month once, note the starting point once, add new wins.
 * Safe to call on every app open. Returns the wins added this time.
 */
export function keep(S, { now = Date.now(), names = {}, goal = S.profile?.goal } = {}) {
  const L = life(S), first = firstAt(S); if (!first) return [];
  if (!L.start) L.start = { at: first, kg: weightsOf(S)[0]?.kg ?? (+S.profile?.weightKg || null), sleep: S.profile?.sleepScore ?? null, stress: S.profile?.stressScore ?? null };
  if (L.start.kg == null) L.start.kg = weightsOf(S)[0]?.kg ?? null;
  const cur = monthKey(now);
  // Months with full raw data (the last 13) are rebuilt every time, so an edit or deletion to an older session reaches
  // the month and year views (review 12 Dec 2026, item 21). Older months were summarised before their sets were slimmed
  // and stay as recorded.
  const fresh = monthKey(now - 395 * DAY);
  for (const mk of monthsBetween(monthKey(first), cur)) if (mk < cur && (!L.months[mk] || mk >= fresh)) L.months[mk] = monthSummary(S, mk);
  // The first reading of each lift and each brain game: the "where you started" that never changes.
  for (const s of [...(S.sessions || [])].filter(real).sort((a, b) => a.at - b.at)) { const v = e1rm(s.kg, s.reps); if (v && !L.firsts[s.ex]) L.firsts[s.ex] = { at: s.at, v: Math.round(v * 2) / 2, name: s.name || names[s.ex] || s.ex }; }
  for (const g of realGames(S.brain?.games).sort((a, b) => a.at - b.at)) if (g.score != null && !L.firsts['brain:' + g.game]) L.firsts['brain:' + g.game] = { at: g.at, v: g.score, ...(g.game === 'pvt' ? { k: checkKey(g) } : {}) };

  const added = [], have = new Set(L.wins.map(w => w.id));
  const win = (id, at, text, kind) => { if (!have.has(id)) { const w = { id, at, text, kind }; L.wins.push(w); have.add(id); added.push(w); } };
  const sets = (S.sessions || []).filter(real).sort((a, b) => a.at - b.at), dayList = [...new Set(sets.map(s => dk(s.at)))];
  if (sets.length) win('first', sets[0].at, 'First training logged', 'train');
  for (const n of [5, 10, 25, 50, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000]) if (dayList.length >= n) win('w' + n, new Date(dayList[n - 1] + 'T12:00').getTime(), `${n} workouts`, 'train');
  // Personal bests: one per lift per month, at least 2.5% over the one before.
  const best = {};
  for (const s of sets) {
    const v = e1rm(s.kg, s.reps); if (!v) continue;
    if (best[s.ex] && v >= best[s.ex] * 1.025) win(`pr:${s.ex}:${monthKey(s.at)}`, s.at, `${s.name || names[s.ex] || s.ex}: new best, ${s.kg} kg × ${s.reps}`, 'strength');
    best[s.ex] = Math.max(best[s.ex] || 0, v);
  }
  // Body weight: each full kg in the direction of the goal.
  const ws = weightsOf(S), dir = goal === 'lose' ? -1 : goal === 'muscle' ? 1 : 0;
  if (dir && L.start.kg) for (const w of ws) { const moved = Math.floor((w.kg - L.start.kg) * dir + 1e-9); if (moved >= 1 && moved <= 80 && !L.wins.some(x => x.kind === 'body' && +x.id.slice(2) >= moved)) win('kg' + moved, w.at, dir < 0 ? `${moved} kg down from your start` : `${moved} kg up from your start`, 'body'); }
  // Brain: a new best in a game, at most one a month per game (not the first try).
  const gb = {};
  for (const g of realGames(S.brain?.games).sort((a, b) => a.at - b.at)) { if (g.score == null) continue; const gk = gameKey(g); if (gb[gk] != null && g.score > gb[gk]) win(`brain:${g.game}:${monthKey(g.at)}`, g.at, `${names['brain:' + g.game] || g.game}: new best score, ${g.score}`, 'brain'); gb[gk] = Math.max(gb[gk] ?? -Infinity, g.score); }
  // Performance Lab: a jump at least 1 cm higher than any before (measured jumps only), one a month.
  let jb = null;
  for (const j of [...(S.jumps || [])].filter(j => j.cm > 0).sort((a, b) => a.at - b.at)) { if (jb != null && j.cm >= jb + 1) win('jump:' + monthKey(j.at), j.at, `Jump height: new best, ${r1(j.cm)} cm`, 'strength'); jb = Math.max(jb ?? 0, j.cm); }
  // Calm practice and sleep.
  const calmDone = (S.calm || []).filter(c => !c?.aborted), calm = calmDone.length; // a stopped timer earns no win (17 Dec 2026)
  for (const n of [1, 10, 25, 50, 100, 250, 500]) if (calm >= n) win('calm' + n, calmDone[n - 1].at, n === 1 ? 'First calm session' : `${n} calm sessions`, 'mind');
  const months = Object.values(L.months).sort((a, b) => (a.m < b.m ? -1 : 1));
  for (let i = 1; i < months.length; i++) {
    const a = months[i - 1], b = months[i], end = new Date(b.m + '-28T12:00').getTime();
    if (a.sleepH && b.sleepH && b.sleepH - a.sleepH >= 0.5) win('sleep:' + b.m, end, `Sleep up to ${b.sleepH} hours a night (from ${a.sleepH})`, 'recovery');
    if (a.stress && b.stress && a.stress - b.stress >= 0.7) win('stress:' + b.m, end, 'Stress lower than the month before', 'recovery');
    if (a.goodDays != null && b.goodDays != null && b.checks >= 8 && b.goodDays - a.goodDays >= 15) win('good:' + b.m, end, `${b.goodDays}% good mornings (from ${a.goodDays}%)`, 'recovery');
    if (b.days >= 12 && a.days < 12) win('month12:' + b.m, end, `${b.days} training days in one month`, 'train');
  }
  for (let y = 1; y <= 30; y++) if (now - first >= y * 365.25 * DAY) win('year' + y, first + y * 365.25 * DAY, `${y} year${y > 1 ? 's' : ''} with QK`, 'time');
  L.wins.sort((a, b) => a.at - b.at);
  return added;
}

/** Start against now, for every area that has two readings. */
export function story(S, { now = Date.now(), names = {} } = {}) {
  const L = life(S), first = L.start?.at || firstAt(S);
  const months = [...Object.values(L.months), monthSummary(S, monthKey(now))].sort((a, b) => (a.m < b.m ? -1 : 1));
  const rows = [], lastOf = k => [...months].reverse().find(m => m[k] != null)?.[k] ?? null, firstOf = k => months.find(m => m[k] != null)?.[k] ?? null;
  const ws = weightsOf(S), nowKg = ws.length ? ws[ws.length - 1].kg : null;
  if (L.start?.kg && nowKg && ws.length >= 2) rows.push({ id: 'weight', label: 'Body weight', from: `${L.start.kg} kg`, to: `${nowKg} kg`, change: r1(nowKg - L.start.kg), unit: 'kg', better: null });
  const sets = (S.sessions || []).filter(real), bestNow = {};
  for (const s of sets) if (now - s.at < 42 * DAY) { const v = e1rm(s.kg, s.reps); if (v) bestNow[s.ex] = Math.max(bestNow[s.ex] || 0, v); }
  const lifts = Object.entries(bestNow).filter(([ex]) => L.firsts[ex] && sets.some(s => s.ex === ex && s.at - L.firsts[ex].at > 13 * DAY))
    .map(([ex, v]) => ({ ex, name: L.firsts[ex].name || names[ex] || ex, from: L.firsts[ex].v, to: Math.round(v * 2) / 2, pct: Math.round((v - L.firsts[ex].v) / L.firsts[ex].v * 100) })).sort((a, b) => b.pct - a.pct);
  for (const l of lifts.slice(0, 3)) rows.push({ id: 'lift:' + l.ex, label: l.name, from: `${l.from} kg`, to: `${l.to} kg`, change: l.pct, unit: '%', better: l.pct > 0 });
  const two = k => months.filter(m => m[k] != null).length >= 2 || (k === 'sleepH' && false);
  if (two('sleepH')) rows.push({ id: 'sleep', label: 'Sleep', from: `${firstOf('sleepH')} h`, to: `${lastOf('sleepH')} h`, change: r1(lastOf('sleepH') - firstOf('sleepH')), unit: 'h', better: lastOf('sleepH') > firstOf('sleepH') });
  if (two('stress')) rows.push({ id: 'stress', label: 'Stress (1 low, 7 high)', from: `${firstOf('stress')}`, to: `${lastOf('stress')}`, change: r1(lastOf('stress') - firstOf('stress')), unit: '', better: lastOf('stress') < firstOf('stress') });
  if (two('goodDays')) rows.push({ id: 'recovery', label: 'Good mornings', from: `${firstOf('goodDays')}%`, to: `${lastOf('goodDays')}%`, change: lastOf('goodDays') - firstOf('goodDays'), unit: 'pts', better: lastOf('goodDays') > firstOf('goodDays') });
  const rm = months.filter(m => m.reactMs != null), sameCheck = rm[0]?.reactKey === rm.at(-1)?.reactKey; // the same check at both ends, or no line
  if (two('reactMs') && sameCheck) rows.push({ id: 'react', label: 'Reaction time', from: `${firstOf('reactMs')} ms`, to: `${lastOf('reactMs')} ms`, change: lastOf('reactMs') - firstOf('reactMs'), unit: 'ms', better: lastOf('reactMs') < firstOf('reactMs') });
  // An alertness score is set against the first one only when it is the same check (length and version).
  const played = realGames(S.brain?.games), f0 = L.firsts['brain:pvt'], k0 = f0 && (f0.k ?? checkKey(played.find(g => g.game === 'pvt' && g.at === f0.at)));
  const gb = {}; for (const g of played) if (g.score != null && (g.game !== 'pvt' || checkKey(g) === k0)) gb[g.game] = Math.max(gb[g.game] ?? -Infinity, g.score);
  const brain = Object.entries(gb).filter(([g, v]) => L.firsts['brain:' + g] && v > L.firsts['brain:' + g].v).map(([g, v]) => ({ g, from: L.firsts['brain:' + g].v, to: v, gain: (v - L.firsts['brain:' + g].v) / Math.max(1, Math.abs(L.firsts['brain:' + g].v)) })).sort((a, b) => b.gain - a.gain);
  for (const b of brain.slice(0, 2)) rows.push({ id: 'brain:' + b.g, label: names['brain:' + b.g] || b.g, from: `${b.from}`, to: `${b.to}`, change: r1(b.to - b.from), unit: 'pts', better: true });
  if (two('form')) rows.push({ id: 'form', label: 'Clean reps on camera', from: `${firstOf('form')}%`, to: `${lastOf('form')}%`, change: lastOf('form') - firstOf('form'), unit: 'pts', better: lastOf('form') > firstOf('form') });
  if (two('jumpCm')) rows.push({ id: 'jump', label: 'Jump height', from: `${firstOf('jumpCm')} cm`, to: `${lastOf('jumpCm')} cm`, change: r1(lastOf('jumpCm') - firstOf('jumpCm')), unit: 'cm', better: lastOf('jumpCm') > firstOf('jumpCm') });
  if (two('pain')) rows.push({ id: 'pain', label: 'Rehab pain (0 to 10)', from: `${firstOf('pain')}`, to: `${lastOf('pain')}`, change: r1(lastOf('pain') - firstOf('pain')), unit: '', better: lastOf('pain') < firstOf('pain') });
  const T = S.totals || {};
  const moved = rows.filter(r => r.change !== 0 && r.from !== r.to);
  return { since: first, days: first ? Math.floor((now - first) / DAY) : 0, rows: moved, months, workouts: new Set(sets.map(s => dk(s.at))).size || T.workouts || 0,
    liftedKg: Math.round(T.kg || sets.reduce((a, s) => a + (s.kg > 0 && s.reps > 0 ? s.kg * s.reps : 0), 0)), wins: [...L.wins].sort((a, b) => b.at - a.at) };
}

/**
 * What consistency does for THIS person, from their own numbers: weeks they practised 3+ days against weeks they
 * practised less. No borrowed statistics. Returns only what their data supports.
 * @returns [{ area, text }]
 */
export function consistency(S, { now = Date.now(), names = {} } = {}) {
  const out = [], wk = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dk(d.getTime()); };
  // Brain: average score per game in steady weeks against thin weeks.
  const byGame = {};
  const games = realGames(S.brain?.games), pvtKey = mainCheck(games.filter(g => g.game === 'pvt'));
  for (const g of games) if (g.score != null && (g.game !== 'pvt' || checkKey(g) === pvtKey)) (byGame[g.game] ||= []).push(g);
  const brainDaysInWeek = {};
  for (const g of games) (brainDaysInWeek[wk(g.at)] ||= new Set()).add(dk(g.at));
  let bestGap = null;
  for (const [game, list] of Object.entries(byGame)) {
    const steady = list.filter(g => brainDaysInWeek[wk(g.at)].size >= 3).map(g => g.score), thin = list.filter(g => brainDaysInWeek[wk(g.at)].size < 3).map(g => g.score);
    if (steady.length < 3 || thin.length < 3) continue;
    const a = avg(steady), b = avg(thin), pct = b ? Math.round((a - b) / Math.abs(b) * 100) : 0;
    if (pct >= 5 && (!bestGap || pct > bestGap.pct)) bestGap = { game, pct, a: r1(a), b: r1(b) };
  }
  if (bestGap) out.push({ area: 'brain', text: `${names['brain:' + bestGap.game] || bestGap.game}: in weeks you practised 3 or more days you scored ${bestGap.a}. In weeks you practised less, ${bestGap.b}. That is ${bestGap.pct}% better when you keep going.` });
  // Brain: what a break cost. The first score back after 7+ days away against the score before the break.
  const drops = [];
  for (const list of Object.values(byGame)) { list.sort((a, b) => a.at - b.at); for (let i = 1; i < list.length; i++) if (list[i].at - list[i - 1].at >= 7 * DAY && list[i - 1].score > 0) drops.push((list[i].score - list[i - 1].score) / list[i - 1].score); }
  if (drops.length >= 2 && avg(drops) <= -0.05) out.push({ area: 'brain', text: `After a week or more away, your first score back is ${Math.round(-avg(drops) * 100)}% lower on average. A few minutes most days keeps it.` });
  // Strength: weeks with 3+ training days against weeks with fewer: best lifts that week relative to the lift's running best.
  const sets = (S.sessions || []).filter(real).sort((a, b) => a.at - b.at), daysIn = {}, run = {}, rel = {};
  for (const s of sets) (daysIn[wk(s.at)] ||= new Set()).add(dk(s.at));
  for (const s of sets) { const v = e1rm(s.kg, s.reps); if (!v) continue; if (run[s.ex]) (rel[wk(s.at)] ||= []).push(v / run[s.ex]); run[s.ex] = Math.max(run[s.ex] || 0, v); }
  const st = [], th = [];
  for (const [w, r] of Object.entries(rel)) (daysIn[w].size >= 3 ? st : th).push(Math.max(...r));
  if (st.length >= 3 && th.length >= 3 && avg(st) - avg(th) >= 0.02) out.push({ area: 'strength', text: `In weeks with 3 or more sessions your lifts sit ${Math.round((avg(st) - avg(th)) * 100)}% higher than in weeks with fewer.` });
  // Recovery: mornings after a calm session against mornings without one.
  const calmDays = new Set((S.calm || []).map(c => dk(c.at))), after = [], without = [];
  for (const r of S.readiness || []) { const good = !(r.feel === 'rough' || (r.sleepQ ?? 0) >= 6 || (r.fatigue ?? 0) >= 6) ? 1 : 0; (calmDays.has(dk(r.at - DAY)) ? after : without).push(good); }
  if (after.length >= 5 && without.length >= 5 && avg(after) - avg(without) >= 0.1) out.push({ area: 'recovery', text: `Mornings after a calm session are good ${Math.round(avg(after) * 100)}% of the time. Without one, ${Math.round(avg(without) * 100)}%.` });
  // Sleep and training: sessions after 7+ hours against after under 6.
  return out;
}

/** Slim raw sets older than 13 months: camera detail goes, weight, reps and date stay. Returns how many were slimmed. */
export function slim(S, now = Date.now()) {
  let n = 0;
  for (const s of S.sessions || []) if (now - s.at > 400 * DAY && (s.roms || s.tempo || s.target || s.vl != null)) { delete s.roms; delete s.tempo; delete s.target; delete s.vl; n++; }
  return n;
}
