# Twin person: source and licence

`person.bin` is made by `tools/twin-body/person.mjs`, and the `.webp` pictures by `tools/twin-body/textures.cjs`, from:

1. MakeHuman files in github.com/makehumancommunity/makehuman, commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482` (read 27 Dec 2026):
   `3dobjs/base.obj`, `rigs/default.mhskel`, `rigs/default_weights.mhw` and the targets named in the build script.
2. `makehuman_system_assets_cc0.zip` from files.makehumancommunity.org (27 Dec 2026, 280,737,770 bytes, SHA-256
   `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107`): male skin, clothes, shoes, hair, eyes, lashes, brows.
3. `skins01_cc0.zip` from the same place (104,227,958 bytes, SHA-256
   `7495ab99287053bd19ff1636114e64b608994d9f7437fea6cc75ea387f96dba9`): the female skin, by cutoff3d.

- Licence of all of them: **CC0 1.0** (public domain). The pack pages say so, and the clothes and hair files carry the notice.
- MakeHuman's program code is AGPL. None of it is used or copied.

Changed here: arms down and palms in; skin under the clothes left out of the mesh and painted over in the pictures; clothes
reduced to their folds and shading, so colours are ours and the MakeHuman logos are gone; shoes and hair made grey; pictures
made smaller. The headscarf is drawn by our own script.

It is an illustration of the outside of a body. It is not a scan, and it has not been reviewed as anatomy.

## Muscles and bones (`human.bin`)

Made by `tools/twin-body/muscles.mjs` from `models/skeleton/muscles-medium.glb` and `skeleton-low.glb`.

- BodyParts3D, (c) The Database Center for Life Science, licensed under CC BY 4.0 (see `models/skeleton/LICENCE.md`).
- Changed here: moved into the MakeHuman pose; each muscle stretched to sit just under that body's skin; bones scaled between
  its joints; points rounded to whole numbers.
- Rectus abdominis and latissimus dorsi are not in the dataset. They are drawn from the body's surface by our script and are
  marked `drawn` in the file.

`shell.bin` is the outer skin of the MakeHuman body above (CC0 1.0).

These are illustrations on the member's build. They are not a scan of the member's muscles or bones.
