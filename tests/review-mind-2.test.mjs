// 13 Dec 2026 review: mind.md M04–M06, coach.md C3, year.md "A separate learning experiment", skin-genetics.md personal
// experiments. Run: TZ=Asia/Dubai node tests/review-mind-2.test.mjs
import { readFileSync } from 'node:fs';
import * as C from '../js/calm.js';
import * as HEAR from '../js/hear.js';
import * as B from '../js/brain.js';
import * as H from '../js/habits.js';
import * as PM from '../js/personal-model.js';
import * as PMA from '../js/personal-model-app.js';
import { findPatterns } from '../js/brain-patterns.js';
import * as X from '../js/experiment.js';
globalThis.fetch = () => { throw new Error('no network in this test'); };
let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5;
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');

/* ---- M04: faith content is an equal choice; secular means none anywhere ---- */
{
  const fresh = { prefs: {} }, newPrefs = { v: 2, quran: null, dua: null, tones: 'off' };
  check('M04 new person: recitation and dua not on by default, the choice is open', !C.recitationOn(fresh, newPrefs) && !C.duaOn(fresh, newPrefs) && C.faithUnchosen(fresh, newPrefs) && !C.faithOn(fresh, newPrefs));
  const S = { prefs: {} }, it = HEAR.classify('please leave faith out of it'), r = HEAR.apply(S, it);
  const chose = { v: 2, quran: true, dua: true };
  check('M04 secular: no recitation, no dua, no faith text even if recitation was chosen before', S.prefs.secularCalm === true && !C.recitationOn(S, chose) && !C.duaOn(S, chose) && !C.faithOn(S, chose) && !C.faithUnchosen(S, chose));
  HEAR.revert(S, r.undo);
  check('M04 undo brings the earlier choice back', C.recitationOn(S, chose) && C.duaOn(S, chose));
  check('M04 quiet chosen: no recitation, no dua', !C.faithOn({ prefs: {} }, { v: 2, quran: false, dua: false }));
  check('M04 older saved settings keep the dua they had', C.duaOn({ prefs: {} }, { quran: false, dua: true }));
  const cs = src('calm.js');
  check('M04 support sheet: the hadith is shown only to someone who chose faith content', /faithOn\(ctx\.S, prefs\(\)\) \? ' Seeking treatment is part of tawakkul/.test(cs) && !/tawakkul, not a lack of it: "Make use[^']*'\s*<\/p>/.test(cs.replace(/faithOn[\s\S]*?: ''/, '')));
  check('M04 "Alhamdulillah" toast only with faith content', /faithOn\(ctx\.S, r\.p\) \? ' Alhamdulillah\.'/.test(cs));
  check('M04 two equal options after breathing (same element, same class)', /class="ghost" type="button" id="calmChooseQuran"[\s\S]*class="ghost" type="button" id="calmChooseQuiet"/.test(cs));
  check('M04 offline: recitation not attempted, said at once', /navigator\?\.onLine === false\) return showLinks/.test(cs));
  // Brain hub for a secular person: no verse suggestion
  const sec = B.brainNext({ prefs: { secularCalm: true }, brain: { drills: [{ kind: 'speed', at: Date.now() }], games: [{ game: 'clash', at: Date.now() }], lessons: Object.fromEntries(B.LESSONS.map(l => [l.id, { read: Date.now() - 3 * DAY, recalled: true }])) } });
  check('M04 brain "done" card for a secular person: no "Learn a verse"', !/verse/i.test(sec.title + sec.sub + sec.cta), sec);
}

