// Running: paces from one test, plans from a first 5K to the marathon, and conditioning for sport athletes.
// Evidence and its limits: docs/research/running-conditioning-2026-12-01.md. What the rules rest on:
//   - No intensity split is proven best; most running is easy (75–85% of the time), with more threshold than very
//     hard work (network meta-analysis PMID 39888556; recreational runners PMIDs 23752040, 33344993).
//   - Load rule: no run more than 10% longer than the longest run of the last 30 days. In 5,205 runners, going past
//     that went with 1.5–2.3 times the overuse-injury rate (PMID 40623829). The "10% a week" rule showed no benefit in
//     a trial (PMID 17940147); it is kept only as a default step, with a hard stop at +20%.
//   - Taper: volume down 41–60% over about 2 weeks, intensity and number of runs kept (PMID 17762369).
//   - Paces: the VO2 equations below are the Daniels–Gilbert ones as commonly reproduced; the pace bands are a coaching
//     convention and were not checked against the book. Each band has a body cue (talk test, effort) that does have
//     evidence, and the app shows both.
//   - Race prediction: Riegel is fine up to the half marathon; for the marathon about half of recreational runners
//     finish 10+ minutes slower (PMID 27570626), so the app shows a range.
// The run-walk start and the week-by-week session contents are the app's own defaults (convention), not trial results.
// Pure, unit tested (tests/running.test.mjs, tests/runplans.test.mjs).
import { warmup, BY_ID } from './rundrills.js';
import { addonIds } from './gaitplan.js';
import { runOffer } from './trainload.js';
import { jointLoadHigh } from './whtr.js';

const r1 = v => Math.round(v * 10) / 10;
const f1 = v => Math.floor(v * 10 + 1e-9) / 10; // down to 0.1 km: a cap rounded up could pass its own limit
export const fmtPace = minPerKm => { if (!(minPerKm > 0)) return '–'; let m = Math.floor(minPerKm), s = Math.round((minPerKm - m) * 60); if (s === 60) { m++; s = 0; } return `${m}:${String(s).padStart(2, '0')}`; };
export const fmtTime = secs => { secs = Math.round(secs); const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };

/* ---------- One test → fitness number → paces ---------- */
const vo2At = v => -4.60 + 0.182258 * v + 0.000104 * v * v;            // v in metres per minute
const fracAt = t => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t); // t in minutes
/** A fitness number from any all-out run of about 3.5 minutes or longer. */
export function vdot(distM, timeSec) {
  const t = timeSec / 60; if (!(distM > 0) || !(t >= 3)) return null;
  return r1(vo2At(distM / t) / fracAt(t));
}
/** Pace (minutes per km) at a fraction of that fitness number. */
export function paceAt(v, frac) {
  const target = frac * v, speed = (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (4.60 + target))) / (2 * 0.000104);
  return 1000 / speed;
}
/** Bands as fractions of the fitness number (coaching convention), each with the body cue that has evidence behind it. */
export const BANDS = Object.freeze({
  easy: { frac: [0.59, 0.74], name: 'Easy', short: 'Full sentences', feel: 'You can speak in full sentences. Effort about 3 out of 10.' },
  marathon: { frac: [0.75, 0.84], name: 'Steady', short: 'One sentence at a time', feel: 'Comfortable but purposeful. A sentence at a time.' },
  threshold: { frac: [0.83, 0.88], name: 'Threshold', short: 'A few words', feel: 'The pace you could hold for about 30 minutes flat out. A few words at a time.' },
  interval: { frac: [0.95, 1.0], name: 'Interval', short: 'One or two words', feel: 'Hard. One or two words. You should finish each rep able to do one more.' },
  strides: { frac: [1.05, 1.1], name: 'Strides', short: 'Fast and relaxed', feel: 'Fast and relaxed for 15–20 seconds, not a sprint.' },
});
/** Each band as [slowest, fastest] in minutes per km, plus a text like "6:03–7:13 /km". */
export function paces(v) {
  if (!(v > 0)) return null;
  return Object.fromEntries(Object.entries(BANDS).map(([k, b]) => { const slow = paceAt(v, b.frac[0]), fast = paceAt(v, b.frac[1]); return [k, { slow, fast, text: `${fmtPace(fast)}–${fmtPace(slow)} /km`, name: b.name, feel: b.feel, short: b.short, ...(k === 'easy' ? { limit: `no faster than ${fmtPace(fast)} /km` } : {}) }]; })); // 29 Dec 2026: easy is a limit, not a target
}
/** Cooper: distance covered in 12 minutes. */
export const vdotFromCooper = distM => vdot(distM, 720);

export function riegel(timeSec, fromM, toM, k = 1.06) { return timeSec * Math.pow(toM / fromM, k); }
/** Race predictions from one test. The marathon is a range, wider when weekly running is under 40 km. */
export function predict(distM, timeSec, { weeklyKm = null } = {}) {
  const at = (m, k) => riegel(timeSec, distM, m, k);
  return {
    k5: { secs: at(5000), text: fmtTime(at(5000)) }, k10: { secs: at(10000), text: fmtTime(at(10000)) }, half: { secs: at(21097.5), text: fmtTime(at(21097.5)) },
    marathon: { best: at(42195), likely: at(42195, weeklyKm != null && weeklyKm < 40 ? 1.12 : 1.10), text: `${fmtTime(at(42195))} at best; more likely up to ${fmtTime(at(42195, weeklyKm != null && weeklyKm < 40 ? 1.12 : 1.10))}`,
      note: 'The marathon figure is a best case. About half of recreational runners finish 10 minutes or more slower than this kind of prediction.' },
  };
}
/** Maximum heart rate estimate. One person can be about 11 beats off, so effort and the talk test come first. */
export const maxHr = age => (age > 0 ? Math.round(208 - 0.7 * age) : null);
/** How much to slow down in the heat: about 0.35% per degree above 15 °C. A rough guide; run by effort. */
export function heatAllowance(tempC) {
  if (!(tempC > 15)) return { pct: 0, text: '' };
  const pct = r1(Math.min(15, (tempC - 15) * 0.35));
  return { pct, text: `At ${Math.round(tempC)}°C expect to be about ${pct}% slower at the same effort. Run by feel, not by the watch.` };
}

/* ---------- Rules every plan follows ---------- */
export const RULES = Object.freeze({ SESSION_CAP: 1.10, WEEK_STEP: 0.10, WEEK_STOP: 0.20, DELOAD_EVERY: 4, DELOAD_CUT: 0.25, EASY_SHARE: [0.75, 0.85] });
/** Is this run within 10% of the longest run in the last 30 days? */
export const sessionOk = (km, longest30) => !(longest30 > 0) || km <= longest30 * RULES.SESSION_CAP + 1e-9;
export const sessionCap = longest30 => (longest30 > 0 ? r1(longest30 * RULES.SESSION_CAP) : null);
/** Who gets the gentler version: an injury in the last year, joints carrying more load, or 45+ and new to running.
 * 23 Dec 2026: jointLoad comes from js/whtr.js jointLoadHigh (waist 0.6 of height or more [J]; with no waist on file
 * the old weight-for-height line of 30 as a silent fallback). `bmi` is the old argument, still read so older callers
 * (tools, saved tests) keep the same protection. */
export function slowerTrack({ injuredLastYear = false, jointLoad = false, bmi = null, age = null, novice = false } = {}) {
  const why = [];
  if (injuredLastYear) why.push('you had a running injury in the last year');
  if (jointLoad || bmi >= 30) why.push('your joints carry more load at your current weight');
  if (age >= 45 && novice) why.push('you are new to running');
  return { on: why.length > 0, why };
}

/* ---------- Plans ---------- */
// Coaching structure (docs/running.md, research 2026-12-10): Daniels-style paces and session caps, Pfitzinger-style
// marathon blocks with a 3-week taper, "most running easy". Week contents are the app's defaults [J], not trial results.
export const TEMPLATES = Object.freeze({
  first5k: { name: 'First 5K (run-walk)', weeks: 9, slowWeeks: 12, days: [3], startKm: 0, group: 'race' },
  general: { name: 'General running (fitness, no race)', weeks: 12, days: [3, 4, 5], startKm: 12, longMax: 14, group: 'fitness' },
  base: { name: 'Base building', weeks: 8, days: [3, 4, 5], startKm: 12, group: 'fitness' },
  k5: { name: '5K: get faster', weeks: 8, days: [3, 4, 5], startKm: 15, taperWeeks: 1, longMax: 12, group: 'race' },
  k10: { name: '10K', weeks: 10, days: [3, 4, 5], startKm: 18, taperWeeks: 2, longMax: 16, group: 'race' },
  half: { name: 'Half marathon', weeks: 12, days: [3, 4, 5], startKm: 22, taperWeeks: 2, longMax: 21, group: 'race' },
  marathon: { name: 'Marathon', weeks: 16, days: [4, 5, 3], startKm: 32, taperWeeks: 3, longMax: 32, group: 'race', levels: true },
  hyrox: { name: 'Hyrox-style race (run + stations)', weeks: 12, slowWeeks: 16, days: [3, 4, 5], startKm: 15, group: 'race' },
  sprint: { name: 'Sprint and speed', weeks: 8, slowWeeks: 10, days: [2, 3], startKm: 0, group: 'speed' },
});
/** Marathon levels (research table, 2026-12-10). Entry, runs a week, quality sessions, longest run [J]. */
export const MARATHON_LEVELS = Object.freeze({
  beginner: { name: 'Beginner', entry: 'You run about 40 km a week or more.', weeks: 18, days: [4, 3], hard: 1, longMax: 30, longMins: 180 },
  intermediate: { name: 'Intermediate', entry: 'You run 30–50 km a week and have run a half marathon.', weeks: 16, days: [4, 5, 3], hard: 2, longMax: 34, longMins: 210 },
  advanced: { name: 'Advanced', entry: 'You run 60 km or more a week.', weeks: 18, days: [5, 6], hard: 2, longMax: 36, longMins: 210, mpLong: true },
});
// The session's own steps, for the coloured blocks (29 Dec 2026): made from the same numbers as the detail line beside them.
// k: 'warm' | 'cool' | 'easy' | 'steady' | 'threshold' | 'interval' | 'strides' | 'fast' (sprints) | 'run' (race effort) | 'race' (a station) | 'rest'.
// js/run-view.js names and colours them; a pace's word is its BANDS name, so a block and My paces never differ (30 Dec 2026).
const wu = text => ({ k: 'warm', text }), cd = text => ({ k: 'cool', text }), reps = (n, ...parts) => ({ n, parts: parts.map(([k, text]) => ({ k, text })) });
const easyBlocks = (km, strides = 0) => [{ k: 'easy', text: `${km} km` }, ...(strides ? [reps(strides, ['strides', '15–20 s'], ['rest', 'full rest'])] : [])];
/** A long run; with marathon pace inside it, the same split the detail line says: 2 km easy to end, 1 km easy between two blocks. */
function longBlocks(km, mpKm = 0) {
  const two = mpKm >= 8, lead = r1(km - mpKm - 2 - (two ? 1 : 0)); if (!mpKm) return easyBlocks(km);
  if (!(lead > 0)) return [{ k: 'steady', text: `${mpKm} km` }, { k: 'easy', text: `${r1(km - mpKm)} km` }]; // too short for an easy start: the easy running comes after
  return [{ k: 'easy', text: `${lead} km` }, ...(two ? [{ k: 'steady', text: `${r1(mpKm / 2)} km` }, { k: 'easy', text: '1 km' }, { k: 'steady', text: `${r1(mpKm / 2)} km` }] : [{ k: 'steady', text: `${mpKm} km` }]), { k: 'easy', text: '2 km' }];
}
const easyWords = P => `${P ? `, ${P.easy.limit}` : ' easy'}. ${BANDS.easy.feel}`;
const TAPER = { 1: [0.6], 2: [0.6, 0.45], 3: [0.8, 0.6, 0.42] }; // marathon: about −20%, −40%, −60% over 3 weeks
/** Effort, heart rate and talk test for each band; heart rate as % of maximum, in beats when age is known. */
export const EFFORT = Object.freeze({
  easy: { rpe: '3–4 out of 10', hr: [65, 78] }, marathon: { rpe: '5–6 out of 10', hr: [78, 86] }, threshold: { rpe: '7 out of 10', hr: [86, 91] },
  interval: { rpe: '8–9 out of 10', hr: [91, 96] }, strides: { rpe: 'fast, relaxed', hr: null }, sprint: { rpe: 'all-out, fresh', hr: null }, race: { rpe: 'race effort', hr: [85, 95] }, strength: { rpe: '2 reps left in the tank', hr: null },
});
export function target(band, { paces: P = null, age = null } = {}) {
  const e = EFFORT[band] || EFFORT.easy, mx = maxHr(age);
  return { pace: P?.[band]?.limit || P?.[band]?.text || null, effort: e.rpe, hr: e.hr ? (mx ? `${Math.round(mx * e.hr[0] / 100)}–${Math.round(mx * e.hr[1] / 100)} bpm` : `${e.hr[0]}–${e.hr[1]}% of max heart rate`) : null,
    feel: BANDS[band]?.feel || (band === 'sprint' ? 'Every rep fast. Stop the set when a rep feels slower.' : '') };
}
// Run-walk: [run minutes, walk minutes, repeats] per week; a single number is a continuous run in minutes.
const RUN_WALK = [[1, 1.5, 8], [1.5, 2, 6], [2, 2, 6], [3, 2, 5], [5, 2.5, 4], [8, 3, 3], [12, 2, 2], 25, 30];

