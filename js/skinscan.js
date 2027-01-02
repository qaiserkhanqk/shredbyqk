// Guided face scan (QK final brief §5, 19 Dec 2026). Pure functions, no DOM; the screen is js/skincheck-ui.js and the
// pixel maths per frame is js/skincheck.js. Tested by tests/skinscan.test.mjs.
//
// A scan is several looks at the face, not one photo:
//   1. Every look is checked for one thing at a time (frameQuality): face found, distance, centred, pose, movement,
//      sharpness, exposure, glare, side light. The first failing check is the one instruction shown.
//   2. A look that repeats the previous video frame (same picture, decoder repeat) is not counted (isRepeat).
//   3. At least FACE_SCAN.frames usable looks are scored and combined (aggregate): each zone's reading is the median of
//      the looks; a reading that jumps between looks is withheld for that zone; too few steady zones, the light
//      changing, or something covering the face gives ONE reason and Retake, and no numbers at all.
//   4. Only a good outcome can become a saved record (canSave, toCheck), and only after the person chooses Save.
//
// Every threshold below is an engineering setting chosen on synthetic images [J]. None has been checked against a
// dermatologist or an instrument; they decide whether a scan is steady enough to show, not what the skin is like.
import { poseCheck, lightStats, lightCheck, similarLight, faceFrame, ZONES, SIGNS, pictureGrain, unreadSigns, signsFor, GRAIN_TEXT } from './skincheck.js';
import { thumb, motion } from './scalp.js';
import { scoreOf, isHeld } from './skinheld.js';

export const FACE_SCAN = Object.freeze({
  frames: 3,        // usable looks combined per scan
  minGapMs: 250,    // kept looks at least this far apart
  dupMax: 0.1,      // mean grey difference (0–255) on a 64×64 grid of raw pixels under which a look repeats the last video frame
  stillMax: 6,      // mean grey difference between consecutive looks above which the face or phone is moving
  sharpMin: 1,      // mean |Laplacian| (grey levels) in the cheek patches below which there is no fine detail (blur, smeared lens)
  glareMax: 0.04,   // share of face pixels clipped to white above which there is glare (the whole face over L* 95 is "too bright")
  zonesMin: 5,      // of 7 zones need enough skin pixels in every look; fewer means hair, a hand or glasses cover the face
  spreadMax: 25,    // a reading that differs by more than one 25-point band between looks is withheld for that zone
  zonesShownMin: 3, // fewer steady zones than this: no result
  showMin: 25,      // a zone reading at or above this is mentioned (the same 25 as the "Some" level in skincheck.js)
  timeoutMs: 60000, // a scan screen left open this long stops the camera and clears every frame
});
export const FACE_SCAN_NOTES = Object.freeze([
  'frames: three looks is the brief\'s minimum; more would make the scan slower without a measured gain [J]',
  'minGapMs: 250 ms keeps the looks from being one moment caught three times [J]',
  'dupMax: 0.1 of 255 is far below sensor noise between two real frames, so only a repeated (byte-identical) frame falls under it [J]',
  'stillMax: 6 of 255, the same value as the scalp scanner\'s stillness check (js/scalp.js CUT.stillMax) [J]',
  'sharpMin: 1 grey level, set on 154 real faces and checked on 53 more (31 Dec 2026): none of the 207 is refused as it is; blurred by 4 pixels, 92 in 100 are. The old 0.6 was the level of rounding noise and refused nobody. Photos, not phone video: check on a phone [J]',
  'glareMax: 4% clipped, the same as the existing "too bright" rule in js/skincheck.js lightCheck [J]',
  'zonesMin: 5 of 7 zones, so one zone lost to hair is tolerated but a covered half-face is not [J]',
  'spreadMax: 25 points, one display band (Low / Some / Medium / High) [J]',
  'zonesShownMin: 3 zones, below which a "result" would describe too little of the face to be useful [J]',
  'showMin: 25, the existing "Some" level [J]',
  'timeoutMs: 60 s, long enough to frame the face, short enough that a forgotten camera stops [J]',
]);

