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
10. **More muscles (17 Dec 2026).** 55 muscles added on each side (198 meshes in all), from the full BodyParts3D 4.0
   is-a archive downloaded 17 Dec 2026 (142,717,267 bytes, SHA-256 `ac7d9ab0…504793`, server date 27 Nov 2026; full
   record in `docs/anatomy/asset-licenses.md`). Head and neck (sternocleidomastoid, three scalenes, splenius capitis),
   shoulder (levator scapulae, serratus anterior, pectoralis minor, supraspinatus, subscapularis, teres minor,
   coracobrachialis), hip and thigh (psoas major, iliacus, gluteus minimus, tensor fasciae latae, piriformis, obturator
   internus, quadratus femoris, pectineus, three adductors, gracilis, sartorius, vastus intermedius), forearm and hand
   (pronator teres, supinator, pronator quadratus, the deep finger and thumb flexors, extensor carpi ulnaris, two thumb
   extensors, four thumb muscles, abductor digiti minimi, dorsal and palmar interossei, lumbricals), lower leg and foot
   (tibialis anterior and posterior, both fibulares, long toe flexors and extensors, popliteus, plantaris, abductor
   hallucis, flexor digitorum brevis, abductor digiti minimi, extensor hallucis brevis). Same steps as item 9, plus:
   a muscle stored as two files (two heads: pronator teres, flexor digitorum superficialis, extensor carpi ulnaris,
   adductor pollicis) is joined into one mesh; the neck muscles' left sides come from their own files (not the
   mirrored `M` file); smaller triangle budgets for the added muscles (× 0.5 large, × 0.35 deep or small, × 0.25 hand
   and foot) keep the files at 3.49 / 2.02 / 1.20 MB (136,460 / 75,100 / 41,088 triangles). Checks: the 84 meshes from
   item 9 came out byte-identical; every left mesh lies on the body's left and mirrors its right within 2 cm. One
   source label was wrong: `isa_element_parts.txt` calls FJ1469M the *right* flexor pollicis brevis, but its geometry
   is on the left, so it is placed by geometry. Not in BodyParts3D 4.0, so still not drawn: latissimus dorsi, rectus
   abdominis, internal oblique, transversus abdominis, masseter, temporalis, multifidus, quadratus lumborum.

11. **Organs (17 Dec 2026), behind the `organViews` switch (off).** `organs-high.glb`, `organs-medium.glb` and
   `organs-low.glb` hold eight organs from the BodyParts3D 4.0 part-of set (`partof_BP3D_4.0_obj_99.zip`, 64,785,437
   bytes, SHA-256 `1fba9424…ccee11`, server date 27 Nov 2026; kept outside the repo with checksums, see
   `docs/anatomy/asset-licenses.md`): liver (caudate lobe and seven hepatovenous subsectors), gallbladder, stomach,
   pancreas, left and right kidney, small intestine (duodenum and 54 jejunum and ileum zones), large intestine
   (ascending, transverse and descending colon, rectum, ileocaecal junction) and the main arteries (ascending aorta, arch,
   brachiocephalic trunk, common carotid and subclavian arteries; descending aorta; common, external and internal iliac
   arteries), 87 element files named in `js/organs3d.js` `ORGAN_MESHES`. Outer surfaces only: duplicate shells in the
   part-of set were left out (liver FJ2409 repeats FJ2822; large-intestine FJ2568–FJ2570 repeat the colon segments;
   pancreas FJ2629 repeats FJ1895), and so were vessels and ducts inside an organ. Same steps as item 9: axes and units
   as the bones (no refitting), seam vertices joined, each organ's files joined into one mesh (two for the kidneys, two
   for the arteries: chest and neck, abdomen and pelvis), simplified with meshoptimizer (a per-level budget of about
   42,000 / 24,000 / 13,000 triangles shared by size; target error 5 % / 12 % / 25 %; 174,100 →
   41,988 / 23,982 / 12,988 triangles; 1.02 / 0.59 / 0.33 MB), normals
   recomputed, and per-vertex segment slots and blend weights (`_SEGS`, `_WEIGHT`) towards the trunk segments only
   (rib cage, lumbar spine, pelvis, neck), so the organs move with the trunk. Side check: every file labelled left or
   right (kidneys, carotid, subclavian and iliac arteries) was checked against its geometry (+X is the body's left);
   all 12 agreed. Not built: the thyroid gland (not in BodyParts3D 4.0, neither set) and the heart (built separately on
   another branch, `models/heart/`). Same licence and attribution. Fetched only while `organViews` is on.

Rebuild:

```bash
node tools/build-skeleton.mjs <folder of FJ*.obj> tools/skeleton-bones.tsv <meshoptimizer/index.js>
node tools/build-skeleton.mjs <same three> models/skeleton 2600 medium 0.45
node tools/build-skeleton.mjs <same three> models/skeleton 2600 low 0.18
```

Muscles (needs `skeleton.glb` and `manifest.json` in place; folder of the 206 FJ*.obj files named in `js/muscles3d.js`, from the is-a archive):

```bash
node tools/build-muscles.mjs <folder of FJ*.obj> <meshoptimizer/index.js> models/skeleton high
node tools/build-muscles.mjs <same two> models/skeleton medium
node tools/build-muscles.mjs <same two> models/skeleton low
```

Organs (needs `skeleton.glb` in place; folder of the 87 FJ*.obj files named in `js/organs3d.js`, from the part-of archive):

```bash
node tools/build-organs.mjs <folder of FJ*.obj> <meshoptimizer/index.js> models/skeleton high
node tools/build-organs.mjs <same two> models/skeleton medium
node tools/build-organs.mjs <same two> models/skeleton low
```

The full model rebuilt on 15 Dec 2026 matched the committed `skeleton.glb` byte for byte.
