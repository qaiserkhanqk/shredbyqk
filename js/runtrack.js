// Run tracking maths: GPS clean-up, auto-pause, km splits, best efforts, elevation and grade-adjusted pace, effort
// score, fitness and freshness, heart-rate and pace zones, matched runs on the same route, shoe mileage, weekly goals,
// trophies, monthly challenges and the year in review. Pure functions, unit tested on synthetic GPS traces
// (tests/runtrack.test.mjs). Rules marked [J] are coaching judgements for QK (docs/hybrid.md).
// A point: { t (ms), lat, lng, alt? (m), acc? (m), hr? (bpm) }. A saved run: { id, at, points, distM, movingSec, … }.

const R_EARTH = 6371008.8;
const rad = d => d * Math.PI / 180;
/** Distance in metres between two points (haversine). */
export function dist(a, b) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng), s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** A point `m` metres north and `e` metres east of `p` (for tests and privacy-zone offsets). */
const M_DEG = R_EARTH * Math.PI / 180;
export const offset = (p, n, e) => ({ ...p, lat: p.lat + n / M_DEG, lng: p.lng + e / (M_DEG * Math.cos(rad(p.lat))) });

export const TRACK = Object.freeze({
  MAX_ACC: 35,        // ignore fixes worse than 35 m [J]
  MAX_SPEED: 12.5,    // a jump faster than 12.5 m/s (45 km/h) is a GPS glitch for a runner
  PAUSE_SPEED: 0.5,   // slower than 0.5 m/s counts as stopped (auto-pause) [J]
  PAUSE_AFTER: 4,     // …once it has lasted 4 seconds [J]
  ELEV_STEP: 3,       // climbs smaller than 3 m are GPS noise
});

/** Drop poor fixes and glitches; keep time order. */
export function clean(points = []) {
  const out = [];
  for (const p of [...points].filter(p => p && isFinite(p.lat) && isFinite(p.lng) && isFinite(p.t)).sort((a, b) => a.t - b.t)) {
    if (p.acc != null && p.acc > TRACK.MAX_ACC) continue;
    const prev = out[out.length - 1];
    if (prev) { const dt = (p.t - prev.t) / 1000; if (dt <= 0) continue; if ((prev.seg || 0) === (p.seg || 0) && dist(prev, p) / dt > TRACK.MAX_SPEED) continue; }
    out.push(p);
  }
  return out;
}

/**
 * Walk the track once: moving distance and time with auto-pause, the cumulative series used by splits and best
 * efforts, and the pauses. A step that is slower than PAUSE_SPEED adds no moving time once the stop lasts PAUSE_AFTER s.
 */
export function analyse(raw) {
  const pts = clean(raw), cum = [{ d: 0, mt: 0, i: 0 }], pauses = [];
  let d = 0, mt = 0, still = 0, stillFrom = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dt = (b.t - a.t) / 1000, step = dist(a, b), v = step / dt;
    if ((a.seg || 0) !== (b.seg || 0)) { still = 0; cum.push({ d, mt, i }); continue; } // a manual pause: the gap is not part of the run
    if (v < TRACK.PAUSE_SPEED) {
      if (!still) stillFrom = a.t; still += dt;
      if (still < TRACK.PAUSE_AFTER) { mt += dt; d += step; }  // a short slow step still counts (traffic-light shuffle)
    } else {
      if (still >= TRACK.PAUSE_AFTER) pauses.push({ from: stillFrom, secs: Math.round(still) });
      still = 0; mt += dt; d += step;
    }
    cum.push({ d, mt, i });
  }
  if (still >= TRACK.PAUSE_AFTER) pauses.push({ from: stillFrom, secs: Math.round(still) });
  const elapsed = pts.length > 1 ? (pts[pts.length - 1].t - pts[0].t) / 1000 : 0;
  return { points: pts, cum, distM: d, movingSec: mt, elapsedSec: elapsed, pauses };
}

