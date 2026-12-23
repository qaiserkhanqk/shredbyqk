# Skin, hair and scalp: code trace

Date: 23 Dec 2026. Read-only trace of the working tree at `.claude/worktrees/one-phone-824553`.
Nothing was run. No tests, no browser. Line numbers were read from the files with `cat -n` / Read.
Paths are relative to the repo root. "UI" means text or controls a member can see.
Other helpers were editing js/app.js, index.html and js/owner.js during this trace, so line numbers in those three files may have moved by a few lines. The module files were not being edited.

Contents: 1 Entry points · 2 Per-module answers · A Storage · B Metadata · C Deletion · D Camera stop ·
E Exports · F Compare paths · G Low-quality strings · H Word check · I Gaps · J Tests.

---

## 1. Entry points and stored keys

| Screen | Route id | Where defined | How it is reached |
|---|---|---|---|
| Skin Log | `skin` | index.html:558; js/app.js:683 | Longevity tile `go: 'skin'` (js/biology.js:58); back button to `longevity` (index.html:559) |
| Your routine | `skinroutine` | index.html:569; js/app.js:684 | `data-go="skinroutine"` on the Skin card (js/skinroutine-ui.js:91), in the scan intro (js/skincheck-ui.js:69), in the zone card (js/skin-ui.js:164) |
| Scan face | `skincheck` | index.html:580; js/app.js:686 | `data-go="skincheck"` (js/skin-ui.js:162,164; js/skinroutine-ui.js:68); "My picture" row `go: 'skincheck'` (js/picture.js:48) |
| Hair | `hair` | index.html:638; js/app.js:687 | Longevity tile `go: 'hair'` (js/biology.js:73); js/picture.js:50 |
| Scalp photos | `scalp` | index.html:653; js/app.js:696 | Button on the Hair page, `go('scalp')` (js/hair-ui.js:194), shown only when the flag is on and the member is an adult (js/hair-ui.js:103-106) |

- js/lg-ui.js and js/lg-model.js hold no skin, hair or scalp links. A grep for `skin|hair|scalp` in both returned nothing. The Longevity tiles come from js/biology.js:58,73.
- All five routes are in the face-lock list (`LOCKED_SCREENS`, js/scanprivacy.js:12). The check runs inside `tab()` (js/app.js:633) and on `data-go` taps (js/app.js:9383). The lock applies only when the member has switched it on (js/lock.js:19).
- Modules load lazily: js/app.js:299 (skin), :301 (skin check), :315 (scalp), :319 (hair).

Stored keys:

| Data | Where | Evidence |
|---|---|---|
| Face checks (numbers) | `S.skinCheck.checks` | js/skincheck-ui.js:334; js/owner.js:56 |
| Skin Log ratings, ticks, photo list, daily feel | `S.skin` | js/skin-ui.js:21; js/skinroutine-ui.js:27,99 |
| Routine answers, adjustments, own products | `S.beauty.skin.routine` | js/skinroutine-ui.js:3 |
| Hair profile, comb counts, pull checks, photo list | `S.beauty.hair` | js/hair-ui.js:20 |
| Scalp scans and set-up | `S.beauty.hair.scalp` | js/scalp-ui.js:4 |
| Photos | IndexedDB `shred_skin`, `shred_hair`, `shred_scalp`, object store `photos` | js/skincheck-ui.js:41; js/skin-ui.js:27-30; js/hair-ui.js:26-29; js/scalp-ui.js:23-27; js/owner.js:111 |
| Scalp flag | localStorage `shred_proto_flags_v1` | js/proto-flags.js:60 |

- Backup file: it is `{ ...S, ... }` (js/app.js:5287), so `skinCheck`, `skin` and `beauty` numbers and answers are in it. `otherRecords` adds localStorage records only (js/owner.js:136,138). IndexedDB photo stores are not exported.
- Coach sync: `beauty`, `skin`, `skinCheck` are in the test's NEVER list (tests/privacy-payloads.test.mjs:110). The test fails if a marker from those keys appears in any sync request with default choices (tests/privacy-payloads.test.mjs:134-135). No `forSync` exists in any of the 17 modules.

---

## 2. Per-module answers

Each module answers: (1) camera calculates, (2) user-entered, (3) presentation only, (4) prototype.

### js/skincheck.js (pixel maths for the face)
1. All maths is here. No model in this file. Scores are 0-100 per zone, in CIELAB (`lab`, :101-107). Zones are polygons from face landmarks (`zonePolygons`, :135-150). `scoreZones` (:286-324): tone = spread of lightness (:307); redness = mean of a* above the zone median, after a noise allowance (:308); shine = share of bright, low-colour pixels (:309); texture = local contrast (:310); dark spots and pores = counted dark blobs (:311-316); breakouts = counted small red blobs (:317-320). Under-eye darkness is a lightness gap against the cheek (:347-350). A zone with under 150 skin pixels is not scored (:53, :305). Light is measured by `lightStats` (:154-168): mean L, clipped share, crushed share, side-to-side gap, warmth. `NOISE_SD` is marked provisional (:258). The header says the method has not been validated (code comment, :6, :11).
2. Nothing.
3. `level()` turns a number into a word ('Barely visible' to 'Very noticeable', :80-83). `summary` picks the top signs (:376-384).
4. Not flagged. Thresholds are labelled as judgement in comments.

