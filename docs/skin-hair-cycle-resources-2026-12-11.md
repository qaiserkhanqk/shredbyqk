# Skin, hair and menstrual cycle: models and data search (11 December 2026)

QK asked for a search of SimTK and Hugging Face for anything trained for skin health, hair health or the menstrual
cycle. Shred already has these features:
- skin: js/skin*.js, skincheck, skinface, skinroutine
- hair: js/hair*.js
- cycle: js/cycle/

Licences were read from each card on 11 Dec 2026.

**Ground rules for this area:**
- Anything that labels a skin spot as a disease (melanoma, eczema, rosacea, acne grading as a diagnosis) is a medical
  device in the UAE, EU and US. Shred keeps skin and hair in Longevity as **beauty and habits**, linked to cycle, food
  and water.
- Disease classifiers are listed below for awareness only. They are not for the app unless QK pursues device approval
  for them.
- Many skin and hair datasets are "non-commercial" or "no derivatives", so Shred, a paid app, can't use them.

## SimTK

Nothing. Searches for skin, hair, menstrual and female returned only biomechanics projects (knee models, spine,
wheelchairs, ear anatomy). SimTK is a biomechanics and molecular-simulation site; it has no skin, hair or cycle work.

## Hugging Face: worth a closer look

| What | Link | Use for Shred | Licence | Caution |
|---|---|---|---|---|
| **Monk Skin Tone estimator (Swin-T)** | https://huggingface.co/haic-hmgu/monk-skin-tone-prediction-swin-t | Estimates skin tone (Monk scale 1–10) and whether it can be read. Use to **test Shred's own skin and camera features fairly across skin tones**: skin check, face analysis, and also the fingertip HRV camera, which can read darker skin differently. Testing only, not a user-facing score. | CC BY 4.0 | Trained mostly on AI-labelled images; test error about 0.6 of a scale step. |
| **Google Derm Foundation** | https://huggingface.co/google/derm-foundation | Google's general skin-image model: turns a skin photo into features that small custom models can be built on, e.g. dryness, oiliness or redness trends. | Gated. Google Health AI Developer Foundations terms ("other"); commercial use is possible under them, but they need reading and accepting with a company account. | Google says it is not for diagnosis without proper validation. Any condition output = medical device. |
| **SCIN (Google Skin Condition Image Network)** | Clean copy: https://huggingface.co/datasets/HawkFranklin-Research/SCIN-Dermatology-Raw-Images | About 6,500 phone-style photos from about 3,000 people with self-reported skin concerns, Fitzpatrick and Monk tones and dermatologist labels. Good for checking that skin features work across tones. | The re-upload says MIT, but **Google's original SCIN terms govern**. Check Google's SCIN page before any use. | Condition labels are medical. Use for tone and quality testing only. |
| **MediaPipe Hair Segmenter (LiteRT)** | https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Hair | On-phone hair masking. Could support a **hair-density photo tracker**: same angle and light each month, measuring scalp-visible area against the person's own baseline. | Apache 2.0 | Pattern tracking only. Never grade hair loss as a condition (e.g. Norwood) to the user. |
| **Skin/hair/clothing segmenter (SegFormer)** | https://huggingface.co/isjackwild/segformer-b0-finetuned-segments-skin-hair-clothing | Separates skin from hair in a photo. Helps keep skin photos consistent (only skin pixels compared). | MIT | Small and unaudited; test before use. |

## Hugging Face: not usable

| What | Why not |
|---|---|
| Fitzpatrick17k (Layered-Labs) | CC BY-NC-SA, non-commercial. |
| Hair-loss photo sets (UniDataPro, ud-medical: Norwood scale, women's hair loss, segmentation) | CC BY-NC-ND or ND: non-commercial and/or no derivatives. Sold by a data company; commercial use needs a purchase. |
| Acne sets (ACNE04 copies, "acne-rosacea-normal", acne grading models) | Licences missing or unclear, and acne grading is a condition label. |
| Skin lesion / skin cancer classifiers (HAM10000 models, "Skin_Cancer-Image_Classification", DermLIP, DermFM-Zero) | Diagnosis = medical device. DermLIP and DermFM-Zero are CC BY-NC as well. |
| Skin-tone 540k (lowdown-labs) | CC BY-NC. |
| Wrinkle segmenters ("skintelligent-wrinkles", segformer wrinkle) | Tiny, unaudited, unclear training data. A wrinkle score is a beauty claim that would need evidence. |
| Skin type classifiers ("dry / oily / normal") | Tiny, unaudited, licences missing; label quality unknown. |
| Menstrual / ovulation / PCOS models | Only toy chatbots and tiny classifiers with no published testing (e.g. "menstrual-predictor", PCOS ultrasound CNNs). Nothing trained on real cycle-tracking data. PCOS ultrasound reading is medical. |
| Menopause / PCOS Q&A datasets | Scraped guideline Q&A. Shred's cycle content already comes from cited guidelines (js/cycle/evidence.js). |

## Verdict

- **Skin:** the Monk Skin Tone model (CC BY) is the clear "use now", for fairness testing of Shred's existing skin
  and camera features. Google Derm Foundation is the one serious model to consider building on later, after its
  terms are read and accepted with a company account.
- **Hair:** the MediaPipe hair segmenter (Apache 2.0) could power a private monthly hair-density photo log compared
  with the person's own baseline. All labelled hair-loss data is non-commercial or paid.
- **Menstrual cycle:** nothing worth using. No open model on Hugging Face is trained on real cycle data with
  published accuracy. Shred's own rules plus cited guidelines remain the better approach. Real cycle-prediction
  research data (e.g. Apple Women's Health Study, Natural Cycles) is not on Hugging Face and isn't openly licensed.

## How the search was done

The Hugging Face API was searched for datasets and models, sorted by downloads. Search terms:
- skin: skin, acne, dermatology, skin lesion, skin type, skin tone, wrinkle, eczema, rosacea, pigmentation, fitzpatrick
- hair: hair, hair loss, alopecia, scalp, hairline
- cycle: menstrual, menstruation, period tracking, ovulation, fertility, pcos, basal body temperature, women's health, menopause
- also derm

SimTK was searched for skin, hair, menstrual and female.
