// Scalp scanner (prototype, flag `scalpScanner` in js/proto-flags.js, OFF by default). Guided photos of the scalp in
// five standard views, the same way each time, so a person can follow their own hair and scalp over months.
// What it is NOT: it never names a condition, never grades hair loss, and its two numbers are photo estimates for the
// person's own tracking, compared only with their own earlier photos of the same view. Red-flag answers go to the
// existing doctor lines (js/hair.js DOCTOR_LINES). Light helpers are shared with skin and hair (js/skin.js).
// Evidence and every cut-off, with its mark ([R] research, [C] convention, [J] our judgement):
// docs/research/scalp-scanner-evidence-2026-12-17.md. Pure (no DOM); tested by tests/scalp.test.mjs.
import { photoLight, exposureIssue, lightDiffers } from './skin.js';
import { DOCTOR_LINES } from './hair.js';

const DAY = 864e5;

export const SRC = Object.freeze({
  views: 'Olsen 2012, standard photos of the crown, mid scalp, front and temple hairlines (PMID 22325459, doi:10.1016/j.jaad.2011.10.027)',
  methods: 'Dhurat and Saraogi 2009, review of hair assessment methods incl. standard photos (doi:10.4103/0974-7753.58553)',
  coverage: 'Nie and Hou 2019, share of a fixed area covered by hair, measured on standard photos (PMID 30592306, doi:10.1111/ijd.14324)',
  parting: 'Harries 2016, clinicians\' consensus that the midline parting is the place to watch (PMID 26676524, doi:10.1111/jdv.13455)',
  imaging: 'Rubin 2023, review of hair imaging: standard views, same framing each time (PMID 37611291, doi:10.12788/cutis.0834)',
  sharp: 'Pech-Pacheco 2000, variance of the Laplacian as a focus measure (doi:10.1109/ICPR.2000.903548)',
  otsu: 'Otsu 1979, threshold that best splits a picture into two groups (doi:10.1109/TSMC.1979.4310076)',
  judgement: 'Our judgement: no study sets this number. To re-check on real photos.',
});

/* ---------- The five views ---------- */
// measure: which photo estimates make sense in that view. Hairline views include forehead skin in the box, so no
// number is given there: those are compared by eye only.
export const VIEWS = Object.freeze([
  { id: 'crown', title: 'Crown, from above', short: 'Crown', guide: 'circle', measure: ['share'],
    how: ['Sit down. A helper holds the phone straight above the top of your head, or use the timer and hold it up yourself.', 'Hair dry, combed the way you usually wear it.', 'Fit the crown inside the circle.'] },
  { id: 'parting', title: 'Centre parting, from above', short: 'Parting', guide: 'parting', measure: ['share', 'width'],
    how: ['Make a straight centre parting with a comb, from the front to the crown.', 'Tilt your head forward a little. The phone looks straight down at the parting.', 'Line the parting up with the dotted line.'] },
  { id: 'front', title: 'Front hairline', short: 'Front', guide: 'hairline', measure: [],
    how: ['Face the camera, chin slightly down, hair pulled back off the forehead.', 'Put your hairline on the curved line.'] },
  { id: 'templeL', title: 'Left temple', short: 'Left temple', guide: 'temple', measure: [],
    how: ['Turn your head so your left temple faces the camera.', 'Hair pulled back. Put the corner of your hairline on the line.'] },
  { id: 'templeR', title: 'Right temple', short: 'Right temple', guide: 'temple', measure: [],
    how: ['Turn your head so your right temple faces the camera.', 'Hair pulled back. Put the corner of your hairline on the line.'] },
]);
export const viewById = id => VIEWS.find(v => v.id === id) || null;
/** The same every time: what keeps photos comparable (Rubin 2023; greycard protocol, hair section). */
export const SAME_EVERY_TIME = Object.freeze([
  'Same room, same lamp or window, same time of day. No flash.',
  'Same distance: line up with the faint copy of your last photo.',
  'Same wash day: note how many days since you washed.',
  'Same parting and the same products (or none).',
]);

