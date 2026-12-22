// The Ayesha 28-day journey (QK intelligence brief, 12 Dec 2026, section 04, and the follow-up review section 4).
// Ayesha, 31, architect in Islamabad. Fictional data only, real app functions, fake clock. Days 1, 7, 12, 16, 22, 28,
// plus the variants the brief asks for: personalisation off, revoked cycle links, unavailable photos, a changed shift,
// no completed record, changed name and gender. The counts are test examples, never decision thresholds.
// Run: TZ=Asia/Karachi node tests/ayesha-28day.test.mjs
process.env.TZ ||= 'Asia/Karachi';
import * as Q from '../js/quickstart.js';
import * as K from '../js/skincheck.js';
import * as G from '../js/goals.js';
import * as C from '../js/connections.js';
import * as B from '../js/bloods.js';
import * as WR from '../js/weekreview.js';
import * as PM from '../js/personal-model.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, day1 = new Date('2026-11-16T07:30:00').getTime(); // a Monday, 07:30 in Islamabad
// 22 Dec 2026: day n's date is read on the machine's own calendar (dk below), like day1 itself. It was read with
// toISOString (the UTC date), which is the day before for a 07:30 morning on a machine 8 or more hours ahead of UTC,
// so at UTC+14 every "day n" was a day early (day 22 fell on a Sunday and the planned-days check lost a day).
const at = (n, hm = '07:30') => new Date(dk(day1 + (n - 1) * DAY) + `T${hm}:00`).getTime();
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const CLAIMS = /because of (?:the )?app|thanks to (?:the )?app|the app (?:helped|made|caused)|you failed|missed/i;

