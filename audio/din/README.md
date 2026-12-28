# Digits for the hearing in noise check (js/hearing.js)

- `d0.wav` … `d9.wav` (no `d7`): one speaker (`cb2929ce`) from the **Speech Commands dataset v0.02**,
  Pete Warden, Google, 2018 (arXiv:1804.03209), licensed **CC BY 4.0** (`LICENSE-speech-commands.txt`).
- Changes made by Shred (`tools/build-din-audio.mjs`): trimmed to the spoken part, loudness evened out (same RMS),
  10 ms fades. `noise.wav` is steady noise with the digits' average spectrum, made by Shred from these clips.
- Speaker chosen from 30 random speakers with all nine digits, for the cleanest recordings (least background,
  no clipping, even lengths). Not checked by ear yet: QK to listen before the switch goes on.
