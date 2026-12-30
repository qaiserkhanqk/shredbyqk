// Twin brief, requirement 08: consent and calories (25 Dec 2026). Closes regression C08 (tests/master12-c-cycle.test.mjs).
//
// The brief's case: age 28, 66 kg, 168 cm, low activity, fat-loss goal; last logged period 10 days ago against 95 days
// ago; permission unasked, declined, granted and withdrawn. On v331/v332 the day's calories read 1,940, then 1,550 on
// the first frame after a restart, then 1,940 again after a refresh, for EVERY member, whatever she had been asked.
//
// What must hold now:
//   • a gap in the log is used for her calories only after (1) her private answer in Cycle that she had no period in
//     that time and (2) the named, versioned permission for exactly that use. The older "use Cycle for my plan" yes
//     names pregnancy, recovery after a birth and breastfeeding only: it does not cover a 95-day interval.
//   • the first number drawn after a cold start is the settled one. No timer. Nothing kept after withdrawal.
//   • nothing unauthorised is flagged, saved, synced or handed to another screen, also with 24 training days in 4 weeks.
//   • a missing log never establishes a missed period; Cycle asks privately. The private doctor's-check line stays.
//
// Drives the REAL modules: js/cycle/ui.js careToday()/careAccess()/hormoneInputs(), js/cycle-care-ui.js today(),
// js/hormones-ui.js statusCardHTML()/getCycleSignals(), js/nutrition.js targets(). Only the encrypted store's adapter
// is replaced, with a synthetic diary held in memory. 1,550 and 1,940 are reproduction values, not recommended targets.
// Run: TZ=Asia/Dubai node tests/tw-consent-calories.test.mjs   (and TZ=Asia/Karachi)
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const uiUrl = new URL('../js/cycle/ui.js', import.meta.url).href;
const mockStore = `
  export const indexedDbKeys = () => ({}), indexedDbStorage = () => ({ userId: async () => 'synthetic' }),
    webLock = () => {}, resetCycleStorage = () => {}, localUserId = () => 'synthetic', migrateLegacyLocalStorage = async () => {},
    openCycleRepo = async () => ({ userId: 'synthetic', refresh: async () => true, read: () => { if (globalThis.__twLocked) throw new Error('locked'); return structuredClone(globalThis.__twDiary); } });`;