function first5k({ slower = false, jointLoad = false, bmi = null, drills = [], age = null } = {}) {
  const steps = [...RUN_WALK]; const seq = slower ? [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 7, 8] : steps.map((_, i) => i);
  const weeks = seq.map((idx, n) => {
    const s = steps[idx], cont = typeof s === 'number', runMin = cont ? s : s[0] * s[2];
    const text = cont ? `Run ${s} minutes without stopping, at a pace you can talk at.` : `${s[2]} times: run ${s[0]} min, walk ${s[1]} min.`;
    return { n: n + 1, kind: 'build', sessions: [0, 1, 2].map(d => ({ type: 'runwalk', title: cont ? `${s} min run` : 'Run-walk', mins: Math.round((cont ? s : (s[0] + s[1]) * s[2]) + 10), runMin, band: 'easy', blocks: [wu('5 min walk'), cont ? { k: 'easy', text: `${s} min run` } : reps(s[2], ['easy', `${s[0]} min run`], ['rest', `${s[1]} min walk`]), cd('5 min walk')], detail: `Walk briskly for 5 minutes first. ${text} Walk 5 minutes to finish.`, target: target('easy', { age }), warmup: warmup('easy', drills) })), runMin: runMin * 3,
      strength: strengthWeek('first5k', 'build', n + 1) };
  });
  const notes = ['Three days a week, never two days in a row.', 'If the last session of a week felt harder than "I can talk", repeat that week. There is no prize for rushing.', 'Pain that changes how you run, or is still there the next day: stop and see a physio or doctor.', HEAT_NOTE]; // 25 Dec 2026: the beginner plan had no heat note, though every other run plan did
  if (jointLoad || bmi >= 30) notes.unshift('Week 1 keeps your running under 3 km in total. That start had fewer injuries in heavier new runners.');
  return { template: 'first5k', name: TEMPLATES.first5k.name, days: 3, weeks, notes, slower };
}

/**
 * Build a plan.
 * @param id       a key of TEMPLATES
 * @param o        { days, vdot, weeklyKm (what they run now), longest30Km, slower, jointLoad, level (marathon), age, drills (gait add-on drill ids),
 *                   strengthAdd (gait add-on strength ids), version / sport (sprint), division (hyrox) }
 * @returns { name, days, weeks: [{ n, km, kind: 'build'|'easy week'|'taper', sessions: [{ type, title, km, band, detail, target, warmup }], strength }], notes }
 */