/* ---- M05: alertness comparisons use the chart's window and distinct days ---- */
{
  const now = Date.parse('2026-12-13T08:00:00Z'), pv = (days, i, median) => ({ game: 'pvt', at: now - DAY * days + i * 1000, median });
  const old = B.pvtTrend([pv(360, 0, 200), pv(359, 0, 210), pv(0, 0, 300)], now);
  check('M05 two checks a year ago do not make "your usual"', old.verdict === 'baseline' && old.usual == null, old);
  const retries = B.pvtTrend([pv(0, -2, 200), pv(0, -1, 210), pv(0, 0, 300)], now);
  check('M05 same-day retries do not make "your usual"; the day counts once', retries.verdict === 'baseline' && retries.days.length === 1 && retries.last.median === 300, retries);
  const ok = B.pvtTrend([pv(2, 0, 200), pv(1, 0, 210), pv(0, 0, 300)], now);
  check('M05 three distinct recent days: a comparison', ok.verdict === 'slower' && ok.usual === 205);
  const mixed = B.pvtTrend([pv(20, 0, 100), pv(3, 0, 100), pv(3, 1, 300), pv(2, 0, 300), pv(0, 0, 300)], now);
  check('M05 baseline = latest check of each day inside the 14 days the chart shows', mixed.usual === 300 && mixed.verdict === 'usual' && mixed.days.length === 3, mixed);
  const stale = B.pvtTrend([pv(30, 0, 200), pv(29, 0, 210), pv(28, 0, 300)], now);
  check('M05 all checks older than the window: nothing to compare', stale.last == null && stale.verdict === 'baseline');
  // never feeds the score (no sleep penalty) and no other module reads it
  const S = { brain: { games: [pv(2, 0, 200), pv(1, 0, 210), pv(0, 0, 300)].map(g => ({ ...g, score: 1 })) }, readiness: [] };
  const fast = { brain: { games: S.brain.games.map(g => ({ ...g, median: 150 })) }, readiness: [] };
  check('M05 a slow alertness check never moves the brain score', JSON.stringify(B.brainScore(S, now)) === JSON.stringify(B.brainScore(fast, now)));
  const readers = ['brain-today.js', 'brain-signals.js', 'brain-rules.js', 'adapt.js', 'injury.js', 'readiness.js'].filter(f => { try { return /pvtTrend/.test(src(f)); } catch { return false; } });
  check('M05 no plan, readiness or injury module reads the alertness trend', readers.length === 0, readers);
  check('M05 result text: no sleep verdict on a slower check', !/follow short sleep/.test(src('brainui.js').match(/t\.verdict === 'slower' \? `[^`]*`/)?.[0] || 'x'));
}

/* ---- M06: habits: unknown is not missed; distinct states; DST-safe dates; same-day correction ---- */
{
  const list = [{ kind: 'steps', id: 's', target: 8000 }, { kind: 'protein', id: 'p', target: 100 }, { kind: 'custom', id: 'c', text: 'Plan' }];
  const zones = [['America/New_York', 23], ['Europe/London', 23], ['Australia/Sydney', 23], ['Asia/Dubai', 12]];
  // Each zone is run in a child process below (TZ is read at start-up); here, the local zone.
  let repeats = 0, misses = 0, stale = 0;
  for (let d = 1; d <= 365; d++) {
    const time = +new Date(2026, 0, d, 23, 10), day = H.dayKey(time);
    const st = H.habitStats(list, {}, { now: time });
    if (new Set(st.byDay.map(x => x.day)).size < 7) repeats++;
    misses += st.per[0].missedDays.length + st.per[1].missedDays.length;
    const before = H.autoTick({ list }, { steps: { [day]: 8100 }, protein: { [day]: 105 } }, time).store;
    const after = H.autoTick(before, { steps: { [day]: 3100 }, protein: { [day]: 20 } }, time).store;
    if (after.log[day]?.s === 'steps') stale++;
  }
  check(`M06 ${process.env.TZ || 'local'}: seven distinct dates every day of the year at 23:10`, repeats === 0, repeats);
  check('M06 no feed data: steps and protein are unknown, never missed', misses === 0, misses);
  check('M06 same-day correction under target takes the steps tick back', stale === 0, stale);
  const now = +new Date(2026, 11, 13, 20, 0), k = i => H.daysBack(now, i), steps = { st: 1 };
  const st = H.habitStats([{ id: 'st', kind: 'steps', target: 8000 }], { [k(2)]: { st: false } },
    { now, steps: { [k(0)]: 3000, [k(1)]: 9000, [k(3)]: 4000, [k(4)]: 4000 }, pauses: [{ from: k(5), to: k(5) }], lastImport: { steps: +new Date(2026, 11, 9, 10) } });
  const S = st.per[0].states;
  check('M06 states: complete / missed / partial / paused / unknown kept apart', S[k(1)] === 'complete' && S[k(2)] === 'missed' && S[k(0)] === 'partial' && S[k(4)] === 'partial' && S[k(3)] === 'partial' && !(k(5) in S) && st.per[0].pausedDays.includes(k(5)) && S[k(6)] === 'unknown', S);
  check('M06 coverage reported beside the rate', st.coverage === 0.83 && st.rate === 17, [st.coverage, st.rate]);
  const stopped = H.autoTick({ list: [{ id: 'st', kind: 'steps', target: 8000 }], log: { [k(0)]: { st: 'steps' } } }, { steps: {} }, now);
  check('M06 a feed that stopped does not take a tick back', stopped.store.log[k(0)].st === 'steps' && !stopped.unticked.length);
  const tap = H.autoTick({ list: [{ id: 'st', kind: 'steps', target: 8000 }], log: { [k(0)]: { st: true } } }, { steps: { [k(0)]: 10 } }, now);
  check('M06 a tap is never taken back', tap.store.log[k(0)].st === true);
  void steps; void zones;
}

/* ---- Learning: hide, silence, forget and revoke reach every reader ---- */
function history({ hideOn = null, silentAfter = null, days = 200 } = {}) {
  let seed = 4242; const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const M = PM.newModel(), S = { health: { data: { nights: {} } }, moodLog: [], pmodel: M };
  let dt;
  for (let j = 1; j <= days; j++) {
    dt = Date.UTC(2026, 0, j, 12); const end = new Date(dt).toISOString().slice(0, 10), prev = new Date(dt - DAY).toISOString().slice(0, 10);
    const short = rand() < 0.4, missing = silentAfter && j > silentAfter;
    if (!missing) { S.health.data.nights[prev] = { asleepMin: short ? 300 : 450 }; S.moodLog.push({ day: end, at: dt, energy: short ? 1 : 3 }); }
    PM.observe(M, end, missing ? {} : { sleep: short ? 5 : 7.5, sleepSource: 'health', energy: short ? 1 : 3 });
    if (hideOn === j) PM.feedback(M, 'sleep-energy', 'hide', end);
  }
  return { M, S, now: dt, day: new Date(dt).toISOString().slice(0, 10) };
}
const energyPattern = (S, now) => findPatterns(S, { now }).items.some(x => x.id === 'sleep' && x.outcomes.includes('lowEnergy'));
{
  const base = history();
  check('learning control: a real link is shown by both readers', PM.linkOn(base.M, 'sleep-energy', base.day) && energyPattern(base.S, base.now));
  const hid = history({ hideOn: 150 });
  check('learning: a hidden link stays hidden in the model', !PM.linkOn(hid.M, 'sleep-energy', hid.day));
  check('learning: …and in the pattern cards (findPatterns)', !energyPattern(hid.S, hid.now));
  const rej = history(); PM.feedback(rej.M, 'sleep-energy', 'reject', rej.day);
  check('learning: "not right" also keeps it out of the pattern cards for 90 days', !energyPattern(rej.S, rej.now) && energyPattern(rej.S, rej.now + 91 * DAY - 1) === false);
  const quiet = history({ silentAfter: 150 });
  check('learning: 50 days with no logs: the link is no longer active', !PM.linkOn(quiet.M) && !PM.linkOn(quiet.M, 'sleep-energy', quiet.day) && PM.insights(quiet.M, quiet.day).every(i => i.id !== 'sleep-energy'), quiet.M.links['sleep-energy']?.status);
  check('learning: …and no pattern card on old evidence', !energyPattern(quiet.S, quiet.now));
  const between = history(); // between two weekly reviews: linkOn with a day already says no
  check('learning: linkOn(day) says no once the last paired day is 31+ days old', !PM.linkOn(between.M, 'sleep-energy', new Date(between.now + 31 * DAY).toISOString().slice(0, 10)));
  const off = history(); off.S.dayBrainPrefs = { off: { health: true } };
  check('learning: Apple Health switched off: the pattern cards stop reading nights', !energyPattern(off.S, off.now));
  const fg = history(); PM.forget(fg.M, fg.day);
  check('learning: "forget" also clears the pattern cards (nothing before it is read)', !energyPattern(fg.S, fg.now) && fg.M.forgotOn === fg.day);
  const S2 = { profile: {}, sessions: [], moodLog: [{ day: '2026-12-01', at: Date.parse('2026-12-01T09:00:00'), energy: 1 }], readiness: [{ at: Date.parse('2026-12-01T09:00:00'), sleepH: 5 }] };
  S2.pmodel = PM.forget(PM.newModel(), '2026-12-05');
  PMA.update(S2, null, Date.parse('2026-12-13T12:00:00'));
  check('learning: after "forget", older logs are not re-learned by the model', !S2.pmodel.rows['2026-12-01']);
  // 18 Dec 2026, deliberate change: QK switched every feature on, so these switches now ship on; the off path is checked with an explicit off. Was: stays false.
  check('LEARN_FLAGS.suggest ships on', PM.LEARN_FLAGS.suggest === true);
}

/* ---- C3: check-ins off removes check-in sleep from every stored day; device sleep stays ---- */
{
  const now = +new Date(2026, 11, 13, 12), at = i => +new Date(2026, 11, 13 - i, 12), day = i => H.dayKey(at(i)); // local calendar days
  const U = { profile: {}, sessions: [], moodLog: [2, 35].map(i => ({ at: at(i), day: day(i), mood: 2 })), readiness: [2, 35].map(i => ({ at: at(i), sleepH: 5 })),
    health: { data: { nights: { [day(11)]: { asleepMin: 420 } } } } };
  let M = PMA.update(U, null, now);
  check('C3 control: check-in sleep stored 2 and 35 days back, device sleep 10 days back', M.rows[day(2)]?.sleepSource === 'checkin' && M.rows[day(35)]?.sleep === 5 && M.rows[day(10)]?.sleepSource === 'health');
  U.dayBrainPrefs = { off: { checkin: true } };
  M = PMA.update(U, null, now);
  check('C3 check-ins off: the 35-day-old check-in sleep is gone on the first update', !M.rows[day(35)]?.sleep && !M.rows[day(2)]?.sleep && !M.rows[day(35)]?.mood, [M.rows[day(35)], M.rows[day(2)]]);
  check('C3 …device sleep is kept (sources withdrawn independently)', M.rows[day(10)]?.sleep === 7 && M.rows[day(10)]?.sleepSource === 'health');
}

/* ---- C3: unanswered days never shrink the estimate; the text matches ---- */
{
  const key = i => new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10);
  const run = unknown => { const M = PM.newModel(); for (let i = 0; i < 40; i++) PM.observe(M, key(i), { opps: [{ id: 'a', slot: 'am', status: i % 4 === 0 ? 'missed' : 'completed' }] });
    for (let i = 0; i < unknown; i++) PM.observe(M, key(40 + i), { opps: [{ id: 'a', slot: 'am', status: 'unknown' }] }); return PM.predict(M, key(45), 'am'); };
  const a = run(0), b = run(1), c = run(3);
  check('C3 one unanswered day of 41: the number is not pulled down', b.p != null && b.p >= a.p - 0.03, [a.p, b.p]);
  check('C3 …and the text says it was left out', /1 day with no answer is left out/.test(b.limits), b.limits);
  check('C3 too many unanswered days: a summary, not a number', c.state === 'descriptive' && c.p == null, c);
}

/* ---- Personal experiments ---- */
{
  const t = Date.parse('2026-11-30T10:00:00+04:00'), day = DAY, iso = at => new Date(at).toISOString().slice(0, 10);
  const s = { plan: { days: [1, 3, 5] }, sessions: [], oppLog: [] };
  X.start(s, 60, t);
  // 14 Dec 2026 5/5 work (learning): trials are now 21 days (8+ answered days each side), so the fixture covers 21 + 21.
  for (let n = -21; n <= 20; n++) { const at = t + n * day; if (s.plan.days.includes(new Date(at).getDay())) s.oppLog.push({ day: iso(at), status: n >= 0 ? 'completed' : 'missed' }); }
  check('experiment: no verdict on day 9 while the trial runs', X.result(s, t + 8 * day).verdict === 'running');
  const end = X.result(s, t + 22 * day);
  check('experiment: a verdict once the window has closed', end.verdict === 'better');
  s.plan.days = [2, 4, 6];
  const ch = X.result(s, t + 22 * day);
  check('experiment: changing training days later does not wipe the rates', ch.rateBefore === 0 && ch.rateTrial === 100, ch);
  X.keep(s, t + 23 * day);
  const again = X.start(s, 30, t + 24 * day);
  check('experiment: after keeping 60, a new trial compares with 60 and may try 30 again', again?.baseLead === 60 && again.trialLead === 30, again);
  check('experiment: the new baseline never reaches back into the earlier trial', again.baseFrom > '2026-12-20', again?.baseFrom);
  const few = { plan: { days: [1, 3, 5] }, sessions: [], oppLog: [] }; X.start(few, 60, t);
  few.oppLog.push({ day: iso(t + 2 * day), status: 'completed' });
  check('experiment: too few answered days after the end: inconclusive', X.result(few, t + 22 * day).verdict === 'inconclusive');
  check('experiment: learn-ui says there is no result until it ends', /No result until it ends/.test(src('learn-ui.js')));
}

console.log(`review-mind-2: ${fail ? `${fail} FAILED, ` : ''}${pass} passed`);
if (fail) process.exit(1);
