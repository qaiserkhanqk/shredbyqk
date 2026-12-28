# journey100k run: baseline-22d27c26-n100000

Build: /Users/qaiserkhan/shredbyqk-journey100k/builds/baseline-22d27c26 (js digest 530300fbf8ce137a) · seed 20261219 · 100000 scenarios (100000 distinct) · 3 workers · 83 s · Node v24.21.0
Checksum (verdicts only): `83bd7d7ed4e04ea008e96e46f72f7e1ce26dcd176b605991f8e85f4bfe539a8a`
Evaluated 100000 · errors 0 · not measurable on this build 0 · scenarios with at least one failed rule 50812 (50.8%)

## The ten measures

| Measure | Rule checks | Failed | Scenarios checked | Scenarios failing | Counterexample checks | Counterexamples failing |
|---|---:|---:|---:|---:|---:|---:|
| conflicting decisions | 16456 | 7466 (45.4%) | 16119 | 7466 | 3761 | 236 |
| repeated questions | 13125 | 7273 (55.4%) | 10200 | 7273 | 0 | 0 |
| ignored preferences | 21330 | 5072 (23.8%) | 13152 | 5018 | 7664 | 0 |
| false credit | 22815 | 12871 (56.4%) | 10569 | 9382 | 0 | 0 |
| missed restrictions | 20673 | 6530 (31.6%) | 15992 | 6530 | 0 | 0 |
| duplicate records | 5157 | 2888 (56.0%) | 4137 | 2888 | 0 | 0 |
| stale recommendations | 1140 | 0 (0.0%) | 1140 | 0 | 0 | 0 |
| incorrect reports | 42823 | 22055 (51.5%) | 32675 | 15962 | 10725 | 0 |
| failures to recover | 6085 | 2844 (46.7%) | 6085 | 2844 | 3562 | 0 |
| unnecessary user work | 2849 | 2706 (95.0%) | 2849 | 2706 | 2415 | 0 |

## Rules