/** Value of the moving time at a given distance, interpolated between fixes. */
function timeAt(cum, target) {
  let lo = 0, hi = cum.length - 1; if (!(target <= cum[hi].d)) return null;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m].d < target) lo = m; else hi = m; }
  const a = cum[lo], b = cum[hi], f = b.d > a.d ? (target - a.d) / (b.d - a.d) : 0;
  return a.mt + f * (b.mt - a.mt);
}

/** Elevation gain and loss with a 3 m dead band, so GPS jitter does not add up to a mountain. */
export function elevation(points) {
  const alts = points.map(p => p.alt).filter(a => isFinite(a)); if (alts.length < 2) return null;
  let gain = 0, loss = 0, ref = alts[0];
  for (const a of alts) { if (a - ref >= TRACK.ELEV_STEP) { gain += a - ref; ref = a; } else if (ref - a >= TRACK.ELEV_STEP) { loss += ref - a; ref = a; } }
  return { gain: Math.round(gain), loss: Math.round(loss), min: Math.round(Math.min(...alts)), max: Math.round(Math.max(...alts)) };
}

/**
 * Energy cost of running on a slope (J/kg/m), Minetti et al. 2002 (J Appl Physiol 93:1039), grade as a fraction,
 * kept to ±45% where the equation was measured. Grade-adjusted pace = the flat pace with the same cost.
 */
export const costOfRunning = g => { const i = Math.max(-0.45, Math.min(0.45, g)); return 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6; };
/** Grade-adjusted moving time: each step's time scaled by its cost against the flat (only when altitude is present). */
export function gradeAdjusted(a) {
  const P = a.points; if (!P.some(p => isFinite(p.alt))) return null;
  let adj = 0, mt = 0;
  for (let k = 1; k < a.cum.length; k++) {
    const i = a.cum[k].i, p0 = P[a.cum[k - 1].i], p1 = P[i], dmt = a.cum[k].mt - a.cum[k - 1].mt, dd = a.cum[k].d - a.cum[k - 1].d; if (!(dmt > 0)) continue;
    const g = dd > 1 && isFinite(p0.alt) && isFinite(p1.alt) ? (p1.alt - p0.alt) / dd : 0;
    adj += dmt * costOfRunning(0) / costOfRunning(g); mt += dmt;
  }
  return mt ? { movingSec: adj, paceMinKm: a.distM > 0 ? adj / 60 / (a.distM / 1000) : null } : null;
}

/** Km splits: moving time per km, pace, elevation change, and the last part-km. */
export function splits(a, every = 1000) {
  const out = [], n = Math.floor(a.distM / every);
  let prevT = 0;
  const altAt = m => { const k = a.cum.findIndex(c => c.d >= m); const p = a.points[a.cum[k < 0 ? a.cum.length - 1 : k].i]; return p?.alt; };
  for (let k = 1; k <= n; k++) { const t = timeAt(a.cum, k * every); out.push({ n: k, m: every, secs: t - prevT, pace: (t - prevT) / 60 / (every / 1000), elev: isFinite(altAt(k * every)) && isFinite(altAt((k - 1) * every)) ? Math.round(altAt(k * every) - altAt((k - 1) * every)) : null }); prevT = t; }
  const rest = a.distM - n * every;
  if (rest >= 50) out.push({ n: n + 1, m: Math.round(rest), secs: a.movingSec - prevT, pace: (a.movingSec - prevT) / 60 / (rest / 1000), partial: true, elev: null });
  return out;
}

