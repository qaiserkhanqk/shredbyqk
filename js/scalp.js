// Scalp scanner (prototype, flag `scalpScanner` in js/proto-flags.js, OFF by default). Guided photos of the scalp in
// five standard views, the same way each time, so a person can follow their own hair and scalp over months.
// What it is NOT: it never names a condition, never grades hair loss, and its two numbers are photo estimates for the
// person's own tracking, compared only with their own earlier photos of the same view. Red-flag answers go to the
// existing doctor lines (js/hair.js DOCTOR_LINES). Light helpers are shared with skin and hair (js/skin.js).
// Evidence and every cut-off, with its mark ([R] research, [C] convention, [J] our judgement):
// docs/research/scalp-scanner-evidence-2026-12-17.md. Pure (no DOM); tested by tests/scalp.test.mjs.
import { photoLight, exposureIssue, lightDiffers } from './skin.js';
import * as H from './hair.js';
import { holdActivity } from './longevity-plan.js';
import { lab } from './skincheck.js';
const { DOCTOR_LINES } = H;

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
export function quality(data, w, h, first = null, { view = null, tone = null } = {}) {
  const light = photoLight(data), grey = toGrey(data, w, h), sharp = sharpness(grey, w, h), cast = lightCast(data), issues = [];
  if (view && viewById(view)?.measure.length && !framing(data, w, h, tone || 'darker').ok) issues.push({ id: 'framing', stop: true, text: FRAMING_TEXT });
  if (sharp < CUT.sharpMin) issues.push({ id: 'blur', stop: true, text: 'Blurred. Hold the phone still (rest your elbows) and let it focus, or use the timer.' });
  const ex = exposureIssue(light) || (light.clipped > CUT.clipMax ? 'bright' : null);
  if (ex === 'dark') issues.push({ id: 'dark', stop: true, text: 'Too dark. Turn on the room light or face a window, and keep the flash off.' });
  if (ex === 'bright') issues.push({ id: 'bright', stop: true, text: 'Too bright: the light is washing the scalp out. Move away from the lamp or the sun.' });
  if (first && lightDiffers(light.mean, first.light?.mean)) issues.push({ id: 'different', stop: false, text: 'The light is brighter or dimmer than your first photo of this view. Same room and lamp next time.' });
  if (first && castDiffers(cast, first.cast)) issues.push({ id: 'colour', stop: false, text: 'The light is a different colour (for example a warm lamp instead of daylight). Use the same light next time.' });
  return { ok: !issues.some(i => i.stop), issues, light, sharp, cast };
}

