# Photo check: source, licence and limits

Used only by `js/community/photo-model.js`, to check a photo for nudity on the phone before it is shared with friends.
Downloaded from npm on 1 Jan 2027 with QK's yes; both archives matched npm's own SHA-512 fingerprints.

| File here | From | SHA-256 |
|---|---|---|
| `model.json` | `nsfwjs` 4.4.0, `dist/models/mobilenet_v2/model.min.js` | `7fb4f4e845ba0997e936361cbcb48111f07d8ddf1ab9776bdd617e7403937aa9` |
| `weights.bin` | `nsfwjs` 4.4.0, `dist/models/mobilenet_v2/group1-shard1of1.min.js` | `8e7dddbb16acacc1bf1601b1b8a761e730ff934b7f2d7771312b2f000e5f5f13` |
| `vendor/tf.fesm.min.mjs` | `@tensorflow/tfjs` 4.22.0, `dist/tf.fesm.min.js`, unchanged, renamed | `d04eb25983352ee850046cf8079a864f4fe0284fb0b3aa409a9f9c8ae668cdac` |

Changed: the two model files were unpacked from their JavaScript wrappers; the numbers are the same. The `nsfwjs` library
itself is not in the app.

- TensorFlow.js: Apache-2.0, Copyright 2024 Google LLC (notice kept in the file).
- NSFWJS: MIT, text below. Its model comes from github.com/GantMan/nsfw_model, also MIT, Copyright 2020 The nsfw_model
  Developers.

## Limits

- The makers report 93% accuracy for a **larger** model (Inception V3). No figure was found for this small one.
- It has not been measured in this project: its test uses drawn shapes, never a picture of a person.
- The makers say it was trained on "60+ Gigs of data". Where those pictures came from, and whether it works equally well
  for every skin tone and for modest or religious dress, is not known.
- It can be wrong both ways, so reports and moderators stay.

## MIT License (NSFWJS)

Copyright (c) 2019 Infinite Red, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