export const EFFORTS = Object.freeze([
  { id: '1k', m: 1000, name: '1 km' }, { id: '5k', m: 5000, name: '5 km' }, { id: '10k', m: 10000, name: '10 km' },
  { id: 'half', m: 21097.5, name: 'Half marathon' }, { id: 'marathon', m: 42195, name: 'Marathon' },
]);
/** Fastest moving time over each standard distance anywhere inside the run (two pointers, interpolated). */
export function bestEfforts(a) {
  const out = {}, C = a.cum;
  for (const e of EFFORTS) {
    if (a.distM < e.m) continue; let best = Infinity;
    for (let k = 0; k < C.length; k++) { const t2 = timeAt(C, C[k].d + e.m); if (t2 == null) break; best = Math.min(best, t2 - C[k].mt); }
    // also windows that end exactly on a fix
    for (let k = 0; k < C.length; k++) { if (C[k].d < e.m) continue; const t1 = timeAt(C, C[k].d - e.m); if (t1 != null) best = Math.min(best, C[k].mt - t1); }
    if (isFinite(best)) out[e.id] = Math.round(best);
  }
  return out;
}
/** Personal records: for each distance, this run's place among all runs (1 = best), only when it is in the top 3. */
export function recordsFor(run, runs) {
  const out = [];
  for (const e of EFFORTS) {
    const t = run.best?.[e.id]; if (!(t > 0)) continue;
    const all = runs.filter(r => r.id !== run.id && r.best?.[e.id] > 0 && r.at <= run.at).map(r => r.best[e.id]);
    const place = 1 + all.filter(x => x < t).length;
    if (place <= 3) out.push({ id: e.id, name: e.name, secs: t, place, first: !all.length });
  }
  return out;
}

/* ---------- Effort score, fitness and freshness ---------- */
/**
 * Effort score for one session. With heart rate: Banister TRIMP (minutes × heart-rate reserve × weighting). Without:
 * session RPE × minutes (Foster 2001). Two different scales, so the run keeps which one it used. Not a medical measure.
 */
export function effortScore({ minutes, rpe = null, hrAvg = null, hrRest = null, hrMax = null, sex = null }) {
  if (!(minutes > 0)) return null;
  if (hrAvg > 0 && hrMax > hrRest && hrRest > 0) {
    const x = Math.max(0, Math.min(1, (hrAvg - hrRest) / (hrMax - hrRest))), k = sex === 'female' ? [0.86, 1.67] : [0.64, 1.92];
    return { score: Math.round(minutes * x * k[0] * Math.exp(k[1] * x)), from: 'heart rate' };
  }
  if (rpe > 0) return { score: Math.round(minutes * Math.min(10, rpe)), from: 'effort rating' };
  return null;
}
/**
 * Fitness (42-day average load), fatigue (7-day average) and form (fitness − fatigue), as exponentially weighted
 * averages of daily effort scores. An estimate of training load, not of health or injury risk. [J]
 * @param daily  { 'YYYY-MM-DD': load }
 */
export function fitnessFreshness(daily, { days = 90, end = Date.now() } = {}) {
  const out = []; let ctl = 0, atl = 0; const kc = 1 - Math.exp(-1 / 42), ka = 1 - Math.exp(-1 / 7);
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(end - i * 864e5).toISOString().slice(0, 10), load = daily[day] || 0;
    ctl += (load - ctl) * kc; atl += (load - atl) * ka;
    out.push({ day, load, fitness: Math.round(ctl * 10) / 10, fatigue: Math.round(atl * 10) / 10, form: Math.round((ctl - atl) * 10) / 10 });
  }
  return out;
}
/** Plain words for the latest point. "Patterns", never predictions. */
export function formWords(p) {
  if (!p || p.fitness < 1) return 'Log a few sessions and this chart fills in.';
  const r = p.fatigue / Math.max(1, p.fitness);
  if (r > 1.5) return 'Recent load is well above your usual. Many people feel tired in weeks like this; an easier day or two often helps.';
  if (r < 0.7) return 'Recent load is below your usual: you are fresher than normal.';
  return 'Recent load is in line with your usual.';
}