registerHooks({ resolve(s, ctx, next) { return ctx.parentURL === uiUrl && s === './store.js' ? { url: 'data:text/javascript,' + encodeURIComponent(mockStore), shortCircuit: true } : next(s, ctx); } });
const flagsOn = { on: true };
const storage = { getItem: k => (k === 'shred_cycle_uid' ? 'synthetic' : k === 'shred_flags_v2' ? JSON.stringify({ cycleTracking: flagsOn.on }) : null), setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
globalThis.document ??= { addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }; // js/hormones-ui.js wires one click listener

const [N, NT, CC, CCUI, M, CF, HM, UI, CS, dates, DC, cycle] = await Promise.all(['nutrition', 'nutrition-targets', 'cycle-care', 'cycle-care-ui', 'cycle/model', 'cycle/flags', 'hormones', 'hormones-ui', 'cycle/status', 'cycle/dates', 'cycle/doctorchecks', 'cycle/ui'].map(f => import(`../js/${f}.js`)));

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 700)}` : ''}`); } };
const now = Date.now(), DAY = 864e5, t = dates.today(new Date(now)), at = new Date(now).toISOString();
const profile = () => ({ sex: 'female', weightKg: 66, heightCm: 168, age: 28, activity: 'low', trainDays: 0, goal: 'lose' });
const MODES = ['unasked', 'declined', 'old-yes', 'answer-only', 'permission-only', 'granted', 'withdrawn'];
function diary(mode, gap) {
  const s = M.blankState('synthetic'); M.giveConsent(s, at);
  M.logPeriodStart(s, dates.addDays(t, -gap), { today: t, at });
  if (mode === 'declined') { M.setPlanPermission(s, false, at); M.setGapUse(s, false, at); }
  if (mode === 'old-yes') M.setPlanPermission(s, true, at); // the older affirmative permission, and nothing else
  if (['answer-only', 'granted', 'withdrawn'].includes(mode)) M.answerGap(s, 'none', { today: t, at });
  if (['permission-only', 'granted', 'withdrawn'].includes(mode)) M.setGapUse(s, true, at);
  return s;
}
/** One phone: app state (the "disk"), wired the way js/app.js wires it. */
function phone(mode, gap, extra = {}) {
  const S = { profile: profile(), food: { log: [] }, sessions: [], runs: [], moodLog: [], readiness: [], ...extra };
  globalThis.__twDiary = diary(mode, gap); globalThis.__twLocked = false; flagsOn.on = true;
  let saves = 0;
  const kcal = () => N.targets(S.profile)?.kcal;
  const wire = () => CCUI.initCycleCare({ S: () => S, cycle: async () => cycle, flags: () => CF.readFlags(storage), dayKey: () => t, changed: () => { saves++; },
    deficit: () => kcal() < N.maintenance(S.profile)?.tdee - 100 });
  /** A cold start: memory is gone; the saved state is not; the app's start-up wiring runs before anything is drawn. */
  const coldStart = () => { NT.setFuelHold(false); CC.clearSnapshot(); wire(); };
  /** js/food.js renderCare(): the Food tab reads the hook, sets the hold, shows the number. */
  const food = () => { NT.setFuelHold(CC.foodHook(S, now)?.holdDeficit === true); return kcal(); };
  return { S, kcal, wire, coldStart, food, saves: () => saves };
}

/* ================= The brief's table: 7 permission states × 2 gaps ================= */
const table = [];
for (const mode of MODES) for (const gap of [10, 95]) {
  NT.setFuelHold(false); CC.clearSnapshot();
  const ph = phone(mode, gap); ph.wire();
  const stateBefore = JSON.stringify(ph.S);
  const visibleGap = (await cycle.careToday())?.noPeriodDays ?? null;
  const card = await CCUI.today(now);
  const before = ph.kcal();
  if (mode === 'withdrawn') { // she withdraws in Cycle; the screen redraws and says so (js/cycle/ui.js render → js/app.js onLifeStage)
    M.setGapUse(globalThis.__twDiary, false, at); CCUI.gapSaid(false, now);
  }
  const afterWithdraw = ph.kcal();
  ph.coldStart();
  const first = ph.kcal(), firstFood = ph.food(); // the first frame: synchronous, before any Cycle read
  await CCUI.today(now);
  const settled = ph.kcal(), settledFood = ph.food();
  await CCUI.today(now);
  const refreshed = ph.kcal();
  const row = { mode, gap, visibleGap, before, afterWithdraw, first, firstFood, settled, settledFood, refreshed, paused: ph.S.profile.fuelPause ?? null, fuelLine: card?.fuel === true };
  table.push(row);
  const authorised = mode === 'granted' && gap === 95, want = authorised ? 1940 : 1550;
  ok(`${mode} / ${gap} days: the gap leaves Cycle only when authorised`, visibleGap === (authorised || (mode === 'withdrawn' && gap === 95) ? 95 : null), row);
  ok(`${mode} / ${gap} days: one number: first frame, settled and refreshed all ${want}`, [row.first, row.firstFood, row.settled, row.settledFood, row.refreshed].every(x => x === want), row);
  ok(`${mode} / ${gap} days: before the restart it was the same number`, (mode === 'withdrawn' && gap === 95 ? row.before === 1940 && row.afterWithdraw === 1550 : row.before === want), row);
  if (authorised) ok('granted / 95: the only thing saved is "calorie cut paused" { v, at }', Object.keys(row.paused).sort().join() === 'at,v' && row.paused.v === NT.FUEL_PAUSE_V && !/\d{4}-\d\d-\d\d|95|period|gap/i.test(JSON.stringify({ ...row.paused, at: 0 })) /* 25 Dec 2026: the time stamp itself is left out of this scan; its digits contained "95" by chance and failed the run in one time zone */ && Number.isFinite(row.paused.at) && JSON.stringify({ ...ph.S, profile: (({ fuelPause, ...r }) => r)(ph.S.profile) }) === stateBefore, row.paused);
  else {
    ok(`${mode} / ${gap} days: nothing is saved, and no doctor line built on the gap is shown`, row.paused === null && JSON.stringify(ph.S) === stateBefore && (mode === 'withdrawn' && gap === 95 ? true : row.fuelLine === false) && CC.foodHook(ph.S, now).holdDeficit === false, row);
  }
}
ok('fixture: the cut is 1,550 and the everyday level 1,940', (() => { NT.setFuelHold(false); const c = N.targets(profile()).kcal; NT.setFuelHold(true); const h = N.targets(profile()).kcal; NT.setFuelHold(false); return c === 1550 && h === 1940; })());
ok('the v331 swap (1,940 → 1,550 → 1,940) is gone for every row', table.every(r => r.first === r.settled && r.settled === r.refreshed), table.filter(r => !(r.first === r.settled && r.settled === r.refreshed)));
ok('positive control: the authorised member does get the pause (the rule was not simply switched off)', table.find(r => r.mode === 'granted' && r.gap === 95).settled === 1940 && table.find(r => r.mode === 'granted' && r.gap === 95).fuelLine === true);

