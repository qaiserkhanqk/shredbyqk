# Shared beauty module (`js/beauty/`)

Shared by Skin (branch claude/fx-skin) and Hair (claude/fx-hair). The hair branch carries the skin branch's three files
verbatim, with hair additions appended (a compatible superset), so the two merge by taking the hair version.
All pure; tested by `tests/skincheck.test.mjs` (skin) and `tests/hair.test.mjs` (hair).

| File | Skin API | Added by hair |
|---|---|---|
| `profile.js` | `beauty(S)` → `S.beauty = { skin, hair }`, `setSkinAnswers`, `chooseSkinType`, `skinType`, `isMinor(S)`, `isPregnant(S)`, `setConcerns`, `wipe(S, part)` | `clean`, `answer`, `toggle`, `missing`, `has`: generic one-or-many question sets. Hair keeps its data in `S.beauty.hair`. |
| `patterns.js` | `FACTORS`, `MIN`, `dayKey`, `lifestyleDays`, `readingRows`, `patternLinks`, `cyclePattern` | `compare(points, inGroup)` and `trend(points)` for weekly measures (comb count); `MIN_WEEKS = 6`, `MIN_SIDE = 2`, `NOTE` ("patterns, not causes"). |
| `evidence.js` | `LEVELS`, `rank(recs)`, `evidenceCard(rec)`, `PRODUCTS`, `MEDICINE_INGREDIENTS`, `productsFor`, `sponsoredSlot` | `LEVELS.ifLow`; `valid(rec)`; `SPONSORED_ON = false`, `NO_SPONSOR`, `sponsoredFor(recs, catalogue, { doctorCard })`; minoxidil, ketoconazole and coal tar added to `MEDICINE_INGREDIENTS`. |

Recommendations are for ingredients, never brands; a product maps to ingredients. Paid placement stays off until UAE
advertising approval is confirmed, and never reorders the evidence.