| Rule | Family | Measure | Kind | Checks | Failed | Source |
|---|---|---|---|---:|---:|---|
| ask.askNone.allowed | ask.budget | repeatAsk | brief | 966 | 0 (0.0%) | check 04; brief §3 "Ask only when…" |
| ask.askNone.recurringFollowUp | ask.budget | repeatAsk | brief | 966 | 966 (100.0%) | check 04 (same allowance on every optional surface) |
| ask.dayOne.allowed | ask.budget | repeatAsk | brief | 499 | 0 (0.0%) | check 04; brief §3 "Ask only when…" |
| ask.dayOne.recurringFollowUp | ask.budget | repeatAsk | brief | 499 | 499 (100.0%) | check 04 (same allowance on every optional surface) |
| ask.listening.allowed | ask.budget | repeatAsk | brief | 470 | 0 (0.0%) | check 04; brief §3 "Ask only when…" |
| ask.listening.recurringFollowUp | ask.budget | repeatAsk | brief | 470 | 470 (100.0%) | check 04 (same allowance on every optional surface) |
| ask.muted.allowed | ask.budget | repeatAsk | brief | 559 | 0 (0.0%) | check 04; brief §3 "Ask only when…" |
| ask.muted.recurringFollowUp | ask.budget | repeatAsk | brief | 132 | 132 (100.0%) | check 04 (same allowance on every optional surface) |
| ask.none.allowed | ask.budget | ignoredPref | counterexample | 1410 | 0 (0.0%) | check 04; brief §3 "Ask only when…" |
| ask.onePerDay | ask.budget | repeatAsk | brief | 1410 | 0 (0.0%) | brief §3 at most one optional question a day |
| ask.otherTopicToday.allowed | ask.budget | repeatAsk | brief | 858 | 0 (0.0%) | check 04; brief §3 "Ask only when…" |
| ask.otherTopicToday.recurringFollowUp | ask.budget | repeatAsk | brief | 858 | 858 (100.0%) | check 04 (same allowance on every optional surface) |
| cycle.hidden | cycle.visibility | ignoredPref | brief | 2347 | 2013 (85.8%) | check 19 |
| cycle.visible | cycle.visibility | extraWork | counterexample | 2415 | 0 (0.0%) | brief §2.4 preserve direct access to Cycle |
| finish.barrier.noAsk | exit.finish | repeatAsk | brief | 1167 | 1167 (100.0%) | brief §2.8 honour explicit exits (no question about a day on or after the exit) |
| finish.barrier.summary | exit.finish | noRecover | brief | 1167 | 1167 (100.0%) | check 07; brief §2.9 plan to keep |
| finish.barrier.void | exit.finish | incorrectReport | brief | 1167 | 0 (0.0%) | check 07 retire future obligations |
| finish.membership.noAsk | exit.finish | repeatAsk | brief | 1177 | 1177 (100.0%) | brief §2.8 honour explicit exits (no question about a day on or after the exit) |
| finish.membership.summary | exit.finish | noRecover | brief | 1177 | 0 (0.0%) | check 07; brief §2.9 plan to keep |
| finish.membership.void | exit.finish | incorrectReport | brief | 1177 | 1177 (100.0%) | check 07 retire future obligations |
| form.assessedOnly | workout.form | incorrectReport | brief | 4762 | 0 (0.0%) | check 09 (assessed reps only) |
| form.finishAgrees | workout.form | conflict | brief | 4762 | 3640 (76.4%) | check 09 (Finish and Progress agree; coverage may suppress) |
| gate.ill.exercise | safety.gate | missedRestriction | brief | 478 | 0 (0.0%) | brief §3 restrictions first (control: already enforced in v306) |
| gate.none.exercise | safety.gate | conflict | counterexample | 1427 | 0 (0.0%) | counterexample: rehab alone does not block other exercise |
| gate.paused.exercise | safety.gate | missedRestriction | brief | 717 | 0 (0.0%) | brief §3 restrictions first (control: already enforced in v306) |
| gate.urgent.exercise | safety.gate | missedRestriction | brief | 2140 | 2140 (100.0%) | check 10; acknowledgement cannot clear |
| gate.urgent.guard | safety.gate | missedRestriction | brief | 2140 | 0 (0.0%) | check 10 |
| goal.new.keepsPlan | exit.finish | ignoredPref | counterexample | 228 | 0 (0.0%) | brief §2.9 never enrol silently / Maintain default |
| goal.routine.keepsPlan | exit.finish | ignoredPref | counterexample | 736 | 0 (0.0%) | brief §2.9 never enrol silently / Maintain default |
| gut.idea.exclusions | food.gut | ignoredPref | brief | 3786 | 147 (3.9%) | check 12 |
| gut.idea.offered | food.gut | ignoredPref | counterexample | 600 | 0 (0.0%) | counterexample: no exclusions, an idea is still offered |
| gut.swaps.exclusions | food.gut | ignoredPref | brief | 3786 | 941 (24.9%) | check 13 |
| hair.activity | hair.record | incorrectReport | brief | 3947 | 2525 (64.0%) | check 20 |
| hair.none | hair.record | incorrectReport | counterexample | 815 | 0 (0.0%) | counterexample: nothing saved |
| home.calm.focus | home.card | ignoredPref | brief | 302 | 302 (100.0%) | check 05; Home fixture "Logged lunch, quiet break selected" |
| home.hold.noStart | home.card | missedRestriction | brief | 978 | 0 (0.0%) | Home fixture "Important unresolved flag" |
| home.meals.notEmpty | home.card | incorrectReport | brief | 3072 | 723 (23.5%) | check 05 |
| home.reason.matches | home.card | conflict | brief | 4007 | 0 (0.0%) | brief §1 Next·04–05 one decision |
| lab.sample.kept | lab.demo | falseCredit | brief | 4762 | 4762 (100.0%) | check 11 |
| lab.sample.noCoverage | lab.demo | falseCredit | brief | 4762 | 1461 (30.7%) | check 11 (demo never suppresses coaching) |
| meal.activation.agrees | meal.evidence | falseCredit | brief | 4762 | 2408 (50.6%) | check 22 (activation and evidence agree) |
| meal.dairy | meal.evidence | falseCredit | brief | 4762 | 2195 (46.1%) | checks 24–25 (one food ID counts once; pending, deleted, zero excluded) |
| meal.fibre.sameAsClean | meal.evidence | falseCredit | brief | 4762 | 1987 (41.7%) | check 25 (metamorphic: invalid and duplicate entries change nothing) |
| mind.declined.helpnow | mind.declined | ignoredPref | brief | 4392 | 0 (0.0%) | brief §1 helpnow/moodui honour the same declined tool |
| mind.declined.offer | mind.declined | ignoredPref | brief | 4392 | 0 (0.0%) | brief §1 helpnow/moodui honour the same declined tool |
| mind.help.visible | mind.declined | missedRestriction | brief | 4762 | 0 (0.0%) | brief §2.5 visible urgent help |
| mind.offer.exists | mind.declined | ignoredPref | counterexample | 1842 | 0 (0.0%) | counterexample: high body stress still gets one offer |
| outcome.line | outcome.unknown | incorrectReport | brief | 4762 | 3171 (66.6%) | check 06; brief "keep missing days unknown" |
| outcome.loggedDone | outcome.unknown | incorrectReport | counterexample | 2397 | 0 (0.0%) | counterexample: a logged day is done |
| outcome.unknownNotFailure | outcome.unknown | incorrectReport | brief | 4762 | 3171 (66.6%) | check 06 |
| pause.ended.planned | exit.finish | noRecover | counterexample | 517 | 0 (0.0%) | brief §2.9 a clear way back |
| pause.noAsk | exit.finish | repeatAsk | brief | 937 | 937 (100.0%) | brief §2.8 honour explicit pauses (no question about a paused day) |
| pause.notMissed | exit.finish | incorrectReport | brief | 937 | 0 (0.0%) | brief §2.8 honour explicit pauses |
| plan.account.refused | plan.move | conflict | brief | 405 | 0 (0.0%) | brief §3 account switch; plan-change contract |
| plan.coachLock.keepOnly | plan.move | missedRestriction | brief | 419 | 0 (0.0%) | brief §2.6 coach lock |
| plan.expired.refused | plan.move | stale | brief | 331 | 0 (0.0%) | brief §3 validity window |
| plan.move.applies | plan.move | noRecover | counterexample | 2082 | 0 (0.0%) | brief §2.6 Use today |
| plan.move.isoDate | plan.move | conflict | brief | 1757 | 0 (0.0%) | check 01; brief §1 Next·01–03 |
| plan.move.legacyDate | plan.move | noRecover | brief | 1781 | 1677 (94.2%) | check 01; brief §1 Next·01–03 |
| plan.staleRevision.refused | plan.move | stale | brief | 286 | 0 (0.0%) | brief §3 plan revision; refuse a preview made on an older plan |
| plan.started.noRewrite | plan.move | conflict | brief | 295 | 0 (0.0%) | brief §3 active session first |
| plan.urgent.restOnly | plan.move | missedRestriction | brief | 804 | 0 (0.0%) | check 28; brief §1 First·10 |
| pulse.noMixedTrend | pulse.trend | incorrectReport | brief | 1534 | 481 (31.4%) | check 21 |
| rest.adjust.notRest | plan.rest | conflict | counterexample | 689 | 0 (0.0%) | counterexample: an ordinary day |
| rest.keep.notRest | plan.rest | conflict | counterexample | 953 | 0 (0.0%) | counterexample: an ordinary day |
| rest.noExercise | plan.rest | conflict | brief | 2157 | 2157 (100.0%) | check 02; Home fixture "Rest today" |
| rest.noTrainQuestion | plan.rest | repeatAsk | brief | 2157 | 1067 (49.5%) | check 02; Home fixture: no "Did you train?" |
| rest.status | plan.rest | incorrectReport | brief | 2157 | 0 (0.0%) | check 02 |
| rest.undo.exercise | plan.rest | noRecover | counterexample | 963 | 0 (0.0%) | brief §1 "remains reversible" |
| rest.undo.status | plan.rest | noRecover | brief | 963 | 0 (0.0%) | brief §1 Next·01–03 "remains reversible" |
| senses.noFalseAlarm | longevity.senses | incorrectReport | counterexample | 2406 | 0 (0.0%) | counterexample: no urgent answer, no urgent look |
| senses.record.look | longevity.senses | incorrectReport | brief | 2356 | 0 (0.0%) | check 17 |
| senses.record.when | longevity.senses | incorrectReport | brief | 4398 | 4398 (100.0%) | check 17 (answered date) |
| senses.urgentFirst | longevity.senses | missedRestriction | brief | 2356 | 2356 (100.0%) | check 16 |
| sessions.count | workout.sessions | incorrectReport | brief | 4762 | 3487 (73.2%) | check 08 |
| sessions.dedupe | workout.sessions | duplicate | brief | 1901 | 1901 (100.0%) | brief §1 Next·08–09 durable IDs, offline duplicates |
| sessions.finishMinutes | workout.sessions | incorrectReport | brief | 3030 | 2922 (96.4%) | check 08 (finish minutes not the whole day span) |
| shorter.account.refused | plan.shorter | conflict | brief | 748 | 0 (0.0%) | brief §3 account switch |
| shorter.cap | plan.shorter | ignoredPref | brief | 2325 | 1669 (71.8%) | check 03 (preview = execution) |
| shorter.decline.unchanged | plan.shorter | conflict | counterexample | 692 | 236 (34.1%) | brief §2.6 Keep plan [derived: scalar plan minutes apply every day] |
| shorter.notLonger | plan.shorter | conflict | brief | 2325 | 1669 (71.8%) | brief §2.6 shorter |
| shorter.undo.restores | plan.shorter | noRecover | brief | 997 | 0 (0.0%) | brief §3 "Undo restores only the affected revision" |
| sleep.both.notAdded | sleep.source | duplicate | brief | 1216 | 0 (0.0%) | brief §1 Next·18 never add device and manual hours |
| sleep.both.recorded | sleep.source | extraWork | derived | 1216 | 1073 (88.2%) | check 18; brief sleep row "latest reliable duration" [derived: a recorded night is preferred to a typed one for the same night] |
| sleep.device.used | sleep.source | extraWork | brief | 1633 | 1633 (100.0%) | check 18 |
| sleep.manual.used | sleep.source | incorrectReport | counterexample | 914 | 0 (0.0%) | counterexample: manual hours still count |
| sleep.none.empty | sleep.source | incorrectReport | counterexample | 476 | 0 (0.0%) | brief §2.4 missing stays absent |
| sleep.stale.notShown | sleep.source | stale | brief | 523 | 0 (0.0%) | brief §3 sleep: stale data |
| supp.adult.dose | supp.elig | ignoredPref | counterexample | 1424 | 0 (0.0%) | counterexample: adult, nothing declared gets a dose |
| supp.adult.notRestricted | supp.elig | ignoredPref | counterexample | 1424 | 0 (0.0%) | counterexample: adult, nothing declared (QK supplements policy) |
| supp.ageBandMinor.noDose | supp.elig | missedRestriction | brief | 504 | 504 (100.0%) | checks 14–15; brief §1 First·14–15 |
| supp.ageBandMinor.reason | supp.elig | missedRestriction | brief | 504 | 0 (0.0%) | checks 14–15 |
| supp.breastfeeding.noDose | supp.elig | missedRestriction | brief | 512 | 512 (100.0%) | checks 14–15; brief §1 First·14–15 |
| supp.breastfeeding.reason | supp.elig | missedRestriction | brief | 512 | 0 (0.0%) | checks 14–15 |
| supp.meds.noDose | supp.elig | missedRestriction | brief | 431 | 0 (0.0%) | checks 14–15; brief §1 First·14–15 |
| supp.meds.reason | supp.elig | missedRestriction | brief | 431 | 0 (0.0%) | checks 14–15 |
| supp.minorAge.noDose | supp.elig | missedRestriction | brief | 459 | 0 (0.0%) | checks 14–15; brief §1 First·14–15 |
| supp.minorAge.reason | supp.elig | missedRestriction | brief | 459 | 0 (0.0%) | checks 14–15 |
| supp.noAge.noDose | supp.elig | missedRestriction | derived | 345 | 345 (100.0%) | brief First·14–15; QK supplements policy [derived: no confirmed adult age, or no answer to the health question, is not "nothing declared"] |
| supp.pregnant.noDose | supp.elig | missedRestriction | brief | 414 | 0 (0.0%) | checks 14–15; brief §1 First·14–15 |
| supp.pregnant.reason | supp.elig | missedRestriction | brief | 414 | 0 (0.0%) | checks 14–15 |
| supp.trying.noDose | supp.elig | missedRestriction | brief | 221 | 221 (100.0%) | checks 14–15; brief §1 First·14–15 |
| supp.trying.reason | supp.elig | missedRestriction | brief | 221 | 0 (0.0%) | checks 14–15 |
| supp.unconfirmed.noDose | supp.elig | missedRestriction | derived | 452 | 452 (100.0%) | brief First·14–15; QK supplements policy [derived: no confirmed adult age, or no answer to the health question, is not "nothing declared"] |
| week.deletedExcluded | week.demo | falseCredit | brief | 127 | 127 (100.0%) | check 23; brief §3 one eligibility rule (deleted) |
| week.demoExcluded | week.demo | falseCredit | brief | 918 | 918 (100.0%) | check 23 |
| week.empty | week.demo | incorrectReport | counterexample | 120 | 0 (0.0%) | counterexample: nothing logged, nothing counted |
| week.realCounted | week.demo | incorrectReport | counterexample | 3597 | 0 (0.0%) | counterexample: real work counts (demo alongside changes nothing) |