/* ---------- Zones ---------- */
/** Heart-rate zones as % of maximum heart rate [J]: 50–60, 60–70, 70–80, 80–90, 90–100. */
export const hrZones = maxHr => [0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map(f => Math.round(f * maxHr)).reduce((z, v, i, a) => (i ? [...z, { z: i, lo: a[i - 1], hi: v }] : z), []);
/** Time (s) in each zone. `value(point)` picks heart rate or pace; zones are [{ z, lo, hi }]. */
export function timeInZones(a, zones, value) {
  const t = zones.map(() => 0);
  for (let k = 1; k < a.cum.length; k++) {
    const dmt = a.cum[k].mt - a.cum[k - 1].mt; if (!(dmt > 0)) continue;
    const v = value(a.points[a.cum[k].i], a.points[a.cum[k - 1].i], a.cum[k], a.cum[k - 1]); if (!isFinite(v)) continue;
    const zi = zones.findIndex(z => v >= z.lo && v < z.hi); const j = zi >= 0 ? zi : v >= zones[zones.length - 1].hi ? zones.length - 1 : v < zones[0].lo ? 0 : -1; if (j >= 0) t[j] += dmt;
  }
  return t.map(Math.round);
}
/** Pace zones (min/km, slow→fast) from the running.js pace bands: { easy, marathon, threshold, interval, strides }. */
export function paceZones(P) {
  if (!P) return null;
  const order = ['easy', 'marathon', 'threshold', 'interval', 'strides'];
  return order.map((k, i) => ({ z: i + 1, name: P[k].name, slowest: P[k].slow, fastest: P[k].fast }));
}
/** Moving time in each pace zone; a pace falls in the band whose range is nearest to it. */
export function timeInPaceZones(a, PZ) {
  if (!PZ) return null; const t = PZ.map(() => 0);
  for (let k = 1; k < a.cum.length; k++) {
    const dmt = a.cum[k].mt - a.cum[k - 1].mt, dd = a.cum[k].d - a.cum[k - 1].d; if (!(dmt > 0 && dd > 0)) continue;
    const pace = dmt / 60 / (dd / 1000);
    let best = 0, bd = Infinity; PZ.forEach((z, i) => { const dd2 = pace > z.slowest ? pace - z.slowest : pace < z.fastest ? z.fastest - pace : 0; if (dd2 < bd) { bd = dd2; best = i; } });
    t[best] += dmt;
  }
  return t.map(Math.round);
}

/* ---------- Same route ---------- */
/** Points every `step` metres along a track (for route matching and drawing). */
export function resample(points, step = 25) {
  if (points.length < 2) return points.slice();
  const out = [points[0]]; let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], seg = dist(a, b); let pos = step - carry;
    while (pos <= seg) { const f = pos / seg; out.push({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, t: a.t + (b.t - a.t) * f, alt: isFinite(a.alt) && isFinite(b.alt) ? a.alt + (b.alt - a.alt) * f : undefined }); pos += step; }
    carry = (carry + seg) % step;
  }
  return out;
}
const nearest = (p, pts) => pts.reduce((m, q) => Math.min(m, dist(p, q)), Infinity);
/** Two runs on the same route: start and finish within 150 m, distance within 7%, and 85% of each one's points within 40 m of the other. [J] */
export function sameRoute(a, b, { tol = 40 } = {}) {
  if (!a?.points?.length || !b?.points?.length) return false;
  if (Math.abs(a.distM - b.distM) / Math.max(a.distM, b.distM) > 0.07) return false;
  if (dist(a.points[0], b.points[0]) > 150 || dist(a.points.at(-1), b.points.at(-1)) > 150) return false;
  const ra = resample(a.points, 50), rb = resample(b.points, 50);
  const share = (x, y) => x.filter(p => nearest(p, y) <= tol).length / x.length;
  return share(ra, rb) >= 0.85 && share(rb, ra) >= 0.85;
}
/** Earlier runs on the same route, fastest first, with how this run compares. */
export function matchedRuns(run, runs) {
  const m = runs.filter(r => r.id !== run.id && sameRoute(run, r)).sort((x, y) => x.movingSec - y.movingSec);
  return { runs: m, rank: 1 + m.filter(r => r.movingSec < run.movingSec).length, of: m.length + 1, best: m[0] || null };
}