### js/skinscan.js (guided three-frame scan)
1. Per-frame quality: `frameQuality` (:96-113) uses cheek sharpness (`cheekDetail`, :67-79), glare share, light and pose. `aggregate` (:126-153) needs 3 usable frames, takes the per-zone middle value and withholds a zone whose scores spread by more than 25 points (`FACE_SCAN`, :18-30). Runs on the phone.
2. Nothing.
3. `zoneNote` and `resultLines` (:210-227) are wording built from the scores.
4. Not flagged. All cut-offs marked [J] (:13-14).

### js/skinface.js (face landmarks)
1. Loads MediaPipe Face Landmarker (478 points) as WASM, with the model file `models/face_landmarker.task` (:19-22). It runs on the phone. The only provider is `'on-device'` (:26-34). It returns landmarks only; it does not score skin.
2. Nothing. 3. Nothing.
4. `setProvider` (:39) is a stub for a future provider. No other provider is registered.

### js/skincheck-ui.js (Scan face screen)
1. Calls the above. Frames are downscaled to 1280 px on the long side in a canvas (`frame()`, :247; `MAX_SIDE`, :37).
2. Skin-type quiz (:146-154), worry ticks (:190-196), pasted ingredient list (:201-230, text at :219), the "Also keep the photo on this phone" tick (:109).
3. Zone outline drawn over the capture (`drawMap`, :123-138), zones/original toggle (:102), progress text (:250).
4. None.

### js/skinzones.js
1. Nothing. It groups saved scores into four map zones (:5-10) and words them Low/Some/Medium/High (:21).
2. Nothing. 3. All of it: tint levels and table (:24-46). 4. None.

### js/skin.js (Skin Log logic)
1. `photoLight` (:83-93): mean brightness, share of crushed pixels, brightness of the lightest part. `exposureIssue` (:107-112) and `lightDiffers` (more than 25% apart, :114). No skin measure.
2. Weekly ratings (:10-13), routine ticks (:41-46).
3. Sun/UV estimate text (:18-36), trends of the member's own ratings (:52-69).
4. None.

### js/skin-ui.js (Skin Log screen)
1. `shrink` (:32-38) draws the chosen file into a 480 px wide canvas, re-encodes JPEG 0.75 and reads mean brightness. Nothing else.
2. Ratings (:178-182), routine ticks, weekly photo from `<input type="file" capture="user">` (:131).
3. Face map tints and zone table (:140-170); first and latest photo side by side (:125-129).
4. None.

### js/skincare.js
1. Nothing. It reads saved scores: `concernsFrom` (score 40 or more, or 3+ counted spots, :45-53). `suggestType` ignores the photo (`void zones`, :37).
2. Five quiz answers (:12-23), worry answers (:133-141), pasted INCI text (`splitIngredients`, :260).
3. Recommendation and habit cards (:90, :332, :359).
4. None.

### js/skinroutine.js and js/skinroutine-ui.js
1. Nothing. They read saved checks (`usable`, js/skinroutine.js:62; `findings`, :64).
2. Five questions (js/skinroutine.js:24-41); daily "how is your skin" chips and tags (js/skinroutine-ui.js:86-87, saved at :99-100); own products as typed name and ingredients (js/skinroutine-ui.js:173-175); offer Try it / Not now (js/skinroutine-ui.js:64).
3. Schedule, week plan, pattern lines.
4. None by flag. Leave-on actives are held for members with a declared condition until a rule is reviewed (js/skinroutine-ui.js:40; js/skin-rules.js:56).

### js/skin-rules.js
1-3. Nothing. A register of rules. `REVIEWED` is empty by design (:41-44), so every rule reads `not-reviewed`.
4. Not a prototype flag, but the hold above depends on it.

### js/skin-summary.js
1. Nothing. `skinSummary` (:57-102) uses `trend` from js/skincheck.js (:60) for "since" wording (:99-100).
2. Reads answers and logs from other screens. 3. All output is wording. 4. None.

### js/skinactives.js
1. Nothing. 2. Typed product text is scanned for ingredient names (`findActives`, :115). 3. Clash results (:151). 4. None.

### js/hair.js
1. `photoLight` re-exported from js/skin.js (:213). `lightCheck` (:218-224) judges exposure only. The header says it never measures density from a photo (:3-5).
2. Profile questions (:34-46), weekly comb count (`logCount`, :184), pull check.
3. Trend chart (`chart`, :201), plan cards, patterns (:238-259).
4. None.

### js/hair-ui.js (Hair screen)
1. `shrink` (:30-35): 480 px canvas, JPEG 0.75, `photoLight`. Nothing else.
2. Profile chips, comb count typed number (:128-134), pull check (:136-141, saved at :190), keep-photos toggle (:148), photo from `<input type="file" capture="environment">` (:152).
3. First and latest photo side by side (:149); session-only preview (:150).
4. The "scan scalp" card shows only when `readProtoFlags().scalpScanner` is true and the member is not a minor (:103-106).

