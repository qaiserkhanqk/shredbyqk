# Modification record: BodyParts3D → `skeleton.glb`

Built on 15 Dec 2026 by `tools/build-skeleton.mjs` from BodyParts3D 4.0 (`partof_BP3D_4.0_obj_99.zip`, the
99 % polygon-reduced PART-OF set). The raw download was deleted after conversion and is not in this repository.

1. **Selection.** Kept 237 bone meshes chosen by English part name from `partof_element_parts.txt`: skull bones and
   mandible, hyoid, cervical, thoracic and lumbar vertebrae with intervertebral discs, sacrum, ribs, costal cartilages,
   sternum (manubrium, body, xiphoid), clavicles, scapulae, hip bones, humerus, radius, ulna, carpals, metacarpals,
   finger phalanges, femur, patella, tibia, fibula, tarsals, metatarsals and toe phalanges. Every other organ was left
   out (two non-bone matches, the iliotibial tract and levator scapulae, were removed by hand).
2. **Axes and units.** Converted from millimetres (+x body left, −y front, +z up) to metres (+X body left, +Y up,
   +Z front).
3. **Simplification.** Each bone simplified with meshoptimizer (MIT licence; edge collapse, target error 5 %) to at
   most 2,600 triangles; ribs, vertebrae, hand and foot bones to at most 1,100; costal cartilages to 500; bones hidden
   inside the skull and the discs to 700. Long bones (femur, tibia, humerus and so on) were already below the cap and
   kept every triangle. 581,080 → 206,172 triangles.
4. **Normals.** Recomputed as smooth, area-weighted vertex normals.
5. **Grouping.** Bones merged into 17 rigid display segments (pelvis, lumbar spine, rib cage with shoulder girdle and
   thoracic spine, neck, skull, and upper arm, forearm, hand, thigh with patella, shin, foot on each side). Bone shapes,
   sizes and positions within a segment are unchanged.
6. **Joint centres.** Measured from the bones (femoral and humeral heads, knee and elbow gaps, talus, lunate,
   metacarpal heads, toe tips, calcaneus, temporal and nasal bones, vertebral bodies) and stored in `manifest.json`.
7. **Format.** Written as one glTF 2.0 binary (`skeleton.glb`, one mesh per segment, no extensions) with the CC BY
   attribution in `asset.copyright`.
8. **Lighter levels (15 Dec 2026).** `skeleton-medium.glb` (about 132,000 triangles, 3.3 MB) and `skeleton-low.glb`
   (about 78,000, 2.2 MB) are the same bones, segments and joint centres, simplified further (every per-bone triangle
   cap × 0.45 and × 0.18, and no bone above 2,600). Phones with fewer cores or little memory load them
   (`js/skeleton3d.js` `pickLod`). Same licence and attribution.
9. **Muscles (15 Dec 2026).** `muscles-high.glb`, `muscles-medium.glb` and `muscles-low.glb` hold 42 muscles on
   each side (84 meshes) from the BodyParts3D 4.0 is-a set (`isa_BP3D_4.0_obj_99.zip`; only the 84 files listed in
   `js/muscles3d.js` were taken, by byte-range requests, the rest of the archive was not downloaded). Same body, axes
   and units as the bones, so no refitting. Vertices repeated along seams were joined, each muscle was simplified with
   meshoptimizer (at most 1,100 / 600 / 330 triangles; target error 8 % / 20 % / 35 %; 562,336 → 91,140 / 50,330 /
   27,662 triangles; 2.3 / 1.3 / 0.8 MB) and normals recomputed. Each vertex carries the two body segments it follows
   and a blend weight (custom glTF attributes `_SEGS`, `_WEIGHT`; segment names in the node's `extras.segs`), worked
   out from its distance to the nearest bone of each segment, so a muscle that crosses a joint bends with it. Shapes
   are not otherwise changed. Same licence and attribution; loaded only when someone turns "Show muscles" on.

Rebuild:

```bash
node tools/build-skeleton.mjs <folder of FJ*.obj> tools/skeleton-bones.tsv <meshoptimizer/index.js>
node tools/build-skeleton.mjs <same three> models/skeleton 2600 medium 0.45
node tools/build-skeleton.mjs <same three> models/skeleton 2600 low 0.18
```

Muscles (needs `skeleton.glb` and `manifest.json` in place; folder of the 84 FJ*.obj files named in `js/muscles3d.js`):

```bash
node tools/build-muscles.mjs <folder of FJ*.obj> <meshoptimizer/index.js> models/skeleton high
node tools/build-muscles.mjs <same two> models/skeleton medium
node tools/build-muscles.mjs <same two> models/skeleton low
```

The full model rebuilt on 15 Dec 2026 matched the committed `skeleton.glb` byte for byte.