/* ---------- Framing: is the box filled with head, not bedding or clothes? (QK's real photo, 18 Dec 2026) ---------- */
// His first real crown photo was taken at arm's length: the box held hair plus white sheets and a T-shirt, and the
// estimate counted the cloth as "scalp showing" (29%). Scalp that shows through hair is ringed by hair; background
// reaches the picture's edge. So light areas joined to the picture's edge count as background, unless their colour is
// skin (then it is scalp, as on a bald crown). Skin colour in CIELAB: hue roughly 25–68 degrees with some chroma
// (skin hue angles cluster near 45–60 degrees across tones; Xiao 2017, doi:10.1111/srt.12295 [J] for the band edges).
export const FRAME_CUT = Object.freeze({
  bgMax: 0.05,        // [J] more than 5% of the box is background: retake closer
  hueLo: 25, hueHi: 68, // [J] CIELAB hue band read as skin (QK's photo: skin 46–50, warm-lit sheets 75–81)
  chromaMin: 10,      // [J] less colourful than this is cloth, wall or grey, not skin
  nearBgMax: 0.10,    // [J] flakes and shine are read only from a close-up: at most 10% of the whole picture is background.
                      // At arm's length (QK's photos: 40-55% background) one analysed pixel is over 1 mm of scalp, and a
                      // flake is about 1 mm, so "none seen" would mean nothing.
});
export const FRAMING_TEXT = 'Hold the phone closer: bedding, clothes or the room are inside the circle. Only hair and scalp should fill it.';
/** { ok, bg } where bg is the share (0–1) of the box taken up by light background joined to the picture's edge. */
export function framing(data, w, h, tone = 'darker') {
  if (tone !== 'darker') return { ok: true, bg: 0, bgAll: 0 };
  const grey = toGrey(data, w, h), b = boxOf(w, h), o = otsu(boxValues(grey, w, b));
  if (!o || o.sep < CUT.sepMin || o.hi - o.lo < CUT.gapMin) return { ok: true, bg: 0, bgAll: 0 }; // no hair/light split: the contrast check speaks
  const cut = o.t + 0.5, n = w * h, comp = new Int32Array(n).fill(-1), stats = [];
  for (let s = 0; s < n; s++) {
    const sx = s % w, sy = (s / w) | 0;
    if (comp[s] >= 0 || grey[s] < cut || (sx > 0 && sx < w - 1 && sy > 0 && sy < h - 1)) continue; // seeds on the edge only
    const id = stats.length, st = [s], hues = [], chromas = []; let inBox = 0, size = 0; comp[s] = id;
    while (st.length) {
      const j = st.pop(), x = j % w, y = (j / w) | 0; size++;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) inBox++;
      if ((x + y) % 3 === 0) { const i = j * 4, [, a, bb] = lab(data[i], data[i + 1], data[i + 2]); chromas.push(Math.hypot(a, bb)); hues.push((Math.atan2(bb, a) * 180 / Math.PI + 360) % 360); }
      for (const q of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (q >= 0 && q < n && comp[q] < 0 && grey[q] >= cut) { comp[q] = id; st.push(q); }
    }
    const med = v => (v.sort((p, q) => p - q), v[v.length >> 1] ?? 0), hue = med(hues), chroma = med(chromas);
    stats.push({ inBox, size, skin: chroma >= FRAME_CUT.chromaMin && hue >= FRAME_CUT.hueLo && hue <= FRAME_CUT.hueHi });
  }
  const bgPx = stats.reduce((t, c) => t + (c.skin ? 0 : c.inBox), 0), bg = bgPx / (b.w * b.h);
  const bgAll = stats.reduce((t, c) => t + (c.skin ? 0 : c.size), 0) / n;
  return { ok: bg <= FRAME_CUT.bgMax, bg: Math.round(bg * 1000) / 1000, bgAll: Math.round(bgAll * 1000) / 1000 };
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
  if (!framing(data, w, h, tone).ok) { out.why = 'framing'; return out; }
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
  framing: 'No number for this photo: the circle held bedding or clothes as well as your head. Hold the phone closer.',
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
/** Version of the photo-reading rules. Saved photos read with older rules are read again (no retake needed). */
export const RULES = 4; // 3: framing check and close-up rule (18 Dec 2026). 4: scalp skin read only with a confirmed hair-against-scalp answer (19 Dec 2026)
// lens ('front' | 'back'), device (a mark for this phone) and covering / filter / wet (told at capture) are kept so the
// comparison guard (js/skin-compare.js) can refuse an unfair pair instead of listing them as unknown (23 Dec 2026, journey 10).
const told = v => (v === true ? true : v === false ? false : null);
export function record({ id, at = Date.now(), view, q, measures, skin = null, wash = null, partSide = null, ratings = {}, flags = [], lens = null, device = null, covering = null, filter = null, wet = null }) {
  return { id, at, view, rv: RULES, estWhy: measures?.why ?? null, skinWhy: skin?.why ?? null, light: q ? { mean: Math.round(q.light.mean), top: q.light.top, crushed: q.light.crushed, clipped: q.light.clipped } : null,
    cast: q?.cast ?? null, sharp: q?.sharp ?? null, measures: { share: measures?.share ?? null, width: measures?.width ?? null },
    wash: Number.isFinite(+wash) && wash !== '' && wash != null ? Math.max(0, Math.min(14, Math.round(+wash))) : null,
    partSide: partSide || null, ratings: { ...ratings }, flags: [...flags],
    lens: lens === 'front' || lens === 'back' ? lens : null, device: device ? String(device) : null, covering: told(covering), filter: told(filter), wet: told(wet),
    skin: skin && skin.why == null ? { flakes: skin.flakes ?? null, shine: skin.shine ?? null, red: skin.red ?? null } : null };
}

/* ---------- Scalp skin read from the photo (QK 18 Dec 2026: "they take a picture and see what their scalp is") ----------
 * Three readings, only on the crown and parting views and only when the hair is darker than the scalp (otherwise
 * white or blond hair looks like flakes). Each is a share or count inside the scalp part of the fixed box, for the
 * person's own tracking against their own earlier photos taken the same way. None names a condition.
 *   flakes  small bright, colourless specks sitting on the scalp, per 1000 scalp pixels
 *   shine   share of scalp pixels that are near-white highlights (light bouncing off oil or sweat), in larger patches
 *   red     how red the scalp looks: mean CIELAB a* of the scalp pixels. Colour depends on the light, so it is only
 *           ever compared with a photo whose light was the same colour (comparable() checks this).
 * Method and every cut-off: our judgement [J], set on synthetic pictures; no published phone method exists
 * (docs/research/scalp-scanner-evidence-2026-12-17.md, "Scalp skin from the photo"). */
export const SKIN_CUT = Object.freeze({
  speckDL: 22,      // [J] a speck is this many L* units brighter than the scalp's own median
  speckChroma: 14,  // [J] and nearly colourless (flakes and scale are white to off-white)
  speckMin: 2, speckMax: 30, // [J] pixels in one speck at the app's 360-px analysis size; bigger bright areas are shine
  shineL: 88,       // [J] L* above which a pixel is a highlight
  shineChroma: 10,  // [J] highlights from oil are colourless
  sameFlakes: 1.5,  // [J] flake counts within this many per 1000 scalp pixels: "about the same"
  sameShine: 1.5,   // [J] shine within 1.5 percentage points: "about the same"
  sameRed: 2,       // [J] a* within 2 units: "about the same" (roughly what one light change moves it)
  scalpMin: 400,    // [J] fewer scalp pixels than this in the box: too little scalp showing to read
  onHairMax: 0.4,   // [J] a bright patch with more than 40% of its edge on hair is shine on the hair, not on the scalp
});
export function scalpSkin(data, w, h, view, tone = 'darker') {
  const v = viewById(view);
  if (!v || !v.measure.length) return { why: 'none' };
  if (tone !== 'darker') return { why: 'skinTone' };
  const grey = toGrey(data, w, h), b = boxOf(w, h), vals = boxValues(grey, w, b), o = otsu(vals);
  if (!o || o.sep < CUT.sepMin || o.hi - o.lo < CUT.gapMin) return { why: 'contrast' };
  const fr = framing(data, w, h, tone);
  if (!fr.ok) return { why: 'framing' };
  if (fr.bgAll > FRAME_CUT.nearBgMax) return { why: 'far' };
  const cut = o.t + 0.5, n = b.w * b.h, L = new Float32Array(n), C = new Float32Array(n), A = new Float32Array(n), scalp = new Uint8Array(n);
  let k = 0, ns = 0;
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++, k++) {
    const i = (y * w + x) * 4, [l, a, bb] = lab(data[i], data[i + 1], data[i + 2]);
    L[k] = l; A[k] = a; C[k] = Math.hypot(a, bb); if (vals[k] >= cut) { scalp[k] = 1; ns++; }
  }
  if (ns < SKIN_CUT.scalpMin) return { why: 'littleScalp' };
  const ls = []; let aSum = 0, aN = 0;
  for (let i = 0; i < n; i++) if (scalp[i]) { ls.push(L[i]); if (L[i] < SKIN_CUT.shineL) { aSum += A[i]; aN++; } }
  ls.sort((p, q) => p - q); const med = ls[ls.length >> 1];
  // Bright colourless pixels on the scalp, grouped into 4-connected patches; small patches are specks, large are shine.
  const bright = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (scalp[i] && C[i] < SKIN_CUT.speckChroma && L[i] > med + SKIN_CUT.speckDL) bright[i] = 1;
  const seen = new Uint8Array(n); let specks = 0, shinePx = 0;
  for (let i = 0; i < n; i++) {
    if (!bright[i] || seen[i]) continue;
    const st = [i]; seen[i] = 1; let size = 0, hi = 0, edgeHair = 0, edge = 0;
    while (st.length) {
      const j = st.pop(); size++; if (L[j] > SKIN_CUT.shineL && C[j] < SKIN_CUT.shineChroma) hi++;
      const x = j % b.w, nb = [x > 0 ? j - 1 : -1, x < b.w - 1 ? j + 1 : -1, j - b.w, j + b.w];
      for (const q of nb) {
        if (q < 0 || q >= n) continue;
        if (bright[q]) { if (!seen[q]) { seen[q] = 1; st.push(q); } } else { edge++; if (!scalp[q]) edgeHair++; }
      }
    }
    // Light glinting off a hair strand is bordered by hair; a flake or oily patch sits on scalp skin (real-photo guard [J]).
    if (edge && edgeHair / edge > SKIN_CUT.onHairMax) continue;
    if (size >= SKIN_CUT.speckMin && size <= SKIN_CUT.speckMax) specks++;
    else if (size > SKIN_CUT.speckMax) shinePx += hi;
  }
  return { flakes: +(1000 * specks / ns).toFixed(1), shine: +(100 * shinePx / ns).toFixed(1), red: aN ? +(aSum / aN).toFixed(1) : null, why: null };
}
export const SKIN_WHY = Object.freeze({
  tone: 'Scalp skin is read only after you tell us your hair against your scalp. Tap the closest answer above the photo.', // 19 Dec 2026: no guessing
  none: 'Scalp skin is read on the crown and parting photos only.',
  skinTone: 'Scalp skin is not read when your hair is lighter than or like your scalp: light hairs look like flakes in a photo.',
  contrast: 'Scalp skin not read: hair and scalp were too alike in this photo.',
  littleScalp: 'Scalp skin not read: too little scalp showed in the box. A parting photo shows more.',
  framing: 'Scalp skin not read: the circle held bedding or clothes as well as your head. Hold the phone closer.',
  far: 'Flakes and shine are read only from a close-up, with the phone a hand\'s width from your scalp. From arm\'s length a flake is smaller than what the photo can show. Ask someone to take it, or use the back camera with the timer.',
});
/**
 * The scalp-skin reading to show now: from the newest crown or parting scan only. If that scan could not be read, the
 * answer is "not readable" with its reason: an older readable scan is never merged in (QK final brief §5, 19 Dec 2026).
 * → { scan, skin, why } (skin null when unreadable; scan null when there is no crown or parting scan yet).
 */