### js/scalp.js (scalp photo maths)
1. `sharpness` (Laplacian variance on grey, :127-138); `lightCast` (colour cast, :140-147); `quality` (:155-165); `framing` (:183-204); `otsu` threshold (:208-220); `estimate` (share of scalp-coloured pixels in the guide box, :233-246); `partingWidth` (:248-260); `scalpSkin` (:364-404): flakes per 1000 scalp pixels, shine %, redness as mean a*. On the phone. No external model.
2. Nothing in this file; it validates wash days and parting side in `record` (:337-338).
3. `readout` wording and bands (:494-524).
4. Whole module sits behind `scalpScanner`. `ESTIMATE_NOTE` says the readings have not been checked against a dermatologist's measurements (:299).

### js/scalp-ui.js (Scalp photos screen)
1. Captures a burst of up to 5 frames and keeps the sharpest (`snap`, :166-193). Saved frame is 600x800; analysis copy is 240x320 (:18).
2. Hair-against-scalp tone chips (:70), focus chips (:74), wash days (:248), parting side (:249), red-flag ticks (:250), ratings, or a chosen file (:90).
3. Ghost overlay of the last photo for alignment (:81-85); compare slider and side-by-side (:321-324); spoken prompts (:164).
4. Prototype. Flag `scalpScanner`, read at js/scalp-ui.js:20 and js/hair-ui.js:103. Default is `true` (js/proto-flags.js:14); the file header there says all flags are on since 18 Dec 2026 (js/proto-flags.js:1-2). The comment at js/scalp-ui.js:1-4 still says "OFF by default". The page eyebrow reads "Hair · prototype" (index.html:655). When off: 'The scalp scanner is a prototype and is switched off.' (js/scalp-ui.js:56-57).

### js/scanprivacy.js (shared camera and wipe helpers)
1. Nothing. 2. Nothing. 3. Nothing. 4. None. See sections C and D.

---

## A. Where photos are stored

| Photo | Store | Original or copy | Explicit choice |
|---|---|---|---|
| Face scan | IndexedDB `shred_skin` / `photos`, key `'chk' + id` (js/skincheck-ui.js:41-42) | Canvas copy, max side 1280, JPEG 0.8 (js/skincheck-ui.js:247, :331) | Only when "Also keep the photo on this phone" is ticked, then Save (js/skincheck-ui.js:109-110, :331). Otherwise numbers only. |
| Skin Log weekly photo | IndexedDB `shred_skin` / `photos`, key `p…` (js/skin-ui.js:27-30, :202) | Canvas copy, 480 px wide, JPEG 0.75 (js/skin-ui.js:32-38) | No keep toggle. Every photo that passes the light check is stored (js/skin-ui.js:200-202). |
| Hair photo | IndexedDB `shred_hair` / `photos`, key `h…` (js/hair-ui.js:26-29, :210-211) | Canvas copy, 480 px, JPEG 0.75 (js/hair-ui.js:30-35) | Only when "keep my photos" is on (js/hair-ui.js:148, :211). Off: an object URL in memory for the session (js/hair-ui.js:212). |
| Scalp photo | IndexedDB `shred_scalp` / `photos`, key `s…` (js/scalp-ui.js:23-27, :298-300) | Canvas crop 600x800, JPEG 0.85 (js/scalp-ui.js:18, :298) | "Save photo" button (js/scalp-ui.js:251). No numbers-only save: a saved scan always stores its photo (js/scalp-ui.js:294-301). |

- No original file is kept anywhere. Every stored photo is a canvas re-encode.
- Live frames stay in memory canvases and are cleared with `wipeVisuals` (js/scanprivacy.js:45-50; calls at js/skincheck-ui.js:57,60,277,280,285,320; js/scalp-ui.js:39,41,120,231).
- The hair session preview URL is created at js/hair-ui.js:212. No `revokeObjectURL` call was found in js/hair-ui.js (grep for `revokeObjectURL` across the five UI files returned nothing; scalp uses `wipeVisuals({ urls })`, js/scalp-ui.js:29).

## B. Metadata held by each saved record

| Field | Face skin check | Scalp scan | Hair photo | Skin Log photo |
|---|---|---|---|---|
| date | `at` | `at` | `at` | `at` |
| view | not stored (always frontal; implicit) | `view` | not stored | not stored |
| device | not stored | not stored | not stored | not stored |
| camera / lens | not stored. `scan.facing` is memory only (js/skincheck-ui.js:271) | not stored. `cam.facing` is memory only (js/scalp-ui.js:111) | not stored (input asks for `environment`, js/hair-ui.js:152) | not stored (input asks for `user`, js/skin-ui.js:131) |
| method | `source: 'camera'`, `provider`, `frames` | not stored. `shot.source` ('auto' / 'camera' / 'file') is dropped (js/scalp-ui.js:236, :301). `rv` rule version is stored | not stored | not stored |
| quality / light | `light` stats, `lightOk: true`, `quality: 'ok'`, `withheld` | `light {mean, top, crushed, clipped}`, `cast`, `sharp`, `estWhy`, `skinWhy` | `light` (mean only) | `light` (mean only) |
| consent | not stored. Only the preference `keepPhotos` and the flag `photo: true` | not stored | `kept: true` when stored | not stored |
| make-up / filter / covering / wet-dry | not stored | not stored. `wash` (days since wash) and `partSide` are stored | not stored | not stored |
| other | `zones {scores, counts}`, `polygons` when photo kept | `measures {share, width}`, `ratings`, `flags`, `skin {flakes, shine, red}` | none | none |

