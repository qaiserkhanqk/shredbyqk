# Pakistan and UAE fit (five-star roadmap, batch 4)

25 December 2026. There is no benchmark app. The test is whether a member in Karachi, Lahore, Islamabad, Peshawar,
Dubai or Abu Dhabi finds the app made for them. No score is given: a department is "built out" when every gap code can
close is closed and tested.

**Status: in progress. Audited on 25 Dec.** What was built in this run is in section 3; the rest of section 4 is next.

## 1. What is already there (read from the code on 25 Dec)

| Area | What the code holds | Where |
|---|---|---|
| Language | Urdu for Nutrition and 18 other cards, spoken coaching cues, Muhammad in English, Urdu, Roman Urdu and Hindi. The "aap" rule holds: the familiar form exists only for men aged 13 to 30 | `js/food-ur.js`, `js/ur-cards.js`, `js/coach-ur.js`, `js/assist-i18n.js` |
| Local food | 2,254 places: Karachi 541, Lahore 535, Islamabad 331, Peshawar 277, Rawalpindi 151, Dubai 168, Abu Dhabi 16, Sharjah 12. Halal by default. Hand portions | `js/places-*.js`, `js/halal.js`, `js/hand-portions.js` |
| Faith (all opt-in) | Prayer times that work offline (14 methods, Hanafi Asr), Ramadan mode and plan, worship tracker | `js/prayer.js`, `js/ramadan-plan.js`, `js/ramadanworship.js` |
| Climate | Temperature and feels-like (off by default), heat-aware water and running advice | `js/weather.js`, `js/hydration.js`, `js/run-guard.js` |
| Measures | Waist to height, the same line for everyone (NICE NG246). South Asian waist lines (90 and 80 cm) in Metabolic Health | `js/whtr.js`, `js/lg-core.js` |
| Formats | cm or feet and inches, kg or lb, UK date format, Dubai and Karachi time zones | across the app |
| Offline | The whole app installs for offline use; prayer times and Help work with no signal | `sw.js` |

## 2. Checked and found sound

- No stray "tum" or "tu" form in Urdu script or Roman Urdu outside the one allowed case.
- No helplines were added (QK's decision of 23 Dec stands).

## 3. Built in this run

See the progress log entry of 25 Dec in `five-star-roadmap.md` for what landed and its tests.

## 4. Gaps code can close (ranked by what a member would notice)

1. **Prayer times and the forecast start in Dubai for everyone.** A Lahore member who turns prayer times on gets
   Dubai's city and method until they change it, and the forecast follows the same city. The member's own city is
   already known from Nutrition. Small.
2. **48 of the app's 58 Pakistan cities, and 6 UAE ones, are missing from the prayer city list.** Each needs its
   coordinates checked against a public source before it goes in. Small.
3. **The heat note on every run plan is written for the UAE** and gives 998, the UAE ambulance number, to members in
   Pakistan. It should follow the member's country. Small. **Safety: goes first on the next run.**
4. **Heat numbers with no source or [J] label**: 32 and 40 °C in `js/brain-signals.js:449`, 25 °C in
   `js/running.js:228`. Small.
5. **No air quality anywhere.** Lahore and Karachi smog days matter for outdoor training. A public feed exists; the
   thresholds need a source. Behind a switch, off. Medium.
6. **Between midnight and 5 am local time some screens use the wrong day**, because they count days in UTC:
   the genes date check, the posture streak, run days, date pickers on rehab and bloods. Small each.
7. **Training reminders ignore Ramadan and prayer times** (meal reminders already respect them). Small to medium.
8. **Menu prices always say "Rs"**, in the UAE too. Small.
9. **Help: Pakistan city names are not recognised** (the UAE has nine), so "Lahore" falls to "other". Small.
10. **"Home, nothing" at sign-up does not reach the equipment list**; the Home set-up still assumes dumbbells and
    bands. Small.
11. **Urdu that no native reader has checked is not marked for the member.** Add a "waiting for review" line. Small.
12. **The waist reference in Metabolic Health starts at "Not sure"**; pre-select South Asian for members in Pakistan.
    Small.
13. **Urdu covers 18 cards only.** Home scores, Training, Mind, Longevity and most of sign-up are English. Large; any
    new Urdu ships marked as not yet reviewed.
14. Friday Dhuhr is not labelled Jumu'ah. Small.
15. No Jafari prayer method. Small; the angles need a source.
16. The 19 MB background download ignores the phone's data-saver setting. Medium.

### Tests missing

- No unit test for `js/food-ur.js` or `js/bodycomp-ui.js`.
- No data check on the places files; 1,957 Pakistan places carry no country field.

## 5. Needs QK

- **A native Urdu reader**: 475 card lines plus Muhammad's Urdu. The sign-off sheet is empty.
- **Abu Dhabi (16 places) and Sharjah (12)** need restaurant research to match Dubai and the Pakistan cities.
- **A Pakistan food composition table** and fortification figures, as a file.
- **A decision on the slow first open** (about 55 seconds on a slow connection): bundle or split the files.
- **A clinician** for heat and air-quality thresholds.
