# Audit 05 — Mind, sleep and recovery, cycle, behaviour intelligence

22 Dec 2026 · branch `claude/five-star` · read-only audit. Nothing in the app was changed. No tests, builds or browser runs were done.

How to read this: plain statement first, code reference in brackets or in the right-hand column. "[J]" means the code itself labels the number as the builder's judgement. "[Q]" means the code labels it as QK's own line. "Not checked" means I did not open that code.

---

## 1. In one page

The ten findings that matter most, most serious first.

1. **The low-mood safety net has gaps and two rules that disagree.** The care card in Mind only appears after three days in a row on the *lowest* face. A fortnight of "Low" (face 2) never triggers it (`js/mood.js:26, 67–72, 88–92`). A second rule does look at two weeks, but the Mind screen throws its card away, and because that card is returned first, no other tool card shows that day either (`js/helpnow-ui.js:99`, `js/mind-adapt.js:112`). A third rule on Home does show a support card, but only when 80% of at least 7 logged days are on the two lowest faces (`js/brain-signals.js:296–303`, `js/brain-today.js:151`). The code comment cites "more than half the days" and then uses 80%. A clinical psychologist needs to pick one rule.

2. **No mental-health helpline for the UAE or Pakistan.** The crisis numbers are ambulance and police only (998/999, 1122/15). The UK has Samaritans and the US has 988. Canada, Australia, Germany, India and Singapore are marked "not yet checked" (`js/safety.js` NUMBERS; `js/helpnow.js` `unchecked: true`). The file says "check these against the official sources before every release". Last checked 6 Dec 2026.

3. **Muhammad's "AI" replies need a server and a key that this build does not point to.** `CHAT.endpoint` is empty and the photo endpoint it falls back to is empty (`js/cloud-config.js`, `js/foodphoto.js`, `js/chatui.js:32`). There is no chat function in `supabase/functions` (only `food-vision`). Without `tools/chat-assistant.mjs` running with an AI key, every reply comes from fixed rules on the phone (`js/chatui.js:433–443`, `js/chatbot.js:519`). That is safe, but it is not the intelligence QK describes. Push to a closed app is also off: the push key is empty (`js/cloud-config.js` `PUSH.vapidPublicKey: ''`).

4. **When the model does run, it is told little about the person.** The brief it gets has goal, calories, protein, weight trend, scores, programme, sore areas and rough days, capped at 1,500 characters (`js/chatbot.js:165–207`). It has no mood, no sleep detail, no cycle, no conditions or medicines, no stated barriers and nothing from the memory store. It cannot act like the clinic team in one place.

5. **Cravings and irritability are collected and then go nowhere.** Cravings are logged in three places: the cycle log (`js/cycle/model.js:20`), the brain's daily check-in 0–3 (`js/brain-checkin.js:2, 30`) and the pattern finder (`js/brain-patterns.js:26`). No rule reads them (`js/brain-rules.js` has no cravings or irritability rule; grep confirmed). No file in `js/` gives any cravings advice: not Muhammad's knowledge, not nutrition, not the cycle screen. QK asked how the app acts on cravings. Today it records them and, after six weeks, may say they "often" follow short nights.

6. **The cycle changes training only by an offer, and changes nothing else.** On a low-energy or painful day she is offered a lighter session: 5% less weight and one set fewer on the extras (`js/cycle/energy.js:31, 47–53`). The daily brain has a second, separate offer for period cramps (`js/brain-rules.js:115`). Both wait for her tap. That caution matches the evidence the code cites (McNulty 2020, Colenso-Semple 2023). But cycle data never reaches food targets, cravings help or mood support. Skin gets a label only (`js/cycle/skintags.js`). Heavy flow on its own triggers nothing that day (`energy.js:33–39` reads energy and pain only); a doctor line appears after two such cycles (`js/cycle/doctorchecks.js:104–105`).

