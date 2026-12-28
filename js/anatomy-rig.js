// The skeletal avatar's contract (QK movement brief, 15 Dec 2026, section 1 "Premium anatomical viewer").
//
// This file provides the rig mapping from the 33 pose landmarks to named bones, a locally generated articulated
// fallback (simple capsules with stable lengths, used when WebGL2 is not available), and the asset replacement
// contract a real model must meet. Since 15 Dec 2026 the real model is BodyParts3D (CC BY 4.0), drawn in 3D by
// js/skeleton3d.js from models/skeleton/; it passes checkAsset (tests/skeleton3d.test.mjs).
//
//  • Display only. The avatar's bones are FITTED to the measured landmarks with fixed segment lengths, so they may differ
//    from the measurement; nothing here is ever fed back into measurement, scoring, progression or clinical rules.
//    fitRig() returns a frozen object marked { display: true } and measurable() always says no.
//  • Bones whose landmarks were not seen are drawn as estimated (dimmed) and never invented range: they hold their
//    last seen pose instead of swinging.
//  • A perspective the camera did not record is labelled "Estimated view".
//  • Detailed anatomy is illustrative; it is never a scan of the person's own bones.
//
// Pure: no DOM. Tested by tests/anatomy-rig.test.mjs.
import { observe, OBS } from './move-contract.js';

export const RIG_VERSION = 'anatomy-rig-1';

/** Every bone the viewer draws: [name, from landmark, to landmark, group]. Midpoints use 'mid:a,b'. */
export const BONES = Object.freeze([
  ['skull', 'mid:7,8', 0, 'head'], ['cervicalSpine', 'mid:11,12', 'mid:7,8', 'spine'],
  ['thoracicSpine', 'mid:23,24', 'mid:11,12', 'spine'], ['lumbarSpine', 'mid:23,24', 'mid:23,24,11,12', 'spine'],
  ['ribcage', 'mid:11,12', 'mid:23,24,11,12', 'trunk'], ['pelvis', 23, 24, 'trunk'],
  ['clavicleL', 'mid:11,12', 11, 'shoulder'], ['clavicleR', 'mid:11,12', 12, 'shoulder'],
  ['scapulaL', 11, 'mid:11,23', 'shoulder'], ['scapulaR', 12, 'mid:12,24', 'shoulder'],
  ['humerusL', 11, 13, 'arm'], ['humerusR', 12, 14, 'arm'], ['forearmL', 13, 15, 'arm'], ['forearmR', 14, 16, 'arm'],
  ['handL', 15, 'mid:17,19', 'hand'], ['handR', 16, 'mid:18,20', 'hand'],
  ['femurL', 23, 25, 'leg'], ['femurR', 24, 26, 'leg'], ['tibiaL', 25, 27, 'leg'], ['tibiaR', 26, 28, 'leg'],
  ['footL', 29, 31, 'foot'], ['footR', 30, 32, 'foot'],
].map(([name, a, b, group]) => Object.freeze({ name, a, b, group })));

export const REQUIRED_GROUPS = ['head', 'spine', 'trunk', 'shoulder', 'arm', 'hand', 'leg', 'foot'];

const pt = (px, ref) => {
  if (typeof ref === 'number') return px[ref];
  const ids = ref.slice(4).split(',').map(Number), ps = ids.map(i => px[i]);
  if (ps.some(p => !p || !Number.isFinite(p.x))) return null;
  return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length, v: Math.min(...ps.map(p => p.v ?? p.visibility ?? 0)), inferred: ps.some(p => p.inferred) };
};

/** Stable segment lengths: the median over frames where both ends were really seen. */
export function segmentLengths(frames) {
  const out = {};
  for (const b of BONES) {
    const ls = frames.map(f => { const p = pt(f.px, b.a), q = pt(f.px, b.b); return observe(p) === OBS.VISIBLE && observe(q) === OBS.VISIBLE ? Math.hypot(q.x - p.x, q.y - p.y) : NaN; }).filter(Number.isFinite).sort((x, y) => x - y);
    out[b.name] = ls.length ? ls[Math.floor(ls.length / 2)] : null;
  }
  return out;
}

/**
 * Fit the avatar to one frame: each bone keeps its stable length and points the way the measured landmarks point.
 * prev: the previous fitted rig, so an unseen bone holds its last pose instead of flipping or swinging.
 */
export function fitRig(px, lengths, prev = null) {
  const bones = {};
  for (const b of BONES) {
    const p = pt(px, b.a), q = pt(px, b.b), seen = observe(p) === OBS.VISIBLE && observe(q) === OBS.VISIBLE;
    const L = lengths[b.name];
    if (seen && L) {
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      bones[b.name] = { from: { x: p.x, y: p.y }, to: { x: p.x + (q.x - p.x) / d * L, y: p.y + (q.y - p.y) / d * L }, estimated: false };
    } else if (prev?.bones?.[b.name]) bones[b.name] = { ...prev.bones[b.name], estimated: true }; // hold, dimmed
    else bones[b.name] = null; // never invented
  }
  return Object.freeze({ v: RIG_VERSION, display: true, bones: Object.freeze(bones) });
}

/** The avatar is for looking at. It is never a source of measurements. */
export const measurable = rig => !(rig && rig.display);

/** The label under the viewer. Only the recorded camera view is "Recorded"; any other angle is estimated. */
export const viewLabel = (recorded, shown) => (recorded === shown ? 'Recorded view' : 'Estimated view (one camera)');

/**
 * The asset replacement contract. A real anatomical model may replace the generated capsules only when its manifest
 * proves it can be shipped: source, licence that allows commercial use and redistribution, attribution text, a
 * modification record, a local file (no runtime CDN) and every required bone group present.
 */
export function checkAsset(m = {}) {
  const errs = [];
  for (const k of ['name', 'source', 'license', 'attribution', 'modifications', 'file']) if (!m[k]) errs.push(`missing ${k}`);
  if (m.commercialUse !== true) errs.push('licence does not allow commercial use');
  if (m.redistributable !== true) errs.push('licence does not allow redistribution');
  if (/^https?:/i.test(m.file || '')) errs.push('must be a local file, not a runtime download');
  const groups = new Set((m.bones || []).map(n => BONES.find(b => b.name === n)?.group).filter(Boolean));
  for (const g of REQUIRED_GROUPS) if (!groups.has(g)) errs.push(`no ${g} bones mapped`);
  return { ok: !errs.length, errs };
}

/** The asset in use today: the locally generated articulated fallback. */
export const FALLBACK_ASSET = Object.freeze({ name: 'Shred articulated skeleton (generated)', source: 'generated in js/anatomy-rig.js', license: 'Shred own work',
  attribution: 'Shred', modifications: 'none', file: 'js/anatomy-rig.js', commercialUse: true, redistributable: true, bones: BONES.map(b => b.name), illustrative: true });

/**
 * "Muscles targeted" for education only, from the exercise library's own muscle list. The library lists main muscle
 * groups only; secondary and stabilising groups are not reviewed yet, so they are left empty rather than guessed.
 * Nothing here comes from the video: no muscle activity, fatigue or tissue load is inferred from how a rep looked.
 */
export function musclesFor(item) {
  if (!item?.muscles?.length) return null;
  return { primary: [...item.muscles], secondary: [], stabilising: [], reviewed: false, note: 'Main muscles worked, from the exercise guide. Not measured from your video.' };
}
