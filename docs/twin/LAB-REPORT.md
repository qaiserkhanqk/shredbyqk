# Twin laboratory brief: what was done, what was not, and how to judge it (18 Dec 2026)

Branch `claude/twin-lab`, based on `claude/integrate` at `ee3ae3a2` (v299). Service worker v300. Nothing pushed,
deployed or installed. Every new feature is behind a switch that is **off** by default (owner preview card).

## Update, 18 Dec 2026 (evening): everything on

QK: "switch on each and every feature of the app", then "all" for the held-back group; Atlas, Oxford Knee and Hip
Scores and FRAX licences confirmed. What changed:

- **Every switch defaults on** (proto, movement, cycle, joints, imaging, gut, bowl, food depth, ask budget, mind adapt,
  learned suggestions, automatic cycle lighter days, sponsored placement). Each carries a dated note in code; tests that
  said "ships off" now assert the new default with a dated comment. Exceptions: period tracking is still switched on per
  person at sign-up (never for men); scan tick-list rules are on but still need QK's and the physio's signed form.
- **Switched on, nothing to show yet:** My Bowl has no screen; Mind practice does not yet read past outcomes; the
  sponsored catalogue is empty; four martial-arts sports have no profile.
- **Licences:** Atlas body and brain marked verified (QK, 18 Dec 2026); Oxford and FRAX labels now say "licence
  confirmed by QK".
- **Realistic 3D shading (§5):** physically based lighting in the shared renderer (`js/skeleton3d.js`): GGX highlight,
  Fresnel, sky/ground ambient, crease shading, ACES tone mapping; ivory bone, deep red muscle with fibre. The earlier look
  stays for the lightest detail level and is switched to when frames run slow. Roughness values are [J].
- **Joints beyond the knee (§11):** `js/twin/joint-drawings.js`: hip, ankle, shoulder, elbow, wrist, lower back, neck;
  AAOS ranges (Norkin and White 2016), scapulohumeral rhythm 2:1 (Inman 1944), spine movement shared evenly [J]. A rehab
  plan shows its own joint (thigh → hip, shin → ankle [J]).
- **Pinch zoom (§4):** pinch and mouse wheel now zoom towards the fingers or pointer; the larger viewer zooms to 7×
  (ZOOM_LARGE [J]). One label at a time, kept inside the stage, so labels never overlap.
- **Walkthrough videos (§27):** `tools/twin-walkthrough.cjs` records Home week, Review my body, the anatomy viewer and a
  shoulder plan (webm and mp4).

## Switches (as first shipped, now all on)

| Switch | What it adds | Needs |
|---|---|---|
| `twinLab` | Inside Review my body: monthly story, joined-up week, timeline (first reading, latest, 7-365 days), before/after with a date slider, front/back muscle workload map, brain regions, optional training environment after a workout | `bodyReview` on; lab code is fetched only when on |
| `kneeModel` | Articulated knee drawing (roll and glide, kneecap tracking) on knee rehab plans | `twinLab`; physiotherapist review before any client sees it |
| `viewerLarge` | Larger anatomy viewer: stage about 70% of the height, front/side/back/angled views, auto-framing, on-canvas label, double-tap to isolate, full screen, report view, folded controls | none |
| `homeCalendar` | This week under the date on Home; a tap opens that day in Train | none |

Rollback: switch off (instant, per device), or `git revert` the commits below. No stored data changes shape; the only
new stored fields are `S.twin.responses` (last 20 choices on the joined-up week) and an optional
`workoutContext[id].env`. Both are ignored by older code.

## Decisions recorded

- **§20 Navigation: declined.** The five bottom tabs stay (Training, Nutrition, Home, Longevity, Mind). My Body and
  Progress stay inside existing tabs. Changing tabs is not compatible with QK's current workflow.
- **§3 Visual direction: clash recorded, app not restyled.** QK chose "Science · Helix Lab" (pale blue accent) on
  `claude/3d-design-options-36f2ac` and has not approved restyling the app. The brief's graphite, emerald and soft lime
  live in `js/twin/tokens.js` and apply only to the twin lab sections and the larger viewer. All text colours are at
  least 5.9:1 on every lab surface (checked in tests).
