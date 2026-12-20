# Studio foundation: area report (20 Dec 2026)

Branch `claude/studio`, cut from `claude/prelaunch-1220` at **93abcb3f** (`93abcb3f9940f9f1c12096767a257ab7e5e35f36`,
"Merge claude/pl-supps"). Brief: QK Wellness Lab ("QK Studio"), `QK-Claude-Master.md` plus the kit (README, SHOT-LIST,
patch notes 01–03, checks/Verification.md, screens, v2/ui, v2/QK-Studio.html). The kit was used as reference only: no
demo, fixed 402×868 canvas, sample dates, mock coach or hard-coded numbers were shipped.

## Base facts

- `sw.js` cache: `shred-qk-v308` (not bumped here; the integrator bumps it).
- Kit patches were written against `ac762b9d`, an ancestor of the base.
- Unit suite at the base (`node tools/run-tests.mjs test:unit`, copy of the base outside the worktree):
  - Asia/Dubai: 494 passed, 7 failed. Asia/Karachi: 493 passed, 8 failed.
  - Six of those (photoserver, security, voicefood, foodclaude, voicetier, gemini-photo) fail only because the checkout
    has no `node_modules`: ES modules ignore `NODE_PATH`, so `@anthropic-ai/sdk` is not found. With a local symlink
    `node_modules → shredbyqk-device/node_modules` (git-ignored) all six pass at the base and on this branch.
  - Known, pre-existing: `journey-trust` 2 date-label checks (both zones); `study100k-evaluator` and `study100k-ledger`
    refuse non-Dubai zones by design (Karachi only); `domaintrain-perf` can time out under load.

## Kit patches (numeric order, each once)

| Patch | `git apply --check` | Result |
|---|---|---|
| 01 private saved blood results in the anatomy viewer; draft scan rules fail closed | clean | applied. Rule logic unchanged; `scanRulesOn()` is false unless `SIGNOFF` in `js/rehab-scan-rules.js` is signed, whatever an old saved switch says. `tests/rehab-scan-ui.cjs` updated (dated) to assert the stricter gate; the rule behaviour itself stays unit-tested. `tests/organ-records-ui.cjs` added. |
| 02 `?qkTheme=studio` client theme preview | clean | applied, then extended into the Studio gate (below). `?studio=1` untouched. |
| 03 first-set Keep / Accept / Edit | failed on context offsets | ported with `patch(1)`: every hunk's context matched current code at an offset, so no newer fix was overwritten. The increase ceiling (smaller of one equipment step and 5 %, checked after rounding) is labelled **[J] PROPOSED, pending QK review** in `js/set-coach.js`. The app's stricter gates (age, pain, restrictions, recovery, rehab, light week, joint flags) still apply first; no 10 %/25 % minimum is forced. `tests/first-load-choice.test.mjs` added to `test:unit`; `tests/first-load-dialog.cjs` added. |

Patch test commands, both zones (unit): rehab-imaging 34 checks (all pass), rehab-scan-rules 58, ownerpreview 39,
gut-organs-bowl 95, anatomy-viewer 55, anatomy-isolation 35, set-coach 51, first-load-choice 9,856 load combinations
plus decline/stale/edit/reload/recovery cases, plus qk-1214-sets, qk-1215-progression, worklog, progression, heavier,
decisions-a-e-1220 (39), syntax (557 files): all pass in Asia/Dubai and Asia/Karachi.
Browser (through the lock): see "Tests" below.

## Studio shell

- Gate: `?qkTheme=studio` (exactly one value) for one load; `?qkTheme=classic` or any other value forces classic;
  otherwise the launch switch `studioShell` (`js/launch-flags.js`, **off**, per phone, documented in
  `docs/launch/flags.md`, owner checkbox in Owner preview). No new flag store.
- Closed gate: the classic app is unchanged. The only code that runs is the gate check; no attribute, stylesheet,
  font or DOM change, and no Studio file is requested (browser test checks the request log).
- Open gate (`js/studio-shell.js` `applyStudio`): `html[data-qk-theme="studio"]`, `css/studio.css` loaded, the
  existing `.tabs` buttons reordered and renamed Home · Train · Nutrition · My Health · Coach (Coach is a new button
  on the existing `talk` route), Mind's button hidden but its route kept, a shortcuts row on My Health (Mind, Blood
  results, Brain check, Help now), My Health heading. `tab()` lights the Studio tab (`studioLit`), sets the area accent
  (`markArea`) and names Back buttons with the new tab names. Same router, back stack, lock checks and clean-up.
