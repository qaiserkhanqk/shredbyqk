# Shred by QK compared with HubFit, MacroFactor, MyFitnessPal, OpenCap and Flo

**Date:** 2026-11-30. Sources: `docs/research/competitors-hubfit-macrofactor-mfp-2026-11-30.md`,
`docs/research/competitors-opencap-flo-2026-11-30.md`, and the earlier `docs/flo-comparison.md` and nutrition table in
`docs/NUTRITION.md`. Public sources only: nobody installed or used these apps for this. "NF" = not found publicly.

## What each one is
| App | What it is | Who reads the client's data |
|---|---|---|
| HubFit | Software a coach uses to run online clients: forms, check-ins, programmes, payments | The coach |
| MacroFactor | Calorie app whose algorithm re-sets your calories weekly | The algorithm |
| MyFitnessPal | Food diary with a huge database | Nobody |
| OpenCap | Research tool: 2+ phones (or 1, beta) → 3D joint angles and forces, processed in the cloud | Researcher / clinician |
| Flo | Period and symptom tracker; free core, paid insights | Nobody (AI assistant in Premium) |
| **Shred** | Coach in an app: training, food, rehab, cycle, brain, camera lab, Muhammad, QK's dashboard | **Rules on the phone + Muhammad + QK** |

## How they sign people up
| | Sign-up | Free? |
|---|---|---|
| HubFit | Coach signs up free; adds clients by name or CSV; client gets a username + 4-digit code; then an intake questionnaire the coach builds | Free for 2 clients; from $39/mo |
| MacroFactor | Email / Apple / Google; birth date, height, goal, training, consent, programme style (~6–8 screens) | Trial only, no free tier; $71.99/yr |
| MyFitnessPal | Sign-up → goals survey → plan choice → trial | Free tier; Premium AED 184.99/yr |
| OpenCap | Researcher account; free for research and education; commercial use through a company (Model Health), price NF | Free (academic) |
| Flo | Long question flow ending in a paywall; questions can be skipped; Anonymous Mode | Free core; Premium about $40/yr |
| **Shred** | Name → main focus → about you (age, sex, country) → body (skippable) → activity → mind (skippable) → plan. Email sign-in planned (needs server) | Not decided |

## What they have that Shred does not (ranked by how much it matters for QK)
1. **Intake form when a client joins** (HubFit): a questionnaire the coach builds, file upload, signature. Shred asks
   its own fixed questions; QK can't add his own, and there is no health questionnaire (PAR-Q) or signed waiver.
2. **Progress photos and measurements in the check-in, seen by the coach** (HubFit). Shred keeps body photos on the
   phone only (Face lock) and never sends them; QK can't see them. This is a deliberate privacy choice that would need
   the client's opt-in and the server.
3. **Coach-set check-in rhythm per client** (HubFit: daily, weekly, two-weekly, monthly). Shred is fixed at every two
   weeks for everyone.
4. **Payments and packages** (HubFit, through Stripe). Shred has none: needs the server and a payment provider.
5. **Weekly algorithm check-in on a day the client picks** (MacroFactor). Shred's is every two weeks, not picked.
6. **A missed-check-in ladder** (HubFit: nudge, then a call, then a short form). Shred re-asks; it does not escalate
   to QK. (The new coach flag for "no training" is written but not yet on the dashboard.)
7. **Packaged food breadth** (MyFitnessPal: about 20 million items). Shred uses Open Food Facts + FatSecret fallback.
8. **Forces and joint loads** (OpenCap: ground reaction force, joint moments, knee load). Shred must not claim these:
   one phone and MediaPipe cannot produce them.
9. **Anonymous mode** (Flo). Shred already keeps everything on the phone without an account, so this matters less.

## Where Shred is already ahead of all five
- One app for training, food, rehab, cycle, brain and mind, with a real coach on top. None of the five does more than
  two of these.
- Desi food that estimates oil and cooking style; meals said in Roman Urdu or Urdu.
- Camera form coaching on the phone, and **video never leaves the phone** (OpenCap uploads it).
- Daily readiness questions already change the session (HubFit sells a daily form as a premium extra).
- Cycle tracking free and on the phone (Flo puts insights behind Premium).

## Not to copy
- Trial that silently turns into a paid plan (Flo, MyFitnessPal complaints).
- Barcode or basic logging behind a paywall (MyFitnessPal complaint).
- OpenCap's accuracy figures as if they were ours; any kinetics claim.
