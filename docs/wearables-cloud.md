# WHOOP, Oura and Garmin: what is built, and what QK must do to make it live

Written 23 Dec 2026. All provider pages below were opened on 23 Dec 2026.

## Where this stands

- The phone side is built: `js/wear-cloud.js` (logic) and `js/wear-cloud-ui.js` (the card).
- It is tested against **mock** providers only (`tests/wear-cloud.test.mjs`). No real account has been used.
- Every provider is marked "not yet tested against the real service" in the app.
- Nothing is switched on. With no keys in the app's runtime settings, the card says "Not available yet" and shows no button.
- What a provider sends goes into the same sleep and recovery store as Apple Health. Today, Sleep, Mind and Recovery need no change.
- It stays on the phone. It is not part of the app's own sync and is not sent to the coach.

## What each one gives the app

| Provider | Sleep times and hours | Resting heart rate | HRV | Breathing rate | Skin temperature |
|---|---|---|---|---|---|
| WHOOP | Yes (totals, not stage-by-stage) | Yes | Yes (RMSSD) | Yes | Yes, in °C |
| Oura | Yes (5-minute stages) | **No** (see below) | **Not stored yet** (measure not named in the API page; switch off) | Yes | No (Oura gives only a change from baseline) |
| Garmin | Yes | Yes | Only if Garmin's portal says it is RMSSD | Only if documented | No |

Naps are never added to a night. A missing night stays missing.

## The one thing all three need: a small server

WHOOP and Oura will not hand over a sign-in without a **client secret**. A secret must never be inside a phone app. So a server holds it. Garmin goes further: it only **sends** data to a server; a phone cannot fetch it.

The secret goes on the server only. The **client id** is not secret; it goes in the app's runtime settings.

### Server endpoints to build (the contract the phone already speaks)

`{server}` is the server's address. All bodies are JSON.

| Path | The phone sends | The server answers | What the server does |
|---|---|---|---|
| `POST {server}/wearables/{provider}/token` | `{ code, redirectUri, codeVerifier? }` | `{ access_token, refresh_token?, expires_in?, scope?, token_type? }` | Adds the client id and secret, calls the provider's token address, passes the answer back. Stores nothing. |
| `POST {server}/wearables/{provider}/refresh` | `{ refresh_token }` | the same shape | Same, with `grant_type=refresh_token`. WHOOP also needs `scope=offline`. Stores nothing. |
| `POST {server}/wearables/{provider}/revoke` | `{ access_token }` | `{ ok: true }` | Oura: calls Oura's revoke address. Garmin: ends the member's Garmin link and deletes anything held for them. |
| `{server}/wearables/{provider}/proxy/…` | the same request it would send the provider | the provider's answer, unchanged | **Only if needed** (see "browser calls" below). Forwards with the same `Authorization` header. Stores nothing. |
| `GET {server}/wearables/garmin/data?since=<ISO time>&cursor=<token>` with `Authorization: Bearer <token>` | — | `{ sleeps: [...], dailies: [...], next_cursor? }` | Garmin only. Hands over what Garmin pushed, then deletes it. Deletes anything not collected within 7 days. |

`{provider}` is `whoop`, `oura` or `garmin`. For Garmin, the "token" the phone holds is the **server's own** collection token, not Garmin's. Garmin's real token never leaves the server.

The Garmin `data` answer must use this neutral shape (the server translates Garmin's own field names, which are only in Garmin's portal):

```
sleeps:  [{ id, startMs, endMs, tzOffsetMin, main, asleepSec,
            stages?: [{ stage: "deep"|"light"|"rem"|"awake", startMs, endMs }],
            hrvRmssdMs?, breathingBrpm? }]
dailies: [{ day: "YYYY-MM-DD", restingHrBpm, atMs, tzOffsetMin }]
```

`main` is `true` only when Garmin itself marks the night's main sleep. Naps are `false`. `hrvRmssdMs` is sent only if Garmin's documentation says the figure is RMSSD in milliseconds. If in doubt, leave a field out.

### Runtime settings the app needs (no secrets)

```
WEAR = {
  server: "https://…",              // the server above
  redirectUri: "https://…",         // the address registered with each provider
  whoop:  { clientId: "…" },
  oura:   { clientId: "…" },        // add flow: "token" only for the no-server option below
  garmin: { clientId: "…", authorizeUrl: "https://…", scopes: [ … ] }   // both from Garmin's portal
}
```

Add `proxy: true` to `whoop` or `oura` only if the provider refuses calls from the app (see below).

---

## WHOOP

**What QK must do**

