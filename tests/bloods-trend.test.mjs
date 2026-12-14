// Bloods trend across uploads, the dated plan-change record and the retest list.
// 14 Dec 2026 5/5 work (bloods). Run: node tests/bloods-trend.test.mjs
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}  — ${typeof info === 'string' ? info : JSON.stringify(info).slice(0, 500)}`); } };
const DAY = 864e5, NOW = new Date('2026-12-14T10:00:00').getTime();
const e = (id, si, ago, x = {}) => ({ id, si, unit: B.marker(id).units[0], at: NOW - ago * DAY, ...x });
const LDL = { lo: 0, hi: 3.4 }, VD = { lo: 50, hi: 125 };
const t = (rows, id = rows[0].id, sex = 'female') => BP.trajectory(rows, id, sex);

/* ---------- direction against the lab's own range ---------- */
check('one result → no trend', t([e('ldl', 4.2, 10, LDL)]) === null);
check('two results on the same day → no trend', t([e('ldl', 4.2, 10, LDL), { ...e('ldl', 4.0, 10, LDL), at: NOW - 10 * DAY + 3600e3 }]) === null);
{
  const x = t([e('ldl', 4.4, 120, LDL), e('ldl', 3.9, 5, LDL)]);
  check('above the range and coming down → improving', x.dir === 'improving' && x.word === 'Improving' && x.within === false, x);
  check('the text gives both values with their dates and the lab range', /4\.4/.test(x.text) && /3\.9/.test(x.text) && /16 Aug 2026/.test(x.text) && /9 Dec 2026/.test(x.text) && /closer to your lab's range/.test(x.text), x.text);
  check('points carry dates', x.points.length === 2 && x.points[0].date === '2026-08-16' && x.n === 2);
}
check('back inside the range → improving, "back inside"', (x => x.dir === 'improving' && x.within && /back inside/.test(x.text))(t([e('ldl', 4.4, 120, LDL), e('ldl', 3.0, 5, LDL)])));
check('above and rising → worsening, and "worth showing your doctor"', (x => x.dir === 'worsening' && /further from/.test(x.text) && /Worth showing your doctor/.test(x.text))(t([e('ldl', 3.9, 120, LDL), e('ldl', 4.6, 5, LDL)])));
check('inside then outside → worsening, "now outside"', (x => x.dir === 'worsening' && /now outside/.test(x.text))(t([e('ldl', 3.0, 120, LDL), e('ldl', 3.9, 5, LDL)])));
check('both inside the range, even with a big move → steady (a move inside the range is not better or worse)', (x => x.dir === 'steady' && /inside your lab's range/.test(x.text))(t([e('ldl', 1.8, 120, LDL), e('ldl', 3.2, 5, LDL)])));
check('outside, moved under 5% → steady, "still outside"', (x => x.dir === 'steady' && /still outside/.test(x.text))(t([e('ldl', 4.0, 120, LDL), e('ldl', 3.9, 5, LDL)])));
check('low marker rising towards its range → improving (direction is not just "down is good")', t([e('vitd', 28, 120, VD), e('vitd', 44, 5, VD)]).dir === 'improving');
check('low marker falling further → worsening', t([e('vitd', 44, 120, VD), e('vitd', 30, 5, VD)]).dir === 'worsening');
check('from below the range to above it → "changed side", for the doctor', (x => x.dir === 'crossed' && /one side/.test(x.text) && /doctor/.test(x.text))(t([e('vitd', 30, 120, VD), e('vitd', 180, 5, VD)])));
check('three in a row the same way → says so', (x => x.dir === 'improving' && x.run === 2 && /3 results in a row/.test(x.text))(t([e('ldl', 5.0, 240, LDL), e('ldl', 4.4, 120, LDL), e('ldl', 3.9, 5, LDL)])));
check('a turn-around is not called a run', t([e('ldl', 3.6, 240, LDL), e('ldl', 4.4, 120, LDL), e('ldl', 3.9, 5, LDL)]).run === 1);

/* ---------- no lab range → no direction; not comparable stays not comparable ---------- */
{
  const x = t([e('ldl', 4.4, 120), e('ldl', 3.9, 5)]);
  check('no range printed on the latest result → "needs the lab\'s range", no improving / worsening', x.dir === 'no-range' && !/improving|worsening|steady/i.test(x.text) && /Add the range printed on your report/.test(x.text), x);
  check('…even though the app knows a typical range', B.rangeFor(e('ldl', 3.9, 5), 'female').source !== 'lab');
  check('an older result without a range is judged against the latest lab range', t([e('ldl', 4.4, 120), e('ldl', 3.9, 5, LDL)]).dir === 'improving');
  const o = t([e('e2', 200, 60, { lo: 100, hi: 600, phase: 'follicular' }), e('e2', 700, 5, { lo: 100, hi: 600, phase: 'luteal' })]);
  check('female hormone in different cycle phases → not compared', o && o.dir === 'not-comparable', o);
  const S = { profile: { sex: 'female' }, longevity: { bloods: [e('ldl', 4.4, 120), e('ldl', 3.9, 5)] } };
  BP.update(S, NOW);
  check('no lab range → still no plan change (existing rule)', !Object.keys(S.bloodPlan?.changes || {}).length, S.bloodPlan?.changes);
}
check('no forecast: nothing predicts a future value or date', !/predict|forecast|will reach|expected to|by (next|\d+ )/i.test(JSON.stringify(Object.values(BP.TRAJ_WORD)) + t([e('ldl', 5.0, 240, LDL), e('ldl', 4.4, 120, LDL), e('ldl', 3.9, 5, LDL)]).text) && /does not forecast/.test(BP.TRAJ_NOTE));
check('the steady cut-off is declared (5%, our judgement) and reference change values are cited', BP.TRAJ.steady === 0.05 && /21958344/.test(readFileSync(new URL('../js/bloodsplan.js', import.meta.url), 'utf8')) && /OUR JUDGEMENT/.test(readFileSync(new URL('../js/bloodsplan.js', import.meta.url), 'utf8')));

/* ---------- ferritin: direction is shown, iron is never suggested ---------- */
{
  const x = t([e('ferritin', 12, 120, { lo: 30, hi: 400 }), e('ferritin', 22, 5, { lo: 30, hi: 400 })]);
  check('ferritin trend is described', x.dir === 'improving');
  const S = { profile: { sex: 'female' }, longevity: { bloods: [e('ferritin', 12, 120, { lo: 30, hi: 400 }), e('ferritin', 9, 5, { lo: 30, hi: 400 })] } };
  BP.update(S, NOW);
  const all = JSON.stringify([BP.trajectories(S), BP.planHistory(S), BP.retestList(S, NOW)]);
  check('nothing in trend, history or retests suggests iron tablets or a dose', !/iron (tablet|supplement|pill)|take iron|\b\d+\s?mg\b/i.test(all), all.match(/iron (tablet|supplement|pill)|take iron|\b\d+\s?mg\b/i));
}

/* ---------- trajectories: the ones to show a doctor first ---------- */
{
  const S = { profile: { sex: 'female' }, longevity: { bloods: [e('ldl', 4.4, 120, LDL), e('ldl', 3.9, 5, LDL), e('vitd', 44, 120, VD), e('vitd', 30, 5, VD), e('tsh', 2, 120, { lo: 0.4, hi: 4 }), e('tsh', 2.05, 5, { lo: 0.4, hi: 4 }), e('zinc', 15, 5, { lo: 11, hi: 24 })] } };
  const xs = BP.trajectories(S);
  check('one line per marker with two or more results', xs.length === 3 && !xs.some(x => x.id === 'zinc'), xs.map(x => x.id));
  check('worsening first, then improving, then steady', xs.map(x => x.dir).join() === 'worsening,improving,steady', xs.map(x => x.dir));
}

/* ---------- "what changed in your plan because of this", dated ---------- */
{
  const S = { profile: { sex: 'female' }, longevity: { bloods: [e('ldl', 4.4, 100, LDL)] } };
  const T1 = NOW - 99 * DAY;
  BP.update(S, T1);
  const h1 = BP.planHistory(S);
  check('the first upload is recorded with its date and what it added', h1.length === 1 && h1[0].date === new Date(T1).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) && h1[0].lines.some(l => l.kind === 'added' && /^Added: /.test(l.text)), h1);
  check('each line says why (the result behind it)', h1[0].lines.every(l => l.why));
  S.longevity.bloods.push(e('ldl', 2.9, 2, LDL));
  BP.update(S, NOW);
  const h2 = BP.planHistory(S);
  check('a later upload back in range is recorded as removals, newest first', h2.length === 2 && h2[0].at === NOW && h2[0].lines.some(l => l.kind === 'removed' && /back in range/.test(l.text)), h2);
  check('the first entry is still there, unchanged', h2[1].at === T1 && h2[1].lines.length === h1[0].lines.length);
  check('an upload that changes nothing adds no entry', (BP.update(S, NOW + DAY), BP.planHistory(S).length === 2));
  const U = { profile: { sex: 'female' }, longevity: { bloods: [e('hb', 95, 2, { lo: 120, hi: 155 })] } };
  BP.update(U, NOW);
  check('an urgent result is recorded as "see your doctor", with the hold', BP.planHistory(U)[0].lines.some(l => l.kind === 'urgent' && /see your doctor soon/.test(l.text)), BP.planHistory(U));
  const big = { profile: { sex: 'female' }, bloodPlan: { history: [...Array(80)].map((_, i) => ({ at: i, lines: [{ kind: 'added', text: 'x' }] })) }, longevity: { bloods: [e('ldl', 4.4, 3, LDL)] } };
  BP.update(big, NOW);
  check('the record is capped (60), newest kept', big.bloodPlan.history.length === 60 && big.bloodPlan.history.at(-1).at === NOW);
  check('the coach copy does not gain the history (it already has the current changes)', !('history' in BP.forSync(S)));
}

/* ---------- retests ---------- */
{
  const S = { profile: { sex: 'female' }, longevity: { bloods: [e('ldl', 4.4, 100, LDL)] } };
  BP.update(S, NOW - 99 * DAY);
  const due = BP.retestList(S, NOW);
  check('a retest date that has passed is listed as due', due.length === 1 && due[0].due === true && due[0].rule === 'ldl', due);
  check('before the date it is listed as coming up, not due', BP.retestList(S, NOW - 90 * DAY)[0].due === false);
  S.longevity.bloods.push(e('ldl', 4.3, 1, LDL)); BP.update(S, NOW);
  check('a newer result clears "due"', BP.retestList(S, NOW).every(x => !x.due), BP.retestList(S, NOW));
  check('no results → no retests', BP.retestList({ profile: {} }, NOW).length === 0);
}

/* ---------- the screen shows them ---------- */
{
  const ui = readFileSync(new URL('../js/bloods-ui.js', import.meta.url), 'utf8');
  check('Bloods screen renders the trend, the plan record, due retests and the family link', ['trendsHTML(S)', 'planHistoryHTML(S)', 'familyHTML(S)', 'bdRetestDue', 'BP.TRAJ_NOTE'].every(x => ui.includes(x)));
  check('the family card says the doctor decides and it is not a diagnosis', /Your doctor decides which tests you need\. Family history is not a diagnosis\./.test(ui));
}

console.log(`bloods-trend: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
