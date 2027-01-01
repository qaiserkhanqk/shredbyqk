// Run and HYROX days under a short time cap (fx-workoutgaps, 11 Dec 2026). Pure; tests/sessioncap.test.mjs and the
// 1,000-profile run (tests/domaintrain-training.test.mjs). Rules and judgement calls: docs/athlete-programming-logic.md
// ("Short time cap on run and HYROX days").
//
// Before: the general time cap (warmup.fitTo) only knows sets. It can't shorten a long run, so a 30-minute cap gave a
// 60-minute long run (28 sessions over the cap in the 1,000-profile run), or it dropped the run that came after the
// lifts. Now:
//   - Timed runs are shortened to fit, keeping their intent: an easy or long run stays easy (the note says not to
//     speed up to make up the distance). Shortest worthwhile: long 20 min, easy 15, tempo 10 [J]; below that only when
//     nothing else fits, never under 10.
//   - The long run can move: when another training day this week has time for the full run, the note names it.
//   - Interval runs lose rounds (not below 3) and HYROX blocks lose rounds (not below 2), keeping run-then-station.
//     Then stations go from the end (at least one stays), then runs drop to 500 m: a compromised-running block, still
//     straight from the run into the station.
//   - A run the programme does as its own session ("later in the day or the next morning") is fitted on its own.
//   - Weekly running comes back gradually: after a shortened run, the same run grows about 10% a week (at least
//     1 minute), interval and HYROX rounds by one a week, until back to the full session. Common practice is to raise
//     weekly running by about 10% at most [J]; one trial found no difference in injuries between 10% and 24% weekly
//     increases in novices (Buist 2008, doi:10.1177/0363546507307505), so this is a cautious default, not a proven limit.
import { dayMinutes, fitTo, itemSecs, mainTwo } from './warmup.js';
import { pairUp } from './personal.js';
import { liftClass } from './progression.js';
import { isOpener } from './corework.js'; // McGill's Big 3 opens a day but does not lead it

export const RUNCAP = Object.freeze({
  floor: { long: 20, easy: 15, tempo: 10 }, // [J] shortest worthwhile run of each type
  hardFloor: 10,                            // [J] never shorter than this
  minIntervalRounds: 3, minHyroxRounds: 2,  // [J]
  shortRun: '500 m',
  ramp: 0.1, rampDays: 5, keepDays: 42,     // [J] +10% a week (a step needs 5+ days since the last one); forget after 6 weeks
});

const ENDURANCE = ['run', 'hyrox'];
const isRehab = it => /^Rehab/.test(it?.[4] || '');
// The programme says this run is its own session (engineIron: "Later in the day or the next morning").
export const SEPARATE = /later in the day|next morning|own session/i;
const MIN_RE = /^(\d+)\s*min$/;

// An easy walk or bike ride on its own day (29 Dec 2026: these kept their full 30 minutes under a 30-minute cap, warm-up on
// top). They shorten like an easy run, but are not running, so the weekly run ramp leaves them alone.
const EASY_MOVE = ['walk', 'bikeEasy'];
/** What kind of piece an item is on a run or HYROX day. */
export function partOf(it, lib) {
  const x = lib[it[0]]; if (!x || isRehab(it)) return isRehab(it) ? 'rehab' : 'other';
  if (EASY_MOVE.includes(it[0]) && MIN_RE.test(String(it[2]).trim())) return 'timed';
  if (ENDURANCE.includes(x.kind) || x.kind === 'cardio') {
    if (MIN_RE.test(String(it[2]).trim())) return 'timed';
    if (x.work && /^(\d+)\s*(rounds?\b|×|x\b)/.test(String(it[2]).trim())) return 'interval';
    if (it[0] === 'hyroxRun') return 'hyroxRun';
    if (x.kind === 'hyrox') return 'station';
  }
  return 'other';
}
const runType = id => (id === 'runLong' ? 'long' : id === 'runTempo' ? 'tempo' : 'easy');

/** The running volume an item carries: { unit: 'min'|'rounds'|'sets', n } or null. */
export function amountOf(it, lib) {
  const part = partOf(it, lib), r = String(it[2]).trim();
  if (part === 'timed') return { unit: 'min', n: +MIN_RE.exec(r)[1] };
  if (part === 'interval') return { unit: 'rounds', n: +/^(\d+)/.exec(r)[1] };
  if (part === 'hyroxRun') return { unit: 'sets', n: it[1] };
  return null;
}
function withAmount(it, unit, n) {
  const o = it.slice();
  if (unit === 'min') o[2] = `${n} min`;
  else if (unit === 'rounds') o[2] = String(o[2]).replace(/^\d+/, String(n));
  else o[1] = n;
  return o;
}