export function plan(id, o = {}) {
  const T = TEMPLATES[id]; if (!T) return null;
  if (id === 'first5k') return first5k(o);
  if (id === 'hyrox') return hyroxPlan(o);
  if (id === 'sprint') return sprintPlan(o);
  const L = id === 'marathon' ? MARATHON_LEVELS[o.level] || MARATHON_LEVELS.intermediate : null;
  const dayList = L ? L.days : T.days, days = dayList.includes(o.days) ? o.days : dayList[0], P = o.vdot ? paces(o.vdot) : null, slower = !!o.slower;
  const nWeeks = (L ? L.weeks : T.weeks) + (slower ? 2 : 0), taper = T.taperWeeks || 0, step = slower ? 0.05 : RULES.WEEK_STEP, longMax = L ? L.longMax : T.longMax || 99;
  let weekly = Math.max(8, Math.min(o.weeklyKm > 0 ? o.weeklyKm : L?.name === 'Beginner' ? 15 /* 28 Dec 2026: not known, so the entry line, not 25 km */ : T.startKm * 0.8, T.startKm * 1.6)), longest = o.longest30Km > 0 ? o.longest30Km : Math.max(3, weekly * 0.3), build = weekly;
  const pace = k => (P ? `${P[k].text}. ${BANDS[k].feel}` : BANDS[k].feel), ez = easyWords(P), weeks = [], tg = b => target(b, { paces: P, age: o.age });
  let swapped = 0, swappedWeek1 = 0, peakRun = 0;
  for (let n = 1; n <= nWeeks; n++) {
    const inTaper = taper && n > nWeeks - taper, deload = !inTaper && n % RULES.DELOAD_EVERY === 0, built = n - (nWeeks - taper);
    if (n > 1 && !deload && !inTaper && (n - 1) % RULES.DELOAD_EVERY !== 0) build *= 1 + step;       // the week after an easy week returns to the level before it
    const k = inTaper ? TAPER[taper][built - 1] : deload ? 1 - RULES.DELOAD_CUT : 1;
    weekly = (inTaper ? Math.min(build, peakRun || build) : build) * k; // the taper cuts from what was really run (30 Dec 2026)
    // Long run: about a third of the week, never more than 10% over the longest run of the last 30 days. General
    // running keeps it to about a quarter of the week.
    const capLong = longest * RULES.SESSION_CAP, wantLong = Math.min(longMax, weekly * (id === 'general' ? 0.3 : days === 3 ? 0.4 : 0.33), L && P ? L.longMins / P.easy.slow : 99);
    // With a stated longest recent run, no session goes past 10% over it, the long run included (13 Dec 2026 review,
    // training.md T07: 23 of 36 opening weeks had a run over the engine's own sessionOk limit). The cap is the longest
    // run so far in the plan, so it rises only as planned long runs do. Without a stated run, the estimate shapes the long
    // run as before and no extra cap applies.
    const capS = o.longest30Km > 0 ? f1(capLong) : null;
    const long = r1(Math.max(3, Math.min(wantLong, capLong))) > (capS ?? 1e9) ? capS : r1(Math.max(3, Math.min(wantLong, capLong))); if (!deload && !inTaper) longest = Math.max(longest, long);
    const hardDays = id === 'base' ? 0 : id === 'general' ? 1 : days === 3 ? 1 : L ? L.hard : 2, sessions = [];
    const hardBudget = Math.max(4, weekly * (days === 3 ? 0.3 : 0.25)); // a hard session is at most about a quarter to a third of the week
    const mkHard = (kind, maxKm = capS) => {
      const i = Math.min(n, nWeeks - taper), cut = inTaper ? Math.max(0.45, k) : deload ? 0.7 : 1, ip = P ? P.interval.fast : 5, tp = P ? P.threshold.fast : 5.5, workKm = Math.max(1.5, hardBudget - 3.5);
      // Daniels-style caps: interval work about 8% of the week, threshold about 10% (floors keep a session worth doing).
      const reps4 = Math.max(2, Math.min(6, 3 + Math.floor(i / 3), Math.floor(workKm / (4 / ip)), Math.floor(Math.max(1.6, weekly * 0.08) / (4 / ip))));
      const tMin = Math.max(8, Math.min(id === 'half' || id === 'marathon' ? 35 : 25, 12 + i * 2, Math.floor(workKm * tp), Math.floor(Math.max(1.5, weekly * 0.1) * tp)));
      const fits = km => !(maxKm > 0) || r1(km) <= maxKm + 1e-9;
      if (kind === 'interval') { let r = Math.max(2, Math.round(reps4 * cut)); while (r > 2 && !fits(2 + r * 4 / ip + 1.5)) r--; if (!fits(2 + r * 4 / ip + 1.5)) return null; return { type: 'interval', title: `${r} × 4 min intervals`, km: r1(2 + r * 4 / ip + 1.5), work: r1(r * 4 / ip), band: 'interval', target: tg('interval'), blocks: [wu('10 min'), reps(r, ['interval', '4 min'], ['rest', '3 min jog']), cd('10 min')], detail: `Easy 10 min first. Then ${r} × 4 minutes at ${pace('interval')} Jog 3 minutes between. Easy 10 min to finish.` }; }
      if (kind === 'fartlek') { let r = Math.min(10, 4 + Math.floor(i / 2)); const fk = r => 2 + r * 2 / (P ? P.easy.fast : 6.5) + 1; while (r > 4 && !fits(fk(r))) r--; if (!fits(fk(r))) return null; return { type: 'fartlek', title: `${r} × 1 min steady`, km: r1(2 + r * 2 / (P ? P.easy.fast : 6.5) + 1), work: r1(r / (P ? P.marathon.fast : 6)), band: 'marathon', target: tg('marathon'), blocks: [wu('10 min'), reps(r, ['steady', '1 min'], ['rest', '1 min jog']), cd('5–10 min')], detail: `Easy 10 min first. Then ${r} times: 1 minute steady (${BANDS.marathon.feel.toLowerCase()}), 1 minute easy jog. Easy 5–10 min to finish.` }; }
      if (kind === 'mp') { let mk = Math.max(3, Math.round(Math.min(12, 5 + i * 0.6, hardBudget - 3) * (inTaper ? k + 0.15 : 1))); while (mk > 3 && !fits(mk + 3)) mk--; if (!fits(mk + 3)) return null; return { type: 'steady', title: `${mk} km steady`, km: r1(mk + 3), work: mk, band: 'marathon', target: tg('marathon'), blocks: [wu('2 km'), { k: 'steady', text: `${mk} km` }, cd('1 km')], detail: `Easy 2 km, then ${mk} km at ${pace('marathon')} Easy 1 km to finish.` }; }
      let tMinC = tMin; while (tMinC > 8 && !fits(2 + (tMinC * cut) / tp + 1.5)) tMinC--; if (!fits(2 + (tMinC * cut) / tp + 1.5)) return null;
      const tm = inTaper ? Math.round(tMinC * cut) : tMinC;
      return { type: 'threshold', title: `${tm} min threshold`, km: r1(2 + (tMinC * cut) / tp + 1.5), work: r1(tm / tp), band: 'threshold', target: tg('threshold'), blocks: [wu('10 min'), { k: 'threshold', text: `${tm} min` }, cd('10 min')], detail: `Easy 10 min first. Then ${tm} minutes at ${pace('threshold')} Break it into 2 or 3 blocks with 2 minutes easy between if you need to. Easy 10 min to finish.` };
    };
    // A hard session whose shortest version (warm-up, the least work, cool-down) is still over the cap: an easy run at the
    // cap instead, and the plan says the template may not suit yet (change template or build up first).
    const swapEasy = () => { swapped++; const capE = Math.min(capS, Math.max(3, long)); return { type: 'easy', title: `${capE} km easy`, km: capE, band: 'easy', swapped: true, target: tg('easy'), blocks: easyBlocks(capE), detail: `${capE} km${ez} In place of a hard session: your longest recent run is shorter than that session would be. Hard running comes in as your long run grows.` }; };
    const mk = kind => mkHard(kind) || swapEasy();
    if (hardDays === 1) sessions.push(mk(id === 'general' ? (n % 2 ? 'fartlek' : 'threshold') : id === 'marathon' ? (n % 2 ? 'threshold' : 'mp') : n % 2 ? 'interval' : 'threshold'));
    if (hardDays === 2) { sessions.push(mk(id === 'marathon' ? 'mp' : 'interval')); sessions.push(mk(id === 'marathon' && n % 2 === 0 ? 'interval' : 'threshold')); }
    // An easy week keeps one short hard session. So does the taper of a small plan (under 25 km a week): two hard
    // sessions with their warm-ups would leave the last week almost as long as the peak.
    if (deload || (inTaper && build < 25)) sessions.splice(1);
    const hardKm = sessions.reduce((a, s) => a + s.km, 0), easyRuns = Math.max(1, days - 1 - sessions.length), easyKm0 = Math.max(inTaper || deload ? 2 : 3, r1((weekly - long - hardKm) / easyRuns)), easyU = capS != null ? Math.min(easyKm0, capS) : easyKm0,
      // Marathon on 3 runs: the one easy run had to carry the rest of the week and came out longer than the long run (28 Dec 2026).
      easyKm = Math.min(easyU, Math.max(3, r1(long * 0.9))), // every distance since 30 Dec 2026
      held = (easyU - easyKm) * easyRuns;
    const strides = id === 'base' || id === 'general' || (id === 'marathon' && n <= 6);
    for (let e = 0; e < easyRuns; e++) sessions.push({ type: 'easy', title: `${easyKm} km easy${strides && e < 2 ? ' + strides' : ''}`, km: easyKm, band: 'easy', target: tg('easy'), blocks: easyBlocks(easyKm, strides && e < 2 ? '4–6' : 0), detail: `${easyKm} km${ez}${strides && e < 2 ? ' Finish with 4–6 strides: 15–20 seconds fast and relaxed, full recovery between.' : ''}` });
    // Marathon-specific weeks: marathon pace inside the long run, growing towards race day (Canova/Pfitzinger idea) [J].
    const mpPhase = id === 'marathon' && !inTaper && !deload && n > nWeeks - taper - 6, mpKm = mpPhase && L.name !== 'Beginner' ? Math.min(Math.round(long * 0.45), (L.mpLong ? 6 : 4) + 2 * (n - (nWeeks - taper - 6))) : 0;
    const longDetail = `${long} km${ez} Slow enough to talk the whole way.${mpKm ? ` Inside it, ${mpKm} km at your steady pace${P ? ` (${P.marathon.text})` : ''}${mpKm >= 8 ? ' in two blocks with 1 km easy between' : ''}, finishing with 2 km easy.` : id === 'marathon' && n > 6 && !inTaper && !deload ? ' Run the last 3–5 km at your steady pace if you feel good.' : ''}`;
    sessions.push({ type: 'long', title: `${long} km long run${mpKm ? ` with ${mpKm} km steady` : ''}`, km: long, band: 'easy', mpKm: mpKm || undefined, blocks: longBlocks(long, mpKm), target: tg('easy'), detail: longDetail });
    // Order: hard days never back to back; long run last.
    const order = []; const hard = sessions.filter(s => ['interval', 'threshold', 'steady', 'fartlek'].includes(s.type)), easy = sessions.filter(s => s.type === 'easy'), lr = sessions.find(s => s.type === 'long');
    while (hard.length || easy.length) { if (hard.length) order.push(hard.shift()); if (easy.length) order.push(easy.shift()); }
    order.push(lr);
    const kind = inTaper ? 'taper' : deload ? 'easy week' : 'build';
    for (const s of order) s.warmup = warmup(s.band === 'easy' ? (s.type === 'long' ? 'long' : 'easy') : 'quality', o.drills || []);
    if (n === 1) swappedWeek1 = swapped;
    const weekKm = r1(order.reduce((a, s) => a + s.km, 0));
    // When the session cap trimmed a build week, the next weeks (and the taper) grow from what was actually planned.
    if (kind === 'build') peakRun = Math.max(peakRun, weekKm);
    if (capS != null && kind === 'build' && weekKm + held < weekly) build = Math.max(8, weekKm + held);
    weeks.push({ n, kind, km: weekKm, sessions: order, strength: strengthWeek(id, kind, n, { add: o.strengthAdd, last: n === nWeeks, novice: L?.name === 'Beginner' }) });
  }
  const notes = ['Easy means easy: most of your running should feel like you could chat.', `No run is more than 10% longer than your longest run of the last 30 days${sessionCap(o.longest30Km) ? ` (for you now: ${sessionCap(o.longest30Km)} km)` : ''}.`,
    'Lift twice a week (once in easy and taper weeks): the strength list under each week. Heavy legs at least 3 hours away from a hard run, or on the same day as it.', 'Pain that changes how you run, or is still there the next day: stop and see a physio or doctor.',
    HEAT_NOTE];
  if (id === 'marathon') notes.splice(1, 0, `${L.name} marathon: ${L.entry} Weeks 1–6 build the base, then threshold work, then steady running inside the long runs, then a 3-week taper.`);
  if (id === 'general') notes.unshift('No race at the end: 12 weeks of steady progress, then do a new test run and start again from your new paces.');
  if (id === 'marathon' && (days === 3 || weeks.every(w => w.km < 40))) notes.unshift('Under 40 km a week, or a longest run under 25 km, goes with slower marathons. Add a fourth day if you can.');
  // 28 Dec 2026: from a low start the 10% rule cannot reach a marathon-length long run in time (15 km a week reaches about
  // 10 to 13 km). Said plainly instead of breaking the rule. 25 km is [J], the same line as the note above.
  const peakLong = id === 'marathon' ? Math.max(...weeks.map(w => w.sessions.find(s => s.type === 'long')?.km || 0)) : 99, shortLong = peakLong < 25;
  if (shortLong) notes.unshift(`From where you are now, your longest run would reach about ${Math.round(peakLong)} km. That is short for a marathon. A half marathon first, or a later race, is safer.`);
  if (slower) notes.unshift('This is the gentler version: two extra weeks and smaller weekly steps.');
  const shortStart = o.longest30Km > 0 && (swappedWeek1 > 0 || o.longest30Km * RULES.SESSION_CAP < 3);
  if (shortStart) notes.unshift(`Your longest run of the last 30 days (${o.longest30Km} km) is short for this plan, so the first ${swappedWeek1 ? 'weeks swap hard sessions for easy runs' : 'runs are kept short'}. Base building or First 5K (run-walk) may suit better for now; you can change the plan or build up first.`);
  if (!P) notes.unshift('Do a test run first (a 2 km or 5 km time trial) and your paces will appear here.');
  return { template: id, name: L ? `${T.name} · ${L.name.toLowerCase()}` : T.name, level: L ? (o.level in MARATHON_LEVELS ? o.level : 'intermediate') : undefined, days, weeks, notes, slower, paces: P, ...(shortStart ? { shortStart: true } : {}), ...(shortLong ? { shortLong: true, peakLong } : {}) };
}
/** Share of the plan's running that is easy, by distance (a check on the 75–85% rule). Marathon pace inside a long run counts as not easy. */
export function easyShare(pl) { let easy = 0, all = 0; for (const w of pl.weeks) for (const s of w.sessions) { if (!s.km) continue; all += s.km; if (s.band === 'easy') easy += s.km - (s.mpKm || 0); else easy += Math.min(s.km, s.km - (s.work ?? Math.max(0, s.km - 3.5))); } return all ? easy / all : 1; }