- Design system: `css/studio.css` tokens and primitives (README.md has the list). Ink base, ivory text, thin edges,
  one icon family (the app's line icons), seven area accents, 18–24 px gutters, 32–38 px titles, 48–64 px headline
  values, tabular numbers, 220 ms navigation, reduced motion, more contrast and forced colours handled. Text tokens
  ≥ 4.5:1 on ink and surface-2; each accent ≥ 4.5:1 on ink and under its on-accent text (unit-tested).
- Inter 400/700 local in `fonts/inter/` with OFL.txt; `tools/build-native-web.mjs` now copies `fonts/` into the app.
- Assets: `img/studio/` five stills resized to 720 px, WebP q60, 184 KB total, no text in the images, `CREDITS.md`
  (generated stills = concept art, not a client; BodyParts3D CC BY 4.0 and ymove "confirm rights before public
  release" noted for the page helpers). Nothing in the shell loads them.
- `sw.js`: `js/studio-shell.js` added to the shell list (required by `tests/sw.test.mjs`); Studio CSS, fonts and
  images are cached on first use only.

## Tests (real counts)

Unit suite on this branch (`node tools/run-tests.mjs test:unit`, both zones, with the `node_modules` symlink):

| Zone | Result | Failures (all pre-existing at the base) |
|---|---|---|
| Asia/Dubai | 502 passed, 1 failed | `journey-trust` (2 date-label checks) |
| Asia/Karachi | 500 passed, 3 failed | `journey-trust` (same 2); `study100k-evaluator`, `study100k-ledger` (refuse non-Dubai zones by design) |

The suite grew by two files: `first-load-choice` (patch 03) and `studio-shell` (36 checks). `launch-flags` 28 checks
(one new for `studioShell`). `sw`, `syntax` (557 files), `atlas-retired` 35, `ownerpreview` 39: pass.

Browser tests, one at a time through the shared lock:

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| `tests/studio-shell-ui.cjs` (new) | 33/33 | 33/33 |
| `tests/organ-records-ui.cjs` (patch 01) | pass | pass (the test sets its own zone, it prints Asia/Karachi both times) |
| `tests/rehab-scan-ui.cjs` (updated, patch 01) | 13/13 | 13/13 |
| `tests/first-load-dialog.cjs` (patch 03) | pass (375×667) | pass |
| `tests/train-flow.cjs` (patch 03 recommended) | 131/131 | — |
| `tests/nav-route-ui.cjs` (router regression) | 73/73 | — |

`studio-shell-ui` covers: classic has no Studio attribute, stylesheet, control or request (stylesheet, font, images);
classic tab order and names; urgent help one tap from Mind (classic) and from Mind, My Health and Coach (Studio);
exactly five Studio destinations; each lights only itself; all 37 screens open as in classic and light one of the five;
15 old deep links open the same screen in both looks; Me still opens from the profile button; Back from Blood
results says My Health; no sideways scroll on the five tabs at 320/375/390/402/430; tab names and day labels on one
line at every width; the owner switch turns Studio on and `?qkTheme=classic` beats it; no page errors.

Screenshots (`shots/`, WebP): Home at 320, 375, 390, 402, 430; Train, Nutrition, My Health, Coach at 390. The person
in them is the test's made-up sign-up on a fixed test date, not a client.

Found and fixed while testing: at 320 px Inter wrapped "My Health" and Home's "Today" day label onto two lines
(rule in `css/studio.css` for ≤ 340 px, now asserted); the classic "no Studio file" check first matched the gate
module itself and the separate recording tool (`js/studio.js`), so it now checks the Studio look files only (dated).

## Needs QK / clinician / device

- QK: approve or change the **[J] first-set increase ceiling** (smaller of one equipment step and 5 %).
- QK + physio: the scan tick-list rules stay off until `SIGNOFF` in `js/rehab-scan-rules.js` names the signers.
  (Memory says rehab rules were signed off; the scan tick-list rules' own record is empty, so they fail closed.
  Nobody's name was filled in.)
- QK: approve the Studio look before `studioShell` is turned on for anyone; then the five-tab change is a
  navigation decision for every client (Mind leaves the bar, reached from My Health).
- QK: commissioned photography to replace the concept stills (kit SHOT-LIST.md); ymove clip rights before release.
- Device: check Inter rendering and the tab bar on a real iPhone (safe areas) with the switch on.

## Not done here (for the page helpers)

No Studio page layouts yet (Home, Train, Nutrition, My Health/Bloods/Brain/Rehab with 4D anatomy, Coach, the rest).
They build on `README.md` and `routes.md` in this folder.
