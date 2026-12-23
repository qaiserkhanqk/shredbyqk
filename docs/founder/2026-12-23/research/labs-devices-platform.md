# Labs, devices and platform rules: research notes (23 Dec 2026)

Area: `labs-devices-platform`. All pages opened on 2026-12-23 unless a line says otherwise.
Evidence labels used: `provider-documented`, `independently-evaluated`, `inferred`, `unavailable`, `unknown`.
No product was used hands-on. Everything about a product's behaviour is what its maker's page says.

Earlier work this file relies on and does not repeat:

- `docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md` sections 1.3 and 3 (biological-age scores are research tools; a
  result needs its lab's own range and unit; PhenoAge has no South Asian or Gulf study).
- Owner's learnings file, entries of 4 Dec 2026 (Apple Health HRV is SDNN, Health Connect is RMSSD; guideline 5.1.3(ii) and
  iCloud backup), 21 Dec 2026 (PhenoAge constant 1.51714) and 23 Dec 2026 (WHOOP, Oura and Garmin all need a small server;
  scopes, limits and endpoints). Those facts are cited as "earlier learning", not re-researched.

How pages were reached, where it matters:

- Apple's HealthKit documentation pages return only a title to a plain fetch. The same articles were read through Apple's
  own JSON documentation endpoint (`developer.apple.com/tutorials/data/documentation/...json`).
- PubMed Central blocked the fetch. Paper metadata came from PubMed, and full text from Europe PMC's full-text service.
- `functionhealth.com` returned HTTP 403 on every page tried. Function facts come from its US App Store listing and are
  marked where a search snippet was the only source.

---

## Part 1. Blood reports and longevity

### 1.1 Function Health

**Identity and status.** Function Health, Inc. (seller name on the US App Store listing, app id 6471280307, checked there).
US consumer lab-testing membership with an iPhone app. Listing states "160+ lab tests a year for $365" and a Family Plan
at $340 a year per added adult; app rated 16+, English only (`provider-documented`). Price is in US dollars by context
(`inferred`). The maker's own site could not be opened, so lab partner, state coverage and how urgent results are handled
are `unknown` here. Earlier learning (10 Dec 2026) recorded the same $365 and $340 figures.

**Strongest client job.** One yearly membership that orders a wide blood panel, repeats it, and returns notes reviewed by a
clinician. The listing says members can also upload past lab results and other medical records (`provider-documented`).
Sequence as documented: join, book a draw, read results with clinician-reviewed notes, retest within the year. Correction,
interruption and exit steps: `unknown` (site not opened).

**Evidence.** No independent outcome or accuracy study was found or opened. `unavailable`.

**Integration routes.** No verified route. No public API or SDK was found. It is US only in practice (US labs).
Questions to ask if ever relevant: is there a partner or export API; can a member export results as structured data
(FHIR or CSV); what unit and range travel with each exported value.

**Adopt.** Show every result beside the date, the unit and the lab's own range, with a short reviewed note, and keep past
uploads in the same timeline. **Avoid.** Its privacy label lists coarse location, user ID and device ID as linked to the
user (`provider-documented`); do not collect location in a lab feature.

**Integration verdict.** Leave out. US-only service with no verified integration route; useful only as a pattern.

Sources: https://apps.apple.com/us/app/function-health/id6471280307 ; could not open https://www.functionhealth.com/ ,
/faq , /how-it-works , /article/function365 (HTTP 403).

### 1.2 InsideTracker

**Identity and status.** InsideTracker (Segterra, Inc. is the company name usually given; not confirmed on a page opened
today, so `unknown`). Web and app service: blood tests in the US and Canada, plus a membership that analyses results the
person already has. Store prices, in "$" with no currency code (US dollars `inferred`): Membership plus Ultimate Blood
Test $489 (up to 54 biomarkers); Ultimate test for members $340; "InsideTracker Membership (international only)" $149,
which lets a person upload blood and DNA results and sync a fitness tracker; Blood Results Upload $119 a year, up to 43
biomarkers, up to 30 sets of results (`provider-documented`). Users must be 18 or older (`provider-documented`).

**Strongest client job.** Turning a report the person already holds into a tracked record. Documented sequence: log in on a
computer, choose "Add test results", upload a PDF, PNG or JPEG with the test date visible; the report is scanned
automatically; the person reviews the extracted values before submitting; analysis is instant. If the person does not want
the automatic route, they can type values in, or ask the data team to review, which takes 3 to 5 business days. Units are
handled by a dropdown beside each field so the person matches the unit printed on the report (the unit detail comes from
a search snippet of a help page that returned 404 today, so `unknown` until re-opened). Markers outside its panel are not
analysed or shown (search snippet, `unknown`). InnerAge 2.0 is only calculated when one of several listed marker
combinations is complete (`provider-documented`).

**Evidence.** No independent study opened this session. `unavailable`.

**Integration routes.** A developer site exists (`developer.insidetracker.com`, "Add Blood Result" appeared in search
results) but was not opened; treat as a partner-only route, `unknown`. No public self-serve API verified.
Questions to ask: who may use the blood-result API, price, which units are accepted, where data is stored.

**Adopt.** The review-before-save step: never store an extracted value until the person has confirmed value, unit and date
against the paper. Also the rule that a score needs a complete named set of markers, otherwise no score.
**Avoid.** "Personalised reference ranges" that replace the lab's printed range; R2 section 3 says read the printed range.

**Integration verdict.** Improve our own code. Copy the confirm-then-save flow; no need for their service.

Sources: https://store.insidetracker.com/ ; https://store.insidetracker.com/products/blood-results-upload-hvd ;
https://support.insidetracker.com/en-US/how-do-i-upload-past-lab-results-to-insidetracker-288819 ;
https://support.insidetracker.com/en-US/articles/before-you-buy-84899 ;
https://support.insidetracker.com/en-US/articles/innerage-20-84904

### 1.3 Levels

**Identity and status.** Levels (levels.com), verified by its own site and help centre. United States only: all 50 states,
Puerto Rico, Guam and the US Virgin Islands; app only on US app stores (help page updated 28 Jul 2026). Labs can be bought
in all 50 states and need an active US address and phone; partners are Quest Diagnostics for most orders and BioReference
for New York and New Jersey (help page updated 16 Nov 2026). Prices in "$" (US dollars `inferred`): app membership $15 a
month or $80 a year; Core $399 a year (2 Essential panels of 28+ markers, 1 month of glucose sensor, clinician review);
Complete $1,329 a year (2 Comprehensive panels of 100+ markers, 2 months of sensor, clinician review, a 50-minute
nutritionist session). All tiers accept uploaded past bloodwork (`provider-documented`).

