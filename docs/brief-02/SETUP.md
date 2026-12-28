# Brief 02 · set-up, switches, privacy and roll-back

25 December 2026. Nothing in this file has been done. It is the list for the day QK decides to go ahead.

## Switches (all off as shipped)

| Switch | Where | Off means |
|---|---|---|
| `WEEK_FLAGS.weekPlan` | `js/weekplan.js` | No "My week of meals". Every date uses the member's ordinary plan, exactly as before. |
| `IG_FLAGS.fromInstagram` | `js/ig-flags.js` | No "From Instagram" card. Nothing is asked of any server. |
| `IG_FLAGS.directShare` | `js/ig-flags.js` | Part of the above; cannot be on by itself. |
| `IG_FLAGS.bulkTransfer` | `js/ig-flags.js` | The "Older saves" line is hidden. It also needs the server to say a market is approved. |
| `IG_FLAGS.videoReading` | `js/ig-flags.js` | Cannot be switched on in this build. |
| `IG_CONFIG.endpoint` | `js/ig-flags.js` | Empty. With no address the card stays hidden even if a switch is on. |
| `IG_SHARE_ENABLED` | server secret | Unset: the function answers 404 to everything. |
| `IG_AI_READER` | server secret | Unset: only the built-in reader runs. No AI provider is called. |

A phone can turn a switch on for itself for testing (`shred_week_flags_v1`, `shred_ig_flags_v1` in the browser's storage). That does not turn anything on for members.

## Server secrets (names only; values go in Supabase, never in code)

`IG_SHARE_ENABLED`, `IG_VERIFY_TOKEN`, `IG_APP_SECRET`, `IG_APP_SECRET_PREVIOUS` (only while changing the secret), `IG_ACCOUNT_ID`, `IG_PEPPER` (a long random value; it salts the hash of each sender's id), `IG_INBOX` (QK's Instagram handle, shown to members), `IG_WORKER_KEY`, `IG_TRANSFER_MARKETS` (leave unset), `IG_AI_READER` and `IG_READER_MODEL` (leave unset), plus the Supabase values the other functions already use.

## Order of work when QK goes ahead

1. Meta: create the app, add the Instagram product, connect QK's professional account. See `META-REQUIREMENTS.md` for what to re-read first.
2. Database: run `supabase/migrations/20261225_ig_recipes.sql` on a **test** project first. Then run `tests/ig-recipes-rls.sql` there. Neither has been run anywhere: this computer has no Postgres.
3. Deploy `supabase/functions/ig-webhook`. Set the secrets. Leave `IG_SHARE_ENABLED` unset.
4. In Meta's dashboard set the webhook address and the verify token. Set `IG_SHARE_ENABLED=1`. Meta's check should pass.
5. Send one recipe post from QK's own second account. Confirm the signature is accepted. If it is refused, the other app secret is the one Meta signs with: put it in `IG_APP_SECRET`.
6. Schedule the worker (`POST /work` with `x-worker-key`) every minute, and `ig_housekeep` daily.
7. Only after App Review allows messages from ordinary clients: set `IG_CONFIG.endpoint`, then turn on `fromInstagram` and `directShare`, one market at a time.
8. `weekPlan` does not depend on Instagram. It can be turned on by itself once QK has looked at a week.

## What is kept, where, and for how long

| Kept | Where | Until |
|---|---|---|
| The link between a QK account and a salted hash of an Instagram id. Never the id itself, never a password, cookie or token of the member's. | Server, `ig_links` | The member disconnects. |
| Pairing codes, as hashes | Server, `ig_pairs` | One day after they expire. A code lives ten minutes and works once. |
| Message ids, to spot repeats | Server, `ig_deliveries` | Three days. |
| Rate counters | Server, `ig_hits` | Two hours. |
| A share: the post's address, its caption text, and the facts read from it | Server, `ig_shares` | The member removes it, unsends the message, or chooses "Disconnect and delete". No time limit is set yet: QK to decide one. |
| The facts read from a share, the outcome, favourites and feedback. No caption text, no sender. | Phone, `S.food.ig` | Same choices as above. |
| The week | Phone, `S.food.week` | The member stops using it, or the next week replaces it. |

Not sent to the server at all: targets, weight, allergies, conditions, medicines, the food diary, the week. The outcome (A to D) is decided on the phone for that reason.

Not sent to an AI provider: anything, as shipped. If the AI reader is ever turned on, and only for a member who agreed, it is sent the caption text and nothing else. A test checks this.

A message from an Instagram account that is not connected creates no record.

The privacy policy (`docs/PRIVACY-POLICY.md`) does not mention any of this yet. It must before the switch is turned on. That text needs QK and a lawyer; it was not drafted here.

## Roll-back

1. Turn the switches off. Members see the Food tab as it was. A stored week is ignored while the switch is off (tested).
2. Unset `IG_SHARE_ENABLED`. The function answers 404.
3. Remove the webhook in Meta's dashboard.
4. To remove the tables: `supabase/migrations/rollback/20261225_ig_recipes_down.sql`. This deletes every imported share. Not run anywhere.

## Trying it on this computer

```
node tools/ig-share-server.mjs
```

Open `http://127.0.0.1:8791/`. In the browser console:

```
localStorage.setItem('shred_week_flags_v1', '{"weekPlan":true}')
localStorage.setItem('shred_ig_flags_v1', '{"fromInstagram":true,"directShare":true}')
localStorage.setItem('shred_ig_local_v1', 'http://127.0.0.1:8791/functions/v1/ig-webhook/')
localStorage.setItem('shred_ig_local_user_v1', 'tester')
```

Reload and open Food. Every screen says "Local test data". To send a made-up share:

```
curl -X POST http://127.0.0.1:8791/dev/share -H 'content-type: application/json' -d '{"from":"5550001234","text":"QK-XXXXXXXX"}'
```

This is the real function code with a memory-only store and a made-up secret. It is not an Instagram connection. The override only works when the page itself is on `localhost` or `127.0.0.1`.
