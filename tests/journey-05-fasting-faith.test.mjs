/**
 * Acceptance journey 05 (docs/founder/2026-12-23/acceptance-journeys.md): a fasting client; "not fasting today";
 * a client declining faith features. Real modules, synthetic people, no browser.
 *
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/journey-05-fasting-faith.test.mjs
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/journey-05-fasting-faith.test.mjs
 *
 * Given   a client in Ramadan mode.
 * When    they open the day.
 * Then    training, meals and water are placed around suhoor and iftar as one set, and prayer times are worked out
 *         on the phone.
 * Recover "Not fasting today" (a man or a woman, no reason asked) removes the fasting rule for that day only.
 * Refuse  a client who chose no faith content gets no recitation, no dua and no faith card. With Ramadan mode off,
 *         nothing from it shows.
 *
 * QK's decision, 23 Dec 2026: the "Name of Allah" card on Home is shown to a new client, with a Hide button.
 */
import { readFileSync } from 'node:fs';
import * as BT from '../js/brain-today.js';
import { setExtra, extrasHTML, FLAGS } from '../js/brain-checkin.js';
import { ramadanDay } from '../js/ramadan-plan.js';
import { ramadanOn } from '../js/personal.js';
import * as prayer from '../js/prayer.js';
import * as calm from '../js/calm.js';
import * as dailyName from '../js/dailyname.js';
import { hasFlag } from '../js/health-profile.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got === undefined ? '' : '  ' + JSON.stringify(got))); } };
const DAY = 864e5, NOW = Date.parse('2027-02-20T08:00:00'), TODAY = '2027-02-20', TOMORROW = '2027-02-21';
const person = (sex, extra = {}) => ({ profile: { sex, age: 34, goal: 'muscle', ramadan: { until: NOW + 15 * DAY }, ...extra.profile }, sessions: [], loads: [], readiness: [], moodLog: [{ day: TODAY, at: NOW, mood: 3 }], health: { data: { nights: {}, nightly: {}, daily: {} } }, ...extra.state });
const decide = (S, now = NOW) => BT.decideToday(S, { now });
const setOf = d => Object.fromEntries(d.changes.map(c => [c.setting, c.value]));
const snapshot = S => JSON.stringify(S);

for (const sex of ['male', 'female']) {
  // ---------------------------------------------------------------- Success: a fasting day, one coordinated set
  const S = person(sex), before = snapshot(S);
  const d = decide(S);
  ok(`${sex}: Ramadan mode is on`, ramadanOn(S.profile, NOW));
  ok(`${sex}: the fasting rule fires once`, d.fired.filter(id => id === 'recovery.ramadan').length === 1, d.fired);
  ok(`${sex}: training and food are set together, around iftar and suhoor`, setOf(d).session === 'after-iftar' && setOf(d).food === 'suhoor-iftar', setOf(d));
  ok(`${sex}: working out the day writes only the brain's own bookkeeping, never the profile, the mood log or the plan`, (() => { const { dayBrain, ...rest } = JSON.parse(snapshot(S)); return JSON.stringify(rest) === before; })());
  const day = ramadanDay(S, { t: { kcal: 2200, protein: 120 }, trainDay: true });
  ok(`${sex}: three sittings, at dawn, sunset and after Taraweeh`, day.meals?.map(m => m.name).join() === 'Sehri,Iftar,Late' && /dawn/.test(day.meals[0].when) && /sunset/.test(day.meals[1].when), day.meals?.map(m => [m.name, m.when]));
  ok(`${sex}: the day's protein is spread over the three sittings`, Math.abs(day.meals.reduce((a, m) => a + m.protein, 0) - 120) <= 10, day.meals.map(m => m.protein));
  ok(`${sex}: water is placed between iftar and sehri`, day.fluids.some(f => /iftar/i.test(f) && /sehri/i.test(f)), day.fluids);
  ok(`${sex}: training is placed before or after iftar, and the hard work is eased`, day.training.some(t => /before iftar/i.test(t)) && day.training.some(t => /after iftar/i.test(t)) && day.training.some(t => /10.30%/.test(t)), day.training);
  ok(`${sex}: no hard cut is planned in the fast`, day.notes.some(n => /not for a hard cut/i.test(n)));

  // ---------------------------------------------------------------- Recovery: "Not fasting today"
  const html = extrasHTML(S.moodLog[0], { ramadanOn: ramadanOn(S.profile, NOW) });
  ok(`${sex}: "Not fasting today" is offered in Ramadan mode`, html.includes('data-mood="x:notFasting"') && html.includes(FLAGS.notFasting), html.slice(0, 300));
  ok(`${sex}: it is a single tap, with no reason asked`, !/reason|why/i.test(FLAGS.notFasting) && Object.keys(FLAGS).filter(k => /fast/i.test(k)).length === 1);
  S.moodLog = setExtra(S.moodLog, TODAY, 'notFasting');
  ok(`${sex}: the only write is today's flag`, JSON.stringify(S.moodLog) === JSON.stringify([{ day: TODAY, at: NOW, mood: 3, x: { notFasting: true } }]), S.moodLog);
  const d2 = decide(S);
  ok(`${sex}: not fasting today: no fasting rule`, !d2.fired.includes('recovery.ramadan'), d2.fired);
  ok(`${sex}: not fasting today: training and food are not moved to iftar`, setOf(d2).session !== 'after-iftar' && setOf(d2).food !== 'suhoor-iftar', setOf(d2));
  // Tomorrow is a new day: the flag was for today only.
  const tomorrow = Date.parse(TOMORROW + 'T08:00:00');
  S.moodLog.push({ day: TOMORROW, at: tomorrow, mood: 3 });
  ok(`${sex}: the next day she or he is fasting again`, decide(S, tomorrow).fired.includes('recovery.ramadan'));
  // Tapping it again today takes it off.
  S.moodLog = setExtra(S.moodLog, TODAY, 'notFasting');
  ok(`${sex}: a second tap undoes it`, !S.moodLog.find(e => e.day === TODAY).x && decide(S).fired.includes('recovery.ramadan'));
}

