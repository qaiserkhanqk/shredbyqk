// Leaderboard score, mind check, Fitness Age lapse, broadcasts and the "Fitness Age went up" push.
import { targets } from '../js/nutrition.js';
import { compWeekStart } from '../js/periods.js';
import { keyOf } from '../js/evidence.js';
import { weekScore, weekStart, weekKey, displayName, ranked, monthTotals, weeksOfMonth, gapLine, pointsPerDay, MAX } from '../js/leaderboard.js';
import { poorDays, mindDue, goodNews, reply } from '../js/mind.js';
import { liveFitAge, ifStopped, daysSinceTraining } from '../js/fitnessage.js';
import { audienceOf, awayText, BROADCAST_TEMPLATES, fill } from '../js/dash.js';
import { broadcastJobs, lapseMsg, plan } from '../tools/push-checkins.mjs';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
// 22 Dec 2026: NOW is Friday 18:00 on the community clock (Asia/Dubai), the clock the week below runs on. It was Friday
// 18:00 on the machine's own clock, so on a machine far from Dubai it was another point in the competition week
// (Kiritimati: Friday 08:00 Dubai, so Friday's dinner had not happened; Los Angeles: Saturday 06:00 Dubai).
const DAY = 864e5, NOW = new Date('2026-11-27T18:00:00+04:00').getTime(); // Friday evening
// 19 Dec 2026: the week is the COMPETITION week (Monday 00:00 Asia/Dubai, js/periods.js), as weekScore has used since
// 16 Dec. The phone-local weekStart made this file fail on a Mac set to Asia/Karachi (Monday 00:00 PKT is Sunday 23:00
// in Dubai, so the food tip saw 2 days left, not 3). Test-only fix; no app behaviour changed.
const WS = compWeekStart(NOW);
const at = (d, h = 9) => WS + d * DAY + h * 3600e3; // d = 0 Monday

// ---- Weekly score ----
check('week key is the Monday', weekKey(NOW) === '2026-11-23', weekKey(NOW));
const PROF = { weightKg: 80, heightCm: 178, age: 40, sex: 'male' }, KC = targets(PROF).kcal, PR = targets(PROF).protein;
const full = {
  plan: { days: [1, 3, 5, 0] },
  sessions: [0, 2, 3, 4].map(d => ({ at: at(d), ex: 'squat', reps: 8 })),
  fitage: [{ at: NOW - 5 * DAY, fitnessAge: 30, age: 40 }],
  readiness: [0, 1, 2, 3, 4].map(d => ({ at: at(d, 7), sleepQ: 1, fatigue: 1, soreness: 1, stress: 1 })),
  calm: [{ at: at(2, 21) }],
  // 15 Dec 2026: dinner moved from 19:00 to 17:00. The clock is Friday 18:00, so Friday's 19:00 dinner was in the
  // future and no longer counts (brief §5.1: only events that have happened score).
  // 2026-11-28: food and steps count too. 5 days with 2 meals and protein met; 5 days at the step goal.
  profile: PROF,
  food: { log: [0, 1, 2, 3, 4].flatMap(d => [{ at: at(d, 8), meal: 'Breakfast', kcal: KC * 0.4, protein: PR * 0.45, carbs: 50, fat: 20, low: 0, high: 0 }, { at: at(d, 17), meal: 'Dinner', kcal: KC * 0.6, protein: PR * 0.55, carbs: 80, fat: 30, low: 0, high: 0 }]),
    // 22 Dec 2026: step days are keyed Monday to Friday of the competition week (was the machine's own date of each instant).
    steps: Object.fromEntries([0, 1, 2, 3, 4].map(d => [keyOf(at(d), 'Asia/Dubai'), 9000])) },
};
const f = weekScore(full, WS, NOW);
check('score: everything done → 100', f.score === 100, JSON.stringify(f));
check('score: nothing logged → 0, with tips', weekScore({}, WS, NOW).score === 0 && weekScore({}, WS, NOW).tips.length >= 2);
check('score: fair at any age: 10 years younger than your age = full fitness points at 60 or 30 (model floor is 18)',
  weekScore({ fitage: [{ at: NOW, fitnessAge: 50, age: 60 }] }, WS, NOW).parts.fitness === weekScore({ fitage: [{ at: NOW, fitnessAge: 20, age: 30 }] }, WS, NOW).parts.fitness && weekScore({ fitage: [{ at: NOW, fitnessAge: 20, age: 30 }] }, WS, NOW).parts.fitness > 0);