const REASON = Object.freeze({
  noface: 'Fit your face in the oval.',
  far: 'Come a little closer.',
  close: 'Move the phone a little further away.',
  centre: 'Centre your face in the oval.',
  tilt: 'Keep your head level.',
  turn: 'Look straight at the camera.',
  pitch: 'Keep your chin level.',
  motion: 'Hold still.',
  blur: 'Hold the phone steady and wipe the lens.',
  dark: 'Too dark. Face a window or a soft light.',
  bright: 'Too bright. Move out of direct light.',
  glare: 'Glare on your face. Turn slightly away from the light.',
  coloured: 'The light is coloured. Use daylight or a white light.',
  mixed: 'Two kinds of light on your face. Use only one.',
  uneven: 'Light is coming from one side. Turn to face the light.',
  covered: 'Part of your face is covered. Take off glasses or a mask, and move hair and hands away.',
  few: 'Not enough clear frames. Hold still and try again.',
  lightChanged: 'The light changed during the scan. Stay in one spot and try again.',
  unstable: 'Too little steady detail. Face a window, hold still and try again.',
  grain: GRAIN_TEXT.retake, // 25 Dec 2026 (Digital Twin brief, requirement 16): camera grain reads as texture and dots
});
const reason = id => ({ id, text: REASON[id] });

/** Mean |4-neighbour Laplacian| of grey inside both cheek patches (face frame u,v), in grey levels. */
export function cheekDetail(img, lm) {
  const { data, width: w, height: h } = img, F = faceFrame(lm, w, h);
  let s = 0, n = 0;
  for (const [u0, u1] of [[0.02, 0.26], [0.74, 0.98]]) {
    const pts = [F.to(u0, 0.5), F.to(u1, 0.5), F.to(u0, 0.78), F.to(u1, 0.78)];
    const x0 = Math.max(1, Math.floor(Math.min(...pts.map(p => p.x)))), x1 = Math.min(w - 2, Math.ceil(Math.max(...pts.map(p => p.x))));
    const y0 = Math.max(1, Math.floor(Math.min(...pts.map(p => p.y)))), y1 = Math.min(h - 2, Math.ceil(Math.max(...pts.map(p => p.y))));
    const g = (x, y) => { const i = (y * w + x) * 4; return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; };
    const step = Math.max(1, Math.round((x1 - x0) / 60));
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) { s += Math.abs(4 * g(x, y) - g(x - 1, y) - g(x + 1, y) - g(x, y - 1) - g(x, y + 1)); n++; }
  }
  return n ? s / n : 0;
}

/** Raw grey values on a 64×64 grid, not averaged, so sensor noise keeps two real frames apart and only a repeated frame
 *  (byte-for-byte the same picture) matches. */
export function signature(data, w, h, n = 64) {
  const out = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = Math.min(w - 1, Math.floor((i + 0.5) * w / n)), y = Math.min(h - 1, Math.floor((j + 0.5) * h / n)), k = (y * w + x) * 4; out[j * n + i] = (data[k] * 299 + data[k + 1] * 587 + data[k + 2] * 114) / 1000; }
  return out;
}

/**
 * One look. img: { data, width, height } RGBA; lm: 478 normalised landmarks or null; prev: the last look's { thumb }.
 * sharp: false skips the sharpness check (live guidance on a small preview frame, where fine detail is lost anyway).
 * Order: face, distance, centre, pose, movement, exposure, glare, side light, sharpness (a dark frame has no detail
 * either, so "too dark" is the more useful instruction).
 * Returns { ok, reason: { id, text } | null, thumb (30×40 averaged, for movement), sig (for repeats), light }.
 */
export function frameQuality({ lm, img, prev = null, sharp = true }) {
  const t = thumb(img.data, img.width, img.height), sig = signature(img.data, img.width, img.height);
  let st = null;
  const out = r => ({ ok: !r, reason: r, thumb: t, sig, light: st });
  const pose = poseCheck(lm, img.width, img.height);
  if (!pose.ok) return out(reason(pose.issues[0].id in REASON ? pose.issues[0].id : 'noface'));
  if (prev?.thumb && motion(prev.thumb, t) > FACE_SCAN.stillMax) return out(reason('motion'));
  st = lightStats(img, lm);
  if (!st) return out(reason('noface'));
  const L = lightCheck(st);
  if (!L.ok) {
    const id = L.issues[0].id;
    if (id === 'bright' && st.L <= 95 && st.clipped > FACE_SCAN.glareMax) return out(reason('glare'));
    return out(reason(id in REASON ? id : 'dark'));
  }
  if (sharp && cheekDetail(img, lm) < FACE_SCAN.sharpMin) return out(reason('blur'));
  return out(null);
}

/** The same picture as the last look (a repeated video frame). a, b: signature() arrays. */
export const isRepeat = (a, b) => !!a && !!b && motion(a, b) < FACE_SCAN.dupMax;

const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const seen = zones => Object.values(zones || {}).filter(z => z?.scores).length;

/**
 * Combines scored looks [{ at, sig, light, zones, polygons }] into one result.
 * Good: { ok: true, zones, withheld: [{ zone, sign }], light, polygons, frame (index shown), count }.
 * Poor: { ok: false, reason: { id, text } } and nothing else: no zones, no scores, no counts.
 */
