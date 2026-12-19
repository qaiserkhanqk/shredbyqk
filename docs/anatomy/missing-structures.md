# Missing anatomical structures and what it would take to add them (18 Dec 2026)

Laboratory brief §6. What the app can show today is in `js/asset-registry.js`. Below are the structures the brief lists that
have no reviewed, licence-verified model in the app, and what acquiring each would need. Nothing here is relabelled from
simpler geometry.

| Structure | Today | Acquisition requirement | Candidate source (licence) | Status |
|---|---|---|---|---|
| External body surface (skin envelope) | Only the Atlas schematic body (rights review open) | A neutral, inclusive surface mesh with several body shapes and skin tones; rigged to the skeleton's 17 segments | MakeHuman / MPFB base mesh (CC0), as already used by the MyoSuite atlas | Externally blocked: not downloaded; needs QK's go-ahead and a fit to the skeleton |
| Superficial tissue and fat layer | None in 3D | A subcutaneous fat shell derived from the surface mesh; thickness must stay illustrative, never personal | Derived from the surface mesh above | Blocked on the surface mesh |
| Tendons (as separate parts) | Part of BodyParts3D muscle ends only | BodyParts3D is-a tendon parts (e.g. calcaneal, patellar, quadriceps) | BodyParts3D 4.0 is-a set (CC BY 4.0), already downloaded outside the repo | Unfinished: needs conversion with `tools/build-muscles.mjs` and a naming check |
| Ligaments | None in 3D (knee ligaments drawn in 2D, `js/twin/knee.js`) | Cruciate, collateral, patellar ligaments and major spine/shoulder ligaments | BodyParts3D 4.0 (CC BY 4.0) has several ligaments | Unfinished: conversion and physio review |
| Articular cartilage and menisci | Costal cartilage and discs only; menisci drawn in 2D | Knee, hip and shoulder cartilage and the menisci | BodyParts3D 4.0 (CC BY 4.0) where present; otherwise drawn | Unfinished |
| Peripheral nerves | None | Sciatic, femoral, median, ulnar, radial at minimum | BodyParts3D 4.0 part-of set (CC BY 4.0) | Unfinished: conversion |
| Central nervous system (spinal cord) | None (brain only in the Atlas, rights review open) | Spinal cord and roots | BodyParts3D 4.0 (CC BY 4.0) | Unfinished |
| Circulation beyond the heart | Heart and great vessels only; Atlas schematic vessels | Main arteries and veins of the limbs and trunk | BodyParts3D 4.0 (CC BY 4.0) | Unfinished |
| Brain regions with a confirmed licence | Atlas fsaverage5 cortex and ENIGMA deep structures, rights not confirmed | A cortical surface whose template licence allows redistribution in an app | Confirm FreeSurfer fsaverage terms, or use BodyParts3D brain parts (CC BY 4.0, lower detail) | Externally blocked: rights review |
| Face skin and scalp microanatomy | Code-built blocks (`js/skin3d.js`, off) | Already distinct face and scalp blocks; review of the layer thicknesses by a dermatologist | Own work | Pending clinical review |
| Female reference skeleton | None (BodyParts3D is one male body) | A female skeleton for inclusive reference | BoneHub Visible Human (CC BY 4.0, donor material) | Evaluated, not bundled; needs QK's go-ahead and respectful-use review |
| Joint articulation beyond the hinge | Rigid segments, one rotation per joint | Knee roll-and-glide (2D drawing done), hip, ankle, shoulder, elbow, wrist, spine and neck | Own kinematic drawings, reviewed by a physiotherapist | Knee drawn and gated; others unfinished |