Exact literals:

- Face check, js/skinscan.js:161-163:
  `return { id, at, source, provider, frames: o.count, light: o.light, lightOk: true, quality: 'ok', zones: Object.fromEntries(Object.entries(o.zones).map(([k, z]) => [k, { scores: z.scores, counts: z.counts }])), withheld: o.withheld.map(w => ({ ...w })) };`
  Built at js/skincheck-ui.js:327 with `{ id: Date.now(), at: pending.at, provider: provider().id }`. `check.photo = true; check.polygons = …` added at js/skincheck-ui.js:331. Pushed at js/skincheck-ui.js:334.
- Scalp scan, js/scalp.js:335-339:
  `return { id, at, view, rv: RULES, estWhy: measures?.why ?? null, skinWhy: skin?.why ?? null, light: q ? { mean: Math.round(q.light.mean), top: q.light.top, crushed: q.light.crushed, clipped: q.light.clipped } : null, cast: q?.cast ?? null, sharp: q?.sharp ?? null, measures: { share: measures?.share ?? null, width: measures?.width ?? null }, wash: …, partSide: partSide || null, ratings: { ...ratings }, flags: [...flags], skin: skin && skin.why == null ? { flakes: …, shine: …, red: … } : null };`
  Pushed at js/scalp-ui.js:301 with `id = 's' + Date.now()` (js/scalp-ui.js:298).
- Hair photo, js/hair-ui.js:211-212:
  `s.photos.push({ id, at: Date.now(), light: Math.round(light), kept: true })` or, when not kept, `s.photos.push({ id, at: Date.now(), light: Math.round(light) })`.
- Skin Log photo, js/skin-ui.js:202: `s.photos.push({ id, at: Date.now(), light: Math.round(light) })`.
- Other records: Skin Log rating `s.ratings.push({ at: Date.now(), r: { ...X.draft } })` (js/skin-ui.js:178-182); hair pull check `{ at: Date.now(), r }` (js/hair-ui.js:190). No photo in either.

## C. Deletion

| What | Face checks | Skin Log photos | Hair photos | Scalp |
|---|---|---|---|---|
| One capture | Yes. "Delete this scan": confirm, `delPhoto`, remove the check (js/skincheck-ui.js:111, :354-359) | NO PATH | NO PATH | NO PATH. Store has put, get and clear only (js/scalp-ui.js:23-27) |
| All images | "Delete photos": photos go, numbers stay (js/skincheck-ui.js:242, :374-378) | "Delete all my skin photos" (js/skin-ui.js:132, :183-189) | Turn the keep toggle off: confirm, `clearAll` (js/hair-ui.js:199-201) | "Delete all" button (js/scalp-ui.js:341, :362-367) |
| Derived scores | Wipe: all checks, photos, `BP.wipe(X.S,'skin')`, worries (js/skincheck-ui.js:243, :379-384). `wipe` sets `S.beauty.skin = {}` (js/beauty/profile.js:59) | Photo list entries go with the photos (js/skin-ui.js:185). Ratings: NO PATH found on this screen | Photo rows stay as `{id, at, light}` after the toggle goes off (js/hair-ui.js:201). Comb counts and pulls: NO PATH found on this screen | The same button clears `s.scans`, so readings go with the photos (js/scalp-ui.js:362-367). Set-up tone and focus remain |
| Everything | "Delete all my data" deletes all four IndexedDB stores and clears localStorage (js/app.js:5310-5320) | same | same | same |

- Sharing permissions: none exist for skin, hair or scalp. There is no share switch and no sync path (section 1). So there is nothing to remove.
- Failed deletes are reported, not hidden: `deleteAll` returns what failed (js/scanprivacy.js:53-57); hair says 'Your hair photos could not be deleted. Nothing was removed. Try again.' (js/hair-ui.js:201).

## D. Does the camera stop on exit?

- The tracks are stopped by `stopTracks` inside `cameraSession` (js/scanprivacy.js:21), reached through `cam.stop()` (js/scanprivacy.js:38).
- Route change: `tab()` calls `leaveSkinCheck()` for any route other than `skincheck` (js/app.js:685; js/skincheck-ui.js:53-59) and `leaveScalp()` for any route other than `scalp` (js/app.js:692; js/scalp-ui.js:36-40). Both also run on account change and sign-out (js/app.js:4060, :4066).
- App hidden: `autoStop` listens for `visibilitychange` and calls `stop('hidden')` (js/scanprivacy.js:79-86). Wired at js/skincheck-ui.js:272 and js/scalp-ui.js:112.
- Timeout: face scan 60 s (`timeoutMs`, js/skinscan.js:18-30); scalp 90 s (js/scalp-ui.js:112).
- Late permission grant after leaving: the stream is stopped at once (js/scanprivacy.js:32).
- Track ended by the system: `onended` → message (js/scanprivacy.js:34; js/skincheck-ui.js:254; js/scalp-ui.js:101).
- Cancel button: `data-sc="stop"` (index.html:588).
- No `pagehide` listener in js/scanprivacy.js. The one in js/app.js:2559 stops the workout camera stream only.
- Skin Log and Hair photos use a file input (js/skin-ui.js:131; js/hair-ui.js:152). The app opens no camera stream there.

