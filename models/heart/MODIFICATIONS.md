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
