# Studio: the gaps (20 Dec 2026)

Branch `claude/st-gaps`. Area: the brief §13 journeys that had not been run through the Studio layer, the knee-view
leak, the thirteen routes that had only a Studio summary card, and the Ask QK buttons left open by the Coach helper.
Every browser result here is **browser emulation** (headless Chromium, software WebGL, fixed page clock), not a
device result.

## What changed

| File | What |
|---|---|
| `js/studio-gaps-data.js` (new, pure) | One reader per route (`routeCard(id, S, now)`) for calm, cycle, fitage, vitals, bodycomp, gut, skin, skinroutine, skincheck, hair, scalp, senses, family (and hearing). Each returns a hero (eyebrow, title, dated lines), an empty state, at most one action that names a classic control, and the §10 boundary note. Reads family history only through the classic tile (`js/biology.js tiles`), so the family privacy test's file list is unchanged. |
| `js/studio-health.js` | The old one-line summaries for these routes are replaced by `routeCard` cards (`[data-st=gap-hero]`). New export `routeDrawn(id)`: re-wires the card's action after the classic page has drawn, so a control drawn late (`#cyTodayBtn`, `#bcMeasure`, `#skFile`) is found. Links `css/studio-gaps.css`. Ask QK buttons on blood result rows (`result:<test>@<sample time>`) and on today's check-in in Mind (`checkin:<YYYY-MM-DD>`). |
| `css/studio-gaps.css` (new) | Scoped to `html[data-qk-theme="studio"]`: card title, empty state, wrapping action, 44 px target. |
| `js/app.js` | Start-up fix: Studio module state declared before anything can call `tab()` or `persist()` (below). **Knee-view leak fix** (below): `studioHealthRoute(id)` calls the cached Studio health module synchronously from `tab()`; `routeLoad` calls `routeDrawn` after a lazy page draws. New accessor `loadHold(k)` for Studio Train (below). |
| `js/studio-home.js`, `js/studio-home-model.js` | Studio Train's proposed load now holds for every reason the classic next-load rule holds (see "Bug found: restrictions"), and the "why" line names the reason. Ask QK buttons: Nutrition (`meal:<entry id>`, the latest entry today) and the set card on Train and Workout (`exercise:<at>|<exercise>`, last time's set). `trainNext` passes last time's `at`. |
| `sw.js` | `js/studio-gaps-data.js` in the offline shell. |
| `tests/studio-gaps.test.mjs` (new, unit) | The thirteen cards: empty states, the §10 boundaries, every completion check that can be read from data. |
| `tests/studio-gaps-ui.cjs` (new, browser) | Classic unchanged; empty profile; the thirteen routes; the journeys; Ask QK; screenshots. |
| `tests/studio-health.test.mjs` | The gate check follows `studioHealthRoute` (dated comment); the banned-word scan includes the new file. |
| `tests/studio-home.test.mjs` | One added check: a hold that is not pain says its own reason (dated comment). |
| `package.json` | `studio-gaps` unit test in `test:unit`. |

## The knee-view leak (cause and fix)

Seen once in the 20-entries test: a knee 4D view still present just after a tap on Train.

**Cause.** `tab()` called `import('./studio-health.js').then(m => m.studioHealth(id, …))` on every route change. Even
with the module already loaded, `.then` runs in a later microtask/task, so disposal of the screen being left ran
*after* `tab()` returned. On software GL a knee frame takes ~500 ms; a frame already in flight could append or keep the
canvas, and a read straight after the Train tap saw the old view. The visibility guard only hid the symptom.

**Fix.** `studioHealthRoute(id)` (js/app.js) keeps the loaded module and calls it synchronously, so the old screen's
views are disposed inside `tab()`. Only the very first use (module not loaded yet) is asynchronous, and it re-checks that
the screen is still showing before drawing. The browser test now counts `.st4d` in the same task as the Train tap,
twenty times. Result: see Tests.

## Routes

Status words: working (reads real records and acts through the classic control) · illustrated · simulated ·
unavailable · awaiting review.

