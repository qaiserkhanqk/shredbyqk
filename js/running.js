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
// Pure, unit tested (tests/running.test.mjs).

const r1 = v => Math.round(v * 10) / 10;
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
  easy: { frac: [0.59, 0.74], name: 'Easy', feel: 'You can speak in full sentences. Effort about 3 out of 10.' },
  marathon: { frac: [0.75, 0.84], name: 'Steady', feel: 'Comfortable but purposeful. A sentence at a time.' },
  threshold: { frac: [0.83, 0.88], name: 'Threshold', feel: 'The pace you could hold for about 30 minutes flat out. A few words at a time.' },
  interval: { frac: [0.95, 1.0], name: 'Interval', feel: 'Hard. One or two words. You should finish each rep able to do one more.' },
  strides: { frac: [1.05, 1.1], name: 'Strides', feel: 'Fast and relaxed for 15–20 seconds, not a sprint.' },
});
/** Each band as [slowest, fastest] in minutes per km, plus a text like "6:03–7:13 /km". */
export function paces(v) {
  if (!(v > 0)) return null;
  return Object.fromEntries(Object.entries(BANDS).map(([k, b]) => { const slow = paceAt(v, b.frac[0]), fast = paceAt(v, b.frac[1]); return [k, { slow, fast, text: `${fmtPace(fast)}–${fmtPace(slow)} /km`, name: b.name, feel: b.feel }]; }));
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
/** Who gets the gentler version: an injury in the last year, BMI of 30 or more, or 45+ and new to running. */
export function slowerTrack({ injuredLastYear = false, bmi = null, age = null, novice = false } = {}) {
  const why = [];
  if (injuredLastYear) why.push('you had a running injury in the last year');
  if (bmi >= 30) why.push('your joints carry more load at your current weight');
  if (age >= 45 && novice) why.push('you are new to running');
  return { on: why.length > 0, why };
}

/* ---------- Plans ---------- */
export const TEMPLATES = Object.freeze({
  first5k: { name: 'First 5K (run-walk)', weeks: 9, slowWeeks: 12, days: [3], startKm: 0 },
  base: { name: 'Base building', weeks: 8, days: [3, 4, 5], startKm: 12 },
  k5: { name: '5K: get faster', weeks: 8, days: [3, 4, 5], startKm: 15, taperWeeks: 1, longMax: 12 },
  k10: { name: '10K', weeks: 10, days: [3, 4, 5], startKm: 18, taperWeeks: 2, longMax: 16 },
  half: { name: 'Half marathon', weeks: 12, days: [3, 4, 5], startKm: 22, taperWeeks: 2, longMax: 21 },
  marathon: { name: 'Marathon', weeks: 16, days: [4, 5, 3], startKm: 32, taperWeeks: 3, longMax: 32 },
});
// Run-walk: [run minutes, walk minutes, repeats] per week; a single number is a continuous run in minutes.
const RUN_WALK = [[1, 1.5, 8], [1.5, 2, 6], [2, 2, 6], [3, 2, 5], [5, 2.5, 4], [8, 3, 3], [12, 2, 2], 25, 30];

function first5k({ slower = false, bmi = null } = {}) {
  const steps = [...RUN_WALK]; const seq = slower ? [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 7, 8] : steps.map((_, i) => i);
  const weeks = seq.map((idx, n) => {
    const s = steps[idx], cont = typeof s === 'number', runMin = cont ? s : s[0] * s[2];
    const text = cont ? `Run ${s} minutes without stopping, at a pace you can talk at.` : `${s[2]} times: run ${s[0]} min, walk ${s[1]} min.`;
    return { n: n + 1, sessions: [0, 1, 2].map(d => ({ type: 'runwalk', title: cont ? `${s} min run` : 'Run-walk', mins: Math.round((cont ? s : (s[0] + s[1]) * s[2]) + 10), runMin, band: 'easy', detail: `Walk briskly for 5 minutes first. ${text} Walk 5 minutes to finish.` })), runMin: runMin * 3 };
  });
  const notes = ['Three days a week, never two days in a row.', 'If the last session of a week felt harder than "I can talk", repeat that week. There is no prize for rushing.', 'Pain that changes how you run, or is still there the next day: stop and see a physio or doctor.'];
  if (bmi >= 30) notes.unshift('Week 1 keeps your running under 3 km in total. That start had fewer injuries in heavier new runners.');
  return { template: 'first5k', name: TEMPLATES.first5k.name, days: 3, weeks, notes, slower };
}

/**
 * Build a plan.
 * @param id       a key of TEMPLATES
 * @param o        { days, vdot, weeklyKm (what they run now), longest30Km, slower, bmi }
 * @returns { name, days, weeks: [{ n, km, kind: 'build'|'easy week'|'taper', sessions: [{ type, title, km, band, detail }] }], notes }
 */
export function plan(id, o = {}) {
  const T = TEMPLATES[id]; if (!T) return null;
  if (id === 'first5k') return first5k(o);
  const days = T.days.includes(o.days) ? o.days : T.days[0], P = o.vdot ? paces(o.vdot) : null, slower = !!o.slower;
  const nWeeks = slower ? T.weeks + 2 : T.weeks, taper = T.taperWeeks || 0, step = slower ? 0.05 : RULES.WEEK_STEP;
  let weekly = Math.max(8, Math.min(o.weeklyKm > 0 ? o.weeklyKm : T.startKm * 0.8, T.startKm * 1.6)), longest = o.longest30Km > 0 ? o.longest30Km : Math.max(3, weekly * 0.3), build = weekly;
  const pace = k => (P ? `${P[k].text}. ${BANDS[k].feel}` : BANDS[k].feel), weeks = [];
  for (let n = 1; n <= nWeeks; n++) {
    const inTaper = taper && n > nWeeks - taper, deload = !inTaper && n % RULES.DELOAD_EVERY === 0;
    if (n > 1 && !deload && !inTaper && (n - 1) % RULES.DELOAD_EVERY !== 0) build *= 1 + step;       // the week after an easy week returns to the level before it
    const k = inTaper ? [0.6, 0.5, 0.42].slice(3 - taper)[n - (nWeeks - taper) - 1] : deload ? 1 - RULES.DELOAD_CUT : 1;
    weekly = build * k;
    // Long run: about a third of the week, never more than 10% over the longest run of the last 30 days.
    const capLong = longest * RULES.SESSION_CAP, wantLong = Math.min(T.longMax || 99, weekly * (days === 3 ? 0.4 : 0.33));
    const long = r1(Math.max(3, Math.min(wantLong, capLong))); if (!deload && !inTaper) longest = Math.max(longest, long);
    const hardDays = id === 'base' ? 0 : days === 3 || id === 'marathon' ? 1 : 2, sessions = [];
    const hardBudget = Math.max(4, weekly * (days === 3 ? 0.3 : 0.25)); // a hard session is at most about a quarter to a third of the week
    const mkHard = kind => {
      const i = Math.min(n, nWeeks - taper), cut = inTaper ? Math.max(0.45, k) : deload ? 0.7 : 1, ip = P ? P.interval.fast : 5, tp = P ? P.threshold.fast : 5.5, workKm = Math.max(1.5, hardBudget - 3.5);
      const reps4 = Math.max(2, Math.min(6, 3 + Math.floor(i / 3), Math.floor(workKm / (4 / ip)))), tMin = Math.max(8, Math.min(id === 'half' || id === 'marathon' ? 35 : 25, 12 + i * 2, Math.floor(workKm * tp)));
      if (kind === 'interval') return { type: 'interval', title: `${Math.max(2, Math.round(reps4 * cut))} × 4 min hard`, km: r1(2 + Math.max(2, Math.round(reps4 * cut)) * 4 / (P ? P.interval.fast : 5) + 1.5), band: 'interval', detail: `Easy 10 min first. Then ${Math.max(2, Math.round(reps4 * cut))} × 4 minutes at ${pace('interval')} Jog 3 minutes between. Easy 10 min to finish.` };
      if (kind === 'mp') { const mk = Math.max(3, Math.round(Math.min(12, 5 + i * 0.6, hardBudget - 3) * (inTaper ? k + 0.15 : 1))); return { type: 'steady', title: `${mk} km steady`, km: r1(mk + 3), work: mk, band: 'marathon', detail: `Easy 2 km, then ${mk} km at ${pace('marathon')} Easy 1 km to finish.` }; }
      return { type: 'threshold', title: `${inTaper ? Math.round(tMin * cut) : tMin} min threshold`, km: r1(2 + (tMin * cut) / (P ? P.threshold.fast : 5.5) + 1.5), band: 'threshold', detail: `Easy 10 min first. Then ${inTaper ? Math.round(tMin * cut) : tMin} minutes at ${pace('threshold')} Break it into 2 or 3 blocks with 2 minutes easy between if you need to. Easy 10 min to finish.` };
    };
    if (hardDays === 1) sessions.push(mkHard(id === 'marathon' ? (n % 2 ? 'threshold' : 'mp') : n % 2 ? 'interval' : 'threshold'));
    if (hardDays === 2) { sessions.push(mkHard(id === 'marathon' ? 'mp' : 'interval')); sessions.push(mkHard('threshold')); }
    // An easy week keeps one short hard session. So does the taper of a small plan (under 25 km a week): two hard
    // sessions with their warm-ups would leave the last week almost as long as the peak.
    if (deload || (inTaper && build < 25)) sessions.splice(1);
    const hardKm = sessions.reduce((a, s) => a + s.km, 0), easyRuns = Math.max(1, days - 1 - sessions.length), easyKm = Math.max(inTaper || deload ? 2 : 3, r1((weekly - long - hardKm) / easyRuns));
    for (let e = 0; e < easyRuns; e++) sessions.push({ type: 'easy', title: `${easyKm} km easy${id === 'base' && e === 0 ? ' + strides' : ''}`, km: easyKm, band: 'easy', detail: `${easyKm} km at ${pace('easy')}${id === 'base' && e === 0 ? ' Finish with 4–6 strides: 15–20 seconds fast and relaxed, full recovery between.' : ''}` });
    sessions.push({ type: 'long', title: `${long} km long run`, km: long, band: 'easy', detail: `${long} km at ${pace('easy')} Slow enough to talk the whole way.${id === 'marathon' && n > 6 && !inTaper && !deload ? ' Run the last 3–5 km at your steady pace if you feel good.' : ''}` });
    // Order: hard days never back to back; long run last.
    const order = []; const hard = sessions.filter(s => ['interval', 'threshold', 'steady'].includes(s.type)), easy = sessions.filter(s => s.type === 'easy'), lr = sessions.find(s => s.type === 'long');
    while (hard.length || easy.length) { if (hard.length) order.push(hard.shift()); if (easy.length) order.push(easy.shift()); }
    order.push(lr);
    weeks.push({ n, kind: inTaper ? 'taper' : deload ? 'easy week' : 'build', km: r1(order.reduce((a, s) => a + s.km, 0)), sessions: order });
  }
  const notes = ['Easy means easy: most of your running should feel like you could chat.', `No run is more than 10% longer than your longest run of the last 30 days${sessionCap(o.longest30Km) ? ` (for you now: ${sessionCap(o.longest30Km)} km)` : ''}.`,
    'Lift twice a week: heavy legs and a few jumps, at least 3 hours away from a run.', 'Pain that changes how you run, or is still there the next day: stop and see a physio or doctor.'];
  if (id === 'marathon' && (days === 3 || weeks.every(w => w.km < 40))) notes.unshift('Under 40 km a week, or a longest run under 25 km, goes with slower marathons. Add a fourth day if you can.');
  if (slower) notes.unshift('This is the gentler version: two extra weeks and smaller weekly steps.');
  if (!P) notes.unshift('Do a test run first (a 2 km or 5 km time trial) and your paces will appear here.');
  return { template: id, name: T.name, days, weeks, notes, slower, paces: P };
}
/** Share of the plan's running that is easy, by distance (a check on the 75–85% rule). */
export function easyShare(pl) { let easy = 0, all = 0; for (const w of pl.weeks) for (const s of w.sessions) { all += s.km || 0; if (s.band === 'easy') easy += s.km || 0; else easy += Math.min(s.km, s.km - (s.work ?? Math.max(0, s.km - 3.5))); } return all ? easy / all : 1; }

/* ---------- Conditioning for field, court and combat athletes ---------- */
/** Maximal aerobic speed (m/s) from a 2,000 m time trial. */
export const masFrom2k = secs => (secs > 0 ? Math.round(2000 / secs * 100) / 100 : null);
const SPORT_GROUP = { football: 'field', hockey: 'field', basketball: 'field', cricket: 'cricket', tennis: 'racket', padel: 'racket', squash: 'racket', volleyball: 'racket', mma: 'combat', bjj: 'combat', boxing: 'boxing', running: 'field', swimming: 'field' };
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