check('score: Fitness Age older than you scores less', weekScore({ fitage: [{ at: NOW, fitnessAge: 45, age: 40 }] }, WS, NOW).parts.fitness === 3); // 5 years older: a quarter of the 10 points (2.5, rounded)
check('score: a Fitness Age test over 45 days old earns nothing (retest monthly)', weekScore({ fitage: [{ at: NOW - 60 * DAY, fitnessAge: 30, age: 40 }] }, WS, NOW).parts.fitness === 0);
check('score: training half the planned days → half the training points', weekScore({ plan: { days: [1, 3, 5, 0] }, sessions: [{ at: at(0), reps: 8 }, { at: at(1), reps: 8 }] }, WS, NOW).parts.train === Math.round(MAX.train / 2)); // 15 Dec 2026: a set needs some work in it (reps, time, distance, or a finished guided session) to count
check('score: last week\'s sessions don\'t count this week', weekScore({ sessions: [{ at: WS - DAY }] }, WS, NOW).parts.train === 0);
const poorSleep = weekScore({ ...full, readiness: full.readiness.map(r => ({ ...r, sleepQ: 7 })) }, WS, NOW);
check('score: bad sleep all week → no sleep points, rest unchanged', poorSleep.parts.sleep === 0 && poorSleep.parts.train === MAX.train);
const twoChecks = weekScore({ readiness: full.readiness.slice(0, 2) }, WS, NOW);
check('score: checking in only 2 days earns 2/5 of the daily points', twoChecks.parts.sleep === Math.round(MAX.sleep * 0.4));
check('score: tips say how to earn more, biggest first', twoChecks.tips[0].pts >= twoChecks.tips[twoChecks.tips.length - 1].pts);