| Route | Status | Primary action (classic control) | Data source | Flag | Test | Outstanding dependency |
|---|---|---|---|---|---|---|
| calm | working | Calm now (`#calmNow` → the classic "how tense" sheet) | `S.calm` (aborted sessions not counted) | Studio gate | unit; ui: reach, reduced motion with words and no running animation, sound off by default | — |
| cycle | working (reads no cycle record) | Open your log (`#cyTodayBtn`, drawn late) | none on the card: cycle records are encrypted and stay in the classic page | Studio gate; classic `cycleTracking` + consent + visibility | unit: no ovulation/fertility/pregnancy text; ui: same on screen | The card cannot say "last period N days ago" without reading the encrypted store; left to the classic page on purpose |
| fitage | working | Answer / update the questions (`#faWaist`) | `S.fitage` via `visibleTests` / `liveFitAge`; heart-rate source named | Studio gate; `hideFitnessAge` hides card action | unit: no valid test → no estimate; hidden → nothing; no age figure on the card | Watch vs clinic split for the heart-rate source does not exist in the data (`rhrSource` only) |
| vitals | working | Measure heart rate (`#vHr`) | `S.vitals` (latest, with its age) | Studio gate | unit + ui: a 3-day-old reading says "3 days ago" and "not live" | — |
| bodycomp | working | Add a measurement (`#bcMeasure`, drawn late) | `S.scans` (tape / device), weigh-ins (`allWeights`) | Studio gate | unit: grouped by method; no body-fat figure; photo boundary | — |
| gut | working | Log today (`#gutCheck`) | `S.gut.log` (days with a note, last 14) | Studio gate; classic `digestionView` | unit: no cause from a shared date | — |
| skin | working | Take this week's photo (`#skFile`, the classic picker) | `S.skin.photos` dates and light (`lightDiffers`) | Studio gate | unit + ui: unmatched light disclosed; "cannot see below the skin"; ui: the action opens the file picker | — |
| skinroutine | working | Answer 5 questions / Edit your routine (`#srQs` / `#srMine`) | `S.beauty.skin.routine`, `S.skin.done` | Studio gate | unit | — |
| skincheck | working | Start the face scan (`#scIntro`) | `S.skinCheck.checks` dates | Studio gate | ui: camera denied → stays on the page, then leaving leaves no stream | On-device face model: in emulation the scan reports "not available" (no model), so the camera-granted path is not exercised here |
| hair | working | Start / open your hair log (`#hrProfile`) | `S.beauty.hair` typed comb counts and photo dates | Studio gate; classic minor gate | unit + ui: no density or count from a photo | — |
| scalp | working (prototype) | Take scalp photos (`#spMain`) | `S.beauty.hair.scalp.scans` dates only (its `measures` are never shown) | `scalpScanner` prototype flag (default on): off → no action, the classic off notice | unit + ui (flag on and off) | Prototype status of the scanner itself |
| senses | working | Answer / change the questions (`#seCheck`) | `S.senses` (eyes and ears counted separately) | Studio gate | unit + ui: eyes and ears separate; "not an eye or hearing test" | — |
| family | working | Answer / Add or change (`#famRoot`) | `S.family` through `biology.tiles` only | Studio gate; adults only (no action under 18) | unit + ui: entry count only, no condition named, the client's own record unchanged | — |
| hearing | unavailable to clients | — (router sends it to senses while `listeningPractice` is off) | — | `listeningPractice` | unit | — |

## Journeys (brief §13) run through Studio

See Tests for the result of each.

- **Food edit, and an offline entry replayed exactly once.** Add through Studio Nutrition's "Log a meal", edit the same
  entry from the diary (same id, new amount, Studio headline follows). Then offline, add another food; back online the
  fake server's `food_days` row for today holds it once, after two syncs.