## E. Exports, and location data

- Backup file: numbers and answers only (section 1). No photos. Stated in UI for scalp: 'Photos stay on this phone. They are not uploaded and not in the backup file.' (js/scalp-ui.js:76).
- Coach sync: none (tests/privacy-payloads.test.mjs:110).
- Copy, share, PDF: no `navigator.share`, clipboard or download call in js/skin-ui.js, js/skincheck-ui.js, js/hair-ui.js, js/scalp-ui.js or js/skinroutine-ui.js (grep for `navigator.share|clipboard|downloadJSON` returned nothing).
- EXIF / GPS: every stored photo passes through a canvas and `toBlob('image/jpeg')` first (js/skincheck-ui.js:331; js/skin-ui.js:36; js/hair-ui.js:34; js/scalp-ui.js:298). A chosen scalp file is drawn to a crop canvas before review (js/scalp-ui.js:372). A canvas re-encode drops EXIF, so stored photos carry no location. No raw file from an `<input type=file>` is stored.
- Since no export includes photos, there is no export from which location would need removing.

## F. Compare and progress paths

### F1. Face scan, result card
- Function: `compareHTML(cur)` (js/skincheck-ui.js:116-122) → `SC.comparableBefore(checks, cur)` (js/skinscan.js:169-172).
- Choice: the latest earlier check that is usable and in similar light.
- Checked: `usableChecks` = has zones, `lightOk !== false`, `quality !== 'poor'` (js/skinscan.js:167); `similarLight` = brightness, side gap and warmth within limits (js/skincheck.js:204-208).
- Not comparable: 'No earlier saved scan in similar light to compare with.' (js/skincheck-ui.js:118).
- Comparable: 'Against … (similar light): …' and 'Light, angle and camera move these too; under 8 points counts as about the same.' (js/skincheck-ui.js:121).

### F2. Face scan, history ("since start")
- Function: `K.sinceStart(checks)` (js/skincheck.js:415-429), shown in `renderHistory` (js/skincheck-ui.js:233-244, lines 236-239).
- Choice: latest check against the earliest earlier check in similar light (`fair`, :418). Rows are empty when none (`!fair`, :426). `fairLight` is returned (:427).
- Checked: `lightOk !== false` (:416) and `similarLight` (:418). It does not filter `quality === 'poor'` (compare js/skinscan.js:167).
- Not comparable: 'Your earlier checks were taken in different light, so they are not compared. Retake in the same spot and time of day, or keep them as dated references.' (:428).
- Comparable: 'Compared with your first check in similar light. Light, angle and camera move these numbers too.' (:428).

### F3. Face scan, trend
- Function: `K.trend(checks)` (js/skincheck.js:386-394). Used by `skinSummary` (js/skin-summary.js:60, :99-100).
- Choice: latest against the most recent earlier check in similar light (:389).
- Not comparable: 'Your earlier checks were taken in different light, so they can't be compared fairly. Use the same spot and time of day.' (:390).
- Same light-only checks. Also the Longevity tile: `similarLight(b.light, a.light)`, else 'Retake in the same light to compare' (js/biology.js:61).

### F4. Scalp compare card
- Function: `renderCompare()` (js/scalp-ui.js:313-328) → `SC.comparable(a, b)` (js/scalp.js:271-280).
- Choice: `a` = the member's pick, else `SC.pastFor` (earlier scan nearest 91 days before the latest, else the oldest; js/scalp.js:308-312). `b` = the member's pick, else the latest (js/scalp-ui.js:316). Both are from the same view list (:314).
- Checked: same view (:274), brightness within 25% (:275), colour cast (:276), wash days within the limit (:277), parting side for the parting view (:278).
- Not comparable: 'Not taken the same way, so differences may be the photo, not your hair:' plus the reasons (js/scalp-ui.js:325). Reasons, js/scalp.js:273-278: 'Two photos are needed.' / 'They are different views.' / 'The light was brighter or dimmer in one of them.' / 'The light was a different colour.' / 'Different wash days (N and M days after washing).' / 'The parting was made differently.'
- When not comparable the two photos are still shown in the slider. Only the change lines are withheld (`ch = c.ok ? … : []`, js/scalp-ui.js:317).
- Comparable: '✓ Taken the same way: fair to compare.' (js/scalp-ui.js:325).