export function aggregate(looks = []) {
  const kept = [];
  for (const f of looks || []) {
    const p = kept[kept.length - 1];
    if (p && (isRepeat(p.sig, f.sig) || f.at - p.at < FACE_SCAN.minGapMs)) continue;
    kept.push(f);
  }
  if (kept.length < FACE_SCAN.frames) return { ok: false, reason: reason('few') };
  if (kept.some(f => seen(f.zones) < FACE_SCAN.zonesMin)) return { ok: false, reason: reason('covered') };
  // Grain (js/skincheck.js GRAIN): three looks at the same grainy picture agree with each other, so the spread check
  // below cannot catch it. One heavily grainy look refuses the scan: nothing to show, save, compare or act on.
  if (kept.some(f => pictureGrain(f.zones).level === 'heavy')) return { ok: false, reason: reason('grain') };
  const mid = Math.floor(kept.length / 2), ref = kept[mid];
  if (kept.some(f => !similarLight(f.light, ref.light))) return { ok: false, reason: reason('lightChanged') };
  const zones = {}, withheld = [];
  for (const { id } of ZONES) {
    const rows = kept.map(f => f.zones?.[id]);
    if (rows.some(z => !z?.scores)) continue;
    const scores = {}, counts = {}, unread = [];
    for (const s of SIGNS) {
      // Not read in any look (grain, or too dark: 31 Dec 2026, each keeps its own reason): withheld with its reason, and marked on the zone so no later step reads the gap
      // as "nothing there".
      if (rows.some(r => r.unread?.includes(s.id))) { withheld.push({ zone: id, sign: s.id, why: rows.some(r => r.dim?.includes(s.id)) ? 'dim' : 'grain' }); unread.push(s.id); continue; }
      const vs = rows.map(r => r.scores[s.id]);
      if (vs.some(v => v == null)) continue;
      if (!vs.every(Number.isFinite) || Math.max(...vs) - Math.min(...vs) > FACE_SCAN.spreadMax) { withheld.push({ zone: id, sign: s.id }); continue; }
      scores[s.id] = Math.round(median(vs));
      if (s.counted) { const ns = rows.map(r => r.counts?.[s.id]); if (ns.every(Number.isFinite)) counts[s.id] = Math.round(median(ns)); }
    }
    const gs = rows.map(r => r.grain).filter(Number.isFinite);
    if (Object.keys(scores).length) zones[id] = { scores, counts, ...(gs.length ? { grain: Math.max(...gs) } : {}), ...(unread.length ? { unread } : {}) };
  }
  if (Object.keys(zones).length < FACE_SCAN.zonesShownMin) return { ok: false, reason: reason('unstable') };
  return { ok: true, zones, withheld, light: ref.light, polygons: ref.polygons, frame: mid, count: kept.length };
}

/** Said before the scan and kept on the camera screen: the skin check cannot tell a mask, glasses or a hand from skin, so it
 *  asks (31 Dec 2026; made-up covered faces all got a full result). */
export const CLEAR_FACE = 'No hat, glasses or mask. Hair and hands off your face.';

/** Only a good outcome may be saved, trended or used for suggestions. */
export const canSave = o => !!o && o.ok === true && !!o.zones;

/** The record kept after the person chooses Save: numbers only. Throws on a poor outcome (no path to save one). */
export function toCheck(o, { id, at, provider = 'on-device', source = 'camera' }) {
  if (!canSave(o)) throw new Error('poor scan: nothing to save');
  return { id, at, source, provider, frames: o.count, light: o.light, lightOk: true, quality: 'ok',
    zones: Object.fromEntries(Object.entries(o.zones).map(([k, z]) => [k, { scores: z.scores, counts: z.counts, ...(Number.isFinite(z.grain) ? { grain: z.grain } : {}), ...(z.unread?.length ? { unread: [...z.unread] } : {}) }])),
    withheld: o.withheld.map(w => ({ ...w })) };
}

/** Saved checks that may be shown, compared, trended or used for suggestions (never a failed-quality legacy check). */
export const usableChecks = (checks = []) => (checks || []).filter(c => c && c.zones && c.lightOk !== false && c.quality !== 'poor').sort((a, b) => a.at - b.at);
/** Monday to Sunday of the week `now` is in: [{ at (noon), day, today, later, id }]. id: the last saved scan that day, or null. */
export function weekDots(checks, now) {
  const d = new Date(now), mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7, 12), same = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  return Array.from({ length: 7 }, (_, i) => { const at = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i, 12).getTime(), c = usableChecks(checks).filter(x => same(x.at, at)).pop();
    return { at, day: 'MTWTFSS'[i], today: same(at, now), later: at > now && !same(at, now), id: c ? c.id : null }; });
}
/** The last usable check before `cur` taken in similar light (a fair, same-view comparison), or null. */
export function comparableBefore(checks, cur) {
  if (!cur) return null;
  return usableChecks(checks).filter(c => c.at < cur.at).reverse().find(c => similarLight(c.light, cur.light)) || null;
}

