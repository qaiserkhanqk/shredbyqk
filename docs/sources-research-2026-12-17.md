# Sources research, 17 Dec 2026: Meta FAIR, a beating heart, ExRx, Physiopedia

Full page for QK (private artifact): https://claude.ai/artifact/JmvapgKXgdC9w95BL5muM4. Detailed notes:
`side-session-notes/…/sources-research-meta-fair.md` and `sources-research-exrx-physio.md`.

| Source | Licence | Usable in Shred? | What was done |
|---|---|---|---|
| Meta FAIR brain models (TRIBE v2, Brain2Qwerty, Universal Brain Model) | CC BY-NC weights; need MEG/fMRI/EEG input | No | Nothing. Don't re-propose. |
| Meta/Biohub protein models (ESM-2, ESMFold; ESM3/ESMC) | MIT / non-commercial or unclear | Legally partly; no user value | At most an attributed still image on an education card. |
| BodyParts3D 4.0 heart | CC BY 4.0 | Yes | `models/heart/heart.glb`, `js/heart3d.js`, switch `heartIllustration` (off). Licence, changes and checksums: `models/heart/`, `docs/anatomy/`. |
| Hugging Face heart sets, SimTK, NIH Heart Library | Mixed | No (scans, simulation geometry, congenital hearts) | Evaluated only. |
| ExRx.net | All rights reserved; paid API | Link or rewrite facts only | Nothing copied. |
| free-exercise-db | Data public domain; images unknown owner | Data yes, images never | 10 gap exercises in `js/library-gaps.js`, switch `libraryGaps` (off), Shred's own guide wording. |
| wger | Per entry, mostly CC BY-SA | Only CC0 / CC BY entries | Not used yet. |
| ExerciseDB (AscendAPI) | Proprietary | No | — |
| Physiopedia | Unclear (not confirmed CC BY-NC-SA); scraping banned | Links and citations only | Nothing copied. Prefer citing the original studies. |

The heart is an illustration timed to the beats the camera detects, labelled "Illustration timed to your measured pulse
beats. It is not an image of your heart." It never feeds a number back. Before switching it on: try it on the iPhone and
send it through compliance review.