/* ---------- Cut-offs (all [J] unless marked; docs/research/scalp-scanner-evidence-2026-12-17.md) ---------- */
export const CUT = Object.freeze({
  sharpMin: 0.06,     // [J] Laplacian variance / picture variance; set on synthetic sharp vs blurred hair, to re-check
  sepMin: 0.55,       // [J] Otsu separation (0–1) below which hair and scalp are too alike to count
  clipMax: 0.3,      // [J] share of the picture burnt to white above which the scalp is washed out
  gapMin: 28,         // [J] grey levels between the hair and scalp groups, the same idea in plain brightness
  rowsMin: 0.5,       // [J] share of rows in the box that must show a parting
  partMax: 0.6,       // [J] a "parting" wider than 60% of the box is not a parting line
  castMax: 0.15,      // [J] colour of the light differs from the first photo by more than 15%
  washMax: 1,         // [J] wash days may differ by 1 and still compare
  sameShare: 5,       // [J] within 5 percentage points: "about the same" (light, angle and styling move it this much)
  sameWidth: 0.15,    // [J] parting width within 15% of the earlier one: "about the same"
  dueDays: 28,        // [J] once a month; hair changes slowly (Olsen 2012 compared photos months apart)
  pastDays: 91,       // [J] the default comparison: the photo nearest 3 months ago
  fullDays: 91,       // [J] views outside your focus: once every 3 months, so a change there is not missed
  stillMax: 6,        // [J] mean grey change between two looks 0.4 s apart (0–255, 30×40 picture) under which the phone counts as still
  alignMin: 0.6,      // [J] picture-layout match with your last photo of this view (correlation −1…1) needed to take it automatically
  readyTicks: 3,      // [J] all checks passing on 3 looks in a row (about 1.2 s) before the photo is taken automatically
});

/* ---------- What to track (QK 18 Dec 2026: shorter, with exactness first) ---------- */
// Only the crown and parting photos give numbers; the front and temples are compared by eye for a hairline moving back
// (Olsen 2012 views). So a person tracks their own concern every month and the rest every 3 months. Every view still
// gets the same checks, so no photo is less exact than before; a first visit takes all five as the starting point.
export const FOCUS = Object.freeze({
  top: { label: 'Thinning on top', views: ['crown', 'parting'] },
  front: { label: 'Hairline moving back', views: ['front', 'templeL', 'templeR'] },
  both: { label: 'Both, or not sure', views: ['crown', 'parting', 'front', 'templeL', 'templeR'] },
});
/** The views due now, in order: focus views monthly, the others every 3 months, all of them the first time. */
export function plan(scans = [], focus = 'both', now = Date.now()) {
  const mine = (FOCUS[focus] || FOCUS.both).views;
  const isDue = id => { const l = latestOf(scans, id); return !l || now - l.at >= (mine.includes(id) ? CUT.dueDays : CUT.fullDays) * DAY; };
  const views = VIEWS.map(v => v.id).filter(isDue);
  return { views, focus: mine, full: views.length === VIEWS.length };
}

/* ---------- Taking the photo automatically ---------- */
/** Small grey picture (30×40) for the stillness and line-up checks. `data` is RGBA w×h. */
export function thumb(data, w, h, tw = 30, th = 40) {
  const out = new Float32Array(tw * th);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    let sum = 0, n = 0; const x0 = Math.floor(x * w / tw), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / tw)), y0 = Math.floor(y * h / th), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / th));
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * w + xx) * 4; sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; n++; }
    out[y * tw + x] = sum / n;
  }
  return out;
}
/** Mean absolute change between two thumbs (0–255): small means the phone is being held still. */
export const motion = (a, b) => { if (!a || !b || a.length !== b.length) return Infinity; let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
/** How well the picture's layout matches the last photo (Pearson correlation of the thumbs, −1…1); 1 if there is none. */
export function alignment(now, last) {
  if (!last) return 1; if (!now || now.length !== last.length) return 0;
  const n = now.length; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += now[i]; mb += last[i]; } ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const a = now[i] - ma, b = last[i] - mb; sab += a * b; saa += a * a; sbb += b * b; }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : 0;
}
/** One look at the camera → { ready, why }: sharp and well lit (quality), held still, and lined up with the last photo. */
export function readiness(q, move, align) {
  if (!q?.ok) return { ready: false, why: q?.issues?.[0]?.text || 'Fit the guide.' };
  if (!(move <= CUT.stillMax)) return { ready: false, why: 'Hold the phone still.' };
  if (!(align >= CUT.alignMin)) return { ready: false, why: 'Line up with the faint picture of your last photo.' };
  return { ready: true, why: 'Ready. Hold still.' };
}
export const BOX = 0.5; // the fixed area: a centred square half the picture's width [J]