const DAY = 864e5, dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** Today's ceiling for a run that was shortened before: about +10% a week (rounds: +1), from the last time it was
 *  shortened. `rec` = { given, at, base } from rampAfter. null = no ceiling. */
export function rampCeiling(rec, unit, now = Date.now()) {
  if (!rec || now - rec.at > RUNCAP.keepDays * DAY) return null;
  const sameDay = dayStart(rec.at) === dayStart(now), basis = sameDay ? rec.base : rec.given;
  if (basis == null) return null;
  if (sameDay || now - rec.at < RUNCAP.rampDays * DAY) return basis;
  return unit === 'min' ? Math.max(basis + 1, Math.floor(basis * (1 + RUNCAP.ramp))) : basis + 1;
}
/** The ramp record after today's session: kept while a run is below its full length, cleared once it is back. */
export function rampAfter(store = {}, scaled = {}, now = Date.now()) {
  const out = { ...store };
  for (const [id, s] of Object.entries(scaled)) {
    const prev = store[id];
    if (s.given >= s.full) { delete out[id]; continue; }
    const base = prev && dayStart(prev.at) !== dayStart(now) ? prev.given : prev?.base ?? null;
    out[id] = { given: s.given, at: now, base, unit: s.unit };
  }
  return out;
}

/** The weekday (0–6) among the training days with the most time, and its minutes (Infinity when no limit is set). */
export function longestDay(budget = {}, days = []) {
  let best = null;
  // One number is the same limit every day (an accepted weekly "about N minutes", js/barrier.js; 19 Dec 2026).
  for (const d of days) { const m = typeof budget === 'number' ? (budget > 0 ? budget : Infinity) : budget?.[d] ? +budget[d] : Infinity; if (!best || m > best.minutes) best = { day: d, minutes: m }; }
  return best;
}
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The items a run or HYROX day splits into: the main session, then any run done as its own session. */
export function sessionsOf(items) {
  const own = items.filter(it => SEPARATE.test(it[4] || '')), main = items.filter(it => !SEPARATE.test(it[4] || ''));
  return own.length && main.length ? [main, own] : [items];
}
const has = (items, lib) => items.some(it => ['timed', 'interval', 'hyroxRun', 'station'].includes(partOf(it, lib)));
const led = (items, lib) => { const real = items.filter(it => !isRehab(it)), first = real.find(it => !isOpener(it)) || real[0]; return !!first && partOf(first, lib) !== 'other'; };

/**
 * Today's items fitted into `cap` minutes (null = no cap; the weekly run ramp still applies).
 * opts: warm(items) → warm-up sets, last (ramp records from rampAfter), now, longest ({ day, minutes } from longestDay).
 * @returns { items, minutes, cut, notes, scaled: { id: { full, given, unit } } for every run on the day (for rampAfter), paired }
 */
export function fitDay(items, cap, lib, { warm = () => 0, last = {}, now = Date.now(), longest = null, heavyStay = false } = {}) {
  const notes = [], scaled = {};
  const mins = list => dayMinutes(list, warm(list), lib);
  // 1. The weekly run ramp, before any time cap.
  let out = items.map(it => {
    const a = amountOf(it, lib); if (!a || EASY_MOVE.includes(it[0])) return it;
    const ceil = rampCeiling(last?.[it[0]], a.unit, now);
    if (ceil == null || ceil >= a.n) return it;
    scaled[it[0]] = { full: a.n, given: ceil, unit: a.unit };
    notes.push(`${lib[it[0]].name}: ${ceil}${a.unit === 'min' ? ' min' : a.unit === 'rounds' ? ' rounds' : ' rounds'} of ${a.n} this week. After a shorter week, runs go back up about 10% a week.`);
    return withAmount(it, a.unit, ceil);
  });
  const finish = (list, cut = [], paired = 0) => {
    for (const it of list) { const a = amountOf(it, lib), src = items.find(x => x[0] === it[0]), full = src && amountOf(src, lib); if (a && full && !EASY_MOVE.includes(it[0])) scaled[it[0]] = { full: full.n, given: a.n, unit: a.unit }; }
    return { items: list, minutes: Math.max(...sessionsOf(list).map(mins)), cut, notes, scaled, paired };
  };
  if (!cap) return finish(out);
  const sessions = sessionsOf(out);
  if (sessions.length > 1) { // lifts, then a run as its own session: each fits the cap on its own
    const a = fitPlain(sessions[0], cap, lib, warm), b = fitRun(sessions[1], cap, lib, warm, notes, items, longest);
    if (b.moved) notes.push(`${lib[b.moved].name} is its own session: later today or tomorrow morning.`);
    return finish([...a.items, ...b.items], [...a.cut, ...b.cut], a.paired);
  }
  if (!has(out, lib) || !led(out, lib)) { const a = fitPlain(out, cap, lib, warm, heavyStay); return finish(a.items, a.cut, a.paired); }
  const r = fitRun(out, cap, lib, warm, notes, items, longest);
  return finish(r.items, r.cut);
}