// 25 Dec 2026 (five-star batch 4, Pakistan and UAE fit): the note was written for the UAE only and gave a member in
// Pakistan the UAE ambulance number. It now names both countries' numbers from the app's own table (js/safety.js NUMBERS:
// uae 998, pakistan 1122), the same pair the cycle and help screens give. "About 25 °C" is [J]: a coaching rule of thumb
// for switching from pace to effort, not a published threshold. "May to October" is the UAE's hot season [J].
export const HEAT_NOTE = 'Heat: in the hot months (in the UAE, about May to October) run hard sessions before sunrise or on a treadmill. Above about 25 °C run by effort, not pace. Dizziness, confusion, being sick or no longer sweating: stop, get into shade, cool down and get help (ambulance: 998 in the UAE, 1122 in Pakistan).'; // 23 Dec 2026: said 999, which is the police in the UAE; the app's own table (js/safety.js NUMBERS.uae) has 998 for an ambulance
/** Heat risk from WBGT (or air temperature when that is all there is), ACSM bands. */
export function heatBand(wbgt) {
  if (!Number.isFinite(wbgt)) return null;
  if (wbgt < 18) return { level: 'low', text: 'Low heat risk.' };
  if (wbgt < 23) return { level: 'moderate', text: 'Moderate heat risk: drink to plan and slow down by effort.' };
  if (wbgt <= 28) return { level: 'high', text: 'High heat risk: easy running only, in shade, shorter than planned.' };
  return { level: 'extreme', text: 'Extreme heat risk: move the session indoors or skip the hard part today.' };
}

/* ---------- Strength for runners ---------- */
/**
 * The strength list for a week: 2 sessions a week (1 in easy and taper weeks, none in a race week) [J].
 * Heavy lifts for distance plans, bodyweight for a first 5K, hamstring and power work for sprint plans.
 */
export function strengthWeek(id, kind = 'build', n = 1, { add = [], last = false, novice = false } = {}) {
  const per = last && id !== 'general' && id !== 'base' ? 0 : kind === 'build' ? 2 : 1;
  const base = id === 'first5k' ? ['calfStraight', 'calfBent', 'slBridge', 'sideAbd', 'shortFoot']
    : id === 'sprint' ? ['nordic', 'rdl', 'hipThrust', 'calfStraight', 'copenhagen', 'hipFlexBand'] // hip flexors, adductors, calves: docs/athlete-programming-logic.md section 11 [J]
    : id === 'hyrox' ? ['squat', 'rdl', 'calfStraight', 'nordic', 'sideAbd']
    : ['squat', 'rdl', 'calfStraight', 'calfBent', 'sideAbd', 'shortFoot', ...(n >= 3 ? ['nordic'] : [])];
  const plyo = id === 'first5k' ? (n >= 5 ? ['pogos'] : []) : id === 'sprint' ? [] : ['pogos', ...(n >= 4 && id !== 'general' ? ['bounding'] : [])];
  // Beginner race plans (28 Dec 2026): no Nordic curl or bounding; the RDL and the easy hops stay [J].
  const ids = [...new Set([...base, ...(add || []), ...(kind === 'build' ? plyo : [])])].filter(x => !novice || (add || []).includes(x) || !['nordic', 'bounding'].includes(x));
  return { perWeek: per, items: ids.map(id2 => ({ id: id2, name: BY_ID[id2]?.name || id2, dose: BY_ID[id2]?.dose || '', lib: BY_ID[id2]?.lib || null, added: (add || []).includes(id2) || undefined })),
    note: per === 0 ? 'Race week: no strength work.' : per === 1 ? 'One lighter session this week: same exercises, one set fewer.' : 'Two sessions this week, on easy-run days or with a hard run, never the day before a hard run.' };
}

/* ---------- Hyrox-style race plan ---------- */
/** Divisions and loads (25/26 singles rulebook as summarised in the research file; check the current rulebook, loads change) [J]. */
export const HYROX_DIVISIONS = Object.freeze({
  women: { name: 'Women (open)', sledPush: '102 kg incl. sled', sledPull: '78 kg incl. sled', farmers: '2 × 16 kg', lunges: '10 kg sandbag', wallBall: '4 kg to a 2.70 m target' },
  womenPro: { name: 'Women pro', sledPush: '152 kg incl. sled', sledPull: '103 kg incl. sled', farmers: '2 × 24 kg', lunges: '20 kg sandbag', wallBall: '6 kg to a 2.70 m target' },
  men: { name: 'Men (open)', sledPush: '152 kg incl. sled', sledPull: '103 kg incl. sled', farmers: '2 × 24 kg', lunges: '20 kg sandbag', wallBall: '6 kg to a 3.00 m target' },
  menPro: { name: 'Men pro', sledPush: '202 kg incl. sled', sledPull: '153 kg incl. sled', farmers: '2 × 32 kg', lunges: '30 kg sandbag', wallBall: '9 kg to a 3.00 m target' },
  doubles: { name: 'Doubles / relay (open loads, shared)', sledPush: 'open loads', sledPull: 'open loads', farmers: 'open loads', lunges: 'open loads', wallBall: 'open loads' },
});
/** The race order: 8 × (1 km run + 1 station). Library ids from js/library.js. */
export const HYROX_STATIONS = Object.freeze([
  { id: 'ski', lib: 'hyroxSki', name: 'SkiErg 1,000 m', cue: 'Hinge from the hips; finish the pull at your hips.' },
  { id: 'sledPush', lib: 'hyroxSledPush', name: 'Sled push 50 m', cue: 'Low hips, arms locked, short fast steps.' },
  { id: 'sledPull', lib: 'hyroxSledPull', name: 'Sled pull 50 m', cue: 'Sit back, pull hand over hand.' },
  { id: 'bbj', lib: 'hyroxBurpeeBJ', name: 'Burpee broad jumps 80 m', cue: 'Step back if it keeps you moving; moderate jumps.' },
  { id: 'row', lib: 'hyroxRow', name: 'Row 1,000 m', cue: 'Legs, body, arms; about 24–30 strokes a minute.' },
  { id: 'farmers', lib: 'hyroxFarmers', name: 'Farmers carry 200 m', cue: 'Tall, fast walk.' },
  { id: 'lunges', lib: 'hyroxLunges', name: 'Sandbag lunges 100 m', cue: 'Back knee touches the floor; steady rhythm.' },
  { id: 'wallBalls', lib: 'hyroxWallBalls', name: 'Wall balls × 100', cue: 'Sets of 10–25 with short breaks; full squat each rep.' },
]);
/** HYROX levels (QK, 28 Dec 2026). The beginner plan has no hard sessions: runs stay easy, stations start light, and
 * running into a station is practised at an easy pace. The advanced one has more rounds and a longer long run. More running
 * fitness and training volume went with faster times (Brandt 2025, PMID 40230601: 11 athletes, so a weak basis);
 * the weeks, rounds and distances are [J]. */