### F5. Scalp skin "since" line on the plan card (no guard)
- Function: `renderPlan` (js/scalp-ui.js:281-282) → `SC.skinBefore` (js/scalp.js:425-428) → `SC.skinChange`.
- Choice: the most recent older scan of the same view with a skin reading.
- Checked: same view only. `comparable()` is not called. Light, cast and wash days are not checked here.
- Message when not comparable: none.

### F6. Hair photos and Skin Log photos (no guard)
- First and latest are shown side by side (js/hair-ui.js:143-149; js/skin-ui.js:125-129).
- The only check is at save time: light against the first photo (`H.lightCheck`, js/hair-ui.js:207; `K.lightCheck`, js/skin-ui.js:198). A "different light" photo is still saved, with a message (js/skin-ui.js:200; js/hair-ui.js:209 blocks only dark and bright).
- No check at display time. No message.

### Conditions NOT checked today

| Condition | Face (F1-F3) | Scalp compare (F4) | Scalp skin line (F5) | Hair / Skin Log photos (F6) |
|---|---|---|---|---|
| same view | not checked (one view only) | checked | checked | not checked |
| lighting | checked | checked | NOT checked | save-time message only |
| quality | F1 yes; F2 and F3 only `lightOk` | NOT checked (`sharp` is stored but unused in `comparable`) | NOT checked | NOT checked |
| same lens / camera | NOT checked (not stored) | NOT checked (not stored) | NOT checked | NOT checked |
| make-up | NOT checked | n/a | n/a | NOT checked |
| filter | NOT checked | NOT checked | NOT checked | NOT checked |
| covering | scan-time only (`covered`, js/skinscan.js:59); not at compare | NOT checked | NOT checked | NOT checked |
| wet versus dry hair | n/a | NOT checked (wash days only) | NOT checked | NOT checked |
| device change | NOT checked (not stored) | NOT checked | NOT checked | NOT checked |

Make-up and filters are mentioned only as a caveat: 'Make-up, filters, beauty mode and different light all change the numbers' (js/skincheck.js:372).

## G. Strings shown on low-quality, failed, poor-light or inconclusive captures

Reassurance = could it be read as "nothing is wrong"?

Face scan, failed or interrupted:

| String | Where | Reassurance? |
|---|---|---|
| 'No face found. Hold the phone at arm's length, facing you.' | js/skincheck.js:181 | no: an instruction |
| 'Too dark. Face a window or a soft light.' | js/skincheck.js:183 | no |
| 'Too bright. Move out of direct light or step back from the lamp.' | js/skincheck.js:184 | no |
| 'Light is coming from one side (…). Turn to face the light.' | js/skincheck.js:185 | no |
| 'Part of your face is covered. Move hair, hands or glasses out of the way.' | js/skinscan.js:59 | no |
| 'Not enough clear frames. Hold still and try again.' | js/skinscan.js:60 | no |
| 'The light changed during the scan. Stay in one spot and try again.' | js/skinscan.js:61 | no |
| 'Too little steady detail. Face a window, hold still and try again.' | js/skinscan.js:62 | no |
| Other per-frame reasons (no face, motion, blur, dark, bright, glare, uneven) | js/skinscan.js:45-58 | no: all are instructions |
| 'Nothing was saved.' (with Retake only) | js/skincheck-ui.js:92-93 | no |
| 'Camera access ended. Nothing was saved.' | js/skincheck-ui.js:254 | no |
| 'The scan timed out. Nothing was saved.' / 'Scan stopped when the app went to the background. Nothing was saved.' | js/skincheck-ui.js:272 | no |
| 'Face tracking could not run. Try again after the app has loaded.' | js/skincheck-ui.js:312 | no |
| 'Face scanning is not available on this phone.' / 'Camera not available. Allow camera access in Settings to scan.' | js/skincheck-ui.js:263 | no |
| 'You can still answer the skin questions below. They set your skin type without a photo.' | js/skincheck-ui.js:85 | no |
| ' The photo could not be kept; the numbers were saved.' | js/skincheck-ui.js:332 | no |

Face scan, partial or empty result:

| String | Where | Reassurance? |
|---|---|---|
| 'Not enough skin seen' | js/skincheck.js:80-83 | no |
| 'Not shown (not steady across the frames): …' | js/skincheck-ui.js:105 | no |
| 'This area changed between frames or was covered, so nothing is shown for it.' | js/skinscan.js:211 | borderline: "nothing is shown" could be misread as nothing found |
| 'Nothing stood out on the {zone} in this scan.' | js/skinscan.js:213 | borderline: true of the scan, but reads as an all-clear for the zone |
| 'Nothing stood out in this scan.' | js/skinscan.js:225 | borderline: same; shown even when some zones were withheld (not determined whether the withheld line always sits beside it; see js/skincheck-ui.js:105) |
| 'No visible sign stood out in this photo.' | js/skincheck.js:378 | borderline: same reason |
| 'No earlier saved scan in similar light to compare with.' | js/skincheck-ui.js:118 | no |
| 'Your earlier checks were taken in different light, so they are not compared. …' | js/skincheck.js:428 | no |
| 'Your earlier checks were taken in different light, so they can't be compared fairly. …' | js/skincheck.js:390 | no |
| '… older check(s) taken in poor light … not shown or used' | js/skincheck-ui.js:240 | no |
| 'Photo not kept: numbers only.' | js/skincheck-ui.js:101, :128 | no |