/* ---------- Pixels ---------- */
/** Luminance (0–255) of RGBA data, as a Float32Array of w×h. */
export function toGrey(data, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return g;
}
/**
 * Focus measure: variance of the 4-neighbour Laplacian divided by the picture's own variance (Pech-Pacheco 2000;
 * the division is ours [J]), so a dark-haired or dim but sharp photo is not called blurred. Returns 0 for a flat picture.
 */
export function sharpness(grey, w, h) {
  let s = 0, s2 = 0, n = 0, m = 0, m2 = 0, k = 0;
  for (let i = 0; i < grey.length; i++) { m += grey[i]; m2 += grey[i] * grey[i]; k++; }
  const mean = m / k, varI = m2 / k - mean * mean; if (varI < 4) return 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, l = grey[i - 1] + grey[i + 1] + grey[i - w] + grey[i + w] - 4 * grey[i];
    s += l; s2 += l * l; n++;
  }
  if (!n) return 0;
  const lv = s2 / n - (s / n) ** 2;
  return +(lv / varI).toFixed(4);
}
/** Colour of the light: red over blue in the lightest 10% of the picture (scalp, skin, walls). [J] */
export function lightCast(data) {
  const ys = []; for (let i = 0; i < data.length; i += 16) ys.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  if (!ys.length) return null;
  const cut = [...ys].sort((a, b) => a - b)[Math.floor(ys.length * 0.9)];
  let r = 0, b = 0, n = 0;
  for (let i = 0, j = 0; i < data.length; i += 16, j++) if (ys[j] >= cut) { r += data[i]; b += data[i + 2]; n++; }
  return n && b > 0 ? +(r / b).toFixed(3) : null;
}
const castDiffers = (now, first) => now != null && first != null && Math.abs(now - first) > CUT.castMax * first;

/**
 * Is this photo good enough to save? data: RGBA, w, h; first: the first saved scan of this view (or null).
 * Returns { ok, issues: [{ id, text }], light, sharp, cast }. 'blur', 'dark', 'bright' stop the save; 'different' and
 * 'colour' only warn (the photo is kept, but marked as not comparable with the first one).
 */
export function quality(data, w, h, first = null) {
  const light = photoLight(data), grey = toGrey(data, w, h), sharp = sharpness(grey, w, h), cast = lightCast(data), issues = [];
  if (sharp < CUT.sharpMin) issues.push({ id: 'blur', stop: true, text: 'Blurred. Hold the phone still (rest your elbows) and let it focus, or use the timer.' });
  const ex = exposureIssue(light) || (light.clipped > CUT.clipMax ? 'bright' : null);
  if (ex === 'dark') issues.push({ id: 'dark', stop: true, text: 'Too dark. Turn on the room light or face a window, and keep the flash off.' });
  if (ex === 'bright') issues.push({ id: 'bright', stop: true, text: 'Too bright: the light is washing the scalp out. Move away from the lamp or the sun.' });
  if (first && lightDiffers(light.mean, first.light?.mean)) issues.push({ id: 'different', stop: false, text: 'The light is brighter or dimmer than your first photo of this view. Same room and lamp next time.' });
  if (first && castDiffers(cast, first.cast)) issues.push({ id: 'colour', stop: false, text: 'The light is a different colour (for example a warm lamp instead of daylight). Use the same light next time.' });
  return { ok: !issues.some(i => i.stop), issues, light, sharp, cast };
}

/* ---------- Photo estimates ---------- */
/** Otsu threshold over grey values 0–255: { t, sep (between-group / total variance, 0–1), lo, hi (group means) }. */
export function otsu(values) {
  const hist = new Float64Array(256); let n = 0, sum = 0;
  for (const v of values) { const b = Math.max(0, Math.min(255, Math.round(v))); hist[b]++; n++; sum += b; }
  if (!n) return null;
  const mean = sum / n; let tot = 0; for (let i = 0; i < 256; i++) tot += hist[i] * (i - mean) ** 2; tot /= n;
  let wB = 0, sB = 0, best = -1, t = 0, lo = 0, hi = 0;
  for (let i = 0; i < 255; i++) {
    wB += hist[i]; sB += i * hist[i]; if (!wB || wB === n) continue;
    const mB = sB / wB, mF = (sum - sB) / (n - wB), between = (wB / n) * (1 - wB / n) * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; lo = mB; hi = mF; }
  }
  return { t, sep: tot > 0 ? +(best / tot).toFixed(3) : 0, lo, hi };
}
/** Pixels inside the fixed box (centred square, BOX of the width). */
export function boxOf(w, h, frac = BOX) {
  const s = Math.round(Math.min(w, h) * frac); return { x: Math.round((w - s) / 2), y: Math.round((h - s) / 2), w: s, h: s };
}
function boxValues(grey, w, b) { const out = new Float32Array(b.w * b.h); let k = 0; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) out[k++] = grey[y * w + x]; return out; }