/* ================= Boundaries and corrections ================= */
{ // 89 / 90 days, authorised
  for (const [gap, want] of [[89, 1550], [90, 1940]]) {
    NT.setFuelHold(false); CC.clearSnapshot();
    const ph = phone('unasked', gap); ph.wire();
    try { M.answerGap(globalThis.__twDiary, 'none', { today: t, at }); } catch { /* nothing to answer */ } M.setGapUse(globalThis.__twDiary, true, at);
    await CCUI.today(now);
    ok(`boundary: ${gap} days, answered and permitted → ${want}`, ph.kcal() === want, { kcal: ph.kcal(), gap: (await cycle.careToday())?.noPeriodDays });
  }
}
{ // she logs the period she had: the answer was about the old gap, so the pause ends at once
  NT.setFuelHold(false); CC.clearSnapshot();
  const ph = phone('granted', 95); ph.wire(); await CCUI.today(now);
  const held = ph.kcal();
  M.logPeriodStart(globalThis.__twDiary, dates.addDays(t, -10), { today: t, at });
  ok('her answer lapses when a period is logged', M.gapAnswer(globalThis.__twDiary, t) === null && M.gapUse(globalThis.__twDiary) === 'yes');
  CCUI.gapSaid(false, now); // what the Cycle screen says on its next draw
  ok('a logged period ends the pause at once and removes the record', held === 1940 && ph.kcal() === 1550 && ph.S.profile.fuelPause === undefined && ph.saves() >= 2, { held, now: ph.kcal(), saves: ph.saves() });
  ph.coldStart(); const first = ph.kcal(); await CCUI.today(now);
  ok('…and it stays ended after a restart', first === 1550 && ph.kcal() === 1550);
}
{ // "Yes, I had a period" (not logged yet): no pause
  NT.setFuelHold(false); CC.clearSnapshot();
  const ph = phone('permission-only', 95); ph.wire(); M.answerGap(globalThis.__twDiary, 'had', { today: t, at });
  await CCUI.today(now);
  ok('"Yes, I had a period" never pauses anything', ph.kcal() === 1550 && (await cycle.careToday()).noPeriodDays === null && ph.S.profile.fuelPause === undefined);
}
{ // the store cannot be read just now: that is not a withdrawal
  NT.setFuelHold(false); CC.clearSnapshot();
  const ph = phone('granted', 95); ph.wire(); await CCUI.today(now);
  globalThis.__twLocked = true; ph.coldStart();
  const first = ph.kcal(), firstFood = ph.food(); await CCUI.today(now);
  ok('store unreadable after a restart: the recorded pause stands (1,940), nothing swaps', first === 1940 && firstFood === 1940 && ph.kcal() === 1940 && ph.food() === 1940 && (await cycle.careAccess()) === 'unknown', { first, after: ph.kcal() });
  globalThis.__twLocked = false;
  // Cycle tracking switched off: definite. The pause and its record go.
  flagsOn.on = false; await CCUI.today(now);
  ok('Cycle tracking switched off: the pause and its record are removed', ph.kcal() === 1550 && ph.food() === 1550 && ph.S.profile.fuelPause === undefined && (await cycle.careAccess()) === 'off');
  flagsOn.on = true;
}
{ // her Cycle consent itself withdrawn
  NT.setFuelHold(false); CC.clearSnapshot();
  const ph = phone('granted', 95); ph.wire(); await CCUI.today(now);
  globalThis.__twDiary.consent.core = null;
  await CCUI.today(now);
  ok('Cycle consent withdrawn: the pause and its record are removed', !M.hasConsent(globalThis.__twDiary) && ph.kcal() === 1550 && ph.S.profile.fuelPause === undefined);
}