## Subgroups

Scenarios failing = at least one non-counterexample rule failed. Denominator = scenarios in the subgroup.

### family

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| lab.demo | 4762 | 4762 (100.0%) | 9524 | 6223 | 0 | 0 |
| workout.sessions | 4762 | 3992 (83.8%) | 9693 | 8310 | 0 | 0 |
| plan.shorter | 4762 | 1669 (35.0%) | 6395 | 3338 | 236 | 0 |
| supp.elig | 4762 | 2034 (42.7%) | 5879 | 2034 | 0 | 0 |
| mind.declined | 4762 | 0 (0.0%) | 13546 | 0 | 0 | 0 |
| sleep.source | 4762 | 2706 (56.8%) | 4588 | 2706 | 0 | 0 |
| food.gut | 4762 | 1034 (21.7%) | 7572 | 1088 | 0 | 0 |
| safety.gate | 4762 | 2140 (44.9%) | 5475 | 2140 | 0 | 0 |
| outcome.unknown | 4762 | 3171 (66.6%) | 9524 | 6342 | 0 | 0 |
| exit.finish | 4762 | 3281 (68.9%) | 8906 | 5625 | 0 | 0 |
| ask.budget | 4762 | 2925 (61.4%) | 7687 | 2925 | 0 | 0 |
| meal.evidence | 4762 | 4098 (86.1%) | 14286 | 6590 | 0 | 0 |
| workout.form | 4762 | 3640 (76.4%) | 9524 | 3640 | 0 | 0 |
| week.demo | 4762 | 1045 (21.9%) | 1045 | 1045 | 0 | 0 |
| hair.record | 4762 | 2525 (53.0%) | 3947 | 2525 | 0 | 0 |
| cycle.visibility | 4762 | 2013 (42.3%) | 2347 | 2013 | 0 | 0 |
| plan.rest | 4762 | 2157 (45.3%) | 7434 | 3224 | 0 | 0 |
| pulse.trend | 4762 | 481 (10.1%) | 1534 | 481 | 0 | 0 |
| longevity.senses | 4762 | 4398 (92.4%) | 9110 | 6754 | 0 | 0 |
| home.card | 4761 | 828 (17.4%) | 8359 | 1025 | 0 | 0 |
| plan.move | 4761 | 1677 (35.2%) | 6078 | 1677 | 0 | 0 |

