// One anatomical asset registry (QK's laboratory brief §6, 18 Dec 2026). Every model file the app ships is listed here
// once, with where it came from, its licence, what was changed, who reviewed it, what it shows and what to fall back to.
// Training, Performance Lab, Rehab, body composition, brain, heart, longevity and nutrition read from
// this one list (assetFor / usable), so a licence or review change is made in one place.
//
// Records behind it: docs/anatomy/asset-licenses.md, docs/anatomy/asset-register.md, models/*/LICENCE.md,
// models/*/MODIFICATIONS.md, models/atlas-v2/CREDITS.md. Missing structures: docs/anatomy/missing-structures.md.
// tests/twin-lab.test.mjs checks that every file in models/ is listed here exactly once and that an asset whose licence
// is not verified can only be reached behind a switch that is off by default.
//
// Simplified geometry is never relabelled as a clinical model: every entry is 'reference' or 'illustration'.

const BP3D = Object.freeze({ source: 'BodyParts3D 4.0, Database Center for Life Science (DBCLS)', author: 'DBCLS', licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/', licencePage: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html',
  licenceVerified: true, licenceChecked: '2026-12-17', identifiers: 'BodyParts3D FJ file ids and English part names (FMA-based)' });

export const REVIEW = Object.freeze({
  none: 'Not reviewed',
  physio: 'Plain-language text reviewed by a physiotherapist',
  clinical: 'Needs clinical review before release',
  rights: 'Needs a rights review before release',
});

