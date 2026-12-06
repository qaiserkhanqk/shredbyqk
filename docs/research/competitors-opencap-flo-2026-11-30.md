# OpenCap and Flo: competitor research (accessed 2026-11-30)

Research agent report, saved by Claude. Public web sources only. Nobody installed or used either app for this.

**Source limits.** opencap.ai, its terms page, the PMC copy of the paper and flo.health/flo-premium would not open
(empty or "checking your browser"). Points resting on search-engine summaries are marked "(summary)".

## 1. OpenCap

**What it is.** Free, research-origin system (Stanford; now also the Utah lab) that turns phone video into OpenSim
joint angles and kinetics. Aimed at researchers and clinicians, not consumers.
https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1011462

**Original two-phone session (paper).** 2+ iOS devices on tripods plus a device running the web app; a printed A4
checkerboard calibrates camera positions; about 5 minutes setup per person. Cloud processing: kinematics about
2 minutes per squat, kinetics about 35 minutes. Outputs: 3D joint angles, pelvis translation, ground reaction forces,
joint moments, muscle activations, joint loads (e.g. medial knee contact force).

**Published accuracy (10 healthy people, lab).** Joint angles MAE 4.5° (range 1.7–10.3°); pelvis 12.3 mm; markers
32 mm; ground reaction force 6.2% bodyweight (vertical 11.4%); joint moments 1.2% bodyweight × height. Without the
marker-augmentation model, largest errors were lumbar extension, pelvic tilt and hip flexion (12.1–39.2°). Toes not
estimated.

**OpenCap Monocular (one phone).** Beta released 6 April 2026 by the University of Utah lab: one iPhone, no laptop,
no calibration board, capture under 2 minutes. https://mobl.mech.utah.edu/opencap-monocular-released/
Preprint (not peer reviewed): Gilon, Miller, Uhlrich, arXiv 2603.24733, 25 March 2026. WHAM pose model + optimisation.
4.8° rotational error, 3.4 cm pelvis error vs marker mocap. Validated only for walking, squatting and sit-to-stand;
not jumping, treadmill walking or small children. Kinematics free on the OpenCap cloud.

**Sign-up and cost.** Free for research and education; the academic cloud version "will remain freely available to
the academic research community for the foreseeable future" (paper). Founders started a company, Model Health, for
commercial use by coaches and clinicians.
https://engineering.stanford.edu/news/opencap-sophisticated-human-biomechanics-smartphone-video
Commercial price, account questions at sign-up: **not found in public sources.** iOS app free:
https://apps.apple.com/ca/app/opencap/id1630513242

**Privacy.** Video is uploaded: stored encrypted on Amazon S3 with a backup region, possibly copied to Stanford
computers for development (summary). Study accounts must get participant consent. A forum reply said it met US law
but not yet GDPR (undated): https://simtk.org/plugins/phpBB/viewtopic.php?p=43969

**Limits (paper).** Healthy people imitating pathology, not patients; repeatability not measured; may not generalise
beyond trained activities; clothing contrast, camera placement and distance affect results; accuracy needed for
clinical decisions "largely unknown".

**For Shred.** Realistic to copy: one-phone capture under 2 minutes, guided camera placement and clothing advice, a
short list of checked movements, an on-device skeleton with joint angles. Do not claim: kinetics, muscle forces,
joint loading (MediaPipe cannot produce them), "motion-capture accuracy", or OpenCap's numbers as ours.
"Video never leaves the phone" is a real difference from OpenCap's cloud upload.

## 2. Flo (sign-up, check-ins, price only)

**Onboarding.** Exact order and number of screens: **not found in public sources**. Questions can be skipped
(https://www.healthline.com/health/flo-period-tracker). Reviewers describe a long onboarding that ends in a paywall
(anecdotal, Trustpilot). Web plans are shown during onboarding
(https://help.flo.health/hc/en-us/articles/4411278780564-What-is-the-price-for-a-Flo-subscription).
Needs someone to install it and screenshot the flow.

**Trial and price.** One-time trial that auto-renews; length not stated officially (one 2026 guide: 3 or 7 days,
unverified). US App Store in-app purchases $1.99–$59.99 (https://apps.apple.com/us/app/id1038369065); Healthline:
$39.99 a year or $11.49 a month. Official current price not verified.

**Free vs Premium.** Free: cycle tracking, period and ovulation predictions, 70+ symptoms and moods. Premium: daily
tailored insights, expert videos, Symptom Checker (not in UK/EU), fertility insights, Secret Chats; pregnancy is a
separate plan. Health Assistant possibly Premium (summary, unverified).

**Daily check-in.** No feature called that. Closest: Premium daily insights; "Flori" wellbeing snapshot (new members);
the Health Assistant.

**Anonymous Mode.** New account with no name, email or identifiers, essential data only, free; no recovery if the
phone is lost. https://flo.health/privacy-portal/anonymous-mode-faq

**For Shred.** Keep cycle logging and predictions free and on the phone. Don't copy trial-to-auto-renew (reviewers
complain about surprise charges). No symptom-checker claims without compliance review.

## What would change this
1. OpenCap's commercial terms (Model Health) are unknown.
2. Monocular is a beta preprint: quote with date and "beta".
3. Flo's onboarding steps and price are unverified until someone installs it.
