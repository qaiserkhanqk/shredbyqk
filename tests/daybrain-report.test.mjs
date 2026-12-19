// Monthly report (js/brain-report.js) and the coach's report cards / team view (js/coach-brain.js).
import * as BR from '../js/brain-report.js';
import { reportCardsHTML, teamRows } from '../js/coach-brain.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, NOW = Date.parse('2026-11-30T10:00:00');
const nov = i => Date.parse('2026-11-01T10:00:00') + i * DAY, oct = i => Date.parse('2026-10-01T10:00:00') + i * DAY;

function person({ goal = 'muscle', age = 30, food = false, weights = false } = {}) {
  const S = { profile: { goal, age, weeklyGoal: 4, weightKg: 80, heightCm: 180, sex: 'male' }, sessions: [], food: { log: [], weights: [] } };
  for (let i = 0; i < 30; i++) {
    if (i % 2 === 0) S.sessions.push({ at: nov(i), ex: 'squat', kg: 100, reps: 5 });   // 15 days in November
    if (i % 3 === 0) S.sessions.push({ at: oct(i), ex: 'squat', kg: 90, reps: 5 });    // 10 days in October
    if (food) { S.food.log.push({ at: nov(i), kcal: 2400, protein: i % 2 ? 160 : 90 }); if (i < 20) S.food.log.push({ at: oct(i), kcal: 2300, protein: 100 }); }
    if (weights && i % 7 === 0) { S.food.weights.push({ at: nov(i), kg: 82 - i / 10 }); S.food.weights.push({ at: oct(i), kg: 84 - i / 10 }); }
  }
  return S;
}

/* ---- Only areas with real data ---- */
{
  const r = BR.buildReport(person(), { now: NOW });
  ok('only training (the one used feature)', r.features.map(f => f.id).join() === 'training', r.features.map(f => f.id));
  ok('every included feature has real data', r.features.every(f => f.metrics.length && f.metrics.every(m => m.value != null)));
  const empty = BR.buildReport({ profile: {} }, { now: NOW });
  ok('no data: no report lines, no features', empty.lines.length === 0 && empty.features.length === 0, empty);
  ok('report title', r.title === 'November 2026');
}

/* ---- Month-over-month deltas ---- */
{
  const r = BR.buildReport(person(), { now: NOW }), t = r.features[0];
  ok('sessions headline', t.headline.label === 'Sessions' && t.headline.value === 15 && t.headline.prev === 10, t.headline);
  ok('sessions delta +5 with up arrow', t.headline.delta === 5 && t.headline.arrow === '↑' && t.headline.good === true, t.headline);
  const vol = t.metrics.find(m => m.label === 'Total volume');
  ok('volume delta correct', vol.value === 15 * 500 && vol.prev === 10 * 450 && vol.delta === 7500 - 4500, vol);
  ok('improved lines name last month', r.summary.improved.some(l => /on October/.test(l)), r.summary.improved);
}

/* ---- Summary line cap and wording ---- */
{
  const r = BR.buildReport(person({ food: true }), { now: NOW, bloods: {} });
  ok('about 12 lines, never more than 14', r.lines.length > 0 && r.lines.length <= 14, r.lines.length);
  ok('improved ≤ 3, wins ≤ 3, next ≤ 2', r.summary.improved.length <= 3 && r.summary.wins.length <= 3 && r.summary.next.length <= 2);
  ok('first line is the month in one line', /sessions/.test(r.lines[0]), r.lines[0]);
  ok('no promised outcomes', !/\bwill\b|guarantee|lose \d+ ?kg/i.test(r.lines.join(' ')), r.lines);
  ok('bloods reminder when none uploaded', r.summary.coming.some(c => /blood/.test(c)));
  ok('nutrition card when food logged', r.features.some(f => f.id === 'nutrition'));
}

/* ---- Weight only for weight goals, never for under-18s ---- */
{
  const muscle = BR.buildReport(person({ goal: 'muscle', food: true, weights: true }), { now: NOW });
  ok('no weight metric for a non-weight goal', !JSON.stringify(muscle.features).includes('Weight change'));
  const lose = BR.buildReport(person({ goal: 'lose', food: true, weights: true }), { now: NOW });
  ok('weight metric for a weight goal', JSON.stringify(lose.features).includes('Weight change'));
  const teen = BR.buildReport(person({ goal: 'lose', age: 16, food: true, weights: true }), { now: NOW });
  ok('no weight metric for under-18s', !JSON.stringify(teen.features).includes('Weight change') && !/weight/i.test(teen.lines.join(' ')));
}