export const HYROX_LEVELS = Object.freeze({
  beginner: { name: 'Beginner', weeks: 16, longMax: 12 },
  intermediate: { name: 'Intermediate', weeks: 12, longMax: 14 },
  advanced: { name: 'Advanced', weeks: 12, longMax: 18 },
});
function hyroxPlan(o = {}) {
  const lv = o.level in HYROX_LEVELS ? o.level : 'intermediate', L = HYROX_LEVELS[lv], novice = lv === 'beginner', adv = lv === 'advanced';
  const T = TEMPLATES.hyrox, slower = !!o.slower, nWeeks = Math.max(L.weeks, slower ? T.slowWeeks : 0), days = T.days.includes(o.days) ? o.days : 4, P = o.vdot ? paces(o.vdot) : null;
  const div = HYROX_DIVISIONS[o.division] || HYROX_DIVISIONS.women, tg = b => target(b, { paces: P, age: o.age }), weeks = [];
  const fullSim = nWeeks - 3, halfSim = Math.round(nWeeks / 2), taper = [nWeeks - 1, nWeeks];
  let longest = o.longest30Km > 0 ? o.longest30Km : 5, easyKm = Math.max(4, Math.min(8, (o.weeklyKm || 12) * 0.3));
  for (let n = 1; n <= nWeeks; n++) {
    const inTaper = taper.includes(n), deload = !inTaper && n % 4 === 0 && (novice || (n !== fullSim && n !== halfSim)), phase2 = n > Math.min(6, nWeeks / 2);
    const k = inTaper ? (n === nWeeks ? 0.5 : 0.7) : deload ? 0.75 : 1, rounds = Math.max(2, Math.round((adv ? Math.min(8, 4 + Math.floor(n / 2), Math.floor(Math.max(8, longest * RULES.SESSION_CAP) - 4)) : Math.min(6, 3 + Math.floor(n / 3))) * k));
    const easyRounds = Math.max(2, Math.round(Math.min(5, 2 + Math.floor((n - 7) / 3)) * k)), light = 'about half the race load';
    // A simulation week swaps effort, it does not add it: fewer hard rounds and a shorter long run (28 Dec 2026; the week had jumped by up to half).
    const simWeek = !novice && (n === fullSim || n === halfSim), hardRounds = simWeek ? Math.min(rounds, 3) : rounds;
    const st = i => HYROX_STATIONS[(n * 3 + i) % 8], sessions = [];
    // The compromised run: station straight into 1 km at goal race pace (weeks 7+); before that, intervals of 1 km.
    if (novice) sessions.push(n >= 7 && !deload
      ? { type: 'stations', title: `Easy race practice: ${easyRounds} rounds`, km: easyRounds, band: 'easy', target: tg('easy'), stations: [st(0).lib, st(1).lib], blocks: [wu('5 min'), reps(easyRounds, ['race', 'Station, half distance'], ['easy', '1 km'])],
          detail: `Easy 5 min first. Then ${easyRounds} rounds: a station at half distance and ${light} (${st(0).name.toLowerCase()} and ${st(1).name.toLowerCase()}, taking turns), then 1 km at a pace you could talk at. Walk whenever you need to.` }
      : { type: 'easy', title: `${r1(easyKm * k)} km easy + strides`, km: r1(easyKm * k), band: 'easy', target: tg('easy'), blocks: easyBlocks(r1(easyKm * k), 4), detail: `${r1(easyKm * k)} km easy, then 4 strides of 15 seconds, relaxed.` });
    else sessions.push(phase2 && !deload
      ? { type: 'compromised', title: `${hardRounds} rounds: station + 1 km`, km: hardRounds + 2, band: 'threshold', target: tg('threshold'), stations: [st(0).lib, st(1).lib], blocks: [wu('10 min'), reps(hardRounds, ['race', 'Station, half distance'], ['threshold', '1 km']), cd('5 min')],
          detail: `Easy 10 min first. Then ${hardRounds} rounds with no rest: a station (alternate ${st(0).name.toLowerCase()} at half distance and ${st(1).name.toLowerCase()} at half distance), straight into 1 km at threshold pace. Practise running relaxed on tired legs. Easy 5 min to finish.` }
      : { type: 'interval', title: `${simWeek ? 3 : rounds + 1} × 1 km`, km: simWeek ? 6 : rounds + 4, band: 'threshold', target: tg('threshold'), blocks: [wu('10 min'), reps(simWeek ? 3 : rounds + 1, ['threshold', '1 km'], ['rest', '90 s walk or jog']), cd('10 min')], detail: `Easy 10 min first. Then ${simWeek ? 3 : rounds + 1} × 1 km at ${P ? P.threshold.text + '. ' : ''}${BANDS.threshold.feel} Walk or jog 90 seconds between. Easy 10 min to finish.` });
    const sim = n === fullSim ? 'full' : n === halfSim ? 'half' : null;
    sessions.push(sim && !novice
      ? { type: 'simulation', title: sim === 'full' ? 'Race simulation (¾ to full)' : 'Half simulation', km: sim === 'full' ? 6 : 4, band: 'race', target: tg('race'), stations: HYROX_STATIONS.slice(0, sim === 'full' ? 6 : 4).map(x => x.lib), blocks: [reps(sim === 'full' ? '6–8' : 4, ['run', '1 km'], ['race', 'Station'])],
          detail: `${sim === 'full' ? '6 to 8' : '4'} rounds of 1 km run + the next station in race order, at goal race effort. First 1 km no faster than your goal average; even splits. Practise your transitions and drinks. ${sim === 'full' ? 'At least 10 days before the race.' : ''}`.trim() }
      : { type: 'stations', title: 'Station skill and strength', km: 0, band: 'strength', target: tg('strength'), stations: [st(2).lib, st(3).lib, st(4).lib],
          detail: `Warm up 10 min. Practise ${[st(2), st(3), st(4)].map(x => `${x.name.toLowerCase()} (${x.cue.toLowerCase().replace(/\.$/, '')})`).join('; ')}: ${novice && n <= 8 ? `2–3 sets each at ${light}, building towards race load` : `${adv ? '4–5' : '3–4'} sets each at race load`} (${div.name}: sled push ${div.sledPush}, sled pull ${div.sledPull}, farmers ${div.farmers}, lunges ${div.lunges}, wall balls ${div.wallBall}), full rest. Quality over speed.` });
    const long = r1(Math.max(4, Math.min(longest * RULES.SESSION_CAP * (lv === 'intermediate' ? 1 : k), ((adv ? 8 : 6) + n * (adv ? 0.8 : 0.5)) * k, L.longMax) * (simWeek ? 0.8 : 1))); if (!deload && !inTaper) longest = Math.max(longest, long);
    if (days >= 4) sessions.push({ type: 'easy', title: `${r1(easyKm * k)} km easy`, km: r1(easyKm * k), band: 'easy', target: tg('easy'), blocks: easyBlocks(r1(easyKm * k)), detail: `${r1(easyKm * k)} km${easyWords(P)}` });
    if (days >= 5) sessions.push({ type: 'easy', title: `${r1(easyKm * 0.8 * k)} km easy + strides`, km: r1(easyKm * 0.8 * k), band: 'easy', target: tg('easy'), blocks: easyBlocks(r1(easyKm * 0.8 * k), '4–6'), detail: `Easy, then 4–6 strides of 15–20 seconds.` });
    sessions.push({ type: 'long', title: `${long} km easy run`, km: long, band: 'easy', target: tg('easy'), blocks: longBlocks(long), detail: `${long} km at an easy, chatty pace. Running fitness matters most in this race: most of its time is running.` });
    easyKm = Math.min(10, easyKm * (deload || inTaper ? 1 : 1.05));
    // Order: hard (compromised/sim) – easy – stations – easy – long; never two hard days together.
    const hardS = sessions.filter(s => s.band !== 'easy'), easyS = sessions.filter(s => s.band === 'easy' && s.type !== 'long'), lr = sessions.find(s => s.type === 'long'), order = [];
    while (hardS.length || easyS.length) { if (hardS.length) order.push(hardS.shift()); if (easyS.length) order.push(easyS.shift()); }
    order.push(lr);
    for (const s of order) s.warmup = warmup(s.band === 'easy' ? (s.type === 'long' ? 'long' : 'easy') : 'hyrox', o.drills || []);
    const kind = inTaper ? 'taper' : deload ? 'easy week' : 'build';
    weeks.push({ n, kind, km: r1(order.reduce((a, s) => a + (s.km || 0), 0)), sessions: order, sim: novice ? null : sim, strength: strengthWeek('hyrox', kind, n, { add: o.strengthAdd, last: n === nWeeks, novice }) });
  }
  return { template: 'hyrox', name: o.level in HYROX_LEVELS ? `${T.name} · ${L.name.toLowerCase()}` : T.name, level: lv, days, division: o.division in HYROX_DIVISIONS ? o.division : 'women', weeks, slower, paces: P,
    notes: ['A Hyrox-style race is 8 × 1 km of running, each followed by one station. Running is most of the race time, so most of this plan is running.',
      `Race order: ${HYROX_STATIONS.map(s => s.name).join(', ')}.`, novice ? 'Weeks 1–6 build easy running and station skill; from week 7 you practise running into a station at an easy pace. No hard sessions. The last 2 weeks are lighter.' : 'Weeks 1–6 build running and station skill; from week 7 the hard run becomes "compromised running": a station straight into 1 km. A half simulation mid-plan, a fuller one about 3 weeks out, then 2 lighter weeks.',
      'Loads come from the current rulebook summary and change between seasons: check your event\'s rulebook. Hyrox is a trademark of its owner; this plan is not made or endorsed by them.',
      'Pain that changes how you move, or is still there the next day: stop and see a physio or doctor.', HEAT_NOTE] };
}

/* ---------- Sprint and speed plan ---------- */
/** Why the plan's strength list has calves, hip flexors and inner thighs (shown with the plan; science, not app logic).
 * Dorn, Schache & Pandy 2012 (PMID 22573774); Hamner, Seth & Delp 2010 (PMID 20691972); Yang, Lin & Pandy 2026
 * (doi 10.1007/s10439-026-04184-9, a simulation). */
export const SPRINT_WHY = 'Why these muscles: up to a fast stride, speed comes mostly from the calves pushing into the ground for longer steps; at top speed the hip muscles take over, swinging the legs through faster. So the strength list has calf raises for acceleration, and hip-flexor and inner-thigh work for top speed (a 2026 computer simulation ranked these two first; it is a model, not yet a training study). Arm swing mainly keeps you balanced; it adds very little push.';
export const SPRINT_SPORTS = Object.freeze({
  track: { name: 'Track / general speed', accel: [10, 30], fly: [10, 30], footwork: false },
  football: { name: 'Football', accel: [5, 20], fly: [10, 20], extra: 'Finish some reps with a curved run or a cut, and practise slowing down under control.' },
  hockey: { name: 'Hockey', accel: [5, 20], fly: [10, 20], extra: 'Some reps carrying a stick in the low position.' },
  cricket: { name: 'Cricket', accel: [10, 18], fly: [10, 20], extra: 'Runs between the wickets: about 17.7 m crease to crease, with a turn and a slide of the bat. A bowler\'s run-ups count as sprint work too.' },
  mma: { name: 'MMA and combat (footwork)', accel: [3, 10], fly: [5, 10], footwork: true, extra: 'Short bursts: in-and-out steps, lateral shuffles, pivots and level changes in 5–10 second bursts.' },
});
/**
 * Acceleration, max velocity and speed endurance, low volume, high intent, full rest (research 2026-12-10):
 * accel 4–8 × 10–30 m, about 1 min rest per 10 m; flying 3–6 × 10–30 m after a 20–30 m build, 3–5 min rest;
 * speed endurance (track only) 2–4 × 60–80 m, 6–8 min rest. 150–400 m of sprinting on a high day, 48 h between.
 */
