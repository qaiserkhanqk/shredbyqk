// Live scalp scanner: the rules (27 Dec 2026). No camera and no screen in here, so all of it is unit-tested.
// The person usually cannot see the phone (it is above or behind their head), so every step works by voice alone: one
// short instruction, then one short cue at a time, and each picture is taken by itself. js/scalplive-ui.js runs it.
// What an ordinary phone picture can and cannot show: docs/skin-scanner/. It shows the surface only. It cannot count
// hairs or measure their thickness (Majd 2021, doi:10.1111/srt.13076 needed a clip-on lens), so none of that is shown.
import * as SC from './scalp.js';
import { lab } from './skincheck.js';

/** The five stops, in the order a hand moves: hairline, parting, crown, then the temples. wait: ms to get into place [J]. */
export const STEPS = Object.freeze([
  { view: 'front', name: 'Hairline', wait: 4000, alone: 'Point the back camera at your hairline, one hand away.', helper: 'Point the phone at their hairline, one hand away.' },
  { view: 'parting', name: 'Parting', wait: 6000, alone: 'Now your middle parting. Hold the phone above it, facing down.', helper: 'Now the middle parting. Hold the phone above it, facing down.' },
  { view: 'crown', name: 'Crown', wait: 5000, alone: 'Now move back to your crown.', helper: 'Now the crown, at the back of the top.' },
  { view: 'templeL', name: 'Left temple', wait: 5000, alone: 'Now your left temple. Pull your hair back.', helper: 'Now their left temple. Hold the hair back.' },
  { view: 'templeR', name: 'Right temple', wait: 5000, alone: 'Last one. Your right temple.', helper: 'Last one. Their right temple.' },
]);
export const LIVE = Object.freeze({
  readyTicks: 3,      // [J] clear looks in a row before a picture is taken (about a second)
  skipMs: 30000,      // [J] after this long on one stop the scan moves on, so nobody stands with an arm up for ever
  cueGapMs: 2600,     // [J] a new cue is not spoken sooner than this after the last one
  cueAgainMs: 7000,   // [J] the same cue is repeated after this long
  litTop: 110,        // [J] brightness (0 to 255) of the picture's brightest parts that proves the light is on
  hairL: 45,          // [J] CIELAB L* below which a pixel can be dark hair
  hairMin: 0.2, skinMin: 0.08, // [J] shares of the middle box that must look like hair, or like skin, before a picture counts
});

/**
 * Is a head in the picture at all? Without this a sharp, well-lit ceiling would pass every other check. Dark hair is
 * looked for as dark pixels; skin by its colour (the hue band of js/scalp.js FRAME_CUT). A dark table can still pass:
 * the person confirms every picture on the result.
 */
export function headHere(data, w, h, view, tone = 'darker') {
  const b = SC.boxOf(w, h), F = SC.FRAME_CUT; let hair = 0, skin = 0, n = 0;
  for (let y = b.y; y < b.y + b.h; y += 2) for (let x = b.x; x < b.x + b.w; x += 2) {
    const i = (y * w + x) * 4, [L, a, bb] = lab(data[i], data[i + 1], data[i + 2]), c = Math.hypot(a, bb), hue = (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360; n++;
    if (L < LIVE.hairL && c < 22) hair++; else if (c >= F.chromaMin && hue >= F.hueLo && hue <= F.hueHi) skin++;
  }
  hair /= n; skin /= n;
  const edge = !SC.viewById(view)?.measure.length; // hairline and temples need skin beside the hair
  if (tone === 'darker') return hair >= LIVE.hairMin && (!edge || skin >= LIVE.skinMin);
  return skin >= LIVE.skinMin;
}

/**
 * Focus of the hair alone, for pictures that are part skin: SC.sharpness's measure (Laplacian variance over the picture's
 * own spread), taken only from pixels at least three away from the border between the darker and lighter halves.
 */
export function hairSharp(data, w, h, tone = 'darker') {
  const g = SC.toGrey(data, w, h), o = SC.otsu(g); if (!o) return 0; const cut = o.t + 0.5, side = i => (tone === 'lighter' ? g[i] >= cut : g[i] < cut);
  let n = 0, a = 0, b = 0, m = 0, v = 0;
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const i = y * w + x; if (!side(i) || !side(i - 3) || !side(i + 3) || !side(i - 3 * w) || !side(i + 3 * w)) continue;
    const l = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i]; a += l; b += l * l; m += g[i]; v += g[i] * g[i]; n++; }
  if (n < w * h * 0.05) return 0; const spread = v / n - (m / n) ** 2; return spread < 4 ? 0 : (b / n - (a / n) ** 2) / spread;
}
/**
 * SC.quality for a live look. On the hairline and temples half the picture is skin and half is hair; that big step makes
 * the picture's own spread so large that a sharp photo scores as blurred. There focus is read from the hair instead,
 * against the same cut-off, and only the blur answer changes.
 */
