# Hybrid athlete and run tracking

Added 2026-12-10. Entry: Training tab → "Hybrid athlete", and the "Hybrid athlete" button under the sign-up goal
choice. Screen `#hybrid`, code in new modules only:

| File | What it does |
| --- | --- |
| `js/hybrid.js` | Builds the combined week (running + gym, or running + sport); readiness changes to the day; rule checker |
| `js/run-adapter.js` | One shape for the running side. Uses `runningWeek(S, week)` from the `runcore` helper when it lands; until then `js/running.js` `plan()` plus a speed block |
| `js/runtrack.js` | GPS clean-up, auto-pause, splits, best efforts, records, elevation, grade-adjusted pace, effort score, fitness and freshness, zones, same-route matching, shoes, weekly goal, challenges, year in review, live recorder |
| `js/runprivacy.js` | Privacy zones, what a shared run contains, under-18 rule, personal and community heatmaps |
| `js/segments.js` | Segments, own-effort ranking, "Home Ground", route builder, route suggestions |
| `js/runsocial.js` | Feed, kudos, comments, clubs, block/report, safety beacon. Social is off until the server is on |
| `js/hybrid-ui.js` | The screen (lazy). Record, summary, progress, segments, routes, heatmap, social, privacy |
| `supabase/migrations/20261210_hybrid_runs.sql` | Server tables and row-level security (not yet run) |

Tests: `tests/hybrid.test.mjs`, `tests/runtrack.test.mjs`, browser `tests/hybrid-ui.cjs`.

`[J]` marks a coaching judgement call: a sensible default from the evidence, not something the evidence fixes. QK to
sign these off.

## The combined week

Evidence: concurrent-training reviews (Wilson 2012; Murlasits 2018; Schumann 2022), Petré 2021 on order, research
brief `RESEARCH-RUNNING-2026-12-10.md`.

- Priority comes first. "Running first", "Balanced" or "Strength first" decides order on shared days and how many
  heavy-leg days there are. [J] Running first: at most 1 heavy-leg gym day; otherwise at most 2.
- Hard running and heavy legs go on the SAME day (high-low), at least 6 hours apart, so the easy days stay easy.
  Priority goes first in the day. [J] 6 h minimum; the app labels them morning and evening.
- No heavy legs the day before a long run, interval or tempo run. [J]
- No two hard days back to back; at least one full rest day. [J] At most 4 hard days a week (3 in a match week).
- Long run on Saturday by default, rest day after it when possible. [J]
- No sprints or jumps the day after heavy legs.
- Sport: team training and match days are fixed first. No long run the day before or after a match, no hard run the
  day after, no heavy legs in the 2 days before. [J]
- At most 2 sessions a day. [J]
- Weekly running load follows the running plan's own progression;
  the gym side keeps its programme's sets.
- Deload: every 4th week (or when the running plan has an easy week) BOTH sides are lighter: easy running only,
  gym about 40% fewer sets, no heavy legs. [J] Aligned so the body gets one real lighter week.
- Taper: before a race, at most 2 gym sessions, no heavy legs. [J]
- Readiness (the same morning check as the rest of the app): "adjust" trims today's hard work; "recover" moves it up to
  2 days later if no rule is broken, otherwise swaps it for 20–30 min easy or mobility. [J]
- Hyrox-style goal (the word Hyrox is a trademark and not used for the plan): one race-practice session a week,
  1 km runs with a station between. [J]
- Speed goal: two sprint sessions at least 48 h apart. Acceleration 10–30 m, 4–8 reps, 1–2 min rest; flying 20–30 m,
  3–6 reps, 3–5 min rest; stop a set when a rep is more than about 3% slower. Nordic curls twice a week. [J] numbers
  within the published ranges.

Every day in the calendar says why it is where it is ("Why: …").

## Run tracking

- GPS: `@capacitor/geolocation` on the phone, the browser's location in the web app. Foreground only: the screen is
  kept awake (wake lock) and the app says so. **Background recording was not added**: the plugin does not keep
  recording with the screen locked, and doing it properly needs a native background-location service, an "Always"
  permission and an App Store justification.