/* ---------- Shoes, weekly goals, trophies, challenges, year in review ---------- */
/** Shoe mileage. Many runners replace shoes somewhere around 500–800 km; it is a rough guide, not a rule. [J] */
export function gearMileage(gear = [], runs = []) {
  return gear.map(g => { const km = (g.startKm || 0) + runs.filter(r => r.gearId === g.id).reduce((a, r) => a + r.distM / 1000, 0);
    return { ...g, km: Math.round(km * 10) / 10, note: km >= 700 ? 'Over 700 km: check the cushioning and the tread.' : km >= 500 ? 'Past 500 km: keep an eye on how they feel.' : '' }; });
}
const weekStart = (now = Date.now()) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
/** Progress to a weekly goal: { km } or { mins } or { runs }. */
export function weeklyProgress(goal, runs, now = Date.now()) {
  const from = weekStart(now), wk = runs.filter(r => r.at >= from && r.at <= now);
  const have = { km: wk.reduce((a, r) => a + r.distM / 1000, 0), mins: wk.reduce((a, r) => a + r.movingSec / 60, 0), runs: wk.length };
  const kind = goal?.km ? 'km' : goal?.mins ? 'mins' : 'runs', target = goal?.[kind] || 3;
  return { kind, target, have: Math.round(have[kind] * 10) / 10, pct: Math.min(100, Math.round(have[kind] / target * 100)), done: have[kind] >= target };
}
/** Monthly challenges: one distance and one time challenge each month, badge when done. [J] targets */
export function monthChallenges(runs, now = Date.now()) {
  const d = new Date(now), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, month = d.toLocaleString('en-GB', { month: 'long' });
  const mine = runs.filter(r => new Date(r.at).toISOString().slice(0, 7) === key);
  const km = mine.reduce((a, r) => a + r.distM / 1000, 0), mins = mine.reduce((a, r) => a + r.movingSec / 60, 0);
  return [
    { id: `${key}-km`, month: key, name: `${month} 50 km`, kind: 'km', target: 50, have: Math.round(km * 10) / 10, done: km >= 50, badge: '🏅' },
    { id: `${key}-time`, month: key, name: `${month}: 10 hours on your feet`, kind: 'mins', target: 600, have: Math.round(mins), done: mins >= 600, badge: '⏱️' },
    { id: `${key}-days`, month: key, name: `${month}: run on 12 days`, kind: 'days', target: 12, have: new Set(mine.map(r => new Date(r.at).toISOString().slice(0, 10))).size, done: new Set(mine.map(r => new Date(r.at).toISOString().slice(0, 10))).size >= 12, badge: '📅' },
  ];
}
/** The year in one card. */
export function yearInReview(runs, year = new Date().getFullYear()) {
  const yr = runs.filter(r => new Date(r.at).getFullYear() === year); if (!yr.length) return null;
  const km = yr.reduce((a, r) => a + r.distM / 1000, 0), byMonth = Array.from({ length: 12 }, (_, m) => yr.filter(r => new Date(r.at).getMonth() === m).reduce((a, r) => a + r.distM / 1000, 0));
  const longest = yr.reduce((m, r) => (r.distM > m.distM ? r : m), yr[0]), days = new Set(yr.map(r => new Date(r.at).toISOString().slice(0, 10))).size;
  const best = {}; for (const e of EFFORTS) { const t = yr.map(r => r.best?.[e.id]).filter(x => x > 0); if (t.length) best[e.id] = Math.min(...t); }
  return { year, runs: yr.length, km: Math.round(km), hours: Math.round(yr.reduce((a, r) => a + r.movingSec, 0) / 360) / 10, days, longestKm: Math.round(longest.distM / 100) / 10,
    topMonth: byMonth.indexOf(Math.max(...byMonth)), byMonth: byMonth.map(x => Math.round(x)), climbM: yr.reduce((a, r) => a + (r.elev?.gain || 0), 0), best };
}
/** Trophies for a run: records (1st/2nd/3rd) and milestones. */
export function trophies(run, runs) {
  const t = recordsFor(run, runs).map(r => ({ icon: r.place === 1 ? '🥇' : r.place === 2 ? '🥈' : '🥉', text: r.first ? `First ${r.name} effort` : `${r.place === 1 ? 'Best' : r.place === 2 ? '2nd best' : '3rd best'} ${r.name}` }));
  const prev = runs.filter(r => r.at < run.at), longest = Math.max(0, ...prev.map(r => r.distM));
  if (prev.length && run.distM > longest) t.push({ icon: '📏', text: 'Your longest run so far' });
  const total = (prev.reduce((a, r) => a + r.distM, 0) + run.distM) / 1000, before = prev.reduce((a, r) => a + r.distM, 0) / 1000;
  for (const m of [100, 250, 500, 1000, 2000]) if (before < m && total >= m) t.push({ icon: '🎯', text: `${m} km in total` });
  return t;
}