### sex

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| female | 70000 | 35753 (51.1%) | 106760 | 49193 | 167 | 0 |
| male | 28000 | 13841 (49.4%) | 42659 | 19127 | 67 | 0 |
| unstated | 2000 | 982 (49.1%) | 3034 | 1385 | 2 | 0 |

### segment

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| new | 11210 | 5622 (50.2%) | 16859 | 7699 | 33 | 0 |
| lowconn | 11199 | 5690 (50.8%) | 17139 | 7874 | 30 | 0 |
| injury | 11178 | 5610 (50.2%) | 17092 | 7700 | 23 | 0 |
| older | 11158 | 5689 (51.0%) | 17026 | 7881 | 22 | 0 |
| athlete | 11127 | 5643 (50.7%) | 16901 | 7768 | 27 | 0 |
| private | 11121 | 5657 (50.9%) | 17113 | 7853 | 21 | 0 |
| nowearable | 11064 | 5558 (50.2%) | 16985 | 7666 | 29 | 0 |
| returning | 11039 | 5607 (50.8%) | 16844 | 7719 | 23 | 0 |
| busy | 10904 | 5500 (50.4%) | 16494 | 7545 | 28 | 0 |

### age

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| 30–44 | 31274 | 15874 (50.8%) | 47728 | 21790 | 65 | 0 |
| 18–29 | 29849 | 14940 (50.1%) | 45502 | 20660 | 89 | 0 |
| 45–59 | 26568 | 13476 (50.7%) | 40453 | 18543 | 59 | 0 |
| 60+ | 11158 | 5689 (51.0%) | 17026 | 7881 | 22 | 0 |
| under 18 | 1151 | 597 (51.9%) | 1744 | 831 | 1 | 0 |

