# Clinical review pack: genes

For: a clinical geneticist or registered genetic counsellor, and a lawyer for the last section. One sitting.
Generated from the code by `tools/clinical-review-genes.mjs`. Do not edit by hand.

## What the app does

1. Shows a short guide: what a gene report can and cannot tell you, and what to ask before buying a test.
2. Lets an adult keep **their own note** about a result they already have from a clinic or lab.

## What the app does not do

- It does not order or sell a gene test.
- It has no file upload. Typed text that looks like raw genetic data is refused.
- It does not read the note, name or explain a variant, or give a risk score.
- A note changes nothing: no score, no training, no food, no supplement. Weight in every result: 0.
- Nothing is shown to anyone under 18 beyond the guide.

## How the note is kept

- Outside the main record: it is not synced, not in backups or exports, not shown to a coach, not sent to any AI.
- Encrypted on the phone (AES-GCM-256, a key that cannot be exported). If the phone cannot encrypt, nothing is saved.
- Consent on the screen before the first save (version 1). Deleting the note also destroys the key and the consent record.
- "Delete all my data" removes the database `shred_genes` by name.

Consent wording (three boxes, all needed):
- "This is my own note about a gene result I already have."
- "It stays on this phone, locked. It is not sent, not backed up, not shared with a coach, and the app does not read it."
- "I can delete it at any time. Deleting cannot be undone."

## Guide wording for review

Source tag: each line cites a PubMed record or the UAE law text checked on 22 Dec 2026 (`docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md`).

| Id | Exact member wording | Source |
|---|---|---|
| `genes.can.1` | A clinical test, ordered by a doctor, can find some single-gene changes that matter for your care. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314) |
| `genes.can.2` | Some results help a doctor choose a medicine or a dose. Only your prescriber acts on that. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314) |
| `genes.can.3` | A result can be a reason to check close family. A genetic counsellor explains how. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314) |
| `genes.cannot.1` | It cannot say you will or will not get a disease. Most common conditions depend on many genes and on how you live. | ACMG 2023, polygenic scores (PMID 36920474); Martin 2019, scores work less well outside European groups (PMID 30926966) |
| `genes.cannot.2` | Risk scores were built mostly on people of European descent. They work less well for South Asian and Arab families. | ACMG 2023, polygenic scores (PMID 36920474); Martin 2019, scores work less well outside European groups (PMID 30926966) |
| `genes.cannot.3` | It cannot pick your training, your sport or your diet. Trials found gene-matched diets did no better. | Webborn 2015, sports genetics consensus (PMID 26582191); Vlahovich 2017 (PMID 27899345); Pickering 2020 (PMID 32201388); Gardner 2018, DIETFITS trial (PMID 29466592); Celis-Morales 2017, Food4Me trial (PMID 27524815) |
| `genes.cannot.4` | A home saliva kit is not a clinical result. In one study, 4 in 10 findings in raw data were wrong on re-test. | Tandy-Connor 2018: 40% of variants in consumer raw data were false positives on clinical re-test (PMID 29565420); Weedon 2021: most rare-variant "positives" on consumer chips were wrong (PMID 33589468) |
| `genes.before.1` | Ask who ordered it. In the UAE a gene test needs your written consent, counselling before and after, and a licensed lab. | UAE Federal Decree-Law No. 49 of 2023 on the Human Genome, Articles 4 and 6 to 10 |
| `genes.before.2` | Ask what happens to your sample and data. Genetic data cannot be made fully anonymous. | Gymrek 2013 (PMID 23329047); Erlich 2018 (PMID 30309907): genetic data can be traced back to a person |
| `genes.before.3` | Your family history often tells a doctor more than a kit does. It is on the Family history screen. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314) |
| `genes.before.4` | Not for under-18s, unless a doctor orders it for the child's care. | Webborn 2015, sports genetics consensus (PMID 26582191); Vlahovich 2017 (PMID 27899345); Pickering 2020 (PMID 32201388) |
| `genes.kit.can.1` | A kit can show ancestry and some traits. That is for interest, not for your care. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314) |
| `genes.kit.can.2` | A kit result can be a reason to ask a doctor for a proper clinical test. | Tandy-Connor 2018: 40% of variants in consumer raw data were false positives on clinical re-test (PMID 29565420) |
| `genes.kit.cannot.1` | A worrying result may be wrong. In one study, 4 in 10 findings in raw data files were wrong on re-test. | Tandy-Connor 2018: 40% of variants in consumer raw data were false positives on clinical re-test (PMID 29565420) |
| `genes.kit.cannot.2` | For rare gene changes it is worse. Most such findings on consumer chips were wrong. | Weedon 2021: most rare-variant "positives" on consumer chips were wrong (PMID 33589468) |
| `genes.kit.cannot.3` | A clear result does not mean all is clear. Most kits check only some places in a gene. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314) |
| `genes.kit.cannot.4` | It cannot choose your medicine, food or training. Change none of them because of a kit. | American College of Medical Genetics 2016, consumer gene tests (PMID 26681314); Gardner 2018, DIETFITS trial (PMID 29466592); Celis-Morales 2017, Food4Me trial (PMID 27524815) |
| `genes.kit.here.1` | This app does not read kit results or raw data files. A file that is often wrong should not guide your plan. | Tandy-Connor 2018: 40% of variants in consumer raw data were false positives on clinical re-test (PMID 29565420) |
| `genes.kit.here.2` | Raw data pasted into a note is refused too. You can keep your own words about a clinic result. | Product rule |
| `genes.kit.next.1` | If a kit result worries you, take it to a doctor. Ask for it to be re-tested in a clinical lab. | Tandy-Connor 2018: 40% of variants in consumer raw data were false positives on clinical re-test (PMID 29565420) |
| `genes.kit.next.2` | In the UAE, the law asks for written consent, counselling and a licensed lab for a gene test. | UAE Federal Decree-Law No. 49 of 2023 on the Human Genome, Articles 4 and 6 to 10 |
| `genes.kit.next.3` | Before you buy a kit, ask the seller which licensed lab does the test. | UAE Federal Decree-Law No. 49 of 2023 on the Human Genome, Articles 4 and 6 to 10 |
| `genes.see` | What a result means for you is for a genetic counsellor or your doctor. | Standard practice (ACMG 2016, PMID 26681314) |
| `genes.never` | This app does not order gene tests, read DNA files, explain variants or give risk scores. Nothing here changes your plan. | Product rule |

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Still missing before any real gene feature

