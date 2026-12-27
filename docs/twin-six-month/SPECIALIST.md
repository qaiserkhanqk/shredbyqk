# Specialist and genetic reports: what is needed before any real one

Written 27 December 2026. Real intake is **off**. Nothing here is signed or approved. Blank means nobody has done it.

The workflow exists only in `tests/harness/specialist.mjs`, with made-up reports. No app file imports it. It is not in the web or phone build. No switch, link, purchase or restore opens it.

## Activation table

All five safeguards are needed for each report type. One missing keeps it shut.

| Report | Encrypted store | Consent | Deletion tested | Clinical review | Legal check | Real intake |
|---|---|---|---|---|---|---|
| Epigenetic age | Not built for real data | Not written | Test harness only | Not signed | Not signed | Off |
| DunedinPACE (a rate) | Not built for real data | Not written | Test harness only | Not signed | Not signed | Off |
| Telomere length | Not built for real data | Not written | Test harness only | Not signed | Not signed | Off |
| Genomic summary | Not built for real data | Not written | Test harness only | Not signed | Not signed | Off |

## What a lab must supply

- Its own name and a report number that never changes.
- The person the report is for, matched to the account.
- The day the sample was taken and the day of the report.
- The specimen, for example blood or saliva.
- The method and its version.
- The result and its unit, exactly as reported.
- For telomeres: measured, or estimated from methylation.
- For genomics: a written summary and who interpreted it. Never raw data or a list of variants.

## What the harness refuses

Raw DNA under any file name, pasted or mixed in. Another person's report. Unknown types or layouts. Several reports in one. Future or impossible dates. A missing method, version, unit or specimen. A unit that does not fit the type. A duplicate. Anything not marked as made up. "Checked by the issuer", because no such check exists.

A T/S ratio is never turned into kb or bp. Two reports are compared only when type, basis, unit, method, version, lab and specimen all match.

## Clinical review pack (unsigned)

| Question | Answer | Reviewer | Date |
|---|---|---|---|
| Is the wording for each type fair and clear? | | | |
| Should any type stay off for good? | | | |
| Who may interpret a genomic report? | | | |
| What should the app say if a report worries someone? | | | |
| Are the typing-slip limits in the harness sensible? They are judgement [J]. | | | |

## Legal and data-flow pack (unsigned)

| Question | Pakistan | UAE |
|---|---|---|
| Which laws cover genetic and health data here? | | |
| Is a licence or permit needed to receive these reports? | | |
| May the data leave the country? | | |
| What must the consent say, and for how long does it last? | | |
| How soon must deletion finish, backups included? | | |
| What is the rule for people under 18? | | |
| Lawyer and date | | |

**Data flow today:** none. No real report is accepted, stored or sent.

**Data flow to be approved:** report, then the member's own confirmation, then a separate encrypted store tied to one account, then a read-only screen. Never to scores, plans, organ colours, daily priority, coach, chat, AI, analytics, backup or sync.
