# Paired physical validation — operator instructions

**Status: NOT RUN — no physical data.** Nothing in this folder has been run on a real person. Every number in
`fixtures/` is synthetic and exists only to check the tools. The decision register (`decision-register.csv`) is
blank and every row says NOT RUN.

These instructions turn Appendix A of the QK brief (17 Dec 2026, revision 3) into steps. Field or lab work, inviting
anyone, contacting suppliers, uploading recordings, buying equipment and any SDK trial are separate decisions for QK.
Nothing here does any of them.

## Before anyone is filmed

1. **Approvals.** QK approves the session. A biomechanics lead reviews and signs the proposed gates (Appendix A.9)
   *before* any data is collected. Gates must not be changed after seeing results.
2. **Consent.** Adults only for the first pilot. Consent covers: purpose, where videos go (device, any cloud or vendor),
   how long they are kept, deletion, and optional reuse. Record the consent scope in the manifest. No consent, no capture.
3. **Safety.** Stop on pain, dizziness, instability or fatigue. No maximal efforts required. High-speed tasks only for
   trained, cleared people, after a warm-up, with recovery. Never induce a limp or an injury.
4. **Pseudonyms.** Participants are `P001`, `P002`…; sessions `S1`, `S2`; set-ups `C001`…; paired inputs `V0001`….
   The list linking pseudonyms to people (the *identity linkage*) is kept on paper or in an encrypted store **outside
   this repository**, never in a results file.
5. **Where data lives.** Real recordings, result sheets and exports go in an access-controlled folder outside Git
   (for example an encrypted disk). `tools/validation/data/` and `exports/` are git-ignored as a backstop; the
   exporter and the analysis CLI refuse to write physical data inside the repository.

## Camera set-up (print and tick — from Appendix A.5)

- [ ] Two phones on tripods or clamps, chargers, tape measure, floor tape, bright even light, no operator in the
      action area. Record device model, OS, QK build (git SHA), app and SDK versions.
- [ ] **Checkerboard.** QK code uses 8 × 6 squares (7 × 5 inner corners) of **30 mm**. Print at 100 %, mount flat and
      rigid, measure several squares horizontally and vertically, record the mean in `measuredSquareMm`. If it is
      not 30 mm, reprint (the code cannot take another size; anything else is exploratory only). Never assume one
      vendor's board works for another system.
- [ ] Camera A side-on, camera B front or front corner (about 90° apart for QK), 3–5 m away, hip height. Whole body
      and feet in both views for the whole movement. No panning, zoom, lens swaps or moving tripods.
- [ ] Record distance, height, angle, lens, resolution, orientation, **mirror state** and lighting per camera.
- [ ] Board visible to both cameras at the same pose; 2 s neutral still pose; an independent **1 m** object in the
      area for the known-length check (not used to fit anything). Recalibrate after any bump, zoom, resolution,
      lens or orientation change, and between sessions.
- [ ] Frame rate: 60 for walking and squats; 120 or more (240 preferred) for jumps and sprints **only if both phones
      really deliver it** (check with the timestamp tool below); 30/60 for slow range of motion. Fast shutter for
      jumps and sprints where light allows.
- [ ] Sync: a sharp clap with a visible hand movement **before and after** the movement. Keep empty frames at the
      start and end. Calibrate before trimming.
- [ ] QK source gates (A.5): camera rates within 5 %; sync and drift within one frame; missing frames ≤ 5 % per view;
      mean reprojection ≤ 3 px; known-length error ≤ 2 % (2 cm on 1 m). Failing set-ups are fixed, not analysed.
- [ ] Negative cases for the paired server path (expired or wrong assessment, duplicate, disconnection, no consent):
      a "not configured" or 503 answer is a failure, never a result.

## Test day (Appendix A.6)

Use test IDs T1–T6 exactly as in the appendix. Same instructions, rest and natural technique for everyone. Keep every
attempted trial, including failures. Two reviewers label events without seeing app outputs. If time is short: T1
knee/hip/ankle, T2 usual walking, T3 bodyweight squats, T4 CMJ, T5 controlled sprint (trained only). Untested rows
are recorded as `not_run`, never left out.