Scalp:

| String | Where | Reassurance? |
|---|---|---|
| 'Blurred. Hold the phone still (rest your elbows) and let it focus, or use the timer.' | js/scalp.js:158 | no |
| 'Too dark. Turn on the room light or face a window, and keep the flash off.' | js/scalp.js:160 | no |
| 'Too bright: the light is washing the scalp out. Move away from the lamp or the sun.' | js/scalp.js:161 | no |
| Framing stop text (`FRAMING_TEXT`) | js/scalp.js:157, :181 | no |
| 'Fit the guide.' / 'Hold the phone still.' / 'Line up with the faint picture of your last photo.' / 'Ready. Hold still.' | js/scalp.js:109-112 | no |
| 'Nothing was saved.' (with Retake only) | js/scalp-ui.js:225 | no |
| 'The camera picture did not change. Close other camera apps and try again.' | js/scalp-ui.js:190 | no |
| 'Camera access ended. Nothing was saved.' | js/scalp-ui.js:101 | no |
| 'Camera not available. Allow camera access in Settings, or choose a photo instead.' | js/scalp-ui.js:105 | no |
| 'The camera timed out. Nothing was saved.' / 'Camera stopped when the app went to the background. Nothing was saved.' | js/scalp-ui.js:112 | no |
| 'scalp skin not readable in that photo' | js/scalp-ui.js:65 | no |
| 'In short: this photo could not be read. Retake it closer…' | js/scalp.js:521 | no |
| 'Retake closer' / 'Need a close-up photo' / 'Tell us your hair against your scalp first' | js/scalp.js:511-513 | no |
| 'Not this time' / 'Compared by eye on this view' | js/scalp.js:514 | borderline: vague; does not say the reading failed |
| 'In short: nothing stands out on your scalp skin in this photo. Your plan keeps your scalp and hair in good shape.' | js/scalp.js:521 | yes: "good shape" reads as a clean result from one photo |
| Band word 'None seen' | js/scalp.js:494-497 | borderline: true of the pixels, reads as an all-clear |
| '✓ Taken the same way: fair to compare.' | js/scalp-ui.js:325 | borderline: a tick on a check that omits sharpness, lens and wet/dry |
| 'Not taken the same way, so differences may be the photo, not your hair:' | js/scalp-ui.js:325 | no |
| 'No reading here measures hair density, loss or regrowth.' | js/scalp-ui.js:252 | no |

Hair and Skin Log photos:

| String | Where | Reassurance? |
|---|---|---|
| 'Too dark to compare. Stand under the same light as last time and take it again.' | js/hair.js:220 | no |
| 'Too bright: the light is washing the parting out. Step away from the light and take it again.' | js/hair.js:221 | no |
| 'The light is different from your first photo, so they won't compare well. Use the same spot, time of day and parting.' | js/hair.js:222 | no |
| 'Good light. Use this same spot, time of day and parting next time.' / 'The light matches your first photo.' | js/hair.js:223 | borderline: "good" is about light only, and the text says so |
| 'Too dark to compare. Face a window or a light and take it again.' | js/skin.js:122 | no |
| 'Too bright: the light is washing your skin out. Step back from the light and take it again.' | js/skin.js:123 | no |
| 'The light is different from your first photo, so the two won't compare well. Use the same spot and time of day.' | js/skin.js:124 | no |
| 'Good light. Use this same spot and time of day for the next ones.' / 'The light matches your first photo.' | js/skin.js:125 | borderline: as above |
| 'Photo not saved: check the light and try again.' | js/hair-ui.js:209; js/skin-ui.js:201 | no |
| 'Light checked. The photo was not saved.' | js/hair-ui.js:213 | no |
| 'Couldn't read that photo. Try again.' | js/skin-ui.js:203 | no |

No string in these modules reads "I can't assess that from this image" or similar. A grep for `assess` was not run; the poor-result blocks at js/skincheck-ui.js:89-95 and js/scalp-ui.js:223-228 were read in full and hold only the reason, 'Nothing was saved.' and Retake.

## H. Words: accurate, validated, diagnose, treat, cure, unlock, elevate

Grep over the 17 modules plus js/scanprivacy.js and js/proto-flags.js, code comments excluded.

- accurate / accuracy: none found.
- validated: none found in UI strings. Code comments only (js/skincheck.js:6, :11).
- diagnose / diagnosis, UI: 'Cosmetic guidance, not a diagnosis.' (js/skin-ui.js:136; js/skinroutine.js:351); 'From a phone photo and your own answers. Visible signs only: not a diagnosis.' (js/skin-summary.js:23); 'General guidance, not a diagnosis.' (js/hair-ui.js:174). All are negations.
- treat: none found in UI strings. `'treat'` is an internal slot id (js/skinroutine.js:132, :162; js/skin-summary.js:75).
- cure: none found.
- unlock: none found.
- elevate: none found.

## I. Gaps against the requirement list

