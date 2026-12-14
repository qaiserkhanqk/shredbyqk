// Skin Log: progress photos, a morning and evening routine, weekly self-ratings and a sunscreen prompt.
// What it is NOT (docs/research/skin-longevity-bloods-2026-11-29.md): it never grades the skin from a photo, and never
// reports a "skin age", hydration, or vitamins. No phone camera measures those. The client rates their own skin; the
// app keeps the record, checks the photos are comparable (same light), and shows their own trend next to their sleep
// and water. Photos stay on the phone.
// The one research claim made: daily sunscreen slowed visible skin ageing over 4.5 years in a randomised trial
// (Hughes 2013, Ann Intern Med). Pure; tested by tests/skin.test.mjs.
const DAY = 864e5, rad = d => d * Math.PI / 180;

export const RATINGS = Object.freeze([
  { id: 'breakouts', label: 'Breakouts' }, { id: 'redness', label: 'Redness' }, { id: 'dryness', label: 'Dryness' }, { id: 'oil', label: 'Oiliness' },
]);
export const SCALE = Object.freeze(['None', 'A little', 'Some', 'A lot', 'Severe']); // 0–4, their own rating
export const DEFAULT_ROUTINE = Object.freeze({ am: ['Cleanse', 'Moisturise', 'Sunscreen (SPF 30+)'], pm: ['Cleanse', 'Moisturise'] });

/* ---------- Sun: estimated clear-sky UV index from the sun's height (no internet) ---------- */
/** Sun elevation in degrees for a place and moment (standard solar position, good to about a degree). */
export function sunElevation(lat, lng, at = new Date()) {
  const d = (at.getTime() - Date.UTC(2000, 0, 1, 12)) / DAY, g = rad((357.529 + 0.98560028 * d) % 360), q = (280.459 + 0.98564736 * d) % 360;
  const L = rad(q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)), e = rad(23.439 - 0.00000036 * d);
  const decl = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = rad(((gmst * 15 + lng) % 360)) - ra;
  return Math.asin(Math.sin(rad(lat)) * Math.sin(decl) + Math.cos(rad(lat)) * Math.cos(decl) * Math.cos(ha)) * 180 / Math.PI;
}
/** Clear-sky UV index estimate from sun elevation (UVI ≈ 12.5 × cos(zenith)^2.42 at typical ozone; Madronich 2007). Cloud lowers it. */
export function uvEstimate(lat, lng, at = new Date()) {
  const el = sunElevation(lat, lng, at); if (el <= 0) return 0;
  return Math.round(12.5 * Math.pow(Math.cos(rad(90 - el)), 2.42) * 10) / 10;
}
/** What to do about the sun now (WHO UV index bands). */
export function sunAdvice(uv) {
  if (uv < 3) return { level: 'low', text: uv <= 0 ? 'The sun is down: no sunscreen needed now.' : `UV about ${uv} (low). Sunscreen is optional for short time outside.` };
  if (uv < 6) return { level: 'moderate', text: `UV about ${uv} (moderate). Wear SPF 30+ if you are outside for more than a few minutes.` };
  if (uv < 8) return { level: 'high', text: `UV about ${uv} (high). SPF 30+, reapply every 2 hours outside, and find shade around midday.` };
  return { level: 'veryHigh', text: `UV about ${uv} (very high). SPF 50, a hat and shade; avoid long midday sun.` };
}

/* ---------- Routine ---------- */
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Days in a row (ending today or yesterday) with every step of the morning and evening routine ticked. */
export function routineStreak(done = {}, routine = DEFAULT_ROUTINE, now = Date.now()) {
  const full = k => { const x = done[k]; return !!x && routine.am.every(s => x.am?.includes(s)) && routine.pm.every(s => x.pm?.includes(s)); };
  let n = 0, t = now; if (!full(dayKey(t))) t -= DAY;
  while (full(dayKey(t))) { n++; t -= DAY; }
  return n;
}
/** How many days of the last 7 had sunscreen ticked. */
export const sunscreenDays = (done = {}, now = Date.now()) => [0, 1, 2, 3, 4, 5, 6].filter(i => (done[dayKey(now - i * DAY)]?.am || []).some(s => /sunscreen|spf/i.test(s))).length;

/* ---------- Their own ratings over time ---------- */
/** Latest and previous rating for each item, with the direction: { id, label, now, before, change } (lower is better). */
export function ratingTrend(log = []) {
  const xs = [...log].sort((a, b) => a.at - b.at), last = xs[xs.length - 1], prev = xs[xs.length - 2];
  return RATINGS.map(r => ({ id: r.id, label: r.label, now: last?.r?.[r.id] ?? null, before: prev?.r?.[r.id] ?? null, change: last && prev && last.r?.[r.id] != null && prev.r?.[r.id] != null ? last.r[r.id] - prev.r[r.id] : null }));
}
/** Is a weekly rating due (none in the last 7 days)? */
export const ratingDue = (log = [], now = Date.now()) => !log.some(e => now - e.at < 7 * DAY);
/**
 * Their own pattern: weeks rated better vs worse for one item, next to that week's average sleep rating and water.
 * Shows what happened together; never says one caused the other. Needs 4+ rated weeks.
 */
export function pattern(log = [], id, weekStats = () => null) {
  const xs = log.filter(e => e.r?.[id] != null); if (xs.length < 4) return null;
  const mean = xs.reduce((a, e) => a + e.r[id], 0) / xs.length; // weeks rated below their own average vs at or above it
  const side = f => { const v = xs.filter(f).map(e => weekStats(e.at)).filter(Boolean); const avg = k => { const a = v.map(x => x[k]).filter(x => x != null); return a.length ? Math.round(a.reduce((p, c) => p + c, 0) / a.length * 10) / 10 : null; }; return { n: v.length, sleep: avg('sleep'), waterL: avg('waterL') }; };
  const better = side(e => e.r[id] < mean), worse = side(e => e.r[id] >= mean);
  if (!better.n || !worse.n) return null;
  return { better, worse, note: 'These happened in the same weeks. That does not show one caused the other.' };
}