function sprintPlan(o = {}) {
  const T = TEMPLATES.sprint, sp = SPRINT_SPORTS[o.sport] || SPRINT_SPORTS.track, sportId = o.sport in SPRINT_SPORTS ? o.sport : 'track', slower = !!o.slower;
  const nWeeks = slower ? T.slowWeeks : T.weeks, days = T.days.includes(o.days) ? o.days : 2, weeks = [];
  for (let n = 1; n <= nWeeks; n++) {
    const deload = n % 4 === 0, k = deload ? 0.6 : 1, prog = Math.min(1, (n - 1) / Math.max(1, nWeeks - 2)); // short-to-long over the plan
    const aDist = Math.round(sp.accel[0] + (sp.accel[1] - sp.accel[0]) * prog), aReps = Math.max(3, Math.round(Math.min(8, 5 + Math.floor(n / 2)) * k)), aRest = Math.max(60, Math.ceil(aDist / 10) * 60);
    const fDist = Math.round(sp.fly[0] + (sp.fly[1] - sp.fly[0]) * prog), fReps = Math.max(2, Math.round(Math.min(6, 3 + Math.floor(n / 3)) * k));
    const sessions = [];
    sessions.push(sp.footwork
      ? { type: 'footwork', title: `Footwork bursts: ${aReps * 2} × 6–8 s`, band: 'sprint', reps: aReps * 2, distM: aDist, restS: 60, volumeM: aReps * 2 * aDist, blocks: [reps(aReps * 2, ['fast', '6–8 s'], ['rest', '60 s easy'])], detail: `${sp.extra} ${aReps * 2} bursts of 6–8 seconds at full speed, 60 seconds easy between. Stop when you feel slower.` }
      : { type: 'acceleration', title: `Acceleration: ${aReps} × ${aDist} m`, band: 'sprint', reps: aReps, distM: aDist, restS: aRest, volumeM: aReps * aDist, blocks: [reps(aReps, ['fast', `${aDist} m`], ['rest', `${Math.round(aRest / 60 * 10) / 10} min`])],
          detail: `${aReps} × ${aDist} m from a ${n % 2 ? 'two-point (standing)' : 'falling or push-up'} start, all-out. Walk back and rest ${Math.round(aRest / 60 * 10) / 10} min between. Lean from the ankles, push the ground back.${sp.extra ? ' ' + sp.extra : ''}` });
    if (days >= 2) {
      const se = sportId === 'track' && n > nWeeks / 2 && !deload;
      sessions.push(se
        ? { type: 'speedEndurance', title: `Speed endurance: ${Math.min(4, 2 + Math.floor((n - nWeeks / 2) / 2))} × 60–80 m`, band: 'sprint', reps: Math.min(4, 2 + Math.floor((n - nWeeks / 2) / 2)), distM: 70, restS: 420, volumeM: Math.min(4, 2 + Math.floor((n - nWeeks / 2) / 2)) * 70 + fReps * fDist, blocks: [reps(fReps, ['fast', `${fDist} m flying`], ['rest', '3–5 min']), reps(Math.min(4, 2 + Math.floor((n - nWeeks / 2) / 2)), ['fast', '60–80 m'], ['rest', '6–8 min'])],
            detail: `First ${fReps} flying ${fDist} m (20–30 m build-up). Then ${Math.min(4, 2 + Math.floor((n - nWeeks / 2) / 2))} × 60–80 m at 90–95%, 6–8 minutes rest between.` }
        : { type: 'maxVelocity', title: `Top speed: ${fReps} × flying ${fDist} m`, band: 'sprint', reps: fReps, distM: fDist, restS: 240, volumeM: fReps * (fDist + 25), blocks: [reps(fReps, ['fast', `${fDist} m flying`], ['rest', '3–5 min'])],
            detail: `${fReps} × ${fDist} m flying: build up over 20–30 m, then hold top speed through the zone. Rest 3–5 minutes. ${n > 2 ? 'Finish with 3–4 wicket runs if you have mini-hurdles.' : ''}`.trim() });
    }
    if (days >= 3) sessions.push({ type: 'tempo', title: 'Easy tempo runs', band: 'easy', reps: 8, distM: 100, restS: 45, km: 1.6, blocks: [reps('6–10', ['easy', '100 m'], ['rest', '30–60 s walk'])], detail: '6–10 × 100 m at about 65–75% (relaxed, smooth), walk 30–60 seconds between. This is the easy day between the fast days.' });
    for (const s of sessions) { s.target = target(s.band); if (!s.km) s.km = r1((s.volumeM || 0) / 1000); s.warmup = warmup(s.band === 'sprint' ? 'speed' : 'easy', o.drills || []); }
    // High–low order: fast day, easy day, fast day; never two fast days in a row (48 h between).
    const fast = sessions.filter(s => s.band === 'sprint'), tempo = sessions.find(s => s.type === 'tempo'), order = tempo && fast.length > 1 ? [fast[0], tempo, fast[1]] : [...fast, ...(tempo ? [tempo] : [])];
    weeks.push({ n, kind: deload ? 'easy week' : 'build', km: r1(order.reduce((a, s) => a + (s.km || 0), 0)), sessions: order, strength: strengthWeek('sprint', deload ? 'easy week' : 'build', n, { add: o.strengthAdd }) });
  }
  return { template: 'sprint', name: `${T.name}: ${sp.name}`, sport: sportId, days, weeks, slower,
    notes: ['Speed is trained fresh: full rest between reps, and stop the set when a rep is clearly slower than your best of the day (about 3% if you time it).', 'At least 48 hours between fast days. No sprints the day after heavy legs.',
      'Plan goes short to long: short accelerations first, longer top-speed work later.', SPRINT_WHY, 'Nordic curls twice a week: in team-sport studies, programmes with them went with about half the hamstring injuries (PMID 30808663). This may lower the risk; it does not remove it.',
      'Any pull or sharp pain at the back of the thigh: stop sprinting that day and see a physio if it is still there tomorrow.', HEAT_NOTE] };
}

/* ---------- Conditioning for field, court and combat athletes ---------- */
/** Maximal aerobic speed (m/s) from a 2,000 m time trial. */
export const masFrom2k = secs => (secs > 0 ? Math.round(2000 / secs * 100) / 100 : null);
const SPORT_GROUP = { football: 'field', hockey: 'field', basketball: 'field', cricket: 'cricket', tennis: 'racket', padel: 'racket', squash: 'racket', volleyball: 'racket', mma: 'combat', bjj: 'combat', wrestling: 'combat', taekwondo: 'combat', muayThai: 'combat', boxing: 'boxing', running: 'field', swimming: 'field' };
/**
 * Conditioning sessions for a sport and season phase ('off' | 'pre' | 'in'), sized from the athlete's own test.
 * @returns { test, perWeek, sessions: [{ id, name, dose, why }], note }
 */
export function conditioning(sport, phase = 'pre', { mas = null } = {}) {
  const g = SPORT_GROUP[sport] || 'field', kmh = mas ? r1(mas * 3.6) : null, rep15 = mas ? Math.round(mas * 1.2 * 15 / 5) * 5 : null, rep30 = mas ? Math.round(mas * 30 / 5) * 5 : null;
  const S = {
    long: { id: 'long', name: 'Long intervals', dose: '4 × 4 minutes hard (you can say one or two words), 3 minutes easy between', why: 'Builds the aerobic base. For football and hockey, the same thing as small-sided games works equally well.' },
    short: { id: 'short', name: '15 / 15', dose: rep15 ? `12–15 × 15 seconds over ${rep15} m (120% of your test speed), 15 seconds rest` : '12–15 × 15 seconds fast, 15 seconds rest. Do the 2 km test to get your distance', why: 'Keeps and raises fitness in season in under 10 minutes of work.' },
    thirty: { id: 'thirty', name: '30 / 30', dose: rep30 ? `10–16 × 30 seconds over ${rep30} m, 30 seconds jog` : '10–16 × 30 seconds hard, 30 seconds jog', why: 'A pre-season step between long intervals and short ones.' },
    sprints: { id: 'sprints', name: 'Repeated sprints', dose: '2–3 sets of 6 × 30 m, 20 seconds between sprints, 4 minutes between sets', why: 'The ability to sprint again and again late in a match.' },
    sit: { id: 'sit', name: 'Sprint intervals', dose: '2–4 × 20–30 seconds all-out on a bike or hill, 3–4 minutes rest', why: 'For weeks with no time. More sprints are not better.' },
    mma: { id: 'mma', name: 'Fight rounds', dose: '5-minute rounds with 1 minute rest: inside each, hard bursts of 5–10 seconds with 2 to 4 times as long at an easy pace', why: 'Matches how a fight is paced: about 1 part effort to 2–4 parts pause.' },
    boxing: { id: 'boxing', name: 'Boxing rounds', dose: '3 × 3 minutes on the bag or pads at about 20 punches a minute, 1 minute rest', why: 'Matches the work rate of amateur rounds.' },
    racket: { id: 'racket', name: 'Court bursts', dose: '3 sets of 8 × 10–20 seconds of hard court movement with about half as long to rest, 3 minutes between sets', why: 'Rallies are short and repeated with brief rests.' },
    cricket: { id: 'cricket', name: 'Between-the-wickets repeats', dose: '3 sets of 6 × 20 m with a turn, 25 seconds between, 3 minutes between sets', why: 'Repeated short sprints with turns, as when running twos and threes.' },
  };
  const pick = { field: { off: ['long'], pre: ['thirty', 'sprints'], in: ['short', 'sprints'] }, cricket: { off: ['long'], pre: ['thirty', 'cricket'], in: ['short', 'cricket'] }, racket: { off: ['long'], pre: ['thirty', 'racket'], in: ['short', 'racket'] },
    combat: { off: ['long'], pre: ['mma', 'sit'], in: ['mma', 'short'] }, boxing: { off: ['long'], pre: ['boxing', 'sit'], in: ['boxing', 'short'] } }[g][phase === 'peak' ? 'in' : phase === 'rtp' ? 'off' : phase] || ['long'];
  return { test: mas ? `Your test speed: ${kmh} km/h.` : 'Test first: run 2,000 m as fast as you can on a track or flat road. Your time sets every distance below.', perWeek: phase === 'in' ? 2 : phase === 'pre' ? 2 : 2,
    sessions: pick.map(k => S[k]), note: phase === 'in' ? 'In season, two short sessions a week keep your fitness for months, as long as the effort stays high.' : 'Not on the same day as heavy legs if you can avoid it; otherwise lift first and run at least 3 hours later.' };
}

/* ---------- What the camera can coach in running ---------- */
/**
 * From a running check: one thing to try, with a cue. cadence in steps a minute; overstride true when the foot lands
 * well ahead of the hips; usual = the runner's own normal step rate (from their signature), if known.
 */
export function technique({ cadence = null, overstride = false, usual = null, kneeStraight = false } = {}) {
  const out = [];
  if (cadence > 0 && (overstride || kneeStraight)) {
    const from = Math.round(usual || cadence), to = [Math.round(from * 1.05), Math.round(from * 1.1)];
    out.push({ id: 'steprate', title: 'Try slightly quicker, shorter steps', text: `You land with your foot ahead of your hips. Taking ${to[0]}–${to[1]} steps a minute instead of ${from} (5–10% more) lowers the load on the knees and hips in studies. Keep the same speed; just shorten the step.`, cue: 'Quick, light steps. Run quietly.', drill: 'Use a metronome app at the new step rate for 1 minute, then 1 minute without, 5 times, on easy runs.' });
  }
  if (!out.length && cadence > 0) out.push({ id: 'ok', title: 'Nothing to change', text: `${Math.round(cadence)} steps a minute. There is no single correct step rate: elite runners range from about 155 to over 200.`, cue: '', drill: '' });
  return out;
}
export const CAMERA_CLAIMS = Object.freeze({
  can: ['Step rate is measured reliably from video.', 'Side-on angles are a guide, within about 4–8°, so the app shows bands, not exact degrees.', 'Changes are compared with your own earlier runs.'],
  cannot: ['It does not say how your foot strikes the ground; ordinary phone video is too slow for that. Changing footstrike is not supported by the evidence anyway.', 'Front-on hip angles from one camera are a rough guide only.', 'It does not predict or prevent injuries. Links between running form and injury are weak in the research.'],
});

/* ---------- The running week, for the schedule and other screens ---------- */
const dkey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Default run weekdays (0 = Sunday, as Date.getDay(); the hybrid week is Monday-zero and converts only through
 *  toMon0/toSun0 in js/hybrid.js) by number of sessions: hard days apart, the long run at the weekend [J]. */