export const ASSETS = Object.freeze([
  { id: 'skeleton', files: ['models/skeleton/skeleton.glb', 'models/skeleton/skeleton-medium.glb', 'models/skeleton/skeleton-low.glb', 'models/skeleton/manifest.json'],
    ...BP3D, kind: 'reference', structures: ['bone', 'joint', 'cartilage (costal, discs)'], modification: 'models/skeleton/MODIFICATIONS.md items 1-8',
    review: 'physio', resolution: '206k / 132k / 78k triangles (high / medium / low)', fallback: 'Flat drawing and the parts list when WebGL 2 is missing',
    gate: 'anatomyViewer (on)', usedBy: ['training', 'perflab', 'rehab', 'body', 'longevity'] },
  { id: 'muscles', files: ['models/skeleton/muscles-high.glb', 'models/skeleton/muscles-medium.glb', 'models/skeleton/muscles-low.glb'],
    ...BP3D, kind: 'reference', structures: ['superficial muscle', 'deep muscle'], modification: 'models/skeleton/MODIFICATIONS.md items 9-10',
    review: 'physio', resolution: '99 muscles each side, 198 meshes; 91k / 50k / 28k triangles', fallback: 'Bones only on the lightest phones',
    gate: 'anatomyViewer (on)', usedBy: ['training', 'perflab', 'rehab', 'body'] },
  { id: 'organs', files: ['models/skeleton/organs-high.glb', 'models/skeleton/organs-medium.glb', 'models/skeleton/organs-low.glb'],
    ...BP3D, kind: 'reference', structures: ['organs', 'digestive tract (stomach, intestines, liver)'], modification: 'models/skeleton/MODIFICATIONS.md item 11',
    review: 'clinical', resolution: '8 organs, 87 meshes; 1.02 / 0.59 / 0.33 MB', fallback: 'Text guide without the organ layer',
    gate: 'organViews (js/organs.js)', usedBy: ['nutrition', 'longevity'] },
  { id: 'heart', files: ['models/heart/heart.glb', 'models/heart/parts.txt'],
    ...BP3D, kind: 'illustration', structures: ['heart', 'great vessels', 'coronary arteries and veins'], modification: 'models/heart/MODIFICATIONS.md',
    review: 'none', resolution: '69 parts, 24k triangles, 0.58 MB', fallback: 'Flat heart drawing',
    gate: 'heartIllustration (on)', usedBy: ['cardio'] },
  { id: 'atlas-body', files: ['models/atlas-v2/body.bin', 'models/atlas-v2/tissue.bin', 'models/atlas-v2/meal.bin'],
    source: 'QK Atlas package: BodyParts3D low-resolution variants plus original schematic organs, vessels, tissue layers and meal geometry', author: 'BodyParts3D (DBCLS); originals by the package author',
    licence: 'CC BY 4.0 (BodyParts3D parts); original illustrations supplied with the package', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/', licenceVerified: true, licenceChecked: '2026-12-18 (QK confirmed the rights, 18 Dec 2026)',
    identifiers: 'Segment indices only, no anatomical ids for the schematic parts', kind: 'illustration', structures: ['external surface', 'schematic organs and vessels', 'skin and scalp layers', 'food'],
    modification: 'models/atlas-v2/CREDITS.md "Atlas preview changes", "Atlas additions"', review: 'none', resolution: '5.4 / 5.4 / 3.0 MB packed', fallback: 'Atlas off: the app\'s own viewer',
    gate: 'retired', usedBy: [] }, // retired 19 Dec 2026 (QK final brief): kept here for the licence record, never shipped
  { id: 'atlas-brain', files: ['models/atlas-v2/brain.bin', 'models/atlas-v2/deep.bin'],
    source: 'FreeSurfer fsaverage5 cortical surface (via nilearn) and ENIGMA Toolbox subcortical surfaces (fsa5_with_sctx)', author: 'FreeSurfer / nilearn developers; ENIGMA Toolbox (saratheriver)',
    licence: 'nilearn BSD-3 (redistribution of the data files); fsaverage template rights confirmed by QK on 18 Dec 2026. ENIGMA Toolbox BSD-3', licenceUrl: 'https://github.com/nilearn/nilearn/blob/main/LICENSE', licenceVerified: true, licenceChecked: '2026-12-18 (QK confirmed the rights, 18 Dec 2026)',
    identifiers: 'Approximate teaching regions from aparc / aparc_aseg labels', kind: 'illustration', structures: ['cortex (approximate regions)', 'deep brain structures'],
    modification: 'models/atlas-v2/CREDITS.md "Cortical surface"', review: 'none', resolution: '1.6 / 2.8 MB packed', fallback: 'Brain regions as a list with plain-language text',
    gate: 'retired', usedBy: [] }, // retired 19 Dec 2026, as above
  { id: 'pose-models', files: ['models/pose_landmarker_lite.task', 'models/pose_landmarker_full.task', 'models/pose_landmarker_heavy.task'],
    source: 'Google MediaPipe Pose Landmarker', author: 'Google', licence: 'Apache-2.0', licenceUrl: 'https://www.apache.org/licenses/LICENSE-2.0', licenceVerified: true, licenceChecked: '2026-12-11',
    identifiers: '33 BlazePose landmarks', kind: 'reference', structures: ['body landmarks (tracking, not anatomy)'], modification: 'None (shipped as published)',
    review: 'none', resolution: '5.8 / 9.4 / 30.7 MB', fallback: 'Manual logging when the camera is not used', gate: 'none (camera features)', usedBy: ['training', 'perflab', 'rehab'] },
  { id: 'twin-body', files: ['models/twin/person.bin', 'models/twin/skin-m.webp', 'models/twin/skin-w.webp', 'models/twin/wear-m.webp', 'models/twin/wear-w.webp', 'models/twin/hair-short.webp', 'models/twin/hair-tied.webp', 'models/twin/hair-long.webp', 'models/twin/lashes.webp', 'models/twin/brows.webp', 'models/twin/shoes.webp', 'models/twin/eye.webp'],
    source: 'MakeHuman base mesh, targets and rig (github.com/makehumancommunity/makehuman, commit a8bc2d54)', author: 'MakeHuman team (Data Collection AB, Joel Palmius, Jonas Hauquier)', licence: 'CC0 1.0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    licencePage: 'https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md', licenceVerified: true, licenceChecked: '2026-12-27', identifiers: 'Outer body only: no anatomical ids', kind: 'illustration',
    structures: ['external surface of a dressed person (head, arms, hands, clothes, hair or headscarf)'], modification: 'models/twin/LICENCE.md', review: 'none', resolution: '65k triangles, 1.9 MB, and 1 MB of pictures', fallback: 'A drawn outline with the same labels; also shown until the member adds their own photo', gate: 'none (Home twin)', usedBy: ['home'] },
  { id: 'twin-human', files: ['models/twin/human.bin'],
    ...BP3D, kind: 'illustration', structures: ['bone', 'superficial muscle', 'deep muscle'], modification: 'models/twin/LICENCE.md, "Muscles and bones": posed and fitted to the MakeHuman body; rectus abdominis and latissimus dorsi are drawn, not from the dataset',
    review: 'none', resolution: '16 bone groups (no skull) and 202 muscles, 2.8 MB', fallback: 'A drawn outline with the same labels', gate: 'none (Home twin)', usedBy: ['home'] },
  { id: 'twin-shell', files: ['models/twin/shell.bin'],
    source: 'MakeHuman base mesh, targets and rig (github.com/makehumancommunity/makehuman, commit a8bc2d54)', author: 'MakeHuman team (Data Collection AB, Joel Palmius, Jonas Hauquier)', licence: 'CC0 1.0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    licencePage: 'https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md', licenceVerified: true, licenceChecked: '2026-12-27', identifiers: 'Outer body only: no anatomical ids', kind: 'illustration',
    structures: ['external surface of the body, drawn as a clear outline'], modification: 'models/twin/LICENCE.md', review: 'none', resolution: '1 MB', fallback: 'A drawn outline with the same labels', gate: 'none (Home twin)', usedBy: ['home'] },
  { id: 'face-model', files: ['models/face_landmarker.task'],
    source: 'Google MediaPipe Face Landmarker', author: 'Google', licence: 'Apache-2.0', licenceUrl: 'https://www.apache.org/licenses/LICENSE-2.0', licenceVerified: true, licenceChecked: '2026-12-11',
    identifiers: '478 face landmarks', kind: 'reference', structures: ['face landmarks (photo framing, not anatomy)'], modification: 'None (shipped as published)',
    review: 'none', resolution: '3.8 MB', fallback: 'Photo check without landmark framing', gate: 'none (skin photo check)', usedBy: ['skin'] },
  { id: 'photo-check', files: ['models/photo-check/model.json', 'models/photo-check/weights.bin'],
    source: 'NSFWJS 4.4.0, MobileNetV2 (npm nsfwjs; model from github.com/GantMan/nsfw_model)', author: 'Infinite Red, Inc. and the nsfw_model developers', licence: 'MIT', licenceUrl: 'https://opensource.org/license/mit', licenceVerified: true, licenceChecked: '2027-01-01',
    identifiers: 'Five picture classes: drawing, hentai, neutral, porn, sexy', kind: 'reference', structures: ['whole picture (nudity check, not anatomy)'], modification: 'Unpacked from its JavaScript wrapper, numbers unchanged (models/photo-check/LICENCE.md)',
    review: 'none', resolution: '2.7 MB', fallback: 'The photo is not shared', gate: 'clubFriends (off)', usedBy: ['community'] },
  { id: 'knee-drawing', files: [], code: 'js/twin/knee.js',
    source: 'Drawn in code: sagittal knee with roll-and-glide from the bend angle', author: 'Shred', licence: 'Own work', licenceUrl: '', licenceVerified: true, licenceChecked: '2026-12-18',
    identifiers: 'Femur, tibia, patella, patellar and quadriceps tendons, ACL, PCL, menisci', kind: 'illustration', structures: ['joint', 'ligament', 'tendon', 'cartilage', 'meniscus'],
    modification: 'Not applicable', review: 'clinical', resolution: 'Vector', fallback: 'Text description of the knee', gate: 'kneeModel (on)', usedBy: ['rehab'] },
  { id: 'joint-drawings', files: [], code: 'js/twin/joint-drawings.js',
    source: 'Drawn in code: side views of the hip, ankle, shoulder, elbow, wrist, lower back and neck, moved through AAOS typical ranges (Norkin and White 2016)', author: 'Shred', licence: 'Own work', licenceUrl: '', licenceVerified: true, licenceChecked: '2026-12-18',
    identifiers: 'Plain-language names of bones, cartilage, ligaments, tendons and spinal nerves per joint', kind: 'illustration', structures: ['joint', 'ligament', 'tendon', 'cartilage', 'disc', 'nerve'],
    modification: 'Not applicable', review: 'clinical', resolution: 'Vector', fallback: 'Text description of the joint', gate: 'kneeModel (on)', usedBy: ['rehab'] },
]);

