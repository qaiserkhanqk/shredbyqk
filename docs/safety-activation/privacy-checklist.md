# Privacy notice: what QK must supply before launch (safety brief, phase 5)

**The notice cannot be published yet, on purpose.** The build and publish tools stop while any blank is left (`tools/lib/policy-gaps.cjs`, used by the web, iPhone, site, publish and privacy builds). Nothing below has been guessed.

Line numbers: `docs/PRIVACY-POLICY.md`, then `privacy.html`. Edit the first file; the second is made from it.

## The 21 blanks

| # | Blank | Lines in the notice | Lines in the page | Who supplies it |
|---|---|---|---|---|
| 1 | App name | 7, 9, 209, 221 | 27, 28, 71, 73 | QK |
| 2 | Effective date | 7 | 27 | QK, on publishing day |
| 3 | Company or legal name | 10, 299 | 28, 93 | QK, from the licence |
| 4 | Contact email | 10, 229, 268, 275, 300 | 28, 75, 85, 87, 93 | QK |
| 5 | AI provider | 115, 127, 184, 234, 245 | 48, 51, 64, 77, 79 | QK, from the signed contract |
| 6 | AI chat permission and under-18 rule | 117 | 48 | QK with the privacy adviser |
| 7 | Text marked "DRAFT: for compliance review" | 132 | 52 | Privacy adviser |
| 8 | "or the provider named in the server settings at launch" | 133 | 52 | QK |
| 9 | Link to the provider's data-retention terms | 142 | 52 | QK, from the provider |
| 10 | Minimum age | 221 | 73 | QK with the privacy adviser |
| 11 | Age check at sign-up | 221 | 73 | QK with the privacy adviser |
| 12 | Hosting provider | 234, 242 | 77, 79 | QK |
| 13 | Hosting region | 242 | 79 | QK |
| 14 | Retention period | 243 | 79 | QK with the privacy adviser |
| 15 | AI processing countries | 246 | 79 | AI provider's terms |
| 16 | AI provider data retention | 246 | 79 | AI provider's terms |
| 17 | Wording if any data leaves the UAE | 247 | 79 | Privacy adviser |
| 18 | Adviser-confirmed basis for that | 248 | 79 | Privacy adviser |
| 19 | Legal basis for health data | 253 | 81 | Privacy adviser |
| 20 | Response time for requests | 268 | 85 | QK with the privacy adviser |
| 21 | Server backup retention | 283 | 87 | Hosting provider's terms |

**Plus one draft marker in the app itself:** `data-policy-draft` in `index.html`, lines 1276, 1338 and 1832. Sign-up still points to a draft notice.

**Checked again on 27 December 2026 (client retention brief): still the same 21 blanks, none filled.**

## One contradiction, corrected on 27 December 2026: for the lawyer to read

The policy document said a run stops recording when the phone is locked. The page (`privacy.html`) says that on the iPhone it carries on until Finish is tapped or the app is closed. The iPhone app's code agrees with the page: `ios/App/App/RunLocationPlugin.swift` turns on background location, `Info.plist` has the location background mode, and the permission text says "including with the phone locked". So `docs/PRIVACY-POLICY.md` now has the page's own words, with no new promise. The page, the draft label and the 21 blanks did not change. Not tried on a real iPhone here.

There is no Urdu copy of the policy, and the run screen's recording lines have no Urdu yet. `docs/hybrid.md` (line 57, an internal note) still describes the old way.

## Still open in the notice's review notes

UAE health-data adviser, and where data and AI run (B1); AI for under-18s (B4); chat permission (F2); whether iCloud backs up health data (F7); age gate (F11); legal entity (F12). A second compliance review is needed once the blanks are filled.

## What sign-up tells people today

| Point | What was found | Evidence |
|---|---|---|
| Camera | "Camera video is analysed on your phone and is not uploaded", beside the notice link | `#obPrivacy`, `index.html` |
| Coach access | Says what a coach can see before sharing starts | `index.html` 1269 |
| Deleting | "Delete my coach account" and "Delete all data on this phone" | `index.html` 1285, 1340 |
| Saying no to being counted | Sign-up still finishes and nothing is sent | `tests/sa-first-open-edges.cjs` |
| Guest and account kept apart; withdrawing consent | Checked by the tests named in the main report | `tests/lf-privacy-guest`, `consent-account`, `journey-12` |