7. **All cycle health wording is still "awaiting clinician review", and everything is switched on.** Comfort suggestions, premenstrual patterns, doctor checks, pregnancy, midlife and the companion all carry that status in code (`REVIEW_STATUS = 'awaiting_clinician_review'` in `comfort.js:17`, `premenstrual.js:29`, `doctorchecks.js:30`). Every rule for PCOS/PMOS, thyroid, contraception and irregular cycles is marked "[J]: needs QK's sign-off" (`js/cycle/status-rules.js:3`). All flags default to on (`js/cycle/flags.js:8–27`); research ones also need her research consent (`flags.js:53–63`). Many file headers still say "default OFF", which is now untrue. The app also prints a "Likely ovulation window" from LH strips (`js/hormones.js:103–111`). That is fertility-adjacent, whatever the disclaimer says.

8. **Mind does not yet learn what helps.** The code that scores whether a tool helped exists but is never called (`js/mind-adapt.js:171–205`; only `offer`, `respond`, `outcome` are used). The `useOutcomes` switch is read by nothing. The Mind screen calls the matcher with no context, so the "HRV is low" and "journal sounds worried" triggers can never fire from the screen (`js/helpnow-ui.js:99`). On the training side, the record of whether a plan change went well is "shadow" by design and never changes a plan (`js/brain-outcomes.js:17`).

9. **Weekly Recovery is built as QK decided. The numbers under it are untested.** Only full four-answer check-ins count, three or more days are needed, "your usual week" is a separate line and sleep is shown beside it, never subtracted (`js/scores.js:78–92`, `js/lg-core.js:266–301`). The weights, the three-day minimum, the bands (75 and 50) and the ±5 line are labelled as QK hypotheses, "not validated" (`lg-core.js:254–257, 285, 294`).

10. **A screening questionnaire sits inside a coaching app, and several mind and body claims rest on judgement.** PHQ-9 and GAD-7 with published cut-offs are in the app (`js/braincheck.js:54–64`). The words never name a condition, but a regulator may still read this as screening. Therapist sign-off is open. Binaural "brainwave" tones are offered with honest but thin evidence (`js/sukoon.js:14–26`). Camera HRV is an estimate; the app has a chest-strap comparison tool but no validation data of its own (`js/vitals.js:34–39, 352`). Most thresholds in mood, mind-adapt, sleep labels and readiness are [J].

---

## 2. What exists

### Mind

| Feature | Takes in | Works out | Changes elsewhere | Remembers | Evidence |
|---|---|---|---|---|---|
| Daily mood check | Face 1–5, energy, note up to 120 chars | Run of lowest-face days; simple patterns after 14 logged days (training vs rest days, under vs over 6 h sleep) | Feeds the brain's mood signal and patterns | `S.moodLog` (400 days), `S.moodCare` | `mood.js:26, 67–92, 128–144` |
| Low-mood care card | 3+ lowest-face days in a row | Shows care card with "I need support" | Coach sees a count of low days only, and only if she ticks sharing | `S.moodCare`, `S.mindShare` | `mood.js:88–102`; `dash.js:220–224` |
| Two-week support card (Home) | Mood log, last 14 days | 7+ days logged, 80% on two lowest faces | One card on Home, first in line; cannot be switched off | none extra | `brain-signals.js:296–303`; `brain-today.js:151`; `brain-today-ui.js:83` |
| Matched tool offer (Mind) | Mood log, check-ins, note text | One tool: talk, breathing, worry, small step | Nothing. "Talk" is suppressed in Mind | `S.mindTools` (snooze, off) | `mind-adapt.js:28–35, 107–124`; `helpnow-ui.js:99` |
| Help now | Country from profile or choice | Local numbers; seven options that work offline | Draft text to a trusted person (never sent by the app) | `S.help.country` | `helpnow.js:40–63`; `safety.js` |
| Urgent-note check | Any free text (mood note, journal, worry, food note, workout note) | Crisis or distress words, EN and Roman Urdu | Shows the help card; nothing sent or stored | nothing | `urgent-note.js:1–22` |
| Weekly quick check, PHQ-9, GAD-7 | Questionnaire answers | Published bands; item 9 > 0 shows support | Advice lines only | `S.brainCheck.mood` | `braincheck.js:50–92` |
| Mind check after poor days | Sleep quality or stress 5+ on 2 of 4 days | Asks how she is; replies with her own good news | Support card if "struggling" | `S.mind` | `mind.js:10–25` |
| Peace / Sukoon | Tension before and after, minutes, pattern | Paced breathing; optional tones; optional recitation and dua | Support sheet first at tension 9–10 | `S.calmPrefs` | `sukoon.js:130–160`; `calm.js:36–49` |
| Faith content | Her choice | Shown only if chosen; "secular" removes all faith text | — | `S.prefs.secularCalm`, `S.calmPrefs.quran/dua` | `calm.js:41–49` |
| Worry time, grounding, journal, gratitude | Text | Parks worries to a 15-minute slot; 60-second grounding | — | Keys not checked | `mind.js:65–120`; `reflect.js:9–43` |
| Your week, wind-down, return card | Mood log | Describes the week without judging; welcome-back after 7+ days | — | — | `mind-week.js:1–10`; `mind-return.js:1–10` (headers only) |

### Sleep and recovery

| Feature | Takes in | Works out | Changes elsewhere | Remembers | Evidence |
|---|---|---|---|---|---|
| Sleep resolver | Watch nights; hours typed in check-in; nights typed on Sleep screen | One figure per wake day. Recorded wins, a correction replaces it, never added | Every screen that shows sleep hours | `S.health.data.nights`, `S.readiness[].sleepH`, `S.sleepLog.nights` | `daily-inputs.js:1–20`; `sleep-core.js:4–12` |
| Sleep screen | 14 nights | Usual night (median of 28 days, 10+ nights), bed-time spread in four groups, 7 h adult line, doctor line after 4 weeks under 6 h | Nothing. It does not touch Recovery or Today | `S.sleepLog` (not synced) | `sleep-core.js:19–36` |
| Morning check-in | Four answers 1–7, or one tap Great/OK/Rough | One-tap is stored as an estimate and kept out of trends and scores | Today's plan (as an offer), brain signals | `S.readiness` | `readyone.js:8–31` |
| Readiness → today's load | Today's check-in; her own history after 10 answers | rest / easy / normal / ready. Easy = 5% off and one set fewer on extras; rest = 10% off | Held as an offer until she accepts (since 22 Dec) | `S.readyOffer`, `S.checkin` | `personal.js:47–69`; `app.js:1033–1048` |
| Weekly Recovery score | Full check-ins, last 7 days | 0–100, three bands; separate "usual week" line; separate sleep line | Health score (25% weight) | computed | `scores.js:78–92, 169`; `lg-core.js:254–301` |
| Camera HRV and heart rate | Fingertip on camera, 1 or 2 minutes | RMSSD estimate, 7-day average | Brain HRV signal | `S.vitals`, `S.validation` | `vitals.js:25–39, 59, 352` |
| Apple Health signals | Sleep, resting HR, HRV | "Clearly off your normal" → may make today lighter, never more | Today card | `S.health` | `health.js:199–212` (start only) |

### Cycle (separate encrypted store on the phone)

| Feature | Takes in | Works out | Changes elsewhere | Remembers | Evidence |
|---|---|---|---|---|---|
| Log | Period start/end, flow, flow impact, pain, pain impact, energy, mood, cravings, sleep, appetite, bloating, breasts, headache; midlife and pregnancy groups | — | Feeds everything below | `periods`, `days` | `cycle/model.js:16–63, 86` |
| Next-period range | Her own last 6 cycles | Date = last start + median; range ±1.2 × spread | Calendar; companion timing | — | `cycle/predict.js:1–33` |
| Phase information | Logged bleeding; band temperature (research) | "Menstruation" when observed; otherwise "Not enough data". No day-14 guess | Nothing. No training or food advice by phase | — | `cycle/phase.js:1–34` |
| Energy days | Today's energy and pain; her own 3-cycle pattern | Offer: lighter session, or rest when pain is severe | Today's load ×0.95 after her tap | `energyDays.done`; `localStorage shred_energy_lighter` | `cycle/energy.js:31–88`; `app.js:1055` |
| Comfort suggestions | Moderate or severe pain | Heat, gentle movement, warm drink; ordered by what helped her | — | `comfort.tries` | `cycle/comfort.js:22–67` |
| Premenstrual pattern | 3 cycles of symptom logs | Symptoms clearly higher before than after (rule adapted from C-PASS) | Note before next period; PMDD line if mood is in the pattern | `premenstrual.done` | `cycle/premenstrual.js:1–50, 95–122` |
| Doctor checks | 6 months of logs | Seven checks against FIGO, ACOG, NICE figures | "Worth talking to a doctor" card; summary for a doctor | — | `cycle/doctorchecks.js:10–50` |
| Situations | Contraception, pregnant, postpartum, perimenopause, PMOS/PCOS, thyroid, irregular | What is shown and what is paused | Pregnancy stops calorie cuts and plan increases | `situation`, `setup` | `cycle/status-rules.js:7–59`; `nutrition.js:1464`; `brain-rules.js` safety.pregnancy |
| "You told us" | Her own statement about sleep before periods | Shown as stated, never as detected | Optional reminder on a date she sets | `stated` | `cycle/stated.js:1–40` |
| Skin tag | Logged periods | Label on a skin check: period / premenstrual / other | Skin check history only | in memory | `cycle/skintags.js:1–14` |
| LH and PdG strips | Strip results | "Likely ovulation window" 0–2 days after a positive LH | Cycle card | hormone store | `hormones.js:22, 103–111` |

### Behaviour intelligence

| Feature | Takes in | Works out | Changes elsewhere | Remembers | Evidence |
|---|---|---|---|---|---|
| Daily brain | ~35 signals with her own 28-day baselines | Rules in six tiers; max 2 plan changes and 3 cards a day; no flip within 3 days; Undo | Today's load, volume, cards | `S.dayBrain` | `brain-rules.js` CAP; `brain-today.js:1–14, 88–112` |
| Self-report hold-back | Check-in-only evidence | Lighter session becomes an offer, not a change | — | `S.dayBrain.offers` | `brain-today.js:88–92`; `brain-rules.js:105` |
| Your patterns | 6 weeks of logs or 2 cycles | Links that repeat 3+ times, 60%+ of the time; banned-word check | Pattern and heads-up cards | computed | `brain-patterns.js:14–28` |
| Muhammad chat | Her message; short profile brief | Fixed safety routes first; then model reply if a server exists; else rule reply | Hands over to QK for nine reasons | chat history | `chatbot.js:29–55, 165–276, 519–541` |
| Weekly promise and comeback | Sessions | Weeks kept; smallest step after time off | Coach flag | `S.commit` | `motivate.js:1–8, 22–63` |
| "What got in the way?" | Confirmed skips only | One optional question; "just today" or "going forward" with preview and undo | Plan, only on her accept | `S.barrier` (not synced) | `barrier.js:1–16` |
| Reward loop | Workout log | Lifted weight, streak, badges at 3, 7, 14… days | Share card, spoken line | — | `reward-loop.js:10, 38–44` |
| Coach habits | Habits QK assigns | Ticks; some auto-ticked from steps or food log | Coach sees 14 days | `S.habits` | `habits.js:1–11` |
| Reminders | Her choices | Local notifications by channel; calendar file for training days | Lock screen shows no detail by default | — | `localnotify.js:16–34`; `reminders.js:1–6` |
| Language and address | Age, sex, language of her message | "aap" for all women and men over 30; slang only for men 30 and under | Muhammad's lines | — | `assist-i18n.js:95–120`; `chatbot.js:210–217` |

---

## 3. Intelligence — what is personal and what is not

**Her own facts that do change the output**

- Her own 28-day normal for HRV, resting heart rate, sleep, mood and check-in answers. Rules fire on distance from her normal, not a population number (`brain-signals.js` baselines; `personal.js:35–41` needs 10 answers).
- Heart medicines switch off the HRV and heart-rate rules (`brain-signals.js:456–457`).
- Pregnancy, breastfeeding, under-18, Ramadan, shift work and heat each change rules or wording (`brain-rules.js` tier 1 and tier 6 variants; `nutrition.js:1464, 1545`).
- A fluid limit, kidney or heart flag removes "drink water" from the small steps; "seated only" swaps standing steps (`helpnow.js:68–74`).
- Her own cycle lengths set her period range; her own answers order the comfort list (`predict.js`; `comfort.js:62–66`).
- Age and sex set how Muhammad addresses her (`assist-i18n.js:113`).
- Her country sets which emergency numbers show (`helpnow.js:43–47`).

**Her own facts that are collected but do not change anything**

- Cravings and irritability (see finding 5).
- Cycle symptoms other than energy and pain: mood, sleep, bloating, headache, appetite. They feed pattern text only.
- Heavy flow on the day.
- Whether a Mind tool helped. Asked, stored, never used to choose the next tool (finding 8).
- Whether a plan change went well. Stored in shadow, never read by the decision (`brain-outcomes.js:17`).
- PCOS/PMOS, thyroid, endometriosis. PMOS and thyroid change what the cycle screen shows (`status-rules.js:49–55`). They do not change training, food or supplements from the cycle side. Endometriosis is not a named option in `js/cycle/` at all (grep). In chat, "pcos" and "thyroid" hand over to QK (`chatbot.js:29–55`).
- Stated barriers stay inside the barrier flow and are not given to Muhammad or the brain (`barrier.js:15–16`; `chatbot.js:165–207`).
- Mood, sleep and cycle are not in the model's brief.

**Judgement call for QK:** the app is cautious by design. Nearly every health-adjacent change is an offer she must accept. That is defensible for a device regulator and kind to the user. It also means the app often knows something and does little with it.

---

## 4. Cross-effects

| From → to | What happens | Code path | Gap |
|---|---|---|---|
| Sleep → training | Under 5 h: 5% lighter and an early-night card. Under 6 h: bedtime card only. Low HRV with short sleep: lighter and less volume | `brain-rules.js` recovery rules → `brain-today.js planAdjust` → `app.js:1055` | Self-reported sleep alone only makes an offer |
| Sleep → Recovery score | None. Sleep is a line beside the number | `scores.js:82–83` | As QK decided |
| Sleep → mood | Pattern line after 14 days: "mood on short-sleep days" | `mood.js:128–144` | Words only |
| Stress → training | Stress 6–7 of 7: lighter session and a Sukoon card | `brain-rules.js:74` | Stress from a one-tap "Rough" is 5, so it does not reach this rule |
| Mood → training | Low mood never changes the plan. Card only | `brain-rules.js:82` | Correct; a psychologist should confirm |
| Mood → coach | Count of lowest-face days, only with her consent | `mood.js:99–102`; `dash.js:220–224` | Coach is not told about a fortnight of "Low" |
| Cycle → training | Offer only, 5% lighter; two separate offer paths | `energy.js`; `brain-rules.js:115`; `brain-today.js:195` | She could be asked twice on one day (Cycle card and Home card). Not tested |
| Cycle → nutrition | Pregnancy and breastfeeding stop calorie cuts. Irregular cycles for 3 months plus low intake show an "eating enough?" card | `nutrition.js:1464`; `status-rules.js:62–73` | Nothing for cravings, appetite, heavy bleeding or iron |
| Cycle → skin and hair | Skin checks get a cycle label | `skintags.js` | No advice changes |
| Cycle → sleep | Wind-down offer before a period, only with research consent and a narrow range | `sleepoffer.js:1–10` | Rarely fires by design |
| Cycle → mood support | PMDD note when mood is in her premenstrual pattern | `premenstrual.js:52, 103` | Cycle mood entries do not reach the Mind mood log |
| Training load → cycle | 5+ training days a week and low energy intake feed the irregular-period card | `status-rules.js:62–73` | All [J] |
| Food → recovery | Low energy availability (under 30 kcal per kg fat-free mass): eat-enough card, less volume | `brain-rules.js` safety.low-energy | Needs food logging |
| Any signal → Muhammad | Almost none. He sees scores and sore areas | `chatbot.js:165–207` | Largest missing link |

**Where two systems can disagree**

- **Three low-mood rules** with three thresholds (finding 1).
- **Three "how ready are you" systems**: the weekly Recovery number, the morning check-in level (`app.js:1041–1048`), and the brain's rules. A person can see "Feeling well" for the week and an offer to go lighter today. This is honest, but the screens do not explain it.
- **Two cycle lighter-day offers** from two engines with separate "done today" memory (`energyDays.done` vs `S.dayBrain.offers`).
- **Two mood logs for women**: the Mind face and the cycle "Mood" category. They are never compared.
- **Streak language**: the reward screen says "Day 1 of a new streak" (`reward-loop.js:38`) while the barrier and wins code promise "no streaks, no shame" (`barrier.js:15`, `wins.js:14`).
- **Stacked reductions**: readiness, cycle lighter day, Ramadan, return-from-break and the brain all pass through one combine step (`app.js:1055`). I did not read `personal.combine`, so I cannot say whether 5% + 5% + 10% stack or the lowest wins.

---

## 5. Against the specialist

**Clinical psychologist**

- Works: no diagnosis words anywhere I read; crisis text is caught on the phone before any network call (`chatui.js:223–229`); help works offline; notes are never quoted back or sent (`urgent-note.js:10–12`); mood never changes training; faith content is strictly opt-in; the journal carries a stop-if-worse caution (`reflect.js:43`).
- Partial: the run-of-low-days logic (finding 1). PHQ-9 item 9 leads to a support line, but the line for the UAE and Pakistan is an ambulance number.
- Missing: a signed-off escalation rule; a local helpline; any follow-up after someone taps "I need support" beyond a coach flag (`dash.js:220–222`); `talk.js` has `STAFFING = null`, so "Talk to a person" has no stated cover hours.
- Only a clinician can settle: whether PHQ-9 and GAD-7 belong in the app; the 3-day, 14-day and 80% numbers; the wording of every support card.

**Sleep scientist / neuroscientist**

- Works: one sleep figure per day with clear rules; naps not added; regularity bands from a named study (Huang 2020); the 7-hour line from the AASM consensus; honest "no brain scan" text (`braincheck.js:122`).
- Partial: HRV from a fingertip camera is called an estimate and compared with her own readings, which is the right use. No accuracy figure is shown because none exists yet.
- Beyond the method: binaural beat goals named by brainwave band (`sukoon.js:22–26`). The app says evidence is weak, but offering a "Theta" tone for anxiety still implies an effect.
- Missing: no insomnia pathway beyond "talk to a doctor" after four weeks; no caffeine, light or nap plan built from her own data beyond tip cards; no direct WHOOP, Oura or Garmin link (roadmap; not re-verified).
- Uncited or [J]: 5 h and 6 h rule lines, 6.5 h habit-card line, 14-night list, 10-night minimum, 20-minute band, 4-week doctor line, the Recovery formula itself.

**Gynaecologist / cycle specialist**

- Works: no day-14 guessing; no phase-based training; ranges, not dates; clear pauses for contraception, pregnancy, postpartum and perimenopause; doctor checks tied to FIGO, ACOG and NICE; "not contraception" stated; red flags shown with comfort suggestions (`comfort.js:32–39`).
- Partial: the "about 8 in 10" range was measured on 144 women with fairly regular cycles in one US study (`predict.js:26–29`). The wording says so. The roadmap notes it does much worse for irregular cycles; I did not re-run that.
- Missing: endometriosis as a declared condition; any same-day response to heavy bleeding; iron or food guidance around heavy periods; cravings support; a link from her cycle mood to Mind.
- Risk: the LH "Likely ovulation window" and band-temperature estimate. Both are labelled research and need consent. A regulator may still treat them as fertility features.
- Only a clinician can settle: all `awaiting_clinician_review` wording; all [J] status rules; the adapted C-PASS rule, which the code admits was calibrated on a different scale (`premenstrual.js:4–6`).

**Behaviour-change specialist**

- Works: one question a day; confirmed misses only; smallest-step comeback; changes need consent and have Undo; caps stop the plan flip-flopping; lock screen hides detail.
- Partial: adaptation to adherence exists for training (weekly promise, comeback, habit stacking card when off target, `brain-rules.js:138`). It does not exist for Mind or cycle logging.
- Missing: learning from outcomes (finding 8); closed-app nudges without a server; barrier answers shaping tone elsewhere.
- Tension: streak badges against the "no streaks" promise.

---

## 6. Ease

- **Cycle screen is long.** One render call stacks banner, today block, companion, premenstrual, phase, glance, history, hormone card and more (`cycle/ui.js:263–264`). Many cards carry a paragraph of caveats. The caveats are honest; there are too many on one screen.
- **Offer texts are wordy.** Example: the severe-pain card is four sentences with three choices (`energy.js:52`). The pattern card quotes counts inside a 30-word sentence (`energy.js:62`).
- **Flag descriptions read like lab notes.** "Unvalidated. In synthetic tests, about 1 in 4 people with no real pattern still got one" (`flags.js:11`). True, but hard going for a user.
- **Jargon that reaches the screen:** "RMSSD" (`vitals.js:352`), "PdG", "LH strip" (`hormones.js:18`), "PMOS, previously called PCOS" (`status-rules.js:15`), "Sukoon" with no gloss in the stress card (`scores.js:90`).
- **Two places ask about the same morning.** The four-question check-in and the brain's extra check-in (ill, irritability, cravings, breakouts, cramps) are separate (`brain-checkin.js:2`). Add the cycle log and a woman on her period may answer three forms.
- **Help now offers seven options** (`helpnow.js:55–63`). For someone in distress, that is a lot to read. "I need help now" is first, which is right.
- **Recovery's empty state is clear:** "Answer all four morning questions: it takes four taps" (`scores.js:86`). Good pattern to copy elsewhere.
- **Cycle screen is English only** (roadmap; I did not verify the whole screen).

---

## 7. Ranked fixes

| # | Fix | Size | Code alone? | Needs from QK |
|---|---|---|---|---|
| 1 | One low-mood rule. Count face 1 and 2; one two-week definition; stop the "talk" card hiding all other cards in Mind | Small | Yes, once the rule is chosen | Psychologist to pick thresholds and wording |
| 2 | Add verified mental-health lines for the UAE and Pakistan; verify or remove unchecked countries | Small | No | Official numbers, checked by a person |
| 3 | Decide where Muhammad's model runs. Deploy the chat server or a Supabase function; set `CHAT.endpoint`; set push key | Medium | No | Server, AI key, cost and privacy decision |
| 4 | Widen the model brief with consent: recent sleep, mood trend (not notes), declared conditions, stated barriers. Keep cycle out unless she opts in | Medium | Mostly | Privacy decision; DPA wording |
| 5 | Give cravings a response: a kind, non-diet card (eat regularly, protein and fibre, planned portion of what she wants, no "burn it off"). Add a rule that reads the signal | Medium | Yes for the rule | Nutritionist and eating-disorder-aware review of wording |
| 6 | Heavy-flow day: same-day card with the urgent line and an easier-session offer; link repeated heavy flow to a "ask your doctor about iron" line | Small | Yes | Gynaecologist wording |
| 7 | Clinician review pass on all `awaiting_clinician_review` text and all [J] cycle rules; then update or remove the "prototype" labels and the stale "default OFF" headers | Large | No | Gynaecologist time |
| 8 | Wire up Mind learning: call `score/tally`, pass HRV and journal context into `offer()`, or delete the dead code and say the app does not learn yet | Small–medium | Yes | Decision: learn or remove |
| 9 | Merge the two cycle lighter-day offers into one, with one "done today" memory | Small | Yes | — |
| 10 | One morning form. Fold irritability, cravings and cramps into the main check-in as optional taps | Medium | Yes | Design choice |
| 11 | Settle streaks: keep them and drop the "no streaks" promise, or change the reward wording | Small | Yes | QK's call |
| 12 | Explain on screen why the weekly Recovery number and today's offer can differ | Small | Yes | — |
| 13 | Add endometriosis as a declared condition with paused estimates and doctor-first wording | Small | Yes | Gynaecologist wording |
| 14 | Decide whether PHQ-9, GAD-7, LH windows and binaural tones stay before any regulator submission | — | No | Regulatory advice |
| 15 | Collect paired camera-vs-strap HRV readings using the tool already in the app, and publish the error | Medium | No | Chest strap, 30+ people |
| 16 | Cut Cycle screen text: one-line caveat with "more" link; shorter flag descriptions | Medium | Yes | — |

---

## 8. Not checked

- **Not run:** any test, the app on a phone, a browser, or the chat server. Everything above is from reading code.
- **Not opened or only headers read:** `js/sleep-ui.js`; most of `js/health.js` and `js/hr.js` (HRV maths); `js/helpnow-ui.js` outside lines 88–126; `js/calm.js` session flow; `js/mind-winddown.js`, `mind-plus-ui.js`; `js/muhammad-safety.js` word lists; `js/muhammad-knowledge.js` content (grep only); most of `tools/chat-assistant.mjs`; `js/cycle/ui.js` (904 lines, a few lines read); `js/cycle/store.js` (encryption not verified); `patterns.js`, `wearables.js`, `eval.js`, `checkins.js`, `evidence.js`, `tempshift.js`, `ahead.js`, `calendar.js`; bodies of `pregnancy.js`, `midlife.js`, `companion.js`, `nudges.js`, `adjust.js`; `js/habits-ui.js`; bodies of `barrier.js`, `adapt.js`, `motivate.js`; `js/personal-model.js`; `js/bodyload.js`; `js/brain.js` (brain games); `js/owner.js`; `js/sync.js` beyond a grep; `tests/privacy-payloads.test.mjs`; `docs/roadmap/coaching.md`.
- **Not settled by what I read:** whether a one-tap "Rough" (estimate values) can fire brain rules such as soreness; how `personal.combine` stacks several reductions; whether both cycle offers really appear on the same day; where the "Quran" button sits in Mind; storage keys for worry time and the journal; whether the whole app, or only Muhammad's lines, is translated into Urdu.
- **Taken from the roadmap, not re-verified:** no direct WHOOP/Oura/Garmin link; the 57.8% in-range figure for irregular cycles; Cycle screen being English only.
- **Outside code:** every clinical judgement. A psychologist, a gynaecologist and a sleep clinician must review wording and thresholds. Real users must show whether offers are accepted and whether they help.