/* ================= The permission itself ================= */
{
  const s = M.blankState('x'); M.giveConsent(s, at); M.logPeriodStart(s, dates.addDays(t, -95), { today: t, at });
  ok('never asked: "new"', M.gapUse(s) === 'new' && M.gapAnswer(s, t) === null);
  M.setPlanPermission(s, true, at);
  ok('the older plan permission does not grant it', M.planPermission(s) === 'yes' && M.gapUse(s) === 'new');
  M.setGapUse(s, true, at);
  ok('granted: versioned, and logged in her consent record', M.gapUse(s) === 'yes' && s.consent.gapUse.v === M.GAP_USE_V && s.consent.log.at(-1).change === 'gapUse:on');
  s.consent.gapUse.v = M.GAP_USE_V + 1;
  ok('a permission of another version is not this permission: asked again', M.gapUse(s) === 'new');
  s.consent.gapUse.v = M.GAP_USE_V; M.setGapUse(s, false, at);
  ok('withdrawn: "no", logged as withdrawn; the plan permission is untouched', M.gapUse(s) === 'no' && s.consent.log.at(-1).change === 'gapUse:withdrawn' && M.planPermission(s) === 'yes');
  const s2 = M.blankState('x'); M.giveConsent(s2, at); M.setGapUse(s2, false, at);
  ok('declined: "no", logged as declined', M.gapUse(s2) === 'no' && s2.consent.log.at(-1).change === 'gapUse:declined');
  let threw = null; try { M.answerGap(s2, 'none', { today: t, at }); } catch (e) { threw = e.code; }
  ok('no logged period at all: there is no gap to answer about', threw === 'NOT_FOUND', threw);
  threw = null; try { M.answerGap(s, 'maybe', { today: t, at }); } catch (e) { threw = e.code; }
  ok('only "none", "had" or clearing is accepted', threw === 'INVALID_INPUT', threw);
  M.answerGap(s, 'none', { today: t, at }); M.answerGap(s, null, { today: t, at });
  ok('she can clear her answer', M.gapAnswer(s, t) === null && !('gapAnswer' in s));
}

