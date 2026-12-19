# Hearing in noise check (digits-in-noise), 18 December 2026

> **Superseded in part, 19 December 2026 (QK final brief §3).** The switch is now `listeningPractice`, off for clients, and the
> exercise is internal "Listening practice". The app no longer shows a score, a personal baseline, a better/worse change or a
> referral from a number; the 0 dB and 2 dB rules below are kept here as history only. See `docs/validation/hearing-plan.md`.

Prototype switch `hearingCheck`, off by default. Code: `js/hearing.js` (logic), `js/hearing-ui.js` (screen and sound),
`tools/build-din-audio.mjs` (sound files), tests `tests/hearing.test.mjs`, `tests/hearing-ui.cjs`.

## What it does
Three spoken digits in steady speech-shaped noise, through headphones; the person types them. One up, one down,
2 dB steps; 24 counted triplets; the score (speech reception threshold) is the mean level of triplets 5–24 plus the
next level. Digits are played out of phase between the ears (antiphasic), noise in phase.

| Choice | Value | Source |
|---|---|---|
| Procedure, 24 triplets, 2 dB, score from 5–25 | as listed | Smits, Goverts & Festen 2013, doi:10.1121/1.4789933 |
| Measurement error | 0.7 dB; one practice run for new listeners | Smits 2013 |
| Antiphasic digits, headphones | finds more kinds of loss than diotic (AUC 0.94 vs 0.77) | De Sousa et al. 2020, doi:10.1097/AUD.0000000000000775 |
| Typical phone scores, normal hearing | about −11 to −12 dB (diotic) | Brown et al. 2019, doi:10.1044/2019_AJA-HEAL18-18-0161 |
| Typical antiphasic score | about −15 dB | Ceccato et al. 2021, doi:10.3389/fpubh.2021.725080 |
| Score from trials 5–25 in the US version | same idea | Watson et al. 2012, doi:10.3766/jaaa.23.10.2 |
| "Worse" | ≥ 2 dB worse than own starting point (≈ 2 × the chance difference between two runs) | [J] from Smits 2013's 0.7 dB |
| Book a test | two "worse" runs in a row, or a score of 0 dB or above | [J], anchored on the typical scores above |
| Starting point | average of the first 2 counted runs (practice not counted) | [J] |
| 7 left out | two syllables | [J] |
| First triplet | repeated 2 dB easier until heard, up to +10 dB | [J] |

## Honest limit
Published versions correct each digit's loudness from listening data so their scores have norms and pass/refer
cut-offs. Ours evens out loudness only, so the app compares a person with their own earlier runs and uses no clinic
cut-off. It says it is a self-check, not a hearing test, and names no condition.

## Sound files
Speech Commands v0.02 (Warden 2018, arXiv:1804.03209), **CC BY 4.0**, credited in the app's sources fold and in
`audio/din/README.md` with the licence copied. One speaker (`cb2929ce`) chosen from 30 random speakers with all
nine digits: cleanest background (≥ 50 dB), no clipping, even lengths. A first candidate, the Free Spoken Digit
Dataset, was rejected: its repository has no licence file (Zenodo lists "other-open").

## Before the switch goes on
- QK (or anyone) listens to `audio/din/*.wav` to confirm each digit is clear and correct; the speaker was chosen by
  measurement only.
- Try it on an iPhone with wired and Bluetooth headphones (Bluetooth adds delay but the test only needs order).
- Ideally collect a few runs from people with normal hearing to see where scores land with these recordings.