// ---- Names and ranking ----
check('board name: nickname wins', displayName({ name: 'Ali Khan', nickname: 'Beast Mode' }) === 'Beast Mode');
check('board name: otherwise first name + initial, never the full name', displayName({ name: 'Ali Raza Khan' }) === 'Ali R.' && displayName({}) === 'Shredder');
check('ranking: ties share a rank', ranked([{ score: 80 }, { score: 90 }, { score: 80 }, { score: 70 }]).map(r => r.rank).join() === '1,2,2,4');
check('month: a month that starts mid-week has a board from day one (1 Dec 2026 is a Tuesday: the week of 30 Nov is December)', weeksOfMonth('2026-12', '2026-11-30').join() === '2026-11-30' && !weeksOfMonth('2026-11').includes('2026-11-30'));
check('month: weeks are the Mondays in the month, up to this week', weeksOfMonth('2026-11', '2026-11-23').join() === '2026-11-02,2026-11-09,2026-11-16,2026-11-23');
const mt = monthTotals([
  { client_id: 'steady', week: '2026-11-02', score: 60 }, { client_id: 'steady', week: '2026-11-09', score: 60 }, { client_id: 'steady', week: '2026-11-16', score: 60 }, { client_id: 'steady', week: '2026-11-23', score: 60 },
  { client_id: 'late', week: '2026-11-16', score: 70 }, { client_id: 'late', week: '2026-11-23', score: 70 },
  { client_id: 'quit', week: '2026-10-26', score: 90 }, { client_id: 'quit', week: '2026-11-02', score: 90 },
], '2026-11', { asOf: '2026-11-23' });
check('month: average a week from their first week, so a mid-month joiner can win', mt.map(r => `${r.client_id}${r.score}`).join() === 'late70,steady60,quit23', JSON.stringify(mt));
const board = [{ rank: 1, name: 'Sara A.', score: 80 }, { rank: 2, name: 'Omar', score: 71 }, { rank: 3, name: 'Ali K.', score: 65, me: true }];
// 15 Dec 2026 (brief §3): deliberate wording change. The gap is a fact, not a promise ("one training day gets you
// there" ignored that others train too), and #1 no longer names the person behind them.
check('gap: how far to the next place, no promise', /^6 points behind #2\.$/.test(gapLine(board)), gapLine(board));
check('gap: #1 is told plainly', gapLine([{ rank: 1, name: 'Sara', score: 80, me: true }, { rank: 2, name: 'Omar', score: 71 }]) === "You're #1 right now.");
check('gap: one training day is worth 30 ÷ planned days', pointsPerDay({ plan: { days: [1, 2, 3, 4, 5] } }) === 6 && pointsPerDay({}) === 8);
// Food and steps
const noFood = weekScore({ ...full, food: { log: [], steps: full.food.steps } }, WS, NOW);
// 18 Dec 2026: V300 audit Phase 1. NOW is a Friday evening, so only 3 days are left (Fri, Sat, Sun): the food tip
// asks for 3 more days worth 12 points, not 5 days worth 20 (deliberate: never more qualifying days than remain).
check('food: nothing logged → no food points, and the tip says how to earn them in the days left', noFood.parts.food === 0 && noFood.suggestions.some(t => t.part === 'food' && /on 3 more days/.test(t.text) && t.pts === 12), JSON.stringify(noFood.suggestions));
const lowProtein = weekScore({ ...full, food: { ...full.food, log: full.food.log.map(e => ({ ...e, protein: 20 })) } }, WS, NOW);
check('food: meals logged but protein far short → no food points', lowProtein.parts.food === 0);
const noSteps = weekScore({ ...full, food: { ...full.food, steps: {} } }, WS, NOW);
const overEat = weekScore({ ...full, food: { ...full.food, log: full.food.log.map(e => ({ ...e, kcal: e.kcal * 1.3 })) } }, WS, NOW);
check('food: protein hit but 30% over calories → not following the plan, no food points', overEat.parts.food === 0);
const close = weekScore({ ...full, food: { ...full.food, log: full.food.log.map(e => ({ ...e, kcal: e.kcal * 0.93 })) } }, WS, NOW);
check('food: 7% under calories, protein hit → still following the plan', close.parts.food === 20);
check('steps: no step days → no step points', noSteps.parts.steps === 0 && noSteps.score === 90);
check('the parts add up to 100', Object.values(MAX).reduce((a, b) => a + b, 0) === 100);

// ---- Mind check ----
const rough = { readiness: [{ at: NOW - DAY, sleepQ: 6, stress: 3 }, { at: NOW - 2 * DAY, sleepQ: 3, stress: 6 }] };
check('mind: two poor days in the last four → ask', poorDays(rough, NOW) === 2 && mindDue(rough, NOW));
check('mind: one poor night → don\'t ask', !mindDue({ readiness: [{ at: NOW - DAY, sleepQ: 7 }] }, NOW));
check('mind: asked 3 days ago → don\'t ask again yet', !mindDue({ ...rough, mind: [{ at: NOW - 3 * DAY, answer: 'good' }] }, NOW));
check('mind: "slept badly" in the training check counts', poorDays({ checkinLog: [{ at: NOW - DAY, sleep: 'bad' }, { at: NOW - 2 * DAY, sleep: 'bad' }] }, NOW) === 2);
const trained = { sessions: [1, 3, 5, 8, 10].map(d => ({ at: NOW - d * DAY })), vitals: [{ at: NOW - 2 * DAY, bpm: 61 }, { at: NOW - 20 * DAY, bpm: 60 }], fitage: [{ at: NOW - 9 * DAY, fitnessAge: 33, age: 43, sex: 'male', raw: 50.316, activity: { pick: 'moderate' } }] };
const news = goodNews(trained, NOW);
check('mind: reassurance comes from their own numbers', /5 days/.test(news[0]) && news.some(n => /61/.test(n)) && news.some(n => /30–39 age group/.test(n)), news.join(' | '));
// 26 Dec 2026, deliberate change (Longevity brief): the age group, and only from a confirmed activity answer. Was: "Your Fitness Age is 33".
check('mind: an older Yes/No estimate is not used as good news, and no whole-year age is said', !goodNews({ ...trained, fitage: [{ at: NOW - 9 * DAY, fitnessAge: 33, age: 43 }] }, NOW).some(n => /fitness estimate|Fitness Age/i.test(n)) && !news.some(n => /\b33\b/.test(n)));
check('mind: nothing logged → still a kind, true message', goodNews({}, NOW).length === 1);
check('mind: "a bit low" lightens today', reply('low', trained, NOW).light === true);
const s = reply('struggling', trained, NOW);
check('mind: "struggling" → support, talk to someone, emergency number', s.support && /talk to someone/i.test(s.text) && /emergency/i.test(s.text));

// ---- Fitness Age when training stops ----
const test = { at: NOW - 30 * DAY, sex: 'male', age: 40, waist: 95, rhr: 66, active: true, fitnessAge: 38 };
check('lapse: days since training', daysSinceTraining([{ at: NOW - 3 * DAY }, { at: NOW - 16 * DAY }], NOW) === 3);
const live = liveFitAge([test], [{ at: NOW - 16 * DAY }], NOW);
// QK Health brief (12 Dec 2026): a gap can prompt a re-test; only a confirmed reassessment changes the result.
check('lapse: 16 days off → same Fitness Age, and a prompt to re-test (no silent change)', !live.lapsed && live.fitnessAge === 38 && live.needsUpdate === true, JSON.stringify(live));
for (const d of [14, 30, 60, 90]) check(`lapse: day ${d} with no new test → still 38 (no silent change)`, liveFitAge([{ ...test, at: NOW - d * DAY }], [{ at: NOW - d * DAY }], NOW).fitnessAge === 38);
check('lapse: 10 days off → no change (a busy week is fine)', !liveFitAge([test], [{ at: NOW - 10 * DAY }], NOW).lapsed);
check('lapse: no "if you stopped" age is sent to the server (no counterfactual score off the phone)', ifStopped(test) === null);

// ---- Push: lapse and broadcasts ----
const day = '2026-11-27';
const prof = { id: 'a', name: 'Ali Khan', notify: 'essential', last_train: '2026-11-10', care: { fitAge: { fa: 38, ifStopped: 41 } } };
check('push: 17 days off → no "Your Fitness Age went up" message (it did not change)', lapseMsg(prof, day) === null, JSON.stringify(lapseMsg(prof, day)));
check('push: not again within 14 days', lapseMsg({ ...prof, lapse_sent: '2026-11-20' }, day) === null);
check('push: trained recently → nothing', lapseMsg({ ...prof, last_train: '2026-11-25' }, day) === null);
const subs = [{ client_id: 'a', endpoint: 'e1' }, { client_id: 'b', endpoint: 'e2' }];
check('push: no lapse job is planned', !plan({ profiles: [prof], subs, plans: [], day }).some(j => j.kind === 'lapse'));
const bj = broadcastJobs({ messages: [{ id: 1, client_id: 'a', title: 'Dr. Doom aa gaya', body: 'Lekin tum gym nahi aaye' }, { id: 2, client_id: 'b', title: 'x', body: 'y' }], subs, profiles: [prof, { id: 'b', notify: 'off' }] });
// 20 Dec 2026 (QK decision H): the lock screen shows the coach's words only when the client chose detailed previews
// (profiles.push_detail = true); by default it says "Shred". The old check read the coach's title off the push.
check('broadcast: sent to each phone, not to people who turned notifications off; generic words by default', bj.length === 1 && bj[0].msg.title === 'Shred' && !/Doom|gym/.test(bj[0].msg.title + bj[0].msg.body) && bj[0].msg.url === './');
{ const bd = broadcastJobs({ messages: [{ id: 1, client_id: 'a', title: 'Dr. Doom aa gaya', body: 'Lekin tum gym nahi aaye' }], subs, profiles: [{ ...prof, push_detail: true }] });
  check('broadcast: the coach\'s own words only for a client who chose detailed previews', bd.length === 1 && bd[0].msg.title === 'Dr. Doom aa gaya'); }

// ---- Broadcast audiences ----
const clients = [{ id: 'a', name: 'Ali' }, { id: 'b', name: 'Sara' }, { id: 'c', name: 'Omar' }];
const lastTrain = new Map([['a', NOW - DAY], ['b', NOW - 10 * DAY]]);
check('audience: not trained in 7+ days (and never)', audienceOf(clients, 'quiet', { lastTrain, now: NOW }).map(c => c.id).join() === 'c,b');
check('audience: trained this week', audienceOf(clients, 'active', { lastTrain, now: NOW }).map(c => c.id).join() === 'a');
const lastOpen = new Map([['a', NOW - DAY], ['b', NOW - 40 * DAY], ['c', NOW - 100 * DAY]]);
const nt = audienceOf(clients, 'notrain', { lastTrain, away: 3, now: NOW });
check('hasn\'t trained for 3+ days: longest away first, never-trained included', nt.map(c => c.id).join() === 'c,b' && nt[0].trainDays === Infinity && Math.round(nt[1].trainDays) === 10, JSON.stringify(nt));
check('hasn\'t opened for 1 month+', audienceOf(clients, 'noopen', { lastOpen, away: 30, now: NOW }).map(c => c.id).join() === 'c,b');
check('hasn\'t opened for 3 months+', audienceOf(clients, 'noopen', { lastOpen, away: 90, now: NOW }).map(c => c.id).join() === 'c');
check('away text: days, weeks, months, never', [awayText(4), awayText(21), awayText(95), awayText(Infinity)].join() === '4 days,3 weeks,3 months,never');
check('templates: the Dr. Doom one is there, with their name filled in', /Dr\. Doom aa gaya, lekin gym abhi tak aap ka intezar kar raha hai, Ali!/.test(fill(BROADCAST_TEMPLATES[0].body, 'Ali Khan')));

if (fail) { console.log(`\n${fail} failed`); process.exit(1); }
console.log('\nleaderboard, mind, lapse and broadcast: all passed');