1. Sign in at `developer.whoop.com` with a WHOOP account (a WHOOP membership is needed) and create an app in the Developer Dashboard.
2. Register the **redirect URL**: the same address as `WEAR.redirectUri`. It must match exactly. WHOOP accepts `https://…` or an app link such as `yourapp://…`.
3. Tick the scopes **read:sleep**, **read:recovery** and **offline**. (`offline` is what gives a refresh token.)
4. Copy the **client id** into the app's runtime settings. Copy the **client secret** onto the server only.
5. Check WHOOP's current rule on how many members an app may have before WHOOP reviews it. The pages opened do not give the number.

**What the documentation says**

- OAuth 2.0. Sign-in address `https://api.prod.whoop.com/oauth/oauth2/auth`. Token address `https://api.prod.whoop.com/oauth/oauth2/token`.
- The token swap and the refresh both need the client secret. PKCE is not mentioned. So a server is needed.
- The `state` value must be eight characters. The app makes one that length.
- Refresh tokens are single-use: each refresh gives a new one and cancels the old one.
- API version 2. Sleep: `GET /v2/activity/sleep`. Recovery: `GET /v2/recovery`. Up to 25 records a page; the next page uses `nextToken`.
- Limits: 100 requests a minute and 10,000 a day. Over that, WHOOP answers 429 and the app stops and tries later.
- End access: `DELETE /v2/user/access`. Disconnect calls it.
- Sleep gives start, end, time zone, a nap flag, and totals for light, deep and REM. It does not give stage-by-stage times.
- Recovery gives resting heart rate, HRV as RMSSD in milliseconds, and skin temperature in °C.

**Not verified**

- Never run against a real WHOOP account.
- Whether WHOOP's API accepts calls straight from the app (browser "CORS"). The docs do not say. If it refuses, set `proxy: true` and build the proxy endpoint.
- The docs do not state the unit of `resting_heart_rate` or `respiratory_rate`. The app reads them as beats and breaths a minute and range-checks both.

Pages opened: `https://developer.whoop.com/docs/developing/oauth`, `https://developer.whoop.com/api/`, `https://developer.whoop.com/docs/developing/user-data/sleep`, `https://developer.whoop.com/docs/developing/user-data/recovery`, `https://developer.whoop.com/docs/developing/pagination`, `https://developer.whoop.com/docs/developing/rate-limiting`.

---

## Oura

**What QK must do**

1. Register an API application with Oura (the "API Applications" page in the Oura cloud account, `cloud.ouraring.com`).
2. Register the **redirect URL**: the same address as `WEAR.redirectUri`. It must match exactly.
3. Tick the scope **daily**. (If HRV comes back empty in the first real test, **heartrate** may also be needed. Not confirmed.)
4. Copy the **client id** into the app's runtime settings. Copy the **client secret** onto the server only.
5. An Oura app is limited to **10 users** until Oura approves it. Apply for approval before launch.

**What the documentation says**

- OAuth 2.0. Sign-in address `https://cloud.ouraring.com/oauth/authorize`. Token address `https://api.ouraring.com/oauth/token`.
- The usual flow needs the client secret, so the server. PKCE is "recommended" and the app uses it, but it does not replace the secret.
- There is also a **client-side flow** that needs no server: the token lasts 30 days and there is no refresh, so the member signs in again each month. The app supports it (`flow: "token"`). It is off unless QK chooses it.
- **Personal access tokens were deprecated in December 2025** and are no longer available.
- Refresh tokens are single-use.
- Sleep: `GET /v2/usercollection/sleep` with `start_date`, `end_date`, and `next_token` for the next page.
- Each sleep has a type. Only `long_sleep` is treated as a night. `late_nap`, `rest` and the short `sleep` type are skipped.
- Sleep gives bedtime start and end with their time zone, 5-minute stages, total sleep, average HRV, average breathing rate, and lowest heart rate.
- Over the limit Oura answers 429 with a "retry after" time. The numbers are not published.
- Revoke address `https://api.ouraring.com/oauth/revoke?access_token=…`.

**Two judgement calls, set as switches in `js/wear-cloud.js` (`OURA_RULES`)**

- **HRV.** Oura's API page calls it "average heart rate variability during sleep" and does not name the measure. Oura's help centre is reported to say rMSSD, but that page would not open on 23 Dec; this is from a search summary, unverified. The switch is **off**, so Oura HRV is not stored at all until someone confirms the measure from Oura's own page. Then set `OURA_RULES.hrvAsRmssd` to `true`.
- **Resting heart rate.** Oura's API has no resting heart rate in beats a minute, only "lowest heart rate during sleep". The switch is **off**: Oura members get no resting heart rate from the cloud. Turning it on would show a lowest value under the name "resting".

