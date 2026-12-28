# Research brief shared by every research helper (23 Dec 2026)

You are doing public-web research for the founder of a one-phone health and fitness app ("QK"), first market
Pakistan, then the UAE. The app is plain HTML/JS with an iOS wrapper. A client must be able to use it with no watch,
ring or second phone. Your output feeds a founder report and an editable competitor matrix.

## Rules

- Search the live web yourself. Open primary pages: product sites, help centres, app-store listings (Pakistan, UAE,
  India, US where relevant), developer portals, pricing pages, API terms, privacy policies, published validation
  studies (PubMed), independent comparisons. Use original-language pages where useful (Chinese, Japanese, Urdu, Arabic).
- Never invent an API, price, capability, partnership, benchmark or study. If you could not open a page, say
  "could not open" and mark the fact `unknown`. Marketing copy is "documented by provider", never "observed".
  You have no hands-on access to any product: never claim one.
- Every factual statement carries a URL you opened and the access date (2026-12-23). Give PMIDs/DOIs for studies you
  opened. Record a publication date where the page shows one.
- Evidence labels, use exactly one per claim: `provider-documented`, `independently-evaluated`, `inferred`,
  `unavailable`, `unknown`.
- Do not upload, paste or describe any repository code or client example to any outside tool. Do not create
  accounts, request credentials, contact vendors or fill forms. Do not include the founder's name or app name in
  search queries.
- Do not redo what earlier research settled. Read first (in this repo): `docs/audit/2026-12-22/R1-sport-science-rehab.md`,
  `R2-medicine-labs-genes-skin.md`, `R3-womens-health-mind-nutrition.md` (only the parts for your area), and cite
  them instead of repeating.
- Verify product identity: several names here have look-alikes. Say which product you verified and how.
- Plain British English, short sentences. No scores out of 5. No words: accurate (as a claim about QK), validated
  (about QK), unlock, elevate, revolutionise, game-changer.
- Write files only inside `docs/founder/2026-12-23/research/`. Do not edit any other file. Do not run git commands
  that change anything. Do not run tests or heavy processes; the machine is busy.

## What to write

1. `docs/founder/2026-12-23/research/<your-area>.md`, with one section per product or reference:
   - **Identity and status** (who makes it, markets, platforms, plan and price with currency and date, or "quote required").
   - **Strongest client job** and the sequence from first use to repeat visit, correction, interruption or exit, as documented.
   - **Evidence**: independent accuracy / outcome / safety studies with PMID or DOI, and what they do NOT establish.
   - **Integration routes**: official API, embeddable SDK, platform bridge, licensed dataset, file import, handoff,
     partner enquiry, or "no verified route"; cite the exact documentation and terms; on-device or cloud; data sent;
     retention and deletion; regional availability; pricing model. If partner access is unknown, list the questions to
     ask (do not send them).
   - **One idea to adopt, one thing to avoid**, each in one or two sentences.
   - **Integration verdict**: improve our own code / license data / verified SDK or API / file import / defer / leave out, with a one-line reason.
   For the mandatory deep comparisons in your list, go deeper (at least two useful sources each; more where available).
   For the other named references one compact paragraph plus the table row is enough, unless the product could
   materially outperform a phone-only approach, in which case go deeper.
   End the file with "Cost inputs" (every dated price you found, with URL, in a small table) and "Could not verify" (a plain list).

2. `docs/founder/2026-12-23/research/<your-area>.csv`, one row per product or reference, header exactly:
   `name,verified_identity,type,markets,platforms,price_and_date,strongest_job,independent_evidence,evidence_label,integration_routes,processing_location,idea_to_adopt,thing_to_avoid,integration_verdict,confidence,sources,access_date`
   `type` is one of: competitor, component-supplier, platform, published-method, standard, dataset, guidance.
   Quote fields that contain commas. `sources` is URLs separated by ` | `.

Finish with a short message: files written, how many products covered, the five most decision-relevant findings, and
what you could not verify.