// ------------------------------------------------------------------ Outside Ramadan mode nothing from it shows
{
  const S = person('male'); delete S.profile.ramadan;
  const d = decide(S);
  ok('Ramadan mode off: no fasting rule and no iftar timing', !d.fired.includes('recovery.ramadan') && setOf(d).session !== 'after-iftar');
  ok('Ramadan mode off: "Not fasting today" is not offered', !extrasHTML(S.moodLog[0], { ramadanOn: ramadanOn(S.profile, NOW) }).includes('notFasting'));
  ok('Ramadan mode ended: it is off again', !ramadanOn({ ramadan: { until: NOW - DAY } }, NOW));
}

// ------------------------------------------------------------------ A health condition: the app does not plan the fast
{
  const S = person('female', { profile: { healthFlags: ['diabetes'] } });
  const day = ramadanDay(S, { t: { kcal: 1800, protein: 100 } });
  ok('the fixture is a declared condition, read through js/health-profile.js', hasFlag(S, 'diabetes'));
  ok('with a declared condition the fast is not planned; the doctor comes first', day.doctorFirst === true && /doctor/i.test(day.text) && !day.meals, day);
}

// ------------------------------------------------------------------ Prayer times are worked out on the phone
{
  const src = readFileSync(new URL('../js/prayer.js', import.meta.url), 'utf8');
  ok('the prayer module makes no network call', !/\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/.test(src));
  const ZONE = { Karachi: 5, Dubai: 4 }; // hours from UTC, given so the result does not depend on where the test runs
  for (const name of ['Karachi', 'Dubai']) {
    const c = prayer.city(name);
    const t = c && prayer.prayerTimes(new Date(NOW), { lat: c.lat, lng: c.lng, method: prayer.methodFor(c.lat, c.lng), tz: ZONE[name] });
    ok(`${name}: five prayers in order`, !!t && prayer.PRAYERS.every((p, i, a) => t[p] instanceof Date && (i === 0 || t[p] > t[a[i - 1]])), t);
    const f = c && prayer.fasting(new Date(NOW), { lat: c.lat, lng: c.lng, method: prayer.methodFor(c.lat, c.lng), tz: ZONE[name] });
    ok(`${name}: suhoor ends before iftar, a fast of 10 to 16 hours`, !!f && f.suhoorEnds < f.iftar && f.hours >= 10 && f.hours <= 16, f);
  }
}

// ------------------------------------------------------------------ Refusal: a client who chose no faith content
{
  const secular = { prefs: { secularCalm: true }, calmPrefs: { quran: true, dua: true } };
  ok('no recitation, no dua, no faith wording once she chose none', !calm.recitationOn(secular) && !calm.duaOn(secular) && !calm.faithOn(secular));
  ok('the faith card is not shown to her', dailyName.cardShown(undefined, secular.prefs) === false);
  const fresh = {};
  ok('a new client who has chosen nothing: no recitation and no dua play', !calm.recitationOn(fresh) && !calm.duaOn(fresh));
  // QK, 23 Dec 2026: the card is shown to a new client, and it carries a Hide button.
  ok('a new client sees the faith card (QK, 23 Dec 2026)', dailyName.cardShown(undefined, undefined) === true && dailyName.cardShown({}, {}) === true);
  ok('after Hide it is gone, and stays gone', dailyName.cardShown({ hide: true }, {}) === false);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('Home uses that one rule', /el\.hidden = !dailyName\.cardShown\(F, S\.prefs\)/.test(app));
  ok('the card carries a Hide button', /data-faith="hide">Hide<\/button>/.test(app));
  ok('Hide is remembered', /data-faith[^\n]*hide[^\n]*\n?[^\n]*F\.hide = true|F\.hide = true/.test(app));
}

// ------------------------------------------------------------------ Forbidden: faith practice in a coach request
{
  const coach = readFileSync(new URL('../js/brain-today.js', import.meta.url), 'utf8');
  ok('the coach row builder carries no fasting, prayer or faith field', !/notFasting|faith|prayer|quran|dua\b/i.test((coach.match(/export function forCoach[\s\S]*?\n}/) || [''])[0]));
}

console.log(`journey-05: ${pass} passed, ${fail} failed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
process.exit(fail ? 1 : 0);