export function judge(data, w, h, view, tone) {
  let q = SC.quality(data, w, h, null, { view, tone });
  // Black hair is not a dark room: when the lit parts of the picture are bright enough, black pixels alone do not stop it.
  if (tone === 'darker' && q.light?.top >= LIVE.litTop) { const issues = q.issues.filter(i => i.id !== 'dark'); q = { ...q, issues, ok: !issues.some(i => i.stop) }; }
  if (SC.viewById(view)?.measure.length) return q;
  const sharp = +hairSharp(data, w, h, tone).toFixed(4), issues = q.issues.filter(i => i.id !== 'blur');
  if (sharp < SC.CUT.sharpMin) issues.push({ id: 'blur', stop: true, text: CUE.blur });
  return { ...q, sharp, issues, ok: !issues.some(i => i.stop) };
}

const CUE = Object.freeze({
  lost: 'Bring your hair into view.', framing: 'A little closer.', blur: 'Hold still.', dark: 'Too dark. Find more light.', bright: 'Too bright. Move away from the light.', move: 'Hold still.', good: 'Good. Keep still.',
});
/** One look → { ready, id, text }: the single most useful thing to say now. Light first, then place, then stillness. */
export function cue({ q, here, move }) {
  const has = id => q?.issues?.some(i => i.id === id && i.stop), say = id => ({ ready: id === 'good', id, text: CUE[id] });
  if (has('dark')) return say('dark'); if (has('bright')) return say('bright');
  if (!here) return say('lost'); if (has('framing')) return say('framing');
  if (!(move <= SC.CUT.stillMax)) return say('move'); if (has('blur') || !q?.ok) return say('blur');
  return say('good');
}
export const CUES = CUE;
/** Should this cue be spoken now? last: { id, at } of the cue spoken before. */
export const speakNow = (id, last, now) => !last || (id !== last.id ? now - last.at >= LIVE.cueGapMs : id !== 'good' && now - last.at >= LIVE.cueAgainMs);

/**
 * The visible scalp in the middle box, for the live outline: { box, mask (Uint8, box size), rows } or { why }. Uses the
 * same split of hair from scalp as SC.estimate, and is empty whenever that would give no reading, so nothing is outlined
 * that was not told apart. rows (parting only): [y, x0, x1] of the parting on each row, box pixels.
 */
