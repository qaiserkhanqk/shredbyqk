# Biomechanics resources for Shred (SimTK review, 11 December 2026)

QK sent a set of SimTK (simtk.org, Stanford) projects, then asked for a wider search of the site for anything useful
to Shred's camera, sport and rehab work. This file keeps the useful ones and the reason for each verdict, so nobody
has to look again.

**Rule of thumb from the search:** most SimTK projects need lab kit (marker motion capture, force plates, EMG). Only
projects with **phone video** can test the Shred camera. Lab-only data is still useful for **normal ranges** and for
the **science behind coaching text**.

Licences: "checked" means read on the official page on 11 Dec 2026. Anything else must be read before download.
Commercial use matters because Shred is a paid app.

## 1. In use or in progress

| Project | Link | What it gives Shred | Licence | Status |
|---|---|---|---|---|
| OpenCap lab validation data (with videos) | https://simtk.org/frs/?group_id=2385 | 10 adults, squats, drop jumps, sit-to-stand, 5 iPhone views + marker mocap + force plates. The only permissive set that can test the camera against true angles. | Apache 2.0 (checked) | Downloading to ~/Downloads (19.1 GB), started 11 Dec |
| AddBiomechanics | https://simtk.org/projects/addbiomechanics/ | About 1,000 people's lab data (running, jumps, squats). Normal ranges to check Shred's coaching limits. No video. | CC BY 4.0 | Helper pulling a subset, branch `claude/fx-norms` |
| OpenSim | https://simtk.org/projects/opensim | The engine the Deep analysis server runs (scaling + inverse kinematics). | Apache 2.0 (checked) | In use on the server |
| Full Body Model (Rajagopal 2016) | https://simtk.org/projects/full_body | Parent of LaiUhlrich2022, the model the server uses (via opencap-core, Apache 2.0). The SimTK copy itself sits behind a login-only "MIT Use Agreement", so it is deliberately not used. | see server/body3d/LICENCES.md | In use (as LaiUhlrich2022) |
| opencap-processing | https://github.com/opencap-org/opencap-processing | Post-processing and dynamics code for OpenCap data. | Apache 2.0 (checked via GitHub) | Available if needed |

## 2. Worth having next

| Project | Link | Why | Licence / access | Next step |
|---|---|---|---|---|
| OpenCap Kinematics for ACL Injury-Related Motions In and Out of the Lab | https://simtk.org/projects/acl_val_opencap | 26 female athletes (15–16 yrs): single-leg squat, single and double drop jumps, 90° drop cut and run cut. OpenCap vs mocap, plus the kAIR "ACL injury resilience" score. In-lab OpenCap vs mocap kAIR r = 0.84, ICC 0.83. Out of lab vs in lab only r = 0.45. Directly relevant to knee cave, landings and the Athlete Combine. | No public download yet ("no publicly available downloads", checked 11 Dec). Licence unknown. | Watch the project. Read the paper for its screening-task list and risk factors. Ask the authors (Swaminathan, Seagers, Kolesar) for data access if needed. |
| IMU and Smartphone Camera Fusion for Kinetic Outcomes | https://simtk.org/projects/imukinetics | Deep-learning models that estimate knee loading moments (KAM, KFM) from a phone camera, IMUs or both. 17 people, walking. Fits the rehab "phone-on-limb" sensor idea. | Custom "Data" licence on SimTK, not read yet. Code repo licence not confirmed. | Read the licence first. Medical-device standard applies to any knee-load output. Physio sign-off needed. |
| Lumbopelvic Rhythm and Hip-Spine Load via Markerless Motion Capture | https://simtk.org/projects/hss-lpr | Single-phone MediaPipe/BlazePose + OpenSim pipeline checked against VICON for trunk bending (n = 10). Close to how Shred's camera works. Relevant to hinge/RDL form and low-back rehab. | Not read yet | Read the method and results. Possible future back-hinge check. |
| Muscle function of overground running across speeds | https://simtk.org/projects/runningspeeds | 9 people from slow running to full sprint. Below about 7 m/s, speed comes from calves and longer stride. Above it, from hip muscles (iliopsoas, glutes, hamstrings) and faster stride. | Not read yet | Cite in sprint coaching text (cite only). |
| Predictive Sprinting (Yang, Lin & Pandy 2026) | https://simtk.org/projects/predict_sprint | Simulation: top speed rose most with stronger hip flexors and hip adductors. | Per-file licence, not read | Cite in sprint programming (hip flexor and adductor strength). Treat as simulation evidence, not proof. |