export const RUN_DAYS = Object.freeze({ 1: [6], 2: [2, 5], 3: [2, 4, 6], 4: [2, 3, 4, 6], 5: [1, 2, 3, 4, 6], 6: [1, 2, 3, 4, 5, 6] });
const age = S => +S?.profile?.age || null;
/** The plan for this person, from what is saved in S.run (template, days, test, gait add-ons). */
export function planFor(S) {
  const R = S?.run; if (!R?.plan) return null;
  const add = addonIds(R);
  return plan(R.plan.id, { days: R.plan.days, vdot: R.test?.vdot || null, weeklyKm: R.plan.weeklyKm, longest30Km: R.plan.longestKm, slower: R.plan.slower, jointLoad: jointLoadHigh(S), age: age(S),
    level: R.plan.level, division: R.plan.division, sport: R.plan.sport, drills: add.drills, strengthAdd: add.strength });
}
/** Which plan week a date falls in (1-based, clamped to the plan). */
// 26 Dec 2026 (audit M08): counted in the phone's own calendar days, the same way the week is drawn. Counted in hours, a plan
// started at 18:00 was still in last week until 18:00 on the day the new one began. A clock change does not move it.
const dayNo = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const planWeek = (R, at) => Math.floor((dayNo(at) - dayNo(R.plan.startedAt)) / 7) + 1; // not clamped: under 1 = before the plan
export const weekNumber = (R, pl, now = Date.now()) => Math.min(pl.weeks.length, Math.max(1, planWeek(R, now)));
/**
 * The running week laid out on days, for the weekly schedule (and the hybrid screens).
 * @param S          the app state (reads S.run, S.profile, S.plan.days = lifting weekdays)
 * @param weekIndex  1-based plan week; omitted = the current week
 * @returns null without a plan, else { week, of, kind, km, name, start, days: [{ key, at, weekday, items: [{ kind: 'run'|'strength', key, title, detail, km, band, target, warmup, done }] }] }
 */
export function runningWeek(S, weekIndex, { now = Date.now(), moved = true } = {}) {
  const R = S?.run, pl = planFor(S); if (!pl) return null;
  const n = Math.min(pl.weeks.length, Math.max(1, weekIndex || weekNumber(R, pl, now))), w = pl.weeks[n - 1];
  const start = new Date(R.plan.startedAt); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() + (n - 1) * 7);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return { key: dkey(d), at: d.getTime(), weekday: d.getDay(), items: [] }; });
  const want = (R.plan.weekdays?.length === w.sessions.length ? R.plan.weekdays : RUN_DAYS[w.sessions.length] || RUN_DAYS[3]);
  // Sessions go on the chosen weekdays, laid out the same way every week (13 Dec 2026 review, training.md T07: with the
  // old Monday-first order, 209 of 365 start dates put the long run before another run in the same 7-day window):
  //   - the long run takes the latest day in the window that is not followed by another run day, so nothing runs the
  //     day after it, and when the days allow it is the last run of the window;
  //   - hard sessions take days with no other hard session the day before or after (weeks repeat, so this holds across
  //     the week boundary too); easy runs fill the rest. Each session keeps its plan key.
  const slotDays = days.filter(d => want.includes(d.weekday)), wdSet = new Set(slotDays.map(d => d.weekday));
  const isHardS = s => s.type !== 'long' && s.band !== 'easy';
  const assign = new Map(); // plan index → day
  const longI = w.sessions.findIndex(s => s.type === 'long');
  const free = [...slotDays];
  if (longI >= 0 && free.length) {
    const pick = [...free].reverse().find(d => !wdSet.has((d.weekday + 1) % 7)) || free[free.length - 1];
    assign.set(longI, pick); free.splice(free.indexOf(pick), 1);
  }
  // Hard days: of every way to pick them from the free days (at most 6, so few), the one with the fewest hard days side by
  // side (counting round the week), then the earliest from Monday. That order doesn't depend on the window, so a week
  // with fewer hard sessions (an easy week) uses the same days and nothing lands next to last week's hard day.
  const hardIs = w.sessions.map((s, i) => i).filter(i => i !== longI && isHardS(w.sessions[i])).slice(0, free.length);
  const combos = (from, k) => k === 0 ? [[]] : from.flatMap((x, j) => combos(from.slice(j + 1), k - 1).map(c => [x, ...c]));
  const sideBySide = c => { const wds = new Set(c.map(d => d.weekday)); return c.filter(d => wds.has((d.weekday + 1) % 7)).length; };
  const best = combos([...free].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)), hardIs.length).reduce((b, c) => (!b || sideBySide(c) < sideBySide(b) ? c : b), null) || [];
  hardIs.forEach((i, j) => { const d = best[j]; assign.set(i, d); free.splice(free.indexOf(d), 1); });
  w.sessions.forEach((s, i) => { if (assign.has(i) || !free.length) return; assign.set(i, free.shift()); });
  w.sessions.forEach((s, i) => { if (!assign.has(i)) assign.set(i, days[Math.min(6, i * 2)]); });
  if (moved) applyMoves(R.plan.moves, n, w.sessions, assign, days);
  const runDays = [];
  w.sessions.forEach((s, i) => { const d = assign.get(i), key = `${n}-${i}`; d.items.push({ kind: 'run', key, title: s.title, detail: s.detail, km: s.km || 0, band: s.band, type: s.type, target: s.target, warmup: s.warmup, blocks: s.blocks || null, mins: s.mins || 0, done: !!R.done?.[key] }); runDays.push(d); });
  // Strength: on lifting days if there is a programme, else after easy runs; never the day before a hard session.
  const hardNext = d => { const nx = days[days.indexOf(d) + 1]; return nx?.items.some(x => x.kind === 'run' && x.band !== 'easy'); };
  const lift = S.plan?.days || [], pool = [...days.filter(d => lift.includes(d.weekday)), ...runDays.filter(d => d.items.every(x => x.band === 'easy' || x.kind !== 'run')), ...days];
  const used = new Set();
  for (const d of pool) { if (used.size >= w.strength.perWeek) break; if (used.has(d.key) || hardNext(d)) continue; used.add(d.key); d.items.push({ kind: 'strength', key: `${n}-s${used.size}`, title: lift.includes(d.weekday) ? 'Runner strength (add to today\'s workout)' : 'Runner strength', detail: w.strength.items.map(x => `${x.name}: ${x.dose}`).join('. '), items: w.strength.items, done: !!R.done?.[`${n}-s${used.size}`] }); }
  // A key run and lifting on one day (build 2, 23 Dec 2026): say how far apart to keep them. See GAP_HOURS below.
  for (const d of days) { const key = d.items.find(x => x.kind === 'run' && (x.band !== 'easy' || x.type === 'long')); if (key && (lift.includes(d.weekday) || d.items.some(x => x.kind === 'strength'))) key.gap = GAP_NOTE; }
  const out = { week: n, of: pl.weeks.length, kind: w.kind, km: w.km, name: pl.name, template: pl.template, start: start.getTime(), days };
  // Checked against the runs actually logged (14 Dec 2026 5/5 work (training)): see logCheck below. Null with no runs logged.
  out.check = logCheck(S, out, { now });
  // Gym and running load together (js/trainload.js; 14 Dec 2026 5/5 work (training)): when this week is well above the
  // person's usual, an OFFER to hold the long run where it was. Only for the week being run; null when steady or not
  // known. It never raises anything: the suggestion is at or under this plan's own limit (logCheck's cap).
  out.load = n === weekNumber(R, pl, now) ? loadOffer(S, out, { now }) : null;
  return out;
}
/* ---------- Moving a run to another day of its own week (29 Dec 2026) ---------- */
// The runner's own moves are kept in S.run.plan.moves ({ '3-1': '2026-12-31' }), so they end with the plan and reach every
// screen through runningWeek. A move changes the day only: never the distance, the pace or the number of runs, and never
// the week. The layout rules above still hold for the moved run: one run a day, no hard or long run beside another, nothing
// the day after the long run, and run-walk days never in a row (First 5K's own rule).
/** Two long runs stay at least this many days apart across a week's end. The plan's own gap is 7 [J]. */
export const LONG_GAP = 5;
const isKey = s => s.type === 'long' || s.band !== 'easy';
/** Why run `s` cannot be on day number `at` beside the others ([{ s, at }]): 'same' | 'row' | 'hard' | 'long' | null. */
export function runClash(s, at, others) {
  for (const o of others) {
    const gap = o.at - at, near = Math.abs(gap) === 1;
    if (!gap) return 'same';
    if (near && (s.type === 'runwalk' || o.s.type === 'runwalk')) return 'row';
    if (near && isKey(s) && isKey(o.s)) return 'hard';
    if ((s.type === 'long' && gap === 1) || (o.s.type === 'long' && gap === -1)) return 'long';
    if (s.type === 'long' && o.s.type === 'long' && Math.abs(gap) < LONG_GAP) return 'long';
  }
  return null;
}
/** Lay saved moves over the week. When the plan has changed so that they no longer fit, the week goes back to its usual days. */
function applyMoves(moves, n, sessions, assign, days) {
  const mine = sessions.map((_, i) => [i, days.find(d => d.key === moves?.[`${n}-${i}`])]).filter(x => x[1]); if (!mine.length) return;
  const next = new Map(assign); for (const [i, d] of mine) next.set(i, d);
  const at = i => dayNo(next.get(i).at);
  if (mine.some(([i]) => runClash(sessions[i], at(i), sessions.map((s, j) => ({ s, at: at(j), j })).filter(o => o.j !== i)))) return;
  for (const [i, d] of mine) assign.set(i, d);
}
/**
 * The other days of its own week a run could go to. Only from today on, never for a run already done or one whose day has
 * passed (a missed run is not put back: js/run-realign.js).
 * @returns [{ key, at, weekday, why }] why: null when it fits, else the clash (see runClash)
 */
export function moveOptions(S, key, { now = Date.now() } = {}) {
  const R = S?.run, n = +String(key).split('-')[0]; if (!R?.plan || R.done?.[key] || !(n > 0)) return [];
  const pl = planFor(S), today = dkey(now); if (n > pl.weeks.length) return [];
  const wks = [n - 1, n, n + 1].filter(x => x >= 1 && x <= pl.weeks.length).map(x => runningWeek(S, x, { now }));
  const runs = wks.flatMap(w => w.days.flatMap(d => d.items.filter(x => x.kind === 'run').map(s => ({ s, at: dayNo(d.at), day: d.key }))));
  const me = runs.find(o => o.s.key === key); if (!me || me.day < today) return [];
  const others = runs.filter(o => o !== me), ranToday = (S.sessions || []).some(x => (x.kind === 'run' || x.runId) && !x.deleted && dkey(x.at) === today); // a run already in the log today, planned or not
  return wks.find(w => w.week === n).days.filter(d => d.key >= today && d.key !== me.day).map(d => ({ key: d.key, at: d.at, weekday: d.weekday, why: d.key === today && ranToday ? 'same' : runClash(me.s, dayNo(d.at), others) }));
}
/** Move a run. Checked again here; false when it does not fit. Back on its usual day, the move is forgotten. */
export function moveRun(S, key, toKey, { now = Date.now() } = {}) {
  const to = moveOptions(S, key, { now }).find(o => o.key === toKey); if (!to || to.why) return false;
  const usual = runningWeek(S, +String(key).split('-')[0], { now, moved: false }).days.find(d => d.items.some(x => x.key === key))?.key;
  const { [key]: _, ...rest } = S.run.plan.moves || {}, moves = usual === toKey ? rest : { ...rest, [key]: toKey };
  const { moves: __, ...plan0 } = S.run.plan;
  S.run.plan = Object.keys(moves).length ? { ...plan0, moves } : plan0;
  return true;
}
/** Running and heavy leg work on the same day: keep them at least this many hours apart. A meta-analysis of 43 studies
 *  found the loss of explosive strength from combining the two was clearer in the same session than when sessions were
 *  3 hours or more apart; maximal strength and muscle size were not reduced either way (Schumann et al. 2022, Sports Med,
 *  PMID 34757594). The hybrid week keeps its stricter 6 hours [J] (js/hybrid.js RULES.SAME_DAY_GAP_H). */
