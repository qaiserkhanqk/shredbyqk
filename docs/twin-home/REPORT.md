# The digital twin on Home (27 December 2026, latest)

QK chose this look with a picture: a dark blue digital body with bright edges, and the member's own face. QK then asked for
muscles and bones inside it, and red on an injured place. It replaces the cut-out photo described below.

**What it shows.** The member's face from their own photo, their own build (sex, height, weight, waist), 202 muscles and 16 bone
groups. An injured or sore place is red on the muscle itself (hamstring, calf, groin, shoulder, shin, neck, upper back) or at the joint or
spine (knee, hip, ankle, elbow, wrist, lower back). Trained muscles are green for two days.

**One record.** Red comes from `painAreas()` in `js/train-guard.js`, the list the workout builder works around. A test checks
every rehab plan: the red place and the place the workouts protect are the same. No side saved: both sides light and the twin's
page asks Left, Right or Both. The side in a rehab plan always wins. That answer changes the picture only.

**Files.** `js/twin-human-gl.js`, `js/twin-muscles.js`, `js/twin-home3d.js`, `js/twin-look.js`, `tools/twin-body/muscles.mjs`,
`models/twin/human.bin` (2.8 MB), `models/twin/shell.bin` (1.0 MB), `tests/twin-human.test.mjs`. Added download: 3.8 MB.

**What is drawn, not measured.** Muscles and bones are BodyParts3D (CC BY 4.0) fitted to the member's build. The abdominals and the
big back muscle are not in that set, so our script draws them. The blocks behind the twin are decoration, not readings.

**Checked by hand.** One man and one computer-made woman: left hamstring, lower back, right knee, the left and right question, the saved face after
a reload. **Not checked:** an iPhone, speed on a phone, headscarf and long hair in this look, very heavy or light builds on screen,
light theme. The first load took 1.7 seconds of drawing, but up to a minute in a hidden tab on a very busy Mac.

**Not used now.** `js/twin-real.js` and `js/twin-cut.js` (cut-out photo, guided camera). `tests/twin-on-home-ui.cjs` has not been run in this look.

---

# The twin on Home: the member's own photo (27 December 2026)

QK chose this after seeing the drawn twin: the twin is the member's real photo, not a character. The 3D person below is kept in the code but no longer used.

**How it works.** The member takes or picks one photo. The phone cuts out the background and shows them in the middle of the rings. Their pixels are not redrawn, reshaped or smoothed; only a thin rim at the edge takes the nearest colour of the person so the room does not show. Sore, told and trained areas are found from body points on their own photo. Each opens its page.

**Files.** `js/twin-cut.js` (rules), `js/twin-real.js` (screens), `js/twin-store.js` (storage), `tests/twin-cut.test.mjs`.

**Size.** No new download and no new dependency: it uses Google's pose model already in the app (Apache-2.0). A made-up full-body photo took 55 KB (843 pixels tall). A waist-up photo took 126 KB (900 pixels tall). Taller photos are stored up to 1280 pixels and take more. The twin's page shows the real total.

**Time.** On a very busy Mac: about 4 seconds for a photo once warm, 35 seconds the first time. Not measured on an iPhone.

**Privacy.** Photos stay in the phone's own `shred-twin` storage. The photo as taken is not kept. Nothing goes to sync, the coach view, AI or logs. Delete removes every photo, the old face picture and the still picture, then checks that nothing is left. Under 18: never asked, never shown.

**Why QK's twin did not show their sex.** Two causes in the drawn twin. The drawn man and woman were almost the same shape. And when sign-up has no answer, the app stores "male" with a mark that it was not given; the twin ignored that mark. The mark is now respected. What QK's own phone profile holds was not checked. A real photo no longer depends on it.

**Checked by hand (27 Dec).** One waist-up photo and one computer-made full-body man, in a browser: cut-out, Home, lit areas, then and now, delete, under 18.

**Not checked yet.** The guided camera with a real person. An iPhone. Loose clothes, abaya or hijab, dark rooms, busy backgrounds, two people in the photo, real darker skin in poor light. Dark clothes on a dark wall are the most likely to lose their edge.

**Browser tests to rewrite.** `tests/twin-on-home-ui.cjs` still describes the 3D twin and will fail until it is rewritten for the photo. (28 Dec 2026: no longer true. The test now covers the digital twin and passes.) The slow turn between real frames is not built.

---

# The member's own twin on Home (27 Dec 2026)

Branch `claude/twin-six-month-5bffb5`. For QK to look at. Everyone pictured here was made by computer. No real photo was used.

QK turned down two earlier looks: a drawn figure ("like a cartoon") and a see-through body ("a random body glowing").
Both are gone. The twin is now a realistic, dressed person with the member's own face.

- `man.jpg`, `woman.jpg`, `headscarf.jpg`: the photo that went in, the whole twin, then the face from the front and turned.
- `home.jpg`: Home before a photo, and Home with each twin.
- `twin-page.jpg`: the twin's own page.

## What works
- **Never a stranger.** Until the member adds their photo, Home shows a plain outline and "Add my photo".
- **Their face.** One front photo gives the face, the skin tone of the arms and neck, and the hair colour.
- **Their body.** Shaped from saved sex, age, height, weight and waist. Unknown things stay neutral.
- **Their hair.** Short, tied back, long, none, or a headscarf. The first guess is by saved sex and one tap changes it.
- **Their scores.** The eight rings stand beside the twin on Home. Its page has the same eight as buttons, read from those
  rings, so the two cannot disagree. Each opens what its ring opens.
- **Their problem areas.** Sore or rehab areas, digestive and blood-sugar conditions they declared, and muscles trained in the
  last two days are marked on the body. Each opens its page. At most five on Home.
- "Why today?", then and now, a neutral body, and change or delete my photo are on the twin's page.

## Privacy and safety
- The face is made on the phone. Only a small cut-out of the face is kept, in its own store there. It is not in sync,
  backups, the coach view or AI requests. The photo itself is not kept.
- Urgent results and a training hold stay above the twin. Under 18: no photo is asked for.
- Cycle, pregnancy, blood results, mental health and genes never light up on Home.

## Size
- Body 1.9 MB (about 1 MB compressed) and pictures about 1 MB. The two earlier looks and their files are removed.
- It turns for 5 seconds at most, then rests facing forward, and stops when off screen. If pictures come late it stops early, also facing forward (`js/twin-motion.js`).
- Browser test, 28 Dec 2026: `tests/twin-on-home-ui.cjs`, all 42 checks pass on a Mac, with a slow phone imitated by late frames. Not run on an iPhone.

## Not known yet
- **A real face.** The test photos are computer-made people with even light, built from the same family of 3D heads as the
  twin. That flatters the result. A real photo is the true test.
- A real iPhone: speed, battery and warmth.
- One front photo cannot show the sides of the face, a beard's depth, glasses or the real haircut.
- The first look for a face can take a while on a busy computer.

## Judgements to check [J]
Body density 1.01 kg a litre, the limits of the shapes, how far a head may be reshaped (2.6 cm), how different hair must be
from skin to count, 48 hours for trained muscles, five areas at most, 14 days between then and now.

## Not done
- The "Make my twin" step in sign-up, with Skip. For now the photo is added from Home.
- Other declared conditions (heart, thyroid, kidney, asthma) are not marked on the twin.
- The app has no eating-disorder question. The "Use a neutral body" switch covers it for now.
- On a phone under 700 px tall, today's action comes first and the twin second.
- The new Urdu is a draft and needs an Urdu speaker.