export function skinNow(scans = []) {
  const xs = scans.filter(x => x && (x.view === 'crown' || x.view === 'parting')).sort((a, b) => a.at - b.at), scan = xs[xs.length - 1] || null;
  if (!scan) return { scan: null, skin: null, why: null };
  return scan.skin ? { scan, skin: scan.skin, why: null } : { scan, skin: null, why: scan.skinWhy || 'none' };
}
/** The earlier scan to compare with: same view, readable, and older than `cur`. Dated like-for-like only. */
export function skinBefore(scans = [], cur = null) {
  if (!cur?.skin) return null;
  return scans.filter(x => x && x !== cur && x.view === cur.view && x.skin && x.at < cur.at).sort((a, b) => a.at - b.at).pop() || null;
}
/** Plain-words change in the scalp-skin readings between an earlier (a) and later (b) scan. Never a cause. */
export function skinChange(a, b) {
  const out = [], sa = a?.skin, sb = b?.skin; if (!sa || !sb) return out;
  const one = (id, label, same, more, less, unit = '') => {
    const x = sa[id], y = sb[id]; if (x == null || y == null) return;
    const d = y - x, s = Math.abs(d) <= same;
    out.push({ id, dir: s ? 'same' : d > 0 ? 'more' : 'less', text: `${label}: ${s ? 'about the same' : d > 0 ? more : less} (${x}${unit} then, ${y}${unit} now).` });
  };
  // 19 Dec 2026 (QK final brief §5): words only, no pixel counts, and no redness line (a phone photo cannot read inflammation).
  one('flakes', 'Light specks', SKIN_CUT.sameFlakes, 'more visible in the later photo', 'fewer visible in the later photo');
  one('shine', 'Visible shine', SKIN_CUT.sameShine, 'more in the later photo', 'less in the later photo');
  for (const o of out) o.text = o.text.replace(/ \([^)]*then[^)]*now\)\./, '.');
  return out;
}

