# Navigation maps: before and after (16 Dec 2026)

Generated data: `inventory-before.json` (`node tools/nav-inventory.mjs 6dc7480`) and `inventory-after.json`
(`node tools/nav-inventory.mjs`). Entry-point counts are places in markup and code that open a screen; they are not
usage figures. No usage data exists for this build, so frequency is **unknown** everywhere.

## Before (baseline 6dc7480, shell v267)

```
Bottom bar (5):  Training · Nutrition · [Home] · Longevity · Mind        Avatar (Me) on Home → Progress + Settings
Home ─┬─ score card ─→ Progress ─→ Leaderboard (coach members only)
      ├─ cards: Quick start, first-day tour, Today/Start, scores, Cycle, later-question, week moment,
      │         readiness, mood, brain, blood due, chat, recover, … (2 kept, rest under "More for today")
      └─ Cycle card ─→ Cycle (no tab; Back = Home)
Training ─→ Hybrid · Run/Gait · Rehab · Movement lab · Performance Lab · Combine · Body scan · Workout
Nutrition ─→ food sheet (search, barcode, voice, photo), diet plan, supplements, targets
Longevity (tab) ─→ Bloods · Family · Body composition · Fitness age · Vitals · Skin ─→ Skin routine/check · Hair
Mind (tab) ─→ Calm · Quran ─→ Reader · Help now
```

## After (this branch)

```
Bottom bar (4):  [Home] · Training · Nutrition · Health                  Avatar (Me) on Home → Progress + Settings
Home   — unchanged entry points (Stage 3 reorders its first screenful)
Health ─┬─ For you now (max 2, only when true): rehab hold / rehab plan · your cycle (if tracking) · new blood results
        └─ list: Mind and calm ─→ (all former Mind screens)
                 Body and check-ups ─→ (all former Longevity screens)
                 Cycle (only if tracking)
                 Get help now
Mind and Longevity screens: "‹ Health" back button; the Health tab stays lit on every screen inside them.
```

## Tabs removed or merged

| Before | After | Kept how |
|---|---|---|
| Longevity tab | Health → Body and check-ups | Same screen and sub-pages; `?tab=longevity` and saved state still open it; Back → Health |
| Mind tab | Health → Mind and calm | Same screen; `?tab=brain` and `?tab=mind` open it; Back → Health; mood, brain and support cards still on Home |
| Five-tab bar, Home in the middle | Four-tab bar, Home first | Keyboard and screen-reader order is now Home, Training, Nutrition, Health (the removed buttons are gone from the DOM, not hidden) |

## Task tap counts (from a fresh Home, counted from the markup)

| Task | Before | After | Note |
|---|---|---|---|
| Open Mind | 1 | 2 | Cost of the merge. Mood check-in, brain card and Help now stay on Home (0–1 tap) |
| Open blood results | 2 | 3 | Health → Body and check-ups → Bloods; new results (≤14 days) show under "For you now": 2 taps |
| Open Cycle (tracking) | 1 (Home card) | 1 (Home card) or 2 (Health) | unchanged from Home |
| Get help now | 1 (Home fold) | 1 (Home) or 2 (Health) | Health always lists it |
| Training, Nutrition, Home | 1 | 1 | unchanged |

Measured browser tap counts and words per screen: `node tools/nav-audit.cjs` (existing tool) after Stage 3.

## Decisions per destination

| Screen | User task | Decision |
|---|---|---|
| today (Home) | see how I'm doing and what to do next | keep; Stage 3 makes it one decision |
| train, food | log and do | keep as tabs |
| brain (Mind) | mood, calm, focus, faith | move under Health |
| longevity | biology, check-ups | move under Health, renamed "Body and check-ups" in the hub |
| cycle | track periods (opt-in) | keep Home card; also under Health for trackers |
| help | urgent support | keep on Home and always listed in Health |
| progress | scores, reports, settings | keep behind the Home score and the avatar |
| board | competition | keep behind the Home score (Stage 5 adds Global/Friends inside it) |
| quran, reader, lab | 1 entry point each | keep (reachable, unique content); no orphan found |
