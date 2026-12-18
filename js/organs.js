// Private organ views (Connected coaching brief, Longevity / Brain / Gut sections, 17 Dec 2026).
// SWITCHED ON 18 Dec 2026 (QK: "turn it on"). Organ meshes are bundled since 17 Dec 2026 (models/skeleton/organs-*.glb,
// js/organs3d.js) for the anatomy viewer's organ layer; organs can be tapped, and the gut organs show foods that help
// (js/gutguide.js). The wording is evidence-checked (docs/gut/evidence-check-2026-12-18.md) and still awaits clinical review. The rest of this file is the part that does not need meshes: which
// reviewed blood results relate to which organ, shown as the person's actual results (value, unit, date, source),
// kept apart from the anatomy. No inferred plaque, blockage, organ age, region growth or heat map, ever.
export const ORGAN_FLAGS = Object.freeze({ organViews: true }); // QK, 18 Dec 2026

/**
 * Organ assets. available is true only when a mesh is bundled with its licence checked. 17 Dec 2026: the BodyParts3D
 * 4.0 part-of set (CC BY 4.0, the same source as the bones) is bundled for the organs below (models/skeleton/organs-*.glb,
 * tools/build-organs.mjs). The thyroid gland is not in BodyParts3D 4.0 (neither set); the heart is built on its own
 * branch (models/heart/) and stays unavailable here until that is merged.
 */
export const ORGAN_ASSETS = Object.freeze({
  heart: { name: 'Heart', available: false, candidate: 'built on branch claude/sources-research-f2a0df (models/heart/), not merged here' },
  arteries: { name: 'Main arteries', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  kidneys: { name: 'Kidneys', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  liver: { name: 'Liver', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  pancreas: { name: 'Pancreas', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  stomach: { name: 'Stomach', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  gallbladder: { name: 'Gallbladder', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  'small intestine': { name: 'Small intestine', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  'large intestine': { name: 'Large intestine', available: true, candidate: 'bundled (models/skeleton/organs-*.glb, BodyParts3D 4.0 partof set)' },
  thyroid: { name: 'Thyroid', available: false, candidate: 'not in BodyParts3D 4.0 (checked 17 Dec 2026); source still to find' },
  brain: { name: 'Brain', available: false, candidate: 'Human Reference Atlas (HuBMAP), licence to check per organ' },
  muscle: { name: 'Skeletal muscle', available: true, candidate: 'bundled (models/skeleton/muscles-*.glb)' },
});

/**
 * Which blood result relates to which organ, in plain words. Ids are js/bloodread.js marker ids. The links are
 * textbook physiology (where the marker is made, cleared or acts), pending clinical review of the wording.
 */
export const RESULT_LINKS = Object.freeze({
  ldl: { organs: ['arteries', 'liver'], why: 'LDL cholesterol travels in the blood and is cleared mainly by the liver.' },
  hdl: { organs: ['arteries', 'liver'], why: 'HDL cholesterol carries cholesterol back to the liver.' },
  glucose: { organs: ['pancreas', 'liver', 'muscle'], why: 'The pancreas releases insulin; the liver and muscles store and use glucose.' },
  hba1c: { organs: ['pancreas', 'liver', 'muscle'], why: 'HbA1c reflects average blood glucose over about three months.' },
  creat: { organs: ['kidneys', 'muscle'], why: 'Creatinine comes from muscle and is cleared by the kidneys.' },
  egfr: { organs: ['kidneys'], why: 'eGFR is an estimate of how well the kidneys filter, worked out from creatinine.' },
  alt: { organs: ['liver'], why: 'ALT is an enzyme found mainly in the liver.' },
  tsh: { organs: ['thyroid'], why: 'TSH is the signal that tells the thyroid how much hormone to make.' },
});
export const REVIEW_STATUS = 'pending clinical review';

/** Can this organ be shown? Never true while the switch is off or the mesh is missing. */
export const canShow = (organ, flags = ORGAN_FLAGS) => !!(flags.organViews && ORGAN_ASSETS[organ]?.available);

/**
 * The person's own results for one organ: newest first, each with value, unit, date and source exactly as saved.
 * bloods: S.longevity.bloods ([{ id, at, value, unit, source }]). Nothing is computed from them.
 */
export function resultsFor(organ, bloods = []) {
  const ids = Object.entries(RESULT_LINKS).filter(([, v]) => v.organs.includes(organ)).map(([k]) => k);
  return bloods.filter(b => ids.includes(b.id) && Number.isFinite(b.at)).sort((a, b) => b.at - a.at)
    .map(b => ({ id: b.id, value: b.value ?? null, unit: b.unit || null, at: b.at, source: b.source || 'your entry', why: RESULT_LINKS[b.id].why }));
}

/** What an organ view would say right now: the asset state, the linked results, and the limits. */
export function organView(organ, { bloods = [], flags = ORGAN_FLAGS } = {}) {
  const a = ORGAN_ASSETS[organ]; if (!a) return null;
  return { organ, name: a.name, show: canShow(organ, flags), drawn: a.available, results: resultsFor(organ, bloods), review: REVIEW_STATUS,
    limits: 'Reference anatomy, not a picture of your organ. Your results are shown as they were reported, with their date and source. The app does not estimate plaque, blockage, organ age or damage.' };
}