- Fixes worse than 35 m accuracy or faster than 12.5 m/s are dropped.
- Auto-pause below 0.5 m/s for 4 seconds; resumes when you move. Manual pause leaves the gap out completely.
- Splits every km, read out by QK ("3 kilometres. That one took 5 minutes 2 seconds.").
- Best efforts: 400 m, 1 km, 1 mile, 5 km, 10 km, half, marathon, found anywhere inside a run. Records: best, 2nd and
  3rd of your own; trophies on the run.
- Elevation with a 3 m dead band (GPS altitude is noisy); grade-adjusted pace from Minetti 2002 when altitude exists.
- Effort score: heart-rate based (Banister TRIMP) when heart rate exists, otherwise effort rating × minutes (sRPE).
- Fitness and freshness: 6-week and 1-week averages of effort (all training, runs and gym). The words describe load
  only; the app never says it predicts injury (the load-ratio injury link is not supported, Impellizzeri 2020).
- Map: drawn by the app itself from the GPS points, with no map tiles, so no third-party server and no API key.
- Apple Health: runs from other apps and watches are imported (time, distance) with "Import runs from Apple Health".
- Same route: start and end within 150 m, distance within 7%, 85% of points within 40 m. [J]
- Shoes: 500 km "check them" note, 700 km "most people replace around here". [J]
- Monthly challenges: 50 km, 600 minutes, 12 days. [J]

## Segments

A stretch of one of your runs (at least 200 m). Later runs match when they pass the start and finish (in order)
within 30 m, every second sample point of the segment within 30 m, and the length within −15%/+25%. [J] Ranked against
your own efforts. "Home Ground" goes to whoever has run it most often in 90 days (most efforts, not fastest, so it
rewards turning up). Cross-person leaderboards only through the server, off by default.

## Social

Feed, kudos, comments, clubs (QK Hybrid Club, QK Run Club), monthly challenges, block and report, safety beacon. All of
it is off until QK's server is on and the person turns it on; until then the feed is just your own runs.

## Privacy

Research (Dhondt et al., ACM CCS 2022) recovered the hidden home behind up to 85% of endpoint privacy zones by
comparing many activities. Choices, agreed with QK on 2026-12-10:

1. **Runs are private by default.** Shared runs show distance, time and splits; a map only if the person turns maps on.
2. **Zones are shaded, not cut, for the owner.** The owner sees the full route with the circle drawn lightly on top.
3. **One fixed random offset per zone**, made once and stored (as a fraction of the radius, 15–40%). Never
   re-randomised per run, because averaging many runs would reveal the centre.
4. **Default radius 500 m**, adjustable from 200 m to 1 km. Changing the radius keeps the same offset and margin.
5. The shaded circle is drawn at 1.4 × radius around the offset centre, so it always contains the true zone.
6. **The shared route stops at the circle edge plus a random extra 50–150 m**, fixed per zone. Nothing inside is
   shared, not even rounded points; the line fades in/out only outside.
7. **No route line ends inside the circle** (tested).
8. A zone is added automatically at the start of the first recorded run, so privacy is on before anything can be shared.
9. **Under-18s (and anyone without an age) never share location**: no shared maps, no beacon, never in the community
   heatmap. Enforced in the app and in the database.
10. **Personal heatmap** always available, only to the owner. Its share image leaves out every square in a zone.
11. **Community heatmap** off by default: needs the server, opt-in, adults only, built from shared runs with zones
    already removed, and a square shows only when 3 or more different people ran there. Counts only, no tracks.
12. Safety beacon: up to 3 chosen contacts, up to 4 hours, stops itself, can be stopped any time, random 24-letter link.
13. "Delete all my route data" removes every route but keeps distances and times.

Privacy page text is drafted in `privacy.html` and `docs/PRIVACY-POLICY.md` and is marked for compliance-checker.