- **Camera route and Quick Log from Studio Train.** Studio Train → workout log → "Form check": the camera is asked for;
  denied, the live view says "Camera blocked…", nothing keeps running, End set then Done records **no** set, and the
  Studio workout card is back. Quick Log: with the default "quick" logging, Start from Studio Train opens the classic
  workout list with every weight filled in and one ✓ per set (`beginFlow` → `openWorkLog`); Studio's "Log set" is that
  ✓, and one tap logs exactly one set. (The older "Today's exercises" fold sits in `#trainSpare`, which is hidden in
  classic too, so it is not a route in either theme.)
- **Next-load dialog declined and closed.** In the workout list, a weighted exercise with no set yet: a 60 kg first
  set reported "Max" opens "Next set only"; Keep records the safe default; on a second such exercise, Escape closes it
  with the same safe default; plan and progression unchanged.
- **Duplicate cloud sync of a set.** The real sync code against a fake server without `sync_sets` (old upsert path):
  synced, then a reply lost after the server applied it, then synced again. Every set is on the server once with the
  time it was logged; the sets were sent more than once.
- **Restrictions other than pain.** See the bug below.
- **Empty profile, no permissions.** Wellbeing sign-up with every optional step skipped: Home opens on Home with one
  first task, no sample metric, no number on any of the thirteen cards, and no camera, notification or location ask.
- **Two accounts on one phone.** Person B is refused while A's records are on the phone (no request with B's account);
  after "Delete all my data" B connects, and Home, Nutrition, Train, Bloods and Mind show none of A's name, meals,
  sets, blood results or check-in.

## Bug found and fixed: restrictions did not all hold the Studio proposed load

Studio Train held the proposed load at last time only when the activity gate was restricted, or when a sore area
touched *this* exercise. The classic next-load rule (`nextLoadPlan` `mayRaise`) also refuses an increase when a joint
was flagged on this exercise in the last 14 days, when pain is reported anywhere, and for an area back from a sore spot.
So with a joint flag Studio could show a "Proposed" above last time that the classic rule would never offer. And every
hold said "you reported pain", including a rehab warning.

Fix: `loadHold(k)` (js/app.js) returns the classic reasons in words; Studio Train holds for any of them or a
restricted day, and the "why" line says which (joint pain flagged / you reported pain / back after a sore spot / your
rehab plan comes first / today is restricted for safety). The browser test checks an urgent rehab warning
(`S.rehab.warning`, level urgent, unresolved) and a joint flag against a baseline where the person's own usual weight
puts today's plan above last time.

## Bug found and fixed: Studio state read before it existed at start-up

