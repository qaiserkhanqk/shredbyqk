// Her own numbers by phase (js/cycle/byphase.js). Made-up cycles and nights only. 1 Jan 2027.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/cycle/model.js';
import * as CS from '../js/cycle/status.js';
import { fertileDays, partToday } from '../js/cycle/fertile.js';
import { byPhase, usualNow, USUAL_LINE, PHASES } from '../js/cycle/byphase.js';
import { byPhaseHTML } from '../js/cycle/overview-ui.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const T = '2027-01-01', ago = k => addDays(T, -k);
const woman = (starts, setup = { contraception: 'no', affects: ['none'] }) => { const s = M.blankState('t'); M.giveConsent(s, `${ago(300)}T00:00:00.000Z`); CS.applySetup(s, setup, M.setSituation, { at: `${ago(299)}T09:00:00.000Z` }); M.setCategory(s, 'energy', true);
  for (const d of starts) { const p = M.logPeriodStart(s, d, { today: T }); M.logPeriodEnd(s, p.id, addDays(d, 4), { today: T }); } return s; };
// Today is day 26 of the fourth cycle; three finished 28-day cycles before it.
const STARTS = [ago(109), ago(81), ago(53), ago(25)], s = woman(STARTS);
const fert = x => fertileDays(x, T, CS.statusFor(x, T), { adult: true }), f = fert(s);
eq(f.status, 'shown'); eq(partToday(f, T), 'after');
const late = d => { const st = STARTS.filter(x => x <= d).at(-1); return st && diffDays(st, d) >= 15; };
/** hr(d) and hrv(d) may return null for a night with no reading. */
const body = ({ hr = d => (late(d) ? 63 : 60), hrv = d => (late(d) ? 50 : 60), sleep = () => 430, from = 112, held = false } = {}) => {
  const days = Array.from({ length: from + 1 }, (_, i) => ago(from - i)), map = fn => Object.fromEntries(days.map(d => [d, fn(d)]).filter(([, v]) => v != null).map(([d, v]) => [d, { value: v, source: 'watch', n: 1 }]));
  return { held, health: { nights: Object.fromEntries(days.map(d => [d, { asleepMin: sleep(d), source: 'watch' }])), daily: { resting_hr: map(hr) }, nightly: { hrv_sdnn: map(hrv) } } };
};
const get = (r, id) => r.metrics.find(m => m.id === id);

{ const r = byPhase(s, f, body(), T); eq(r.status, 'shown'); eq(r.metrics.map(m => m.id), ['sleep', 'rhr', 'hrv']);
  eq(PHASES.map(k => get(r, 'rhr').phases[k].value), [60, 60, 60, 63]); eq(get(r, 'rhr').usual, 60); eq(get(r, 'rhr').phases.after.diff, 3); eq(get(r, 'sleep').phases.after.diff, 0); }
// Energy: her own Cycle log, as the share of logged days she called lower.
{ const x = structuredClone(s); for (const st of STARTS.slice(0, 3)) for (const [d, v] of [[1, 'low'], [2, 'low'], [7, 'usual'], [8, 'usual'], [11, 'usual'], [12, 'high'], [22, 'low'], [23, 'usual']]) M.logDay(x, addDays(st, d), { energy: v }, { today: T });
  const e = get(byPhase(x, f, body(), T), 'energy'); eq(PHASES.map(k => e.phases[k].value), [100, 0, 0, 50]); }
// Not enough: no figure at all, in words.
{ const two = woman(STARTS.slice(1)), r = byPhase(two, fert(two), body(), T); eq([r.status, r.metrics.length], ['few', 0]); ok(/after 3 cycles/.test(byPhaseHTML(r, false))); }
{ const r = byPhase(s, f, body({ hr: d => (d > ago(40) ? 60 : null), hrv: () => null }), T); eq(get(r, 'rhr'), undefined, 'nights in one cycle only'); }
eq(byPhase(s, f, { held: false, health: null }, T), null, 'no watch and no energy logged: no card'); eq(byPhaseHTML(null, false), '');
// Only where the estimate shows: contraception, pregnancy, perimenopause, irregular.
for (const setup of [{ contraception: 'pill', affects: ['none'] }, { contraception: 'no', affects: ['pregnant'] }, { contraception: 'no', affects: ['perimenopause'] }, { contraception: 'no', affects: ['none'], regularity: 'irregular' }]) { const x = woman(STARTS, setup); eq(byPhase(x, fert(x), body(), T), null, JSON.stringify(setup)); }
// A night she marked as unwell, travelling or with alcohol is left out.
{ const x = structuredClone(s); for (let d = 16; d < 28; d++) M.logDay(x, addDays(STARTS[0], d), { unwell: true }, { today: T }); eq(get(byPhase(x, f, body(), T), 'rhr'), undefined, 'the after-ovulation nights of one cycle are gone: two cycles are not three'); }
// One source, never a blend.
{ const b = body(); for (const [i, d] of Object.keys(b.health.daily.resting_hr).entries()) if (i % 5 === 0) b.health.daily.resting_hr[d] = { value: 99, source: 'other', n: 1 }; eq(get(byPhase(s, f, b, T), 'rhr').phases.period.value, 60); }

