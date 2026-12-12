// Skin Log (js/skin.js): sun estimate, routine, ratings, photo light check. Run: node tests/skin.test.mjs
import * as K from '../js/skin.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5;
const utc = (y, m, d, h, mi = 0) => new Date(Date.UTC(y, m - 1, d, h, mi));

// Sun
const noonDubaiJune = K.sunElevation(25.2, 55.27, utc(2026, 6, 21, 8, 20)), noonDubaiDec = K.sunElevation(25.2, 55.27, utc(2026, 12, 21, 8, 20));
check('Dubai, midday in June: the sun is nearly overhead (85°+)', noonDubaiJune > 85 && noonDubaiJune <= 90, noonDubaiJune.toFixed(1));
check('Dubai, midday in December: about 41° up', Math.abs(noonDubaiDec - 41.4) < 2, noonDubaiDec.toFixed(1));
check('at night the sun is below the horizon and UV is 0', K.sunElevation(25.2, 55.27, utc(2026, 6, 21, 20)) < 0 && K.uvEstimate(25.2, 55.27, utc(2026, 6, 21, 20)) === 0);
check('UV estimate: Dubai June midday is very high (11+), December midday moderate (3–6)', K.uvEstimate(25.2, 55.27, utc(2026, 6, 21, 8, 20)) >= 11 && K.uvEstimate(25.2, 55.27, utc(2026, 12, 21, 8, 20)) >= 3 && K.uvEstimate(25.2, 55.27, utc(2026, 12, 21, 8, 20)) < 6, `${K.uvEstimate(25.2, 55.27, utc(2026, 6, 21, 8, 20))} ${K.uvEstimate(25.2, 55.27, utc(2026, 12, 21, 8, 20))}`);
check('London, December midday: low UV', K.uvEstimate(51.5, -0.13, utc(2026, 12, 21, 12)) < 3);
check('advice by band: low → optional, 4 → SPF 30+, 7 → reapply, 11 → SPF 50 and shade', /optional/.test(K.sunAdvice(1.5).text) && /SPF 30\+/.test(K.sunAdvice(4).text) && /reapply/.test(K.sunAdvice(7).text) && /SPF 50/.test(K.sunAdvice(11).text));

// Routine
const NOW = new Date(2026, 10, 29, 21).getTime(), k = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fullDay = { am: [...K.DEFAULT_ROUTINE.am], pm: [...K.DEFAULT_ROUTINE.pm] };
const done = { [k(NOW)]: fullDay, [k(NOW - DAY)]: fullDay, [k(NOW - 2 * DAY)]: { am: ['Cleanse'], pm: [] }, [k(NOW - 3 * DAY)]: fullDay };
check('routine streak: 2 full days in a row', K.routineStreak(done, K.DEFAULT_ROUTINE, NOW) === 2);
check('today not finished yet → the streak still counts up to yesterday', K.routineStreak({ [k(NOW - DAY)]: fullDay, [k(NOW - 2 * DAY)]: fullDay }, K.DEFAULT_ROUTINE, NOW) === 2);
check('sunscreen days this week', K.sunscreenDays(done, NOW) === 3);

// Ratings
const log = [{ at: NOW - 21 * DAY, r: { breakouts: 3, dryness: 1 } }, { at: NOW - 14 * DAY, r: { breakouts: 3, dryness: 2 } }, { at: NOW - 7 * DAY, r: { breakouts: 2, dryness: 2 } }, { at: NOW - 8 * 3600e3, r: { breakouts: 1, dryness: 2 } }];
const tr = K.ratingTrend(log);
check('rating trend: breakouts went from 2 to 1 (better), dryness unchanged', tr.find(x => x.id === 'breakouts').change === -1 && tr.find(x => x.id === 'dryness').change === 0);
check('a weekly rating is due after 7 days', K.ratingDue(log.slice(0, 3), NOW) === true && K.ratingDue(log, NOW) === false);
const pat = K.pattern(log, 'breakouts', at => ({ sleep: at > NOW - 10 * DAY ? 2 : 5, waterL: at > NOW - 10 * DAY ? 2.5 : 1.2 }));
check('own pattern: better weeks shown beside sleep and water, with "does not show one caused the other"', pat && pat.better.waterL > pat.worse.waterL && /does not show one caused the other/.test(pat.note), JSON.stringify(pat));
check('fewer than 4 rated weeks → no pattern shown', K.pattern(log.slice(0, 3), 'breakouts', () => ({ sleep: 3 })) === null);

// Photos
const px = v => { const a = new Uint8ClampedArray(64 * 4); for (let i = 0; i < a.length; i += 4) { a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; } return a; };
check('brightness of a mid-grey image is 128', Math.round(K.brightness(px(128))) === 128);
check('too dark and too bright photos are refused', !K.lightCheck(30).ok && !K.lightCheck(240).ok);
check('a well-lit photo of deep skin (mean brightness 45) is not refused as too dark', K.lightCheck(45).ok);
check('light very different from the first photo is flagged', !K.lightCheck(180, 120).ok && K.lightCheck(130, 120).ok);

// Honesty
const words = JSON.stringify([K.RATINGS, K.SCALE, K.SEE_A_DOCTOR, K.sunAdvice(7), K.lightCheck(130)]);
check('no skin age, hydration score, vitamin or cure claims', !/skin age|hydration (score|level|%)|vitamin|cure|heal|anti-?ageing miracle/i.test(words));
check('"see a doctor" list includes changing moles', K.SEE_A_DOCTOR.some(x => /mole/.test(x)));

console.log(fails ? `${fails} FAILED` : 'skin: all pass');
process.exit(fails ? 1 : 0);
