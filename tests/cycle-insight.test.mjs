// Cycle insight (js/cycle/insight.js) and the "what helped" record (js/cycle/comfort.js). Synthetic dates only. 23 Dec 2026.
// Run: TZ=Asia/Dubai node tests/cycle-insight.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../js/cycle/model.js';
import * as CS from '../js/cycle/status.js';
import * as PG from '../js/cycle/pregnancy.js';
import * as CF from '../js/cycle/comfort.js';
import { whatHelped, cycleInsight, insightState, noPeriodState, quietToday, HELPED, WHY } from '../js/cycle/insight.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-23';
const woman = (starts = [], cats = ['pain']) => { const s = M.blankState('t'); M.giveConsent(s, '2025-01-01T00:00:00.000Z'); for (const c of cats) M.setCategory(s, c, true); for (const d of starts) M.logPeriodStart(s, d, { today: T }); return s; };
const back = (...ds) => ds.map(d => addDays(T, -d));
const tried = (s, daysAgo, option, ans) => { const t = CF.logCareTry(s, addDays(T, -daysAgo), option, { today: T }); if (ans) CF.answerComfort(s, t.id, ans); return t; };

/* ---------- The record ---------- */
{ const s = woman();
  const a = CF.logCareTry(s, T, 'rest', { today: T }), b = CF.logCareTry(s, T, 'rest', { today: T });
  eq(a.id, b.id, 'a second tap on the same day is the same record'); eq(s.comfort.tries.length, 1);
  assert.throws(() => CF.logCareTry(s, T, 'ibuprofen', { today: T }), e => e.code === 'INVALID_INPUT'); n++; // medicines are never recorded
  assert.throws(() => CF.logCareTry(s, T, 'constructor', { today: T }), e => e.code === 'INVALID_INPUT'); n++;
  assert.throws(() => CF.logCareTry(s, addDays(T, 1), 'rest', { today: T }), e => e.code === 'FUTURE_DATE'); n++;
  assert.throws(() => CF.logCareTry(M.blankState('x'), T, 'rest', { today: T }), e => e.code === 'NO_CONSENT'); n++;
  assert.throws(() => CF.answerComfort(s, a.id, 'toString'), e => e.code === 'INVALID_INPUT'); n++;
  const off = woman([], []); // pain category off
  assert.throws(() => CF.logCareTry(off, T, 'heat', { today: T }), e => e.code === 'CATEGORY_OFF'); n++;
  ok(CF.logCareTry(off, T, 'sleep', { today: T }).option === 'sleep', 'non-pain ideas need only her consent');
  eq(CF.tryable(off), ['rest', 'sleep', 'meal', 'breathing']); eq(CF.tryable(s).slice(0, 3), ['heat', 'movement', 'warmDrink']); eq(CF.tryable(M.blankState('x')), []);
  eq(CF.pendingComfortQuestions(s, T).map(q => q.label), ['Rest'], 'the question uses the plain name');
  s.comfort.tries.push({ id: 'old', date: T, option: 'somethingNewer', at: '', helped: null, answeredAt: null });
  eq(CF.pendingComfortQuestions(s, T).length, 1, 'an option this build does not know is skipped, not a crash');
  ok(whatHelped(s, T).options.every(o => o.id !== 'somethingNewer'));
  CF.deleteComfort(s); eq(s.comfort.tries, [], 'one delete removes the whole record');
  const p = woman(); tried(p, 1, 'heat', 'yes'); M.setCategory(p, 'pain', false, { purge: true }); eq(p.comfort.tries, [], 'deleting her pain logs still deletes the record with them');
}

