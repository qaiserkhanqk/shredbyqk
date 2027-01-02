// The WHOOP features joined to version 353 (2 Jan 2027): one count of each session, the order of Home's one extra card, typed sleep
// only for friends, both new day patterns, one streak, and a privacy policy that follows the friends switch. Made-up data.
// Run: TZ=Asia/Dubai node tests/whoop-join.test.mjs
import { readFileSync } from 'node:fs';
import * as WK from '../js/workouts.js';
import * as HP from '../js/homeplan.js';
import * as TAGS from '../js/daytags.js';
import * as FR from '../js/community/friends.js';
import { CLUB_FLAGS } from '../js/community/flags.js';
import { streak } from '../js/store.js';
import { keyOf } from '../js/evidence.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; if (!c) console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got)?.slice(0, 300)); };
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const H = 36e5, MIN = 6e4, NOW = new Date(2026, 11, 20, 21).getTime(), at = (h, m = 0) => new Date(2026, 11, 20, h, m).getTime();
const hand = (start, mins, activity = 'running', id = 'h' + start) => ({ id, kind: 'activity', activity, start, mins, at: start });
const runs = S => (WK.workouts(S, NOW) || []).filter(w => w.activity === 'running').length, n = S => WK.workouts(S, NOW)?.length;

/* 1. Each session counts once */
ok('the same run added by hand and ticked in the run log is one run', runs({ acts: { log: [hand(at(7), 32)] }, run: { log: [{ at: at(7, 40), km: 5 }] } }) === 1);
ok('ticked two hours later: still one', runs({ acts: { log: [hand(at(7), 32)] }, run: { log: [{ at: at(9, 30), km: 5 }] } }) === 1);
ok('the same run added by hand and recorded with GPS is one run', runs({ acts: { log: [hand(at(7), 30)] }, runs: [{ id: 'g', at: at(7, 2), distM: 5000, movingSec: 1800 }] }) === 1);
ok('the same run from the watch, recorded and ticked is one run', runs({ outside: [{ id: 'w', activity: 'running', start: at(7), end: at(7, 31), mins: 31 }], runs: [{ id: 'g', at: at(7), distM: 5000, movingSec: 1800 }], run: { log: [{ at: at(7, 35), km: 5 }] } }) === 1);
ok('a morning run by hand and an evening run ticked are two', runs({ acts: { log: [hand(at(7), 32)] }, run: { log: [{ at: at(19), km: 5 }] } }) === 2);
ok('a morning GPS run and a different evening run ticked are two', runs({ runs: [{ id: 'g', at: at(7), distM: 5000, movingSec: 1800 }], run: { log: [{ at: at(19), km: 10 }] } }) === 2);
ok('a GPS run ticked that evening at the same distance is one', runs({ runs: [{ id: 'g', at: at(7), distM: 5050, movingSec: 1800 }], run: { log: [{ at: at(19), km: 5 }] } }) === 1);
ok('two runs by hand and two ticks are two, not one and not four', runs({ acts: { log: [hand(at(7), 30), hand(at(18), 30)] }, run: { log: [{ at: at(7, 35), km: 5 }, { at: at(18, 35), km: 5 }] } }) === 2);
ok('one tick never swallows two runs', runs({ acts: { log: [hand(at(7), 30), hand(at(8), 30)] }, run: { log: [{ at: at(8, 35), km: 5 }] } }) === 2);
ok('a tick that could not be that run (10 km in 20 minutes) is another run', runs({ acts: { log: [hand(at(7), 20)] }, run: { log: [{ at: at(7, 25), km: 10 }] } }) === 2);
ok('a ride and a run at the same hour are two', n({ acts: { log: [hand(at(7), 30, 'cycling')] }, run: { log: [{ at: at(7, 35), km: 5 }] } }) === 2);
ok('nothing logged is an empty list', n({}) === 0);
ok('training times see an activity added by hand', WK.trainingTimes({ acts: { log: [hand(at(7), 60, 'padel')] } }, NOW).some(t => t === at(7)));
ok('…but not a massage, physio or breathing, by hand or from Apple Health', !WK.trainingTimes({ acts: { log: [hand(at(7), 60, 'massage')] }, outside: [{ activity: 'physio', start: at(9), end: at(10), mins: 60 }] }, NOW).length);
ok('the app uses the one list for tired muscles', /OW\.recoveryLoad\(workouts\(S\)\)/.test(src('js/app.js')) && !/runWorkouts\(S\)/.test(src('js/app.js')));

