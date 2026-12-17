# Running: plans, drills, gait check → plan, sprint form check

Built 2026-12-10 (branch `claude/fx-runcore`). Research source: `.claude/worktrees/RESEARCH-RUNNING-2026-12-10.md`
(and `running-conditioning-2026-12-01.md` for VDOT, the session-spike rule and camera limits).

Items marked **[J]** are coaching judgement calls for QK (S&C coach) to sign off. They are the app's defaults, not
trial results.

## Files

| File | What it does |
|---|---|
| `js/running.js` | Paces (VDOT), predictions, all plan templates, strength per week, warm-ups, heat bands, the running week for the schedule |
| `js/rundrills.js` | Drills and runner-strength library (purpose, 3-step how, dose, findings addressed, evidence level), warm-up builder |
| `js/gaitplan.js` | Gait/sprint findings → plan add-ons, apply/remove, 4-week re-check, before/after comparison |
| `js/sprint.js` | Sprint form check from side-on video: contact/flight, step length/rate, trunk angle, front-side, heel recovery, foot landing |
| `js/run-ui.js` | Lazy-loaded running sheet: picker, gait-first offer, week view, add-ons, re-check, drills library, sprint check |

## API for other screens (hybrid helper)

All pure; `S` is the app state. Nothing here writes to `S` except `applyAddons` / `removeAddon` (which take `S.run`).

```js
import * as run from './js/running.js';

run.planFor(S)                 // the user's current plan object, or null (reads S.run.plan, S.run.test, S.run.addons, S.profile)
run.runningWeek(S, weekIndex?) // null without a plan, else
// { week, of, kind: 'build'|'easy week'|'taper', km, name, template, start,
//   days: [{ key:'YYYY-MM-DD', at, weekday (0=Sun), items: [
//     { kind:'run', key, title, detail, km, band, type, target:{pace,effort,hr,feel}, warmup:{mins,drills,steps}, done },
//     { kind:'strength', key, title, detail, items:[{id,name,dose,lib,added}], done } ] }] }
run.runningDay(S, at)          // items on one calendar day
run.runningDays(S, fromAt, toAt) // { 'YYYY-MM-DD': items } for a range (one plan build)
run.weekNumber(S.run, plan)    // current 1-based plan week
run.plan(id, opts)             // raw plan: id in TEMPLATES; opts { days, vdot, weeklyKm, longest30Km, slower, bmi, age,
                               //   level (marathon), division (hyrox), sport (sprint), drills, strengthAdd }
run.target(band, { paces, age }) // pace / effort / heart rate for a band
run.heatBand(wbgt)             // low / moderate / high / extreme
run.strengthWeek(id, kind, n)  // the strength list for a week
run.TEMPLATES, run.MARATHON_LEVELS, run.HYROX_DIVISIONS, run.HYROX_STATIONS, run.SPRINT_SPORTS, run.RUN_DAYS, run.HEAT_NOTE
```

Session `key`s (`"<week>-<i>"`, strength `"<week>-s<n>"`) are what `S.run.done` stores. GPS-tracked runs from the hybrid
screens can mark a planned session done by setting `S.run.done[key] = Date.now()` and pushing `{ at, km, key }` to
`S.run.log` (the same thing the Done button does). `S.run.plan.weekdays` (optional array of weekdays, 0 = Sunday) overrides
the default run days when its length matches the week's sessions.

```js
import * as GP from './js/gaitplan.js';
GP.addonsFor(gaitOrSprintResult, 'gait'|'sprint') // up to 3 blocks: { id, because, drills, strength, target, howOften }
GP.applyAddons(S.run, blocks, ids), GP.removeAddon(S.run, id), GP.addonIds(S.run)
GP.recheckDue(S.run, S.gaits), GP.snapshot(gaitResult), GP.compare(before, after)
import { analyseSprint, simulateSprinter, FILMING, precision } from './js/sprint.js';
```

## What the user sees

- **Running sheet** (Training → "Running: your paces and a plan"): test run → paces; plan picker with General running,
  Base, 5K, 10K, Half, Marathon (beginner / intermediate / advanced), Hyrox-style (division), Sprint and speed (sport).
