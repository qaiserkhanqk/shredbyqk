// The Today strip (js/cycle/strip.js) and "Hide estimates" (model.js estimatesHidden). Run: TZ=Asia/Dubai node tests/cycle-strip.test.mjs
import fs from 'node:fs';
import * as M from '../js/cycle/model.js';
import { cycleStrip } from '../js/cycle/strip.js';
import { stripHTML } from '../js/cycle/overview-ui.js';
import { estimateNext } from '../js/cycle/predict.js';
import { todayBlock } from '../js/cycle/todayblock.js';
import { addReminder, nextFire, dueNow, schedule, kindLabel } from '../js/cycle/reminders.js';
import { companionToday, isCompanionDay } from '../js/cycle/companion.js';
import { overdueNextStep } from '../js/cycle/doctorchecks.js';
import { applyRestore } from '../js/cycle/restore.js';
import { addDays, human } from '../js/cycle/dates.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
const T = '2026-12-27', AT = '2026-01-01T00:00:00.000Z';
/** Regular 28-day cycles; the last one began `ago` days before today. */
const state = (ago, { n = 5, len = 28, hide = false, endLast = true } = {}) => {
  const s = M.blankState('t'); M.giveConsent(s, AT);
  for (let i = n - 1; i >= 0; i--) { const st = addDays(T, -ago - i * len), p = M.logPeriodStart(s, st, { today: T, at: AT }), e = addDays(st, 4); if (e <= T && (i || endLast)) M.logPeriodEnd(s, p.id, e, { today: T, at: AT }); }
  if (hide) s.settings.hideEstimates = true; return s;
};
const strip = (s, est = estimateNext(s, T)) => cycleStrip({ periods: s.periods, today: T, est });
const FORBID = /fertil|ovulat|safe|conceiv|contracept|pregnan|phase|luteal|follicular/i;

{ const s = state(14), e = estimateNext(s, T), x = strip(s);
  check('last period, today and the app\'s own range, unchanged', x.last.from === addDays(T, -14) && x.last.to === addDays(T, -10) && x.next.from === e.rangeStart && x.next.to === e.rangeEnd, x);
  check('in order and inside the strip', x.last.left === 0 && x.last.width < x.today.at && x.today.at < x.next.left && Math.abs(x.next.left + x.next.width - 100) < 0.2, x);
  check('it is called an estimate that can move', /estimated/.test(x.label) && /earlier or later/.test(x.label));
  const h = stripHTML({ periods: s.periods, today: T, est: e }, { said: true });
  check('nothing fertile, "safe" or about contraception, in words or marks', !FORBID.test(h) && (h.match(/<i /g) || []).length === 3, h);
  check('the range is not written twice; it is when the line above has not said it', !h.replace(/aria-label="[^"]*"/, '').includes(human(e.rangeEnd)) && stripHTML({ periods: s.periods, today: T, est: e }).replace(/aria-label="[^"]*"/, '').includes(human(e.rangeEnd))); }
{ const s = state(28), e = estimateNext(s, T), x = strip(s);
  check('inside the range: only today onwards is drawn', e.inRange && x.next.from === T && x.next.to === e.rangeEnd, x); }
{ const s = state(45), e = estimateNext(s, T), x = strip(s);
  check('late: no range is drawn', e.overdue && x && x.next === null && x.today.at > 90, x);
  check('late: the existing wording stays', /Later than your recent cycles\./.test(todayBlock({ est: e, human }).line)); }
{ const s = state(2, { endLast: false }), x = strip(s); check('an open period shows its first day only; no end is made up', x.last.to === null && x.last.width < 5 && /started/.test(x.label), x); }
{ const one = state(9, { n: 1 }), x = strip(one); check('too few cycles: no estimate', estimateNext(one, T).status === 'none' && x.next === null);
  check('nothing logged: no strip', strip(M.blankState('t')) === null && stripHTML({ periods: [], today: T }) === '');
  check('a start saved today, no estimate: no strip', strip(state(0, { n: 1 })) === null);
  const preg = state(14); M.setSituation(preg, 'pregnant', true, { at: AT }); check('pregnancy: the app gives no range, so none is drawn', strip(preg).next === null);
  check('a future start is never the "last period"', cycleStrip({ periods: [{ start: addDays(T, 3) }], today: T }) === null); }