// "This is usual for you at this time."
const say = (b, x = s, ff = f, t = T) => usualNow(x, ff, b, t, { part: partToday(ff, t) });
eq(say(body()), true, 'repeated in all three cycles, and now the same');
eq(say(body({ hr: () => 60, hrv: () => 60 })), false, 'no pattern');
eq(say(body({ hr: d => (late(d) && d >= STARTS[2] ? 63 : 60), hrv: () => 60 })), false, 'seen in one finished cycle: not repeated');
eq(say(body({ hr: d => (d >= ago(2) ? 60 : late(d) ? 63 : 60), hrv: d => (d >= ago(2) ? 60 : late(d) ? 50 : 60) })), false, 'not lower now: nothing to say');
eq(say(body({ hr: d => (d >= ago(2) ? 70 : late(d) ? 63 : 60) })), false, 'far higher than her earlier cycles is never called usual');
eq(say(body({ hr: d => (d === T ? 71 : late(d) ? 63 : 60) })), false, 'nor is one sudden high reading');
eq(say(body({ hrv: d => (d >= ago(2) ? 25 : late(d) ? 50 : 60) })), false, 'the other reading far off blocks it too');
eq(say(body({ sleep: d => (d >= ago(2) ? 200 : 430) })), true, 'sleep is hers to see; it makes no claim here');
eq(say(body({ hr: d => (d > ago(4) ? null : late(d) ? 63 : 60), hrv: d => (d > ago(4) ? null : late(d) ? 50 : 60) })), false, 'no recent nights: unknown');
// Safety first: anything held, or the app not knowing, and the line is gone.
eq(say(body({ held: true })), false); eq(say({ ...body(), held: undefined }), false, 'not knowing is not a clear answer'); eq(say(null), false);
for (const day of [T, ago(1), ago(2)]) for (const log of [{ unwell: true }, { pain: 'severe' }]) { const x = structuredClone(s); M.setCategory(x, 'pain', true); M.logDay(x, day, log, { today: T }); eq(say(body(), x), false, `${day} ${Object.keys(log)}`); }
{ const x = structuredClone(s); M.setCategory(x, 'pain', true); for (const st of STARTS.slice(1, 3)) M.logDay(x, st, { pain: 'moderate', painImpact: 'yes' }, { today: T }); eq(say(body(), x), false, 'a doctor check is open'); }
for (const part of ['period', 'before', 'fertile', 'possible', null]) eq(usualNow(s, f, body(), T, { part }), false, `only before her period, not ${part}`);
ok(!/because|hormone|caus|normal|safe|fine|nothing to worry/i.test(USUAL_LINE), USUAL_LINE);

// Nothing is written or sent, and nothing about training or food is said.
{ const was = JSON.stringify(s), b = body(), bw = JSON.stringify(b); byPhaseHTML(byPhase(s, f, b, T), say(b)); eq([JSON.stringify(s), JSON.stringify(b)], [was, bw]); }
{ const src = readFileSync(new URL('../js/cycle/byphase.js', import.meta.url), 'utf8'); ok(!/localStorage|fetch\(|persist|indexedDB/.test(src)); ok(!/train|food|calorie/i.test(byPhaseHTML(byPhase(s, f, body(), T), true))); }
{ const h = byPhaseHTML(byPhase(s, f, body(), T), true); ok(h.includes(USUAL_LINE) && /Estimate/.test(h) && /\+3/.test(h)); ok(!byPhaseHTML(byPhase(s, f, body(), T), false).includes(USUAL_LINE)); }
// The app's side: held unless every check could be read and says clear; a check from before something changed is not clear.
{ const a = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').match(/const cycleBody = [^\n]*/)[0]; ok(/let held = true/.test(a)); for (const k of ['!g ', 'safetyHold(g)', "'rehab'", 'painDueNow()', '!d ', 'dayBrainUI.stale()', '^safety']) ok(a.includes(k), k); ok(!/persist|S\.[\w.]+ = /.test(a), 'reads only'); }
console.log(`cycle-byphase: ${n} passed`);