/* ================= After a no: only pregnancy, through every reader (29 Dec 2026; js/cycle/outside.js) ================= */
{ const { READERS } = await import('../js/cycle/outside.js'), args = { cycleTagsFor: [[t]] };
  phone('granted', 10); M.setPlanPermission(globalThis.__twDiary, false, at); M.setLinkUse(globalThis.__twDiary, true, at);
  for (const r of Object.keys(READERS)) { const x = await cycle[r](...(args[r] || [])); ok(`said no: ${r} gives nothing`, r === 'careAccess' ? x === 'off' : r === 'homeSummary' ? x.line === 'Open Cycle' && !x.button : x === null, x); }
  M.setSituation(globalThis.__twDiary, 'pregnant', true, { at });
  for (const r of Object.keys(READERS)) { const x = await cycle[r](...(args[r] || [])); ok(`said no and pregnant: ${r}`, r === 'careAccess' ? x === 'off' : r === 'homeSummary' ? x.line === 'Open Cycle' && !x.button : r === 'hormoneInputs' ? x.status.status === 'pregnant' && !x.starts.length && !x.setup && !x.phase : x === null, x); }
  globalThis.__twDiary = M.blankState('synthetic'); for (const r of Object.keys(READERS).filter(r => !['homeSummary', 'careAccess'].includes(r))) { const x = await cycle[r](...(args[r] || [])); ok(`Cycle not agreed to: ${r} gives nothing`, x === null, x); }
}

