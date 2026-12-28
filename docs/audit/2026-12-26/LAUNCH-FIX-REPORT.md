# Launch audit: what was fixed. Build v338, 26 December 2026

The audit listed 92 findings. 12 were already fixed. The other 80 were reproduced and each now has a fix. We found six more
faults ourselves and fixed those too. "Fixed" means fixed in code and tested with made-up data, not on real clients.

## Tests on this build
| Check | Result |
|---|---|
| Unit tests, Dubai time | 810 of 810 |
| Unit tests, Pakistan time | 809 of 810 (study100k-ledger runs on Dubai time only) |
| Browser tests, Chromium | 195 of 200 in the full run. The other five pass after one real fix (privacy page) and four test updates |

Not tested: a live server, a real app-store update, real speech, real clients, and most screens on a real iPhone.

## Open: needs a person
| What | Who |
|---|---|
| Privacy page: 21 blanks (company, contact, AI provider, hosting, retention, minimum age) | QK, then a lawyer |
| 1,014 INDB recipes: written permission, or leave them out (tools/indb.json) | QK |
| When a health warning may end; pregnancy, after-birth and under-18 blood pressure; other questions marked [J] | Clinician |
| New distress and danger wording, English, Roman Urdu and Urdu | Psychologist, fluent Urdu speaker |
| Impact list for rehab exercises | Physiotherapist |
| Database update 20261226_rank_exact.sql, when a server is live | QK |

## Known limits
- The distress check still misses indirect wording. On the two hardest unseen lists it caught 6 of 34 messages at first try.
  It must not be described as reliable. Help now stays one tap away.
- On 320 px phones, Start on Training needs a short scroll.
- A public web or store build refuses to run until the privacy page is complete.

## Going back
The build before this work is commit 6302f1ad (v337). The last build on GitHub before it is a5c873cb.