- **Gait check first**: starting a plan (not run-walk) without a running video in the last 60 days offers "Film my
  running first" or "Skip and build my plan". Sprint plans offer the sprint check.
- **After a running gait check**: a card "Drills and strength that match this check", one line per finding starting
  "Added because your gait check showed …", each with a tick box. The user confirms ("Add to my plan" / "Add these and
  build my plan"). Add-ons show in the plan with **Remove**, in warm-ups and strength lists ("from your check").
- **Plan card**: the week laid out on days (Mon–Sun), each run with target (pace · effort · heart rate), a warm-up
  with drills, Done; runner strength on lifting days or easy days; week arrows; notes incl. UAE heat.
- **Re-check**: a card counts down 4 weeks from the add-ons; then "Film my running" and, after the video, a
  before/after table ("about" numbers, words: about the same / moved the way the drills aim for / moved the other way)
  with a note that these are patterns in two videos.
- **Drills and strength** library sheet, each with evidence label (Good evidence / Some evidence / Coaching practice).
- **Sprint form check**: filming tips, record / upload (with slow-motion choice) / demo; result shows contact, flight,
  step rate/length, speed (with height), trunk angle first vs later steps, front thigh at toe-off, knee fold, foot
  landing, and the precision sentence for the frame rate. Findings → drills, same "Add to my plan" card.
- **Training week strip** shows "Run" (or "Push + run") on planned run days; tapping a day lists the runs.

## Plans

Shared rules (`RULES`): no run > 110% of the longest run in the last 30 days; build steps ≤10% (5% gentler); every 4th
week −25%; most running easy (tested ≥70% by distance); Daniels caps: interval work ~8% of the week, threshold ~10%.

| Plan | Weeks | Days | Structure |
|---|---|---|---|
| General running | 12 | 3–5 | 1 quality a week (fartlek / threshold alternate), strides, long run ≈30% of week, no taper **[J]** |
| Marathon beginner | 18 | 4 (3) | 1 quality (threshold / steady alternate), long ≤30 km or ~3 h, 3-week taper **[J]** |
| Marathon intermediate | 16 | 4–5 (3) | 2 quality (steady + threshold/interval), long ≤34 km, MP inside long runs in the last 6 build weeks **[J]** |
| Marathon advanced | 18 | 5–6 | as intermediate, long ≤36 km, MP blocks start bigger **[J]** |
| Taper (marathon) | 3 | | ≈ −20% / −40% / −58%, keeps intensity (Bosquet 2007; Pfitzinger) |
| Hyrox-style | 12 (16 gentler) | 3–5 | wk 1–6: 1 km repeats + station skill at division load; wk 7+: compromised running (station → 1 km at goal pace); half sim mid-plan, ¾–full sim 3 weeks out; last 2 weeks −30%/−50% **[J]** |
| Sprint | 8 (10 gentler) | 2–3 | acceleration 4–8 × 10–30 m (≥1 min rest per 10 m), flying 3–6 × 10–30 m (3–5 min), speed endurance 60–80 m for track only in the second half, tempo 100 m on the low day; short-to-long; deload every 4th week; 48 h between fast days **[J]** |

Sprint sports: track; football and hockey (5–20 m, curved runs/cuts); cricket (17.7 m between the wickets, turns, bowler
run-ups count as sprint work); MMA (3–10 m footwork bursts). **[J]**

Hyrox-style loads per division come from the research file's 25/26 singles rulebook summary and are flagged "check
your event's rulebook" in the app. "Hyrox" is a trademark; the app says "Hyrox-style" and that the plan is not made or
endorsed by its owner. No logos, no rulebook text. **[J]** whether to keep the word at all (legal check).

## Strength for runners (`strengthWeek`)

2 sessions in build weeks, 1 in easy/taper weeks, none in race week **[J]**.
- Distance: back squat (heavy, 3 × 3–5 ~80–85%, or 3 × 6–8 if new), RDL, straight- and bent-knee calf raises (3 s
  down), side-lying abduction, short-foot, Nordic curls from week 3, pogo hops; bounding from week 4 (not General).
- First 5K: bodyweight only (calf raises, single-leg bridge, side-lying abduction, short-foot), pogo hops from week 5.
- Sprint: Nordics, RDL, hip thrust, calf raise, Copenhagen.
- Hyrox-style: squat, RDL, calf raise, Nordic, side-lying abduction (station work is in the sessions).
Gait add-on strength items join the list, marked "from your check".

Evidence: heavy strength and running economy (PMID 26694507, 36370207 — plyometrics alone trivial); soleus load (Dorn
2012, PMID 22573774); foot-core programme and running injuries (Taddei 2020, PMID 33156692); Nordic programmes and
hamstring injuries (van Dyk 2019, PMID 30808663) and Copenhagen adductor (Harøy 2019, PMID 29891614) — the app says
"may lower the risk", never prevents. Hip + knee work for kneecap pain (Willy 2019 CPG, PMID 31475628).

## Warm-ups (`warmup(kind, extraDrills)`)

Easy: brisk walk, leg swings, ankling, A-skip (7 min). Long: same with ankling. Quality: 8–10 min jog, leg swings,
A-skip, high knees, butt kicks, 3 strides (15 min). Hyrox: A-skip, high knees (15 min). Speed: A-skip, wall drill, pogo
hops, 3 build-ups to 90% (20 min). Gait add-on drills go first. **[J]** B-skip left out of the default speed warm-up
because some coaches drop it for hamstring load.

## Gait / sprint finding → drills (`addresses` in `js/rundrills.js`)

| Finding | Drills (best evidence first) | Strength |
|---|---|---|
| Low cadence | metronome run (+5–10% of current, never a fixed 180; Heiderscheit 2011), quick strides, pogo hops | — |
| Overstriding | quick strides, metronome run, A-skip, ankling | — |
| Limited hip extension | bounding, skips for height/distance | RDL, single-leg bridge, hip thrust, split squat, hip-flexor stretch |
| Stiff-knee swing | A-skip, high knees, butt kicks | quad stretch |
| Heel stays low (sprint) | butt kicks | Nordic |
| Hip drop | — | side-lying abduction, banded walk, step-down, single-leg balance |
| Knee drifts in | — | side-lying abduction, banded walk, clamshell, step-down |
| Crossover steps | line run | side-lying abduction, banded walk |
| Leaning forward | — | single-leg bridge, hip-flexor stretch |
| Uneven steps | — | step-down, split squat, single-leg balance, single-leg RDL |
| Upright too soon (accel) | wall drill, hill sprints | — |
| Front thigh low at toe-off | A-skip, high knees, wall drill, wickets | — |
| Foot ahead of hips at speed | B-skip, straight-leg bounds, wickets, ankling | Nordic |
| Long ground contacts | pogo hops, straight-leg bounds, ankling | calf raises (straight and bent knee) |

Up to 3 blocks, 2 drills + 2 strength each, no repeats. **[J]** mapping.

## Sprint form check thresholds **[J]**

Phone side-on, 8–10 m back, hip height, 10 m zone; slow motion preferred. Contact = foot at ground level (within 3.5%
of leg length) and moving slower than half the hip speed. Contact/flight times are only called a "fair guide" at ≥100
fps; below that "rough guide only (about ±33 ms at 30 fps)", and "long ground contacts" is never judged.
- Acceleration: trunk < 25° from upright in the first steps → "Upright too soon".
- Top speed: trunk > 20° → leaning; knee fold < 100° → heel low; foot > 0.35 leg lengths ahead of hips → reaching;
  contact > 140 ms (≥100 fps only) → long contacts.
- Front thigh at the other foot's toe-off < 50° (40° in acceleration) → front side low.
Synthetic tests (`tests/sprint.test.mjs`) check each measure against known values at 240 and 30 fps.

## Re-check **[J]**

28 days after the add-ons. Differences smaller than step rate 3/min, angles 5°, knee drift 3%, step width 8% are
"about the same". Wording is patterns, never "improved", "accurate" or "caused by".

## Not built here

GPS run tracking and the Hybrid athlete section (other helper). Heart-rate zones use % of age-predicted max when age is
known **[J]** (no lab test, no HR strap pairing).