/* ---------- Your scalp plan: Check → Result → Plan (js/longevity-plan.js) ---------- */
export const PLAN_SRC = Object.freeze({
  massage: 'Koyama 2016, standardised 4-minute daily scalp massage, 9 men, 24 weeks (Eplasty 16:e8, PMID 26904154); English and Barazesh 2019, survey of 327 people doing it at home (doi:10.1007/s13555-019-0281-6)',
  te: 'Asghar 2020, review of shedding after stress, illness or diet (Cureus 12:e8320, doi:10.7759/cureus.8320); British Association of Dermatologists leaflet',
  sleep: 'Watson 2015, joint consensus of the American Academy of Sleep Medicine and Sleep Research Society: 7 hours or more for adults (doi:10.5665/sleep.4716)',
  breath: 'Zaccaro 2018, systematic review of slow breathing and stress (doi:10.3389/fnhum.2018.00353)',
  protein: 'Almohanna 2019, review of nutrition in hair loss (doi:10.1007/s13555-018-0278-6)',
  sweat: 'American Academy of Dermatology: dandruff advice and washing after heavy sweating (aad.org)',
});
const pc = (id, title, text, level, source, why) => ({ id, title, text, level, source, why });
/**
 * The plan for this scan. latest: the newest scan (with .skin and .ratings); profile: the Hair page answers
 * (S.beauty.hair.profile); opts: { region, minor, lowFood, hasDish, gate (today's activityGate result) }. Returns { care, food, habits, moves, doctor }.
 * Photo readings and the person's own ticks both feed it: a photo reading alone never adds a product.
 */
