// Weekly and monthly story from one evidence source (Connected coaching brief §5, 17 Dec 2026). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/winstory.test.mjs
import assert from 'node:assert/strict';
import * as W from '../js/winstory.js';
import * as A from '../js/acts.js';
import { dayWins } from '../js/wins.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const DXB = 'Asia/Dubai', at = iso => new Date(iso).getTime(), t = (key, hm) => at(`${key}T${hm}:00+04:00`);
const NOW = at('2027-01-02T10:00:00+04:00');
const opts = { uid: 'u1', now: NOW, tz: DXB };
const days = (from, to) => { const out = []; for (let d = new Date(from + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };

function fixture() {
  const S = { profile: { startedAt: at('2026-10-01T09:00:00+04:00') }, plan: { days: [1, 3] }, goals: { habits: { 'walk-after-dinner': { id: 'walk-after-dinner', kind: 'walk', after: 'Dinner', perWeek: 3 } } },
    food: { log: [], steps: {} }, acts: { log: [] }, sessions: [], readiness: [], mood: [{ at: t('2026-12-05', '10:00'), score: 2, note: 'private worry' }] };
  for (const k of days('2026-11-01', '2026-12-31')) S.food.steps[k] = 6000; // a phone counting steps every day: full coverage
  const walk = (k, id) => { S.food.log.push({ meal: 'Dinner', at: t(k, '19:30') }); S.acts.log.push({ id, kind: 'walk', start: t(k, '20:15'), mins: 20, tz: DXB }); };
  ['2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24'].forEach((k, i) => walk(k, 'n' + i));                      // November: 4
  ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-15', '2026-12-16', '2026-12-17'].forEach((k, i) => walk(k, 'd' + i)); // December: 9 in 3 weeks
  // Strength: planned Mondays and Wednesdays; 7 logged.
  ['2026-12-02', '2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23'].forEach(k => S.sessions.push({ at: t(k, '07:00'), ex: 'squat', reps: 8, kg: 60 }));
  for (const k of days('2026-11-20', '2026-12-31')) S.readiness.push({ at: t(k, '07:30'), sleepH: 7, fatigue: 3 });
  return S;
}

// The completed month, with a fair comparison.
let S = fixture();
let st = W.monthStory(S, '2026-12', opts);
eq(st.preview, false, 'December is finished on 2 Jan');
eq(st.headline, 'You kept walking through December.', 'headline from the walks');
eq(st.wins[0].text, 'You walked after dinner 9 times across 3 weeks. Last month you logged 4.', 'the brief\'s sentence, from the records');
// 17 Dec 2026: these sets carry no finish record, so the line says what is known instead of "completed" (owner's brief §2).
eq(st.wins[1].text, 'You logged strength sets on 7 of 9 planned strength days.', 'strength against the written plan');
ok(/close to your usual on 31 recorded nights/.test(st.wins[2].text), 'sleep regularity on recorded nights');
eq(st.wins.length, 3, 'at most three wins');
eq(new Set(st.wins.map(w => w.cat)).size, 3, 'each from a different area');
eq(st.next.text, 'Keep two after-dinner walks each week.', 'next focus: an achievable version of the goal');
eq(st.chart.bars.map(b => b.count), [3, 3, 3, 0, 0], 'weekly bars with exact numbers');
eq(st.chart.bars.reduce((a, b) => a + b.count, 0), W.walkMonth(S, '2026-12', opts).count, 'bars reconcile with the month count');
eq(st.details.walks.length, 9, 'details list the dated entries');
eq([st.details.recordedDays, st.details.eligibleDays], [31, 31], 'recorded and eligible days shown');

// Weekly and Home numbers reconcile with the month for the same raw fixture.
const decWeeks = A.weeksOfMonth('2026-12').map(wk => A.habitWeek(S, A.habitOf(S), wk, opts).count);
eq(decWeeks.slice(0, 3), [3, 3, 3], 'habitWeek agrees with the bars');
eq(W.weekWalkLine(S, '2026-12-14', opts), 'Walks after dinner: 3 of 3 planned.', 'Monday review line, plan-framed');
const homeDec17 = dayWins(S, { uid: 'u1', now: t('2026-12-17', '21:00'), tz: DXB }).find(w => w.members);
ok(homeDec17 && /3 times this week/.test(homeDec17.title), 'Home on 17 Dec said three times this week: same source');

// Missing data cannot become decline: November with few recorded days → no comparison.
S = fixture(); for (const k of Object.keys(S.food.steps)) if (k.startsWith('2026-11') && k > '2026-11-25') delete S.food.steps[k];
S.food.steps = Object.fromEntries(Object.entries(S.food.steps).filter(([k]) => !k.startsWith('2026-11') || ['2026-11-03', '2026-11-10'].includes(k)));
st = W.monthStory(S, '2026-12', opts);
ok(!/Last month/.test(st.wins[0].text), 'coverage too different → plain count');

// Partial first month: "Since you joined", no comparison.
S = fixture(); S.profile.startedAt = at('2026-12-07T09:00:00+04:00');
st = W.monthStory(S, '2026-12', opts);
eq(st.sinceJoined, 'Since you joined on 7 Dec', 'partial month says since you joined');
ok(!/Last month/.test(st.wins[0].text), 'no comparison in a partial month');
eq(W.walkMonth(S, '2026-12', opts).count, 6, 'only walks since joining are counted');

// Current month: preview, never compared.
S = fixture();
st = W.monthStory(S, '2026-12', { ...opts, now: t('2026-12-20', '12:00') });
eq(st.preview, true, 'current month is a preview');
ok(W.storyLines(st).some(l => /so far/.test(l)), 'preview is marked in the lines');
ok(!/Last month/.test(st.wins[0].text), 'no comparison mid-month');

// Corrections and deletions recalculate.
S = fixture();
const w = A.walks(S, opts).find(x => x.members.includes('log:d8'));
A.editWalk(S, w, { deleted: true }, NOW);
eq(W.walkMonth(S, '2026-12', opts).count, 8, 'deleting a walk recalculates the month');
A.editWalk(S, A.walks(S, opts).find(x => x.members.includes('log:d0')), { date: '2026-11-28' }, NOW);
eq([W.walkMonth(S, '2026-12', opts).count, W.walkMonth(S, '2026-11', opts).count], [7, 5], 'a corrected date moves it between months');

// Sparse and empty states.
eq(W.monthStory({}, '2026-12', opts).empty, true, 'nothing recorded → empty, no headline');
eq(W.storyLines(W.monthStory({}, '2026-12', opts)), [], 'no empty modules');
eq(W.monthStory({ profile: { startedAt: at('2027-01-01T09:00:00+04:00') } }, '2026-12', opts).empty, true, 'a month before joining is empty');
S = { profile: { startedAt: at('2026-10-01T09:00:00+04:00') }, sessions: [{ at: t('2026-12-03', '07:00'), ex: 'squat', reps: 5 }] };
eq(W.monthStory(S, '2026-12', opts).wins[0].text, 'You trained on 1 day this month.', 'a difficult month: a verified effort, not manufactured success');

// Privacy: a mood entry never reaches the story text.
S = fixture();
ok(!JSON.stringify(W.monthStory(S, '2026-12', opts)).includes('private worry'), 'no mood text in the story');
ok(W.monthStory(S, '2026-12', opts).wins.filter(x => x.cat === 'activity' || x.cat === 'sleep').every(x => x.scope === 'private'), 'walks and sleep are private by default');

console.log(`winstory: ${n} checks passed`);