// Hide estimates.
check('off when missing or not exactly true', !M.estimatesHidden(M.blankState('t')) && !M.estimatesHidden({}) && !M.estimatesHidden(null) && !M.estimatesHidden({ settings: { hideEstimates: 'x' } }));
{ const s = state(14, { hide: true }), e = estimateNext(s, T), b = todayBlock({ est: e, human, hide: true });
  check('mid-cycle: the day, and no expected date', b.line === 'Day 15.' && b.sub === 'Estimates are hidden.' && !b.caveat && !!b.button, b);
  check('the calculation itself is unchanged', JSON.stringify(e) === JSON.stringify(estimateNext(state(14), T))); }
{ const s = state(45, { hide: true }), e = estimateNext(s, T), b = todayBlock({ est: e, human, hide: true });
  check('late: still says so, without the range', b.line === 'Day 46. Later than your recent cycles.' && b.sub === 'Cycles do vary.', b);
  check('late: the see-a-doctor step is the same', overdueNextStep(s, T, e)?.text === overdueNextStep(state(45), T, e)?.text && /doctor/.test(overdueNextStep(s, T, e).text)); }
{ // Reminders and the companion, on every day of the cycle: no text names a date in the range, and nothing fires inside it.
  let leak = [], fired = 0, shownFired = 0;
  for (let ago = 6; ago <= 34; ago++) for (const hide of [true, false]) {
    const s = state(ago, { hide }); M.setScopeConsent(s, 'reminders', true, { at: AT });
    const e = estimateNext(s, T), rs = ['periodCheck', 'companion'].map(kind => addReminder(s, { kind, time: '09:00', offsetDays: 3 }, { at: AT }));
    const due = dueNow(s, { today: T, nowMin: 1200, estimate: e }).length;
    if (!e.overdue) hide ? fired += due + (companionToday(s, T, { estimate: e }) ? 1 : 0) : shownFired += due;
    if (!hide) continue;
    const text = [...rs.map(r => { const n = nextFire(r, s, { today: T, nowMin: 0, estimate: e }); return `${n.why} ${n.next && !e.overdue ? n.next.date : ''}`; }), companionToday(s, T, { estimate: e })?.why, kindLabel('periodCheck', s.settings)].join(' ');
    if ([e.rangeStart, e.rangeEnd, addDays(e.rangeEnd, 1)].some(d => text.includes(human(d)) || text.includes(d)) || /range/i.test(text)) leak.push(`${ago}: ${text}`);
  }
  check('no reminder or companion text gives the range away', !leak.length, leak.slice(0, 3));
  check('nothing fires before or inside the range (it did with estimates shown)', fired === 0 && shownFired > 0, { fired, shownFired });
  const s = state(40, { hide: true }); M.setScopeConsent(s, 'reminders', true, { at: AT }); const r = addReminder(s, { kind: 'periodCheck', time: '09:00' }, { at: AT }), e = estimateNext(s, T);
  check('a late period is still checked in on', e.overdue && dueNow(s, { today: T, nowMin: 1200, estimate: e }).length === 1 && isCompanionDay(s, T, e) && !/between/.test(companionToday(s, T, { estimate: e }).why));
  const q = state(27, { hide: true }); M.setScopeConsent(q, 'reminders', true, { at: AT }); const rq = addReminder(q, { kind: 'periodCheck', time: '09:00' }, { at: AT }), eq = estimateNext(q, T);
  check('…and is planned ahead for when the app is closed', schedule(rq, q, T, addDays(T, 20), eq)[0]?.date === addDays(eq.rangeEnd, 1)); }
{ const s = M.blankState('n'); M.giveConsent(s, AT); const src = state(14, { hide: true });
  applyRestore(s, { format: 'shred-cycle-export', schema: M.SCHEMA, data: structuredClone(src) }, { today: T, at: AT });
  check('the choice comes back with a restored file', M.estimatesHidden(s) && s.periods.length === 5); }

// The screen: what can only be read from the source without a browser.
const ui = fs.readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8'), css = fs.readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
check('the switch is inside the existing settings row', ui.indexOf('id="cySettings"') < ui.indexOf('id="cyHideEst"') && ui.indexOf('id="cyHideEst"') < ui.indexOf('function researchHTML'));
check('every period question on the screen goes through the one check', (ui.match(/periodCheckIn\(/g) || []).length === 1);
check('the "not contraception" banner is never conditional', /root\.innerHTML = \[banner\(\),/.test(ui));
check('no animation on the strip', !/\.cy-strip[^{]*\{[^}]*(animation|transition)/.test(css));
console.log(fails ? `${fails} FAILED` : 'cycle-strip: all pass'); process.exit(fails ? 1 : 0);