/* ---------- whatHelped ---------- */
eq(HELPED.MIN_ANSWERS, 3, 'the floor is 3 answers [J]');
{ const s = woman();
  eq(whatHelped(s, T).lines.length, 1); ok(/asks if it helped/.test(whatHelped(s, T).lines[0]) && !whatHelped(s, T).enough);
  tried(s, 1, 'heat', 'yes'); tried(s, 2, 'heat', 'yes');
  let w = whatHelped(s, T); eq([w.answered, w.enough], [2, false]); eq(w.lines, ['You have answered 2 of 3 times. A few more and your own list shows here.']);
  tried(s, 3, 'heat', 'no'); tried(s, 4, 'movement', 'a_little'); tried(s, 5, 'rest', 'no'); tried(s, 6, 'warmDrink', 'no'); tried(s, 7, 'sleep'); // the last is not answered
  w = whatHelped(s, T);
  eq([w.answered, w.waiting, w.enough], [6, 1, true]);
  eq(w.lines, ['On hard days you said these helped: heat (2 of 3).', 'You said these helped a little: gentle movement (1 of 1).', 'You said these did not help: rest (1 time) and warm drink (1 time).']);
  eq(w.options.map(o => o.id), ['heat', 'movement', 'rest', 'warmDrink'], 'her best first');
  eq(whatHelped(s, addDays(T, -3)).answered, 4, 'looking back from an earlier day counts only what she had tried by then');
  const before = JSON.stringify(s); whatHelped(s, T); cycleInsight(s, T); noPeriodState(s, T); eq(JSON.stringify(s), before, 'her data is never changed');
}
{ const s = woman(); for (const [i, o] of ['heat', 'movement', 'rest'].entries()) tried(s, i + 1, o, 'no');
  const w = whatHelped(s, T); eq(w.lines.length, 2); ok(/did not help/.test(w.lines[0]) && w.lines[1] === 'If pain keeps getting in the way, a doctor can help.', 'nothing helped: a kind pointer, no blame');
}
eq(whatHelped(M.blankState('x'), T).lines, [], 'no consent: nothing'); eq(whatHelped(null, T).lines, []); eq(cycleInsight(M.blankState('x'), T), null); eq(noPeriodState(M.blankState('x'), T), null);
for (const l of [...WHY]) ok(l.split(/\s+/).length <= 20, `20 words or fewer: ${l}`);

/* ---------- cycleInsight: range and before-period lines ---------- */
{ const s = woman(back(150, 122, 92, 65, 36, 8), ['pain', 'mood']);
  eq(cycleInsight(woman(back(150, 122, 92, 65, 36, 8), []), T).before, null, 'no symptom switched on: no line, and no nag to switch one on');
  const x = cycleInsight(s, T); eq(x.state, 'natural'); eq(x.range, 'Your last 5 cycles ran from 27 to 30 days.'); ok(/after 3 cycles with logs/.test(x.before));
  eq(cycleInsight(woman(back(66, 38, 10)), T).range, 'Your last 2 cycles were both 28 days long.');
  eq(cycleInsight(woman(back(40, 10)), T).range, 'One full cycle logged in the last 12 months: 30 days.');
  eq(cycleInsight(woman(back(10)), T).range, null, 'one start is not a cycle: no figure invented');
  eq(cycleInsight(s, T, { premenstrual: false }).before, null, 'the before-period line follows its flag');
}
{ // A symptom that came back before each of her last 3 periods is said as history.
  const s = woman(back(94, 66, 38, 10), ['pain', 'mood']);
  for (const [i, st] of s.periods.map(p => p.start).sort().entries()) { if (i) for (const d of [3, 2, 1]) M.logDay(s, addDays(st, -d), { mood: 'low' }, { today: T }); for (const d of [4, 6, 8]) if (addDays(st, d) <= T) M.logDay(s, addDays(st, d), { mood: 'good' }, { today: T }); }
  const x = cycleInsight(s, T); ok(/^Before your last 3 periods you logged: /.test(x.before || ''), x.before);
  ok(!/will|expect|next period|ovulat|fertil/i.test(x.lines.join(' ')), 'history, never a forecast');
}