/* ---- Coach line ---- */
{
  const S = person(); S.dayBrain = { coach: { reportLine: { '2026-11': 'Proud of the squat work this month.' } } };
  const r = BR.buildReport(S, { now: NOW });
  ok('coach line included', r.lines[1] === 'From your coach: Proud of the squat work this month.', r.lines);
  ok('no coach line for another month', !BR.buildReport(S, { now: Date.parse('2026-12-31T10:00:00') }).lines.some(l => /From your coach/.test(l)));
}

/* ---- Share card privacy (UX & retention brief, monthly report P0, 17 Dec 2026) ----
 * Baseline: the share image was the whole private report (summary line, coach line, every department headline,
 * Mind, cycle, bloods and rehab included). Now the social card is built only from fields the person picks, from an
 * allowlist; the full report stays a separate private save. */
{
  const S = person({ food: true });
  S.dayBrain = { coach: { reportLine: { '2026-11': 'Private coach note.' } } };
  const r = BR.buildReport(S, { now: NOW });
  r.features.push({ id: 'mind', title: 'Mind', headline: { label: 'Average mood', text: '2/5' }, metrics: [{ label: 'Average mood', text: '2/5' }] },
    { id: 'cycle', title: 'Cycle', headline: { label: 'Cycle length', text: '29 days' }, metrics: [] },
    { id: 'bloods', title: 'Bloods', headline: { label: 'Markers in range', text: '7' }, metrics: [] },
    { id: 'rehab', title: 'Rehab and Performance Lab', headline: { label: 'Average pain', text: '4/10' }, metrics: [] });
  const card = BR.shareCard ? BR.shareCard(r) : null;
  const txt = card ? card.lines.join('\n') : '';
  ok('share card exists and is separate from the full report', !!card && Array.isArray(card.lines) && card.lines.length > 1);
  ok('default share: training only, no private department', !!card && !/Mind|mood|Cycle|Bloods|Markers|Rehab|pain/i.test(txt), txt);
  ok('default share: no coach line and no month summary', !!card && !/Private coach note|From your coach/.test(txt) && !txt.includes(r.lines[0]), txt);
  ok('default share: names the areas it covers', !!card && card.areas.join() === 'training', card?.areas);
  ok('mental wellbeing, cycle, bloods and rehab can never be added to a social card', !!card && !/Mind|Cycle|Bloods|Rehab/.test(BR.shareCard(r, { areas: ['training', 'mind', 'cycle', 'bloods', 'rehab'] }).lines.join('\n')));
  const withFood = BR.shareCard ? BR.shareCard(r, { areas: ['training', 'nutrition'] }) : null;
  ok('an allowed area is added only when picked', !!withFood && /Nutrition/.test(withFood.lines.join('\n')) && !/Nutrition/.test(txt));
  ok('no weight or calories on a social card', !!withFood && !/Weight|kcal|calorie/i.test(withFood.lines.join('\n')), withFood?.lines);
  ok('the preview text and the image text are the same lines (alt text too)', !!card && card.alt === card.lines.join('. '));
  ok('the full private report still has everything for the PDF', BR.shareLines(r).some(l => /Mind/.test(l)));
}

/* ---- Share export and saving ---- */
{
  const r = BR.buildReport(person({ food: true }), { now: NOW }), sh = BR.shareLines(r);
  ok('share: title then summary', sh[0] === 'Shred · November 2026' && sh[1] === r.lines[0]);
  ok('share: one headline line per feature', r.features.every(f => sh.filter(l => l.startsWith(`${f.title}:`)).length === 1), sh);
  const S = person(); const saved = BR.saveReport(S, r);
  ok('report saved compactly', saved.lines.length === r.lines.length && S.dayBrain.reports['2026-11']);
  ok('report reminders on the last day', BR.reportReminders({}, NOW - 5 * DAY).length === 2 && new Date(BR.reportReminders({}, NOW - 5 * DAY)[0].at).getDate() === 30);
  ok('reminders off', BR.reportReminders({}, NOW, { off: true }).length === 0);
  ok('report day: last day of month', BR.isReportDay({}, NOW) && !BR.isReportDay({}, NOW - DAY));
  ok('report day: day 30 for a new user', BR.isReportDay({ dayBrain: { since: NOW - 15 * DAY - 29 * DAY } }, NOW - 15 * DAY));
}