- No assets with unverified licences are used. Atlas body and the fsaverage brain stay behind `atlasV2` (off).
- No clinical or accuracy claims; banned words are checked by tests and the journey suite.

## Thresholds marked [J] (judgement, need coach or physio review)

`NEAR_DAYS` 3 (before/after picks a reading within 3 days); joined-up week needs 2 signals; limits sleep -30 min,
mood -0.5, steps -15%, effort +1, sessions -2 week on week; recheck intervals waist 28 d, HbA1c 90 d, VO₂ estimate
56 d; knee roll 0.09 and kneecap travel 0.62 of the drawing. All are in `js/twin/lab-core.js` and `js/twin/knee.js`.

## §29 deliverables

| Item | Status | Evidence / where |
|---|---|---|
| Reviewed implementation and source changes | Verified (tests) | 6 commits below |
| Shared design tokens (§3) | Verified, scoped | `js/twin/tokens.js`; contrast checks L1-L6 |
| Larger anatomy viewer (§4) | Verified in browser; **pending device tests** | `tests/twin-lab-ui.cjs` (stage 65-80% of height, views, report, full screen) |
| Pinch zoom and collision avoidance between several labels | Unfinished | one label shown, kept inside the stage |
| Rendering overhaul, PBR materials (§5) | Unfinished | not started; Atlas bundle is minified and was not edited |
| One asset registry (§6) | Verified | `js/asset-registry.js`; every `models/` file listed once (test L7-L10) |
| Licence register | Verified for shipped assets; Atlas and fsaverage **externally blocked** (rights unconfirmed) | registry `licenceVerified` |
| Missing structures (fat, nerves, vessels, female skeleton…) | Unfinished; acquisition list written | `docs/anatomy/missing-structures.md` |
| Personalisation of body proportions (§7) | Unfinished | measured/estimated/reference labels exist in the twin |
| Timeline 7-365 days, before/after slider (§8) | Verified (synthetic) | twin-lab L11-L20, twin-lab-ui |
| Synchronised replay playback | Unfinished | |
| Daily Gym (§9) | Not changed (audit only) | |
| Performance Lab coach workspace (§10) | Not changed; existing features not re-scored | |
| Articulated knee (§11) | **Gated** (`kneeModel`), pending physio review | `js/twin/knee.js`, screenshot |
| Hip, ankle, shoulder and other joints | Unfinished | |
| Muscle workload map (§12) | Verified (synthetic); no recovery percentage | twin-lab L21-L27 |
| Training environment (§13) | Verified (synthetic) | optional fieldset after a workout, reuses last answers |
| Brain regions linked to practice (§14) | Verified as text; brain geometry **externally blocked** (licence) | |
| Cognitive practice additions, headphone motion, gaze (§15) | Research only | no gates added this round |
| Distinct face and scalp models (§16) | **Gated** (existing `skinTissue3D`, off); pending dermatology review | |
| Optional longevity assessment (§17) | Not changed | existing questionnaires remain skippable |
| One coordinated weekly response (§18) | Verified (synthetic); accept, change, ask later, decline; withheld while pain is logged | twin-lab L28-L35, journeys |
| Home date and week calendar (§19) | Verified in browser; **gated** (`homeCalendar`) | twin-lab-ui |
| Navigation change (§20) | Declined | see above |
| Retention tone adaptation (§21) | Unfinished | monthly story only |
| Monthly story (§22) | Verified (synthetic); gated | twin-lab L36-L38 |
| Performance measurements (§23) | Desktop Chromium only; **pending device tests** | twin modules 69 KB, lazy; first open 177 ms; no heap growth over 20 cycles |
| Regression protection (§24) | Verified for suites run | list below |
| Validation register (§25) | Written; every measure **pending scientific validation** | `docs/twin/VALIDATION-REGISTER.md` |
| 100,000-client journey suite (§26) | Built; checked at n=2,000 (0 failures); **full run pending** | `tools/twin-journeys.mjs`, `npm run test:journeys` |
| Before/after screens (§27) | Verified for Home, twin, muscles, knee, timeline, week, story, anatomy, Mind at 390 and 1280 px | notes folder `twin-lab-shots/` |
| Walkthrough videos | Unfinished | |
| Department scores (§28) | Below, against the rubric written first | `docs/twin/RUBRIC.md` |
| Hardware checklist, clinical validation needs, release assessment | Below | |