/** The longest the lifting part of a gym session gets when the member set no time of their own (QK, 31 Dec 2026). The easy
 *  cardio at the end is on top of it, never inside it. Not a research limit: QK's choice, the same as the sport days [J]. */
export const GYM_MAX_MIN = 75;
/** The lifts whose last set asks how hard it was (QK, 31 Dec 2026: main lifts only): the day's two main lifts, then any other
 *  heavy barbell lift, three at most, so it stays two or three taps a workout [J]. */
export function effortLifts(items, lib) {
  const cls = id => liftClass(lib[id]) || '', big = (items || []).map(it => it[0]).filter(id => cls(id).startsWith('big'));
  return [...new Set([...mainTwo(items || []), ...big])].filter(id => lib[id] && cls(id) && cls(id) !== 'small').slice(0, 3);
}
/** Easy cardio closes every gym session (QK, 31 Dec 2026: "a minimum of 15 to 20 minutes cardio every session"). */
export const CARDIO_MIN = 15;
const isCloser = (it, lib) => !!lib[it[0]]?.finisher;
/** The session without the easy cardio that closes it, and that cardio's minutes. */
export const liftingOnly = (items, lib) => { const l = items.filter(it => !isCloser(it, lib)); return l.length ? l : items; };
export const cardioMinutes = (items, lib) => (items.every(it => isCloser(it, lib)) ? 0 : items.filter(it => isCloser(it, lib)).reduce((a, it) => a + Math.round((lib[it[0]].hold || 0) / 60), 0));
const isCardioItem = (it, lib) => { const x = lib[it[0]]; return !!x && (x.finisher || x.kind === 'run' || x.kind === 'cardio' || x.coach === 'timer' || x.coach === 'intervals' || /^(run|bike|walk$|hyrox|y(Walking|Jogging|Running|Bicycling|Elliptical|Recumbent|TrailRunning))/.test(it[0])); };
const NO_CLOSER = ['athlete', 'hyrox', 'hybrid', 'marathon', 'speed']; // their plans carry their own running and conditioning
/** Which easy cardio closes this gym day: 20 min for fat loss, 15 for everyone else; null when the plan or the day already has it. */
export function closerFor(items, goal, lib) {
  if (!items?.length || NO_CLOSER.includes(goal)) return null;
  const have = items.filter(it => isCardioItem(it, lib) && !isCloser(it, lib)).reduce((a, it) => a + itemSecs(it, lib), 0) / 60;
  if (have >= CARDIO_MIN) return null;
  const id = goal === 'lose' ? 'cardio20' : 'cardio15', now = cardioMinutes(items, lib);
  return !lib[id] || now >= CARDIO_MIN ? null : id;
}
/** A day with a run, intervals or race stations in it: the gym limit never touches it. */
export const isRunDay = (items, lib) => has(items, lib);
/**
 * The cap to fit a gym day with, so that the finished session comes to GYM_MAX_MIN at most; `extra` is the minutes that join
 * after the trim (correctives; the easy cardio is not counted), worked out once by the caller because working them out is slow; null when it already does, or on a run day. Fit with it and `heavyStay`: a heavy lift is never left
 * out, so a day of three heavy lifts runs over a little instead [J].
 */
export function gymCap(items, lib, { warm = () => 0, extra = 0, limit = GYM_MAX_MIN } = {}) {
  const mins = l => dayMinutes(l, warm(l), lib) + extra;
  if (has(items, lib) || mins(items) <= limit) return null;
  let best = null; // the first cap that brings the whole session inside the limit, else the one that comes closest
  for (let c = limit; c >= 30; c--) {
    const m = mins(fitPlain(items, c, lib, warm, true).items) + (extra ? 1 : 0); if (m <= limit) return c; // + 1: both parts are rounded
    if (!best || m < best.m) best = { c, m };
  }
  return best.c;
}

