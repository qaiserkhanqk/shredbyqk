# Live face and scalp scanners (27 Dec 2026)

Branch `claude/live-skin-scanner-cc1946`. **Not tried on a real face or a real scalp yet.** All tests use drawn faces and
drawn hair. Nobody clinical has reviewed any of this.

## What a member does

**Face.** One tap. The front camera opens full screen and scans by itself. Their own live picture lights up, one view at
a time. After about six seconds it stops and shows up to three areas to work on, each a ring and a word. Tapping an area
opens a small 3D drawing of the skin layer it usually sits in. One button, "My routine", gives morning and evening steps
to tick off. Everything else is behind "More".

**Scalp.** One tap. The back camera opens and a voice guides the phone over five places: hairline, parting, crown, left
temple, right temple. It takes each picture by itself and beeps. Someone alone never needs to see the screen. "Someone is
helping" changes the words for a helper. A place that cannot be read in 30 seconds is skipped.

**The look.** Fine blue lines and dots over the person's own picture (QK, 27 Dec 2026). One colour, `SCAN` in
`js/theme.js`, used by the face and scalp scanners, the posture photos and the live coach's "Locked on" moment. The lines
join points the camera really tracks; they are not a measurement. Shine is drawn in green so it is not taken for the mesh.

## What is really measured

| View | What it is | Left out when |
|---|---|---|
| Redness | Redder than the rest of the same face | The face is dim in the picture (L* under 45), or the picture is grainy |
| Spots | Small marks darker than the skin round them | Face L* under 28 |
| Shine | Bright glare, whiter than the skin | The picture is overexposed |
| Texture | Fine light and dark change on the surface | Face L* under 55, or the picture is grainy |
| Parting (scalp) | The width of the visible parting, outlined | Hair and scalp are a similar shade. The first scan gives no verdict: it only says "Compare next month" |
| Light specks (scalp) | Small pale specks on visible scalp. They can be flakes, dust or product, and the screen says so | Too little scalp shows, or it is out of focus |
| Scalp shine | Glare on visible scalp | As above |

- Three separate clear looks must agree. A sign that jumps between looks is left out.
- The coloured picture and the ring come from the same calculation. A view that was not read is never lit, and the result
  says "Not read in this light".
- "A lot", "Some" and "A little" start at 75, 50 and the lowest shown level **[J]**.

**[J] means our own judgement: no paper sets that number.** This covers every cut-off in `READ_L`, the light rules, the
area words, the seven days between compared scalp scans and all of `LIVE` in `js/scalplive.js`.

## What is only an illustration

The 3D layers of skin and hair root. They are drawings of typical skin. Each one carries an "Illustration" badge and the
line "Drawing of typical skin, not yours." They never appear on or beside the member's own picture. A phone camera sees
the surface only.

## Left out, for QK to know

- **Visible pores and fine lines.** Company-built systems trained on thousands of dermatologist-graded faces can grade
  them from selfies. Ours is not such a system, and its small-dark-dots reading was too high on deeper skin. The task
  asked for these views "only where the app can really measure them", so they are not drawn.
- **Hair counts, density, hairline position and any hair-loss stage.** The smartphone study we found used a clip-on
  dermatoscope lens.
- **Hydration, oil amount, anything under the skin.**

## Deeper skin: what was wrong and what changed

- Texture and small dark dots read too high on deeper skin, because brightening a dim face also brightens camera grain.
  Both are now withheld below L* 55. **On deep skin in ordinary indoor light the member may see only spots and shine.**
- Shine also read too high. On the SCIN photos the overall shine figure for Monk 7 and 8 fell from 100 to 54.
- Dark spots of the same strength read within 12 points of each other on every drawn tone where they are shown.
- **Still not solved:** where texture is shown, it reads about 10 points higher on Monk 5 to 8 than on lighter skin.
- A small shine mark beside the nose appeared on the deep drawn face. It stayed below the level that is listed.

SCIN is used for internal testing only. No SCIN picture is in this repository.

## Light

Checked live: too dark, too bright, grainy, coloured, or two kinds of light. An ordinary warm bulb passes. Known gaps on
drawn faces: strong green light was missed on Monk 8, and strong blue light on Monk 6 and 7, because the result looks like
ordinary daylight skin.

Scalp: black hair in good light is no longer called "too dark". White or very pale dense hair may not be recognised as a
head, and those places will be skipped. A dark table could pass as hair; the member sees every picture on the result.

## Safety, unchanged unless noted

- Pregnancy, medicines, conditions and age still limit the routine by the existing rules. The reasons and the "ask a
  pharmacist or dermatologist" lines are on the first screen. **New:** a "Stop" clash with a member's own product now
  shows there too.
- A picture alone still never adds a medicine or a flake shampoo.
- Scalp warning signs show the doctor line as soon as they are ticked.
- Face scan: under-18s keep the rules the app already had. Scalp scan: adults only, as before.
- Pictures stay on the phone. Saving is a choice, keeping the photo is a second choice, and delete removes both. An unsaved
  scan is kept as numbers in memory only, for that person, for up to 12 hours, so "My routine" can use it.