// ---------- Day 1: strength, 20 minutes before work ----------
const said = Q.parse('Strength, I have 20 minutes before work');
ok('day 1: reads 20 minutes, today only, before work, strength', said.mins === 20 && said.scope === 'today' && said.beforeWork && said.intent === 'strength', said);
const card20 = Q.card({ ...said }, { session: { name: 'Full body A', minutes: 18 } });
ok('day 1: one primary action that fits, with the reason', card20.start === 'workout' && /20 minutes/.test(card20.line) && /20 minutes/.test(card20.why) && !card20.ask, card20);
const card10 = Q.card({ intent: 'strength', mins: 10, prev: said }, { session: { name: 'Full body A', minutes: 18 } });
ok('day 1: 10 minutes does not cut the main lifts: says so and offers a walk instead', /won't fit 10 minutes/.test(card10.line) && card10.alt === 'move' && card10.undo, card10);
ok('day 1: with "remember" off nothing is stored', Q.observation(said, false, at(1)) === null);
ok('day 1: tomorrow\'s default is untouched (the choice is for today only)', Q.observation(said, true, at(1)).scope === 'today');
ok('day 1: no completion until one is confirmed', WR.monthReview({}, [dk(at(1))], { now: at(1, '23:00') }).confirmed === 0);

// ---------- Day 7: private skin comparison ----------
const zones = v => Object.fromEntries(K.ZONES.map(z => [z.id, { scores: Object.fromEntries(K.signsFor(z.id).map(s => [s, v])) }]));
const light = { L: 62, side: 2, warm: 1 };
const chk = (n, v, l = light, photo = true) => ({ at: at(n, '08:00'), light: l, lightOk: true, zones: zones(v), ...(photo ? { photo: 'p' + n } : {}) });
const tr = K.trend([chk(1, 40), chk(7, 30)]);
ok('day 7: two checks in similar light are compared privately', tr?.prev && tr.rows.length > 0, tr);
ok('day 7: no grade, no demand for a new photo', !/grade|score of|out of 10|take another|new photo/i.test(JSON.stringify(tr)));
const trDark = K.trend([chk(1, 40), chk(7, 30, { L: 30, side: 20, warm: 15 })]);
ok('day 7: different light: comparison withheld, with the reason', trDark.prev === null && /different light/.test(trDark.note), trDark);
ok('variant (photos unavailable): notes-only checks still compare', K.trend([chk(1, 40, light, false), chk(7, 30, light, false)])?.rows.length > 0);

// ---------- Day 12: one optional focus round, then "No games before work" ----------
const prof = { goal: 'strength', also: ['brain'] };
const brain = (S, t) => G.plan(prof, S, t).today.find(x => x.id === 'brain');
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
ok('real members: inferred suggestions are on (LEARN_FLAGS.suggest)', PM.LEARN_FLAGS.suggest === true);
ok('day 12: she chose puzzles herself, so one optional round is offered', brain({}, at(12, '08:10'))?.go === 'brain' && !brain({}, at(12, '08:10')).deferred);
const S12 = { prefs: { noGamesBeforeWork: true } };
ok('day 12: "No games before work" applies at once', brain(S12, at(12, '08:10')).deferred === true);

// ---------- Day 16: appointment help with a flagged ferritin ----------
const unit = B.marker('ferritin').units[0];
const person = sex => ({ profile: { sex, age: 31 }, longevity: { bloods: [{ id: 'ferritin', si: 18, unit, lo: 30, hi: 400, at: at(15) }] } });
const A = person('female'); for (const id of ['tired', 'heavy', 'shedding']) C.report(A, id, true, at(16));
const draft = C.summaryDraft(A, at(16));
ok('day 16: one editable private summary with what she reported', /More tired than usual/.test(draft) && /Heavier periods/.test(draft) && /More hair shedding/.test(draft), draft);
ok('day 16: no acne, cause, diagnosis, treatment or product', !/acne|caused by|you have|treat|supplement|tablet|mg\b|buy/i.test(draft) && /Not a diagnosis/.test(draft));
const Bp = person('female'), draftB = C.summaryDraft(Bp, at(16));
ok('day 16: the same flag with nothing reported invents no symptoms', !/What I have noticed/.test(draftB), draftB);
A.profile.cycleLinks = false;
ok('variant (cycle links revoked): heavier periods leaves the summary, the rest stays', !/Heavier periods/.test(C.summaryDraft(A, at(16))) && /More tired/.test(C.summaryDraft(A, at(16))));

// ---------- Day 22: the preference holds; evenings separately; personalisation off ----------
ok('day 22: a quiet morning before work, no puzzle pushed', brain(S12, at(22, '08:10')).deferred === true);
ok('day 22: evenings are separate: the puzzle is back after work', !brain(S12, at(22, '19:30')).deferred);
ok('variant (new shift, work starts 06:00): 08:10 is after work begins, so it is offered', !brain({ ...S12, profile: { workStart: '06:00' } }, at(22, '08:10')).deferred);
ok('day 22 without the preference: still possible when she asked for it', !brain({}, at(22, '08:10')).deferred);

// ---------- Day 28: 10 of 12 confirmed, four short, two unknown ----------
const planned = [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26].map(n => dk(at(n)));
const doneDays = [1, 3, 5, 8, 10, 12, 15, 17, 22, 24];
const S28 = { sessions: doneDays.map(n => ({ at: at(n, '07:45'), ex: 'squat', reps: 8, kg: 30 })), firstChoices: [1, 3, 10, 22].map(n => ({ at: at(n, '07:30'), mins: 20, intent: 'strength' })) };
const m = WR.monthReview(S28, planned, { now: at(28, '20:00') });
ok('day 28: 10 of 12 confirmed, 4 of them short', m.planned === 12 && m.confirmed === 10 && m.short === 4, m);
ok('day 28: the other two stay unknown, never "missed"', m.unknown === 2 && m.skipped === 0 && !CLAIMS.test(m.text), m.text);
ok('day 28: offers to keep the shorter option, without claiming the app caused progress', m.offerShort && /Keep the shorter option/.test(m.text));
const none = WR.monthReview({}, planned, { now: at(28, '20:00') });
ok('variant (no completed record): 0 confirmed, 12 unknown, no blame, no offer', none.confirmed === 0 && none.unknown === 12 && !none.offerShort && !CLAIMS.test(none.text), none);
const said2 = { ...S28, oppLog: [{ day: planned[8], status: 'missed' }, { day: planned[11], status: 'rescheduled' }] };
const m2 = WR.monthReview(said2, planned, { now: at(28, '20:00') });
ok('variant: her own answers count (one skip, one moved): nothing left unknown', m2.skipped === 1 && m2.unknown === 0, m2);

// ---------- The screen's planned days come from the training days set now ----------
const pd = WR.plannedDays({ days: [1, 3, 5] }, at(1, '07:00'), at(28, '20:00'));
ok('planned days: Mon/Wed/Fri from her start, today left out', pd.length === 12 && pd[0] === dk(at(1)) && !pd.includes(dk(at(28))), pd);
ok('planned days: nothing before three weeks of use (no four-week view yet)', WR.plannedDays({ days: [1, 3, 5] }, at(10), at(28)).length === 0);
ok('planned days: no training days set: nothing', WR.plannedDays({}, at(1), at(28)).length === 0);
// ---------- Changed name and gender ----------
const Ahmed = person('male'); for (const id of ['tired', 'heavy']) C.report(Ahmed, id, true, at(16));
ok('changed gender: period questions do not apply, the rest is the same', !/Heavier periods/.test(C.summaryDraft(Ahmed, at(16)) || '') && /More tired/.test(C.summaryDraft(Ahmed, at(16)) || ''));
ok('changed name/gender: the four-week review counts the same', JSON.stringify(WR.monthReview({ ...S28, profile: { name: 'Ahmed', sex: 'male' } }, planned, { now: at(28, '20:00') })) === JSON.stringify(m));
console.log(fail ? `ayesha-28day: ${fail} of ${pass + fail} FAILED` : `ayesha-28day: all ${pass} pass`);
process.exit(fail ? 1 : 0);
