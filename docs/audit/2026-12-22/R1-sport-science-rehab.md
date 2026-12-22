# R1. Sport science, strength and conditioning, athlete testing, load, sleep for performance, and injury rehabilitation: what the evidence says and what it means for the app

Research report for the whole-app audit, 22 December 2026. Written for a strength coach, not a developer.

## How this was checked (read this first)

- **Papers.** Every PMID and DOI below was looked up in PubMed in this session (NCBI's own search service, 22 Dec 2026).
  - **[A]** = I also read the PubMed abstract this session. Numbers quoted come from that abstract.
  - **[R]** = the PubMed record (title, journal, year) was confirmed, but the abstract was not read. For these I describe only what the paper is, not its numbers. Read the paper before building a threshold on it.
  - I did not read any full text. No number in this report comes from memory.
- **Institutions, people, regulators, textbooks.** Checked on the web today by a helper agent.
  - **[OPENED]** = the page was fetched and read. **[SNIPPET]** = the site blocked fetching and the fact comes from a search-result summary of that URL; treat as unverified until opened in a browser.
- **Named people.** Only public academic role and published work. Nobody named here endorses, advises or knows of the app. Nobody was contacted.
- **Regulatory.** This is not legal advice. Decision D-013 (is the rehab area a medical device in the UAE?) is still open and needs a UAE regulatory lawyer.

---

## The ten most useful findings for the app

1. **The app's single-phone camera has not been validated, and the nearest published evidence does not transfer.** My Jump's validation is for jump height from flight time on high-speed video, picked frame by frame by a person. OpenCap's validation is for two or more phones, 3D, sagittal plane best. A 2026 single-camera MediaPipe study concluded the method does not support replacing a goniometer or "precise longitudinal decision-making". Until the app runs its own study, every camera number is an estimate, and the app should say so in one line beside the number.
2. **Do not let a camera angle decide a rehab phase by itself.** Published single-camera knee-angle error ran to 15° in static poses and 25° in squats before quality filtering (Yue 2026, PMID 42976294 [A]). A range goal of, say, 120° knee bend cannot be judged to that precision. Camera range should inform, with the person's or clinician's confirmation deciding.
3. **No screening test predicts who will get injured. The app must never say or imply it does.** The drop-jump did not predict ACL injury in 710 elite players (Krosshaug 2016 [A]); the FMS score does not support use as an injury predictor (Moran 2017 [A]); Bahr's review explains why (2016 [A]). The single-leg landing screen and sport movement checks must be worded as "something to train", never "injury risk".
4. **Do not use the acute:chronic workload ratio as an injury gauge.** The IOC 2016 statement put load management on the map, but the ratio itself has since been taken apart (Impellizzeri 2020 [A]: "no evidence supporting the use of ACWR … for training recommendations aimed at reducing injury risk"). Show weekly load and week-to-week change in plain numbers; do not show a "danger zone".
5. **Resistance training rules are simpler than most apps make them.** The new ACSM position stand (2026, PMID 41843416 [A]; first update since 2009) found few variables matter: heavier loads (≥80% 1RM), 2–3 sets, full range, ≥2 sessions a week for strength; ≥10 sets a week per muscle for size; 30–70% 1RM moved fast for power. Training to failure, periodisation model, equipment type and time under tension "did not consistently impact" results. The app can drop complexity without losing evidence.
6. **Cardio does not blunt strength or size; it can blunt power when done in the same session.** Schumann 2022 [A]: no interference for maximal strength or hypertrophy; explosive strength was reduced, more so in the same session than when separated by 3 hours or more. That is a concrete scheduling rule for the weekly plan.
7. **Rehab exercise does not have to be pain-free, but the evidence for exact pain numbers is weak.** Two meta-analyses ([A]) found painful exercise is no worse than pain-free exercise for chronic musculoskeletal pain; certainty is low. The app's traffic-light pain rule is a reasonable design, but its cut-offs are judgement and must stay labelled [J] until a physiotherapist signs them and a source for each number is read in full.
8. **For ACL return to sport, time and strength symmetry both matter, and symmetry flatters.** Grindem 2016 [A]: each month of delay up to 9 months cut reinjury rate by 51%; 38.2% of those who failed criteria were reinjured against 5.6% of those who passed. Wellsandt 2017 [A]: limb symmetry overestimates function because the "good" leg also weakens. Only 23% pass test batteries, and passing did not clearly protect against all second injuries (Webster and Hewett 2019 [A]). A phone app cannot measure quadriceps strength; it must not sign anyone off to sport.
9. **The US regulator's line is now clearer, and rehab of a named injury sits on the device side of it.** FDA's General Wellness guidance was reissued on 6 January 2026: camera-measured jump height or joint angle framed as fitness can be wellness, provided there is no disease reference, no diagnostic threshold, no treatment guidance and no "clinical grade" claim. Guiding rehab of a named injury, with phase gates set by measured angles, is outside that. Camera rehab systems cleared by FDA used product code LXJ (510(k) required).
10. **Sleep advice for athletes should be individual, not "8 hours".** The 2021 expert consensus (Walsh, PMID 33144349 [A]) says a one-size 7–9 hour target is "unlikely ideal" and recommends an individual approach built on the athlete's own perceived need, with education and screening first. The effect of 1–3 nights of short sleep on performance "remains unclear", so the app should not cut a session hard on one bad night.

---

## 1. Leading institutions, and what each is actually known for

The owner named Loughborough and Bedfordshire and asked for the top five. Two public league tables exist. They measure different things (QS: reputation and citations; Shanghai: research output), so they disagree.

**QS World University Rankings by Subject 2026, Sports-Related Subjects** (released March 2026). The official QS table could not be opened (site blocked). Ranks 1, 2, 3, 7 and 9 are supported by university or government pages; 4, 5, 6, 8 and 10 rest on a third-party aggregator only.

| QS 2026 | Institution | How verified |
|---|---|---|
| 1 | Loughborough University (UK) | [OPENED] lboro.ac.uk press release: tenth year at number 1 |
| 2 | University of Queensland (Australia) | [SNIPPET] news.uq.edu.au |
| 3 | University of Sydney (Australia) | [SNIPPET] studyaustralia.gov.au |
| 4 | University of British Columbia (Canada) | aggregator only |
| 5 | Norwegian School of Sport Sciences (Norway) | aggregator only |
| 6 | University of Toronto (Canada) | aggregator only |
| 7 | University of Alberta (Canada) | [SNIPPET] ualberta.ca |
| 8 | University of Florida (USA) | aggregator only |
| 9 | University of Birmingham (UK) | [SNIPPET] birmingham.ac.uk |
| 10 | German Sport University Cologne | aggregator only |

Sources: https://www.lboro.ac.uk/media-centre/press-releases/2026/march/decade-best-in-world-for-sports-related-subjects/ ; aggregator https://xuanxiao.org/en/rankings/qs/subject/sports-related-subjects

**ShanghaiRanking Global Ranking of Sport Science Schools and Departments 2025** (latest edition on the site) [OPENED] https://www.shanghairanking.com/rankings/grsssd/2025
1 Deakin · 2 Southern Denmark · 3 Norwegian School of Sport Sciences · 4 Verona · 5 Copenhagen · 6 Victoria University · 7 Vrije Universiteit Amsterdam · 8 NTNU · 9 Ghent · 10 Cape Town. Loughborough is 15th and La Trobe 19th on the same page.

**What each is known for (the part that matters more than rank)**

| Institution | Known for | Source |
|---|---|---|
| **Loughborough University**, School of Sport, Exercise and Health Sciences | QS number 1 for sport, 2017–2026. Hosts the National Centre for Sport and Exercise Medicine (East Midlands), which runs NHS clinics with research and teaching. Involved in the UK's first National Rehabilitation Centre. | [OPENED] https://www.lboro.ac.uk/schools/sport-exercise-health-sciences/ ; https://www.ncsem-em.org.uk/ |
| **University of Bedfordshire**, Institute for Sport and Physical Activity Research (ISPAR) | Three small centres (health and behaviour change; PE, sport and human movement; physical activity and sports performance). **Honest position:** not in the QS 2026 top 50 on the aggregator and not on the first page of Shanghai 2025. A teaching-led department with a small research institute, not in the tier of Loughborough, Bath or Liverpool John Moores. Its exact rank is unverified. | [SNIPPET] https://beds.ac.uk/ispar/about (site blocked) |
| **Norwegian School of Sport Sciences**, Oslo Sports Trauma Research Center | The reference centre for sports injury prevention research (risk factors, mechanisms, prevention trials in football, handball, skiing). Founded 2000. IOC Research Centre. | [OPENED] https://www.ostrc.no/en/About-us/ |
| **University of Calgary**, Sport Injury Prevention Research Centre | Youth sport injury and concussion prevention; neuromuscular warm-up programmes. IOC Research Centre. | [OPENED] https://www.ucalgary.ca/sport-injury-prevention-research-centre |
| **La Trobe University**, Sport and Exercise Medicine Research Centre (LASEM) | Knee (patellofemoral pain, ACL outcomes), tendon, hip and groin research. IOC Research Centre with the Australian Institute of Sport. | [OPENED] https://scholars.latrobe.edu.au/kcrossley |
| **Aspetar**, Qatar | Orthopaedic and sports medicine hospital. Published the 2023 ACL rehabilitation guideline. IOC Research Centre, re-accredited 2023–2026, **the only one in the Middle East and North Africa**. The closest world-class centre to the app's members. | [OPENED] https://www.aspetar.com/en/about-us/press-room/news/aspetar-ioc-research-centre |
| **University of Queensland**, Human Movement and Nutrition Sciences | Seven research centres; partners with Queensland Academy of Sport. | [OPENED] https://hmns.uq.edu.au/research |
| **University of Copenhagen**, NEXS | Human and molecular exercise physiology; movement science; nutrition. | [OPENED] https://nexs.ku.dk/english/research/ |
| **Liverpool John Moores**, RISES | Applied physiology, nutrition and biomechanics with elite football and other sports. REF 2021: 2nd in UK for research power in sport. | [OPENED] https://www.ljmu.ac.uk/research/centres-and-institutes/research-institute-for-sport-and-exercise-sciences |
| **University of Bath**, Department for Health | Sport, exercise and performance medicine; nutrition and metabolism; pain research. Also hosts CAMERA, a motion-capture centre (current funding status unverified). | [OPENED] https://www.bath.ac.uk/departments/department-for-health/ |
| **Deakin University**, IPAN | Shanghai number 1 for sport science 2025. | [OPENED] ranking page above |
| **Edith Cowan University** | Strength and power research group; eccentric exercise. | [SNIPPET] ecu.edu.au |
| **University of Delaware**, Physical Therapy | Leading US physiotherapy department; home of the Delaware-Oslo ACL cohort (see Grindem 2016) and tendon research. | [OPENED] https://www.udel.edu/academics/colleges/chs/departments/pt/ |
| **Stanford University**, Neuromuscular Biomechanics Lab | OpenSim and OpenCap (open-source movement analysis from phone video); Wu Tsai Human Performance Alliance. | [OPENED] https://profiles.stanford.edu/scott-delp |
| **Australian Institute of Sport** | National high-performance body; publishes position statements. | [OPENED] https://www.ausport.gov.au/ais/about |
| **Johns Hopkins** (named by the owner) | A clinical and training strength (sports and musculoskeletal medicine fellowship inside Physical Medicine and Rehabilitation). **Not a sport-science research leader**; absent from both top tens. Better used as a source for medicine and lab medicine than for S&C. | [SNIPPET] hopkinsmedicine.org (site blocked) |

**IOC Research Centres for Prevention of Injury and Protection of Athlete Health, 2023–2026 cycle (11).** La Trobe with AIS (Australia); Calgary (Canada); Copenhagen (Denmark); ReFORM French-speaking network; Yonsei (Korea); Amsterdam Collaboration (Netherlands); Oslo (Norway); Aspetar (Qatar); SEMLI (South Africa); UK Collaboration Centre; US Coalition. Read from the Calgary page because the IOC page timed out: [OPENED] https://www.ucalgary.ca/sport-injury-prevention-research-centre/ioc-research-centres-training-and-career-development-network . The cycle ends in 2026; the next list was not found.

**A sensible "top five" to quote, with reasons rather than rank:** Loughborough (breadth, sport and exercise medicine); Norwegian School of Sport Sciences / Oslo (injury prevention); La Trobe (knee and tendon rehab); Aspetar (ACL rehab, regional); Copenhagen or Queensland (physiology). For phone-camera biomechanics, add Stanford.

---

## 2. Leading researchers and their key published work

Current roles were checked today; where a page could not be opened it is marked. Several people the field still cites are now emeritus or retired; say "work by", not "Professor at".

### Strength, hypertrophy and programme design

| Person and public role | Key work |
|---|---|
| Brad Schoenfeld, Professor, Lehman College CUNY [OPENED] | Volume and hypertrophy dose-response (PMID 27433992 [A]); frequency (27102172 [R]); low against high load (28834797 [R]) |
| Stuart Phillips, Distinguished University Professor, McMaster [OPENED] | Senior author on the 2023 network meta-analysis (37414459 [A]) and the 2026 ACSM position stand (41843416 [A]); protein and training (28698222 [R]) |
| Michael Zourdos and colleagues (Florida Atlantic; role not checked) | Repetitions-in-reserve scale (26049792 [R]); proximity to failure (38970765 [A]); volume and frequency meta-regressions (41343037 [A]) |
| Eric Helms, AUT [SNIPPET] | RPE and bar velocity in powerlifters (27243918 [R]) |
| Keijo Häkkinen, Professor Emeritus, Jyväskylä [OPENED] | Long body of work on neuromuscular adaptation and concurrent training; co-author of Schumann 2022 not checked |
| Greg Haff, Professor, Edith Cowan [SNIPPET]; Mike Stone, East Tennessee State [SNIPPET] | Periodisation and strength-power; editors/authors of the standard texts |
| Timothy Suchomel, Sophia Nimphius (Pro-Vice-Chancellor Sport, Edith Cowan [OPENED via Australian Sports Commission]) | Importance of muscular strength in athletic performance (26838985, 29372481 [R]); change-of-direction deficit (26982972 [A]) |

### Load, monitoring, recovery and sleep

| Person and public role | Key work |
|---|---|
| Torbjørn Soligard, Martin Schwellnus and IOC group | IOC consensus on load and injury (27535989 [A]) and load and illness (27535991 [R]) |
| Tim Gabbett (independent; university posts unverified) | Training-injury prevention paradox (26758673 [R]); original ACWR work (26511006 [R]) |
| Franco Impellizzeri, Professor, UTS [OPENED] | The critique of ACWR (32502973 [A]); internal and external load (30614348 [R]); training load and injury (32991701 [R]) |
| Carl Foster | Session-RPE method (11708692 [R]) |
| Anna Saw and colleagues | Self-report measures outperform common objective measures for monitoring (26423706 [R]) |
| Neil Walsh, Professor, Liverpool John Moores [SNIPPET]; Shona Halson, Professor, ACU [SNIPPET] | Sleep and the athlete, 2021 expert consensus (33144349 [A]) |
| Cheri Mah | Sleep extension in basketball players (21731144 [R]) |
| Michael Kellmann and group | Recovery and performance consensus (29345524 [R]) |

### Testing, velocity and camera measurement

| Person and public role | Key work |
|---|---|
| Will Hopkins (retired; do not cite as a current professor) [OPENED] | Reliability, typical error and the smallest worthwhile change (10907753 [R]) |
| Carlos Balsalobre-Fernández, Universidad Autónoma de Madrid [OPENED] | My Jump validation (25555023 [A]); phone barbell velocity (28097928 [A]) |
| Chris Bishop, Head of School, Middlesex [OPENED] | Inter-limb asymmetry reviews (28767317 [A]; 30836623 [R]) |
| Paul Comfort, Professor, Salford [OPENED] | Strength testing methods; editor of the testing textbook |
| Juan José González-Badillo, Pablo de Olavide (status unverified) | Movement velocity as a measure of intensity (20180176 [R]) |
| Scott Delp, Professor, Stanford [OPENED]; Scott Uhlrich, Assistant Professor, University of Utah [OPENED] | OpenCap (37856442 [A]) |
| Roald Bahr, Professor, Norwegian School of Sport Sciences [OPENED]; Tron Krosshaug | Why screening does not predict injury (27095747 [A]); drop-jump is a poor ACL screen (26867936 [A]) |

### Injury and rehabilitation

| Person and public role | Key work |
|---|---|
| Clare Ardern, UBC; Editor-in-Chief JOSPT [SNIPPET] | 2016 return-to-sport consensus (27226389 [R]) |
| Hege Grindem, Norwegian School of Sport Sciences [SNIPPET]; Lynn Snyder-Mackler, Professor Emerita, Delaware [OPENED] | Delaware-Oslo ACL cohort (27162233 [A]); limb symmetry overestimates (28355978 [A]) |
| Roula Kotsifaki and Rod Whiteley, Aspetar [OPENED] | Aspetar ACL rehabilitation guideline (36731908 [A]) |
| Kate Webster, Professor, La Trobe [OPENED]; Timothy Hewett, Marshall University [OPENED] | Return-to-sport test validity (30905035 [A]); ACL-RSI readiness scale (19083699 [R]); prevention programme meta-analysis (29737024 [R]) |
| Jill Cook, Emeritus Professor, La Trobe [OPENED]; Craig Purdam | Tendon continuum model (18812414, 27127294 [R]) |
| Karin Grävare Silbernagel, Professor, Delaware [OPENED] | Pain-monitoring model in Achilles tendinopathy (17307888 [A]); Achilles guideline co-author |
| Peter Malliaras, Professor, Monash [third-party page] | Tendon loading programmes review (23494258 [R]) |
| Kay Crossley, Distinguished Professor, La Trobe [OPENED]; Natalie Collins | Patellofemoral pain consensus (27343241 [R]; 29925502 [A]) |
| Jeremy Lewis, Health Sciences University UK [OPENED]; Ann Cools, Ghent [SNIPPET] | Rotator cuff related shoulder pain (27083390 [R]); shoulder rehab |
| Eamonn Delahunt, Professor, UCD [SNIPPET]; Evert Verhagen, Amsterdam UMC [third-party page] | Ankle sprain assessment consensus (29886432 [R]); ankle guideline (29514819 [A]) |
| Chris Maher, Professor, Sydney [OPENED]; Nadine Foster, Professor, Queensland [OPENED]; Peter O'Sullivan, Professor, Curtin [third-party page] | Lancet low back pain series (29573870, 29573872 [R]); best-practice recommendations (30826805 [A]) |
| Rhodri Lloyd, Professor, and Jon Oliver, Cardiff Met [OPENED]; Avery Faigenbaum, The College of New Jersey [third-party page] | Youth resistance training consensus (24055781 [A]); NSCA youth statement (19620931 [R]) |
| Mikel Izquierdo, Professor, Navarra [OPENED]; Maren Fragala (now in industry) | Older adults: ICFSR recommendations (34409961 [R]); NSCA position (31343601 [A]) |
| Carolyn Emery, Professor, Calgary [OPENED] | Youth injury prevention |

---

## 3. The core guidelines and reviews, what each says, and how strong it is

### 3a. Resistance training prescription and progression

| Source | What it says | Strength |
|---|---|---|
| **ACSM Position Stand 2026.** Currier and others, Med Sci Sports Exerc 58:851–872. PMID 41843416, doi:10.1249/MSS.0000000000003897 [A] | Overview of 137 systematic reviews, over 30,000 people. Strength: ≥80% 1RM, full range, 2–3 sets, early in the session, ≥2 sessions a week. Size: ≥10 sets a week, and eccentric overload. Power: 30–70% 1RM, low to moderate volume, fast lifting. Failure, equipment, set structure, time under tension, blood-flow restriction and periodisation "did not consistently impact training outcomes". | Strongest single source. Position stand built on reviews of reviews. Replaces the 2009 stand. |
| ACSM Position Stand 2009, progression models. PMID 19204579, doi:10.1249/MSS.0b013e3181915670 [R] | The older, more detailed prescription by training level. | Superseded in 2026. Do not build new rules on it. |
| Currier 2023, Br J Sports Med 57:1211. PMID 37414459 [A] | Network meta-analysis, 178 strength and 119 hypertrophy studies. Every prescription beat no training. Higher loads ranked top for strength; multiple sets for size; "all prescriptions comparably promoted muscle hypertrophy". | High. |
| Schoenfeld 2017, J Sports Sci 35:1073. PMID 27433992 [A] | Graded dose-response: each added weekly set raised gain by about 0.37%. The three-band split (<5, 5–9, 10+ sets) was a trend only (P=0.074). | Moderate. The famous "10+ sets" band was not statistically clear in this paper. |
| Pelland 2026, Sports Med 56:481. PMID 41343037 [A] | More volume gives more size and strength, with diminishing returns, much sharper for strength. Frequency clearly helps strength; for size the effect may be negligible. Count indirect sets as part-sets. | High, newest. |
| Remmert 2026, Sports Med. PMID 43155272 [R] | Per-session volume meta-regressions ("too much of a good thing?"). | Not read. Relevant to a per-session set cap. |
| Refalo 2023, Sports Med 53:649. PMID 36334240 [A]; Robinson 2024, Sports Med 54:2209. PMID 38970765 [A] | Failure is not better than stopping short for size. Strength gains are similar across a wide range of reps in reserve; size improves somewhat as sets end closer to failure, but the authors call this exploratory. | Moderate; contested at the margin. |
| Ralston 2017, Sports Med 47:2585. PMID 28755103 [R] | Weekly sets and strength gain meta-analysis. | Not read. |
| Androulakis-Korakakis 2020, Sports Med 50:751. PMID 31797219 [A] | Minimum dose: one set of 6–12 reps at about 70–85% 1RM, 2–3 times a week, taken to high effort, still raised squat and bench 1RM in trained men over 8–12 weeks ("suboptimal, yet significant"). Unclear for women and deadlift. | Moderate. Supports a "busy week" minimum plan. |
| Grgic 2017, Eur J Sport Sci 17:983. PMID 28641044 [R]; Schoenfeld 2016 (PMID 26605807) and de Salles 2009 (PMID 19691365) already cited in the app's strength roadmap | Rest interval reviews. | Not re-read here. |
| Bell 2023, Sports Med Open 9:87. PMID 37730925 [A] | Delphi consensus definition of a deload: "a period of reduced training stress designed to mitigate physiological and psychological fatigue, promote recovery, and enhance preparedness". | Expert opinion only. There is no trial evidence for when to deload. |
| Williams 2017, Sports Med 47:2083. PMID 28497285 [R] | Periodised against non-periodised training for maximal strength. | Now qualified by the 2026 ACSM finding that periodisation did not consistently change outcomes. |
| Zourdos 2016. PMID 26049792 [R]; Helms 2017. PMID 27243918 [R] | Reps-in-reserve RPE scale and its link to bar speed. | Single studies; the basis for "how did that set feel" progression. |

### 3b. Concurrent training

| Source | What it says | Strength |
|---|---|---|
| Schumann 2022, Sports Med 52:601. PMID 34757594 [A] | 43 studies. No interference for maximal strength (SMD −0.06) or hypertrophy (−0.01). Explosive strength reduced (−0.28), more in the same session than with ≥3 hours between. Cycling or running, age and training status made no difference. | High. Supersedes Wilson 2012. |
| Wilson 2012, J Strength Cond Res 26:2293. PMID 22002517 [R] | The older meta-analysis behind the "interference effect". | Superseded. |

### 3c. Youth and older adults

| Source | What it says | Strength |
|---|---|---|
| Lloyd 2014, Br J Sports Med 48:498. PMID 24055781 [A] | International consensus on youth resistance training, adapted from the UKSCA statement and endorsed by sports medicine and paediatric bodies. | Consensus. Details (supervision, technique before load) are in the paper, which I did not read in full. |
| Faigenbaum 2009, NSCA youth position. PMID 19620931 [R] | The NSCA's position paper. | Consensus. |
| Bergeron 2015, IOC youth athletic development. PMID 26084524 [R]; IOC 2024 elite youth statement. PMID 39197945 [R] | IOC consensus statements. | Consensus. |
| WHO 2020 guidelines. Bull, Br J Sports Med 54:1451. PMID 33239350 [R]; WHO page [OPENED] https://www.who.int/initiatives/behealthy/physical-activity | Ages 5–17: muscle and bone strengthening at least 3 times a week. Adults: muscle strengthening of major groups on 2 or more days. 65+: the same, plus balance work on 3 or more days if mobility is poor. | Guideline. |
| UK Chief Medical Officers' guidelines, updated 10 July 2026 [OPENED] https://www.gov.uk/government/publications/physical-activity-guidelines-uk-chief-medical-officers-report | Adults: strengthening "on at least 2 days a week, but any strengthening activity is better than none". The 2026 text adds that people on GLP-1 drugs especially need strength work. | Guideline. |
| Fragala 2019, NSCA older adults. PMID 31343601 [A] | Resistance training counters loss of strength, muscle and function with age; recommendations in four parts including frailty and chronic conditions. | Position statement. |
| Izquierdo 2021, ICFSR. PMID 34409961 [R] | International exercise recommendations in older adults. | Consensus. |
| Milewski 2014. PMID 25028798 [R]; Gao 2019 meta-analysis. PMID 30888337 [A] | Adolescents who chronically sleep poorly are more likely to be injured (OR 1.58, 95% CI 1.05–2.37). Evidence on a single bad night is inconclusive. | Low to moderate; observational. |

### 3d. Load monitoring and injury

| Source | What it says | Strength |
|---|---|---|
| Soligard 2016, IOC consensus. PMID 27535989 [A] | Poor load management is a major risk factor for injury. Load includes rapid changes in training, fixture congestion, psychological load and travel. Recommends monitoring load, well-being and injury. | Consensus. |
| Bourdon 2017, consensus. PMID 28463642 [R] | Monitoring athlete training loads. | Consensus. |
| Impellizzeri 2020, Int J Sports Physiol Perform. PMID 32502973 [A] | ACWR's causal link to injury is not established; the ratio is statistically flawed and "adds noise". | Strong methodological critique. |
| Wang 2020, Sports Med 50:1243. PMID 32125672 [A] | Explains the ratio's problems: discretising, sparse data, bias, confounding, tapering sports. | Methodological review. |
| Griffin 2020. PMID 31691167 [R]; Maupin 2020. PMID 32158285 [R] | Systematic reviews of ACWR and injury. | Not read. |
| Saw 2016, Br J Sports Med 50:281. PMID 26423706 [R] | Title states the finding: self-reported measures "trump" commonly used objective ones. | Systematic review; supports the morning check-in. |
| Lauersen 2018, Br J Sports Med 52:1557. PMID 30131332 [A] | Strength training cut sports injuries to about a third (RR 0.338). Dose-dependent. | High for the direction; the size comes from a small set of trials. |
| van Dyk 2019. PMID 30808663 [A] | Programmes with the Nordic hamstring exercise halve hamstring injuries (RR 0.49). | High. |
| Thorborg 2017 (FIFA 11/11+). PMID 28087568 [R]; Webster and Hewett 2018. PMID 29737024 [R]; Arundale 2023 JOSPT guideline. PMID 36587265 [A, scope only] | Exercise-based prevention programmes for football and ACL. | Guideline level. |
| Düking 2021. PMID 34489178 [A] | HRV-guided endurance training: small, non-significant effect on performance and VO2peak; fewer non-responders. | Moderate. HRV may steer, but must not be oversold. |

### 3e. Return to sport, ACL

| Source | What it says | Strength |
|---|---|---|
| Ardern 2016 consensus (Bern). PMID 27226389 [R] | The return-to-sport framework paper. | Consensus. |
| Shrier 2015, StARRT framework. PMID 26036678 [R]; Dijkstra 2017. PMID 27474390 [R] | Return to play is a shared, risk-based decision. | Framework. |
| Grindem 2016. PMID 27162233 [A] | 106 pivoting-sport patients. Returning to level I sport gave 4.32 times the reinjury rate. Each month of delay to 9 months cut the rate by 51%. Failed criteria: 38.2% reinjured; passed: 5.6%. More symmetrical quadriceps strength lowered risk. | One cohort; the 5.6 against 38.2 comparison was not statistically significant (p=0.075). |
| Kyritsis 2016. PMID 27215935 [A] | 158 professional men. Not meeting all six discharge criteria gave 4 times the graft rupture risk. Tests were isokinetic strength, a running T-test and three hop tests. | One cohort. Needs a dynamometer. |
| Webster and Hewett 2019. PMID 30905035 [A] | Only 23% pass test batteries. Passing lowered graft rupture (RR 0.40) but raised contralateral injury (RR 3.35). The authors call the validity "equivocal". | Meta-analysis; honest about limits. |
| Wellsandt 2017. PMID 28355978 [A] | 57% reached 90% symmetry; only 29% reached 90% of the pre-injury level of the other leg. | One cohort. |
| Aspetar guideline, Kotsifaki 2023. PMID 36731908 [A] | Exercise is the mainstay. Little evidence on dose. "There is no evidence on which progression or discharge criteria should be used"; most recommendations rest on expert agreement with very low certainty. | Guideline; candid that the criteria are opinion. |
| van Melick 2016. PMID 27539507 [R]; Filbay and Grindem 2019. PMID 31431274 [R] | Earlier ACL rehabilitation guidelines. | Guideline. |
| Davies 2020, critical review of hop tests. PMID 31745732 [R] | Hop distance can hide knee deficits. | Review. |

### 3f. Tendinopathy

| Source | What it says | Strength |
|---|---|---|
| ICON 2019 terminology, Scott 2020. PMID 31399426 [R]; core domains, Vicenzino 2020. PMID 31685525 [R] | Agreed terms and nine outcome domains for tendinopathy. | Consensus. |
| Cook and Purdam 2009. PMID 18812414 [R]; revisited 2016. PMID 27127294 [R] | The continuum model of tendon pathology. | A model, not a trial. |
| Malliaras 2013. PMID 23494258 [R]; Beyer 2015. PMID 26018970 [R] | Loading programmes compared; heavy slow resistance against eccentric training for Achilles. | Review and one RCT; not read. |
| Silbernagel 2007. PMID 17307888 [A] | RCT. Continuing running and jumping under a pain-monitoring model did no harm; both groups improved over 12 months. | One RCT. The model's pain numbers were not in the abstract; read the paper before quoting a limit. |
| JOSPT Achilles guideline, 2024 revision (Chimenti). PMID 39611662 [A, scope only]; 2018 version. PMID 29712543 [R] | Current clinical practice guideline for midportion Achilles tendinopathy. | Guideline. **The app should cite the 2024 revision, not 2018.** |

### 3g. Low back pain

| Source | What it says | Strength |
|---|---|---|
| **NICE NG59**, last updated 29 July 2026 [OPENED] https://www.nice.org.uk/guidance/ng59 | Self-management advice and staying active at every step. Consider a group exercise programme fitted to the person. Manual therapy only alongside exercise. Rule out serious causes. No routine imaging. Do not offer belts, traction, ultrasound, TENS, acupuncture, opioids for chronic pain. **July 2026: NICE withdrew its recommendations on psychological therapy and combined programmes as possibly out of date.** | Guideline. |
| **WHO 2023 guideline**, chronic primary low back pain [OPENED] https://www.who.int/publications/i/item/9789240081789 | May offer education, structured exercise, CBT, spinal manipulation, massage, needling. Should not use traction, ultrasound, TENS, lumbar braces, opioids. Use a package, not one thing alone. | Guideline. Differs from NICE on needling and CBT. |
| Hayden 2021, Cochrane. PMID 34580864 [A] | Exercise beats no treatment for pain, but the effect on function is small and below the threshold for clinical importance. Probably better than advice alone or electrotherapy. | High-quality review; modest effects. |
| Lancet series 2018. PMID 29573870, 29573872 [R]; ACP guideline, Qaseem 2017. PMID 28192789 [R]; JOSPT guideline, George 2021. PMID 34719942 [R] | The major statements. | Guideline level; not re-read. |
| Downie 2013, BMJ. PMID 24335669 [R] | Systematic review of red flags for cancer and fracture. | Not read. The app's red-flag list should be checked against it by the physiotherapist. |
| Lin 2020, Br J Sports Med 54:79. PMID 30826805 [A] | Eleven recommendations common to high-quality guidelines: patient-centred care, screen for red flags, assess psychosocial factors, image selectively, examine, monitor progress, educate, address activity and exercise, manual therapy only as an adjunct, non-surgical care first, keep people at work. | Systematic review of guidelines. **A ready checklist for the rehab area.** |

### 3h. Patellofemoral pain, shoulder, ankle, osteoarthritis

| Source | What it says | Strength |
|---|---|---|
| Collins 2018 consensus. PMID 29925502 [A] | Exercise therapy is recommended (hip and knee; detail in paper). Mobilisations alone and electrophysical agents are not recommended. Uncertain: taping, bracing, dry needling, blood-flow restriction, gait retraining. | Consensus. |
| Willy 2019, JOSPT guideline. PMID 31475628 [R]; Crossley 2016. PMID 27343241 [R] | Patellofemoral pain guideline and terminology. | Guideline. |
| Desmeules 2025, JOSPT guideline, rotator cuff tendinopathy. PMID 40165544 [A, scope only]; Lafrance 2022. PMID 35881707 [R] | Current guideline covering assessment, non-surgical care, rehab and return to sport. | Guideline; newest. |
| Schwank 2022, Bern shoulder consensus. PMID 34972489 [R]; Lewis 2016. PMID 27083390 [R] | Shoulder injury prevention, rehab and return to sport. | Consensus. |
| Vuurberg 2018, ankle sprain guideline. PMID 29514819 [A] | Supervised exercise is preferred over passive treatment. Braces help prevent repeat sprains. NSAIDs with care. Surgery only if exercise fails. | Guideline. |
| Martin 2021, JOSPT ankle guideline. PMID 33789434 [R]; Delahunt 2018 ROAST. PMID 29886432 [R] | Ankle sprain guideline and assessment consensus. | Guideline. |
| Smith 2021, PAASS. PMID 34158354 [A] | Return to sport after ankle sprain should assess five things: Pain, Ankle impairments, Athlete perception, Sensorimotor control, Sport performance. | Expert consensus; no cut-off numbers. |
| Dubois and Esculier 2020, "PEACE and LOVE". PMID 31377722 [R] | An editorial, not a guideline. | Opinion. Do not cite as evidence. |
| NICE NG226 osteoarthritis (2022) [OPENED] https://www.nice.org.uk/guidance/ng226/chapter/Recommendations | Offer tailored exercise to everyone with osteoarthritis. Say that pain may rise at first. Do not offer TENS, ultrasound, acupuncture. | Guideline. |

### 3i. Pain during rehab exercise

| Source | What it says | Strength |
|---|---|---|
| Smith 2017, Br J Sports Med 51:1679. PMID 28596288 [A] | Painful exercise gave a small short-term benefit over pain-free (effect −0.27); no difference later. "Pain during therapeutic exercise … need not be a barrier." | Moderate quality. |
| Tran 2025, JOSPT. PMID 40699606 [A] | 18 studies. No difference between painful and non-painful exercise; all trials at high risk of bias; certainty very low to low. | Low certainty. |

### 3j. Sleep and athletes

| Source | What it says | Strength |
|---|---|---|
| Walsh 2021, Br J Sports Med. PMID 33144349 [A] | Athletes often sleep under 7 hours and poorly. A night without sleep hurts performance; 1–3 short nights, unclear. Individualise; educate and screen. Napping and sleep extension need more research. | Expert consensus over a narrative review. |
| Watson 2015. PMID 26039963 (already cited in the app's sleep roadmap) | Adults: 7 or more hours. | Consensus. |
| Mah 2011. PMID 21731144 [R] | Sleep extension in college basketball players. | One small study. Do not build a rule on it. |
| Bonnar 2018. PMID 29352373 [R]; Lastella 2021 (naps). PMID 34194254 [R]; Vitale 2019. PMID 31288293 [R]; Charest 2022. PMID 35659079 [R] | Reviews of sleep interventions, naps and hygiene. | Not read. |
| Driller 2018, Athlete Sleep Behavior Questionnaire. PMID 29796200 [R]; Arabic version validated, Trabelsi 2024. PMID 38710132 [R] | A sleep-habits questionnaire for athletes, with an Arabic translation. | Useful for UAE members; not read. |

### 3k. Testing: jumps, sprints, change of direction, asymmetry

| Source | What it says | Strength |
|---|---|---|
| Hopkins 2000. PMID 10907753 (already cited in the app) | A change must exceed the test's noise to count. | Method paper. |
| Claudino 2017. PMID 27663764 [A] | 151 studies. The **average** jump height of a set is more sensitive to fatigue and adaptation than the best jump. | Meta-analysis. |
| Nimphius 2016. PMID 26982972 [A] | 5-0-5 time mostly reflects straight-line speed. The change-of-direction deficit (5-0-5 time minus 10 m sprint time) isolates turning ability; 5 of 17 athletes were classified differently. | One study, 17 athletes. |
| Bishop 2018. PMID 28767317 [A] | Asymmetry's link to performance is inconsistent; all evidence is associative; no trials. | Systematic review. **There is no evidence-based asymmetry threshold.** |
| Barber 2016. PMID 26309330 [R] | Reliability of the 5-0-5 in netball players. | One study. |
| Padua 2009, LESS. PMID 19726623 [R] | The Landing Error Scoring System, scored by a trained rater from video. | Validation study. |
| Krosshaug 2016. PMID 26867936 [A]; Moran 2017. PMID 28360142 [A]; Bahr 2016. PMID 27095747 [A] | Screening tests show associations but cannot predict an individual's injury. "To date, there is no intervention study providing support for screening for injury risk." | Strong. |

### 3l. Velocity-based training

| Source | What it says | Strength |
|---|---|---|
| González-Badillo 2010. PMID 20180176 [R] | Bar speed tracks relative load. | Foundational; not read. |
| Liao 2021, PLoS One. PMID 34793506 [A] | 6 studies, 124 people. Velocity-based and percentage-based training gave the same gains in strength, jump, sprint and change of direction. | Low to moderate; small. **Velocity is a convenience, not an advantage.** |
| Pareja-Blanco 2017. PMID 27038416 [R] | Velocity-loss thresholds within a set. | One RCT; not read. |
| Balsalobre-Fernández 2018. PMID 28097928 [A] | A phone app, with frames picked by hand, measured bench-press mean velocity close to a linear transducer (r=0.94). Estimated 1RM was off by 5.5 ± 9.6 kg. | One study, one lift. |
| Pérez-Castilla 2019. PMID 31034462 [R]; Banyard 2017. PMID 27669192 [R] | Seven velocity devices compared; load-velocity prediction of squat 1RM. | Not read. |

### 3m. Phone-camera and markerless motion capture

| Source | What it says | Strength |
|---|---|---|
| Balsalobre-Fernández 2015. PMID 25555023 [A] | My Jump on an iPhone 5s against a force platform, 20 men, 100 jumps. ICC 0.997; the app read 1.1 ± 0.5 cm different. Both used flight time. | One study. |
| Gençoğlu 2023, Sci Rep. PMID 37978338 [A] | Meta-analysis of 21 My Jump studies: valid and reliable. The authors' own caveat: results "are specific to flight-time-based measures" and still need checking against take-off velocity methods. | Meta-analysis, with a stated limit. |
| Haynes 2019. PMID 29589412 [A] | My Jump 2 for drop jumps and RSI, 14 men, against a force plate: ICC 0.92–0.99 for contact time and RSI. | One small study. |
| Gallardo-Fuentes 2016. PMID 27328276 [R]; Romero-Franco 2017 (sprint app). PMID 27806673 [R] | My Jump in athletes; phone sprint timing against reference methods. | Not read. |
| Uhlrich 2023, OpenCap. PMID 37856442 [A] | Open-source 3D kinematics and dynamics from **two or more** phones, processed in the cloud. | The founding paper. |
| Turner 2024. PMID 38905926 [A] | OpenCap against a 10-camera lab in ACL patients, 437 trials. Sagittal knee and hip agreement very high (CMC >0.94). Frontal 0.47–0.78; transverse 0.51–0.60. Mean error about 4°. | Good independent validation. |
| Lima 2024. PMID 39444219 [A] | OpenCap in squat, hop, jump, cut. Squat error averaged 7.0° (range 2.9°–13.6°). "Validity and reliability are joint and task specific." | Independent validation. |
| Turner 2026. PMID 41138605 [A] | OpenCap jump-landing: minimal detectable change 1.89°–11.62° depending on joint. | Reliability study. |
| Zhang 2026 scoping review. PMID 42597547 [A] | 51 OpenCap studies. Best in the sagittal plane, lower limb, healthy people, squatting and walking. Worse for upper limb, patients and jumping. | Scoping review. |
| Wade 2022, PeerJ. PMID 35237469 [A] | Markerless timing and distances match marker systems; joint centres and angles are "not yet sufficiently accurate for clinical applications". | Review (pre-OpenCap). |
| Stenum 2021. PMID 33891585 [A] | Single-camera OpenPose gait, side view: mean angle error 4.0° hip, 5.6° knee, 7.4° ankle. | One study, walking only. |
| **Yue 2026, JMIR Rehabil Assist Technol. PMID 42976294 [A]** | Single-camera MediaPipe knee angle. 15.7% of recordings failed quality. Squat ICC 0.77 with a quality gate; 0.43 without, error 25°. Static error 15.5°. Single-leg stance ICC 0.14. Does "not support replacement of clinical goniometry, precise longitudinal decision-making … or generalization to clinical populations or other smartphones". | The closest published test of what a single-phone app does. Small sample. |
| Keogh 2019, PLoS One. PMID 31067247 [A] | Phone **inclinometer** apps (the phone held on the limb, not the camera) are reliable enough to replace a goniometer for most joints; weaker for absolute error and spinal rotation. | Systematic review. A different method from camera pose estimation. |
| Kanko 2021 (Theia3D). PMID 34380101 [R]; Varcin 2026 review. PMID 41518893 [R] | Commercial multi-camera markerless system. | Not read; multi-camera only. |

### 3n. Digital rehabilitation by app

| Source | What it says | Strength |
|---|---|---|
| Thompson 2023, J Physiother. PMID 36528508 [A] | Apps supporting exercise for musculoskeletal pain "may help" pain and function; other outcomes unclear. | Systematic review; cautious. |
| Cui 2023, NPJ Digit Med. PMID 37420107 [A] | RCT, 140 people with chronic low back pain. A digital programme (with a clinician behind it) matched in-person physiotherapy; fewer dropped out (15.7% against 34.3%). | One RCT, company-linked. |
| Shebib 2019. PMID 31304351 [R]; Toelle 2019. PMID 31304380 [R]; Pak 2023 (shoulder). PMID 37490337 [R] | Other digital programme RCTs. | Company-linked; not read. |
| Cottrell 2017. PMID 27141087 [A] | Real-time tele-rehab is comparable to face-to-face for function. | Meta-analysis. |
| Jordan 2010, Cochrane. PMID 20091582 [R] | Interventions to improve exercise adherence in chronic musculoskeletal pain. | Not read. |
| NICE HTG712 (formerly HTE16), updated 23 October 2026 [OPENED] https://www.nice.org.uk/guidance/htg712 | Four back-pain apps may be used in the NHS while evidence is gathered (getUBetter, Hinge Health, Pathway through Pain, SelfBack). Five are research-only. NICE asks for: Musculoskeletal Health Questionnaire, EQ-5D-5L, adherence at 30 days and 6–12 months, adverse events, healthcare use. | Early value assessment. **A ready-made outcome set.** |

Note that every digital programme with trial evidence had a clinician behind it. None was an algorithm alone.

---

## 4. Standard textbooks (current editions, checked on publisher pages today)

| Book | Edition | Source |
|---|---|---|
| NSCA, *Essentials of Strength Training and Conditioning* (Haff and Triplett, eds), Human Kinetics | **5th, March 2026 (new)** | [OPENED] https://www.human-kinetics.co.uk/9781718216273/essentials-of-strength-training-and-conditioning/ |
| *ACSM's Guidelines for Exercise Testing and Prescription*, Wolters Kluwer | 12th, 2025 | [OPENED] shop.lww.com |
| Zatsiorsky, Kraemer, Fry, *Science and Practice of Strength Training*, Human Kinetics | 3rd, 2020 | [OPENED] human-kinetics.co.uk |
| Bompa and Buzzichelli, *Periodization*, Human Kinetics | 6th, 2018 | [OPENED] |
| *Brukner & Khan's Clinical Sports Medicine*, McGraw Hill | 6th: *Foundations of Clinical Practice* and *Managing Injuries* (2025–26) | [OPENED] mheducation.com |
| McArdle, Katch, Katch, *Exercise Physiology*, Wolters Kluwer | 9th, 2023 | [OPENED] |
| Kenney, Wilmore, Costill, *Physiology of Sport and Exercise*, Human Kinetics | 9th, 2024 | [OPENED] |
| Manske and Magee, *Magee's Orthopedic Physical Assessment*, Elsevier | 8th, 2026 | [OPENED] |
| Kisner, Borstad, Colby, *Therapeutic Exercise*, F.A. Davis | 8th, 2023 | [OPENED] |
| Joyce and Lewindon, *High-Performance Training for Sports*, Human Kinetics | 2nd, 2021 | [OPENED] |
| Joyce and Lewindon, *Sports Injury Prevention and Rehabilitation*, Routledge | 1st, 2016 | [OPENED] |
| McGuigan, *Monitoring Training and Performance in Athletes*, Human Kinetics | 1st, 2017 | [OPENED] |
| Comfort and Jones, *Performance Assessment in Strength and Conditioning*, Routledge | 2nd, 2026 | [OPENED] https://www.routledge.com/9781032831480 |
| Lloyd and Oliver, *Strength and Conditioning for Young Athletes*, Routledge | 3rd, 2026 | [OPENED] |
| BASES, *Sport and Exercise Physiology Testing Guidelines* (2 vols), Routledge | 2nd, 2022 | [OPENED] |
| Thomas, Zeni, Winter, *Winter's Biomechanics and Motor Control of Human Movement*, Wiley | 5th, 2022 | [OPENED] |
| Robertson and others, *Research Methods in Biomechanics*, Human Kinetics | 2nd, 2013 | [OPENED] |

---

## 5. What this means for the app

Where this report says "the app does X", that comes from today's roadmap files (`docs/roadmap/strength.md`, `perflab.md`, `rehab.md`, `sleep.md`), not from reading the code. Check each against the code audit.

### 5a. Rules the evidence supports

**Strength plan**

| Rule | Basis |
|---|---|
| Every major muscle group trained at least twice a week. | ACSM 2026 [A]; WHO; UK CMO |
| Strength goal: main lifts at about 80% 1RM or heavier, 2–3 sets, full range, done first in the session. | ACSM 2026 [A]; Currier 2023 [A] |
| Size goal: at least 10 sets a week per muscle, any load taken reasonably close to failure. Count sets where the muscle only assists as part-sets. | ACSM 2026 [A]; Pelland 2026 [A] |
| Power goal: 30–70% 1RM, low reps, moved as fast as possible. | ACSM 2026 [A] |
| Do not require failure. Stopping a rep or two short is as good for strength. | Refalo 2023 [A]; Robinson 2024 [A]; ACSM 2026 [A] |
| A "busy week" floor: one hard set of 6–12 per lift, twice a week, still makes progress. Label it as less than ideal. | Androulakis-Korakakis 2020 [A] (trained men only) |
| Added volume has diminishing returns, sooner for strength than size. Do not push weekly sets up without limit. | Pelland 2026 [A] |
| When both goals matter, keep hard cardio and power work at least 3 hours apart, or on different days. For strength and size alone, no separation is needed. | Schumann 2022 [A] |
| Deloads are allowed but their timing is the coach's judgement. Label [J]. | Bell 2023 [A]: consensus only |
| Add strength work to every sport plan as injury prevention; add Nordic hamstring work for running and field sports. | Lauersen 2018 [A]; van Dyk 2019 [A] |
| Under-18s: 3 strengthening sessions a week is the WHO floor. Supervision and technique rules come from Lloyd 2014, to be read in full before quoting. | WHO [OPENED]; Lloyd 2014 [A, scope] |
| Over-65s: 2 or more strength days, plus balance on 3 days if mobility is poor. | WHO [OPENED] |
| Members on GLP-1 weight-loss drugs: flag strength training as a priority. | UK CMO 2026 [OPENED] |

**Load and readiness**

| Rule | Basis |
|---|---|
| Track load as session-RPE × minutes and show week totals and week-on-week change. | Foster 2001 [R]; IOC 2016 [A] |
| Count life load too: travel, poor sleep, stress, fixture congestion. | IOC 2016 [A] |
| Keep the daily self-report; it is at least as good as the gadgets. | Saw 2016 [R, title] |
| Do **not** compute or display an acute:chronic ratio as a risk number. | Impellizzeri 2020 [A]; Wang 2020 [A] |
| One bad night should prompt, not force, a lighter session. Repeated short sleep is the signal. | Walsh 2021 [A] |
| HRV may guide endurance sessions; say plainly it has not been shown to improve performance. | Düking 2021 [A] |

**Testing (Performance Lab)**

| Rule | Basis |
|---|---|
| Report the **average** of the day's jumps for tracking fatigue and progress; keep "best" as the personal record. The roadmap says the app uses best-of-day. | Claudino 2017 [A] |
| Keep the rule "a change inside the noise is not yet a change". It is correct. | Hopkins 2000 |
| Show the 5-0-5 result as a change-of-direction deficit (5-0-5 time minus 10 m time) as well as raw time. Needs both tests on the same day. | Nimphius 2016 [A] |
| Left-right gap: show the number, compare with the person's own history, and say that a gap may be within noise. The roadmap says a gap over 15% "leads the limiter". **There is no evidence-based cut-off**; mark 15% as [J]. | Bishop 2018 [A] |
| Movement screens: present findings as coaching points. Never "risk", "predicts", "prone to". | Krosshaug 2016; Moran 2017; Bahr 2016 [A] |
| Offer bar-speed tracking as optional feedback only. It gives the same results as percentage-based loading. | Liao 2021 [A] |

**Rehab**

| Rule | Basis |
|---|---|
| Build every programme around graded exercise and education; that is what every guideline agrees on. | Lin 2020 [A]; NICE NG59, NG226; WHO 2023 |
| Use Lin's eleven recommendations as a checklist for each programme (red-flag screen, psychosocial questions, progress monitoring, keep people at work and active). | Lin 2020 [A] |
| Some pain during exercise is acceptable; a stop rule on sharp rise and next-morning carry-over is sensible. Exact numbers are [J] pending physio sign-off. | Smith 2017; Tran 2025; Silbernagel 2007 [A] |
| Tell people with osteoarthritis that pain may rise at first and that sticking with it pays. | NICE NG226 [OPENED] |
| ACL: no return to pivoting sport before 9 months; strength and hop symmetry are necessary but not sufficient; compare with pre-injury numbers where they exist. Final decision belongs to the treating clinician. | Grindem 2016; Wellsandt 2017; Aspetar 2023 [A] |
| Ankle sprain return: check the five PAASS areas (pain, impairments, confidence, balance, sport tasks). | Smith 2021 [A] |
| Adopt NICE's outcome set so the data can later support a claim: MSK-HQ, EQ-5D-5L, adherence at 30 days and 6–12 months, adverse events. | NICE HTG712 [OPENED] |
| Update citations to current versions: Achilles guideline 2024 (not 2018); rotator cuff guideline 2025; ACL prevention guideline 2023; ACSM 2026 (not 2009); NG59 as updated July 2026. | PubMed records above |
| Remove any line that cites NICE NG59 in support of CBT-style or combined physical-psychological programmes for back pain. NICE withdrew those in July 2026. (WHO 2023 still allows CBT.) | NICE NG59 update [OPENED] |

### 5b. Phone-camera measurement: what has and has not been validated

| Measurement | Published validation | Does it cover what the app does? |
|---|---|---|
| **Jump height from flight time**, high-speed video (120–240 frames a second), take-off and landing frames picked by a person | Yes, strong: My Jump meta-analysis of 21 studies [A] | **Partly.** The method is the same family. The app's own frame detection, phones and frame rates are untested. Flight time also inflates height if the athlete lands with bent knees; My Jump's authors note the method still needs checking against take-off velocity. |
| **Reactive strength index and contact time** from video | One small study, 14 men [A] | Partly, and thinly. Contact times are short, so frame rate matters more. |
| **Sprint time** from phone video | One study (not read) [R] | Unknown. |
| **5-0-5 time** from phone video | None found | **No.** |
| **Barbell mean velocity** from phone video, frames picked by hand | One study, bench press only [A] | Not for automatic tracking, and not for other lifts. |
| **3D joint angles from two or more phones** (OpenCap) | Yes, several independent studies [A]. Sagittal knee and hip good (about 3–7°); frontal and rotational poor; minimal detectable change up to about 12°. | Only for the app's two-phone mode, and only if it uses OpenCap's pipeline. The app's own two-phone method is not OpenCap. |
| **Joint angles from one phone** (MediaPipe or similar) | Weak. Walking, side view: 4–7° [A]. Knee in squat: fair only after discarding 16% of recordings; 15–25° errors otherwise; single-leg stance unreliable [A]. | **This is what the app mostly does. It is not validated for clinical decisions.** |
| **Knee valgus / frontal-plane angles** from one camera | Poor even with two-phone 3D (CMC 0.47–0.78) [A] | **No.** Treat as a visual coaching cue only. |
| **Range of motion with the phone held on the limb** (inclinometer) | Yes, systematic review of 25 studies [A] | Only if the app offers this mode. It is better supported than the camera for range. |
| **Force, power, rate of force development** | A camera cannot measure force. | No. Formula estimates only; the roadmap already says this. |
| **Injury risk from any camera screen** | Shown not to work even with laboratory 3D [A] | **No, and it never will from this method.** |

Plain arithmetic, not a citation: at 30 frames a second each frame is 33 ms. On a 0.5 s flight (about 31 cm), one frame of error at take-off or landing moves the height by about 4 cm. At 240 frames a second the same error is about 0.5 cm. This is why the app's frame-rate limit beside each result is the right design, and why 30 fps jump numbers should not be compared across sessions.

**What the app must do before any accuracy statement:** run its own concurrent validity study (its build, the phones its members use, against a force plate or jump mat and a goniometer or lab system), report mean difference with limits of agreement and the minimal detectable change, and repeat it when the pose model changes. The roadmap already lists this as not yet run.

### 5c. What a rehab app must NOT claim

These are either unsupported by evidence, or diagnostic or treatment claims under the FDA guidance opened today and the DHA advertising standard. All apply to in-app text as well as marketing.

1. **No diagnosis from the camera or a questionnaire.** Not "you have patellar tendinopathy", not "your scan shows knee valgus collapse". The app can say "you told us your physio diagnosed…" or "this programme is for people told they have…". *Diagnostic claim.*
2. **No "treats", "heals", "cures", "fixes", "restores", "prevents re-injury".** FDA names "restore a structure or function impaired due to a disease or condition" as outside wellness. *Treatment claim.*
3. **No injury prediction or injury-risk score** from movement screens, asymmetry, workload ratio, sleep or readiness. *Unsupported and diagnostic.*
4. **No "cleared to return to sport" or "ready to play".** The app can show which self-checks are met and say the decision is the clinician's. *Clinical decision.*
5. **No "clinical grade", "medical grade", "lab accurate", "as accurate as a goniometer/force plate", "validated"** for the camera. FDA's 2026 wellness guidance specifically excludes accuracy-equivalence claims; the evidence does not support them either.
6. **No promised outcomes or timelines.** Not "back to running in 12 weeks", not "reduce pain by X%". DHA bars guarantees of recovery and exaggerated claims.
7. **No comparison with physiotherapy** ("as good as a physio", "replace your physio"). The trials showing parity all had clinicians in the loop.
8. **No citing a guideline as endorsement.** "Built on the Aspetar guideline" is fair if true; "Aspetar-approved" or naming any researcher or university as backing is not.
9. **No testimonials or before/after without written consent**, and never as typical results (DHA standard; the business rule already says this).
10. **No red-flag reassurance.** A clear red-flag screen must not be worded as "nothing serious". Say "no warning signs were reported; this does not rule out a problem".
11. **Do not present [J] thresholds as evidence.** Pain cut-offs, the 15% asymmetry line, retest windows and phase minimum weeks are judgement until a source is read in full and a physiotherapist signs.

### 5d. Regulatory flags (for the UAE lawyer and any FDA submission)

| Feature (per roadmap) | Why it is flagged |
|---|---|
| Camera-measured range deciding phase progression | A measurement used for a medical purpose. FDA's mobile app guidance regulates software that turns phone sensors into a measuring device for a medical purpose. FDA classes a powered goniometer under 21 CFR 888.1500 (Class I). **Device function.** |
| Camera-guided rehab exercise for a named condition | FDA product code LXJ, "interactive rehabilitation exercise devices", Class II, 510(k) required. Cleared examples found in FDA's database: Reflexion Health VERA (K150462, K182333, K192474), DARI Health (K180880), Jintronix (K143034), Uincare Home (K172882). The most recent LXJ clearance on record is October 2019. No 510(k) was found under the names Sword, Kaia, Kemtai, Exer, Kinetisense, Physimax or OpenCap/Model Health; absence under those names is not proof. |
| Red-flag triage and "see a doctor" | Patient-facing recommendation. FDA's Clinical Decision Support exemption (reissued 29 January 2026) covers only recommendations to a health professional who can review the basis. A consumer app cannot rely on it. |
| Clinician mode (confirm diagnosis, set dose, shared report) | Closer to the exemption if the clinician can see the basis for every recommendation. Still software used in treatment. |
| Performance Lab (jump, sprint, movement checks for fitness) | Can sit under general wellness **if** it carries no injury or disease reference, no diagnostic threshold, no treatment guidance and no clinical-grade claim (FDA, 6 January 2026). Injury-risk wording would move it across the line. |
| Motivating home exercise by video | FDA lists "software functions that use video and video games to motivate patients to do their physical therapy exercises at home" under enforcement discretion. The exercise library and reminders are the low-risk part. |
| Dubai delivery | DHA Telehealth Standards v4 (effective 26 November 2025) apply to licensed facilities and professionals; remote clinical rehab for Dubai users needs a DHA-licensed facility behind it. DHA's social media advertising standard requires the licence number, Medical Director approval of content, and bars exaggerated claims. |
| UAE device registration | **Not verified.** No Emirates Drug Establishment or MOHAP device page could be opened today. Third-party sites say registration moved to EDE on 29 December 2025 under Federal Decree-Law 38 of 2024. No official UAE guidance on software as a medical device was found. This stays with the lawyer (D-013). |

Sources: FDA General Wellness https://www.fda.gov/regulatory-information/search-fda-guidance-documents/general-wellness-policy-low-risk-devices ; Device Software Functions https://www.fda.gov/regulatory-information/search-fda-guidance-documents/policy-device-software-functions-and-mobile-medical-applications ; Clinical Decision Support https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software ; openFDA https://api.fda.gov/device/510k.json?search=product_code:LXJ ; DHA telehealth https://dha.gov.ae/uploads/012023/Standards%20for%20Telehealth%20Services2023158613.pdf ; DHA advertising https://www.dha.gov.ae/uploads/042022/Standards%20for%20Medical%20Advertisement%20Content%20in%20Social%20Media2022433965.pdf (all [OPENED] by the helper agent; FDA pages were read with a browser-style request because the normal fetch was refused).

The practical reading: the strength, testing and sleep areas can stay on the wellness side with careful wording. The rehab area, as described in the roadmap, is on the device side in the US, and very likely in the UAE. That matches the owner's stated plan to build it to device standard.

---

## 6. Where the evidence is weak or contested

- **Exact hypertrophy volume.** "10 sets a week" is a reasonable floor, not a proven optimum; the dose-response is graded and the banded analysis was only a trend (Schoenfeld 2017). Upper limits are unknown.
- **Proximity to failure.** Small, uncertain benefit for size; none for strength. Authors call their own analysis exploratory.
- **Periodisation and deloads.** The 2026 ACSM stand found periodisation did not consistently change outcomes. Deload timing is expert opinion.
- **Load and injury.** That sudden load spikes matter is widely accepted; how to measure "too much" is not. ACWR is discredited as a decision tool. No replacement metric has been validated.
- **Screening and asymmetry.** Associations exist; prediction does not. No agreed asymmetry threshold; asymmetry scores are themselves noisy.
- **Return-to-sport criteria.** Even the Aspetar guideline says there is no evidence for which criteria to use. Passing a battery lowered graft rupture but raised injury to the other knee in pooled data.
- **Rehab dose.** Guidelines agree on exercise but not on sets, reps, load or pain limits. Most programme details in any rehab app are clinical judgement.
- **Exercise for chronic low back pain.** Helps, modestly. Effects on function are small. Do not oversell.
- **Tendon models.** The continuum model is a useful clinical story, not a tested pathway. Staging a tendon from symptoms in an app is not supported.
- **Sleep and performance.** Good evidence that athletes sleep poorly; weak evidence on how much a few short nights cost; sleep-extension evidence is from small studies.
- **HRV-guided training.** Small and non-significant performance effects.
- **Velocity-based training.** No advantage over percentages in the pooled data.
- **Single-phone pose estimation.** A fast-moving field with few independent validations, mostly in healthy young adults, loose clothing and skin tone rarely reported, and results that change with each model version. Evidence in patients is thinner still.
- **Digital rehab trials.** Mostly company-funded, short, with clinicians in the loop. They do not show that an unsupervised algorithm works.
- **Youth and older-adult detail.** The position statements were confirmed but not read in full here; do not lift numbers from this report for those groups.
- **Members in Pakistan and the UAE.** Almost all validation samples are from Europe, North America and Australia. Heat, Ramadan training times and clothing (looser garments defeat pose estimation) are not covered by the cited studies. The Arabic sleep questionnaire validation (Trabelsi 2024) is one of the few region-specific tools found.

---

## 7. What could not be verified

- **Full texts.** No paper was read in full. Everything marked [R] was confirmed to exist with the right title, journal and year, and nothing more.
- **Numbers inside guidelines** (Aspetar criteria, JOSPT recommendation grades, youth and older-adult prescriptions, Silbernagel's pain limits, IOC load recommendations): not extracted; abstracts do not carry them.
- **Not found on PubMed in this session, so left out:** a velocity-based training review by Weakley; a systematic review of 2D video knee valgus validity; a meta-analysis of app-based exercise for low back pain; a 5-0-5 reliability meta-analysis; any validation of phone-video 5-0-5 timing.
- **QS 2026 official table** (site blocked): ranks 4, 5, 6, 8, 10 rest on an aggregator.
- **Blocked sites, facts from search summaries only:** Bedfordshire ISPAR, LASEM's own page, Edith Cowan, Deakin, Johns Hopkins, the IOC's own research-centre page, NSCA and ACSM position-stand index pages, BASES expert statements list.
- **Roles from snippets or third-party pages:** Haff, Stone, Helms, Halson, Walsh, Grindem, Delahunt, Ardern, Cools, Malliaras, O'Sullivan, Faigenbaum, Verhagen. Gabbett's university posts and González-Badillo's status are unverified. Zourdos's current role was not checked.
- **UAE device regulation:** no official Emirates Drug Establishment or MOHAP page opened. The reading of FDA's database field as "510(k)-exempt" for goniometers should be confirmed on FDA's classification page.
- **The app itself.** I did not read the code. Statements about what the app does come from today's roadmap files.
- **Textbook copyright years** for Human Kinetics titles (publication month only was shown).