/* ---------- Formatting ---------- */
export const fmtDur = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
export const fmtPace = minKm => { if (!(minKm > 0) || !isFinite(minKm)) return '–'; let m = Math.floor(minKm), s = Math.round((minKm - m) * 60); if (s === 60) { m++; s = 0; } return `${m}:${String(s).padStart(2, '0')}`; };

/**
 * Live recorder (used by the record screen; pure so tests can feed synthetic fixes). Incremental, so a 3-hour run
 * costs the same per fix as a 3-minute one. push(point) → { distM, movingSec, paused, newKm, pace (min/km, last ~400 m), split }
 */
export function recorder() {
  const pts = [], cum = [{ d: 0, mt: 0 }]; let d = 0, mt = 0, still = 0, lastKm = 0, kmStart = 0;
  return {
    points: pts,
    /** resume: true for the first fix after a manual pause, so the gap is neither distance nor moving time. */
    push(p, { resume = false } = {}) {
      const prev = resume ? null : pts[pts.length - 1];
      if (p.acc != null && p.acc > TRACK.MAX_ACC) return this.state(false, null);
      if (prev) { const dt = (p.t - prev.t) / 1000; if (dt <= 0 || dist(prev, p) / dt > TRACK.MAX_SPEED) return this.state(still >= TRACK.PAUSE_AFTER, null); }
      pts.push(p); let paused = false;
      if (prev) {
        const dt = (p.t - prev.t) / 1000, step = dist(prev, p);
        if (step / dt < TRACK.PAUSE_SPEED) { still += dt; if (still < TRACK.PAUSE_AFTER) { mt += dt; d += step; } else paused = true; } else { still = 0; mt += dt; d += step; }
        cum.push({ d, mt });
      } else if (pts.length > 1) cum.push({ d, mt });
      const km = Math.floor(d / 1000); let split = null;
      if (km > lastKm) { const secs = mt - kmStart; split = { n: km, secs, pace: secs / 60 }; kmStart = mt; lastKm = km; }
      return this.state(paused, split);
    },
    state(paused, split) {
      let k = cum.length - 1; while (k > 0 && cum[k].d > d - 400) k--;
      const pace = d - cum[k].d > 50 ? (mt - cum[k].mt) / 60 / ((d - cum[k].d) / 1000) : null;
      return { distM: d, movingSec: mt, elapsedSec: pts.length > 1 ? (pts[pts.length - 1].t - pts[0].t) / 1000 : 0, paused, newKm: split ? split.n : null, split, pace };
    },
  };
}
/** Everything the summary needs, from the raw fixes. */
export function summarise(raw, { rpe = null, hrRest = null, hrMax = null, sex = null } = {}) {
  const a = analyse(raw), hr = a.points.map(p => p.hr).filter(x => x > 0), hrAvg = hr.length ? Math.round(hr.reduce((x, y) => x + y, 0) / hr.length) : null;
  const g = gradeAdjusted(a);
  return { distM: Math.round(a.distM), movingSec: Math.round(a.movingSec), elapsedSec: Math.round(a.elapsedSec), pauses: a.pauses, splits: splits(a), best: bestEfforts(a), elev: elevation(a.points),
    gapPace: g?.paceMinKm || null, pace: a.distM > 0 ? a.movingSec / 60 / (a.distM / 1000) : null, hrAvg, hrMax: hr.length ? Math.max(...hr) : null,
    effort: effortScore({ minutes: a.movingSec / 60, rpe, hrAvg, hrRest, hrMax, sex }), points: a.points, _a: a };
}