// A lifting day: supersets first, then the usual trim (warmup.fitTo). HYROX stations on a lifting day are accessories.
const heavyIn = lib => it => (liftClass(lib[it[0]]) || '').startsWith('big');
function fitPlain(items, cap, lib, warm, heavyStay = false) {
  if (dayMinutes(items, warm(items), lib) <= cap) return { items, cut: [], paired: 0 };
  const paired = pairUp(items, lib), made = new Set(paired.filter((it, i) => it[5] && it[5] !== items[i]?.[5]).map(it => it[5]));
  const f = fitTo(paired, cap, warm, lib, heavyStay ? heavyIn(lib) : undefined), np = [...made].filter(g => f.items.filter(it => it[5] === g).length > 1).length; // only pairs still in the day
  return { items: f.items, cut: f.cut, paired: np };
}

// A run or HYROX day (or a run as its own session).
function fitRun(items, cap, lib, warm, notes, src, longest) {
  const out = items.map(it => it.slice()), cut = [];
  const fits = () => { const l = out.filter(Boolean); return dayMinutes(l, warm(l), lib) <= cap; };
  const idx = part => out.map((it, i) => (partOf(it, lib) === part ? i : -1)).filter(i => i >= 0);
  const name = it => lib[it[0]]?.name || it[0];
  if (fits()) return { items: out, cut };
  // a. Extras (plank, calf raises): 2 sets, then left out.
  for (const i of idx('other').reverse()) if (!fits() && out[i][1] > 2) { cut.push({ id: out[i][0], from: out[i][1], to: 2 }); out[i][1] = 2; }
  for (const i of idx('other').reverse()) if (!fits()) { cut.push({ id: out[i][0], from: out[i][1], to: 0 }); out[i] = null; }
  for (let i = out.length - 1; i >= 0; i--) if (!out[i]) out.splice(i, 1);
  // b. Rounds: interval rounds and HYROX rounds come down together, one at a time.
  const roundsBefore = Object.fromEntries(out.map(it => [it[0], amountOf(it, lib)?.n ?? it[1]]));
  for (let guard = 0; guard < 20 && !fits(); guard++) {
    let changed = false;
    for (const it of out) {
      const p = partOf(it, lib);
      if (p === 'interval') { const a = amountOf(it, lib), lo = Math.max(RUNCAP.minIntervalRounds, Math.ceil(a.n / 2)); if (a.n > lo) { Object.assign(it, withAmount(it, 'rounds', a.n - 1)); changed = true; } }
      else if ((p === 'hyroxRun' || p === 'station') && it[1] > RUNCAP.minHyroxRounds) { it[1]--; changed = true; }
    }
    if (!changed) break;
  }
  // c. Timed runs: shorter, same intent.
  const shorten = floorOf => {
    for (const it of out) {
      if (partOf(it, lib) !== 'timed' || fits()) continue;
      const full = amountOf(it, lib).n, floor = Math.min(full, floorOf(it));
      let m = full; const step = n => (n > 30 ? (n % 5 ? n - (n % 5) : n - 5) : n - 1); // 5-minute steps above 30 min
      while (m > floor) { m = Math.max(floor, step(m)); Object.assign(it, withAmount(it, 'min', m)); if (fits()) break; }
    }
  };
  shorten(it => RUNCAP.floor[runType(it[0])]);
  // d. HYROX stations (and the stations after intervals) from the end; at least one stays after the runs.
  const stations = idx('station');
  for (const i of stations.slice(1).reverse()) if (!fits()) { cut.push({ id: out[i][0], from: out[i][1], to: 0 }); out[i] = null; }
  for (let i = out.length - 1; i >= 0; i--) if (!out[i]) out.splice(i, 1);
  // e. Compromised running: 500 m runs, still straight into the station.
  let shortRuns = false;
  for (const i of idx('hyroxRun')) if (!fits() && /km/.test(String(out[i][2]))) { out[i][2] = RUNCAP.shortRun; shortRuns = true; }
  // f. Sore-area moves to one set; then runs below their usual floor, never under 10 minutes; then 2 interval rounds.
  for (const it of out) if (!fits() && isRehab(it) && it[1] > 1) { cut.push({ id: it[0], from: it[1], to: 1 }); it[1] = 1; }
  shorten(() => RUNCAP.hardFloor);
  for (const it of out) { const a = partOf(it, lib) === 'interval' && amountOf(it, lib); while (a && !fits() && amountOf(it, lib).n > 2) Object.assign(it, withAmount(it, 'rounds', amountOf(it, lib).n - 1)); }

  // What changed, in words.
  for (const it of out) {
    const a = amountOf(it, lib), s = src.find(x => x[0] === it[0]), full = s && amountOf(s, lib);
    if (!a || !full || a.n >= full.n) continue;
    if (a.unit === 'min') {
      const t = runType(it[0]), what = EASY_MOVE.includes(it[0]) ? name(it) : { long: 'Long run', easy: 'Easy run', tempo: 'Tempo run' }[t] || name(it);
      notes.push(`${what} shortened to ${a.n} of ${full.n} min to fit your time. ${t === 'tempo' ? 'Same effort, fewer minutes.' : 'Keep it easy: you should be able to talk in full sentences. Don\'t speed up to make up the distance.'}`);
      if (t === 'long' && longest && longest.minutes >= full.n + 10) notes.push(`Your longest training day is ${WEEKDAY[longest.day]}${Number.isFinite(longest.minutes) ? ` (${longest.minutes} min)` : ''}: do the full long run then if you can.`);
    } else if (a.unit === 'rounds') notes.push(`${name(it)}: ${a.n} of ${full.n} rounds today. Same pace every round.`);
  }
  const hy = out.find(it => partOf(it, lib) === 'hyroxRun');
  if (hy && hy[1] < roundsBefore[hy[0]]) notes.push(`HYROX block: ${hy[1]} rounds today to fit your time. Still run straight into each station.`);
  if (shortRuns) notes.push(`Runs cut to ${RUNCAP.shortRun} today: a shorter compromised-running block, same run-into-station rhythm.`);
  for (const it of out) if (partOf(it, lib) === 'station') { const s = src.find(x => x[0] === it[0]); if (s && it[1] < s[1] && !cut.some(c => c.id === it[0])) cut.push({ id: it[0], from: s[1], to: it[1] }); }
  return { items: out, cut, moved: out.some(it => SEPARATE.test(it[4] || '')) ? out.find(it => SEPARATE.test(it[4] || ''))[0] : null };
}