/* ---------- Photos: are two photos comparable? ---------- */
/** Mean brightness (0–255) of RGBA pixel data. */
export function brightness(data) { let s = 0, n = 0; for (let i = 0; i < data.length; i += 16) { s += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; n++; } return n ? s / n : 0; }
/* Shared light helpers for progress photos (skin here, hair in js/hair.js). One place, so skin and hair stay in step. */
/**
 * Light readings of a whole photo (RGBA pixel data, every 4th pixel): { mean, top, crushed, clipped }.
 *   mean    = mean brightness 0–255 (the same number as brightness())
 *   top     = brightness of the lightest 2% of the picture (98th percentile): the scalp along a parting, skin, or the
 *             surroundings. It says how much light there is without judging how dark the hair or skin itself is.
 *   crushed = share of pixels at 12 of 255 or below on every channel (shadow detail lost)
 *   clipped = share of pixels at 250 or above on any channel
 */
export function photoLight(data) {
  const hist = new Uint32Array(256); let s = 0, n = 0, crush = 0, clip = 0;
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i], g = data[i + 1], b = data[i + 2], y = 0.299 * r + 0.587 * g + 0.114 * b;
    s += y; n++; hist[Math.min(255, Math.round(y))]++;
    if (Math.max(r, g, b) <= 12) crush++; if (r >= 250 || g >= 250 || b >= 250) clip++;
  }
  if (!n) return { mean: 0, top: 0, crushed: 0, clipped: 0 };
  let top = 255, seen = 0; for (; top > 0; top--) { seen += hist[top]; if (seen >= 0.02 * n) break; }
  return { mean: s / n, top, crushed: +(crush / n).toFixed(3), clipped: +(clip / n).toFixed(3) };
}
// Cut-offs. DARK_MEAN and BRIGHT_MEAN judge a mean brightness on its own (skin progress photos, and older saved
// photos that only have the mean). The other two judge light relative to the person's own tone and the surroundings:
// CRUSHED is the same lost-shadow-detail rule as the skin check (js/skincheck.js lightCheck, 10% at 12/255 or below);
// TOP_DARK is the old hair cut-off of 60, now applied to the lightest parts of the picture, not to the mean.
// 40 (see lightCheck below): Signed off by QK, 12 Dec 2026. Hair photos 10%, 60: the relative-light fix is signed off by QK (12 Dec 2026);
// the two cut-offs are PROVISIONAL [J], set on synthetic pictures only, to re-check on real photos.
export const DARK_MEAN = 40, BRIGHT_MEAN = 215, CRUSHED = 0.10, TOP_DARK = 60;
/**
 * Is a photo too dark or too bright? Returns 'dark', 'bright' or null.
 * light: a mean brightness (number), or the readings from photoLight(). With the full readings, "too dark" is judged
 * relative to the picture (lost shadow detail, or even the lightest parts are dim), never by the mean alone, so dark
 * hair or deep skin in good light is not turned away.
 */
export function exposureIssue(light) {
  if (typeof light === 'number') return light < DARK_MEAN ? 'dark' : light > BRIGHT_MEAN ? 'bright' : null;
  if (!light) return 'dark';
  if (light.crushed > CRUSHED || light.top < TOP_DARK) return 'dark';
  return light.mean > BRIGHT_MEAN ? 'bright' : null;
}
/** The light differs from the first photo by more than a quarter (a ratio, so it does not depend on tone). */
export const lightDiffers = (now, first) => first != null && Math.abs(now - first) > 0.25 * first;

/** Advice on a new photo: too dark, too bright, or lit differently from the first one.
 * Skin-tone fairness (2026-12-11): the "too dark" cut-off was 60, which turned away 10–15% of well-taken photos of
 * deep skin (Monk 7–10) and 1–2% of lighter skin (docs/skin-tone-fairness-2026-12-11.md). 40 keeps truly dark
 * photos out; the comparison with the person's own first photo (below) does the rest. 40: Signed off by QK, 12 Dec 2026. */
export function lightCheck(now, first = null) {
  const issue = exposureIssue(now);
  if (issue === 'dark') return { ok: false, text: 'Too dark to compare. Face a window or a light and take it again.' };
  if (issue === 'bright') return { ok: false, text: 'Too bright: the light is washing your skin out. Step back from the light and take it again.' };
  if (lightDiffers(now, first)) return { ok: false, text: 'The light is different from your first photo, so the two won\'t compare well. Use the same spot and time of day.' };
  return { ok: true, text: first == null ? 'Good light. Use this same spot and time of day for the next ones.' : 'The light matches your first photo.' };
}
/** When to see a skin doctor: said plainly, never as a finding of the app. */
/** What each line below rests on (same order). Full records: docs/research/hair-skin-evidence-2026-12-14.md.
 *  14 Dec 2026 5/5 work (skin). The lines describe what the person sees and never name a condition. */
export const SEE_A_DOCTOR_KEYS = Object.freeze(['mole', 'acne', 'rash', 'itch']);
export const SEE_A_DOCTOR = Object.freeze([
  'A mole or spot that changes size, shape or colour, bleeds, or looks different from your others.',
  'Painful, deep or scarring breakouts, or acne that has not improved after 3 months of care.',
  'A rash that spreads, blisters, or comes with a fever.',
  'Itching or dryness that stops you sleeping.',
]);
