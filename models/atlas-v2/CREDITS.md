# Licence: BodyParts3D bone meshes

**BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International**

- Source: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ (file `partof_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0,
  downloaded 15 Dec 2026).
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Licence page checked on 15 Dec 2026: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html. It allows sharing
  and adaptation, including commercial use, on condition that the attribution above is given, a link to the licence
  is provided and changes are indicated.
- Changes: see `MODIFICATIONS.md` in this folder.
- No warranty: the licensor gives the material as is (CC BY 4.0, section 5).

Where the attribution appears in the app: under the 3D skeleton in the movement replay (`js/move-ui.js`), in the app's
credits line (`index.html`, `#creditsLine`), in the GLB file's `asset.copyright` field and in `manifest.json`.

The skeleton is a reference model for display. It is not a scan of anyone's bones and is never used to measure.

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

The full model rebuilt on 15 Dec 2026 matched the committed `skeleton.glb` byte for byte.


## Atlas preview changes
BodyParts3D low resolution variants repacked with segment indices, colors and demonstration posing. Source in qaiserkhanqk/shredbyqk at 7119688c4994d717dfb1b9ec43a735dd6074e651. Above notes describe upstream app behavior.

## Cortical surface
FreeSurfer fsaverage5 via https://github.com/nilearn/nilearn/tree/main/nilearn/datasets/data/fsaverage5 (pial and sulc, left and right). Reoriented, normalized, shaded and divided into approximate teaching regions. For preview. Confirm standalone template rights and attribution before distribution in a commercial product.

Copyright (c) The nilearn developers.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:
1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.
3. Neither the name of the University nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE REGENTS AND CONTRIBUTORS ``AS IS'' AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
ARE DISCLAIMED.  IN NO EVENT SHALL THE REGENTS OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
SUCH DAMAGE.
# Licence: BodyParts3D heart meshes

**BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International**

- Source: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ (BodyParts3D 4.0, part-of set `partof_BP3D_4.0_obj_99.zip`;
  only the 87 heart files were taken, by byte-range requests, on 17 Dec 2026, plus `partof_element_parts.txt` to name
  them).
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/.
  Same licence and attribution as the skeleton (see `models/skeleton/LICENCE.md`, licence page checked 15 Dec 2026).
  Commercial use is allowed with the attribution above, a link to the licence and a note of changes.
- Changes: see `MODIFICATIONS.md` in this folder. The parts kept and left out are listed in `parts.txt`.
- No warranty: the licensor gives the material as is (CC BY 4.0, section 5).

Where the attribution appears in the app: under the heart on the pulse check (`js/heart3d.js`), in the app's credits
line (`index.html`, `#creditsLine`) and in the GLB file's `asset.copyright` field.

The heart is a reference model for display. It is not an image of anyone's heart and shows nothing about how the user's
heart works; it only moves in time with the pulse beats the camera detects.

# Modification record: BodyParts3D → `heart.glb`

Built on 17 Dec 2026 by `tools/build-heart.mjs` from the 87 BodyParts3D 4.0 part-of files that make up the heart, plus
the ascending aorta, arch of aorta, pulmonary trunk and superior vena cava. The raw files are not in this repository.

1. **Selection.** 69 parts kept: the two ventricles, the two atrial walls, the great vessels named above and the coronary
   arteries and cardiac veins on the surface. 18 parts left out because they sit inside the chambers and cannot be seen:
   valve cusps and leaflets, papillary muscles and the atrial cavities (`parts.txt`).
2. **Axes and units.** Millimetres (+x body left, −y front, +z up) to metres (+X body left, +Y up, +Z front), as for the
   skeleton, then centred on the heart muscle.
3. **Ventricle walls.** BodyParts3D models each ventricle as its cavity (the blood space). Each cavity surface was pushed
   out along its normals by a typical wall thickness so the outside reads as a heart: right ventricle 3 mm, left 8 mm
   (normal ranges: Lang et al. 2015, J Am Soc Echocardiogr 28:1, doi:10.1016/j.echo.2014.10.003). This is a display
   approximation, not a measurement.
4. **Simplification.** Seam vertices joined, each part simplified with meshoptimizer (MIT licence; ventricles at most
   6,000 triangles, atria 4,000, great vessels 800-1,200, each coronary vessel 160), smooth normals recomputed.
   63,668 → 24,168 triangles, 0.58 MB.
5. **Beat weights.** Each vertex carries `_BEAT` = [ventricle, atrium] (custom glTF attribute), from its distance to the
   nearest ventricle and atrium surface, so surface vessels move with the muscle and the great vessels only near their
   roots.
6. **Groove fat.** Each muscle vertex carries `_FAT` (0-1), from its distance to the vessels in the atrioventricular and
   interventricular grooves, used only to tint those grooves yellow as epicardial fat looks on a real heart. Fall-off 6 mm
   (was 4 mm until 17 Dec 2026).
6b. **Baked shadows.** Each vertex carries `_AO` (0-1): how open it is to light, from 32 rays marched 25 mm through a
   1 mm voxel copy of the model (ambient occlusion). Used only for shading; shapes are unchanged.
7. **Grouping and format.** Parts merged into six display meshes by tissue (muscle, artery, pulmonary, vein,
   coronaryArtery, coronaryVein) and written as one glTF 2.0 binary with the CC BY attribution in `asset.copyright`.
   Shapes are not otherwise changed.

Rebuild (meshoptimizer from npm; the heart files listed in `parts.txt` from the BodyParts3D archive):

```bash
node tools/build-heart.mjs <folder of FJ*.obj> <partof_element_parts.txt> <meshoptimizer/index.js> models/heart
```

Atlas additions
Heart geometry transformed, grouped and shaded. Body combines the reference skeleton with original schematic organs and vessels. Meal geometry and tissue layers are original illustrations.
Bilateral deep brain surfaces extracted, paired, normalized and recolored from ENIGMA Toolbox fsa5_with_sctx_lh.gii and fsa5_with_sctx_rh.gii with aparc_aseg labels.
https://github.com/MICA-MNI/ENIGMA/tree/master/enigmatoolbox/datasets
https://github.com/MICA-MNI/ENIGMA/tree/master/enigmatoolbox/permutation_testing/annot
BSD 3-Clause License

Copyright (c) 2020, saratheriver
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