/* ---------- What a zone shows: one observation, its limit, one safe next step ---------- */
const where = id => (ZONES.find(z => z.id === id)?.label || id).replace(/ \(left of photo\)/, ' on the left of the picture').replace(/ \(right of photo\)/, ' on the right of the picture').toLowerCase();
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const OBS = {
  shine: (z, w) => `Visible shine on the ${w}.`,
  redness: (z, w) => `The ${w} looks redder than the rest of your face in this light.`,
  tone: (z, w) => `Uneven colour is visible on the ${w}.`,
  texture: (z, w) => `Fine surface detail shows on the ${w} at this angle.`,
  spots: (z, w) => `Darker patches are visible on the ${w}.`,
  breakouts: (z, w) => `${plural(z.counts?.breakouts ?? 0, 'small red spot')} visible on the ${w}.`,
  pores: (z, w) => `${plural(z.counts?.pores ?? 0, 'small dark dot')} visible on the ${w}.`,
  underEye: () => 'It looks darker under the eye than on the cheek.',
};
export const LIMITS = Object.freeze({
  shine: 'A camera sees light reflecting off the surface. It cannot measure oil or hydration.',
  redness: 'A camera sees colour in this light. It cannot tell why an area looks red.',
  tone: 'A camera sees colour on the surface. It cannot see below it or say what a patch is.',
  texture: 'Angle and light change this a lot. A camera cannot measure pores or lines.',
  spots: 'A camera cannot tell what a darker patch is.',
  breakouts: 'A camera cannot tell what a red spot is.',
  pores: 'A camera cannot tell what a dark dot is.',
  underEye: 'Light and shadow change this a lot. A camera cannot tell why.',
});
const NEXT = {
  shine: 'To compare, scan again at the same time of day in the same spot.',
  redness: 'Compare with a scan in the same light. If it is sore, spreading or lasts more than two weeks, see a pharmacist or doctor.',
  tone: 'Wear sunscreen daily and compare in the same light in a month.',
  texture: 'Compare only with scans taken in the same spot and light.',
  spots: 'Wear sunscreen daily and compare in a month. Show a doctor any patch that changes shape, colour or size.',
  breakouts: 'Leave them alone and look again in a week. See a pharmacist or doctor if they hurt, spread or keep coming back.',
  pores: 'Compare in the same light next month.',
  underEye: 'Compare in the same spot and light.',
};
export const SCAN_LIMIT = 'What a camera sees on the surface, in this light. It cannot measure oil, hydration or inflammation, and it cannot say what a spot is.';

/** One zone's note. z: { scores, counts } from a good outcome, or null when the zone was withheld or not seen. */
export function zoneNote(id, z) {
  if (!z?.scores) return { observation: 'This area changed between frames or was covered, so nothing is shown for it.', limit: 'Only areas that stayed steady across the frames are shown.', next: 'Retake facing a window and hold still.' };
  const top = SIGNS.filter(s => scoreOf(z, s.id) != null && z.scores[s.id] >= FACE_SCAN.showMin && (!s.counted || (z.counts?.[s.id] ?? 0) > 0)).sort((a, b) => z.scores[b.id] - z.scores[a.id])[0];
  if (!top && z.unread?.length) return { observation: GRAIN_TEXT.zone, limit: SCAN_LIMIT, next: 'Retake in brighter, even light.' };
  if (!top) return { observation: `Nothing stood out on the ${where(id)} in this scan.`, limit: SCAN_LIMIT, next: 'Scan again in the same spot and light to compare.' };
  return { sign: top.id, observation: OBS[top.id](z, where(id)), limit: LIMITS[top.id], next: NEXT[top.id] };
}

