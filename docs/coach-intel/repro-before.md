# Brief §4 reproduction on the unfixed code (base ef35a5890efe5c683366ed299e879b5537519ed3, 17 Dec 2026)

```
ok   the day is a Thursday at local noon
FAIL empty logs alone give zero confirmed misses (v267 gave 6)  — 6 missed
FAIL so the "What got in the way?" question does not show  — {"missed":6}
FAIL "Not enough time" does not propose recurring 30-minute sessions  — {"kind":"change","field":"minutes","from":60,"to":30,"line":"Make your sessions about 30 minutes. Main lifts stay; extras go first."}
FAIL "Too tired" does not propose dropping Friday for good  — {"kind":"change","field":"days","from":[1,3,5],"to":[1,3],"line":"Train 2 days a week instead of 3: Friday becomes a rest day."}
FAIL accepting "just today" leaves plan.days and minutes alone  — {"days":[1,3,5],"minutes":30,"setAt":1795075200000}
FAIL Undo after a later edit to Tue/Thu does not restore Mon/Wed/Fri  — [1,3,5]
FAIL …and says why, so a fresh review can be offered  — true

7 failing
```
