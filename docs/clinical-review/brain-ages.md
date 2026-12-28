# Brain task results by age: what is needed before a member may see them

Written 27 Dec 2026. Code: `js/brain-ages.js`. **It is off.** No real people's results are in the app. It has been tested on made-up results only, and made-up people are never shown to a member.

## How many people

**200 people in each age group, for each task, with at least 80 women and 80 men in each group.** One person may do both tasks.

| Age group | People needed |
|---|---|
| 18–29 | 200 |
| 30–39 | 200 |
| 40–49 | 200 |
| 50–59 | 200 |
| 60–69 | 200 |
| 70–79 | 200 |
| **All six** | **1,200** |

Groups open one at a time. If the pre-launch only reaches 200 people aged 30 to 39, only that group can be shown.

## Why 200

- The card only says "below most", "like most" or "above most". That needs the line for the lowest quarter and the line for the highest quarter.
- With 200 people each line is known to about 6 places in 100 either way (1.96 × √(0.25 × 0.75 ÷ 200)). With 75 people it is about 10. With 50 it is about 12.
- According to PubMed, one paper advises 50 to 75 people a group ([Bridges and Holler 2007](https://doi.org/10.1080/09297040701233875)). A reply to it shows the uncertainty is much larger than that paper reported ([Crawford and Garthwaite 2008](https://doi.org/10.1080/09297040801894709)). Only the abstracts were read. Both are about children's tests.
- Accepting 6 places in 100, and 40% as the smallest share of either sex, are our judgement [J].

## What to collect from each person

- Age in years, sex, and which task.
- The result of their **fourth** try on that task. The first three are practice. A member is also compared on their fourth try only, because people improve with practice.
- The task version (`SYMBOL_V`). If the task changes, collection starts again.
- Leave out interrupted tries. Count each person once.

Ask for consent before using anyone's result for this, and keep no names with the results.

## Limits even with enough people

- Schooling, language, eyesight and phone size also change these results. The table does not adjust for them.
- People who join a fitness app are not the whole population. The words must stay "people your age in Shred" if the results come only from members.
- It says nothing about disease, and the card says so.

## Turning it on

1. Build the table with `buildTable(rows, { source: 'people', collected: 'YYYY-MM' })` and check `stillNeeded(table)`.
2. Put the table in `TABLE` and set `BRAIN_AGES.on` to `true`. One without the other shows nothing.
3. Change the check in `tests/brain-ages.test.mjs` that says both are off, with the date and who decided.