/** Up to three short lines for the whole face: the most visible signs and where. */
export function resultLines(zones) {
  const best = {};
  for (const [id, z] of Object.entries(zones || {})) for (const s of SIGNS) {
    const v = scoreOf(z, s.id); if (v == null || v < FACE_SCAN.showMin || (s.counted && !(z.counts?.[s.id] > 0))) continue;
    if (!best[s.id] || v > best[s.id].v) best[s.id] = { v, id };
  }
  const top = SIGNS.filter(s => best[s.id]).sort((a, b) => best[b.id].v - best[a.id].v).slice(0, 3);
  const note = unreadSigns(zones).length ? [GRAIN_TEXT.fine] : [];
  if (!top.length) { const h = heading(zones); return [h === NOTHING ? `${NOTHING} in this scan.` : `${h}.`, ...note]; }
  return [...top.map(s => `${s.label}: most on the ${where(best[s.id].id)}.`), ...note];
}

/* ---------- The 2-3 areas to work on (27 Dec 2026, live scanner) ---------- */
/** The live views, in the order they are shown. Pores, small dark dots, red-spot counts and fine lines are left out on
 *  purpose: a phone picture does not read them the same on every skin (docs/skin-scanner/). */
export const VIEWS = Object.freeze([
  { id: 'redness', label: 'Redness' }, { id: 'spots', label: 'Spots' }, { id: 'shine', label: 'Shine' }, { id: 'texture', label: 'Texture' },
].filter(v => !isHeld(v.id)));
const GROUPS = Object.freeze([['forehead', 'Forehead', ['forehead']], ['cheeks', 'Cheeks', ['cheekL', 'cheekR']], ['nose', 'Nose', ['nose']], ['chin', 'Chin', ['chin']], ['eyes', 'Under eyes', ['underEyeL', 'underEyeR']]].map(([id, label, zones]) => Object.freeze({ id, label, zones: Object.freeze(zones) })));
export const groupById = id => GROUPS.find(g => g.id === id) || null;
/** The strongest reading of one sign in one part of the face, or null when it was not read there. */
export function groupValue(zones, group, sign) {
  const v = (groupById(group)?.zones || []).map(z => scoreOf(zones?.[z], sign)).filter(Number.isFinite); return v.length ? Math.max(...v) : null;
}
/** Plain word for a reading: the same 25-point bands as before. */
export const howMuch = v => (v >= 75 ? 'A lot' : v >= 50 ? 'Some' : 'A little');
/**
 * Up to three areas: for each sign, the part of the face where it shows most, if it shows at all (showMin). Strongest first.
 * Returns [{ sign, name, group, where, value, word }]. An empty list means nothing stood out, not that skin is "clear".
 */
export function workAreas(zones, max = 3) {
  const out = [];
  for (const { id, label } of VIEWS) {
    let best = null;
    for (const G of GROUPS) { const v = groupValue(zones, G.id, id); if (v != null && v >= FACE_SCAN.showMin && (!best || v > best.value)) best = { sign: id, name: label, group: G.id, where: G.label, value: v, word: howMuch(v) }; }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.value - a.value).slice(0, max);
}
const NOTHING = 'Nothing stood out', listed = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
/** The result's heading. "Nothing stood out" only when every view was read in every part of the face that was seen: a
 *  reading that is missing (dim light, a deep skin tone, grain, looks that disagreed) is unknown, not clear (1 Jan 2027). */
export function heading(zones) {
  if (workAreas(zones).length) return 'Areas to work on';
  const rows = Object.entries(zones || {}).filter(([, z]) => z?.scores), miss = VIEWS.filter(v => !rows.length || rows.some(([id, z]) => signsFor(id).includes(v.id) && !Number.isFinite(z.scores[v.id])));
  if (!miss.length) return NOTHING;
  const names = listed(miss.map(v => v.label.toLowerCase())), none = unreadViews(zones);
  return `${names[0].toUpperCase()}${names.slice(1)} could not be read${miss.every(v => none.includes(v)) ? '' : ' everywhere'}`;
}
/** A scan in one line, from the same findings as the result pages, so the Skin page and History never say something else. */
export const shortLine = zones => workAreas(zones).map(a => `${a.name}, ${a.where.toLowerCase()}`).join(' · ') || resultLines(zones)[0];
/** Views that could not be read anywhere on this scan (too little light, or grain). */
export const unreadViews = zones => VIEWS.filter(v => !Object.values(zones || {}).some(z => Number.isFinite(z?.scores?.[v.id])));

/* A scan the member has not saved can still make today's routine. Its numbers (never the picture) stay in memory for this
 * person until the app closes, they sign out, or they discard it. Keyed to the state object, so it can never reach the
 * next person on the phone. */
let held = null;
export const holdScan = (owner, check) => { held = owner && check ? { owner, uid: owner.ownerUid ?? null, check } : null; };
export const heldScan = owner => (held && held.owner === owner && held.uid === (owner.ownerUid ?? null) && Date.now() - held.check.at < 12 * 3600e3 ? held.check : null);