/* ---------- States and the quiet line ---------- */
const setup = (s, x) => CS.applySetup(s, x, M.setSituation, { at: '2026-06-01T00:00:00.000Z' });
{ const none = woman(); setup(none, { regularity: 'none' });
  eq(insightState(none, T), 'saidNone'); eq(noPeriodState(none, T).reason, 'saidNone');
  ok(/no periods right now/.test(CS.statusFor(none, T).lines[0]), 'the status card says what she said, not "your cycles vary"');
  const recent = woman(back(20)); setup(recent, { regularity: 'none' }); eq(noPeriodState(recent, T), null, 'a period in the last 90 days: the usual screen');
  ok(/vary/.test(CS.statusFor(recent, T).lines[0]));
  const pill = woman(); setup(pill, { contraception: 'implant' }); eq(noPeriodState(pill, T).line, 'No bleeds logged.');
  const pillBleeds = woman(back(66, 38, 10)); setup(pillBleeds, { contraception: 'pill' }); eq(noPeriodState(pillBleeds, T), null); eq(cycleInsight(pillBleeds, T).range, 'Your last 2 gaps between bleeds were both 28 days long.');
  { const two = woman(back(38, 10)); setup(two, { contraception: 'pill' }); eq(cycleInsight(two, T).range, 'Two bleeds logged in the last 12 months, 28 days apart.'); }
  eq(noPeriodState(woman(), T), null, 'nothing logged and nothing said: the usual "log to begin" screen'); eq(insightState(woman(), T), 'nothingLogged');
  const peri = woman(back(480, 450, 400)); setup(peri, { affects: ['perimenopause'] });
  eq(insightState(peri, T), 'afterTwelveMonths'); ok(/^No period logged for 13 months\./.test(noPeriodState(peri, T).line) && /doctor/.test(noPeriodState(peri, T).sub));
  const periNow = woman(back(300, 270, 200, 172, 100, 20)); setup(periNow, { affects: ['perimenopause'] }); eq(insightState(periNow, T), 'perimenopause'); eq(noPeriodState(periNow, T), null);
  const preg = woman(back(150, 122, 94)); PG.startPregnancy(preg, { lmp: addDays(T, -94), today: T });
  const xp = cycleInsight(preg, T); eq([xp.state, xp.range, xp.before], ['pregnant', null, null]); eq(xp.lines.length, 1); eq(noPeriodState(preg, T), null);
  // quietToday: applied only when there is no estimate and no open period; the button is kept.
  const blk = { line: 'No estimate yet. Two logged starts are enough to begin.', sub: '', caveat: 'x', button: { act: 'logStartToday', label: 'My period started today' } };
  const q = quietToday(blk, noPeriodState(none, T), { estStatus: 'none' });
  eq([q.line, q.caveat, q.button.act], ['You said you have no periods right now.', '', 'logStartToday']); eq(blk.caveat, 'x', 'the block passed in is not changed');
  eq(quietToday(blk, noPeriodState(none, T), { estStatus: 'estimate' }), blk); eq(quietToday(blk, noPeriodState(none, T), { estStatus: 'none', openPeriod: true }), blk); eq(quietToday(blk, null), blk); eq(quietToday(null, noPeriodState(none, T)), null);
}

/* ---------- After a birth: periods from before the pregnancy never count as "back" (defect fixed 23 Dec 2026) ---------- */
{ const s = woman(back(400, 372, 344)); PG.startPregnancy(s, { lmp: addDays(T, -344), today: addDays(T, -300) }); PG.endPregnancy(s, { outcome: 'birth', date: addDays(T, -40), today: addDays(T, -40) });
  const starts = s.periods.map(p => p.start);
  ok(!CS.statusOf(s.setup, { starts, today: T, situation: s.situation }).paused, 'the old call (no birth date) is the defect: three old periods read as "back"');
  let c = CS.statusFor(s, T); ok(c.paused && /paused until your periods come back/.test(c.lines[0]), c.lines[0]);
  eq(noPeriodState(s, T).line, 'No period logged since the birth.');
  M.logPeriodStart(s, addDays(T, -30), { today: T }); ok(CS.statusFor(s, T).paused, 'one period since the birth: still paused'); eq(noPeriodState(s, T), null, 'and the quiet line steps back once a period is logged');
  s.postpartum.birthDate = addDays(T, -100); s.pregnancies.at(-1).endDate = addDays(T, -100);
  for (const d of [80, 52, 24]) if (!s.periods.some(p => p.start === addDays(T, -d))) M.logPeriodStart(s, addDays(T, -d), { today: T });
  c = CS.statusFor(s, T); ok(!c.paused && /periods are back/.test(c.lines[0]), 'three starts after the birth: estimates return, as before');
  const sp = woman(back(500)); PG.startPostpartum(sp, { birthDate: addDays(T, -20), today: T }); ok(CS.statusFor(sp, T).paused);
}

/* ---------- Privacy and separation: the record is read only by the Cycle screen, the care card and this module ---------- */
{ const src = f => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  const users = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')).filter(f => /cycle\/insight\.js|whatHelped|helpTry|helpAnswer/.test(src(f)));
  eq(users.sort(), ['cycle-care-ui.js'], 'outside js/cycle, only the care card touches the record (and only to write a tap)');
  const ins = src('cycle/insight.js'); ok(!/fetch\(|XMLHttpRequest|supabase|localStorage|navigator\./.test(ins), 'insight.js has no network or storage access');
  ok(!/from '\.\.\//.test(ins), 'and imports nothing outside js/cycle');
  for (const f of ['daybrain.js', 'nutrition.js', 'fuel.js', 'programme.js', 'plan.js']) { let t = ''; try { t = src(f); } catch { continue; } ok(!/comfort\.tries|whatHelped/.test(t), `${f} does not read the helped record`); }
}
console.log(`cycle-insight: ${n} checks passed`);