/** The registry entry for an asset id or for a shipped file path. */
export function assetFor(idOrPath) { return ASSETS.find(a => a.id === idOrPath || a.files.includes(idOrPath) || a.code === idOrPath) || null; }

/** May this asset appear in a release build? Only with a verified licence and no open rights review. */
export function usable(idOrPath) { const a = assetFor(idOrPath); return !!a && a.gate !== 'retired' && a.licenceVerified && a.review !== 'rights'; }

/** Paths no client may load (QK final brief, 19 Dec 2026: Atlas and the generic skin/scalp cross-section are retired).
 *  sw.js refuses them and tools/build-native-web.mjs leaves them out of the iPhone bundle. Shared models stay. */
export const RETIRED_PATHS = Object.freeze(['models/atlas-v2/', 'js/atlas-v2/', 'js/skin3d.js', 'js/skin3d-worker.js']);
export function isRetiredPath(p) {
  const s = String(p || '').replace(/\\/g, '/').replace(/^\.?\//, '');
  return RETIRED_PATHS.some(r => s.startsWith(r) || (r.endsWith('/') && s === r.slice(0, -1))); // a folder matches with or without its slash
}

/** Which assets a department may draw on. */
export function forDepartment(dept) { return ASSETS.filter(a => a.usedBy.includes(dept)); }