/* 2. Home's one extra card */
const order = list => HP.extraOrder?.(list)?.map(x => x.id).join();
ok('the illness offer is first in line for the one extra card', order([{ id: 'weekMoment' }, { id: 'brainEarly', early: true }, { id: 'habitsCard' }]) === 'brainEarly,weekMoment,habitsCard');
ok('help and warnings stay above it', order([{ id: 'weekMoment' }, { id: 'brainHome', warn: true }, { id: 'brainEarly', early: true }]) === 'brainHome,brainEarly,weekMoment');
ok('without it, the order is exactly as before', order([{ id: 'weekMoment' }, { id: 'brainHome', warn: true }, { id: 'habitsCard' }]) === 'weekMoment,brainHome,habitsCard');
const fold = src('js/ux-fold.js');
ok('the offer has its own place, so it brings no second card with it', /brainEarly/.test(fold) && /recovery\.early-signal/.test(fold) && /extraOrder\(/.test(fold));
ok('a doctor card is marked, so Home knows it is a warning', /data-bxkind=/.test(src('js/brain-today-ui.js')) && /data-bxkind=doctor/.test(fold));

/* 3. Day patterns: typed nights (353) and resting heart rate (the journal), side by side */
const k = keyOf(NOW - 24 * H), next = keyOf(NOW), o = TAGS.dayOutcomes({ nights: { [next]: 6 }, rhr: { [next]: { value: 58 } }, now: NOW })[k];
ok('a day keeps the typed night and the heart rate', o?.sleep === 6 && o?.rhr === 58, o);
const food = src('js/food.js'), wire = food.split('\n').find(l => l.includes("$('#foodTags').onclick")) || '';
ok('Nutrition: taps and the time box both have their handler', wire.includes('onclick = onTagsClick') && wire.includes('onchange = e =>') && wire.includes('[data-jat]'), wire);
ok('Nutrition: 353\'s ideas card still sends an extra to the food log', food.includes("e.target.closest('[data-extra]') ? $('#foodLog') : $('#foodToday')"));
{ const F = {}; const c = TAGS.addCustom(F, 'Ginger shot'); TAGS.markItem(F, k, c.id, { n: 2 }); TAGS.markItem(F, k, c.id, { at: '07:30' }); TAGS.toggleTag(F.dayTags, k, 'travel');
  ok('a time, an amount and an ordinary tag live together on one day', F.dayNotes[k][c.id].n === 2 && F.dayNotes[k][c.id].at === '07:30' && F.dayTags[k].join() === [c.id, 'travel'].join(), F); }

/* 4. Friends: only hours the person typed */
const day = keyOf(NOW), me = { profile: { age: 30 } }, sleep = S => FR.numbers({ ...me, ...S }, ['sleep'], NOW).sleep;
const watch = { health: { data: { nights: { [day]: { asleepMin: 420, start: NOW - 20 * H, end: NOW - 13 * H, source: 'w', sourceName: 'Apple Watch' } } } } };
ok('a watch night is never sent', sleep(watch) === undefined, sleep(watch));
ok('nor the watch\'s hours filled into the Sleep page or the check-in', sleep({ ...watch, sleepLog: { nights: { [day]: { sleepH: 7, at: NOW - 12 * H, sleepFrom: 'device' } } } }) === undefined && sleep({ ...watch, readiness: [{ at: NOW - 12 * H, sleepH: 7, sleepFrom: 'device' }] }) === undefined);
ok('hours typed on the Sleep page are', sleep({ sleepLog: { nights: { [day]: { sleepH: 7, at: NOW - 12 * H } } } }) === 100, sleep({ sleepLog: { nights: { [day]: { sleepH: 7, at: NOW - 12 * H } } } }));
ok('hours typed in the check-in are', sleep({ readiness: [{ at: NOW - 12 * H, sleepH: 3.5 }] }) === 50, sleep({ readiness: [{ at: NOW - 12 * H, sleepH: 3.5 }] }));

/* 5. One streak */
const T = Date.now(), SS = { ...me, plan: { days: [] }, sessions: [0, 1, 2].map(i => ({ ex: 'squat', at: T - i * 24 * H - MIN, kg: 60, reps: 5, good: 5 })) };
ok('friends see the app\'s own streak, and the leaderboard keeps no other', streak(SS) > 0 && FR.numbers(SS, ['streak'], T).streak === streak(SS) && !/streak/i.test(src('js/leaderboard.js') + src('js/homeboard.js')), [streak(SS), FR.numbers(SS, ['streak'], T)]);

/* 6. The privacy policy follows the switch: never a feature that is not there */
const page = src('privacy.html'), plist = src('ios/App/App/Info.plist'), says = /with friends/i;
ok('the policy page speaks of sharing with friends only while friends is on', says.test(page) === CLUB_FLAGS.clubFriends);
ok('…and so do the iPhone\'s photo and camera questions', says.test(plist) === CLUB_FLAGS.clubFriends);
console.log(`whoop-join: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