/** The dose for the guided timer: today's minutes or rounds from the plan, else the library default. */
export function doseOf(x, it) {
  const r = String(it?.[2] ?? '').trim(), m = MIN_RE.exec(r), n = /^(\d+)\s*(rounds?\b|×|x\b)/.exec(r);
  return { mins: m ? +m[1] : x?.mins, rounds: n ? +n[1] : x?.rounds };
}

/** The library item with today's dose laid over it, so the coach's intro line and the timer use the same numbers. */
export function withDose(x, it) {
  const d = doseOf(x, it);
  return { ...x, ...(d.mins != null && { mins: d.mins }), ...(d.rounds != null && { rounds: d.rounds }) };
}

/** Minutes for steady cardio (walk, easy bike, easy run): today's plan minutes, else the timed default, else the hold. */
export function steadyMins(x, it) {
  const m = withDose(x, it).mins;
  return m != null ? m : Math.round((x?.hold || 600) / 60);
}

/**
 * Mid-session "Short on time?": the person has `left` minutes for the rest of the workout. Sets already done stay as
 * they are; only what is still to come is fitted into `left` (same rules as before the start: supersets first, then
 * extras trimmed, main lifts never cut). Warm-ups are not counted again for exercises already started.
 * done: { exerciseId: setsDoneToday }. Returns { items, cut, paired, notes, sets: { id: totalSetsToday } }.
 */
export function fitRest(items, done, left, lib, { warm = () => 0, last = {}, now = Date.now() } = {}) {
  // The day's first two lifts stay the main lifts even when finished (kept at 0 sets to come), so the trim never
  // mistakes the next accessory for a main lift.
  const mains = mainTwo(items);
  const rest = items.map(it => { const d = Math.min(+done[it[0]] || 0, +it[1] || 0); return d ? [it[0], (+it[1] || 0) - d, ...it.slice(2)] : it.slice(); }).filter(it => it[1] > 0 || mains.includes(it[0]));
  const f = fitDay(rest, left, lib, { warm: list => warm(list.filter(it => !done[it[0]])), last, now });
  const sets = {}, out = [];
  for (const it of items) {
    const d = Math.min(+done[it[0]] || 0, +it[1] || 0), r = f.items.find(x => x[0] === it[0]), n = d + (r ? +r[1] || 0 : 0);
    sets[it[0]] = n;
    if (n > 0) out.push(r ? [it[0], n, ...r.slice(2)] : [it[0], n, ...it.slice(2)]);
  }
  const cut = f.cut.map(c => { const d = Math.min(+done[c.id] || 0, +(items.find(x => x[0] === c.id)?.[1]) || 0); return { ...c, from: c.from + d, to: c.to + d }; });
  // Supersets made for the time left (column 5, js/supersets.js groupOf), so every screen shows them as pairs.
  const groups = Object.fromEntries(out.filter(it => it[5]).map(it => [it[0], it[5]]));
  return { items: out, cut, paired: f.paired, notes: f.notes, sets, groups };
}
