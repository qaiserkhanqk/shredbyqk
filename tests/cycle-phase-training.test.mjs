// The Low and High training guide on the phase strip (QK, 1 Jan 2027). Made-up women only.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as M from '../js/cycle/model.js';
import * as CS from '../js/cycle/status.js';
import { fertileDays } from '../js/cycle/fertile.js';
import { PHASE_TRAINING, TRAINING_ITEM, LEVEL, labelsLine, labelsLineRoman } from '../js/cycle/phase-labels.js';
import { phaseTraining, ownLevels, STOP, OWN } from '../js/cycle/phase-training.js';
import { PHASES } from '../js/cycle/byphase.js';
import { phasesHTML } from '../js/cycle/overview-ui.js';
import { clearEnergyChoice, markEnergyChoice } from '../js/cycle/energy.js';
import { addDays } from '../js/cycle/dates.js';
import { dayKey as loadDayKey } from '../js/load.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const js = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const T = '2027-01-01', ago = k => addDays(T, -k), STARTS = [ago(109), ago(81), ago(53), ago(25)];
const woman = (setup = { contraception: 'no', affects: ['none'] }) => { const s = M.blankState('t'); M.giveConsent(s, `${ago(300)}T00:00:00.000Z`); CS.applySetup(s, setup, M.setSituation, { at: `${ago(299)}T09:00:00.000Z` }); for (const c of ['energy', 'pain', 'training']) M.setCategory(s, c, true);
  for (const d of STARTS) { const p = M.logPeriodStart(s, d, { today: T }); M.logPeriodEnd(s, p.id, addDays(d, 4), { today: T }); } return s; };
const s = woman(), fert = (x, adult = true) => fertileDays(x, T, CS.statusFor(x, T), { adult }), f = fert(s), clear = { stop: null, feels: [], trained: false };
const at = (part, b = clear, o = {}, x = s) => phaseTraining(x, f, b, T, { part, can: true, ...o });