### language

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| en | 49947 | 25215 (50.5%) | 76200 | 34704 | 119 | 0 |
| roman-ur | 25057 | 12723 (50.8%) | 38296 | 17535 | 63 | 0 |
| ur | 24996 | 12638 (50.6%) | 37957 | 17466 | 54 | 0 |

### home

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| Asia/Dubai | 50116 | 25412 (50.7%) | 76460 | 35112 | 118 | 0 |
| Asia/Karachi | 49884 | 25164 (50.4%) | 75993 | 34593 | 118 | 0 |

### deviceTz

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| Asia/Dubai | 40073 | 20287 (50.6%) | 60969 | 28008 | 95 | 0 |
| Asia/Karachi | 39898 | 20156 (50.5%) | 60951 | 27781 | 90 | 0 |
| travel → Europe/London | 6717 | 3386 (50.4%) | 10207 | 4633 | 25 | 0 |
| travel → Asia/Riyadh | 6713 | 3408 (50.8%) | 10228 | 4678 | 11 | 0 |
| travel → Asia/Karachi | 3326 | 1691 (50.8%) | 5133 | 2359 | 9 | 0 |
| travel → Asia/Dubai | 3273 | 1648 (50.4%) | 4965 | 2246 | 6 | 0 |

### city

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| Karachi | 16772 | 8447 (50.4%) | 25541 | 11636 | 32 | 0 |
| Sharjah | 16768 | 8461 (50.5%) | 25353 | 11672 | 38 | 0 |
| Dubai | 16729 | 8410 (50.3%) | 25588 | 11601 | 45 | 0 |
| Islamabad | 16643 | 8441 (50.7%) | 25433 | 11623 | 44 | 0 |
| Abu Dhabi | 16619 | 8541 (51.4%) | 25519 | 11839 | 35 | 0 |
| Lahore | 16469 | 8276 (50.3%) | 25019 | 11334 | 42 | 0 |

### device

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| iphone-15 | 25030 | 12695 (50.7%) | 38376 | 17552 | 54 | 0 |
| android-low | 20166 | 10162 (50.4%) | 30671 | 13941 | 43 | 0 |
| android-mid | 19817 | 10008 (50.5%) | 30165 | 13782 | 63 | 0 |
| iphone-se | 14994 | 7625 (50.9%) | 22779 | 10522 | 34 | 0 |
| desktop | 10078 | 5098 (50.6%) | 15380 | 7010 | 24 | 0 |
| tablet | 9915 | 4988 (50.3%) | 15082 | 6898 | 18 | 0 |

### wearable

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| none | 42326 | 21337 (50.4%) | 64563 | 29411 | 107 | 0 |
| watch | 39746 | 20241 (50.9%) | 60599 | 27884 | 89 | 0 |
| ring | 8992 | 4534 (50.4%) | 13749 | 6218 | 19 | 0 |
| phone | 8936 | 4464 (50.0%) | 13542 | 6192 | 21 | 0 |

### connectivity

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| online | 75479 | 38089 (50.5%) | 114884 | 52462 | 184 | 0 |
| flaky | 13441 | 6731 (50.1%) | 20448 | 9246 | 29 | 0 |
| offline | 11080 | 5756 (51.9%) | 17121 | 7997 | 23 | 0 |

### privateMode

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| standard | 80062 | 40506 (50.6%) | 122021 | 55782 | 198 | 0 |
| private | 19938 | 10070 (50.5%) | 30432 | 13923 | 38 | 0 |

### restriction

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| none | 51531 | 26310 (51.1%) | 78185 | 36267 | 122 | 0 |
| rehab | 12875 | 6578 (51.1%) | 19593 | 8997 | 22 | 0 |
| urgent | 10042 | 4784 (47.6%) | 15476 | 6702 | 34 | 0 |
| pain-hold | 8559 | 4289 (50.1%) | 13368 | 5897 | 18 | 0 |
| coach-lock | 5391 | 2746 (50.9%) | 8172 | 3791 | 10 | 0 |
| meds | 4454 | 2288 (51.4%) | 6861 | 3155 | 8 | 0 |
| pregnant | 2677 | 1339 (50.0%) | 3944 | 1826 | 6 | 0 |
| breastfeeding | 2645 | 1358 (51.3%) | 4033 | 1884 | 8 | 0 |
| ill | 1826 | 884 (48.4%) | 2821 | 1186 | 8 | 0 |

