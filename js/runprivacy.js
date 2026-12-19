// Run privacy: privacy zones (shaded, not cut), what a shared run may contain, under-18s, and heatmaps.
// Pure, unit tested (tests/runtrack.test.mjs). Design and evidence: docs/hybrid.md, "Privacy".
//
// Why it is built this way. In 2018 a public fitness heatmap showed military bases; in 2022 researchers recovered the
// home location behind up to 85% of "endpoint" privacy zones from many activities (Dhondt et al., ACM CCS 2022). So:
//   • runs are private by default; sharing is per run, and a shared run shows NO map unless the person turns it on;
//   • each zone gets ONE random offset and ONE random fade margin, made once and stored: never re-randomised per run,
//     because averaging many runs would reveal the centre;
//   • on shared views the zone is a soft circle around the offset centre (1.4 × radius, so the true zone is inside it),
//     and the shared route stops at the circle edge plus the fade margin: no exact point, and no line end, inside;
//   • the owner sees the full route with the circle drawn lightly on top;
//   • under-18s cannot share location at all; their runs are never in the community heatmap;
//   • the community heatmap is opt-in, built only from already-trimmed shared runs, and a tile shows only when 3 or
//     more different people have run through it. No individual tracks are ever returned.
import { dist, offset } from './runtrack.js';

export const ZONE = Object.freeze({ DEFAULT_M: 500, MIN_M: 200, MAX_M: 1000, SHOW_FACTOR: 1.4, MAX_OFFSET: 0.4, FADE_MIN: 50, FADE_MAX: 150 });
export const HEAT = Object.freeze({ CELL_DEG: 0.0004, MIN_USERS: 3 });
const clampR = r => Math.max(ZONE.MIN_M, Math.min(ZONE.MAX_M, Math.round(+r || ZONE.DEFAULT_M)));

/** A new zone. The offset (as a fraction of the radius, so it survives a radius change) and fade margin are fixed now. */
export function makeZone(at, { radiusM = ZONE.DEFAULT_M, label = 'Home', rng = Math.random } = {}) {
  const ang = rng() * 2 * Math.PI, frac = (0.15 + rng() * (ZONE.MAX_OFFSET - 0.15));
  return { id: `z${Math.floor(rng() * 1e9).toString(36)}`, label, lat: at.lat, lng: at.lng, radiusM: clampR(radiusM),
    off: { n: Math.cos(ang) * frac, e: Math.sin(ang) * frac }, fadeM: Math.round(ZONE.FADE_MIN + rng() * (ZONE.FADE_MAX - ZONE.FADE_MIN)) };
}
/** Change the radius only; the stored offset and fade margin stay the same. */
export const resizeZone = (z, r) => ({ ...z, radiusM: clampR(r) });
/** The circle drawn on screen: offset centre, 1.4 × radius (always contains the true zone). */
export function shownCircle(z) { const c = offset({ lat: z.lat, lng: z.lng }, z.off.n * z.radiusM, z.off.e * z.radiusM); return { lat: c.lat, lng: c.lng, r: z.radiusM * ZONE.SHOW_FACTOR }; }
/** Distance from a point to the edge where sharing stops (negative = inside the hidden area). */
const outside = (p, z) => { const c = shownCircle(z); return dist(p, c) - (c.r + z.fadeM); };

/** Can this person share location at all? Adults only; an unknown age counts as not yet. */
export const canShareLocation = profile => +profile?.age >= 18;

/**
 * What a shared run contains. Stats always; a map only when `map` is on and the person is an adult.
 * @returns { stats, map: null | { pieces: [[{lat,lng}]], fades: [{ piece, end: 'start'|'end' }], circles: [{lat,lng,r}] } }
 */
export function sharedRun(run, zones = [], { map = false, profile = null } = {}) {
  const stats = { distM: run.distM, movingSec: run.movingSec, splits: (run.splits || []).map(s => ({ n: s.n, secs: Math.round(s.secs) })), elevGain: run.elev?.gain ?? null, at: run.at, title: run.title || 'Run' };
  if (!map || !canShareLocation(profile) || !run.points?.length) return { stats, map: null };
  const pieces = [], fades = []; let cur = [];
  for (const p of run.points) {
    const hidden = zones.some(z => outside(p, z) < 0);
    if (hidden) { if (cur.length) { pieces.push(cur); fades.push({ piece: pieces.length - 1, end: 'end' }); cur = []; } continue; }
    if (!cur.length && p !== run.points[0]) fades.push({ piece: pieces.length, end: 'start' });
    cur.push({ lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5 });
  }
  if (cur.length) pieces.push(cur);
  const keep = pieces.map((pc, i) => [pc, i]).filter(([pc]) => pc.length >= 2), idx = new Map(keep.map(([, i], k) => [i, k]));
  return { stats, map: { pieces: keep.map(([pc]) => pc), fades: fades.filter(f => idx.has(f.piece)).map(f => ({ ...f, piece: idx.get(f.piece) })), circles: zones.map(shownCircle) } };
}
/** A zone at the start of the first run, so privacy is on before anything could ever be shared. */
export function autoZone(S, run, rng = Math.random) {
  const P = (S.runPrivacy ||= { zones: [], shareMap: false, heatOptIn: false });
  if (P.zones.length || P.autoDone || !run?.points?.length) return null;
  const z = makeZone(run.points[0], { label: 'Start of your first run', rng }); P.zones.push(z); P.autoDone = true; return z;
}

/* ---------- Heatmaps ---------- */
const cell = p => `${Math.floor(p.lat / HEAT.CELL_DEG)}:${Math.floor(p.lng / HEAT.CELL_DEG)}`;
export const cellCentre = key => { const [a, b] = key.split(':').map(Number); return { lat: (a + 0.5) * HEAT.CELL_DEG, lng: (b + 0.5) * HEAT.CELL_DEG }; };
/** Personal heatmap: for each small square, how many of your runs passed through it. */
export function personalHeat(runs) {
  const tiles = new Map();
  for (const r of runs) { const seen = new Set((r.points || []).map(cell)); for (const k of seen) tiles.set(k, (tiles.get(k) || 0) + 1); }
  return tiles;
}
/** The same, with every square inside a zone's hidden area removed (for the share image). */
export function shareableHeat(tiles, zones = []) {
  const out = new Map(); for (const [k, n] of tiles) { const c = cellCentre(k); if (!zones.some(z => outside(c, z) < 0)) out.set(k, n); } return out;
}
/**
 * Community heatmap (server does the same in SQL, supabase/migrations/…_hybrid_runs.sql). Input: shared runs as
 * { user, adult, optIn, pieces } where pieces are ALREADY privacy-trimmed. Output: squares run by ≥ 3 different people,
 * with a count of people only.
 */
export function communityHeat(shared, minUsers = HEAT.MIN_USERS) {
  const users = new Map();
  for (const s of shared) { if (!s.adult || !s.optIn) continue; for (const pc of s.pieces || []) for (const p of pc) { const k = cell(p); if (!users.has(k)) users.set(k, new Set()); users.get(k).add(s.user); } }
  const out = new Map(); for (const [k, u] of users) if (u.size >= minUsers) out.set(k, u.size); return out;
}
