# Ease-of-use benchmark: Cycle and Longevity (12 Dec 2026)

**Purpose.** QK finds the app confusing. This compares how easy Shred is to use against the best-regarded app in two
departments, to take inspiration and build our own flow. Nothing here is to be copied: patterns only, no screens,
artwork or wording from other apps.

**How this was done.**
- Benchmarks: public sources only (official sites, help centres, App Store listings, one published teardown, press).
  Nobody installed anything. Where a detail could not be confirmed it is marked **NF** (not found).
- Shred: read from the code in this worktree on 12 Dec 2026 (`js/cycle/`, `js/longevity-ui.js`, `js/biology.js`,
  `js/bloods-ui.js`, `index.html`). Not run on a phone for this document, so tap counts are counted from the code and
  scrolling distances are estimates.
- Three pages refused automated reading (Mozilla's reviews, Clue's help centre, WHOOP's Healthspan page). Facts from
  those come from search-result summaries only and are flagged.

---

## Part A. Menstrual cycle

### A1. Which app is the benchmark, and why

| | Clue (primary) | Flo (runner-up) |
|---|---|---|
| App Store (US) | 4.8 from about 410,000 ratings [1] | 4.7 from about 2 million ratings, no. 4 in Health & Fitness [2] |
| Design recognition | A published teardown praises the at-a-glance circular cycle view and the "learn more" links on every item [3]. No design award found (NF). | Anonymous Mode won a 2022 IAPP privacy innovation award and was on TIME's Best Inventions 2023 list [4]. No design award found (NF). |
| Privacy reputation | Data kept on EU servers; tracked health data not sold to advertisers; separate opt-in switches for research, analytics, marketing and advertising [5]. Mozilla's newer review is reported as calling it more privacy-conscious than most trackers tested (search summary only; score NF) [6]. | Mozilla is reported as scoring it 7/10 and noting a long history of privacy problems (search summary only) [7]. Its App Store label lists purchases, location, identifiers and usage data as used to track the user [2]. |
| Weak points | Account needed before use; long sign-up (about 15 steps) with a paywall near the end [3]. Its own store label lists identifiers used for tracking [1]. Some users say the redesign made logging slower [1]. | Frequent upgrade prompts; users say it got harder to use without paying [2]. |

**Choice: Clue as the primary benchmark, Flo as runner-up.** Clue has the higher rating, the better privacy
standing of the two, and plain, science-led wording. Flo is the benchmark for one thing only: the fewest taps to log,
which its help centre documents exactly. Shred already has a fuller Flo study in `docs/flo-comparison.md`.

**A privacy note.** On privacy alone neither is the bar. Mozilla's top mark (reported 10/10) went to Euki, which keeps
everything on the phone [7]. Shred's cycle data already works that way (on the phone only, encrypted), so on privacy
Shred starts ahead of both benchmarks. What it lacks is ease.

### A2. How the benchmark works (public sources)

| Topic | Clue | Flo |
|---|---|---|
| First screen | A circular cycle view: current cycle day, the upcoming period and phases, a countdown to the next period and a prompt to log today [3]. Exact top-to-bottom order NF. | Avatar (menu) top left, calendar icon top right, one large "log period" button, a "+" for symptoms at the bottom [8]. |
| Log a period start | Tap Track (or double-tap a day in the calendar), then choose a flow level under the Period category. The first day with a flow level is treated as the start [9]. About 2 to 3 taps; exact count NF. | Tap the log-period button, check the marked days, tap Save [10]. **2 taps.** The end date is filled in from her usual period length [10]. |
| Log a symptom | Track, then tap an item in a category (mood, sleep, pain, digestion and more). She can choose which categories appear [3]. About 2 to 3 taps; exact count NF. | Tap "+", tap the symptoms, tap apply [8]. **3 taps.** |
| Predictions | Shown on the circle and in a month calendar. Logged period days are red, darker for heavier flow; other estimated days have their own colours [11]. How an estimated period day differs visually from a logged one: NF. | In the calendar, predicted days are drawn as dotted outlines; logged days are solid [8]. |
| Uncertainty | No range or confidence wording found (NF). Instead, two controls: hide predictions altogether when cycles vary a lot, and leave one unusual cycle out of the sums [12][13]. | No range or confidence wording found (NF). |
| Phases explained | Each phase and each trackable item has a "learn more" link to a short article [3]. | Daily "stories" matched to cycle day and logged symptoms [8]. |
| Sign-up questions | About 15 steps: welcome, account, tracking mode (5 choices), birth control method, consent switches, then paywall [3]. | NF for this document (see `docs/flo-comparison.md`). |
| Sensitive topics | Irregular cycles described as common, with plain reasons, not as a fault: cycles that vary so much that "regular predictions are no longer useful" [12]. Birth control picker has "None" already selected [3]. | States it is not a method of birth control [8]. |
| Privacy controls she sees | A consent screen with one switch per purpose and two buttons: accept all, or confirm my selection [3]. Later: privacy settings, data copy and deletion by request [5]. | Anonymous Mode from the avatar menu; in-app delete, access and update of data [2][4]. |

**The design patterns that make these two easy (described, not copied):**

1. **One picture answers "where am I?"** A single visual shows today, the last period and the next one. No reading needed.
2. **One obvious button for the main job.** Logging a period is the largest control on the first screen (Flo: 2 taps).
3. **Log first, tidy later.** Start is one action; the end date is assumed from her usual length and can be corrected.
4. **Tap-to-pick symptoms, no forms.** Symptoms are tappable chips or icons that save together; no dropdowns.
5. **She chooses what to track.** Categories can be hidden so the logging sheet stays short.
6. **Logged looks different from estimated.** Solid for what she logged, dotted or lighter for what the app expects.
7. **Explanations on demand.** A small "learn more" beside each item, not paragraphs on the main screen.
8. **Honest opt-outs.** She can hide predictions when they are not useful, and leave out an unusual cycle.

### A3. How Shred works today (from the code)

**Getting there.** When cycle tracking is on, Cycle has its own tab in the bottom bar, and Home has a "Your cycle,
log today" card. Either is 1 tap from Home.

**First visit.** A short hello from Zara (the cycle companion), then a consent card with five bullet points, a tick box
and an "Agree and start" button (2 taps). Sign-up asks whether she wants to track periods, then three optional
chip questions (hormonal contraception, anything affecting the cycle, how regular it usually is).

**The Cycle screen, top to bottom** (a typical day, default switches; some cards appear only on certain days):

1. A banner line saying this is a prototype and the estimates have not been clinically checked.
2. Zara's first hello, or Zara's check-in question (certain days only).
3. Premenstrual pattern card (after 3 cycles of logs).
4. Pregnancy cards (only in that mode).
5. Question cards: "Has your period started?", "Did a period start on…?", "Has your period ended?", "Did you miss logging a period?" (only when relevant).
6. Reminders that are due.
7. A status card (for example, cycles look irregular).
8. **Next period**: headline, a date range, a paragraph on what the range means, day count, notes, and a "Why this estimate?" fold with the method.
9. "Learning your cycle" progress card.
10. "Worth raising with a doctor" card.
11. **Log**: date field, three buttons (Period started, Period ended, Spotting), a flow dropdown, a "did bleeding get in the way" dropdown, one dropdown per symptom category she has switched on (up to 9, plus one for pain impact), Unwell and Travelling tick boxes, three more tick boxes if a band is connected, and "Save this day".
12. Comfort suggestions.
13. Phase card (title, a sentence, an education paragraph).
14. "Your history" fold: every period as editable date fields, cycle lengths, day logs as text.
15. Test-strip marks card (if used).
16. Reminders card.
17. Wearable card.
18. "Your cycle: contraception and situation" fold.
19. Situations card.
20. "Settings, export & delete" fold: check-in frequency, symptom category switches, nine optional-feature switches with long descriptions, companion name, doctor summary, export, delete all, consent record.

**Counts.** About 12 to 15 cards and folds on an ordinary day, up to 20. The Log card alone has roughly 8 controls with
no symptoms switched on and about 20 with all of them on. There is **no calendar and no picture of the cycle** anywhere
on the screen: everything is text, date fields and dropdowns.

**Taps from Home.**

| Job | Taps | Notes |
|---|---|---|
| Log a period start, ordinary day | **2** (Cycle tab, "Period started") | The button sits about nine cards down, so it also needs a long scroll. It saves at once for today's date. |
| Log a period start, on a day the app asks | **2** (Cycle tab, answer button) | The question card is near the top: no scroll. |
| Log a period start, very first time | **4** (tab, tick, Agree, "Period started") | Plus reading the consent card and scrolling. |
| Log a symptom, ordinary day | **4** (Cycle tab, open dropdown, pick, "Save this day") | Plus the same long scroll. Each extra symptom is 2 more taps. |
| Log a symptom, very first time | **6 or more** | Symptom categories all start switched off. She must scroll to the bottom, open Settings, tick a category, scroll back up to Log, then pick and save. |

**What is good already and should be kept.** Data stays on the phone, encrypted. Nothing is assumed: blank days stay
blank and the app asks before treating bleeding as a period. The next period is shown as a range with plain words about
how often such a range holds. Each symptom category is her choice. She can export or delete everything. These are
stronger than either benchmark and are the reason to build our own flow instead of imitating one.

### A4. Side by side

| | Clue / Flo | Shred today |
|---|---|---|
| First screen | One cycle picture, one countdown, one log prompt [3][8] | A prototype banner, then up to 20 text cards; the estimate is the 3rd to 8th block; no picture |
| Taps for the main action | Flo: 2 for a period, 3 for a symptom, no scrolling [8][10]. Clue: about 2 to 3 (exact NF) [9] | 2 for a period but with a long scroll; 4 for a symptom; 6+ the first time |
| Predictions and uncertainty | Colour marks on a calendar; dotted for predicted (Flo) [8]. No stated range (NF). Clue lets her hide predictions [12] | A date range in words, with an honest sentence about how often it holds, and the full method one tap away. Clearer on uncertainty, but text only |
| Explanations | Short "learn more" links per item (Clue) [3]; daily stories (Flo) [8] | Long paragraphs on the main screen (range meaning, phase education, method, flag descriptions) |
| Hidden vs shown | Settings, history and analysis live on other tabs or behind the menu [3][8] | Almost everything is on one scrolling page: logging, history editing, reminders, wearable, situations, settings, research switches |
| Wording and tone | Friendly, reassuring, some marketing; irregular cycles treated as normal [12] | Careful and respectful, never assumes, but reads like a consent form: "prototype" and "research" labels and long caveats appear on the working screen |
| Privacy cues | Consent switches at sign-up; an anonymous mode (Flo) [3][4]; both still keep data on company servers [5] | Strongest of the three: on this phone only, encrypted, per-category consent, export, delete all. But the message is buried in bullets and a bottom fold |

**In one line:** Shred is more careful and more private than the benchmarks, and much harder to use. The benchmarks
show one picture and one button; Shred shows everything it knows at once.

### A5. What to take as inspiration (ranked)

Each item is our own design. Wording stays within Shred's rules: patterns, never causes; no contraception or
fertility-planning claims; nothing that diagnoses or promises an outcome; respectful address ("aap" in Urdu).

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **A "Today" block at the very top:** one line saying where she is ("Day 14. Next period expected 24 to 28 Dec"), and directly under it one large button: "My period started today". Everything else moves below. | The two things she opens the screen for (when is it due, log it) need no scroll and no reading. Period start becomes 2 taps with no hunting. | Small | Low. Keep "started on another day" as a small link so a wrong day is easy to fix. |
| 2 | **Symptom chips in place of dropdowns.** Under the button, a row for each switched-on symptom with 3 or 4 tappable chips (None, Mild, Moderate, Severe). A tap saves at once and shows a small "Saved" tick, with Undo. No "Save this day" button. | Symptom log drops from 4 taps to 2. No native picker wheel, no forgetting to press Save. | Medium | A slip of the thumb saves a wrong value: needs a visible Undo and tap-again-to-clear. Keep "blank means not logged". |
| 3 | **Ask which symptoms to track on the consent step.** After "Agree", one screen of chips: "What would you like to keep an eye on?" (pain, energy, mood, sleep…), none pre-ticked, with "Skip". | Removes the first-time trip to the bottom Settings fold (6+ taps becomes 2). Consent stays per-category and hers. | Small | Must stay opt-in with nothing pre-selected, or it weakens the consent record. |
| 4 | **A simple cycle strip.** One horizontal strip of days for this cycle and the next: filled marks for days she logged, a soft shaded band for the expected range, a dot for today. Tap a day to log or correct it. | One glance replaces three paragraphs. The shaded band shows uncertainty as width, which words alone do badly. Also gives history editing a natural home. | Large | The band must show only the expected period range, never anything that reads as fertile or "safe" days. Needs its own design and a screen-reader description. |
| 5 | **Three calm sub-pages instead of one long page:** Today (items 1, 2, 4 and any question from Zara), History (past periods, cycle lengths, patterns, doctor summary), Settings (reminders, band, situations, privacy, export, delete, research switches). | Cuts the working screen from up to 20 blocks to about 4. Things done once a month stop crowding things done every day. | Medium | Reminders and "worth raising with a doctor" notes must still surface on Today when they are due, not hide in History. |
| 6 | **Move the caveats out of the way without removing them.** The prototype banner, the method, and the long range explanation go behind one "How this works" link beside the estimate. On the screen keep one short line: "An estimate from your own dates. It can be early or late." | The screen stops reading like a legal notice, which is the main source of the "confusing" feeling. | Small | Wording needs the clinician and compliance review already planned. The not-contraception line must stay visible at consent and in "How this works". |
| 7 | **One question at a time.** If Zara, a period check-in, a premenstrual question and a reminder are all due, show one card with "1 of 3" and a "Later" button. | She is never met with a wall of questions. The app already limits check-ins to one a day; this extends the same idea to every prompt. | Small | Safety-related prompts (for example, urgent warning signs in pregnancy mode) must always come first and never queue behind others. |
| 8 | **Make the privacy promise a visible strength.** A small lock line under the Today block: "Kept on this phone only", opening a short page with Export and Delete. | Both benchmarks keep data on company servers; this is where Shred is ahead, and today it is hidden in a fold at the bottom. | Small | The line must stay literally true. If a server copy or backup is ever added, this wording has to change first. |

---

## Part B. Longevity (sleep, recovery, bloods, skin, hair)

### B1. Which app is the benchmark, and why

| | Oura (primary) | WHOOP (runner-up) |
|---|---|---|
| Why | Rebuilt its app in October 2025 around simplicity: five tabs became three (Today, Vitals, My Health) [14][15]. Press described it as already among the easiest health apps to use [15]. Adds blood panels (50 markers) and lab PDF upload [16]. | Healthspan gives one headline figure and a weekly pace figure from nine inputs, and its blood testing places each marker under a pillar (sleep, strain, fitness) (search summary only; page not readable) [17]. |
| Weak points | Needs a ring and a subscription. The blood service is US-only [16]. No independent design review found (NF); sources are Oura's own pages and press coverage. | A headline "age" figure is the kind of claim Shred has decided not to make (`js/longevity.js`). Screen layout NF. |

**Choice: Oura as primary, WHOOP as runner-up.** Oura is the clearest public example of turning many health
readings into one thing to look at today. Function Health and Superpower are the leaders for depth of blood testing,
but no independent ease-of-use evidence was found for either, so they are not used here.

### B2. How Oura works (public sources)

| Topic | What the sources say |
|---|---|
| First screen ("Today") | Three score shortcuts at the top (sleep, readiness, activity), then one daily highlight chosen by time of day and what changed, then a timeline of the day [14]. Press calls the highlight "one big thing" [15]. |
| How many scores | Three on the first screen [14]. Other readings (stress, heart rate) are shortcuts, not scores. |
| Second tab ("Vitals") | Each reading shown against her own usual range, so she sees what is normal for her. A down arrow shows the top contributors; a side arrow opens full detail [14]. Colour shifts with the reading as a quick cue [15]. |
| Third tab ("My Health") | Slow-moving measures as graphs; weekly, quarterly and yearly reports that can be shared with a clinician [14]. |
| Blood result to action | Each marker gets one of four plain labels (in range, above, below, critical). A built-in adviser explains a result in plain language and suggests next steps across sleep, fitness and food. Critical results trigger a call from a clinician. Results can be tracked over time [16]. How ranges are drawn on screen: NF. |
| A sleep night to action | The night feeds the sleep score and can become the day's highlight [14]. Exact wording of advice: NF. |
| Trends | Baseline bands on Vitals; long graphs on My Health; timeframes from days to years [14][15]. |
| Avoiding worry | Stated aim is to keep people "always informed without being overwhelmed" [14]. Only the most timely item is surfaced; raw numbers stay available one level down [15]. States that panels are not diagnostic tools and that results should be discussed with a clinician [16]. |

**The design patterns that make it easy (described, not copied):**

1. **One highlight a day.** The app picks the single most useful thing and says it in a sentence.
2. **Three numbers, not thirty.** A small fixed set at the top; everything else is one level down.
3. **Your normal, not the textbook's.** Each reading sits against her own usual band.
4. **Fast things and slow things live apart.** Daily readings on one tab, slow measures and reports on another.
5. **Four plain words for a blood result.** In range, above, below, critical. No jargon on the first view.
6. **Detail is one tap down, never on top.** Contributors and raw numbers are there for those who want them.
7. **A named route to a professional.** Out-of-range results point to a clinician, not to more tracking.

### B3. How Shred works today (from the code)

**Getting there.** Longevity is a tab in the bottom bar: 1 tap from Home.

**The Longevity screen, top to bottom:**

1. Heading: "Fit for the long run."
2. "01 Know your biology": a grid of 6 or 7 tiles. Fitness age, Heart, Skin, Hair, Blood results, Body composition (only once there is data) and Genes ("coming soon", not tappable). Each shows a latest value, an arrow (up, down, same) and when it was last checked, or "Not checked yet, tap to start".
3. One caption: "Patterns from your own readings. Not a diagnosis."
4. "02 Your picture": a fold listing the data sources (health data, sleep, bloods, weight, fitness age, skin, hair, cycle, joints) with "N of M connected".

**What is missing from that screen.**
- **No "what should I do today".** Tiles show values and arrows only. An arrow shows direction, deliberately not good or bad, so a non-expert cannot tell whether anything needs attention (only Blood results says "N to look at").
- **Sleep and recovery are not here.** Sleep is a morning 1-to-7 rating and a Recovery card on Home; in Longevity it appears only as a row inside the "Your picture" fold.
- **The one-action logic exists but is not shown.** `js/longevity.js` already works out a single next action from the weakest area (for example, "aim for 7,000 steps a day before 10,000"). The card that displayed it was removed from this screen on 10 Dec. Whether it shows anywhere else was not checked.
- **A dead tile.** "Genes, coming soon" takes a slot and does nothing.

**The sub-screens.**

| Screen | What is on it | Count |
|---|---|---|
| Bloods | Header line ("Your last results: 12 May · 3 need attention"), a large Upload button, then only the results needing attention (plain name, value, Low / High / Good, arrow), then plan changes from bloods, then everything else folded | Already simplified on 10 Dec; the best screen in this section |
| Skin | Photo check, routine, sun, self-rating, photos, when to see a doctor | 6 cards |
| Skin check | Intro, camera, result, skin type, suggestions, patterns, worries, ingredients, history | up to 9 cards |
| Skin routine | Questions, plan, ingredients, my products, patterns, doctor | up to 7 cards |
| Hair | Flags, profile, plan, food, comb count, pull test, photo, links, when to see a doctor | up to 10 cards |

**Taps from Home.** See the blood results that need attention: 2 (Longevity, Blood results). Start a blood upload: 3.
Open the hair comb count: 2 plus a scroll past four cards. Log last night's sleep: not possible from Longevity.

### B4. Side by side

| | Oura | Shred today |
|---|---|---|
| First screen | 3 scores, one highlight, a timeline [14] | 6 or 7 equal tiles and a fold; no highlight; one dead tile |
| Taps for the main action | Open the app: the day's one thing is already on screen [14][15] | 1 tap to Longevity, then she must read every tile and decide for herself what matters |
| How change is shown | Against her own usual band; colour as a cue; long graphs on a separate tab [14][15] | An arrow against the single reading before; no band, no "is this normal for me"; trends only inside each sub-screen |
| Result to action | Blood: four plain labels, then an adviser turns it into next steps [16] | Bloods does this well (attention list, plan changes). Tiles for heart, skin, hair and fitness age do not lead to an action |
| Explanations | One level down, on request [14] | Short on the overview; long and many-carded on Skin and Hair |
| Hidden vs shown | Raw numbers and contributors hidden until asked for [15] | Overview is lean, but Skin and Hair show everything at once (up to 10 cards) |
| Wording and tone | Calm, coaching; states it is not diagnostic [16] | Careful and honest ("Patterns from your own readings. Not a diagnosis."), but gives no steer |
| Avoiding worry | One item at a time; critical results go to a clinician by phone [16] | No scores or grades, which avoids false alarm, but a bare ↑ or ↓ with no meaning can itself cause worry |
| Privacy cues | Company servers, account and subscription | Everything stays on the phone; said on Bloods, not on the overview |

**In one line:** Shred's Longevity is a tidy cupboard of measurements; the benchmark is a short daily briefing.
Bloods already works the benchmark way. The overview, Skin and Hair do not yet.

### B5. What to take as inspiration (ranked)

Wording stays within Shred's rules: no claim that anything lengthens life, no "biological age" promise, no diagnosis;
skin and hair suggestions only where `docs/skin-evidence.md` and `docs/hair-evidence.md` support them.

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **One "Your next step" card at the top of Longevity.** A single sentence and one button, chosen from what the app already knows: a blood result needing attention first, otherwise the weakest area from the existing next-action logic, otherwise the most overdue check ("Your skin check is 3 weeks old"). | Answers "what do I do here?" in 3 seconds. Uses logic that already exists in `js/longevity.js` and Bloods. | Small to medium | Needs an agreed order of priority, with anything that says "talk to your doctor" always first. Scoring bands are still provisional, so word it as a suggestion. |
| 2 | **Give every tile a plain status word.** Under the value, one of: "Steady", "Changed since last time", "Time to re-check", "Worth a look". Keep the arrow as a detail. | A word is read faster than an arrow, and "steady" is reassuring where a bare arrow is not. | Small | Words must describe her own readings only, never "good" or "bad" health. Needs a rule for each tile on what counts as changed. |
| 3 | **Bring sleep and recovery into Longevity.** A "Sleep and recovery" tile showing the last 7 mornings as seven small dots (her own ratings, or band data if shared), opening a simple two-week view. | Sleep is the measure most people expect first in a section like this; today it is only on Home. | Medium | With self-rated sleep only, say clearly it is her own rating, not a sensor. Do not imply a sleep diagnosis. |
| 4 | **Split daily from slow.** Two short groups on the overview: "This week" (sleep and recovery, heart) and "Every few months" (bloods, fitness age, body composition, skin, hair), each tile showing when the next check is due. | People stop wondering whether they should be doing something with hair or bloods every day. | Small | Low. Re-check intervals need a source per tile (bloods interval is already in the bloods loop). |
| 5 | **Apply the Bloods pattern to Skin and Hair.** Each opens with one header line ("Last check 2 Dec · routine on track"), one main button (Do this week's check), then only what needs attention; plan, food, photos, links and history fold away. | Cuts Hair from up to 10 cards to about 3 and Skin from 6 to about 3. The pattern is already proven on Bloods. | Medium | The "when to see a doctor" card must stay visible, not folded. Hair flags must stay at the top. |
| 6 | **Show "your usual" on trends.** Where there are 5 or more readings (pulse, weight, comb count, sleep rating), draw a soft band for her usual range behind the line and say "inside your usual range" or "outside your usual range". | Turns a number into meaning without comparing her to anyone else. | Medium | With few readings the band misleads: show it only past a minimum count and say "still learning" before that. |
| 7 | **Remove the "Genes, coming soon" tile** until there is something behind it. | One less thing that does nothing when tapped. | Small | None. |
| 8 | **One line on privacy at the bottom of the overview:** "Your readings stay on this phone", linking to export and delete. | Reassurance at the point where the most sensitive data (bloods, photos) is added. | Small | Must stay literally true; change the wording before any server sync ships. |

---

## Limits of this document

- Benchmark details come from public pages, not from using the apps. Anything marked NF could not be confirmed.
- Mozilla's scores, Clue's help-centre steps and WHOOP's Healthspan details were read from search summaries because
  the pages refused automated access. They should be opened by a person before being quoted anywhere public.
- Shred's tap counts are from reading code, not from a phone. The scroll distances and "about nine cards down" should be
  checked on a real device.
- No clinician or compliance review has been done on the suggested wording.

## Sources

1. Clue, App Store listing (US): https://apps.apple.com/us/app/clue-period-cycle-tracker/id657189652
2. Flo, App Store listing (US): https://apps.apple.com/us/app/flo-cycle-period-tracker/id1038369065
3. ScreensDesign, Clue teardown: https://screensdesign.com/showcase/clue-period-cycle-tracker
4. Flo, Anonymous Mode FAQ: https://flo.health/privacy-portal/anonymous-mode-faq
5. Clue, privacy policy: https://helloclue.com/privacy
6. Mozilla Foundation, Clue privacy review (search summary only): https://www.mozillafoundation.org/en/nothing-personal/clue-period-tracker-app-privacy-review/
7. Mozilla Foundation, Flo privacy review (search summary only): https://www.mozillafoundation.org/en/nothing-personal/flo-app-privacy-review/
8. Flo help centre, "How do I use the app": https://help.flo.health/hc/en-us/articles/360014347632-How-do-I-use-the-app
9. Clue support, "How do I track my period?" (search summary only): https://support.helloclue.com/hc/en-us/articles/215935063-How-do-I-track-my-period
10. Flo help centre, logging or editing a period: https://help.flo.health/hc/en-us/articles/360015313191-How-do-I-log-the-start-end-of-my-period-or-edit-a-logged-one
11. Clue support, colours in the cycle view (search summary only): https://support.helloclue.com/hc/en-us/articles/7955444726164-What-do-the-different-colors-in-the-Cycle-View-mean
12. Clue, hiding predictions for irregular cycles: https://helloclue.com/articles/about-clue/new-in-clue-turning-off-predictions-for-irregular-cycles
13. Clue support, leaving out an unusual cycle (search summary only): https://support.helloclue.com/hc/en-us/articles/215935083-What-if-an-unusual-cycle-is-making-my-Clue-estimates-inaccurate-
14. Oura, "new app experience": https://ouraring.com/blog/new-oura-app-experience/
15. 9to5Google, Oura app redesign (20 Oct 2025): https://9to5google.com/2025/10/20/oura-app-redesign/
16. Oura, Health Panels: https://ouraring.com/blog/health-panels/
17. WHOOP, Healthspan (search summary only): https://www.whoop.com/us/en/thelocker/healthspan/

Earlier Shred documents used: `docs/flo-comparison.md`, `docs/comparison-natural-cycles.md`,
`docs/design-comparison-marquette.md`, `docs/ux-clean-2026-12-11.md`, `docs/ux-sweep-2026-12.md`.
