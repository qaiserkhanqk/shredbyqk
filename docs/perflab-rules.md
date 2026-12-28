# Performance Lab rule table (coach-first drafts)

The app reads the server report (SAM 3D Body + MHR + OpenSim, `server/body3d`) and drafts the athlete's version
automatically: 3–5 plain-English findings, a corrective programme per finding from the app's exercise library, and
a retest date. The coach checks it and taps **Approve & send** (light edits allowed: edit a line, swap or remove a
drill). Nothing reaches the athlete before that tap.

- Data: `js/perflab-rules.js` (edit thresholds, wording and drills there; no code changes needed).
- Engine: `js/perflab.js` (`draftFor`). Tests: `tests/perflab.test.mjs` (every drill id must exist in `js/library.js`).
- Wording: coaching and screening estimates from one camera, never a diagnosis; angles are "about"; no promised
  results or timeframes. Approval refuses banned words (diagnose, cure, treat, prevent, accurate, validated…).

**Every rule below is a judgement call by the developer, not yet checked by a coach or physio. Each is marked
[J] needs QK sign-off.** Thresholds are starting points for screening conversations, not cut-offs from a study.

## How a draft is built

1. Every rule whose movement matches is tested against the report (value at the key moment, or the highest/lowest
   over the clip; left/right differences from the report's asymmetry table).
2. Findings are ordered by priority (1 first), then by how far past the threshold; at most 5.
3. Fewer than 3 findings: true positive lines are added (for example "left and right moved about the same"), with no drills.
4. Retest: 42 days, or 28 days when a priority-1 finding is in the draft. [J] needs QK sign-off
5. Coach-only rules (the bowling-arm flag) go to the coach as a flag and never into the athlete's version.
6. Each finding carries a "why" line with the number and rule that triggered it. The coach sees it; the athlete doesn't.

## Rules

| Rule | Movements | Triggers when | Priority | Athlete line | Programme (sets × reps, times a week) |
|---|---|---|---|---|---|
| `asymKnee` [J] needs QK sign-off | squat, sprint, other | asym:Knee bend (left vs right, highest over the clip) > 10° and ≥ 10% | 1 | Your {weak} knee bent about {v}° less than your {strong} knee. The plan below works each leg on its own. | *default*: Bulgarian Split Squat 3×6–8 each leg, 2/wk; Single-leg Glute Bridge 3×10 each leg, 2/wk; Step-up 2×8 each leg, 2/wk<br>*sprint*: Bulgarian Split Squat 3×6 each leg, 2/wk; Single Leg Push-off 3×5 each leg, 2/wk; Single-leg RDL 2×8 each leg, 2/wk |
| `asymHip` [J] needs QK sign-off | squat, sprint, other | asym:Hip bend (left vs right, highest over the clip) > 10° and ≥ 10% | 1 | Your {weak} hip bent about {v}° less than your {strong} hip. The plan below works each side on its own. | *default*: Single-leg RDL 3×8 each leg, 2/wk; Reverse Lunge 3×8 each leg, 2/wk; Kneeling Hip Flexor 2×30 s each side, 4/wk<br>*sprint*: Single-leg RDL 3×6 each leg, 2/wk; A-skip Drill 3×20 m, 2/wk; Kneeling Hip Flexor 2×30 s each side, 4/wk |
| `kneeInL` [J] needs QK sign-off | squat, kick, other | valgusL or hipAddL (at about 60° knee bend on the way down; signed off by QK 11 Dec 2026, was key) > 10° | 2 | Your {side} knee moved in on the way down (about {v}°). The plan below trains the hip to keep the knee in line with the toes. | *default*: Banded Lateral Walk 3×12 steps each way, 3/wk; Clamshell 2×15 each side, 3/wk; Goblet Squat 3×8, slow down, 2/wk |
| `kneeInR` [J] needs QK sign-off | squat, kick, other | valgusR or hipAddR (at about 60° knee bend on the way down; signed off by QK 11 Dec 2026, was key) > 10° | 2 | Your {side} knee moved in on the way down (about {v}°). The plan below trains the hip to keep the knee in line with the toes. | *default*: Banded Lateral Walk 3×12 steps each way, 3/wk; Clamshell 2×15 each side, 3/wk; Goblet Squat 3×8, slow down, 2/wk |
| `ankleL` [J] needs QK sign-off | squat | ankleL (key) < 18° (signed off by QK 11 Dec 2026, was 25°) | 2 | Your {side} ankle bent forward only about {v}° at the bottom. Ankle mobility work may help you sit deeper. | *default*: Knee-to-wall Ankle Bend 2×10 each side, 5/wk; Calf Stretch Hands Against Wall 2×30 s each side, 5/wk; Goblet Squat 2×5 with a 3 s pause, 2/wk |
| `ankleR` [J] needs QK sign-off | squat | ankleR (key) < 18° (signed off by QK 11 Dec 2026, was 25°) | 2 | Your {side} ankle bent forward only about {v}° at the bottom. Ankle mobility work may help you sit deeper. | *default*: Knee-to-wall Ankle Bend 2×10 each side, 5/wk; Calf Stretch Hands Against Wall 2×30 s each side, 5/wk; Goblet Squat 2×5 with a 3 s pause, 2/wk |
| `trunkLeanSquat` [J] needs QK sign-off | squat | trunkLean (key) > 65° (signed off by QK 11 Dec 2026, was 45°) | 3 | You leaned forward a lot at the bottom (about {v}° from upright). The plan below builds a more upright squat. | *default*: Goblet Squat 3×8, chest tall, 2/wk; Dead Bug 3×8 each side, 3/wk; Thoracic Extension on Roller 2×10, 4/wk |
| `shallowSquat` [J] needs QK sign-off | squat | kneeL or kneeR (key) < 80° | 3 | Your squat reached about {v}° of knee bend. If your coach wants more depth, the plan below works on it step by step. | *default*: Box Squat 3×8 to a low box, 2/wk; Goblet Squat 2×5 with a 3 s pause, 2/wk; Knee-to-wall Ankle Bend 2×10 each side, 4/wk |
| `sideBendBowling` [J] needs QK sign-off | bowling | sideBend (key) > 40° | 2 | Your trunk bent sideways a lot at ball release (about {v}°). The plan below builds side-on trunk strength for bowling. | *default*: Side Plank 3×30 s each side, 3/wk; Pallof Press 3×10 each side, 2/wk; Copenhagen Side Plank (short lever) 2×20 s each side, 2/wk |
| `separationLow` [J] needs QK sign-off | bowling, kick | separation (max) < 20° | 3 | Your hips and shoulders turned together, with about {v}° between them. The plan below works on turning the upper back on its own. | *default*: Seated Upper-back Turn 2×8 each side, 4/wk; Landmine Rotation 3×8 each side, 2/wk; Wood Chop (light weight) 2×10 each side, 2/wk<br>*kick*: Seated Upper-back Turn 2×8 each side, 4/wk; Pallof Press 3×10 each side, 2/wk; Torso Rotation 2×10 each side, 4/wk |
| `kneeDriveSprint` [J] needs QK sign-off | sprint | hipL or hipR (max) < 70° | 2 | Your knee drive reached about {v}° of hip bend. The plan below works on lifting the knee higher in each stride. | *default*: A-skip Drill 3×20 m, 2/wk; Linear Acceleration Wall Drill 3×10 each leg, 2/wk; Standing Band Knee Drive 2×10 each leg, 3/wk |
| `trunkUprightSprint` [J] needs QK sign-off | sprint | trunkLean (max) < 15° | 3 | You stayed quite upright in the first steps (about {v}° of forward lean). The plan below practises a stronger forward push. | *default*: Linear Acceleration Wall Drill 3×10 each leg, 2/wk; Single Leg Push-off 3×5 each leg, 2/wk; Plank 2×30 s, 3/wk |
| `overstrideSprint` [J] signed off 12 Dec 2026 | sprint (Deep analysis, slow-motion side-on clip only) | overstrideCm (median at foot strike) > 30 cm | 2 | Your foot landed about {v} cm ahead of your hips. The plan below practises landing closer under your body. | *default*: A-skip Drill 3×20 m, 2/wk; B-skip (running drill) 3×20 m, 2/wk; Pogo Jumps 3×10, 2/wk |
| `shinStrikeSprint` [J] signed off 12 Dec 2026 | sprint (Deep analysis, slow-motion side-on clip only) | shinStrikeDeg (median at foot strike, + = ankle ahead of knee) > 15° | 3 | At each landing your ankle was ahead of your knee, with the shin about {v}° off upright. The plan below works on landing with the shin closer to upright and a quicker, stiffer contact. | *default*: Pogo Jumps 3×10, 2/wk; A-skip Drill 3×20 m, 2/wk; Standing Calf Raise 3×12, 3/wk |
| `bowlingElbow` [J] needs QK sign-off | bowling | server flag starting "Bowling elbow" | 1 (coach only) | Bowling arm straightened about {v}° before release (screening estimate only; official tests use accredited labs). | *default*: none |

## "What it means" lines (athlete cards) — [J] needs QK sign-off

Each approved finding is shown to the athlete as three short parts: **what we saw** (the finding text), **what it means**
(`MATTERS` in `js/perflab-rules.js`, one coaching line per rule, worded as "can"/"often", no medical claims) and
**what to do** (the drills). The running thresholds are coaching starting points, not clinical cut-offs. Set 12 Dec 2026 from the
AddBiomechanics check (docs/norms-addbiomechanics-2026-12-11.md, branch claude/fx-norms): overstride 30 cm kept (none of
16 runners flagged); shin at strike raised from 12° to 15° (at 5 m/s, 8 of 10 normal runners passed 12°).

## Positive lines (used only to reach 3 findings) — [J] needs QK sign-off

- No left/right difference flagged: "Your left and right sides moved about the same. Keep it that way."
- Squat depth 80° or more: "Your squat depth looked good for training (about X° of knee bend)."
- Squat trunk lean 45° or less: "Your trunk stayed fairly upright (about X° from upright)." (Leans from 45° to 65° get neither this line nor a finding.)
- Always available: "The test was filmed clearly enough to compare with your next one."

## Open questions for QK

- Are the thresholds right for each squad (age group, sport, level)? Should U19 squads use different ones?
- Bowling: is "side-bend over 40° at release" the right cue to raise, and is the bowling-arm flag correctly kept coach-only?
- Sprint: knee drive and upright-start lines assume an acceleration clip (first 10 m). Should a top-speed clip use other rules?
- Should the athlete see the "why" numbers too, or only the coach (current setting: coach only)?

## Switching it on for real (what QK must set up)

Until then the whole flow runs on one device (local fallback, demo club; coach view at `coach.html` → Performance Lab).

1. **Supabase project**: create it, run `supabase/schema.sql`, then `supabase/migrations/20261210_perflab.sql`.
   Put the URL and anon key in `js/cloud-config.js`. Make QK's account a coach (`supabase/README.md`, step 4).
2. **Clubs**: as QK, insert a row in `perf_clubs` (name, owner = QK); share its `invite_code` with the club.
   Add each club coach and analyst with `select perf_add_staff('<club id>', '<their email>', 'coach' | 'analyst')`
   (they must have signed in to the app once).
3. **GPU host** for `server/body3d` (see its README: Hugging Face SAM licence, L4/A10G GPU, HTTPS), then set
   `SERVER3D_CONFIG.feature = true` and `endpoint` in `js/server3d.js`.
4. **Server saves club tests (recommended)**: run `supabase/migrations/20261211_perflab_server.sql`, then start the
   GPU server with `BODY3D_PERFLAB_WRITE=1` and `SUPABASE_SERVICE_ROLE_KEY` (environment only, never in the repo), and
   set `SERVER3D_CONFIG.perflabServerWrites = true` in `js/server3d.js`. The server then saves the report for the
   coach itself (`server/body3d/body3d/perflab.py`) and the athlete's phone only gets the test id, never the full
   result. Without it the phone saves the test, as before. The coach dashboard drafts the findings when it opens a
   server-saved test (`js/perflab-cloud.js` withDraft).
5. **Legal**: privacy policy and consent wording for under-18s (parent agreement) and the upload; UAE data residency
   for the GPU host; sign off this rule table.
6. Privacy test on a real Postgres: `npm run test:db` (also runs `tests/perflab-rls.sql`).

## Same fault, one set of drills [J] needs QK sign-off

Several findings here are the same fault as an everyday weak link (`js/correctives-rules.js`): knee in → knees moving
in, ankle → heels lifting, squat lean → chest dropping, left/right knee or hip gap → one side working harder,
hip–shoulder separation → limited upper-back turn (`WEAK_LINK` in `js/perflab-rules.js`). While the coach's approved
programme for that fault runs (until its retest date plus 14 days), the app's own correctives for it stand down
(`js/weaklinks.js` blocked(), reason `perflab`), so the athlete never gets two different drill lists for one fault.
Tests: `tests/perflab-weaklinks.test.mjs`.

