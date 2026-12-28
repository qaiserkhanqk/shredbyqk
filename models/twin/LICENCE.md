# Twin body: source and licence

`body.bin` is made by `tools/twin-body/build.mjs` from MakeHuman files bundled in
github.com/makehumancommunity/makehuman, commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482` (read 27 Dec 2026).

- Licence of the files used: **CC0 1.0** (public domain). MakeHuman's `LICENSE.md`, section C, releases the base mesh and
  proxies, targets, textures, clothes and poses as CC0. Each `.target` file also carries its own CC0 notice.
- MakeHuman's program code is AGPL. None of it is used or copied.
- Files used: `3dobjs/base.obj`, `rigs/default.mhskel`, `rigs/default_weights.mhw`, and the targets named in the build script.

Changed here: posed with the arms down, the clothing layer smoothed into a fitted suit, unseen parts removed, body shapes
stored as small offsets, a softer resting mouth. The hair and headscarf are drawn by our own script.

It is an illustration of the outside of a body. It is not a scan, and it has not been reviewed as anatomy.