export const GAP_HOURS = 3;
export const GAP_NOTE = `You also lift today. Keep this run and heavy leg work ${GAP_HOURS} hours or more apart.`;
/** The running items on one calendar day (a timestamp), or []. */
export function runningDay(S, at, { now = Date.now() } = {}) {
  const R = S?.run; if (!R?.plan) return [];
  const pl = planFor(S), wk = planWeek(R, at);
  if (wk < 1 || wk > pl.weeks.length) return [];
  return runningWeek(S, wk, { now }).days.find(d => d.key === dkey(at))?.items || [];
}
/** Running items for every day between two timestamps, as { 'YYYY-MM-DD': items } (one plan build for the whole range). */
export function runningDays(S, fromAt, toAt) {
  const R = S?.run, out = {}; if (!R?.plan) return out;
  const pl = planFor(S), seen = new Set();
  for (let t = new Date(fromAt).setHours(12, 0, 0, 0); t <= toAt + 864e5; t += 864e5) {
    const wk = planWeek(R, t); if (wk < 1 || wk > pl.weeks.length || seen.has(wk)) continue; seen.add(wk);
    for (const d of runningWeek(S, wk).days) if (d.items.length) out[d.key] = d.items;
  }
  return out;
}

/* ---------- Re-checking paces and run lengths against logged runs (14 Dec 2026 5/5 work (training)) ---------- */
// Logged runs live in S.runs (recorded or imported: { id, at, distM, movingSec, rpe, hrAvg, best: { '5k': secs, … } })
// and S.run.log (ticked plan runs: { at, km }, no time). Paces are re-estimated only from runs with a distance and a
// time, with the same Daniels–Gilbert equations as the test. Rules (app defaults, not trial results):
//   - Up: any run (or the fastest 5 or 10 km inside one) of 3 km+ that fits a fitness number 3% or more above the
//     current one. A run that wasn't all-out can only understate fitness, so one run is enough. A jump over 20% is
//     treated as a GPS or entry error and ignored.
//   - Down: only from hard runs (effort 8/10 or more, or average heart rate 88%+ of the age estimate). Easy runs never
//     lower paces. Two hard runs in 3 weeks, both 5% or more below, are needed; the new number is the better of them.
//   - Offered, never applied by itself; at most once every 3 weeks (an offer, a "no" and a new test all count); the
//     offer names the run(s) it rests on.
const PACE_RULES = Object.freeze({ up: 1.03, down: 0.95, implausible: 1.2, minM: 3000, hardRpe: 8, hardHr: 0.88, every: 21, window: 42, downN: 2, downWindow: 21 });
export { PACE_RULES };
const DAYMS = 864e5;
const runDate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** Was this run clearly hard? true / false / null (no effort or heart rate recorded: unknown, so never used to lower). */
export function hardRun(r, { age = null } = {}) {
  const mx = maxHr(age), rpe = +r?.rpe, hr = +r?.hrAvg;
  if (rpe >= PACE_RULES.hardRpe) return true;
  if (mx && hr > 0 && hr >= PACE_RULES.hardHr * mx) return true;
  if (rpe > 0 || (mx && hr > 0)) return false;
  return null;
}
/** The pace evidence in one run: the whole run, and the fastest 5 and 10 km inside it. [{ what, distM, secs, vdot }] */
function efforts(r) {
  const out = [], secs = +r.movingSec || +r.secs || 0, distM = +r.distM || 0;
  if (distM >= PACE_RULES.minM && secs > 0) out.push({ what: 'the whole run', distM, secs, vdot: vdot(distM, secs) });
  for (const [id, m] of [['5k', 5000], ['10k', 10000]]) { const s = +r.best?.[id]; if (s > 0 && m < distM - 1) out.push({ what: `the fastest ${m / 1000} km in it`, distM: m, secs: s, vdot: vdot(m, s) }); }
  return out.filter(e => e.vdot > 0);
}
/**
 * "Update your paces?" from logged runs, or null.
 * @param S  app state: S.run.test.vdot (current paces), S.run.paceOfferAt (last offer or answer), S.runs, S.profile.age
 * @returns null or { dir: 'up'|'down', from, to, runs: [{ id, at, title, what, distM, secs, vdot, rpe, hrAvg }], easy: [old, new], threshold: [old, new], title, text }
 */
export function paceOffer(S, { now = Date.now() } = {}) {
  const R = S?.run, cur = +R?.test?.vdot; if (!(cur > 0)) return null;
  if (now - (+R.paceOfferAt || 0) < PACE_RULES.every * DAYMS || now - (+R.test.at || 0) < PACE_RULES.every * DAYMS) return null;
  const age = +S.profile?.age || null, since = Math.max(+R.test.at || 0, now - PACE_RULES.window * DAYMS);
  const runs = (S.runs || []).filter(r => r && !r.demo && r.at > since && r.at <= now);
  const ev = r => efforts(r).map(e => ({ id: r.id, at: r.at, title: r.title || 'Run', rpe: r.rpe ?? null, hrAvg: r.hrAvg ?? null, ...e }));
  const out = (dir, to, used) => {
    const P0 = paces(cur), P1 = paces(to), word = dir === 'up' ? 'faster' : 'slower';
    const lines = used.map(u => `${u.title} on ${runDate(u.at)}: ${u.what}, ${r1(u.distM / 1000)} km in ${fmtTime(u.secs)}${u.rpe ? `, effort ${u.rpe}/10` : ''}${u.hrAvg ? `, average heart rate ${Math.round(u.hrAvg)}` : ''}`);
    return { dir, from: cur, to, runs: used, easy: [P0.easy.text, P1.easy.text], threshold: [P0.threshold.text, P1.threshold.text], title: 'Update your paces?',
      text: `${dir === 'up' ? 'Your running has moved on' : 'Your last hard runs were slower than your paces expect'}: ${lines.join('; ')}. That fits a fitness number of ${to} (now ${cur}), so your paces would be ${word}: easy ${P1.easy.text} (now ${P0.easy.text}), threshold ${P1.threshold.text} (now ${P0.threshold.text}).${dir === 'down' ? ' Heat, a cold or a hilly route can slow a run too: if one of those explains it, keep your paces.' : ''} Nothing changes unless you tap Update.` };
  };
  // Up: the single best effort, if clearly better and believable.
  const ups = runs.flatMap(ev).filter(e => e.vdot >= cur * PACE_RULES.up && e.vdot <= cur * PACE_RULES.implausible).sort((a, b) => b.vdot - a.vdot);
  if (ups.length) return out('up', ups[0].vdot, [ups[0]]);
  // Down: hard runs only (easy or unknown-effort runs never lower paces), at least 2 in 3 weeks, every one of them slower.
  const hard = runs.filter(r => r.at > now - PACE_RULES.downWindow * DAYMS && hardRun(r, { age }) === true)
    .map(r => ev(r).find(e => e.what === 'the whole run')).filter(Boolean);
  if (hard.length >= PACE_RULES.downN && hard.every(e => e.vdot <= cur * PACE_RULES.down)) {
    const best = hard.reduce((a, b) => (b.vdot > a.vdot ? b : a));
    return out('down', best.vdot, [...hard].sort((a, b) => a.at - b.at));
  }
  return null;
}
/** The person tapped Update: new paces from the offer. The old test is kept (prev) so the change can be undone. */
export function acceptPaceOffer(R, offer, now = Date.now()) {
  const e = offer.runs.reduce((a, b) => (Math.abs(b.vdot - offer.to) < Math.abs(a.vdot - offer.to) ? b : a));
  return { ...R, test: { at: now, kind: null, distM: e.distM, secs: e.secs, vdot: offer.to, source: 'run', runId: e.id, prev: R.test ? { ...R.test, prev: undefined } : null }, paceOfferAt: now };
}
/** "Not now": no new offer for 3 weeks. */
export const declinePaceOffer = (R, now = Date.now()) => ({ ...R, paceOfferAt: now });

/** Longest run actually logged in the 30 days before `now` (S.runs distance, S.run.log km), or null with none. */
export function longestLogged(S, now = Date.now()) {
  const from = now - 30 * DAYMS, km = [...(S?.runs || []).filter(r => !r?.demo && r?.at > from && r.at <= now).map(r => (+r.distM || 0) / 1000),
    ...(S?.run?.log || []).filter(r => r?.at > from && r.at <= now).map(r => +r.km || 0)].filter(x => x > 0);
  return km.length ? r1(Math.max(...km)) : null;
}
/** js/trainload.js runOffer with this plan's own one-run limit passed in, so an offer can never exceed it. */
export function loadOffer(S, week, { now = Date.now() } = {}) {
  const longest = longestLogged(S, now) ?? (S?.run?.plan?.longestKm > 0 ? S.run.plan.longestKm : null);
  return runOffer(S, week, { now, cap: longest != null ? f1(longest * RULES.SESSION_CAP) : null });
}
/**
 * This week's planned runs checked against what was really run: a planned run more than 10% past the longest run
 * logged in the last 30 days (missed weeks, a break) gets a shorter suggestion. Nothing is logged: null (unknown, the
 * plan stands as built from what the person said at the start).
 * @returns null or { longest, cap, over: [{ key, title, km, suggestKm }], note }
 */
export function logCheck(S, week, { now = Date.now() } = {}) {
  const longest = longestLogged(S, now); if (longest == null || !week) return null;
  const cap = f1(longest * RULES.SESSION_CAP), over = [];
  for (const d of week.days || []) for (const it of d.items || []) if (it.kind === 'run' && !it.done && d.at + DAYMS > now && it.km > cap + 1e-9) over.push({ key: it.key, title: it.title, km: it.km, suggestKm: Math.max(1, cap) });
  return { longest, cap, over, note: over.length ? `Your longest run in the last 30 days is ${longest} km, so keep every run to about ${cap} km for now (no more than 10% past it): ${over.map(o => `${o.title} → ${o.suggestKm} km`).join('; ')}.` : null };
}
