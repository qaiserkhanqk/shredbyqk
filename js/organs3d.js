// Organ meshes for the anatomy viewer's organ layer (organ layer brief, 17 Dec 2026). Reference anatomy only:
// BodyParts3D 4.0, part-of set (CC BY 4.0), built by tools/build-organs.mjs into models/skeleton/organs-<lod>.glb.
//
// Behind ORGAN_FLAGS.organViews (js/organs.js), ON since 18 Dec 2026 (QK). When it is turned off: While it is off the viewer never fetches the organ file,
// offers no Organs button and draws exactly what it drew before. Organ views still need clinical review before the
// switch can ever go on. Nothing here reads or writes a measurement, a result or a plan.
//
// Each entry is one GLB mesh: the BodyParts3D element files (FJ ids) joined into it, the rig segments it follows
// (torso, lumbar, pelvis, neck: the trunk moves the organs, they do not move on their own), and for paired files the
// side the file is labelled with, which the build checks against the geometry (+X is the body's left).
// Element choice, 17 Dec 2026 (MODIFICATIONS.md item 10): outer surfaces only. Duplicate shells in the part-of set were
// left out (liver FJ2409 repeats FJ2822; the large-intestine "organ component" files FJ2568-FJ2570 repeat the colon
// segments; pancreas FJ2629 repeats FJ1895), as were vessels and ducts inside an organ.

/** Small-intestine zones in the part-of set: duodenum FJ2573, then FJ2574-FJ2628 (jejunum and ileum), less the ileocaecal junction FJ2599 (large intestine). */
const SMALL_INTESTINE = ['FJ2573', ...Array.from({ length: 2628 - 2574 + 1 }, (_, i) => `FJ${2574 + i}`).filter(f => f !== 'FJ2599')];

export const ORGAN_MESHES = Object.freeze([
  { mesh: 'liver', organ: 'liver', fj: ['FJ2816', 'FJ2818', 'FJ2819', 'FJ2820', 'FJ2821', 'FJ2822', 'FJ2823', 'FJ2824'], segs: ['torso', 'lumbar'] }, // caudate lobe + 7 hepatovenous subsectors
  { mesh: 'gallbladder', organ: 'gallbladder', fj: ['FJ2817'], segs: ['torso', 'lumbar'] },
  { mesh: 'stomach', organ: 'stomach', fj: ['FJ2564'], segs: ['torso', 'lumbar'] },
  { mesh: 'pancreas', organ: 'pancreas', fj: ['FJ1895'], segs: ['torso', 'lumbar'] },
  { mesh: 'kidneys|R', organ: 'kidneys', fj: ['FJ3147'], side: { FJ3147: 'R' }, segs: ['torso', 'lumbar'] },
  { mesh: 'kidneys|L', organ: 'kidneys', fj: ['FJ3145'], side: { FJ3145: 'L' }, segs: ['torso', 'lumbar'] },
  { mesh: 'small intestine', organ: 'small intestine', fj: SMALL_INTESTINE, segs: ['lumbar', 'pelvis'] },
  // ascending, transverse, descending (with sigmoid) colon, rectum, ileocaecal junction
  { mesh: 'large intestine', organ: 'large intestine', fj: ['FJ2566', 'FJ2572', 'FJ2567', 'FJ2571', 'FJ2599'], segs: ['torso', 'lumbar', 'pelvis'] },
  // ascending aorta, arch, brachiocephalic trunk, common carotid and subclavian arteries
  { mesh: 'arteries|chest', organ: 'arteries', fj: ['FJ3413', 'FJ3411', 'FJ3417', 'FJ3564', 'FJ3483', 'FJ3579', 'FJ3479'],
    side: { FJ3564: 'R', FJ3483: 'L', FJ3579: 'R', FJ3479: 'L' }, segs: ['torso', 'neck'] },
  // descending aorta (thoracic and abdominal), common, external and internal iliac arteries
  { mesh: 'arteries|abdomen', organ: 'arteries', fj: ['FJ3427', 'FJ3565', 'FJ3464', 'FJ3567', 'FJ3466', 'FJ3569', 'FJ3468'],
    side: { FJ3565: 'R', FJ3464: 'L', FJ3567: 'R', FJ3466: 'L', FJ3569: 'R', FJ3468: 'L' }, segs: ['torso', 'lumbar', 'pelvis'] },
]);
/** Organ (js/organs.js ORGAN_ASSETS key) of a GLB mesh name: 'kidneys|L' → 'kidneys'. */
export const organOf = mesh => String(mesh).split('|')[0];
/** Organs that have a mesh in the bundled file. The thyroid gland is not in BodyParts3D 4.0 (either set); the heart is built on its own branch. */
export const BUILT_ORGANS = Object.freeze([...new Set(ORGAN_MESHES.map(m => m.organ))]);

/**
 * Organ colours: muted natural tones, each set apart from the bone ivory and the muscle reds (js/skeleton3d.js
 * MUSCLE_COLORS) so the layer reads as its own. Display only.
 */
export const ORGAN_COLORS = Object.freeze({
  liver: [0.46, 0.20, 0.15], gallbladder: [0.34, 0.44, 0.24], stomach: [0.78, 0.56, 0.50], pancreas: [0.84, 0.70, 0.48],
  kidneys: [0.56, 0.27, 0.23], 'small intestine': [0.84, 0.62, 0.54], 'large intestine': [0.70, 0.54, 0.43], arteries: [0.74, 0.15, 0.15],
});
export const organColour = mesh => ORGAN_COLORS[organOf(mesh)] || [0.7, 0.6, 0.55];
/** How see-through the muscles are while organs are shown, so the organs inside the trunk stay visible. [J] */
export const MUSCLE_ALPHA_WITH_ORGANS = 0.22;

export const ORGANS_URL = lod => `models/skeleton/organs-${lod || 'high'}.glb`;
/** Fetch and parse organs-<lod>.glb (parse: skeleton3d parseGLB). Only called while organViews is on. */
export async function loadOrgans({ fetchFn = globalThis.fetch, base = '', lod = 'high', parse }) {
  const r = await fetchFn(base + ORGANS_URL(lod));
  if (!r.ok) throw new Error(`Organs not available (${r.status}).`);
  return parse(await r.arrayBuffer());
}