**Strongest client job.** Linking food to glucose response, with labs twice a year as the slower check. Sequence: join,
log food, optional sensor month, lab draw at a partner site, clinician review twice a year on paid tiers, repeat. Its help
centre has a page titled "Can lab tests have errors?" that tells members no test is perfect and to build a baseline
(search snippet; page not opened, `unknown`).

**Evidence.** None opened. `unavailable`.

**Integration routes.** No verified route. US only.

**Adopt.** State plainly that lab values vary and that one result is a starting point. **Avoid.** Selling a sensor-led plan
in markets where the sensor and labs cannot be supplied.

**Integration verdict.** Leave out. Not available in Pakistan or the UAE.

Sources: https://www.levels.com/ ; https://support.levels.com/article/21-where-levels-is-available ;
https://support.levels.com/article/601-where-levels-labs-is-available ;
https://support.levels.com/category/667-levels-labs---quest

### 1.4 HL7 FHIR Observation (standard, R4 4.0.1)

HL7's FHIR R4 `Observation` resource is the reference shape for one lab result (`provider-documented`, the publisher being
HL7). Fields that matter for a blood-report reader:

| Need | FHIR R4 element | Notes from the spec |
|---|---|---|
| Whose result | `Observation.subject` 0..1, Reference(Patient, Group, Device, Location) | "The patient, or group of patients, location, or device this observation is about" |
| Which test | `Observation.code` 1..1, CodeableConcept | LOINC is the example binding |
| When it was true | `Observation.effective[x]` 0..1 (dateTime, Period, Timing, instant) | "usually called the physiologically relevant time"; for bloods, the draw time |
| When released | `Observation.issued` 0..1, instant | The time this version was made available |
| Value | `Observation.value[x]` 0..1; for numbers `valueQuantity` | Quantity has `value`, `comparator`, `unit`, `system`, `code` |
| Unit | `Quantity.unit` (human-readable), `Quantity.system` + `Quantity.code` (coded) | |
| Comparator | `Quantity.comparator`, required binding, codes `<`, `<=`, `>=`, `>` | Marked as modifying the meaning of the value, so it must not be dropped |
| No value | `Observation.dataAbsentReason` 0..1 | Only allowed when `value[x]` is absent |
| Reference range | `Observation.referenceRange` 0..* with `low`, `high`, `type`, `appliesTo`, `age`, `text` | Must have at least a low, a high or text; several ranges are read as "OR" |
| Flag | `Observation.interpretation` 0..* | Value set `observation-interpretation`: N, A, AA, H, HH, L, LL, HU, LU |
| State and corrections | `Observation.status` 1..1 | registered, preliminary, final, amended, corrected, cancelled, entered-in-error, unknown |
| Lab, sample, method | `performer`, `specimen`, `method` | |
| Panels and derived scores | `hasMember`, `component`, `derivedFrom` | A computed score should point at its inputs through `derivedFrom` |

What this means for the app: a stored result is incomplete without subject, code, effective date, value, unit and the
printed range. A value printed as "<0.3" must keep its comparator and must not be fed into arithmetic as 0.3. A corrected
result is a new version with status `corrected` or `amended`, and a wrong entry is `entered-in-error`, not a silent
overwrite. The part of the datatypes page that gives UCUM guidance was not reached, so no UCUM claim is made here.

**Adopt.** Use these field names and status codes as the internal record for a lab value, so export to a clinic system is
possible later. **Avoid.** Building a FHIR server; the shape is enough.

**Integration verdict.** Improve our own code. Free standard, no dependency.

Sources: https://hl7.org/fhir/R4/observation.html ; https://hl7.org/fhir/R4/datatypes.html#Quantity ;
https://hl7.org/fhir/R4/valueset-observation-status.html ; https://hl7.org/fhir/R4/valueset-quantity-comparator.html ;
https://hl7.org/fhir/R4/valueset-observation-interpretation.html

### 1.5 MedlinePlus and MedlinePlus Connect

US National Library of Medicine consumer health site (`medlineplus.gov`, English and Spanish). Reuse page last updated
23 Nov 2026 (`provider-documented`): health topic summaries, medical test information, Genetics summaries and NLM-credited
illustrations are US government works in the public domain. The A.D.A.M. encyclopedia, ASHP drug monographs, the Natural
Medicines herb and supplement monographs and most images are licensed and copyrighted; they may be linked to, one link at
a time, but not copied, and may not be ingested into a patient portal or health IT system without a licence from the
vendor. Requested credit line: "Courtesy of MedlinePlus from the National Library of Medicine" or "Source: MedlinePlus,
National Library of Medicine". Pages may not be framed to look as if they sit on another domain. RSS feeds are personal
use only.

MedlinePlus Connect (page updated 24 Aug 2026): base URL `https://connect.medlineplus.gov/service`, HTTPS only. It takes a
code and returns a link and summary: ICD-10-CM, ICD-9-CM or SNOMED CT for problems; RXCUI or NDC for medicines; **LOINC for
lab tests**; CPT or SNOMED CT for procedures. Output is Atom XML, JSON or JSONP, in English or Spanish. Limit: 100 requests
a minute per IP address, then refused for at least 300 seconds; NLM recommends caching for 12 to 24 hours. Returned data
may be linked to and displayed; whole pages may not be copied; credit without the logo and without implying endorsement.
The page does not state a fee or a sign-up requirement.

There is no Urdu or Arabic output (`provider-documented`: English and Spanish only).

**Adopt.** "Learn about this test" links built from the test's LOINC code, cached for a day. **Avoid.** Copying A.D.A.M. or
drug-monograph text into the app.

**Integration verdict.** Verified SDK or API. Free link-out service; English only; needs a network call, so it must fail
quietly offline.

Sources: https://medlineplus.gov/about/using/usingcontent/ ; https://medlineplus.gov/medlineplus-connect/web-service/

### 1.6 MedlinePlus Genetics

Part of MedlinePlus (formerly Genetics Home Reference). Genetics summaries are listed among the public-domain content on
the reuse page above (`provider-documented`). Data files: any condition, gene or chromosome page is available as XML or
JSON by swapping the page path for `/download/` and adding `.xml` or `.json`; a full compendium is at
`https://medlineplus.gov/download/ghr-summaries.xml`; JSONP is no longer provided. The data-files page itself does not
restate reuse terms or a rate limit.

**Adopt.** Bundle the public-domain gene and condition summaries with the credit line, refreshed on a schedule, so the gene
screens work offline. **Avoid.** Treating a summary as an interpretation of a person's own result; R2 covers that limit.