/* ---- Coach: cards and team view ---- */
{
  const r = BR.buildReport(person({ food: true }), { now: NOW }), html = reportCardsHTML(r);
  ok('coach cards collapsed by default', (html.match(/<details/g) || []).length === r.features.length && !/<details[^>]*open/.test(html));
  const profiles = [{ id: 'a', name: 'A', brain: { report: { features: [{ id: 'training', headline: { value: 8, text: '8' } }] } } },
    { id: 'b', name: 'B', brain: { report: { features: [{ id: 'training', headline: { value: 14, text: '14' } }, { id: 'mind', headline: { value: 4.1, text: '4.1' } }] } } }, { id: 'c', name: 'C' }];
  ok('team view sorted by headline', teamRows(profiles, 'training').map(x => x.id).join() === 'b,a');
  ok('team view by another metric', teamRows(profiles, 'mind').map(x => x.id).join() === 'b');
}

/* ---- "Strongest month yet" only when it really is the best month by sessions (QK, 2026-12-10) ---- */
{
  const S = person(); // November 15 days, October 10
  ok('beats every earlier month → Strongest month yet', BR.bestMonth(S, '2026-11') === true && /^Strongest month yet:/.test(BR.buildReport(S, { now: NOW }).summary.line), BR.buildReport(S, { now: NOW }).summary.line);
  const sep = i => Date.parse('2026-09-01T10:00:00') + i * DAY;
  const S2 = person(); for (let i = 0; i < 20; i++) S2.sessions.push({ at: sep(i), ex: 'squat', kg: 80, reps: 5 }); // September had 20
  const line2 = BR.buildReport(S2, { now: NOW }).summary.line;
  ok('beats last month but not September → no "Strongest month yet"', BR.bestMonth(S2, '2026-11') === false && !/Strongest/.test(line2) && /^(A good month|Another month in the bank):/.test(line2), line2);
  const S3 = person(); S3.life = { months: { '2026-06': { days: 18 } } };
  ok('lifetime month totals count too', BR.bestMonth(S3, '2026-11') === false && !/Strongest/.test(BR.buildReport(S3, { now: NOW }).summary.line));
  const S4 = person(); S4.sessions = S4.sessions.filter(x => x.at >= nov(0));
  ok('first month ever (nothing to beat) → not "Strongest month yet"', BR.bestMonth(S4, '2026-11') === false && !/Strongest/.test(BR.buildReport(S4, { now: NOW }).summary.line));
  const S5 = person(); S5.sessions = S5.sessions.filter(x => x.at < nov(0) || x.at < nov(19)); // November 10 = October 10
  ok('a tie is not "strongest"', BR.bestMonth(S5, '2026-11') === false);
}

/* ---- Singular units: "+1 week", "1 day" ---- */
{
  ok('unitFor: 1 → singular, other numbers plural', BR.unitFor(1, ' weeks') === ' week' && BR.unitFor(-1, ' days') === ' day' && BR.unitFor(2, ' weeks') === ' weeks' && BR.unitFor(0, ' weeks') === ' weeks' && BR.unitFor(1, ' kg') === ' kg');
  // Longest weekly streak: November 2 weeks running, October 1 week → "+1 week", never "+1 weeks".
  const S = { profile: { goal: 'muscle', age: 30, weeklyGoal: 4, sex: 'male' }, sessions: [nov(2), nov(9), oct(2)].map(at => ({ at, ex: 'squat', kg: 90, reps: 5 })) };
  const r = BR.buildReport(S, { now: NOW }), streak = r.features.find(f => f.id === 'training')?.metrics.find(m => m.label === 'Longest weekly streak');
  ok('streak change reads "+1 week"', streak?.change === '+1 week' && streak.text === '2 weeks', streak);
  const all = JSON.stringify(r);
  ok('no "1 weeks" / "1 days" anywhere in the report', !/\b1 (weeks|days|sessions)\b/.test(all), all.match(/.{20}\b1 (weeks|days|sessions)\b.{10}/)?.[0]);
}

console.log(`daybrain-report: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