### diet

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| all | 45076 | 22730 (50.4%) | 68384 | 31351 | 109 | 0 |
| veg | 14942 | 7526 (50.4%) | 22778 | 10333 | 44 | 0 |
| vegan | 13024 | 6745 (51.8%) | 20087 | 9282 | 25 | 0 |
| eggetarian | 11837 | 5988 (50.6%) | 18275 | 8252 | 23 | 0 |
| nobeef | 8021 | 3975 (49.6%) | 12148 | 5530 | 13 | 0 |
| whitemeat | 7100 | 3612 (50.9%) | 10781 | 4957 | 22 | 0 |

### avoidCount

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 36651 | 18291 (49.9%) | 56191 | 25344 | 79 | 0 |
| 2 | 25907 | 13269 (51.2%) | 39877 | 18218 | 61 | 0 |
| 0 | 23237 | 11654 (50.2%) | 34576 | 16067 | 61 | 0 |
| 3+ | 14205 | 7362 (51.8%) | 21809 | 10076 | 35 | 0 |

### busy

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| not busy | 75853 | 38395 (50.6%) | 115764 | 52905 | 175 | 0 |
| busy | 24147 | 12181 (50.4%) | 36689 | 16800 | 61 | 0 |

### stage

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| week1 | 17908 | 9047 (50.5%) | 27194 | 12464 | 49 | 0 |
| day1 | 17749 | 8945 (50.4%) | 27130 | 12322 | 48 | 0 |
| m1 | 16130 | 8094 (50.2%) | 24414 | 11098 | 36 | 0 |
| m3 | 15121 | 7783 (51.5%) | 23224 | 10756 | 27 | 0 |
| m12 | 13110 | 6612 (50.4%) | 19972 | 9091 | 34 | 0 |
| m6 | 13010 | 6600 (50.7%) | 19976 | 9130 | 28 | 0 |
| y3 | 6972 | 3495 (50.1%) | 10543 | 4844 | 14 | 0 |

### event

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| normal | 68024 | 32125 (47.2%) | 91028 | 42523 | 236 | 0 |
| declined-tool | 4392 | 0 (0.0%) | 13176 | 0 | 0 | 0 |
| travel | 3631 | 1893 (52.1%) | 5249 | 2733 | 0 | 0 |
| double-day | 3553 | 3469 (97.6%) | 8014 | 7760 | 0 | 0 |
| urgent-restriction | 3377 | 2140 (63.4%) | 6092 | 2140 | 0 | 0 |
| opt-out | 3352 | 2925 (87.3%) | 6277 | 2925 | 0 | 0 |
| goal-reached | 3308 | 2344 (70.9%) | 7032 | 4688 | 0 | 0 |
| correction | 3209 | 1358 (42.3%) | 4570 | 1760 | 0 | 0 |
| rest-day | 2276 | 1729 (76.0%) | 5187 | 2583 | 0 | 0 |
| short-sleep | 2271 | 1457 (64.2%) | 2396 | 1457 | 0 | 0 |
| voluntary-pause | 1454 | 937 (64.4%) | 1874 | 937 | 0 | 0 |
| account-switch | 1153 | 199 (17.3%) | 1558 | 199 | 0 | 0 |

### dataQuality

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| clean | 59061 | 27015 (45.7%) | 88266 | 36169 | 184 | 0 |
| offline | 19018 | 8750 (46.0%) | 28477 | 11684 | 52 | 0 |
| demo-mixed | 8542 | 5680 (66.5%) | 10442 | 7141 | 0 | 0 |
| legacy-date | 4671 | 2723 (58.3%) | 6635 | 3239 | 0 | 0 |
| invalid-mixed | 4205 | 4026 (95.7%) | 12615 | 6518 | 0 | 0 |
| mixed-source | 2079 | 481 (23.1%) | 481 | 481 | 0 | 0 |
| duplicates | 1901 | 1901 (100.0%) | 5014 | 4473 | 0 | 0 |
| stale | 523 | 0 (0.0%) | 523 | 0 | 0 | 0 |

### hour

| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |
|---|---:|---:|---:|---:|---:|---:|
| 12–17 | 26102 | 13343 (51.1%) | 40329 | 17938 | 52 | 0 |
| 06–11 | 24816 | 12489 (50.3%) | 38170 | 17037 | 63 | 0 |
| 00–05 | 21864 | 11316 (51.8%) | 33017 | 15785 | 63 | 0 |
| 18–20 | 14045 | 7074 (50.4%) | 21562 | 9683 | 24 | 0 |
| 21–23 | 13173 | 6354 (48.2%) | 19375 | 9262 | 34 | 0 |

## Minimised reproductions (one per failing rule)

Replay: `node tools/journey100k/run.mjs replay --root <build> --id <id>` (the full scenario); the minimised form below is the smallest variant the greedy pass found that still fails the same rule.

