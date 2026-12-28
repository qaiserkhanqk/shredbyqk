# Anatomy viewer: Daily Gym / Injury Rehab / Performance Lab, before and after (17 Dec 2026)

**SYNTHETIC. Every picture here uses one made-up squat (`sampleSquat3d` in `js/move-preview.js`, 4 s, two reps).
It is not a person's data and no number in it describes anyone.**

- **Before:** the current integrate build (`ef35a58`), each column mounted exactly as its screen mounts the viewer.
- **After:** branch `claude/ci-anatomy` with the `anatomyViewer` switch on (it stays off for users).
- **Columns, same scale and moment** (the squat's deepest frame unless noted):
  - Daily Gym: set replay, rep-counter knee range, Back Squat muscles.
  - Injury Rehab: knee bend check, `romInspect('kneeFlexion')`.
  - Performance Lab: the same squat as joint angles, i.e. what the server sends, through `solveFromAngles`.
- Captured with software WebGL (swiftshader), 1140 px wide at 2× scale, by the scratch harness `cmp.html`/`cmp.js`/`capture.cjs` (not shipped).

| Picture | What it shows |
|---|---|
| `before-1-full-side-deepest.png` / `after-1-full-side-deepest.png` | Full body, side, default state. Before: bones only on near-black; rehab opens with the knee isolated, the rest ghosted and a lime arc (the old preview also tinted the whole leg lime). After: muscles and bones, neutral, no arc, data-type tag. |
| `before-2-full-front-deepest.png` / `after-2-full-front-deepest.png` | Full body, front. |
| `before-3-zoom-front.png` / `after-3-zoom-front.png` | Zoom + pressed three times. Before: aims at the body centre. After: aims at the measured or traced knee. |
| `before-4-measurement-side.png` / `after-4-measurement-side.png` | The measurement switched on. Before: lime wedge, rest ghosted, "180° is straight". After: thin neutral line, number outside the body, "Knee bend: … (0° = straight)". |
| `after-5-layer-muscles.png`, `after-5-layer-bones.png`, `after-5-layer-combined.png`, `after-5-layer-combined-seethrough.png` | The layer control (Muscles / Bones / Combined) and the see-through slider. |
| `after-6-closeup-knee-front.png` | Close-up on the measured knee (gym, rehab). The lab has no measured joint here, so it stays whole-body. |
| `before-7-full-viewer.png` / `after-7-phase-timeline-full-viewer.png` | The whole viewer with its controls. After: the knee-bend trace with cursor, the Bottom phase loop selected, elapsed "x s of y s", layer row, phases. |

## What to notice

- **Performance Lab arms:** after, they hang straight down and the note says "Arms are illustrative: no shoulder angles were sent". Before, they followed the leaning trunk.
- **Performance Lab trunk:** it leans further than in the other two columns. The angle-driven model rebuilds the trunk from the hip bend plus the trunk lean, so it doesn't match the camera points exactly. That is a property of the angle data, not something tuned here.
- **Muscle coverage is not complete.** Hands, feet and head/neck have no muscles, and the trunk lacks lats and abdominals. See `../asset-register.md` (the full-anatomy gate is failed).