export function scalpPlan(latest = null, profile = {}, { region = null, minor = false, lowFood = false, hasDish = () => true, flags = [], gate = null, name = H.everyFood, fits = () => true } = {}) { // name, fits: js/hair-foods.js foodRules
  const r = latest?.ratings || {}, sk = latest?.skin || {};
  // The person's own ticks shape the Hair-page profile the hair plan already understands.
  const p = { ...profile, concerns: [...new Set([].concat(profile.concerns || [], r.flakes ? ['flaking'] : [], r.tight ? ['dryness'] : []))] };
  if (r.oil && !p.scalp) p.scalp = 'oily';
  // 31 Dec 2026: what was ticked at the scan counts like the Hair page's answer. A sore scalp goes to a doctor, not to a shampoo or massage.
  p.other = [...new Set([].concat(p.other || [], flags).filter(x => x !== 'none' || !flags.length))];
  const sore = p.other.includes('scalpSore');
  const cards = H.plan(p, { region, minor, lowFood, name });
  const isFood = c => ['ironFood', 'vitD', 'eatEnough', 'supplements', 'biotin'].includes(c.id);
  const isHabit = c => ['sun', 'trigger', 'water', 'tight', 'heat'].includes(c.id);
  const care = cards.filter(c => !isFood(c) && !isHabit(c)), food = cards.filter(isFood), habits = cards.filter(isHabit);
  const losing = p.concerns.includes('shedding') || p.concerns.includes('thinning');
  // What the photo showed, said as what the photo showed, with a non-medicine step.
  if (sk.flakes != null && sk.flakes >= BANDS.flakes[0][0] && !r.flakes) care.push(pc('photoFlakes', 'Light specks near your part', SPECKS_TEXT, 'guidance', H.SRC.aadDandruff, SPECKS_LIMIT)); // 19 Dec 2026: no shampoo or medicated care from pixels
  if (sk.shine != null && sk.shine >= BANDS.shine[1][0] && !r.oil) care.push(pc('photoShine', 'Visible shine', 'Some shine is visible on the scalp in this photo. Look again a day after washing, in the same light.', 'guidance', PLAN_SRC.sweat, 'Shine in a photo depends on light, sweat and products; it is not a measure of oil.'));
  // Food: the app's own dishes.
  const dishes = H.foods(p, hasDish, fits).slice(0, 6);
  if (dishes.length && losing) food.push(pc('dishes', 'Dishes from your food list', `${dishes.map(d => d.name).join(', ')}. These give iron and protein, which hair needs to grow.`, 'moderate', PLAN_SRC.protein, 'Hair is mostly protein (keratin); low iron and low protein are linked with more shedding.'));
  if (losing || r.itch) habits.push(pc('sleep', 'Sleep 7 hours or more', 'Go to bed and get up at the same times, and keep the phone out of bed.', 'guidance', PLAN_SRC.sleep, 'Our advice: poor sleep and stress go together, and both are linked with shedding in general. This page cannot tell why your hair is shedding.'));
  // Shown only when she ticked a recent big change herself (as js/hair.js does); with none ticked no cause is offered and
  // nothing is said about it settling (23 Dec 2026, journey 10).
  if (losing && ['stress', 'illness', 'birth', 'weightLoss', 'medicine'].some(k => [].concat(p.recent || []).includes(k))) habits.push(pc('stress', 'Shedding a few months after a big change', 'In general, extra shedding can start about 3 months after a stressful time, an illness, giving birth, quick weight loss or a change of medicine. For many people it eases over several months. This page cannot tell why your hair is shedding. If it goes on, or it worries you, see a doctor.', 'moderate', PLAN_SRC.te, 'You ticked a recent big change. Hair roots can move into a resting phase together after a shock, then fall a few months later.'));
  const moves = [];
  if (!minor && !sore) moves.push(pc('massage', 'Scalp massage, 4 minutes a day', 'Fingertips flat on the scalp, press and move the skin in small circles without rubbing the hair: front, sides, crown. 4 minutes, once a day.', 'limited', PLAN_SRC.massage, 'In one small study, men who did this every day had thicker hair after 24 weeks. Most people in a home survey said it helped them a little. It costs nothing. Stop if your scalp gets sore.'));
  if (losing || r.itch) moves.push(pc('breath', 'Slow breathing, 5 minutes', 'Breathe in through the nose for 4 seconds and out for 6, for 5 minutes, once or twice a day. The Calm page has a timer.', 'moderate', PLAN_SRC.breath, 'Slow breathing lowers how stressed people feel in trials.'));
  if (losing) moves.push(pc('move', 'Move most days', 'A brisk 30-minute walk or your normal training most days helps sleep and stress, both linked with shedding.', 'guidance', PLAN_SRC.sleep, 'Our advice: exercise improves sleep and mood, which matter for shedding after stress.'));
  const doctor = [...new Set([...flags, ...H.redFlags(p)])].map(id => DOCTOR_LINES[id]).filter(Boolean);
  if (!minor && losing) doctor.push('You would like to talk about medicines for hair loss: only a doctor can say if they suit you.');
  return holdActivity({ care, food, habits, moves, doctor }, gate); // 26 Dec 2026 (audit A06): no walk or training card without a yes from today's safety decision
}

