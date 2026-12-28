/**
 * Master brief 23 Dec 2026, section 12 case C: cycle and nutrition consistency. Independent regression checks.
 *
 * Part 1. Historical failure: with the last logged period 95 days ago and a calorie cut, "remaining energy" swapped
 * between 1,550 and 1,940 kcal as tabs were opened. Those are reproduction values, not recommended targets.
 * The checks drive the REAL production modules: js/nutrition.js targets(), js/nutrition-targets.js setFuelHold(),
 * js/cycle-care.js fuelCheck()/setSnapshot()/foodHook(), js/cycle-care-ui.js today(), js/cycle/doctorchecks.js and
 * js/cycle/model.js. Three small pieces of glue live in files Node cannot load (DOM, encrypted store) and are mirrored
 * here line for line, each marked MIRROR with its source line:
 *   - Food tab:     js/food.js renderCare() lines 906 to 908 (reads the hook, sets the hold, then shows the numbers)
 *   - Training tab: js/app.js renderEnergyCard() line 9424 (calls cycleCareUI.today()) and the deficit() closure that
 *                   app.js line 1165 hands to initCycleCare()
 *   - Cycle store:  js/cycle/ui.js careToday() lines 155 to 172 (only the fields cycle-care-ui reads)
 * If those lines change, change the mirror. A browser check of the real tabs is still needed (lead).
 *
 * Part 2. The premenstrualPatterns path through js/cycle/flags.js forPerson(): nothing research-like may run, ask or
 * remind before permission, after declining or after withdrawal, and the basic diary must stay usable.
 *
 * Synthetic data only. Prints PASS|GAP per check; exits 1 on any gap. A GAP is left failing on purpose.
 * Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/master12-c-cycle.test.mjs
 *      and again with TZ=Asia/Karachi.
 */
import * as N from '../js/nutrition.js';
import * as NT from '../js/nutrition-targets.js';
import * as CC from '../js/cycle-care.js';
import * as CCUI from '../js/cycle-care-ui.js';
import * as M from '../js/cycle/model.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
import { doctorChecks, doctorCard } from '../js/cycle/doctorchecks.js';
import { estimateNext } from '../js/cycle/predict.js';
import { readFlags, forPerson, researchState, RESEARCH_FLAGS, FLAG_DEFS } from '../js/cycle/flags.js';
import { premenstrualPatterns, premenstrualNow } from '../js/cycle/premenstrual.js';
import { dueNow, schedule as reminderSchedule } from '../js/cycle/reminders.js';
import { readFileSync } from 'node:fs';

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log(`${pass ? 'PASS' : 'GAP '}  ${id}  ${title}`);
  if (!pass) console.log('      observed: ' + JSON.stringify(observed));
}
console.log('master12 C · cycle and nutrition consistency · ' + Intl.DateTimeFormat().resolvedOptions().timeZone);

