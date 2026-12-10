// Segments and routes. Pure, unit tested (tests/runtrack.test.mjs).
//   • A segment is a stretch of one of your saved runs. Later runs that pass along it are matched by the path (every
//     sample point of the segment must lie within the tolerance of the run, start and finish in order, distance close)
//     and timed, then ranked against your own efforts.
//   • "Home Ground": the person with the most efforts on a segment in the last 90 days. On the phone it counts your own
//     efforts; across people it comes from the coach/club server when that is switched on (flag-off by default).
//   • Route builder: tap points on the map; the route is the straight lines between them (no road snapping, so no map
//     service is needed). Suggestions come from your own most-run routes (your personal heatmap).
import { dist, resample, sameRoute } from './runtrack.js';

export const SEG = Object.freeze({ TOL_M: 30, STEP_M: 20, MIN_M: 200, LEN_RANGE: [0.85, 1.25], HOME_DAYS: 90 });

/** Make a segment from points i0..i1 of a saved run. */
export function makeSegment(run, i0, i1, name = 'My segment', id = `s${Date.now().toString(36)}`) {
  const pts = run.points.slice(Math.min(i0, i1), Math.max(i0, i1) + 1); if (pts.length < 2) return null;
  const rs = resample(pts, SEG.STEP_M); let d = 0; for (let i = 1; i < pts.length; i++) d += dist(pts[i - 1], pts[i]);
  if (d < SEG.MIN_M) return null;
  return { id, name, distM: Math.round(d), pts: rs.map(p => ({ lat: p.lat, lng: p.lng })), start: { lat: pts[0].lat, lng: pts[0].lng }, end: { lat: pts.at(-1).lat, lng: pts.at(-1).lng }, fromRun: run.id, at: Date.now() };
}
const minTo = (p, arr, i0, i1) => { let m = Infinity; for (let i = i0; i <= i1; i++) m = Math.min(m, dist(p, arr[i])); return m; };
/**
 * Find the segment inside a run. Returns the fastest match { secs, i0, i1 } or null.
 * The run's points are densified to 10 m first so sparse GPS still matches.
 */
export function matchSegment(seg, points, tol = SEG.TOL_M) {
  if (!seg?.pts?.length || !points?.length) return null;
  const P = resample(points, 10); let best = null;
  for (let i = 0; i < P.length; i++) {
    if (dist(P[i], seg.start) > tol) continue;
    if (i > 0 && dist(P[i - 1], seg.start) <= tol && dist(P[i - 1], seg.start) < dist(P[i], seg.start)) continue; // start at the closest point of an approach
    let d = 0;
    for (let j = i + 1; j < P.length; j++) {
      d += dist(P[j - 1], P[j]); if (d > seg.distM * SEG.LEN_RANGE[1]) break;
      if (d < seg.distM * SEG.LEN_RANGE[0] || dist(P[j], seg.end) > tol) continue;
      if (j + 1 < P.length && dist(P[j + 1], seg.end) < dist(P[j], seg.end)) continue; // finish at the closest point
      const ok = seg.pts.every((q, k) => k % 2 || minTo(q, P, i, j) <= tol);
      if (ok) { const secs = (P[j].t - P[i].t) / 1000; if (secs > 0 && (!best || secs < best.secs)) best = { secs: Math.round(secs), i0: i, i1: j }; }
      break;
    }
  }
  return best;
}
/** Your efforts on a segment, fastest first, with a rank. */
export function effortsOn(seg, runs) {
  return runs.map(r => { const m = matchSegment(seg, r.points || []); return m ? { runId: r.id, at: r.at, secs: m.secs } : null; }).filter(Boolean)
    .sort((a, b) => a.secs - b.secs).map((e, i) => ({ ...e, rank: i + 1 }));
}
/** Home Ground (most efforts in 90 days). `others` = [{ user, count }] from the server, when on. */
export function homeGround(efforts, { now = Date.now(), others = [] } = {}) {
  const mine = efforts.filter(e => now - e.at <= SEG.HOME_DAYS * 864e5).length, top = Math.max(0, ...others.map(o => o.count));
  return { mine, holder: mine > 0 && mine >= top, leaderCount: Math.max(mine, top), text: mine ? `${mine} effort${mine === 1 ? '' : 's'} in the last 90 days${mine >= top ? ': Home Ground is yours' : `; the most is ${top}`}.` : 'No efforts in the last 90 days.' };
}

/* ---------- Route builder ---------- */
export function routeDistance(wps = []) { let d = 0; for (let i = 1; i < wps.length; i++) d += dist(wps[i - 1], wps[i]); return Math.round(d); }
/** Your most-run routes that start within `nearM` of a point: one per route, most-run first. */
export function suggestRoutes(runs, from, { nearM = 1000, km = null } = {}) {
  const groups = [];
  for (const r of runs.filter(x => x.points?.length > 1)) {
    if (from && dist(r.points[0], from) > nearM) continue;
    const g = groups.find(g => sameRoute(g.run, r)); if (g) { g.count++; continue; } groups.push({ run: r, count: 1 });
  }
  return groups.filter(g => !km || Math.abs(g.run.distM / 1000 - km) <= Math.max(1, km * 0.2)).sort((a, b) => b.count - a.count).slice(0, 5)
    .map(g => ({ runId: g.run.id, count: g.count, distM: g.run.distM, wps: resample(g.run.points, 200).map(p => ({ lat: p.lat, lng: p.lng })) }));
}