| Requirement | Status | Evidence |
|---|---|---|
| Private manual path without a photo | partly | Skin: quiz, routine questions and daily feel need no photo (js/skincheck-ui.js:146-154; js/skinroutine.js:24-41). The manual prompt appears only when the camera is unavailable (js/skincheck-ui.js:82-87). Hair: profile, comb count and pull check need no photo (js/hair-ui.js:128-141). Scalp: no manual entry of a reading; a saved scan needs a photo (js/scalp-ui.js:294-301). No way to log a visible sign by hand |
| Choose a concern first | partly | Scalp has focus chips, default 'both', inside a fold (js/scalp-ui.js:74). The face scan opens the camera with no concern step (js/skincheck-ui.js:63-77). Concerns are asked in the routine questions, a separate screen (js/skinroutine.js:32-35) |
| Store date, view, device, method, quality and consent | partly | Date: all. View: scalp only. Device: none. Method: face only. Quality: face and scalp. Consent: none as a record. See section B |
| Temporary frames disposable | met | `wipeVisuals` on leave, discard, poor result and burst rejects (js/skincheck-ui.js:57,60,277,285,320,349; js/scalp-ui.js:39,41,188-190,231). Gap: hair session preview URL is not revoked (js/hair-ui.js:212) |
| Camera stops on exit | met | Section D. Route change, hidden, timeout, sign-out. No `pagehide` listener in js/scanprivacy.js |
| Location removed from exports | met | No export carries photos; every stored photo is a canvas re-encode (section E) |
| No background / app-switcher preview exposure | partly | On hide the camera stops and the pending frame is dropped (js/scanprivacy.js:79-86; js/skincheck-ui.js:285). No privacy cover found: `applicationWillResignActive` is empty (ios/App/App/AppDelegate.swift:14-17), and a grep of js/*.js for `privacy.?screen|app.?switcher` returned nothing. Saved photos in history or compare stay on screen when the app is backgrounded. The face lock re-opens for a set time after an unlock (`openUntil`, js/lock.js:19, :30) and `lockNow()` is called only on sign-out (js/app.js:4066), not on hide. Not determined: whether a native plugin outside js/ and AppDelegate adds a cover |
| Delete one capture | partly | Face check: yes (js/skincheck-ui.js:354-359). Scalp, hair, Skin Log: no single delete (section C) |
| Delete all images | met | All four have a path (section C) |
| Delete derived scores | partly | Face: wipe (js/skincheck-ui.js:379-384). Scalp: readings go with "delete all". Hair photo rows remain after photos are deleted (js/hair-ui.js:201). No way to delete scalp readings while keeping photos, or one reading |
| "I can't assess that from this image" with Retake, Log manually, Get help | not met | Poor result shows the reason, 'Nothing was saved.' and Retake only (js/skincheck-ui.js:89-95; js/scalp-ui.js:223-228). No Log manually. No Get help. The "see a dermatologist" lines live in other cards (js/skincare.js:140; js/hair.js:66) |

## J. Tests (one line each; none were run)

| File | Covers |
|---|---|
| tests/skin.test.mjs | Skin Log: sun estimate, routine streak, ratings, photo light check |
| tests/skin-rules.test.mjs | Rule register, the ranked summary (js/skin-summary.js), paid-placement gate |
| tests/skincheck.test.mjs | Pixel scores on synthetic faces, light and pose checks, trend, skin type, recommendations, ingredient checker |
| tests/skinroutine.test.mjs | Routine builder and clash checker |
| tests/skinscan.test.mjs | Per-frame quality, repeated-frame rejection, aggregation, one reason on a poor scan, zone notes |
| tests/hair.test.mjs | Hair logic and the shared beauty module |
| tests/hairlight.test.mjs | Hair photo light check relative to the member's own hair |
| tests/scalp.test.mjs | Sharpness, light, photo estimates, comparison rules, 3-month pick, red flags, wording. Its header still says the flag is off by default |
| tests/scanscalp.test.mjs | Scalp wording and reading rules |
| tests/domaintrain-skin.test.mjs | Scenario set through routine builder, clash checker, suggestions, hair plan |
| tests/scanprivacy.test.mjs | js/scanprivacy.js and its use in the skin, hair and scalp screens |
| tests/privacy-payloads.test.mjs | A full sync sends nothing from `beauty`, `skin`, `skinCheck` (line 110) |
| tests/skincheck-ui.cjs | Browser: guided scan, poor scan saves nothing, leaving stops the camera, late grant stopped, face lock, deletes |
| tests/skinroutine-ui.cjs | Browser: questionnaire, routine, tracker, clash checker, adjust loop with Undo |
| tests/hair-ui.cjs | Browser: Hair screen, red-flag card, comb count, under-18 view, delete all data clears hair |
| tests/scalp-ui.cjs | Browser: flag off/on, guided capture, blurred photo refused, save, compare slider, red flag, delete all |

Referenced but not found in tests/: `tests/skinzones.test.mjs` (named at js/skinzones.js:4) and `tests/skin-summary.test.mjs` (named at js/skin-summary.js:15). The summary is covered by tests/skin-rules.test.mjs instead.