Found while rerunning `studio-health-ui`: after a reload in Studio, two module-level `let`s in `js/app.js` were read
during start-up, before the line that declares them had run (JavaScript's temporal dead zone):

- `stHomeT` (Studio Home's repaint timer): `persist()` → `studioRepaint()` is called by `initLearn` during start-up.
  The console showed "Cannot access 'stHomeT' before initialization" and the first Studio repaint was lost. This was
  already on `claude/studio` (the same test crashes there at the same reload).
- `stHealthMod` (added in this branch for the knee fix): `tab()` → `studioHealthRoute()` on a restored route.

Fix: both are declared with the imports at the top of `js/app.js`, with a comment saying why. The gaps browser test
reloads on a Studio health route and fails on any "before initialization" message.

## Ask QK buttons (open item 1 of coach-rest-perf.md)

Nutrition (latest meal today), Train/Workout set card (last time's set), Bloods (each result row) and Mind (today's
check-in) carry only `data-askqk` references; the document-wide handler in `js/talk-ui.js` does the rest (account check,
permission for results and check-ins, three sections, back). Tested from the workout: the rest timer keeps running and
is not restarted, and a typed weight is still in its box after "Back".

## Tests

All browser runs went through the shared lock, one at a time; "both zones" means `TZ=Asia/Dubai` and `TZ=Asia/Karachi`.

| Test | Result |
|---|---|
| `tests/studio-gaps.test.mjs` (unit) | 84/84 in both zones |
| `tests/studio-home.test.mjs`, `studio-health.test.mjs`, `studio-shell.test.mjs`, `family*.test.mjs`, `sw.test.mjs` (unit) | all pass in both zones (71, 67, 36, 29 + 77, all) |
| Whole `test:unit` (514 commands, each run separately) | Dubai: 513 pass, 1 fails: `journey-trust` (see Open items, already failing on `claude/studio`). Karachi: 511 pass, 3 fail: the same `journey-trust`, and `study100k-evaluator` / `study100k-ledger`, which refuse to run outside `TZ=Asia/Dubai` by design |
| `tests/studio-gaps-ui.cjs` (browser) | **71/71 in both zones** on the final code |
| `tests/studio-health-ui.cjs` | 74/74 in Dubai on the final code. Before the start-up fix it crashed at its reload step (on `claude/studio` too). Karachi: 74/74 on the final code (an earlier Karachi run failed one check once: the 4D slow-playback frame-rate check, see Open items) |
| `tests/studio-shell-ui.cjs` | 33/33 in both zones on the final code |
| `tests/studio-home-ui.cjs` | 43/43 in both zones on the final code |
| `tools/studio-shots.cjs` (37 routes × 5 widths) | 187 shots in `shots/all`, 0 page errors. The 10 "need a look" are the two redirects by design: `health` opens Longevity and `hearing` opens Senses (practice switched off) |
| `tools/studio-walkthrough.cjs` | **6 of 6 steps ran**, 0 page errors (Dubai). Steps 2, 4 and 5 had been skipped because the script looked for guessed selectors; they now tap the real controls: the next set's weight in the workout list then its ✓ (8 → 10.5 kg logged); Knee motion → Pause → drag to rotate → Play → Log symptoms; Bloods → an organ callout → the result with its reference interval and source. A made-up rehab plan is seeded like the other made-up records. Video: `walkthrough/studio-walkthrough.webm`, 1.0 MB (re-encoded from the 6.1 MB recording, VP9, no audio) |

What the gaps browser test covers: classic with the gate closed; the empty profile; all thirteen routes (shape, the
action reaches its classic control, §10 wording, seeded records, flag on/off for scalp, camera denial for the face
scan, reduced-motion Calm, 320–430 px, 200 % text and right-to-left at 320 px); the knee leak (twenty Train taps, read
in the same task); a reload in Studio; every journey above; Ask QK from meal, result, check-in and a workout set.

## Open items

1. **Face scan, camera granted.** Emulation has no on-device face model, so the scan says "not available"; only the
   denied path is exercised. Needs a device run.
2. **Cycle card reads no record.** On purpose: cycle entries are encrypted and stay in the classic page. The card
   cannot say "last period N days ago" without a decision to read that store.
3. **Fitness age has no watch/clinic split** for its heart-rate source (`rhrSource` only). The card names the source
   it has.
4. **Ask QK on Nutrition** offers only the latest meal of today, not every entry.
5. **Stricter holds on Studio Train.** A joint flag, pain anywhere or an area back from a sore spot now hold the
   proposed load, as the classic rule always did. People who saw a Studio "Proposed" increase on those days will now see
   "Same as last time" with the reason.
6. **`tests/journey-trust.test.mjs`** fixes `now` to 19 Dec 2026, but the code it calls reads the real clock, so two
   "dated today / Yesterday" checks fail on any later day. Already failing on `claude/studio`; not in this area, so not
   changed here.
7. **Quick Log naming.** Studio's Quick Log is the quick workout list (default logging). The older "Today's exercises"
   fold lives in `#trainSpare`, hidden in both themes; if QK wants a separate Quick Log sheet in Studio, that is new
   design work.
8. **4D player wording (Health helper's area).** In software GL the knee view is held still with "Paused: this device
   draws the motion slowly…", while its button still reads "Pause" (state `playing: true`); visible in the walkthrough
   video at 0:30. The Health helper's slow-playback check failed once on this in Karachi and passed on the rerun. Worth a
   look: the button could read "Play" while the motion is held still.