// What a photo can say about specks (QK final brief §5, 19 Dec 2026): what is visible and how to check it, never a cause.
// Light specks can be dandruff, lint, dust, product residue or glare, and a photo cannot tell them apart.
export const SPECKS_TEXT = 'Light specks are visible near your part. Check this spot in daylight.';
export const SPECKS_LIMIT = 'A photo cannot tell dandruff from lint, dust, product residue or glare.';

/* ---------- Plain-words readout straight after a photo (QK 18 Dec 2026: "it did not tell me how my scalp is") ---------- */
// Words for the photo readings, for the person's own photo only. Bands are our judgement [J] (no published phone
// norms); they describe what the photo shows, never a condition, and never grade hair loss.
export const BANDS = Object.freeze({
  flakes: [[1, 'None seen'], [3, 'A few visible'], [Infinity, 'Many visible']],     // [J] specks per 1000 scalp pixels
  shine: [[2, 'Little'], [6, 'Some'], [Infinity, 'A lot of shine']], // [J] % of scalp pixels
});
const bandOf = (kind, v) => BANDS[kind].find(([max]) => v < max)[1];
/**
 * readout(view, est, skin, ratings, { losing }) → { lines: [{ id, label, word }], summary, points: [ids] }.
 * est/skin may be null (photo not usable or a hairline view): then the readout says so and leans on the answers.
 */