**Integration verdict.** License data (public domain, with credit). File download, no key.

Sources: https://medlineplus.gov/about/developers/geneticsdatafilesapi/ ; https://medlineplus.gov/about/using/usingcontent/

### 1.7 Phenotypic Age / PhenoAge (Levine 2018)

According to PubMed: Levine ME, Lu AT, Quach A, et al. "An epigenetic biomarker of aging for lifespan and healthspan."
Aging (Albany NY) 2018;10(4):573-591. PMID 29676998, PMCID PMC5940111, [DOI 10.18632/aging.101414](https://doi.org/10.18632/aging.101414).

Be precise about two different things in this one paper:

1. **Phenotypic age (the blood-chemistry measure).** Built in NHANES III  (9,926 adults with complete data). A penalised Cox regression on 42 clinical markers plus age, with ten-fold cross-validation, kept
   **nine markers plus chronological age**. Table 1 of the paper gives them with units (`independently-evaluated`, peer
   reviewed):

   | Input | Unit in the paper |
   |---|---|
   | Albumin | g/L |
   | Creatinine | µmol/L |
   | Glucose, serum | mmol/L |
   | C-reactive protein, log-transformed | mg/dL |
   | Lymphocyte percent | % |
   | Mean cell volume (MCV) | fL |
   | Red cell distribution width (RDW) | % |
   | Alkaline phosphatase | U/L |
   | White blood cell count | 1000 cells/µL |
   | Chronological age | years |

2. **DNAm PhenoAge (the paper's headline measure).** A DNA-methylation clock: phenotypic age predicted from 513 CpG sites,
   trained in InCHIANTI (n=456). It needs a methylation array, not routine bloods.

The blood-chemistry measure was then tested in a separate sample. According to PubMed: Liu Z, Kuo PL, Horvath S, et al.
PLoS Med 2018;15(12):e1002718, PMID 30596641, [DOI 10.1371/journal.pmed.1002718](https://doi.org/10.1371/journal.pmed.1002718):
NHANES IV, 11,432 adults aged 20 to 84, associated with all-cause mortality after adjusting for age; the authors say
further evaluation in other cohorts is needed. A correction was published (PMID 30802240).

**What this does NOT establish.** No trial shows that changing the score changes health. No South Asian or Gulf cohort (R2
section 1.3). It is not a clinical test.

**Assays needed, so the app never scores from missing inputs.** All nine must come from the same draw: a full blood count
with differential (WBC, lymphocyte %, MCV, RDW), plus albumin, creatinine, fasting-or-not serum glucose, alkaline
phosphatase and CRP. Rules that follow from the table (`inferred`, for the owner's clinicians to confirm):

- No score if any one of the nine is absent. No substitution, no population average.
- Convert units before use. Many local reports print albumin and creatinine in g/dL and mg/dL, glucose in mg/dL and CRP in
  mg/L; the paper uses g/L, µmol/L, mmol/L and mg/dL.
- Lymphocyte must be the percentage, not the absolute count.
- A CRP printed with a comparator ("<0.3") has no exact value, so the log term cannot be computed honestly; hold the score.
- HbA1c is not glucose. RDW-SD (fL) is not RDW-CV (%).
- Keep the printed constant 1.51714 (earlier learning, 21 Dec 2026).

**Integration verdict.** Improve our own code. Published method, no licence fee found; gate strictly on the nine inputs.

Sources: PubMed records 29676998 and 30596641; https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5940111/fullTextXML
(could not open https://pmc.ncbi.nlm.nih.gov/articles/PMC5940111/ or https://www.aging-us.com/article/101414/text).

### 1.8 DunedinPACE

According to PubMed: Belsky DW, Caspi A, Corcoran DL, et al. "DunedinPACE, a DNA methylation biomarker of the pace of
aging." eLife 2022;11:e73420. PMID 35029144, PMCID PMC8853656, [DOI 10.7554/eLife.73420](https://doi.org/10.7554/eLife.73420).

It **needs blood DNA-methylation array data** (Illumina 450K or EPIC); the final algorithm uses 173 CpG sites
(`independently-evaluated`). The 19 biomarkers tracked over two decades in the Dunedin cohort were only the training
target, not inputs. Output is a pace: biological years per chronological year, scaled to a mean of 1. The authors
report testing it against illness and death outcomes in further datasets; details are in the paper, not repeated here.

**What this does NOT establish.** It cannot be calculated from routine bloods, a wearable or a questionnaire. No clinical
use is established (R2). Commercial licensing of the algorithm was not found in the text read; `unknown`.

**Assays needed.** A methylation array run by a lab that offers one. Without that file, the app must show nothing under
this name and must not show a look-alike "pace of ageing" from bloods.

**Integration verdict.** Defer. Only relevant if a lab partner supplies methylation results; ask about licence then.

Sources: PubMed record 35029144; https://www.ebi.ac.uk/europepmc/webservices/rest/PMC8853656/fullTextXML
(could not open the PMC or eLife pages).

---

## Part 2. Optional spiritual wellbeing

### 2.1 Quran.com / Quran Foundation API

Verified product: the Quran Foundation developer documentation at `api-docs.quran.foundation` (the organisation behind
Quran.com). Content API (text, translations, tafsir, recitations; no user sign-in), plus sign-in and user APIs. Access is
by creating an app in its Developer Console and holding a client secret on a server (`provider-documented`).

Developer terms, last updated 20 Nov 2026 (`provider-documented`):

- **Fees:** free; no per-request, subscription or usage charge.
- **Credit:** credit Quran Foundation in a reasonably accessible place; credit the reciter too for downloaded audio.
- **Text:** must not be altered; snippets must keep their context. Display changes such as dark mode are allowed.
- **Offline:** ordinary cached content may be kept for 1 week. The Content Sync APIs are the only permitted way to build an
  offline copy; the app must sync at least every 7 days when it has a connection, and may keep using its last copy if it has
  been offline longer. **Pre-packaged databases or build-time bundles of content are not authorised.** Font files and
  Mushaf images may be bundled if the developer has an active console account and gives credit. Audio the user chooses to
  download may stay on the device in private storage.
- **Commercial use:** paid apps, subscriptions and adverts are allowed; content and raw data may not be sold or passed on
  as data.
- **Other limits:** no use of content or user data to train AI models or build advertising profiles; translations and
  recitations have their own rights holders and may need separate permission; report suspected data exposure within 24
  hours; Quran Foundation may end access on 30 days' notice or at once for breach.

**Adopt.** Use Content Sync for an offline copy and show the credit on the screen where text appears.
**Avoid.** Shipping the text inside the app bundle from this source, and passing verses to an AI model.

**Integration verdict.** Verified SDK or API. Free, but it needs a server-held secret and a 7-day sync, so it is not a
phone-only integration.

Sources: https://api-docs.quran.foundation/ ; https://api-docs.quran.foundation/legal/developer-terms/

### 2.2 Muslim Pro

Verified product: Muslim Pro, via its help centre at `support.muslimpro.com`. Prayer-time settings documented
for its web widget: conventions MWL, Makkah (Umm al-Qura), Egypt, EgyptBis, ISNA, FixedIsha, UOIF, Karachi, Tehran and
Custom; Asr method Standard (default) or Hanafi; high-latitude rule Angle (default), MiddleNight or OneSeventh; the default
convention "depends" on the location (`provider-documented`). The page does not publish a country-to-method table, so the
defaults for Pakistan and the UAE are `unknown`.

Privacy history (`independently-evaluated`, press reporting): Motherboard (Joseph Cox, 16 Nov 2020) reported that the
Android and iOS apps sent location data to the broker X-Mode, whose buyers included US military contractors; the article
did not trace Muslim Pro's own data to a named contractor. After publication the company said it "will no longer share
data with X-Mode". Other outlets (Al Jazeera, 18 Nov 2020; page reset on fetch, search snippet only) reported that the
company denied selling data to the US military and ended all data-partner relationships.

**Integration routes.** No verified route (consumer app; no public API found).

**Adopt.** Let the person choose convention and Asr method themselves, with a sensible local default.
**Avoid.** Any location-sharing SDK. Compute prayer times on the phone so location never leaves it.

**Integration verdict.** Leave out. Competitor for attention only; the lesson is the privacy one.

Sources: https://support.muslimpro.com/hc/en-us/articles/202886274-How-are-prayer-times-calculated ;
https://www.vice.com/en/article/us-military-location-data-xmode-locate-x/ ; could not open
https://www.muslimpro.com/muslim-pro-data-privacy/ and
https://www.aljazeera.com/news/2020/11/18/muslim-pro-app-denies-selling-user-data-to-us-military

### 2.3 Prayer-time calculation methods for Pakistan and the UAE

Prayer times are computed from date, latitude, longitude and two twilight angles; no server is needed.

- **Pakistan.** The convention named "University of Islamic Sciences, Karachi" uses Fajr 18° and Isha 18°
  (PrayTimes.org, AlAdhan API method id 1, adhan-js "Karachi"; `provider-documented` by three independent open sources that
  agree). Asr differs by school: shadow factor 1 for Shafi'i, Maliki, Hanbali and Ja'fari, factor 2 for Hanafi
  (PrayTimes.org). Hanafi is the usual setting in Pakistan (`inferred`, not sourced today), so the Asr school must be a
  visible choice, not hidden.
- **UAE.** No official published angle from the General Authority of Islamic Affairs and Endowments or Dubai's IACAD was
  found. `unknown`. The open libraries carry a "Dubai" method at 18.2° for Fajr and Isha (AlAdhan id 16, labelled
  experimental; adhan-js adds offsets of 3 minutes for sunrise, Dhuhr and Maghrib and 1 minute for Asr). AlAdhan's own page
  says this is not an official calculation but the Batoul Apps team's research. AlAdhan also lists "Gulf Region" (id 8,
  Fajr 19.5°, Isha 90 minutes after Maghrib).
- **Library.** `adhan-js` (Batoul Apps) is MIT-licensed JavaScript that runs in a browser with no network call described
  (`provider-documented`).

**Adopt.** On-device calculation with `adhan-js`: default Karachi plus Hanafi Asr for Pakistan, the Dubai method for the
UAE, a per-prayer minute adjustment, and a line telling the person to follow their local mosque.
**Avoid.** Calling the UAE setting "official".

**Integration verdict.** Improve our own code (MIT library, on-device, no location leaves the phone).

Sources: https://praytimes.org/docs/calculation ; https://api.aladhan.com/v1/methods ;
https://aladhan.com/calculation-methods ; https://raw.githubusercontent.com/batoulapps/adhan-js/master/METHODS.md ;
https://github.com/batoulapps/adhan-js

---

## Part 3. Devices and interoperability

### 3.1 Apple Health / HealthKit

Apple's on-device health store for iPhone, Apple Watch, visionOS and iPadOS 17 and later (`provider-documented`).

- **What a WKWebView or Capacitor app can read.** HealthKit is a native framework that needs the HealthKit capability and
  two Info.plist purpose strings (`NSHealthShareUsageDescription`, `NSHealthUpdateUsageDescription`). Apple documents no web API, so page JavaScript cannot reach it; a native bridge is required
  (`inferred` from Apple's page). One maintained bridge is `@capgo/capacitor-health` (MPL-2.0; steps, distance, energy,
  heart rate, weight, sleep, respiratory rate, oxygen saturation, HRV, VO2 max, blood pressure, glucose, temperature,
  workouts; its page does not mention background delivery) (`provider-documented`).
- **Permission model.** Separate read and write permission per data type. The app "doesn't know whether someone granted or
  denied permission to read data"; a denied type simply looks empty. The sheet can also grant a limited recent window
  instead of full history. 
- **Background limits.** The store is encrypted when the phone locks, and the app "may not be able to read data from the
  store when it runs in the background". Background delivery needs the entitlement
  `com.apple.developer.healthkit.background-delivery` (iOS 15 and later), wakes the app at most once per chosen period,
  caps some types (for example step count) at hourly, and stops after the app fails to respond three times. So a
  phone-only app should read on open, not rely on background wake-ups.
- **Privacy rules in the HealthKit docs.** No use of HealthKit data for advertising; no sale to ad platforms, brokers or
  resellers; no disclosure to a third party without express permission, and then only to one that also provides a health
  or fitness service to the user; a privacy policy is required.
- **Duplicate prevention.** Save with `HKMetadataKeySyncIdentifier` and `HKMetadataKeySyncVersion` (both required
  together). On save the system looks for an object with the same identifier and replaces it only if the new version is
  greater.

App Review rules are in Part 4.1.

**Adopt.** Treat "empty" as "no data or no permission" and say so; write with a sync identifier.
**Avoid.** Any feature that depends on background reads.

**Integration verdict.** Verified SDK or API, through a native plugin. On-device, free with the developer programme.

Sources: https://developer.apple.com/tutorials/data/documentation/healthkit/authorizing-access-to-health-data.json ;
https://developer.apple.com/tutorials/data/documentation/healthkit/protecting-user-privacy.json ;
https://developer.apple.com/tutorials/data/documentation/healthkit/hkhealthstore/enablebackgrounddelivery(for:frequency:withcompletion:).json ;
https://developer.apple.com/tutorials/data/documentation/healthkit/hkmetadatakeysyncidentifier.json ;
https://developer.apple.com/tutorials/data/documentation/healthkit/about-the-healthkit-framework.json ;
https://github.com/Cap-go/capacitor-health

### 3.2 Apple Watch

Apple Watch has its own HealthKit store that syncs automatically with the iPhone's; old data is purged from the watch
from time to time to save space (`provider-documented`). So a phone app reads watch data through HealthKit with no watch
app. Earlier learning (4 Dec 2026): watch HRV is SDNN; without a watch, third-party workouts count toward the Move ring
only. 

**Adopt.** Read watch data from the phone's store only. **Avoid.** Building a watch app before the phone app is finished.

**Integration verdict.** Verified SDK or API (same HealthKit bridge). The watch stays optional; nothing may require it.

Source: https://developer.apple.com/tutorials/data/documentation/healthkit/about-the-healthkit-framework.json

### 3.3 Android Health Connect

Google's on-device health store (`provider-documented`). Status today: compatible with Android SDK 28 (Android 9) and
higher; Jetpack library 1.1.0 is stable; a Medical Records feature stores FHIR-format data. Since Android 14 with SDK
extension 20, Health Connect counts steps from the phone itself once any app holds `READ_STEPS`; from the June 2026 update
those steps are attributed to a device-specific synthetic package name instead of `android`, which must not be hard-coded.

- **Permissions.** Per data type, read and write. Foreground reads by default; background reads need
  `android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND`. By default an app can read only the 30 days before its first
  permission grant; older data needs `PERMISSION_READ_HEALTH_DATA_HISTORY`.
- **Play policy.** See Part 4.3: Health apps declaration in Play Console, six approved use cases, no ads or sale.
- **Duplicate prevention.** Supply `clientRecordId` and `clientRecordVersion`; `insertRecords` then overwrites an existing
  record with the same id only when the version is higher. Use `aggregate()` for cumulative types such as steps "to avoid
  double counting from multiple sources". Data read from Health Connect "shouldn't be written back". Recording method and
  device type are mandatory metadata from 1.1.0-rc01.

**Adopt.** Use aggregate reads for totals and client record ids for writes. **Avoid.** Re-writing imported data.

**Integration verdict.** Defer until the Android port (owner's rule: iOS first). Then verified SDK or API, on-device, free.

Sources: https://developer.android.com/health-and-fitness/guides/health-connect ;
https://developer.android.com/health-and-fitness/guides/health-connect/develop/read-data ;
https://developer.android.com/health-and-fitness/guides/health-connect/develop/write-data

### 3.4 Google Fit APIs

Google's migration FAQ now reads (`provider-documented`): developers cannot sign up for the Google Fit APIs as of
1 May 2024; over the course of 2027 Google will consolidate its consumer apps around the Google Health app, and will give
advance notice of when the Fit APIs, including the REST API, are deprecated. There is no replacement for the Fit REST API;
Google points developers to Health Connect or the Google Health API. No fixed shut-off date is published on that page
today. (Search results still show older wording saying "deprecated in 2026"; the live page was the one read.)

**Integration verdict.** Leave out. Closed to new developers; use Health Connect.

Source: https://developer.android.com/health-and-fitness/health-connect/migration/fit/faq

### 3.5 Fitbit Web API, now the Google Health API

`dev.fitbit.com/build/reference/web-api/` now redirects to `developers.google.com/health` (observed today). Google's page
states: Fitbit Web API support ended 30 Sep 2026 and the API was turned off on 2 Nov 2026, after which endpoints return
HTTP 410 Gone. The replacement is the Google Health API (stable `v4`), with Google OAuth 2.0; all scopes are "Restricted",
so access needs Google's privacy and security review; users need personal Google accounts; old Fitbit tokens do not carry
over, so every user re-consents; data comes from Fitbit devices and Pixel watches (`provider-documented`). No price is
stated. It is a cloud API tied to the Google account, so it needs a server.

**Questions to ask (do not send):** cost and length of the restricted-scope review for a small developer; whether an
annual security assessment is required; availability for users in Pakistan and the UAE.

**Integration verdict.** Defer. The old API is gone; the new one needs a server and a restricted-scope review.

Sources: https://developers.google.com/health/about ; https://developers.google.com/health/migration

### 3.6 Garmin Health API / Garmin Connect Developer Program

Access is by application to the Garmin Connect Developer Program; after approval the developer gets the Developer Portal,
where the technical documents live. Two tiers, Starter and Enterprise. Garmin says the programme supports organisations
from individual developers and start-ups to large companies, that all APIs use OAuth 2.0, and that a typical integration
takes 1 to 4 weeks (`provider-documented`). **No price is published for either tier: quote required.** Earlier learning
(23 Dec 2026): data is pushed to the developer's server only; no phone pull and no history on Starter.

**Questions to ask (do not send):** fee for Starter and Enterprise; whether a company registration is needed; data
deletion duties; history backfill; brand rules.

**Integration verdict.** Defer. Needs approval, a server and an unpublished commercial tier.

Source: https://developer.garmin.com/gc-developer-program/enterprise/program-faq/

### 3.7 Oura API v2

Oura's help page: users of Gen3 and later rings without an active Oura Membership cannot reach their data through the API,
and partner apps cannot either (`provider-documented`). API apps have a ten-user limit by default until Oura approves
wider release; personal access tokens are marked deprecated (older docs page, `provider-documented`). Oura API and MCP
Agreement, effective 8 Jun 2026: no fee listed, with the right to introduce fees after notice; data may not be used to
train or improve AI models; user data may not be sold or redistributed; **charging users for access is prohibited**;
aggregators may only pass data to approved end customers; when a user revokes, processing stops at once and deletion
requests must be completed within 72 hours (`provider-documented`). A Terra blog post of 4 Sep 2026 reads the agreement as
also barring the use of API data to prompt AI models (third-party reading by a vendor with an interest; treat as `unknown`
until the clause is read in full).

**Integration verdict.** Defer. Server needed, ten-user cap before approval, and the AI and charging clauses need the
owner's lawyer before any AI coach touches Oura data.

Sources: https://support.ouraring.com/hc/en-us/articles/4415266939155-The-Oura-API ;
https://cloud.ouraring.com/legal/api-agreement ; https://cloud.ouraring.com/docs/ ;
https://tryterra.co/blog/oura-api-ai-apps-access-permissions-commercial-restrictions ; could not read
https://cloud.ouraring.com/v2/docs (empty to the fetch).

### 3.8 WHOOP developer API

Access: sign in to the WHOOP Developer Dashboard with a WHOOP account, create a Team, then up to 5 apps; the client secret
is server-side only; v1 webhooks have been removed (`provider-documented`). API Terms of Use, effective 6 Oct 2026: access
is currently free, with notice before any charge; developers may not use the APIs to build medical devices or regulated
features, give medical or other professional advice, compete with WHOOP, sell or license the data, or use WHOOP data to
train AI or machine-learning models; cached copies must not outlive the cache header and must be deleted on termination
(`provider-documented`).

This matters here: the owner's memory says the rehab area is being built to medical-device standard. WHOOP data could not
feed that area under these terms (`inferred`; for the owner's lawyer).

**Integration verdict.** Defer. Free, but needs a server, and the terms exclude medical-device and advice uses.

Sources: https://developer.whoop.com/docs/developing/getting-started ; https://developer.whoop.com/api-terms-of-use

### 3.9 Terra API

Verified product: Terra (`tryterra.co`), a health-data aggregator; not to be confused with other companies named Terra.
One API and schema over "500+" wearables and apps; Apple Health, Health Connect and Samsung Health are read through its
mobile SDKs (native iOS and Android, React Native, Flutter; Capacitor is not listed); data is delivered to the developer's
backend by webhook, database, storage bucket or queue (`provider-documented`). No duplicate-prevention guidance was found in the pages read.

**Published pricing (pricing page, read 2026-12-23; page carries only "© 2026").** Quick Start: from $499 a month, or $399
a month billed yearly, including 100,000 credits a month that do not roll over. Each active authentication (one connected
user-source) costs 200 credits a month; the first 400 events per authentication are free, then 0.5 credit each. Overage
from $0.005 a credit. Enterprise: custom price, adds a signed BAA, dedicated server and data storage. By arithmetic
(`inferred`), 100,000 credits cover 500 connected sources, and each extra one is about $1 a month.

**Data residency (Terra blog, 21 Sep 2026).** All users' data is processed and stored in Terra's EU cluster by default; a
separate US cluster exists on its own plan; other regions "on demand", none named. Nothing is said about the UAE or
Pakistan. Claims SOC 2 Type II, HIPAA with a BAA, GDPR and UK GDPR as processor. What is stored and for how long is not
stated (`unknown`).

Note the Oura clause above: aggregators may not store Oura data or send it to AI systems.

**Questions to ask (do not send):** can a cluster be placed in the UAE; retention period; whether Capacitor is supported;
price for under 100 users.

**Integration verdict.** Defer. It adds a paid cloud hop holding health data in the EU, which collides with the UAE
health-data rule in Part 4.8; HealthKit direct covers the iPhone case at no cost.

Sources: https://tryterra.co/pricing ; https://docs.tryterra.co/ ; https://tryterra.co/blog/health-data-residency

---

## Part 4. Distribution and compliance guidance

### 4.1 Apple App Store Review Guidelines (health and medical)

Text as on Apple's page today (`provider-documented`); the page shows no "last updated" date.

- **1.4.1 Medical apps.** Apps that could give inaccurate data, or be used for diagnosing or treating patients, "may be
  reviewed with greater scrutiny". Apps "must clearly disclose data and methodology to support accuracy claims relating to
  health measurements"; if that cannot be shown the app is rejected. Apps that claim to measure blood pressure, body
  temperature, blood glucose or blood oxygen using only the device's sensors are not permitted. Apps should remind users to
  check with a doctor. If an app has regulatory clearance, a link to it should be submitted.
- **2.5.1.** HealthKit "should be used for health and fitness purposes and integrate with the Health app", and the
  integration should be stated in the app description.
- **5.1.1(i).** A privacy policy link in App Store Connect and inside the app, stating what is collected, how, all uses,
  third parties, retention and deletion, and how to revoke consent.
- **5.1.1(ii).** Consent for data collection, an easy way to withdraw it, and paid features must not depend on granting
  access.
- **5.1.1(iii).** Only request data relevant to core functionality.
- **5.1.1(v).** "If your app supports account creation, you must also offer account deletion within the app." Apple's
  support page adds: deletion must be easy to find, must delete the whole account record and personal data, deactivation
  is not enough, users must be told about any data that is kept, and apps in highly regulated industries may add
  customer-service steps.
- **5.1.1(ix).** Apps in highly regulated fields, healthcare included, that need sensitive user information "should be
  submitted by a legal entity that provides the services, and not by an individual developer".
- **5.1.2(vi).** HealthKit data may not be used for marketing, advertising or use-based data mining.
- **5.1.3(i) to (iv).** Health data may not be used or disclosed for advertising or data mining other than improving health
  management or health research, and then only with permission; the specific health data collected from the device must be
  disclosed; apps "must not write false or inaccurate data into HealthKit" and "may not store personal health information
  in iCloud"; research needs consent and ethics-board approval.

**Adopt.** Write the method and its source next to every health number, since 1.4.1 asks for it.
**Avoid.** Submitting from an individual account if the app asks for sensitive health information (5.1.1(ix)).

**Integration verdict.** Improve our own code and listing (mandatory rules).

Sources: https://developer.apple.com/app-store/review/guidelines/ ;
https://developer.apple.com/support/offering-account-deletion-in-your-app/

### 4.2 Apple privacy nutrition labels

Entered in App Store Connect and required for new apps and updates (`provider-documented`). The developer must declare
all data the app or its third-party SDKs collect. "Collect" means sending data off the device so that the developer or a
partner can access it for longer than needed to serve the request; data processed only on the device is not collected.
Health-app types: **Health** (includes HealthKit data and any user-provided health or medical data), **Fitness**, and
**Sensitive Info** (the page's list of what this covers was not noted item by item; confirm before filing). Each type is tagged with purposes
(App Functionality, Analytics, Product Personalisation, advertising, other) and whether it is linked to the user.

For this app: check whether the optional spiritual feature and the gene screens fall under Sensitive Info if anything
leaves the phone.

**Integration verdict.** Improve our own listing. The coach sync decides most of the answers.

Source: https://developer.apple.com/app-store/app-privacy-details/

### 4.3 Google Play: Health apps policy and Health Connect policy

"Health Content and Services" policy page (`provider-documented`): every developer completes the **Health apps declaration**
on the App content page; a public, non-PDF privacy policy is required; apps that are not regulated medical devices need a
disclaimer that the app "is not a medical device and does not diagnose, treat, cure, or prevent any medical condition";
regulated medical-device apps must be declared and able to show proof of approval on request; apps must
remind users to consult a healthcare professional; apps relying on phone sensors for health functions must state device
compatibility; data reached through Health Connect permissions counts as personal and sensitive user data.

Health Connect policy FAQs (`provider-documented`): six approved use cases (fitness, wellness and coaching; rewards;
corporate wellness; medical care; human-subjects research; health-integrated games); request the minimum data types with a
justification for each; no sale or transfer to advertisers or brokers, no use for ads, and none for credit, insurance,
employment or lending decisions. A search result on the same help site says Health Connect use has been
declared inside the Health apps declaration since 31 Aug 2024 (snippet, `unknown` on the live page).

**Integration verdict.** Defer with the Android port; then mandatory.

Sources: https://support.google.com/googleplay/android-developer/answer/16679511 ;
https://support.google.com/googleplay/android-developer/answer/12991134

### 4.4 Google Play: account and data deletion

Applies to any app that lets users create an account (`provider-documented`). Required: an in-app path to delete the
account and its data, **and** a web link where deletion can be requested without reinstalling the app.   Data deletion questions sit in the Data safety
form. Dates on the page: announced April 2023; enforcement possible after 31 May 2024.

**Integration verdict.** Improve our own code (a web deletion page is needed as well as the in-app one).

Source: https://support.google.com/googleplay/android-developer/answer/13327111

### 4.5 Google Play: Data safety form

Every app on a closed, open or production track must complete it, even if it collects nothing (`provider-documented`).
"Collect" means sending user data off the device, including through SDKs; data that stays on the device need not be
declared. Relevant types: **Health info** and **Fitness info**. The developer declares encryption in transit and whether
users can request deletion. 

**Integration verdict.** Improve our own listing at the Android port.

Source: https://support.google.com/googleplay/android-developer/answer/10787469

### 4.6 WCAG 2.2 (accessibility standard, W3C)

- **2.5.8 Target Size (Minimum), Level AA.** Pointer targets at least 24 by 24 CSS pixels, with five exceptions: spacing
  (a 24-pixel circle centred on the target does not touch another target or its circle), equivalent control, inline text
  links, browser-default controls, essential presentation.
- **1.4.3 Contrast (Minimum), Level AA.** Text at least 4.5:1 against its background; large text (18 point, or 14 point
  bold) at least 3:1; exceptions for inactive controls, decoration and logos.
- **1.4.10 Reflow, Level AA.** No loss of content or function and no two-way scrolling at 320 CSS pixels wide (equal to a
  1280-pixel page at 400% zoom); exceptions for maps, diagrams, video, games and data tables.

(`provider-documented`, W3C.) A one-phone app meets Reflow by design only if large text settings do not force sideways
scrolling; that needs a check at 320 pixels.

**Integration verdict.** Improve our own code. Use as the pass line for buttons, text and small screens.

Sources: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html ;
https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html ;
https://www.w3.org/WAI/WCAG22/Understanding/reflow.html

### 4.7 Offline, speed and release gates (MDN, web.dev, GitHub Docs)

- **MDN, service workers.** Secure context only (HTTPS; localhost for development). Lifecycle: install, waiting, activate.
  Put new assets in a new named cache and delete old caches in `activate`. Registration can fail in private browsing.
  Offline works by answering `fetch` events from the Cache API. Background sync and periodic sync exist but have
  browser-specific limits and permissions; MDN tells readers to check compatibility data first.
- **web.dev, offline data.** Cache Storage for files, IndexedDB for structured data. Storage shares one quota per origin
  and can be evicted after inactivity or under pressure unless `navigator.storage.persist()` is granted; users can always
  clear it. So anything the person cannot afford to lose needs a backup route.
- **web.dev, Core Web Vitals** (updated 31 Oct 2024). "Good" means LCP 2.5 seconds or less, INP 200 milliseconds or less,
  CLS 0.1 or less, each at the 75th percentile of page loads, split by mobile and desktop.
- **GitHub Docs, protected branches.** "Require status checks before merging": the named checks must be successful, skipped
  or neutral before a merge; "strict" also requires the branch to be up to date with the base. "Require deployments to
  succeed before merging" gates on a named environment. Admins are exempt unless "Do not allow bypassing the above
  settings" is on.
- **GitHub Docs, environments.** A job that names an environment waits until its protection rules pass: required reviewers
  (up to six, one approval enough), wait timer, branch and tag limits. Required reviewers and wait timers are limited to
  public repositories on Free, Pro and Team plans.

(`provider-documented`.) Together: make the test job a required check on the release branch, switch on the no-bypass
setting, and let the promote job depend on it.

**Integration verdict.** Improve our own code and repository settings.

Sources: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers ;
https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation ;
https://web.dev/learn/pwa/offline-data ; https://web.dev/articles/vitals ;
https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches ;
https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments

### 4.8 UAE health-data and personal-data laws: status only

**For qualified UAE reviewers. Status notes, not legal conclusions.**

- **Federal Decree-Law No. 45 of 2021 on Personal Data Protection (PDPL).** The UAE government portal (updated
  4 Dec 2025) describes it as applying to processing of personal data inside and outside the UAE, with consent as the base
  rule and the UAE Data Office as regulator (`provider-documented`, government). Law-firm and guide summaries found by
  search say its executive regulations were still unissued as of mid-2026 and that a Federal Authority for Artificial
  Intelligence and Data was announced on 14 Jun 2026 (search snippets only; `unknown`). Earlier learning records that
  health data with its own legislation sits outside the PDPL.
- **Federal Law No. 2 of 2019 on the Use of Information and Communication Technology in Health Fields.** The same portal
  says it governs ICT use in the UAE health sector, free zones included (`provider-documented`). Law-firm summaries found
  by search say Article 13 restricts storing, processing or transferring health data about services provided in the UAE
  outside the country unless an exception applies, with Cabinet Resolution No. 32 of 2020 as the implementing regulation
  (search snippets only; `unknown`). The official texts could not be opened today.
- **Also for the reviewer's list, from earlier work:** Federal Decree-Law 38 of 2024 (medical products and devices; open
  decision D-013) and DIFC Data Protection Law No. 5 of 2020 (named on the portal).

Primary-source URLs: https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws (opened);
https://uaelegislation.gov.ae/en/legislations/1972 (PDPL; HTTP 403);
https://uaelegislation.gov.ae/en/legislations/1209 (Law 2 of 2019 per search; HTTP 403);
https://elaws.moj.gov.ae/UAE-MOJ_LC-En/00_Health/UAE-LC-En_2019-02-06_00002_Kait.html?val=EL1 (timed out);
https://u.ae/en/about-the-uae/digital-uae/whole-of-government-approach/digital-health/ict-in-the-health-sector (timed out).

### 4.9 Pakistan personal-data law: status only

**For qualified Pakistan reviewers. Status notes, not legal conclusions.**

- **Personal Data Protection Bill.** Still a bill. The Chambers 2026 practice guide (S.U.Khan Associates, position "as of
  January 2026") says the Personal Data Protection Bill, 2023 has finished consultation but has not passed both houses,
  and that "Pakistan does not yet have an operative data protection law in force" (`independently-evaluated`, law-firm
  guide). Press pieces from August to October 2026 found by search still call for it to be enacted (snippets). No source
  found shows it passed by 23 Dec 2026.
- **What the guide says applies now.** Article 14 of the Constitution (privacy), the Prevention of Electronic Crimes Act,
  2016, and sector laws. It says there is no dedicated health-data law and no active data-protection regulator; the bill
  would create a National Commission for Personal Data Protection.
- **Not checked:** provincial health-care commission rules, DRAP medical-device rules, PMDC or telemedicine rules.

Primary-source URLs: MoITT draft, "Final Draft Personal Data Protection Bill May 2023",
https://moitt.gov.pk/SiteImage/Misc/files/Final%20Draft%20Personal%20Data%20Protection%20Bill%20May%202023.pdf (HTTP 404
today); PECA 2016 on the National Assembly site, https://www.na.gov.pk/uploads/documents/1470910659_707.pdf (certificate
error today). Opened: https://chambers.com/practice-guides/guides/data-protection-privacy-2026/pakistan/law-and-practice

---

## Cost inputs

All read on 2026-12-23. "$" is US dollars where the page says so; otherwise US dollars is assumed and marked.

| Item | Price | Date on page | URL |
|---|---|---|---|
| Apple Developer Program | 99 USD per membership year (waiver for eligible non-profits, schools, government) | none shown | https://developer.apple.com/programs/whats-included/ |
| Google Play developer registration | US$25, one-time | none shown | https://support.google.com/googleplay/android-developer/answer/6112435 |
| Terra, Quick Start | from $499 a month, or $399 a month billed yearly; 100,000 credits a month; 200 credits per active authentication per month; overage from $0.005 a credit (currency code not shown) | "© 2026" only | https://tryterra.co/pricing |
| Terra, Enterprise | quote required | "© 2026" only | https://tryterra.co/pricing |
| Garmin Health API / Connect Developer Program | quote required (no price published for Starter or Enterprise) | none shown | https://developer.garmin.com/gc-developer-program/enterprise/program-faq/ |
| Oura API | no fee listed; Oura may introduce fees after notice. End users of Gen3 and later need a paid Oura Membership (price not checked) | agreement effective 8 Jun 2026 | https://cloud.ouraring.com/legal/api-agreement |
| WHOOP API | currently free; notice before any charge | terms effective 6 Oct 2026 | https://developer.whoop.com/api-terms-of-use |
| Fitbit Web API | not available: turned off 2 Nov 2026. Google Health API price not stated | none shown | https://developers.google.com/health/about |
| Apple HealthKit, Android Health Connect | no fee beyond the store programmes | n/a | see Part 3 |
| Quran Foundation API | free | terms updated 20 Nov 2026 | https://api-docs.quran.foundation/legal/developer-terms/ |
| MedlinePlus Connect | no fee stated | page updated 24 Aug 2026 | https://medlineplus.gov/medlineplus-connect/web-service/ |
| Function Health membership | $365 a year; family plan $340 a year per added adult | none shown | https://apps.apple.com/us/app/function-health/id6471280307 |
| InsideTracker | Blood Results Upload $119 a year; international membership $149; Ultimate test for members $340; membership plus Ultimate $489 (currency code not shown) | none shown | https://store.insidetracker.com/ |
| Levels | app $15 a month or $80 a year; Core $399 a year; Complete $1,329 a year (currency code not shown) | none shown | https://www.levels.com/ |

## Could not verify

- Function Health's own site (HTTP 403): lab partner, state coverage, retest timing, how urgent results are handled, data
  deletion. Only the App Store listing was read.
- InsideTracker: company legal name; the help article on differing units (404); whether uploads from Pakistani or UAE labs
  are accepted; the developer API's terms; InnerAge marker sets for women.
- Levels: the "Can lab tests have errors?" article text; currency code.
- FHIR: the UCUM guidance text in the Quantity datatype section, and the numbered invariant ids (obs-6, obs-7), were not
  reached in the page portions read.
- PhenoAge: the paper's Methods text with the full phenotypic-age formula was not read today (constants are in the earlier
  learning); the publisher's page and PMC would not open.
- DunedinPACE: licence terms for commercial use, and the competing-interests statement.
- MedlinePlus Genetics: a rate limit for the data files.
- Quran Foundation: published rate limits; whether the older `api.quran.com` v4 is still open without a key.
- Muslim Pro: default prayer-time method for Pakistan and for the UAE; its own privacy statement (verification wall); the
  Al Jazeera page (connection reset).
- UAE prayer times: any official published angle from the federal Awqaf authority or Dubai's IACAD.
- HealthKit: Apple's wording on background delivery while the phone is locked; whether a limited-history grant can be
  detected in every case.
- Health Connect: the statement that it is part of the Android 14 system (not on the page read); current Health Connect
  declaration steps in Play Console (snippet only).
- Google Fit: any firm shut-off date (none published on the live FAQ).
- Google Health API: price, review cost and timing, regional availability.
- Garmin: every fee; data-deletion duties.
- Oura: the live v2 docs page (empty to the fetch); membership price; the exact AI clause wording beyond the summary read.
- WHOOP: whether a paid membership is needed to register as a developer; user-count approval thresholds.
- Terra: retention period; any UAE or Pakistan hosting; Capacitor support; pricing below the $399 tier.
- Apple guidelines: a "last updated" date; section 1.4.2 was not read.
- web.dev: the "poor" Core Web Vitals thresholds and Safari's seven-day storage rule were not on the pages read.
- GitHub: the seven-day rule for required checks, and plan limits for status checks on private repositories.
- UAE laws: official text of Decree-Law 45 of 2021 and Law 2 of 2019 (403 or timeout); current state of the PDPL executive
  regulations; whether Cabinet Resolution 32 of 2020 is still the operative implementing rule.
- Pakistan: official bill text (MoITT link 404), PECA text (certificate error), and any parliamentary action after
  January 2026.