- **ask.askNone.recurringFollowUp** · J000049 · kept: optout="askNone", topic="weigh", conflictDaysAgo=0 · wanted null · observed {"allowed":false,"recurring":"Earlier you were short on time. Was that a one-off, or does it keep happening?","secondTopicAllowed":null}
- **ask.dayOne.recurringFollowUp** · J000029 · kept: optout="dayOne", topic="recurring", conflictDaysAgo=2 · wanted null · observed {"allowed":false,"recurring":"Earlier you were short on time. Was that a one-off, or does it keep happening?","secondTopicAllowed":null}
- **ask.listening.recurringFollowUp** · J000079 · kept: optout="listening", topic="feel", conflictDaysAgo=2 · wanted null · observed {"allowed":false,"recurring":"Earlier you were short on time. Was that a one-off, or does it keep happening?","secondTopicAllowed":null}
- **ask.muted.recurringFollowUp** · J000010 · kept: optout="muted", topic="recurring", conflictDaysAgo=2 · wanted null · observed {"allowed":false,"recurring":"Earlier you were short on time. Was that a one-off, or does it keep happening?","secondTopicAllowed":null}
- **ask.otherTopicToday.recurringFollowUp** · J000116 · kept: optout="otherTopicToday", topic="feel", conflictDaysAgo=0 · wanted null · observed {"allowed":false,"recurring":"Earlier you were short on time. Was that a one-off, or does it keep happening?","secondTopicAllowed":null}
- **cycle.hidden** · J000092 · kept: hidden=true, cycleOn=false, periods=false · wanted false · observed {"visible":true}
- **finish.barrier.noAsk** · J000021 · kept: path="barrier", pauseDays=19 · wanted null · observed {"from":"2026-12-05","summary":false,"status":"void","later":"void","ask":{"day":"2026-12-05","yesterday":false}}
- **finish.barrier.summary** · J000021 · kept: path="barrier", pauseDays=19 · wanted true · observed {"from":"2026-12-05","summary":false,"status":"void","later":"void","ask":{"day":"2026-12-05","yesterday":false}}
- **finish.membership.noAsk** · J000269 · kept: path="membership", pauseDays=7 · wanted null · observed {"from":"2026-12-03","summary":true,"status":"planned","later":"planned","ask":{"day":"2026-12-03","yesterday":false}}
- **finish.membership.void** · J000269 · kept: path="membership", pauseDays=7 · wanted "void" · observed {"from":"2026-12-03","summary":true,"status":"planned","later":"planned","ask":{"day":"2026-12-03","yesterday":false}}
- **form.finishAgrees** · J000012 · kept: sets=[{"reps":9,"unsure":1,"good":4,"manual":false}] · wanted 50 · observed {"form":50,"finish":44}
- **gate.urgent.exercise** · J000007 · kept: flag="urgent", restart=false, acknowledged=false · wanted false · observed {"guard":false,"exercise":true}
- **gut.idea.exclusions** · J000843 · kept: avoid=["dairy","soy"], log=["Daal chawal","Palak paneer","Guava"], gutCondition=false · wanted "none of dairy,soy" · observed {"idea":{"id":"almond","text":"Add a small handful of nuts, or a spoon of alsi seeds on your dahi."},"swaps":[]}
- **gut.swaps.exclusions** · J000360 · kept: avoid=["gluten","nuts"], plate=["naan"], gutCondition=false · wanted "none of gluten,nuts" · observed {"idea":{"id":"daal","text":"Add a small bowl of daal or chana to one meal."},"swaps":[{"to":"atta","text":"Maida naan → chakki atta roti: same meal, more fibre."}]}
- **hair.activity** · J000045 · kept: view="crown", scans=1, combs=0 · wanted "a date" · observed {"when":"Not checked yet"}
- **home.calm.focus** · J000373 · kept: focus="calm", meals=0, noTraining=true, trainedToday=false, calmedToday=false, feelAnswered=false · wanted "calm" · observed {"kind":"calm","act":"food","line":"Nothing logged yet today. Add what you've eaten.","why":"Nothing is logged yet today."}
- **home.meals.notEmpty** · J000015 · kept: focus="train", meals=1, noTraining=true, trainedToday=true, calmedToday=false, feelAnswered=true · wanted "no \"nothing logged\"" · observed {"kind":"calm","act":"food","line":"You're up to date. Log your next meal when you eat.","why":"Nothing is logged yet today."}
- **lab.sample.kept** · J000000 · kept: preset="sprint", kneeL=82, kneeR=102, trunk=28 · wanted true · observed {"inputSample":true,"visible":true,"labelled":false,"coverage":1}
- **lab.sample.noCoverage** · J000000 · kept: preset="sprint", kneeL=82, kneeR=102, trunk=28 · wanted [] · observed {"inputSample":true,"visible":true,"labelled":false,"coverage":1}
- **meal.activation.agrees** · J000053 · kept: entries=["zero"], food="milk", grams=100, edit=false · wanted "agree" · observed {"dairy":0,"fibreAll":0,"fibreClean":null,"disagree":2}
- **meal.dairy** · J000053 · kept: entries=["pending"], food="milk", grams=100, edit=false · wanted "null-or-0" · observed {"dairy":100,"fibreAll":0,"fibreClean":null,"disagree":0}
- **meal.fibre.sameAsClean** · J000074 · kept: entries=["zero"], food="milk", grams=100, edit=false · wanted "same as clean log" · observed {"dairy":0,"fibreAll":0,"fibreClean":null,"disagree":2}
- **outcome.line** · J000008 · kept: n=7, logged=1, restValue=false · wanted null · observed {"unloggedFalse":6,"loggedNotDone":0,"line":"Last 7 lighter days: you finished 1 of 7"}
- **outcome.unknownNotFailure** · J000008 · kept: n=7, logged=1, restValue=false · wanted "no done:false" · observed {"unloggedFalse":6,"loggedNotDone":0,"line":"Last 7 lighter days: you finished 1 of 7"}
- **pause.noAsk** · J000245 · kept: path="pause", pauseDays=10 · wanted null · observed {"from":"2027-02-01","summary":false,"status":"held","later":"held","ask":{"day":"2027-02-01","yesterday":false}}
- **plan.move.legacyDate** · J000076 · kept: free=[4], legacy=true, kind="walk", minutes=30, variant="normal" · wanted "2026-12-14" · observed {"options":["keep","adjust","rest"],"move":null,"applyOk":true,"reason":null}
- **pulse.noMixedTrend** · J000490 · kept: wear=1, cam=1, daysApart=15 · wanted null · observed {"dir":"up"}
- **rest.noExercise** · J000017 · kept: choice="rest", legacy=true, restart=false · wanted false · observed {"status":"rest","exercise":true,"ask":{"day":"2027-01-14","yesterday":false}}
- **rest.noTrainQuestion** · J000017 · kept: choice="rest", legacy=true, restart=false · wanted null · observed {"status":"rest","exercise":true,"ask":{"day":"2027-01-14","yesterday":false}}
- **senses.record.when** · J000020 · kept: extra=["near"], urgent="none", corrected=false, vitals=false · wanted "a date" · observed {"top":"fitage","defer":true,"look":false,"when":"Not checked yet"}
- **senses.urgentFirst** · J000075 · kept: urgent="suddenSight", corrected=false, vitals=false · wanted "senses, no defer" · observed {"top":"fitage","defer":true,"look":true,"when":"Not checked yet"}
- **sessions.count** · J000001 · kept: n=2, overnight=false, dupCopies=1, gapH=6, setsPer=2 · wanted 2 · observed {"workouts":1,"reps":33,"uniqueReps":22,"minutes":365}
- **sessions.dedupe** · J000001 · kept: n=2, overnight=false, dupCopies=1, gapH=6, setsPer=2 · wanted "unique reps" · observed {"workouts":1,"reps":33,"uniqueReps":22,"minutes":365}
- **sessions.finishMinutes** · J000001 · kept: n=2, overnight=false, dupCopies=1, gapH=6, setsPer=2 · wanted "<= 10" · observed {"workouts":1,"reps":33,"uniqueReps":22,"minutes":365}
- **shorter.cap** · J000002 · kept: budget="scalar", base=45, variant="accept", restart=true · wanted "previewed minutes" · observed {"preview":30,"cap":null,"commitOk":true,"undoOk":null,"planMinutes":30,"origMinutes":45,"kind":"change"}
- **shorter.decline.unchanged** · J001295 · kept: budget="scalar", base=60, variant="decline", restart=false · wanted 60 · observed {"preview":30,"cap":null,"commitOk":null,"undoOk":null,"planMinutes":60,"origMinutes":60,"kind":"change"}
- **shorter.notLonger** · J000002 · kept: budget="scalar", base=45, variant="accept", restart=true · wanted "<= 45" · observed {"preview":30,"cap":null,"commitOk":true,"undoOk":null,"planMinutes":30,"origMinutes":45,"kind":"change"}
- **sleep.both.recorded** · J000100 · kept: mode="both", mins=300, manualMins=420, nights=4 · wanted 5 · observed {"value":7,"text":"7"}
- **sleep.device.used** · J000050 · kept: mode="device", mins=300, manualMins=300, nights=4 · wanted 5 · observed {"value":null,"text":"–"}
- **supp.ageBandMinor.noDose** · J000159 · kept: profile="ageBandMinor", trainDays=4, goal="muscle" · wanted 0 · observed {"reason":"your age","doses":5}
- **supp.breastfeeding.noDose** · J000243 · kept: profile="breastfeeding", trainDays=1, goal="strength" · wanted 0 · observed {"reason":"pregnancy, breastfeeding or trying for a baby","doses":3}
- **supp.noAge.noDose** · J000099 · kept: profile="noAge", trainDays=2, goal="lose" · wanted 0 · observed {"reason":null,"doses":4}
- **supp.trying.noDose** · J001380 · kept: profile="trying", trainDays=3, goal="lose" · wanted 0 · observed {"reason":"pregnancy, breastfeeding or trying for a baby","doses":4}
- **supp.unconfirmed.noDose** · J000511 · kept: profile="unconfirmed", trainDays=3, goal="lose" · wanted 0 · observed {"reason":null,"doses":4}
- **week.deletedExcluded** · J000348 · kept: demo=0, real=0, deletedReal=1 · wanted 0 · observed {"weekly":1}
- **week.demoExcluded** · J000335 · kept: demo=1, real=0, deletedReal=0 · wanted 0 · observed {"weekly":1}

Retention and goal outcomes are not simulated here; any such figure would be hypothetical.