// The four values QK was told, in one table, labelled as a judgement and unsigned.
eq({ ...PHASE_TRAINING }, { period: 'low', before: 'high', fertile: 'high', after: 'low' });
eq((js('cycle/phase-labels.js').match(/\/\/ \[J\]/g) || []).length, 4); ok(/not-reviewed/.test(TRAINING_ITEM.status) && TRAINING_ITEM.evidence === 'J' && /0000000000004031/.test(TRAINING_ITEM.source) && /s40279-020-01319-3/.test(TRAINING_ITEM.source));
for (const k of PHASES) { eq(at(k).levels[k], { level: PHASE_TRAINING[k], own: false }); eq(at(k).today.level, PHASE_TRAINING[k]); }
// Low offers one tap; High offers nothing.
for (const k of PHASES) eq(at(k).today.offer, PHASE_TRAINING[k] === 'low', k);
eq(at('after', { ...clear, trained: true }).today.offer, false, 'already trained'); eq(at('after', clear, { can: false }).today.offer, false); eq(at('after', clear, { lighter: true }).today, { part: 'after', level: 'low', stop: null, offer: false, undo: true });
{ const x = structuredClone(s); markEnergyChoice(x, T, 'keep'); eq(at('after', clear, {}, x).today.offer, false, 'she kept the plan: not asked again'); markEnergyChoice(x, T, 'lighter'); clearEnergyChoice(x, T); eq(at('after', clear, {}, x).today.offer, true, 'undo brings the offer back'); }
// Anything that comes first is shown in place of High, and never with an offer.
for (const stop of Object.keys(STOP)) for (const k of PHASES) { const t = at(k, { ...clear, stop }).today; eq([t.level, t.stop, t.offer], [null, stop, false], `${stop} ${k}`); }
for (const [log, stop] of [[{ unwell: true }, 'ill'], [{ pain: 'severe' }, 'pain'], [{ pain: 'moderate' }, 'pain'], [{ energy: 'low' }, 'energy']]) { const x = structuredClone(s); M.logDay(x, T, log, { today: T }); eq(at('before', clear, {}, x).today.stop, stop); eq(at('before', { ...clear, stop: 'health' }, {}, x).today.stop, 'health', 'the app\'s own hold first'); }
for (const b of [null, { ...clear, stop: 'unknown' }, { feels: [] }]) { eq(at('before', b).today.level, null, 'not knowing is never High'); eq(at('after', b).today.level, 'low', 'Low is the careful side'); }
eq(at('possible').today, null, 'between two parts: nothing said about today'); eq(at(null).today, null);
// Her own pattern wins, also when it is the opposite, and when there is no difference.
const rate = (part, rating, cycles = 3, per = 2) => { const at0 = { period: 1, before: 7, fertile: 12, after: 20 }[part]; return STARTS.slice(0, cycles).flatMap(st => Array.from({ length: per }, (_, i) => ({ at: +new Date(`${addDays(st, at0 + i)}T12:00:00`), rating }))); };
for (const [part, rating, want] of [['after', 'easy', 'high'], ['before', 'hard', 'low'], ['period', 'right', 'usual']]) { const r = at(part, { ...clear, feels: rate(part, rating) }); eq(r.levels[part], { level: want, own: true }, `${part} ${rating}`); eq(r.today.level, want); }
eq(ownLevels(s, f, rate('after', 'easy', 2), T), {}, 'two cycles are not enough'); eq(ownLevels(s, f, rate('after', 'easy', 3, OWN.MIN_SESSIONS - 1), T), {}, 'one session a cycle is not enough');
eq(at('after', { ...clear, feels: rate('after', 'easy'), stop: 'sore' }).today.level, null, 'her own High gives way too');
{ const x = structuredClone(s); for (const q of rate('after', 'easy')) M.logDay(x, new Date(q.at).toLocaleDateString('en-CA'), { training: 'harder' }, { today: T }); eq(ownLevels(x, f, rate('after', 'easy'), T).after, 'low', 'what she wrote in Cycle counts over the rating'); }
// Only where the phases are.
for (const setup of [{ contraception: 'pill', affects: ['none'] }, { contraception: 'no', affects: ['pregnant'] }, { contraception: 'no', affects: ['recentBaby'] }, { contraception: 'no', affects: ['perimenopause'] }, { contraception: 'no', affects: ['none'], regularity: 'irregular' }]) { const x = woman(setup); eq(phaseTraining(x, fert(x), clear, T, { part: 'after', can: true }), null, JSON.stringify(setup)); }
eq(phaseTraining(s, fert(s, false), clear, T, { part: 'after' }), null, 'under 18');
// The strip.
const html = t => phasesHTML(f, { period: 5, today: T, training: t });
{ const h = html(at('after')); ok(/Estimate/.test(h) && /guide only/.test(h) && /data-energy="lighter"/.test(h) && /Low/.test(h) && /High/.test(h)); ok(!/proven|best time|muscle|hormone|science|stud(y|ies)|optimal/i.test(h)); }
{ const h = html(at('before', { ...clear, stop: 'checkin' })); ok(/Today: a low check-in/.test(h) && !/data-energy/.test(h) && /–/.test(h)); }
ok(/data-energy="undo"/.test(html(at('after', clear, { lighter: true })))); ok(/You</.test(html(at('after', { ...clear, feels: rate('after', 'easy') })))); ok(!/cyTraining/.test(html(null)));
// A guide and nothing more: no plan, weight, food or hold code reads it.
{ const all = readdirSync(new URL('../js', import.meta.url), { recursive: true }).filter(x => x.endsWith('.js')); eq(all.filter(x => /phase-(training|labels)\.js'/.test(js(x))).sort(), ['cycle/overview-ui.js', 'cycle/phase-training.js', 'cycle/ui.js', 'knowledge.js', 'muhammad-knowledge.js']); }
{ const was = JSON.stringify(s), b = { ...clear, feels: rate('after', 'easy') }, bw = JSON.stringify(b); html(at('after', b)); eq([JSON.stringify(s), JSON.stringify(b)], [was, bw]); ok(!/localStorage|fetch\(|persist|indexedDB/.test(js('cycle/phase-training.js') + js('cycle/phase-labels.js'))); }
{ const a = js('app.js'), i = a.indexOf('function cycleStop()'), c = a.slice(i, a.indexOf('\n}\n', i)); ok(i > 0); for (const k of ['safetyHold(g)', "'rehab'", 'painDueNow()', 'painNow()', "'very'", "'low'", 'lowFuel', '^safety', 'stale()', "return 'unknown'"]) ok(c.includes(k), k); }
// The early signal (js/early-signal.js on the WHOOP-features branch): shown in place of High. The app's own functions, run
// here with made-up checks. Everything is clear unless a case says otherwise.
{ const a = js('app.js'), cut = (from, to) => a.slice(a.indexOf(from), a.indexOf(to, a.indexOf(from)) + to.length), code = cut('const EARLY_QUIET', '\nfunction cycleStop() {') .replace(/\nfunction cycleStop\(\) \{$/, '') + '\n' + cut('function cycleStop() {', '\n}\n'), held = cut('const cycleBody = ', '\n'), todays = cut('const todayCheck = ', '\n');
  const back = k => { const d = new Date(); d.setDate(d.getDate() - k); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const run = ({ fired = [], asked, gate = { reasons: [] }, stale = false, pain = null, load = null, sore, check, did } = {}) => new Function('S', 'gateNow', 'safetyHold', 'dayBrainUI', 'painDueNow', 'painNow', 'cycleCareUI', 'readyToday', 'readyFromCheck', 'dayKey', 'todayKey', `${todays}\n${code}\n${held}\nreturn cycleBody();`)(
    { dayBrain: asked === undefined ? {} : { earlyAsked: back(asked) }, readiness: sore ? [{ at: Date.now(), sore }] : check ? [{ at: Date.now(), ...check }] : [], sessions: did ? [{ at: Date.now() }] : [], feels: [] }, () => gate, g => (g.reasons.includes('ill') ? { reason: 'ill' } : null), { current: () => ({ fired }), stale: () => stale, planAdjust: () => (load ? { load } : null) }, () => pain, () => [], { lowFuel: () => false }, () => null, () => null, loadDayKey, () => new Date().toDateString()); // the app's two real formats: they never match each other (the stand-in was one and the same, and hid it)
  const E = 'recovery.early-signal', got = o => { const r = run(o); return [r.stop, r.held]; };
  eq(got(), [null, false], 'all clear'); eq(got({ fired: [E] }), ['early', true], 'on: shown, and nothing is called usual');
  for (const k of [0, 1, 2]) eq(got({ asked: k }), ['unknown', true], `answered ${k} days ago: quiet, so not known`); eq(got({ asked: 3 }), [null, false], 'then clear again');
  eq(got({ fired: [E], gate: { reasons: ['ill'] } })[0], 'ill', 'illness is said first'); eq(got({ fired: [E, 'safety.illness'] })[0], 'health'); eq(got({ fired: [E], pain: {} })[0], 'pain'); eq(got({ fired: [E], sore: 'very' })[0], 'early');
  eq(got({ sore: 'very' })[0], 'sore', 'very sore today: never High'); eq(got({ check: { soreness: 6 } })[0], 'sore', 'the same from the 0 to 10 check-in'); eq(got({ check: { soreness: 5 } })[0], null); eq(got({ check: { energy: 'low' } })[0], 'energy'); eq([run({ did: true }).trained, run().trained], [true, false], 'a workout done today is seen');
  eq(got({ load: 0.9 })[0], 'unknown', 'the app already made today lighter'); eq(got({ stale: true })[0], 'unknown');
  for (const k of ['before', 'fertile']) eq(at(k, { ...clear, stop: run({ fired: [E] }).stop }).today, { part: k, level: null, stop: 'early', offer: false, undo: false });
  const h = html(at('before', { ...clear, stop: 'early' })); ok(/Today: two night signs are off your normal\./.test(h) && !/\bill\b|infection|sick|virus/i.test(h), 'never says ill'); }
eq(at('before', clear, { lighter: true }).today, { part: 'before', level: null, stop: null, offer: false, undo: true }, 'a day she made lighter is not called High');
// Muhammad says what the page shows, from the same table.
for (const k of ['guide only', 'Low for your period and the days after ovulation', 'High for the days before ovulation and the fertile days' /* 1 Jan 2027: was "the days around ovulation"; the page says Fertile */, 'your own logged pattern replaces it']) ok(labelsLine().includes(k), k);
ok(/period ke din aur ovulation ke baad ke din Low/.test(labelsLineRoman())); for (const file of ['knowledge.js', 'muhammad-knowledge.js']) ok(js(file).includes('${labelsLine()}'), file); eq(Object.keys(LEVEL).sort(), ['high', 'low', 'usual']);
console.log(`cycle-phase-training: ${n} passed`);