/**
 * Photo estimates for one picture. tone: 'darker' when the hair is darker than the scalp, 'lighter' when lighter,
 * 'same' when they look alike (then nothing is estimated: the photo cannot tell them apart).
 * Returns { share, width, why } — share: % of the box where scalp shows (Nie and Hou 2019's coverage, inverted);
 * width: the parting's width as % of the box width (parting view only). Either is null with a reason in `why`.
 */
export function estimate(data, w, h, view, tone = 'darker') {
  const v = viewById(view), out = { share: null, width: null, why: null };
  if (!v || !v.measure.length) { out.why = 'none'; return out; }
  if (tone !== 'darker' && tone !== 'lighter') { out.why = 'tone'; return out; }
  const grey = toGrey(data, w, h), b = boxOf(w, h), vals = boxValues(grey, w, b), o = otsu(vals);
  if (!o || o.sep < CUT.sepMin || o.hi - o.lo < CUT.gapMin) { out.why = 'contrast'; return out; }
  const cut = o.t + 0.5, scalp = tone === 'darker' ? (g => g >= cut) : (g => g < cut); // bins up to t are the lower group
  let n = 0; for (const g of vals) if (scalp(g)) n++;
  out.share = Math.round(1000 * n / vals.length) / 10;
  if (v.measure.includes('width')) out.width = partingWidth(vals, b.w, b.h, scalp);
  if (v.measure.includes('width') && out.width == null) out.why = 'noParting';
  return out;
}
/** Median width of the scalp run crossing the middle half of each row, as % of the box width; null if not a parting. */
export function partingWidth(vals, bw, bh, isScalp) {
  const widths = [], lo = Math.floor(bw * 0.25), hi = Math.ceil(bw * 0.75);
  for (let y = 0; y < bh; y++) {
    const row = new Uint8Array(bw); for (let x = 0; x < bw; x++) row[x] = isScalp(vals[y * bw + x]) ? 1 : 0;
    for (let x = 1; x < bw - 2; x++) if (!row[x] && row[x - 1] && (row[x + 1] || row[x + 2])) row[x] = 1; // stray hairs across the line
    let best = 0, x = 0;
    while (x < bw) { if (!row[x]) { x++; continue; } let e = x; while (e < bw && row[e]) e++; if (e > lo && x < hi) best = Math.max(best, e - x); x = e; }
    if (best > 0) widths.push(best);
  }
  if (widths.length < CUT.rowsMin * bh) return null;
  widths.sort((a, b) => a - b); const med = widths[widths.length >> 1] / bw;
  return med > CUT.partMax ? null : Math.round(med * 1000) / 10;
}
export const WHY = Object.freeze({
  none: 'No number for this view: the box takes in skin around the hairline, so compare these by eye.',
  tone: 'No number: you said your hair and scalp look alike in colour, so a photo cannot tell them apart.',
  contrast: 'No number for this photo: hair and scalp were too alike in it. Better light may help.',
  noParting: 'No parting width: the photo did not show one clear parting line along the dotted line.',
});