## 3. Cite only (science for coaching text, no download)

- **Muscle-actuated Simulation of Human Running**, https://simtk.org/projects/runningsim
  - Quads brake and support early in stance; calves drive late-stance push-off.
  - Arms add under 1% of the push and mainly balance.
- **Dataset of Biomechanics following Distance Running**, https://simtk.org/projects/longdistrun
  - Pre- vs post-5 km changes in hip, knee and ankle angles, moments and contact forces.
  - C3D and .mat data are available if a fatigue feature is built.
  - Licence is per file; read it before use.

## 4. Later (only if a feature needs it)

- **Full Body Model for Deep Squatting** (Catelli 2019), https://simtk.org/projects/high-hip-flex
  - Muscle paths stay valid to 138° hip and 145° knee flexion.
  - Only matters if the server ever estimates muscle forces in deep squats.
  - Custom "Full-body Squat Model" licence.
- **Full-body model for cutting motions**, https://simtk.org/projects/sports_model
  - Better trunk, neck and shoulder tracking in sport cutting.
  - For the Athlete Combine if trunk tracking proves weak.
- **Knee Varus/Valgus Malalignment Tool**, https://simtk.org/projects/var-val-tool
  - Semi-personalised OpenSim knees with varus/valgus deformity.
  - Only matters for rehab users with known knee alignment problems.
- **Cycling simulations and data** (16 riders), https://simtk.org/projects/cycling_sim
  - Knee load vs cadence and power. Only relevant if bike rehab is added.
- **Sprint start, Arm Action in Sprinting, Sprint Hurdling, Trunk Posture**: small student or thesis projects found in the sprint search. Low priority.

## 5. Not for Shred

| Project | Reason |
|---|---|
| OpenCap Monocular, https://simtk.org/projects/opencap-monoc | One-phone OpenCap. Its code (github.com/utahmobl/opencap-monocular) is **PolyForm Noncommercial 1.0.0** (checked 11 Dec), so it can't be used in a paid app. The server already avoids it. Its preprint (arXiv 2603.24733) is fine to read for ideas. |
| NMSM Pipeline, https://simtk.org/projects/nmsm | MATLAB research toolset; needs mocap, force plates and EMG; predicts treatment outcomes (medical-device territory). |
| CEINMS, https://simtk.org/projects/ceinms | Needs EMG sensors; research tool for muscle and joint-load estimates. |
| C3D Force Analyzer, https://simtk.org/projects/biotoolbox | Force-plate tool; Shred has no force plates. New (March 2026) and little used. If C3D files ever need reading, use ezc3d. |
| Neuromuscular Models Library, https://simtk.org/projects/nmblmodels | Old index page (2016) pointing to OpenSim's model list. |
| OpenSim 3D World Objects (SimGym), https://simtk.org/projects/simgym | Decorative 3D props from 2010. Shred's 3D views are drawn in the app. |
| The Fatigable Runner, https://simtk.org/projects/fatigablerunner | Small student project with preliminary data. |
| ACL ligament-strain, finite-element and knee-contact models | Ligament and cartilage simulations need MRI and lab data. Outside a phone app. |

## How the search was done

SimTK project search on 11 Dec 2026, first page of results for each term:
- ACL, valgus, squat, jump, sprint, smartphone, video, markerless, IMU, athletes, throwing, running dataset
- "markerless" and "video" returned no projects
- each shortlisted project page was read, and licences were read where SimTK or GitHub showed them

There was no search for cricket, football or squash specifically, and nothing sport-specific beyond sprinting, cutting
and throwing appeared.