These are the safeguards in `js/specialist.js`. All are still marked not done. This code does not switch any on.

- [ ] a separate encrypted store for specialist and genetic data, apart from the main record
- [ ] a specific consent screen for genetic data, with withdrawal that deletes it
- [ ] tested deletion from the phone, backups and any sync
- [ ] review of the wording by a clinical geneticist or genetic counsellor
- [ ] a legal check of genetic-data rules for the UAE and Pakistan

A real feature (ordering a test, reading a report, saying what a result means) also needs:
- a clinical genetics partner who orders the test and owns the result
- a lab accredited or licensed by the Health Authority, with samples kept in the country unless the Authority approves
- written consent on the Health Authority's form, and counselling before the sample and after the result (UAE Federal Decree-Law No. 49 of 2023, Articles 4 and 6 to 10)
- a check of the rules in Pakistan, which has not been done

## Questions for the lawyer

1. Is a member's own typed note about their gene result "genetic data" under UAE law, and does keeping it encrypted on their own phone need anything more than the consent above?
2. Does the answer differ in Pakistan?
3. The guide tells members that UAE law asks for written consent, counselling and a licensed lab for a gene test, and to ask a kit seller which licensed lab does the test. Is that a fair plain-word summary of Federal Decree-Law No. 49 of 2023, and does the law reach a kit bought online from abroad?

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Added by hand on 23 Dec 2026: future genetics contract (sandbox only)

This section was added by hand. It is not written by `tools/clinical-review-genes.mjs`. Running that tool again will
remove it, so the tool needs a small change before it is next run. That change has not been made.

Contract version: `genes-contract-0.1.0-draft`. Rule version: `genes-sandbox-rules-0.1.0`.
Plain-English contract: `docs/genetics/future-contract.md`. Code: `js/genes-contract.js`.

What it is: a written contract for a possible future feature, and a test bench with made-up examples. It is switched
off for every member, tier and role. No app screen loads it. It holds no real genetic data. It is separate from the
Genes guide and private note reviewed above, and did not change them.

What the reviewer is asked to check:

| Id | Item for review | Where | Status |
|---|---|---|---|
| `contract.schema` | The fields a professionally interpreted adult finding must carry: lab provenance, method and limitations, variant identifier and reference build, evidence strength, population applicability, expected effect and uncertainty, actionable decision, review date, separate revocable permission, deletion policy. | `FINDING_SCHEMA` | Unsigned |
| `contract.forbidden` | What is always rejected: raw DNA, family inference, ancestry proxies, embryo or fetal interpretation, carrier screening, reproductive risk, any genetic score of a client, minors, promises to modify genes, any maternity input. | `FORBIDDEN`, `validateFinding` | Unsigned |
| `contract.proposal` | When a finding could add one optional change: replicated evidence, established variant, good population applicability, relevance to the client, not already decided by questionnaire or labs, benefit shown beyond both, a safe action. Otherwise no change. | `proposeChange` | Unsigned |
| `contract.actions` | The only two action kinds allowed (a note for the client's own doctor; an option the client may decline) and the four never allowed (diet from genotype alone, supplement dose, exercise talent score, medicine change). | `SAFE_ACTION_TYPES`, `NEVER_ACTION_TYPES` | Unsigned |
| `contract.reopen` | The five things reopening needs: owner approval, clinical genetics review, privacy and legal review per country, security testing, independent validation. None is done. | `REOPEN_REQUIRES` | Unsigned |
| `contract.examples` | The nine made-up examples, including the dairy comparison. | `SANDBOX` | Unsigned |

Not yet done for this contract version:

- [ ] explicit owner approval
- [ ] review by a qualified clinical genetics professional
- [ ] privacy review and legal review for the UAE and Pakistan
- [ ] security testing
- [ ] independent validation

Software tests on 23 Dec 2026: `tests/genes-contract.test.mjs` and `tests/genes-isolation.test.mjs`. A passing test is
a software result only. It is not clinical review and must not be described as one.

Open question for the owner (section 6 of `docs/genetics/future-contract.md`): the brief says to disable genetic
collection and storage; the owner decided on 23 Dec 2026 that the Genes row and private note are live. Not resolved here.

Clinical genetics review of contract `genes-contract-0.1.0-draft`:
Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

Privacy and legal review of contract `genes-contract-0.1.0-draft`:
Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject
