# Keeping Shred users engaged: evidence-based options

Date: 15 December 2026
Author: Claude (research agent), for QK
Status: options for the owner to choose from. Nothing here is built.

---

## 1. The problem in one paragraph

In our 100,000-person, 3-year simulation, 65% of people who missed their goal stopped using the app in the first 6 months. Another 25% stopped between months 6 and 18. These are **simulated numbers, not real user data**. They tell us where to look, not how big the real problem is.

Early drop-off is normal for health apps. That does not make it fine. A paying user who leaves in month 2 is lost revenue.

What the research says about the size of the problem:

- Eysenbach called this the "law of attrition": in digital health, a large share of people stop using the tool before the end. He argued it should be measured and studied, not hidden. (Eysenbach 2005, PMID 15829473, doi:10.2196/jmir.7.1.e11)
- Across 17 studies of apps for long-term conditions, about 43% of people dropped out (95% CI 29–57%). Real-world (observational) studies showed more dropout than trials. (Meyerowitz-Katz 2020, PMID 32990635, doi:10.2196/20283)
- In 93 popular mental-health apps, a median of only 3.9% of installers were still using the app on day 15, and 3.3% on day 30. (Baumel 2019, PMID 31573916, doi:10.2196/14567)
- In an alcohol app with 19,233 users, half had gone quiet (7+ days with no use) by day 22. About 57% were "fast disengagers". (Bell 2020, PMID 33306026, doi:10.2196/23369)
- In a physical-activity app with 41,207 users, over 60% used it for 6+ months. Taking a break and coming back was common: median time to the first break was 18 weeks. (Lau 2022, PMID 36438245, doi:10.3389/fpubh.2022.914433)

**So what:** the first 3–4 weeks are where most people decide. The Lau study also shows that "stopped" is often "paused". A good comeback route matters as much as a good start.

---

## 2. How to read this note

For each option you get:

- **What it is** in plain English
- **How it would look in Shred**
- **Evidence:** expected effect and how strong the evidence is
- **Risks**
- **Effort:** small (days), medium (1–3 weeks), large (a month or more)

Evidence grades I use:

- **Strong:** several randomised trials or a meta-analysis of them
- **Moderate:** one or two good randomised trials, or a meta-analysis with mixed results
- **Weak:** observational data, small studies, or theory
- **Our judgement / convention:** no verified source. Read it as opinion.

All sources were fetched from PubMed on 15 December 2026. Most studies are about walking, weight loss, alcohol or mental health, not strength coaching. None were done in the UAE or Pakistan. Expect the real effect in Shred to differ.

---

## 3. The options

### Option A. Push notifications: how many, when, and how smart

**What it is.** Reminders sent to the phone. A "just-in-time adaptive intervention" (JITAI) is a reminder sent only when it is likely to help, for example when the person has been sitting a long time or has a session planned.

**How it would look in Shred.**
- At sign-up, the user picks a reminder window (for example, "evenings after 6 pm").
- Reminders are tied to the plan: "Leg day is today. 35 minutes. Tap to start."
- No reminder if the user has already trained or opened the app that day.
- A daily cap, quiet hours, and an easy "fewer reminders" button.

**Evidence.**
- In a micro-randomised trial (each day, each person was randomly sent a reminder or not), a reminder made people **3.5 times more likely to open the app in the next hour** (95% CI 2.91–4.25). The effect held over 30 days. **But** people who got daily reminders did not stay with the app longer overall than people who got none. (Bell 2023, PMID 37294612, doi:10.2196/38342) — Moderate.
- HeartSteps (a walking app, 44 adults, 6 weeks, up to 5 suggestions a day at times the user chose): a walking suggestion raised steps in the next 30 minutes by about 24% on average. At the start it was +107%. **The effect faded over the 6 weeks.** (Klasnja 2019, PMID 30192907, doi:10.1093/abm/kay067) — Moderate, small study.
- A review of 37 JITAI studies (6,939 adults) found gains of roughly +371 to +1,327 steps a day in supportive trials. But results varied a lot and study quality was weak. (Yang 2026, PMID 42761105, doi:10.3389/fpubh.2026.1934024) — Weak to moderate.
- A review of 99 health-app studies found that **personalised** push reminders were one of four features linked to better adherence across all health areas. (Jakob 2022, PMID 35612886, doi:10.2196/35371) — Moderate (review of mostly short pilot studies).
- In 70 trials of mental-health phone apps, trials that reminded people to use the app had lower dropout. (Linardon 2020, PMID 31697093, doi:10.1037/ccp0000459) — Moderate (association across trials, not proof).
- Timing matters: in a 6-week study with 189 people, how receptive people were to coaching messages depended on the person and the moment. (Künzler 2019, PMID 36159209, doi:10.1145/3369805) — Weak.

**What this means for "should we send more?"** Reminders reliably cause a short-term open. They do not, on their own, keep people for months. More reminders is not the answer. Better-timed, plan-linked reminders, with a cap, are.

**Risks.**
- Effect fades as people get used to reminders (HeartSteps above). More volume speeds this up. — Our judgement, consistent with Klasnja 2019.
- Annoyed users turn off notifications or delete the app. I found no good trial measuring this directly. — Our judgement.
- Apple: the App Store rules say push notifications must not be required for the app to work, and must not be used for marketing unless the user opted in. — Convention, from Apple's App Review Guidelines (not checked for this note; check the current wording before launch).
- Shred is a web app (PWA). On iPhone, web push only works once the user has added Shred to the Home Screen and given permission. Many users never do this. — Convention; check the current iOS behaviour before building.
- Local fit: Ramadan timings, prayer times and Friday afternoons change when people can train. — Our judgement.

**Effort.** Small for a capped, user-timed reminder. Medium for plan-linked "skip if already trained" logic. Large for a learning system like HeartSteps (Liao 2020, PMID 34527853, doi:10.1145/3381007).

---

### Option B. Coach contact: "supportive accountability"

**What it is.** A real person the user feels answerable to. Mohr's model says human support keeps people going because they feel accountable to a coach who is seen as **trustworthy, kind and expert**. Expectations should be clear, agreed with the user, and about the process ("3 sessions this week"), not only the outcome. The less self-motivated the person, the more support they need. (Mohr 2011, PMID 21393123, doi:10.2196/jmir.1602) — Theory model, not a trial.

**How it would look in Shred.**
- A short weekly check-in from QK (or a QK-trained coach) inside the app: one question, one piece of feedback, one goal for next week.
- The app flags who needs a human: missed 2 planned sessions, or no open for 5 days. QK sees a short list each day, not the whole user base.
- Templates in QK's voice so each message takes under a minute.

**Evidence.**
- 400 adults, weight loss: an app + tracker + scale alone vs the same plus coaching. At 6 months, coaching added about **2.0 kg** more weight loss. The app alone did not match the coached version. (Spring 2024, PMID 38744428, doi:10.1001/jama.2024.0821) — Strong single trial.
- 19,211 users in a blended (app + coach) weight programme: more messages **from users to coaches** went with more weight loss in one country. Messages from coaches alone did not. (Lehmann 2024, PMID 38848556, doi:10.2196/45469) — Weak (observational). Suggests two-way conversation matters more than broadcasting.
- Personal support alongside the app was one of the four features linked to better adherence across health areas. (Jakob 2022, PMID 35612886) — Moderate.
- Against this: 368 adults with prediabetes, a fully automated AI-led programme was **not worse** than a human-led one on a combined weight, activity and blood-sugar goal (31.7% vs 31.9%). (Mathioudakis 2025, PMID 41144242, doi:10.1001/jama.2025.19563) — Strong single trial. So a well-built automated coach can carry much of the load. The human adds most where motivation is low.

**Risks.**
- QK's time does not scale. Needs a clear triage rule and a cap on daily human messages. — Our judgement.
- If promised and not delivered, trust drops. Only promise what can be kept. — Our judgement.
- Messages must stay inside coaching. No medical advice in a chat. — Our judgement; ties to the regulatory rules in the business brief.

**Effort.** Medium (triage list, message templates, in-app inbox). Ongoing QK time: estimate 30–60 minutes a day per few hundred active users. — Our judgement, needs testing.

---

### Option C. Personalised feedback and self-monitoring

**What it is.** The user logs what they did (sessions, weights, steps). The app gives back short, personal feedback: "You lifted 5% more on squats than 4 weeks ago."

**How it would look in Shred.**
- One-tap session logging.
- A weekly summary every Sunday or Monday: what went well, one thing to change, next week's target.
- Progress shown against the user's own past, not other people.

**Evidence.**
- 122 studies (44,747 people): self-monitoring was the single technique that explained the most difference between healthy-eating and activity programmes. Programmes that paired self-monitoring with goals, feedback or review did better (effect 0.42 vs 0.26). (Michie 2009, PMID 19916637, doi:10.1037/a0016136) — Strong.
- In a gamification review in heart patients, "feedback" was the most important game element. (Yu 2025, PMID 39854099, doi:10.2196/64410) — Moderate, small number of trials.
- Personalising content to the user's needs was linked to better adherence. (Jakob 2022, PMID 35612886) — Moderate.

**Risks.**
- Logging feels like a chore. Keep it to one tap. — Our judgement.
- Body-weight feedback can feed unhealthy eating patterns. Avoid weight-loss pace promises; keep the focus on performance and habits. — Business brief rule.

**Effort.** Small to medium. Shred already logs sessions.

---

### Option D. Goal-setting in the first two weeks (onboarding)

**What it is.** Help the user set a specific, small, near-term goal on day 1, and make the first two weeks easy to win.

**How it would look in Shred.**
- Day 1: pick one process goal ("3 sessions a week, 30 minutes"), not only an outcome goal.
- Week 1 plan is deliberately light so the user completes it.
- Day 3 and day 7: short check-in. Day 14: first review and goal reset.
- Users who miss their goal get a smaller goal, not a lecture.

**Evidence.**
- Specific goals had a large effect on physical activity in insufficiently active adults (g = 1.11). Programmes **without** rewards did better than those with rewards (g = 1.30 vs 0.60). (Garstang 2024, PMID 38560998, doi:10.1123/jpah.2023-0340) — Moderate (large effect, but few and varied studies).
- Early app use (first 3 months) predicted weight loss in 2 of 3 countries, in 19,211 users. (Lehmann 2024, PMID 38848556) — Weak (observational).
- Half of users of one app had gone quiet by day 22. (Bell 2020, PMID 33306026) — Weak (one app). This is why the first three weeks matter.
- Habits take months, not weeks. In one study, a new health habit became automatic in about 106 days when done in the morning and about 154 days in the evening. (Fournier 2017, PMID 28650196, doi:10.1037/hea0000510) — Weak (single study). So support must run well past week 2.

**Risks.**
- Too easy a start can feel unserious for experienced lifters. Let them choose a "ready to go" track. — Our judgement.

**Effort.** Small to medium.

---

### Option E. Streaks and gamification

**What it is.** Game elements: streaks, points, levels, badges, challenges.

**How it would look in Shred.**
- **Weekly** streak ("weeks you hit your session target"), not a daily streak. Rest days are part of training.
- A "streak freeze" for illness, travel or Ramadan so one miss does not wipe the streak.
- Small milestones tied to real progress (first full week, first 4 weeks, a strength record).

**Evidence.**
- 16 trials (2,407 people): gamified programmes raised physical activity with a small-to-medium effect (g = 0.42). The effect after the programme ended was smaller (g = 0.15). (Mazeas 2022, PMID 34982715, doi:10.2196/26779) — Strong.
- 36 trials (10,079 people): gamified apps vs the same apps without games gave a trivial rise in steps (+489 a day) and small cuts in body fat (−1.9%). (Nishi 2024, PMID 39764571, doi:10.1016/j.eclinm.2024.102798) — Strong. The added value over a good non-game app is small.
- In a 12-month trial (1,062 high-risk patients), gamification added about +538 steps a day. (Fanaroff 2024, PMID 38583084, doi:10.1161/CIRCULATIONAHA.124.069531) — Strong single trial.
- I found no good trial on **streaks** alone. — Gap in evidence.

**Risks.**
- A broken daily streak can make people quit ("I've ruined it"). — Our judgement. This is why a weekly streak with a freeze is suggested.
- Pushing daily training can clash with recovery. — Our judgement.

**Effort.** Small (weekly streak + freeze). Medium for a fuller badge system.

---

### Option F. Coming back after a lapse ("fresh start")

**What it is.** A planned route back for people who have stopped. The "fresh start effect" is the idea that people are more willing to restart at new beginnings: a Monday, the start of a month, after Eid, after a birthday.

**How it would look in Shred.**
- The app notices a lapse (for example, no session for 7 days).
- It sends **one** kind, shame-free message, ideally timed for a Sunday evening or Monday: "New week. Want a lighter 2-session plan to get back in?"
- The plan resets to a lower level. Old progress stays visible.
- A small reward for the first session back.
- After a longer gap, offer a restart at the next "fresh start" date (1st of the month, after Eid, after Ramadan).

**Evidence.**
- Megastudy: 54 different 4-week programmes tested on 61,293 gym members. 45% raised weekly gym visits by 9–27%. **The best one gave small rewards for returning to the gym after a missed workout.** Only 8% of programmes had a clear effect after the 4 weeks ended. (Milkman 2021, PMID 34880497, doi:10.1038/s41586-021-04128-4) — Strong.
- Pausing and returning is normal. In 41,207 users of an activity app, the median time to restart after a first break was 12–32 weeks. (Lau 2022, PMID 36438245) — Weak (observational). A paused user is not a lost user.
- Gym attendance (and active commuting) falls by about a fifth across the work week, starting high on the first day of the week. This matches the fresh start effect. (Fast 2025, PMID 40537806, doi:10.1186/s12966-025-01785-w) — Weak (observational). Note: in the UAE the work week now starts on Monday; in Pakistan, also Monday. — Our judgement; check.
- A trial tested medicine reminders tied to "fresh start" dates. (Dai 2017, PMID 28196212, doi:10.1001/jamacardio.2016.5794) — The abstract was not available through PubMed, so I have **not** verified its result. Do not rely on it.

**Risks.**
- Too many "we miss you" messages feel needy. Cap at one per week, then one per month. — Our judgement.
- Guilt-based wording ("You're falling behind") can push people away. — Our judgement.

**Effort.** Small (lapse rule + one message + lighter restart plan). Medium if rewards are added.

---

### Option G. Social support and groups

**What it is.** Training with or against other people: a buddy, a small team, a group challenge, a community feed.

**How it would look in Shred.**
- Optional "training buddy": invite one friend; each sees the other's weekly target ticked off.
- Optional small team challenges (4–6 people) for a month.
- Women-only and men-only groups as a choice. — Our judgement, given the audience.

**Evidence.**
- STEP UP trial (602 adults, 24 weeks): all three social game designs raised steps. **Competition** worked best (+920 steps a day) and was the only one still clearly ahead 12 weeks after it ended (+569). Support (+689) and collaboration (+637) also helped during the programme. (Patel 2019, PMID 31498375, doi:10.1001/jamainternmed.2019.3505) — Strong single trial.
- Different people respond to different designs: in STEP UP, "extroverted and motivated" people responded only to competition. (Chen 2020, PMID 33052906, doi:10.1371/journal.pone.0239288) — Weak (secondary analysis). Let users choose.
- A weight-loss trial with a partner and game design found no extra weight loss over the control. (Kurtzman 2018, PMID 30003481, doi:10.1007/s11606-018-4552-1) — Moderate. Social features do not always help.
- Cochrane review of 88 studies: interactive social-media programmes **may** increase physical activity; little or no effect on several other behaviours. (Petkovic 2021, PMID 34057201, doi:10.1002/14651858.CD012932.pub2) — Moderate (low-certainty for many outcomes).

**Risks.**
- Moderation, privacy and body-image comparison. Body photos must not be shared by default. — Our judgement.
- Leaderboards can demotivate people near the bottom. — Our judgement.
- Under-18s in Performance Lab need parental consent; social features need extra care for them. — Existing Shred policy.

**Effort.** Medium (buddy). Large (teams, moderation, community).

---

### Option H. Money and commitment devices

**What it is.** Using money to keep people going: rewards for training, or a "pledge" the user loses if they miss (loss framing), or a refund for attendance.

**How it would look in Shred.**
- "Earn back" model: part of the monthly fee is credited back if the user hits their weekly target 3 of 4 weeks.
- Or a voluntary pledge the user sets themselves.

**Evidence.**
- 23 trials (6,074 adults): small incentives (about US$1.40 a day) raised steps by about +607 a day during the programme and +514 after it ended. (Mitchell 2020, PMID 31092399, doi:10.1136/bjsports-2019-100633) — Strong.
- Another review: incentives raised gym/class attendance (SMD 0.46). After incentives stopped, a small effect stayed (0.10). (Luong 2021, PMID 32672050, doi:10.1177/0890117120940133) — Moderate.
- Framing matters: rewards framed as a **loss** (money given upfront and taken away if the goal is missed) worked; plain gains and lotteries did not beat control. Effects faded after the programme. (Patel 2016, PMID 26881417, doi:10.7326/M15-1635) — Strong single trial.
- Combining gamification with loss-framed incentives gave the biggest effect (+868 steps a day) in a 12-month trial. (Fanaroff 2024, PMID 38583084) — Strong single trial.
- Deposit contracts (paying in your own money) were the least liked part of an online quit-smoking programme. (Dallery 2017, PMID 27923264, doi:10.1111/add.13715) — Moderate.

**Risks.**
- Cost to the business. Refunds cut revenue.
- Anything that looks like a bet or chance-based prize could be a gambling problem in the UAE and Pakistan. Avoid lotteries entirely. — Our judgement; needs legal advice.
- Apple's rules on in-app payments and refunds. — Convention; check before building.
- Effects tend to fade once the money stops.

**Effort.** Large (payments, rules, legal review).

---

## 4. Ranked shortlist for the owner (RECOMMENDATION)

Ranked by: strength of evidence × fit with a coach-led brand × effort × risk. The ranking is **our judgement** built on the sources above.

| Rank | Option | Why | Evidence | Effort |
|---|---|---|---|---|
| 1 | **First-14-days onboarding** with a small, specific process goal and an easy first week (Option D) + **weekly personal feedback** (Option C) | Most drop-off happens in weeks 1–3. Goals and self-monitoring with feedback have the strongest evidence. | Strong (Michie 2009; Garstang 2024) | Small–medium |
| 2 | **Lapse detection and a kind, lighter restart** timed for a Monday or a new month, with a small reward for coming back (Option F) | The best of 54 gym programmes rewarded coming back after a miss. Many "lost" users are only paused. | Strong (Milkman 2021) + weak observational | Small |
| 3 | **Capped, user-timed, plan-linked reminders** (Option A), with a holdout group so we can measure the real effect | Reminders reliably cause opens. Volume alone does not keep people. | Moderate (Bell 2023; Klasnja 2019; Jakob 2022) | Small–medium |
| 4 | **QK supportive-accountability check-ins**, triggered for at-risk users only (Option B) | Human contact is Shred's edge over generic apps. Coaching added clear benefit in a strong trial. | Moderate–strong (Spring 2024; Mohr 2011) | Medium + QK time |
| 5 | **Weekly streak with a freeze** and progress milestones (Option E) | Small but real effect; cheap. A weekly streak fits training and recovery. | Strong for gamification overall; no direct streak trial | Small |
| 6 | **Optional buddy / small team challenge**, user chooses supportive or competitive (Option G) | Competition kept effects after the programme ended in one strong trial. | Moderate | Medium |
| 7 | **Earn-back / loss-framed reward** (Option H) — only after legal advice | Works, but costly, legal risk, and fades when money stops. | Strong for effect; high business risk | Large |

**Suggested order to build:** 1 → 2 → 3 together (they share the same plan and lapse rules), then 4, then 5. Hold 6 and 7 until there is real retention data.

**Measure it properly.** Keep about 10–20% of new users on "basic reminders only" for the first 8 weeks, chosen at random, so we can see whether the new design actually keeps people longer. Bell 2023 is the warning: reminders lifted opens but not time in the app. — Recommendation; method follows Bell 2023 (PMID 37294612).

---

## 5. Recommended notification schedule, first 8 weeks (RECOMMENDATION)

Everything in this section is **our judgement**, informed by the sources above. There is no trial that sets an ideal number. Use the numbers as starting caps to test, not rules.

### Hard limits

| Rule | Weeks 1–2 | Weeks 3–8 |
|---|---|---|
| Max push notifications per day | 2 | 1 |
| Max per week (all types together) | 8 | 5 |
| Lapse ("come back") messages | Counted inside the caps above | Max 1 per week |
| Coach (QK) messages | Not counted; they go to the in-app inbox, with at most 1 push per week | Same |

### Quiet hours and local fit

- No pushes 22:00–07:00 in the user's local time zone (UAE and Pakistan users differ by 1 hour).
- If the user has turned on the faith option: no pushes in a 20-minute window around each prayer time, and none during Friday Jumu'ah (about 12:00–14:00).
- Ramadan mode (on by default during Ramadan for users who opt in): shift reminders to after Iftar; no pushes from Suhoor to midday.
- The user picks their own reminder window at sign-up. This follows HeartSteps, where users chose the times (Klasnja 2019).

### What gets sent, in priority order

1. **Planned-session reminder**, in the user's window, only on a planned training day, and only if they have not already trained. (Most useful.)
2. **Weekly summary** (Sunday evening or Monday morning): progress, one tip, next week's goal.
3. **Lapse message**: one after 2 missed planned sessions, one after 7 days with no session (timed for the next Sunday evening or Monday), one after 21 days, then monthly at the start of a month or after Eid. Then stop.
4. **Milestones** (first full week, first month, a new personal best). Shown in-app; push only if there is room under the cap.

Never send: marketing, sales offers or "upgrade" pushes unless the user has opted in to them separately (Apple rule, convention). No guilt wording. No body-weight numbers in a push (shown on the lock screen).

### Automatic back-off

- If the user ignores 3 reminders in a row, halve the rate for 2 weeks.
- If they ignore 6 in a row, drop to the weekly summary only, and ask once in-app: "Fewer reminders? Different time?"
- If they open the app themselves on most training days, reduce reminders: they no longer need them. (Bell 2023 found the reminder effect was weaker, though not significantly, in people already engaged.)

### Opt-out

- Ask for permission **after** the user sets their first goal, not on first launch, and explain what they will get: "1 reminder on training days, in your chosen window."
- Settings: one toggle per type (session reminders, weekly summary, coach messages, milestones), plus "Pause all for 1 week".
- Every push type must be turned off in one tap from settings. Shred must still work fully with all pushes off (Apple rule, convention).

---

## 6. Gaps and cautions

- **No retention data from real Shred users yet.** The 65% / 25% figures are from a simulation.
- **No study here is from the UAE or Pakistan,** and none is about strength coaching specifically.
- **No good trial on streaks alone,** and none that measures notification fatigue (turning off or deleting) directly.
- **"Fresh start" evidence is mostly observational;** the one trial found (Dai 2017) could not be checked.
- **Apple and iOS web-push rules** are stated as convention and must be checked against the current documents before building.
- Habit-formation timing (Fournier 2017) is one study; use the 106 vs 154 days figures as a rough guide only.

---

## 7. Sources (all fetched from PubMed, 15 December 2026)

| Topic | Source | PMID | DOI |
|---|---|---|---|
| Law of attrition | Eysenbach 2005, J Med Internet Res | 15829473 | 10.2196/jmir.7.1.e11 |
| App dropout, chronic disease | Meyerowitz-Katz 2020, J Med Internet Res | 32990635 | 10.2196/20283 |
| Mental-health app retention | Baumel 2019, J Med Internet Res | 31573916 | 10.2196/14567 |
| Attrition in phone-app trials; reminders | Linardon 2020, J Consult Clin Psychol | 31697093 | 10.1037/ccp0000459 |
| Engagement trajectories, Drink Less | Bell 2020, J Med Internet Res | 33306026 | 10.2196/23369 |
| Notification micro-randomised trial | Bell 2023, JMIR Mhealth Uhealth | 37294612 | 10.2196/38342 |
| HeartSteps micro-randomised trial | Klasnja 2019, Ann Behav Med | 30192907 | 10.1093/abm/kay067 |
| HeartSteps learning algorithm | Liao 2020, Proc ACM IMWUT | 34527853 | 10.1145/3381007 |
| JITAI review for activity | Yang 2026, Front Public Health | 42761105 | 10.3389/fpubh.2026.1934024 |
| Receptivity to coaching messages | Künzler 2019, Proc ACM IMWUT | 36159209 | 10.1145/3369805 |
| Adherence factors in health apps | Jakob 2022, J Med Internet Res | 35612886 | 10.2196/35371 |
| Supportive accountability model | Mohr 2011, J Med Internet Res | 21393123 | 10.2196/jmir.1602 |
| App vs app + coaching (weight) | Spring 2024, JAMA | 38744428 | 10.1001/jama.2024.0821 |
| AI-led vs human-led programme | Mathioudakis 2025, JAMA | 41144242 | 10.1001/jama.2025.19563 |
| Early engagement, coach messages | Lehmann 2024, J Med Internet Res | 38848556 | 10.2196/45469 |
| Behaviour-change techniques, self-monitoring | Michie 2009, Health Psychol | 19916637 | 10.1037/a0016136 |
| Goal-setting meta-analysis | Garstang 2024, J Phys Act Health | 38560998 | 10.1123/jpah.2023-0340 |
| Habit timing | Fournier 2017, Health Psychol | 28650196 | 10.1037/hea0000510 |
| Gamification meta-analysis | Mazeas 2022, J Med Internet Res | 34982715 | 10.2196/26779 |
| Gamified vs non-gamified apps | Nishi 2024, EClinicalMedicine | 39764571 | 10.1016/j.eclinm.2024.102798 |
| Gamification, heart patients | Yu 2025, JMIR Serious Games | 39854099 | 10.2196/64410 |
| Gamification + incentives, 12 months | Fanaroff 2024, Circulation | 38583084 | 10.1161/CIRCULATIONAHA.124.069531 |
| Gym megastudy | Milkman 2021, Nature | 34880497 | 10.1038/s41586-021-04128-4 |
| Breaks and returns in app use | Lau 2022, Front Public Health | 36438245 | 10.3389/fpubh.2022.914433 |
| Fresh start, weekly pattern | Fast 2025, Int J Behav Nutr Phys Act | 40537806 | 10.1186/s12966-025-01785-w |
| Fresh start reminders (result not verified) | Dai 2017, JAMA Cardiol | 28196212 | 10.1001/jamacardio.2016.5794 |
| Social game designs (STEP UP) | Patel 2019, JAMA Intern Med | 31498375 | 10.1001/jamainternmed.2019.3505 |
| STEP UP behaviour types | Chen 2020, PLoS One | 33052906 | 10.1371/journal.pone.0239288 |
| Partner + game design, weight | Kurtzman 2018, J Gen Intern Med | 30003481 | 10.1007/s11606-018-4552-1 |
| Social-media programmes (Cochrane) | Petkovic 2021, Cochrane Database Syst Rev | 34057201 | 10.1002/14651858.CD012932.pub2 |
| Financial incentives meta-analysis | Mitchell 2020, Br J Sports Med | 31092399 | 10.1136/bjsports-2019-100633 |
| Financial incentives meta-analysis | Luong 2021, Am J Health Promot | 32672050 | 10.1177/0890117120940133 |
| Loss-framed incentives | Patel 2016, Ann Intern Med | 26881417 | 10.7326/M15-1635 |
| Deposit contracts acceptability | Dallery 2017, Addiction | 27923264 | 10.1111/add.13715 |