**Not verified**

- Never run against a real Oura account.
- Whether Oura's API accepts calls straight from the app. The docs do not say. If not, set `proxy: true`.
- Which web method the revoke address expects. The server must try it against the real service.
- Whether `end_date` includes that day. The app asks one day past today to be safe.
- Whether a main night can ever arrive with type `sleep` instead of `long_sleep`. If so, that night is skipped (never guessed).

Pages opened: `https://cloud.ouraring.com/docs/authentication`; the live API description `https://cloud.ouraring.com/v2/static/json/openapi-1.44.json`; `https://support.ouraring.com/hc/en-us/articles/360025441974-Heart-Rate-Variability`; `https://ouraring.com/blog/what-is-heart-rate-variability/`. Would not open: `https://cloud.ouraring.com/v2/docs` (blank without a browser; the API description above is what that page shows) and `help.ouraring.com`.

---

## Garmin

Garmin is different. It is a **partner programme**, and a phone app cannot fetch a member's data.

**What QK must do**

1. Apply for the **Garmin Connect Developer Program, Starter Access (business)**: `https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/`. Garmin reviews the application. Ask for the **Health API**.
2. After approval, Garmin gives access to its **Developer Portal** and a test environment. The technical pages are only there.
3. From the portal, collect: the sign-in (authorise) address, the scopes or permissions to request, the client id and secret, the address where Garmin should push data, and how to end a member's link.
4. Give the developer the portal pages for **sleep**, **daily summaries** and **HRV**, so the server can translate them into the neutral shape above. Until then the server part for Garmin cannot be written.
5. Put the client id, the authorise address and the scopes in the app's runtime settings. The secret stays on the server.
6. **Update the privacy policy before switching Garmin on.** Garmin readings rest on the app's server for a short time. The consent text in the app already says so.

**What the documentation says**

- "All APIs in the Developer Program use OAUTH 2.0."
- Starter Access: Health API data is delivered by **push only** to the developer's server. Past data is not included. The number of users is limited.
- Enterprise (commercial terms): push or ping-and-pull, a month or more of past data, unlimited users.
- Health API covers sleep, heart rate, stress, pulse ox, respiration, body battery and more. Beat-to-beat data is Enterprise only.
- Garmin says integration usually takes 1 to 4 weeks after approval.
- Garmin also has a **Personal API** with public pages. Its FAQ says it "is not intended for commercial applications serving multiple end users". It is not used.

**Not verified (none of this is public)**

- The authorise address, token address, scopes, the push message's field names, the HRV measure, and how a member's link is ended. **None are in the code.** The app reads them from runtime settings or from the server.
- The Garmin test in `tests/wear-cloud.test.mjs` checks the app against **our own** neutral shape, not against Garmin's real messages.
- Whether Starter Access terms allow this app's use. QK should read the agreement.

Pages opened: `https://developer.garmin.com/gc-developer-program/overview/`, `https://developer.garmin.com/gc-developer-program/enterprise/health-api/`, `https://developer.garmin.com/gc-developer-program/enterprise/program-faq/`, `https://developer.garmin.com/gc-developer-program/personal/personal-api/`, `https://developer.garmin.com/gc-developer-program/personal/personal-faq/`, `https://developer.garmin.com/gc-developer-program/personal/swagger-docs/`. Not found (404): `/gc-developer-program/health-api/`, `/gc-developer-program/program-faq/`. Blank without a browser: `/gc-developer-program/enterprise/api-general/`.

---

## How it behaves, in short

- **Connect** shows the consent text first. Only "Agree and connect" opens the provider's sign-in page.
- **One source per night.** If the phone already has that night from Apple Health or Health Connect, it is kept. The cloud fills only empty nights. A later Apple Health read still replaces a cloud night for the same date.
- **Disconnect** asks the provider to end access (where it can), deletes the sign-in from the phone, and deletes the nights and readings that came from that provider. Typed nights and Apple Health nights stay. The provider keeps its own copy; the app says so.
- **Rate limit.** If a provider says "slow down", the app stops and tries again later. It reads at most every 3 hours.

## First real test, once keys exist (per provider)

1. Connect with one real account. Check the card says "Connected" and a night count appears.
2. Compare three nights with the provider's own app: bedtime, wake time, hours asleep, HRV, resting heart rate.
3. Take a nap. Check it is not added to the night.
4. Skip the device for a night. Check that night stays empty.
5. Disconnect. Check the nights are gone, typed nights remain, and the app no longer appears in the provider's account settings.
6. Only then remove the "not yet tested" line for that provider (`verified` in `js/wear-cloud.js`).