/* ---------- Comparing two photos of the same view ---------- */
/** Can these two scans be compared fairly? { ok, reasons: [] } (empty reasons and ok when they match). */
export function comparable(a, b) {
  const r = [];
  if (!a || !b) return { ok: false, reasons: ['Two photos are needed.'] };
  if (a.view !== b.view) r.push('They are different views.');
  if (a.light && b.light && lightDiffers(a.light.mean, b.light.mean)) r.push('The light was brighter or dimmer in one of them.');
  if (castDiffers(a.cast, b.cast)) r.push('The light was a different colour.');
  if (a.wash != null && b.wash != null && Math.abs(a.wash - b.wash) > CUT.washMax) r.push(`Different wash days (${a.wash} and ${b.wash} days after washing).`);
  if (a.view === 'parting' && a.partSide && b.partSide && a.partSide !== b.partSide) r.push('The parting was made differently.');
  return { ok: !r.length, reasons: r };
}
/** Plain-words change between an earlier (a) and a later (b) scan's photo estimates. Never a cause, never a grade. */
export function change(a, b) {
  const out = [];
  const sa = a?.measures?.share, sb = b?.measures?.share;
  if (sa != null && sb != null) {
    const d = Math.round((sb - sa) * 10) / 10;
    out.push({ id: 'share', from: sa, to: sb, diff: d, dir: Math.abs(d) <= CUT.sameShare ? 'same' : d > 0 ? 'more' : 'less',
      text: Math.abs(d) <= CUT.sameShare ? `Scalp showing in the box: about the same (${sa}% then, ${sb}% now).`
        : `Scalp showing in the box: ${d > 0 ? 'more' : 'less'} in the later photo (${sa}% then, ${sb}% now).` });
  }
  const wa = a?.measures?.width, wb = b?.measures?.width;
  if (wa != null && wb != null) {
    const rel = (wb - wa) / wa, same = Math.abs(rel) <= CUT.sameWidth;
    out.push({ id: 'width', from: wa, to: wb, dir: same ? 'same' : rel > 0 ? 'wider' : 'narrower',
      text: same ? `Parting width: about the same (${wa}% then, ${wb}% of the box now).` : `Parting width: ${rel > 0 ? 'wider' : 'narrower'} in the later photo (${wa}% then, ${wb}% of the box now).` });
  }
  return out;
}
export const ESTIMATE_NOTE = 'Photo estimates for your own tracking, not a medical reading. Light, angle, styling and wash day all move them, so only a change that lasts over several months means much. They have not been checked against a dermatologist\'s measurements.';
export const CHANGE_NOTE = 'If a change worries you, show both photos to a dermatologist or your doctor.';

/* ---------- Picking photos ---------- */
const byView = (scans, view) => scans.filter(s => s.view === view).sort((a, b) => a.at - b.at);
/** The first saved scan of a view (the light reference). */
export const firstOf = (scans = [], view) => byView(scans, view)[0] || null;
export const latestOf = (scans = [], view) => { const xs = byView(scans, view); return xs[xs.length - 1] || null; };
/** The earlier scan nearest `days` before the latest one (default 3 months), or the oldest if none is that old. */
export function pastFor(scans = [], view, days = CUT.pastDays) {
  const xs = byView(scans, view); if (xs.length < 2) return null;
  const last = xs[xs.length - 1], target = last.at - days * DAY, earlier = xs.slice(0, -1);
  return earlier.reduce((best, s) => Math.abs(s.at - target) < Math.abs(best.at - target) ? s : best, earlier[0]);
}
/** Is a new scan of this view due (none in the last CUT.dueDays days)? */
export const due = (scans = [], view, now = Date.now()) => { const l = latestOf(scans, view); return !l || now - l.at >= CUT.dueDays * DAY; };

/* ---------- Scalp skin: the person's own answers ---------- */
export const RATINGS = Object.freeze([
  { id: 'flakes', label: 'Flakes' }, { id: 'itch', label: 'Itch' }, { id: 'oil', label: 'Oily by the next day' }, { id: 'tight', label: 'Dry or tight' },
]);
export const RATING_NOTE = 'Your own answers, not read from the photo.';
/** Red-flag questions asked at each scan, mapped to the hair screen's doctor lines (js/hair.js DOCTOR_LINES). */
export const FLAG_QS = Object.freeze([
  { id: 'patches', q: 'A bald patch or spot' },
  { id: 'sudden', q: 'Hair suddenly coming out in handfuls' },
  { id: 'scalpSore', q: 'A sore, burning, red or thickly scaling scalp' },
]);
/** Doctor lines for the ticked red flags. */
export const flagLines = (ids = []) => FLAG_QS.filter(f => ids.includes(f.id)).map(f => ({ id: f.id, text: DOCTOR_LINES[f.id] }));

/* ---------- Saving ---------- */
/** A new scan record (no picture: the picture stays in this phone's own storage under the same id). */
export function record({ id, at = Date.now(), view, q, measures, wash = null, partSide = null, ratings = {}, flags = [] }) {
  return { id, at, view, light: q ? { mean: Math.round(q.light.mean), top: q.light.top, crushed: q.light.crushed, clipped: q.light.clipped } : null,
    cast: q?.cast ?? null, sharp: q?.sharp ?? null, measures: { share: measures?.share ?? null, width: measures?.width ?? null },
    wash: Number.isFinite(+wash) && wash !== '' && wash != null ? Math.max(0, Math.min(14, Math.round(+wash))) : null,
    partSide: partSide || null, ratings: { ...ratings }, flags: [...flags] };
}