## Tests run on this branch

Unit: twin 47/47, twin-records 30/30, twin-lab 41/41, ownerpreview 39/39, sw, wording-sweep 7/7, launch-flags 27/27,
anatomy-isolation 35, anatomy-4d 23, anatomy-viewer 55/55, homecontext 23/23, syntax.
Browser (one at a time): twin-lab-ui 25/25, twin-ui 32/32, anatomy-entry-ui 10/10, ownerpreview-ui (pass when run
alone; one timing failure when run straight after another browser test, also seen nowhere else), home-first-screen,
ux-nav, viewer-lifecycle 17, mobile-layout 125.
Journeys: n=2,000, seed 20261218: 1,400 women, 600 men, 46 under 18 (gate held); 0 invariant failures. A deliberate
mutation (pain guard removed) is caught by `safety:training-suggestion-over-pain`. Single core: about 20 ms a client,
so the full 100,000 run takes roughly 35 minutes.
Simulated outcomes are from a toy model and are **not** retention: see the label in the output.

## Scores (rubric in `RUBRIC.md`: A code, B tests, C visual proof, D device, E review)

| Department | A | B | C | D | E | Score |
|---|---|---|---|---|---|---|
| UX (Home week, viewer) | 1 | 2 | 2 | 0 | 0 | 5 |
| Visual design | 1 | 1 | 2 | 0 | 0 | 4 |
| Anatomy presentation | 1 | 2 | 2 | 0 | 1 | 6 |
| Twin | 2 | 1 | 2 | 0 | 1 | 6 |
| Connected coaching | 1 | 1 | 2 | 0 | 1 | 5 |
| Behaviour and retention | 1 | 1 | 1 | 0 | 0 | 3 |
| Performance | 1 | 1 | 0 | 0 | 0 | 2 |
| Privacy | 2 | 1 | 1 | 0 | 0 | 4 |
| Rehab (knee) | 1 | 2 | 2 | 0 | 1 | 6 |
| Brain | 1 | 1 | 1 | 0 | 1 | 4 |
| Biomechanics, skin, hair, nutrition | not worked on this round; not scored | | | | | — |

No critical safety or privacy failure was found in the checks run. That is not the same as none existing: device,
cross-account and full-population runs are still to do.

## Hardware checklist (QK or the integration session)

1. iPhone 12 Pro Max: open the larger viewer on a knee rehab plan; note frame rate while turning, time to first frame,
   memory after ten open/close cycles; check full screen and report view; pinch and double-tap.
2. Mid-range Android: the same, plus Home with the week calendar on.
3. Large text (accessibility sizes) and VoiceOver/TalkBack through the lab sections.
4. Reduced motion on: views change at once.

## Clinical and scientific validation needed

- Physiotherapist review of the knee drawing (roll, glide, kneecap tracking, labels) before `kneeModel` reaches clients.
- Coach review of every [J] threshold above.
- Dermatologist review of the face and scalp blocks before `skinTissue3D` is used.
- Rights confirmation for Atlas assets and the fsaverage brain.
- For any measure to be shown as more than a personal trend: see "What would be needed for a claim" in the register.

## Release assessment

Not ready for clients. Ready for owner preview: all four switches can be turned on safely on QK's own phone. The
switches should stay off for clients until the device checks, the physiotherapist review and the full journey run are
done.

## Commits

`4721ab3b` rubric · `7f4f8cc5` switches, tokens, Home week · `1c85bfd4` larger viewer · `127db2b7` registry and
registers · `be2770a1` twin lab · `b2376a89` tests and journeys · then the commit adding this report.