/* ================= No flag, save, sync or other use; 24 training days in four weeks ================= */
for (const mode of MODES) {
  NT.setFuelHold(false); CC.clearSnapshot();
  const ph = phone(mode, 95, { hormones: HM.blank(), sessions: Array.from({ length: 24 }, (_, j) => ({ at: now - (j + 1) * DAY })) });
  let saved = 0; UI.initHormones({ S: () => ph.S, persist: () => { saved++; } });
  // 29 Dec 2026 (QK, "Only pregnancy"): after a no nothing goes out, so the card is drawn from the record, as the Cycle page does.
  const got = await cycle.hormoneInputs(); ok(`${mode}: what other pages get`, (got === null) === (mode === 'declined'));
  const inp = got || (await (async () => { const CS = await import('../js/cycle/status.js'), s = globalThis.__twDiary; return { status: CS.statusFor(s, t), starts: s.periods.map(p => p.start), setup: s.setup || null, gapConfirmed: false }; })());
  const html = UI.statusCardHTML(inp.status, { starts: inp.starts, today: t, setup: inp.setup, gapConfirmed: inp.gapConfirmed });
  ok(`${mode}, 24 training days: drawing the card flags nothing and saves nothing`, ph.S.cycleFlag === undefined && saved === 0, { flag: ph.S.cycleFlag, saved });
  const confirmed = ['answer-only', 'granted', 'withdrawn'].includes(mode);
  ok(`${mode}, 24 training days: the private card ${confirmed ? 'reads as before (she confirmed)' : 'says only that nothing was logged'}`, confirmed ? /Your periods have been irregular for 3 months/.test(html) : /No period has been logged for 3 months\. That may only mean one was not logged\./.test(html) && !/have been irregular/.test(html), html.slice(0, 300));
}
{ // a flag saved by an older version is removed, not kept
  const ph = phone('unasked', 95, { hormones: HM.blank(), cycleFlag: { irregular: true, at } });
  let saved = 0; UI.initHormones({ S: () => ph.S, persist: () => { saved++; } });
  const inp = await cycle.hormoneInputs(); UI.statusCardHTML(inp.status, { starts: inp.starts, today: t, setup: inp.setup });
  ok('an irregular-periods flag saved by an older version is deleted', ph.S.cycleFlag === undefined && saved === 1);
}
{ // irregularity worked out from her logs stays on the private screens
  const s = M.blankState('synthetic'); M.giveConsent(s, at);
  for (const d of [-200, -172, -112, -84, -20]) M.logPeriodStart(s, dates.addDays(t, d), { today: t, at }); // one 60-day cycle
  const ph = phone('unasked', 10, { hormones: HM.blank() }); globalThis.__twDiary = s;
  UI.initHormones({ S: () => ph.S, persist: () => {} });
  const inp = await cycle.hormoneInputs(), sig = await UI.getCycleSignals();
  ok('fixture: her logs alone read as irregular on the private screen', inp.status.status === 'irregular' && inp.declared.status === 'natural', { status: inp.status.status, declared: inp.declared?.status });
  ok('…and other screens (food, supplements, Bloods plan, daily brain) are not told', sig.status === 'natural', sig.status);
  M.setPlanPermission(s, true, at); globalThis.__twDiary = s;
  ok('…also with the older plan permission: it does not name this', (await UI.getCycleSignals()).status === 'natural');
  // What she declared herself still counts, as before.
  const d2 = M.blankState('synthetic'); M.giveConsent(d2, at); d2.setup = { regularity: 'irregular', affects: [], at }; M.logPeriodStart(d2, dates.addDays(t, -20), { today: t, at });
  globalThis.__twDiary = d2;
  ok('positive control: "irregular" that she declared at set-up is still read by other screens', (await UI.getCycleSignals()).status === 'irregular');
}
{ // sources: no timer at start; the coach never gets a cycle flag; the question is asked privately
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), sync = readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8'), hui = readFileSync(new URL('../js/hormones-ui.js', import.meta.url), 'utf8');
  ok('start-up: the Cycle read is not behind a timer', !/setTimeout\([^\n]*cycleCareUI\.today\(\)/.test(app) && /\ntry \{ Promise\.resolve\(cycleCareUI\.today\(\)\)/.test(app));
  ok('start-up: the wiring that restores the pause is in initCycleCare, called from js/app.js', /cycleCareUI\.initCycleCare\(\{/.test(app) && /export function initCycleCare\(x\) \{ X = x; try \{ restoreFuelHold\(X\.S\(\)\)/.test(readFileSync(new URL('../js/cycle-care-ui.js', import.meta.url), 'utf8')));
  ok('sync: the coach column for a cycle flag is always null', /cloud\.updateMe\(\{ cycle_flag: null \}\)/.test(sync) && !/cycle_flag: (?!null)/.test(sync));
  ok('no code writes S.cycleFlag any more', !/cycleFlag\s*=[^=]/.test((hui + app + ui).replace(/^\s*\/\/.*$/gm, '')));
  ok('Cycle asks privately whether she had a period, before anything else', /Did you have one in that time\?/.test(ui) && /A day without an entry only means nothing was logged\./.test(ui) && /data-act="gapNone"/.test(ui) && /data-act="gapHad"/.test(ui));
  ok('the permission names its one use, and what a coach sees', /Should your calorie target take this into account\?/.test(ui) && /Only that yes or no is used for this\. Your coach sees your target, not the reason\./.test(ui));
  ok('the first frame needs no number placeholder and no delay: nothing in the new code waits on a timer', !/setTimeout|setInterval/.test(readFileSync(new URL('../js/cycle-care-ui.js', import.meta.url), 'utf8')));
}
{ // confidential support stays, whatever she was asked
  for (const mode of ['unasked', 'declined', 'old-yes']) {
    const s = diary(mode, 95);
    const dc = DC.doctorCard(s, t);
    ok(`${mode}: Cycle's own private doctor's-check line for the gap is still there`, !!dc?.checks.some(c => c.id === 'noPeriod' && /No period has been logged for 95 days/.test(c.seen) && /If you have had a period since, log it/.test(c.seen)), dc?.checks);
  }
  const s = diary('unasked', 20); M.logDay(s, t, { flow: 'heavy', flowImpact: 'yes' }, { today: t, at });
  globalThis.__twDiary = s; const c = await cycle.careToday();
  ok('heavy bleeding logged today still reaches Training\'s care card, in memory only', c.day.flow === 'heavy' && c.day.flowImpact === 'yes' && c.noPeriodDays === null);
}
console.log(fails ? `tw-consent-calories: ${fails} of ${n} FAILED` : `tw-consent-calories: all ${n} pass`);
process.exit(fails ? 1 : 0);