export function readout(view, est = null, skin = null, ratings = {}, { losing = false } = {}) {
  // 19 Dec 2026 (QK final brief §5): no "scalp showing" or "parting width" percentages and no redness number in the result:
  // they read as density or inflammation measurements, which a phone photo is not. Only what is visible, in words.
  const lines = [], points = [];
  const sk = skin && !skin.why ? skin : null;
  if (sk?.flakes != null) { const w = bandOf('flakes', sk.flakes); lines.push({ id: 'flakes', label: 'Light specks', word: w, note: w !== 'None seen' ? SPECKS_TEXT : '' }); if (w !== 'None seen') points.push('flakes'); }
  if (sk?.shine != null) { const w = bandOf('shine', sk.shine); lines.push({ id: 'shine', label: 'Visible shine', word: w }); if (w === 'A lot of shine') points.push('oil'); }
  const unread = est?.why === 'framing' || skin?.why === 'framing';
  if (unread) lines.push({ id: 'framing', label: 'Photo readings', word: 'Retake closer' });
  else if (skin?.why === 'far') lines.push({ id: 'far', label: 'Specks and shine', word: 'Need a close-up photo' });
  else if (skin?.why === 'tone') lines.push({ id: 'tone', label: 'Specks and shine', word: 'Tell us your hair against your scalp first' });
  if (!lines.length) lines.push({ id: 'none', label: 'Photo readings', word: viewById(view)?.measure.length ? 'Not this time' : 'Compared by eye on this view' });
  if (ratings.flakes && !points.includes('flakes')) points.push('flakes');
  if (ratings.oil && !points.includes('oil')) points.push('oil');
  if (ratings.itch) points.push('itch');
  if (ratings.tight) points.push('dry');
  const words = { flakes: 'light specks (check in daylight)', oil: 'an oily scalp', itch: 'an itchy scalp', dry: 'a dry or tight scalp' };
  const list = points.map(p => words[p]), joined = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
  let summary = list.length ? `In short: ${unread ? 'your answers' : 'this photo and your answers'} point to ${joined}. Your plan starts with that.` : unread ? 'In short: this photo could not be read. Retake it closer for the photo readings; your plan below is from your answers.' : skin?.why === 'far' ? 'In short: this photo is good for tracking how much scalp shows. Flakes and shine need a close-up; your plan below is from your answers.' : skin && skin.why == null ? 'In short: nothing stands out on your scalp skin in this photo. Your plan keeps your scalp and hair in good shape.'
    // Scalp skin not read (wrong view, too little scalp, no hair-against-scalp answer): say so, never "nothing stands out" (23 Dec 2026, journey 10).
    : 'In short: scalp skin was not read in this photo, so nothing is said about it here. Your plan below is from your answers.';
  if (losing) summary += ' You told us more hair is falling out, so the plan covers that too.';
  return { lines, summary, points };
}
/** The first three steps to show above the full plan: what the photo and answers raised first, then shedding steps. */
export function startWith(plan = {}) {
  const all = ['care', 'food', 'habits', 'moves'].flatMap(k => plan[k] || []);
  const order = ['photoFlakes', 'flakes', 'photoShine', 'wash', 'trigger', 'stress', 'dishes', 'ironFood', 'massage', 'sleep', 'condition'];
  return order.map(id => all.find(c => c.id === id)).filter(Boolean).slice(0, 3);
}