/* ------------------------------------------------------------------ fixtures ------------------------------------ */
const pad = n => String(n).padStart(2, '0');
const NOW = new Date(2026, 11, 23, 12, 0, 0).getTime(); // local noon, so the local day is the same in Dubai and Karachi
const TODAY = (() => { const d = new Date(NOW); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
const AT = '2026-06-01T00:00:00.000Z';
// Synthetic woman in a calorie cut whose numbers land on the historical pair: cut 1,550, everyday level 1,940.
const profile = () => ({ sex: 'female', weightKg: 66, heightCm: 168, age: 28, activity: 'low', trainDays: 0, goal: 'lose' });
// 25 Dec 2026 (Twin brief 08): a gap in the log is used for her calorie target only after she has answered in Cycle
// that she had no period in that time AND given the named permission (js/cycle/model.js answerGap, setGapUse). The
// hold checks below (C04 to C15) therefore run for a member who did both; C16 to C19 are the members who did not.
function cycleState(lastStartDaysAgo, { confirm = true, use = true } = {}) {
  const s = M.blankState('synthetic-c'); M.giveConsent(s, AT);
  M.logPeriodStart(s, addDays(TODAY, -lastStartDaysAgo), { today: TODAY, at: AT });
  if (confirm && lastStartDaysAgo >= 90) M.answerGap(s, 'none', { today: TODAY, at: AT });
  if (use && lastStartDaysAgo >= 90) M.setGapUse(s, true, AT);
  return s;
}
/** One "phone": app state S, her cycle record, the cycle flags, and the three tab mirrors. */
function phone({ daysAgo = 95, p = profile(), tracking = true, confirm = true, use = true } = {}) {
  const ph = { S: { profile: p, food: { log: [] }, sessions: [], runs: [], moodLog: [], readiness: [] }, cycle: cycleState(daysAgo, { confirm, use }), flags: { ...readFlags({ getItem: () => null }), cycleTracking: tracking } };
  // MIRROR js/cycle/ui.js careToday() 155-172: what the encrypted Cycle store hands to cycle-care-ui.
  const careToday = async () => {
    const f = ph.flags, s = ph.cycle; if (!f.cycleTracking || !s || !M.hasConsent(s)) return null;
    const dc = (() => { try { return doctorChecks(s, TODAY); } catch { return null; } })();
    const lastStart = (s.periods || []).map(x => x.start).filter(x => x && x <= TODAY).sort().at(-1) || null;
    const gapOk = M.gapUse(s) === 'yes' && M.gapAnswer(s, TODAY) === 'none'; // MIRROR js/cycle/ui.js careToday (25 Dec 2026)
    const noPeriod = gapOk && dc?.applicable && dc.checks.some(c => c.id === 'noPeriod') && lastStart ? diffDays(lastStart, TODAY) : null;
    return { today: TODAY, gapUse: gapOk, day: {}, energy: null, done: false, situation: { pregnant: false, postpartum: false }, recent: {}, doctorChecks: (() => { try { return doctorCard(s, TODAY)?.checks.length || 0; } catch { return 0; } })(), noPeriodDays: noPeriod };
  };
  // MIRROR js/app.js 1164-1165: the wiring app.js gives initCycleCare(), including its deficit() closure.
  // MIRROR js/cycle/ui.js careAccess(): a definite 'off' (tracking off or no consent) against 'on'.
  const careAccess = async () => (!ph.flags.cycleTracking || !ph.cycle || !M.hasConsent(ph.cycle) ? 'off' : 'on');
  ph.wire = () => CCUI.initCycleCare({ S: () => ph.S, cycle: async () => ({ careToday, careAccess }), flags: () => ph.flags, dayKey: () => TODAY,
    deficit: () => { try { const t = N.targets(ph.S.profile), m = N.maintenance(ph.S.profile); return !!(t && m && t.kcal < m.tdee - 100); } catch { return false; } } });
  const remaining = () => { const t = N.targets(ph.S.profile); return t.kcal - (N.dayTotals(ph.S.food.log, NOW).kcal || 0); };
  // MIRROR js/app.js 9424 renderEnergyCard(): the Training tab reads the Cycle log through cycle-care-ui today().
  ph.training = async () => { ph.wire(); const card = await CCUI.today(NOW); return { card, remaining: remaining() }; };
  // MIRROR js/food.js 906-908 renderCare(): the Food tab reads the in-memory hook, sets the hold, shows the numbers.
  ph.food = () => { const hook = CC.foodHook(ph.S, NOW); NT.setFuelHold(hook?.holdDeficit === true); return remaining(); };
  // Home shows the same target without touching the hold (js/food.js homeLine area, line 188).
  ph.home = () => remaining();
  return ph;
}
/** A cold start: everything the app keeps in memory only is gone (js/nutrition-targets.js fuelHold, js/cycle-care.js snap).
 *  Pass the phone to also run what the app runs at start before anything is drawn: MIRROR js/app.js initCycleCare(),
 *  which restores the pause she authorised from the saved record, synchronously (25 Dec 2026, Twin brief 08). */
function restart(ph) { NT.setFuelHold(false); CC.clearSnapshot(); if (ph) ph.wire(); }
const uniq = xs => [...new Set(xs)];

/* ------------------------------------------------------ Part 1: remaining energy -------------------------------- */
// C01 fixture truth, independent of the tabs.
{
  restart();
  const p = profile(); const cut = N.targets(p).kcal; NT.setFuelHold(true); const held = N.targets(p).kcal; NT.setFuelHold(false);
  const dc = doctorChecks(cycleState(95), TODAY);
  check('C01', 'Fixture: cut is 1,550, everyday level is 1,940, and the Cycle log flags 95 days with no period', cut === 1550 && held === 1940 && dc.applicable && dc.checks.some(c => c.id === 'noPeriod' && /95 days/.test(c.seen)), { cut, held, checks: dc.checks.map(c => c.id) });
}
// C02 negative control: last period 20 days ago. No hold on any tab, in any order.
{
  restart(); const ph = phone({ daysAgo: 20 }); const seen = [];
  seen.push(ph.food()); seen.push((await ph.training()).remaining); seen.push(ph.food()); seen.push((await ph.training()).remaining); seen.push(ph.food()); seen.push(ph.home());
  check('C02', 'Control: period 20 days ago keeps the chosen cut on every tab (no hold)', uniq(seen).length === 1 && seen[0] === 1550, { seen });
}
// C03 negative control: a man with the same numbers never gets the missed-period hold.
{
  restart(); const ph = phone({ p: { ...profile(), sex: 'male' }, tracking: false }); const seen = [];
  seen.push(ph.food()); seen.push((await ph.training()).remaining); seen.push(ph.food());
  check('C03', 'Control: no Cycle tracking means no hold and one stable number', uniq(seen).length === 1, { seen });
}
// C04 the hold itself: once the Cycle log has been read, the cut ends and the doctor line shows.
{
  restart(); const ph = phone(); const t = await ph.training(); const food = ph.food();
  check('C04', '95 days: after the Cycle log is read, Food shows the everyday level and Training shows the doctor line', food === 1940 && !!t.card?.fuel && N.targets(ph.S.profile).held === 'fuel', { food, cardFuel: t.card?.fuel ?? null, held: N.targets(ph.S.profile).held ?? null });
}
// C05 tab order A: Training, Food, Training, Food, Training, Food, Home. An unchanged record must give one number.
{
  restart(); const ph = phone(); const seen = [];
  for (let i = 0; i < 3; i++) { await ph.training(); seen.push(ph.food()); }
  seen.push(ph.home());
  check('C05', 'Order Training then Food, three rounds: Food and Home show one stable number', uniq(seen).length === 1 && seen[0] === 1940, { foodEachRound: seen.slice(0, 3), home: seen[3] });
}
// C06 tab order B: Food first. Before the Cycle log is read the cut may show once; after that it must not swap back.
{
  restart(); const ph = phone(); const first = ph.food(); const seen = [];
  for (let i = 0; i < 3; i++) { await ph.training(); seen.push(ph.food()); }
  check('C06', 'Order Food then Training, three rounds: no swapping after the Cycle log is first read', uniq(seen).length === 1 && seen[0] === 1940, { firstFoodBeforeCycleRead: first, foodAfterEachTrainingVisit: seen });
}
// C07 Training's own card must not flip while nothing changed.
{
  restart(); const ph = phone(); const cards = [];
  for (let i = 0; i < 4; i++) { const t = await ph.training(); cards.push(!!t.card?.fuel); ph.food(); }
  check('C07', 'The doctor line on Training stays while the record is unchanged', cards.every(Boolean), { fuelLineEachVisit: cards });
}
// C08 restart: after a cold start, Food opened first (the usual first tab is Home or Food, not Training).
{
  restart(); const ph = phone(); await ph.training(); const before = ph.food();
  restart(ph); // cold start: memory-only hold and snapshot are gone; the saved record is unchanged; the app's start-up wiring runs
  const homeAfter = ph.home(), foodAfter = ph.food(); // the first numbers drawn, synchronously: no Cycle read has run yet
  check('C08', 'Restart: Home and Food show the same number as before the restart without visiting Training', before === 1940 && homeAfter === before && foodAfter === before, { beforeRestart: before, homeAfterRestart: homeAfter, foodAfterRestart: foodAfter });
}
// C09 restart then Training: the hold comes back and stays.
{
  restart(); const ph = phone(); await ph.training(); ph.food(); restart(ph); const seen = [];
  for (let i = 0; i < 3; i++) { await ph.training(); seen.push(ph.food()); }
  check('C09', 'Restart then Training: the hold returns and stays', uniq(seen).length === 1 && seen[0] === 1940, { seen });
}
// C10 correction: she logs the period she had 10 days ago. The hold must end, once, and stay ended.
{
  restart(); const ph = phone(); await ph.training(); const held = ph.food();
  M.logPeriodStart(ph.cycle, addDays(TODAY, -10), { today: TODAY, at: AT });
  const seen = []; for (let i = 0; i < 3; i++) { await ph.training(); seen.push(ph.food()); }
  check('C10', 'Correction (a period 10 days ago is logged): the hold ends and the chosen cut is stable', held === 1940 && uniq(seen).length === 1 && seen[0] === 1550, { held, afterCorrection: seen });
}
// C11 correction the other way: the wrongly logged recent period is deleted, leaving the 95-day gap.
{
  restart(); const ph = phone({ daysAgo: 95 }); const wrong = M.logPeriodStart(ph.cycle, addDays(TODAY, -10), { today: TODAY, at: AT });
  await ph.training(); const before = ph.food();
  const id = ph.cycle.periods.find(x => x.start === addDays(TODAY, -10))?.id; M.deletePeriod(ph.cycle, id);
  const seen = []; for (let i = 0; i < 3; i++) { await ph.training(); seen.push(ph.food()); }
  check('C11', 'Correction (a wrong recent period is deleted): the hold starts and is stable', before === 1550 && uniq(seen).length === 1 && seen[0] === 1940, { before, afterCorrection: seen, wrong: !!wrong });
}
// C12 consent loss (Cycle tracking switched off): cycle facts may no longer steer food. One stable number, no doctor line.
{
  restart(); const ph = phone(); await ph.training(); const held = ph.food();
  ph.flags.cycleTracking = false;
  const seen = [], cards = []; for (let i = 0; i < 3; i++) { const t = await ph.training(); cards.push(t.card); seen.push(ph.food()); }
  check('C12', 'Consent loss (tracking off): cycle facts stop steering food at once; one stable number; no cycle card', held === 1940 && uniq(seen).length === 1 && seen[0] === 1550 && cards.every(c => c === null) && CC.foodHook(ph.S, NOW).holdDeficit === false, { held, after: seen, cards: cards.map(c => c && c.title) });
}
// C13 consent loss (her Cycle consent record is gone, switch still on): same.
{
  restart(); const ph = phone(); await ph.training(); ph.food();
  ph.cycle.consent.core = null;
  const seen = []; for (let i = 0; i < 3; i++) { await ph.training(); seen.push(ph.food()); }
  check('C13', 'Consent loss (consent record withdrawn): one stable number and no hold from cycle facts', !M.hasConsent(ph.cycle) && uniq(seen).length === 1 && seen[0] === 1550, { hasConsent: M.hasConsent(ph.cycle), after: seen });
}
// C14 the hold never writes cycle facts into the synced profile.
// 25 Dec 2026 (Twin brief 08): replaced. The old check required app state to be byte-for-byte unchanged, which is why
// the number was lost at every restart (C08). With her named permission the app now records its own decision, "calorie
// cut paused", and nothing else: no period date, no gap length, no log. Without the permission S is still unchanged (C16).
{
  restart(); const ph = phone(); const before = structuredClone(ph.S); await ph.training(); ph.food(); await ph.training(); ph.food();
  const { fuelPause, ...restProfile } = ph.S.profile, rest = JSON.stringify({ ...ph.S, profile: restProfile }) === JSON.stringify(before);
  check('C14', 'With her permission the only thing saved is "calorie cut paused" { v, at }: no cycle fact, and nothing else changes', rest && !!fuelPause && Object.keys(fuelPause).sort().join() === 'at,v' && fuelPause.v === 1 && typeof fuelPause.at === 'number' && !/95|\d{4}-\d\d-\d\d|period|gap/i.test(JSON.stringify(fuelPause)), { fuelPause, rest });
}
// C15 a stale snapshot from yesterday does not hold today (the hook is keyed to the local day).
{
  restart(); CC.setSnapshot({ day: addDays(TODAY, -1), kinds: [], fuel: { id: 'cycle.care.fuel' }, blood: false });
  check('C15', 'Control: a snapshot from another day is ignored by the Food hook', CC.foodHook({}, NOW).holdDeficit === false, CC.foodHook({}, NOW));
}
// C16 to C19 (25 Dec 2026, Twin brief 08): who has NOT been asked, said no, or only gave the older plan permission.
for (const [id, title, make] of [
  ['C16', 'never asked anything', () => phone({ confirm: false, use: false })],
  ['C17', 'confirmed the gap privately but was not asked to use it', () => phone({ confirm: true, use: false })],
  ['C18', 'gave the older "use Cycle for my plan" yes only', () => { const ph = phone({ confirm: true, use: false }); M.setPlanPermission(ph.cycle, true, AT); return ph; }],
  ['C19', 'gave the named permission but never said she had no period (a missing log is not a missed period)', () => phone({ confirm: false, use: true })],
]) {
  restart(); const ph = make(); const before = JSON.stringify(ph.S), seen = [ph.home(), ph.food()], cards = [];
  for (let i = 0; i < 3; i++) { const t = await ph.training(); cards.push(t.card?.fuel === true); seen.push(ph.food()); seen.push(ph.home()); }
  restart(ph); seen.push(ph.home(), ph.food());
  check(id, `95 days, ${title}: the chosen cut on every tab and after a restart, no doctor line from the gap, nothing saved`, uniq(seen).length === 1 && seen[0] === 1550 && !cards.some(Boolean) && JSON.stringify(ph.S) === before && CC.foodHook(ph.S, NOW).holdDeficit === false, { seen: uniq(seen), cards, saved: JSON.stringify(ph.S) !== before });
}
// C20 withdrawal: the pause and its saved record go at once, and do not come back after a restart.
{
  restart(); const ph = phone(); await ph.training(); const held = ph.food();
  M.setGapUse(ph.cycle, false, AT); CCUI.gapSaid(false, NOW); // MIRROR js/cycle/ui.js render() → js/app.js onLifeStage: one boolean on each Cycle draw
  const after = [ph.home(), ph.food()]; restart(ph); after.push(ph.home(), ph.food()); await ph.training(); after.push(ph.food(), ph.home());
  check('C20', 'Withdrawing the named permission ends the pause at once: no saved record, the chosen cut before and after a restart', held === 1940 && uniq(after).length === 1 && after[0] === 1550 && ph.S.profile.fuelPause === undefined && NT.fuelHeld() === false, { held, after, fuelPause: ph.S.profile.fuelPause ?? null });
}
restart();

/* ------------------------------------------- Part 2: research permission and premenstrualPatterns ---------------- */
const shipped = readFlags({ getItem: () => null });
/** Five cycles of 28 days with strong cravings before each period: the premenstrual rule finds a pattern. */
function patternPerson() {
  const FAR = '2027-12-31', s = M.blankState('synthetic-pm'); M.giveConsent(s, AT);
  for (const c of ['cravings', 'sleep', 'mood']) M.setCategory(s, c, true);
  const starts = [addDays(TODAY, -5 * 28 + 3)]; for (let i = 0; i < 5; i++) starts.push(addDays(starts.at(-1), 28)); // last start is 3 days ahead of today: dropped below
  const past = starts.filter(d => d <= TODAY);
  for (const st of past) M.logPeriodStart(s, st, { today: FAR, at: AT });
  for (let i = 0; i + 1 < starts.length; i++) {
    for (let d = 1; d <= 4; d++) { const day = addDays(starts[i + 1], -d); if (day < TODAY) M.logDay(s, day, { cravings: 'strong' }, { today: FAR, at: AT }); }
    for (let d = 5; d <= 12; d++) { const day = addDays(starts[i], d - 1); if (day < TODAY) M.logDay(s, day, { cravings: 'none' }, { today: FAR, at: AT }); }
  }
  return s;
}
const states = {
  new: (() => patternPerson())(),
  declined: (() => { const s = patternPerson(); M.setResearchPermission(s, false, '2026-12-01T09:00:00Z'); return s; })(),
  withdrawn: (() => { const s = patternPerson(); M.setResearchPermission(s, true, '2026-12-01T09:00:00Z'); M.setResearchPermission(s, false, '2026-12-02T09:00:00Z'); return s; })(),
  yes: (() => { const s = patternPerson(); M.setResearchPermission(s, true, '2026-12-01T09:00:00Z'); return s; })(),
};
const NOPERM = ['new', 'declined', 'withdrawn'];
check('C20', 'Fixture: the four permission states are what they claim', NOPERM.every(k => researchState(states[k]) === k) && researchState(states.yes) === 'yes', Object.fromEntries(Object.entries(states).map(([k, s]) => [k, researchState(s)])));
check('C21', 'Research switches are off before permission, after declining and after withdrawal', NOPERM.every(k => RESEARCH_FLAGS.every(f => forPerson(shipped, states[k])[f] === false)), Object.fromEntries(NOPERM.map(k => [k, RESEARCH_FLAGS.filter(f => forPerson(shipped, states[k])[f])])));
check('C22', 'Control: with permission the research switches follow the build', RESEARCH_FLAGS.every(f => forPerson(shipped, states.yes)[f] === shipped[f]), RESEARCH_FLAGS.filter(f => forPerson(shipped, states.yes)[f] !== shipped[f]));
// C23 the premenstrualPatterns route. js/cycle/ui.js line 286 and 288 run premenstrualNow() and premenstrualHTML()
// when forPerson(flags(), s).premenstrualPatterns is true. The flag text itself says "Checked with synthetic tests only".
{
  const on = Object.fromEntries(NOPERM.map(k => [k, forPerson(shipped, states[k]).premenstrualPatterns]));
  check('C23', 'premenstrualPatterns is off before permission, after declining and after withdrawal', NOPERM.every(k => on[k] === false), { flagAfterForPerson: on, inResearchFlags: RESEARCH_FLAGS.includes('premenstrualPatterns'), label: FLAG_DEFS.premenstrualPatterns.label });
}
// C24 what that route then does for a person without permission: the calculation and its questions.
{
  const out = {};
  for (const k of NOPERM) {
    const s = states[k], f = forPerson(shipped, s), est = estimateNext(s, TODAY);
    const calc = f.premenstrualPatterns ? premenstrualPatterns(s, TODAY) : null;       // MIRROR js/cycle/ui.js 356
    const ask = f.premenstrualPatterns ? premenstrualNow(s, TODAY, est) : null;        // MIRROR js/cycle/ui.js 286
    out[k] = { calculated: calc?.status ?? null, patterns: calc?.patterns?.length ?? 0, questions: ask?.questions?.length ?? 0 };
  }
  check('C24', 'No premenstrual pattern calculation or question without permission (new, declined, withdrawn)', NOPERM.every(k => out[k].calculated === null && out[k].questions === 0), out);
}
// C25 no cached result: the calculation leaves nothing behind in her record, in any state.
{
  const changed = Object.keys(states).filter(k => { const s = states[k], before = JSON.stringify(s); premenstrualPatterns(s, TODAY); premenstrualNow(s, TODAY, estimateNext(s, TODAY)); return JSON.stringify(s) !== before; });
  check('C25', 'The premenstrual calculation stores no result in her record', changed.length === 0, { changed });
}
// C26 no reminder without her setting one: a new, declined or withdrawn record has none due and none scheduled.
{
  const out = Object.fromEntries(NOPERM.map(k => { const s = states[k], est = estimateNext(s, TODAY); return [k, { reminders: s.reminders.length, due: dueNow(s, { today: TODAY, nowMin: 720, estimate: est }).length, week: s.reminders.flatMap(r => reminderSchedule(r, s, TODAY, addDays(TODAY, 7), est)).length }]; }));
  check('C26', 'No reminder is created, due or scheduled by default in any no-permission state', NOPERM.every(k => out[k].reminders === 0 && out[k].due === 0 && out[k].week === 0), out);
}
// C27 static: every research switch read in the Cycle screen goes through forPerson (no direct flags().x read).
{
  const src = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8').split('\n');
  const direct = src.map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => RESEARCH_FLAGS.some(f => new RegExp(`(?:^|[^)\\w])(?:flags\\(\\)|readFlags\\(\\))\\.${f}\\b`).test(l))).map(x => x.n);
  const render = src.findIndex(l => /f = forPerson\(flags\(\), s\)/.test(l)) + 1;
  check('C27', 'Static: js/cycle/ui.js reads research switches only through forPerson()', direct.length === 0 && render > 0, { directReadsAtLines: direct, forPersonAtLine: render });
}
// C28 static: research code makes no network call (no data transfer), whatever the permission.
{
  const files = ['premenstrual.js', 'patterns.js', 'ahead.js', 'sleepoffer.js', 'tempshift.js', 'adjust.js', 'flags.js'];
  const hits = files.flatMap(f => { let t = ''; try { t = readFileSync(new URL('../js/cycle/' + f, import.meta.url), 'utf8'); } catch { return [f + ': missing']; } return /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|supabase/i.test(t) ? [f] : []; });
  check('C28', 'Static: the research modules contain no network call', hits.length === 0, { hits });
}
// C29 withdrawal keeps her records, and C30 the basic diary still works in every no-permission state.
{
  const s = patternPerson(); M.setResearchPermission(s, true, '2026-12-01T09:00:00Z'); const before = JSON.stringify({ p: s.periods, d: s.days });
  M.setResearchPermission(s, false, '2026-12-02T09:00:00Z');
  check('C29', 'Withdrawal keeps her period and symptom records', JSON.stringify({ p: s.periods, d: s.days }) === before, { kept: JSON.stringify({ p: s.periods, d: s.days }) === before });
}
{
  const out = {};
  for (const k of NOPERM) {
    const s = JSON.parse(JSON.stringify(states[k])), n = s.periods.length; let ok = true, err = null;
    try { M.logPeriodStart(s, TODAY, { today: TODAY, at: AT }); M.logDay(s, TODAY, { cravings: 'some' }, { today: TODAY, at: AT }); } catch (e) { ok = false; err = e.code || e.message; }
    const est = (() => { try { return estimateNext(s, TODAY); } catch (e) { return { error: e.message }; } })();
    out[k] = { ok, err, periods: s.periods.length - n, dayLogged: !!s.days[TODAY]?.cravings, estimate: est?.status ?? est?.error ?? null, tracking: forPerson({ ...shipped, cycleTracking: true }, s).cycleTracking };
  }
  check('C30', 'The basic diary works without research permission: log a period, log a day, get an estimate', NOPERM.every(k => out[k].ok && out[k].periods === 1 && out[k].dayLogged && out[k].estimate && out[k].tracking === true), out);
}

console.log(`\nmaster12 C: ${count - gaps} PASS, ${gaps} GAP of ${count}`);
process.exit(gaps ? 1 : 0);