**Definitions are frozen before anyone looks at differences** (knee flexion with straight = 0°, flight-time height
h = g·t²/8, symmetry index, sprint quantisation). Write them in the `definition` column.

## Files to fill (templates/)

| Template | One row per | Notes |
|---|---|---|
| `A_participant_session.csv` | participant × session | Pseudonym only. Age as a band. No medical notes. |
| `B_calibration_timing.csv` | set-up × system | Measured square size, reprojection, 1 m check, offset, drift, missing/duplicate %. |
| `C_paired_results_long.csv` | attempted trial × system × metric | `status` is one of `measured, withheld, unsupported, fail, quality_abstention, input_mismatch, not_run`. A withheld value is **blank** and needs a `reason`. Never write 0 for missing. |
| `C2_curves_long.csv` | sample of a curve | Native sample rate; never upsampled. Keep raw timestamps and hashes. |
| `D_ux_technical.csv` | trial × system | Same neutral prompts for both apps; order counterbalanced AB/BA. |
| `E_metric_decision_register.csv` | metric × system | Filled by the analysis CLI output, then reviewed. |

Also write a **manifest** (JSON) per session — see `fixtures/synthetic_manifest.json` for the shape.

## Running the tools (from the repository root; Python 3, standard library only)

```bash
# 1. Check the manifest before analysis
python3 -m tools.validation.manifest /secure/study/S1/manifest.json

# 2. Check real frame timing of each recording (local ffprobe; nothing uploaded)
python3 -m tools.validation.timestamps --video /secure/study/S1/P001_T4-1_A.mov --video /secure/study/S1/P001_T4-1_B.mov
#    or from exported timestamps + clap times read on each camera
python3 -m tools.validation.timestamps /secure/ts.csv --sync /secure/sync.csv --label physical

# 3. Anonymised export for sharing (key kept outside the data and Git)
VALIDATION_SALT='<private 16+ characters>' python3 -m tools.validation.export_anon /secure/results.csv /secure/share/results_anon.csv

# 4. Analysis (Appendix A.8) -> register.csv, summary.json, summary.md
python3 -m tools.validation.analyze /secure/results.csv --label physical --out /secure/analysis/

# 5. A comparator's own exports (e.g. Model Health), converted per COMPARATOR-IMPORT.md
python3 -m tools.validation.comparator import /secure/vendor.csv /secure/crosswalk.json /secure/vendor_long.csv
```

Try everything on the synthetic fixtures first:

```bash
python3 -m tools.validation.analyze tools/validation/fixtures/synthetic_paired_long.csv --label synthetic
python3 -m unittest tools.validation.tests.test_validation
```

## Reading the output

- **Coverage** counts every attempted trial; `not_run` rows are listed separately. Withheld, failed and unsupported
  results are never replaced by zero.
- **Bias ± SD and limits** are system − reference. "RM LoA" accounts for several trials per person; use it when
  people have repeated trials. Intervals are approximate with small samples.
- **ICC(A,1), SEM, MDC95** come from the system's own output across sessions. A change smaller than MDC95 cannot be
  called an improvement.
- **Gate outcome** uses the PROPOSED gates. Fewer than 10 people = *exploratory*. A crossed confidence interval =
  *inconclusive*, not a pass. The outcome is a recommendation for the signed decision register, not a release.
- **Engine comparisons** (QK vs a comparator) only on the same paired inputs. A difference between two engines alone
  cannot show which one is right; only the independent reference can.

## What stays NOT RUN until real data exists

Phase 0 device check, Phase 1 field pilot (12 adults, 2 sessions), Phase 2 independent lab (30+ adults, optical
motion capture, force plates, timing gates), the Model Health comparison (BLOCKED until an SDK build and written
terms exist), every row of the decision register, and any accuracy statement in the app.