export function scalpMask(data, w, h, view, tone) {
  const est = SC.estimate(data, w, h, view, tone); if (est.share == null) return { why: est.why || 'none' };
  const grey = SC.toGrey(data, w, h), b = SC.boxOf(w, h), vals = new Float32Array(b.w * b.h);
  for (let y = 0, k = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, k++) vals[k] = grey[(b.y + y) * w + b.x + x];
  const cut = SC.otsu(vals).t + 0.5, mask = new Uint8Array(vals.length), rows = [];
  for (let i = 0; i < vals.length; i++) mask[i] = (tone === 'darker' ? vals[i] >= cut : vals[i] < cut) ? 1 : 0;
  if (view === 'parting' && est.width != null) for (let y = 0; y < b.h; y++) {
    let best = null, x = 0; while (x < b.w) { if (!mask[y * b.w + x]) { x++; continue; } let e = x; while (e < b.w && (mask[y * b.w + e] || mask[y * b.w + e + 1])) e++; if (e > b.w * 0.25 && x < b.w * 0.75 && (!best || e - x > best[2] - best[1])) best = [y, x, e]; x = e; }
    if (best) rows.push(best);
  }
  return { box: b, mask, rows, est };
}

/**
 * What the scan found, in words: [{ id, name, where, word, value (0-100 for the ring, or null), layer }]. Only light specks
 * and shine are readings of this picture; the parting is only ever compared with the member's own earlier one.
 * shots: [{ view, est, skin }]; before: view → last comparable saved scan or null.
 */
export function found(shots = [], before = () => null) {
  const out = [], read = shots.filter(s => s.skin && !s.skin.why).sort((a, b) => (b.skin.flakes ?? 0) - (a.skin.flakes ?? 0));
  const lines = s => SC.readout(s.view, null, s.skin, {}).lines, at = s => SC.viewById(s.view).short;
  const f = read[0], sh = [...read].sort((a, b) => (b.skin.shine ?? 0) - (a.skin.shine ?? 0))[0];
  if (f?.skin.flakes >= SC.BANDS.flakes[0][0]) out.push({ id: 'specks', name: 'Light specks', where: at(f), word: lines(f).find(l => l.id === 'flakes').word, value: Math.min(100, f.skin.flakes / 6 * 100), layer: 'scalpskin' });
  if (sh?.skin.shine >= SC.BANDS.shine[0][0]) out.push({ id: 'shine', name: 'Shine', where: at(sh), word: lines(sh).find(l => l.id === 'shine').word.replace(/ of shine/, ''), value: Math.min(100, sh.skin.shine / 10 * 100), layer: 'scalpskin' });
  const p = shots.find(s => s.view === 'parting' && s.est?.width != null);
  if (p) { const b = before('parting'), c = b ? SC.change(b, { measures: p.est }).find(x => x.id === 'width') : null;
    out.push({ id: 'parting', name: 'Parting', where: c ? 'Since last time' : 'Your start', word: c ? { same: 'Same', wider: 'Looks wider', narrower: 'Looks narrower' }[c.dir] : 'Compare next month', value: null, layer: 'hair' }); }
  return out;
}

/** The result's heading. "Nothing stood out" only when every photo meant for scalp skin was read (1 Jan 2027). */
export function heading(shots = [], areas = found(shots)) {
  if (areas.some(a => a.value != null)) return 'Areas to work on';
  const meant = shots.filter(s => s.skin && s.skin.why !== 'none'), read = meant.filter(s => !s.skin.why);
  return !read.length ? 'Scalp skin not read this time' : read.length < meant.length ? 'Some of your scalp could not be read' : 'Nothing stood out';
}

/** The plan as two short tick lists. plan: SC.scalpPlan(). Titles only; the full text sits behind each one. */
export function routine(plan = {}, max = 4) {
  const all = ['care', 'food', 'habits', 'moves'].flatMap(k => plan[k] || []), pick = ids => ids.map(id => all.find(c => c.id === id)).filter(Boolean);
  const wash = pick(['wash', 'flakes', 'condition', 'gentle', 'swim', 'heat', 'frizz']).slice(0, max);
  const daily = pick(['massage', 'eatEnough', 'dishes', 'ironFood', 'tight', 'stress', 'breath', 'sleep', 'sun', 'move', 'activityHold']).slice(0, max);
  return { wash, daily, doctor: plan.doctor || [], photo: pick(['photoFlakes', 'photoShine']) };
}