## Research

According to PubMed. **Abstracts only were read, not full papers.**

| Paper | What it found | What it means here |
|---|---|---|
| Flament 2021, [10.1111/srt.12922](https://doi.org/10.1111/srt.12922) | Automatic selfie grading against two dermatologists in 112 Korean women: pores r = .60, pigmentation .50 to .80, vascular .85. Pigmentation signs depended on ethnicity | Surface signs can be graded from selfies by a trained system. Pores are among the weaker ones |
| Flament 2021, [10.1111/srt.12982](https://doi.org/10.1111/srt.12982) | Nine of ten signs matched three dermatologists in 310 Japanese women | Same |
| Zhang 2020, [10.1111/ics.12602](https://doi.org/10.1111/ics.12602) | Similar results in men of three ancestries, in four kinds of light | Same |
| Flament 2022, [10.1111/srt.13153](https://doi.org/10.1111/srt.13153) | 306 South African women: pigmentation scores did not change with age | Signs behave differently between groups |
| Flament 2022, [10.1111/jdv.18073](https://doi.org/10.1111/jdv.18073) | Selfies of over half a million European and Chinese women | Large-scale use, in two populations only |
| Wang 2025, [10.1111/ics.13016](https://doi.org/10.1111/ics.13016) | 125 people seen live by three dermatologists: strong agreement, large differences for spots and mouth texture | Spots and texture are harder |
| Lee 2026, [10.1111/srt.70375](https://doi.org/10.1111/srt.70375) | 1,099 Koreans: exact grade right 51.4% of the time, within one grade 93.3%, on studio-camera pictures | Three plain words, not a fine number |
| Yamamoto 2008, [10.1111/j.1600-0846.2007.00256.x](https://doi.org/10.1111/j.1600-0846.2007.00256.x); Coelho 2006, [10.1562/2005-08-02-TSN-635](https://doi.org/10.1562/2005-08-02-TSN-635) | Ordinary digital cameras can follow redness and pigmentation under a standard procedure | The light check matters most |
| Aoki 2026, [10.7759/cureus.107251](https://doi.org/10.7759/cureus.107251) | 44 patients, dedicated colour meters: redness is hard to judge across skin tones | Redness is withheld when the face is dim |
| Kohli 2021, [10.1007/s00403-020-02070-5](https://doi.org/10.1007/s00403-020-02070-5) | Oiliness measured with a polarised-light device | Without one we say "Shine", never "oil" |
| Majd 2021, [10.1111/srt.13076](https://doi.org/10.1111/srt.13076) | Hair counts within a 20% margin in 50 people, using a phone **with a dermatoscope lens** | An ordinary phone cannot promise this |

These studies tested other companies' systems. **None of them tested ours.**

## Unproven

1. Any agreement between our readings and a dermatologist.
2. Real faces, beards, make-up, glasses, headscarves and real phone cameras.
3. Whether a person alone can follow the scalp voice with the phone over their head.
4. Real skin tones under real home light.
5. Speed on an older phone.
6. Whether following the routine changes a later scan.

## What a dermatologist must review

1. The view names, the three words, and whether "Areas to work on" could worry or falsely reassure someone.
2. Which skin layer each concern is drawn in (`WHERE` in `js/skinlayers.js`).
3. Showing fewer views on deeper skin, and how that is worded.
4. Whether light specks should be shown at all, given that dust and product look the same.
5. The warning signs and doctor lines beside the live results.
6. The routine that follows from a single scan.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Urdu

113 new lines are in `js/ur-cards-dict.js` under "Live face and scalp scanners". **No native Urdu reader has read
them.** They use "aap". With the app in Urdu, the scalp voice asks the phone for an Urdu voice. That has not been heard on a
real phone, and a phone without one may stay silent; the beeps and the screen still work. The two routine lists still mix English and Urdu.

## Trying it for real

**Face:** Longevity, Skin, "Scan face". Stand facing a window, no lamp on, clean face. Hold the phone at arm's length and
keep still. Then repeat under a yellow bulb, in a dim room, and with someone who has deeper or lighter skin. Check: does
the light follow the face, do the lit places match what the mirror shows, and does it finish by itself?

**Scalp:** Longevity, Hair, "Scan scalp", sound up. Try it alone, then with a helper. Check: is the voice clear, does each
beep come while the right place is in view, and does the outline sit on the parting?

## Tests

- `node tests/livescan.test.mjs`: tones, light, areas, privacy, scalp rules, wording.
- `node tests/live-scanners-ui.cjs [face|light|routine|scalp]`: the real screens in a browser with a drawn camera.
- Older tests changed on purpose: `skincheck-ui`, `skinroutine-ui`, `scalp-ui`, `tw-skin`. Each change is dated in the file.
