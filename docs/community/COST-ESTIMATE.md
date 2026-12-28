# Community: extra server load, an estimate

These are estimates from stated assumptions, not measurements. No real member has used this. Prices are left as
inputs because they depend on the Supabase plan in force when a pilot starts.

## What the design avoids

- No polling and no live connection. The club is fetched only when a member opens Me or Community.
- No AI request anywhere in community. Options are worked out on the phone by rules the app already has.
- No video, no chat, no images, no push service, no extra hosted service. It is the existing database and its
  function calls.
- Nothing on Home, so the daily open of the app adds **zero** requests.

## Assumptions (change these and the table changes in proportion)

Per active club member, per week:

| Action | Assumed | Requests |
|---|---|---|
| Opens Me or Community | 4 times | 4 |
| Sees the coach response (counted once, and stored only if they chose to be counted) | 1 | 1 |
| Answers the weekly question | 1 | 1 |
| Uses the response (reserve, settle, count) | 30% of members | 0.9 |
| Counts a challenge day | 40% join, 7 days | 2.8 |
| Group actions (start together, share, cheer) | 20% in a group, 3 a week | 0.6 |
| **Total** | | **about 10 a week, 45 a month** |

Average reply size: about 3 KB (one response, one question, a small group). Average stored size per row with
indexes: about 250 bytes. Rows written per member per month: about 25.

## Result

| Active members | Requests a month | Busiest hour (10% open within an hour of a publish) | New storage a month | Data sent a month |
|---|---|---|---|---|
| 1,000 | 45,000 | 100 an hour | about 6 MB | about 0.14 GB |
| 10,000 | 450,000 | 1,000 an hour | about 60 MB | about 1.4 GB |
| 100,000 | 4,500,000 | 10,000 an hour (about 3 a second) | about 600 MB | about 14 GB |

Cost = requests × (price per request, if any) + storage × (price per GB) + data × (price per GB). On a plan with
included quotas, compare the three right-hand columns with what the plan includes.

## One-off app size

The Stage A member code is about 30 KB compressed. It is downloaded only on a phone where a community switch is on,
once, and then kept by the app's offline cache. Members with the switches off download none of it.

## What would change the estimate most

- A feed. There is none; shared wins are fetched with the club and capped.
- Notifications. None are sent. Adding them would add a push service and its cost.
- Stage C local updates and collective goals are off and are not included above. As designed they add one fetch when
  their screen is opened and a small number of rows per venue or goal, not per member.

## Not known

- Real opening and use rates. The pilot is how these get measured.
- The hosted service's actual per-request time for these functions. They were run only in a local test database.
