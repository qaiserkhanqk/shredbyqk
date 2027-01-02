// Cycle tracking screen. Talks only to the encrypted repository. Cycle content is never passed to the coach
// voice (which may use a remote TTS endpoint), the main app store, the session recorder or the error log.
import { mustStay, flagText } from './settings-text.js';
import { dial, dialHTML, span } from './dial.js'; // the simple page's one picture (1 Jan 2027)
import { plain, logPage, askWhenNeeded } from './plain.js';
import { simple } from '../steps.js';
import { testOpen } from '../ux-fold.js';
import * as HMUI from '../hormones-ui.js'; // test-strip marks and the likely window inside this page's history (no second calendar)
import * as M from './model.js';
import * as CS from './status.js'; // "Your cycle" answers → what this page shows (js/cycle/status-rules.js)
import { setupHTML, nextSetup, takePending, statedHTML, STATED_SPANS } from './setup-ui.js';
import { setStatedTiming, clearStatedTiming, statedTiming } from './stated.js';
import { estimateNext, typicalPeriodLength, DISCLAIMER } from './predict.js';
import { findPatterns, patternStatus, evidenceText, insightForToday, forecastCheckins } from './patterns.js';
import { phaseInfo } from './phase.js';
import { kindLabel, addReminder, updateReminder, deleteReminder, nextFire, dueNow, markDelivered, notificationContent, schedule as reminderSchedule } from './reminders.js';
import { syncChannel, cyclePlan, lockText } from '../localnotify.js';
import { MockWearable, SwlDs07Adapter, HumeBandAdapter, normalise, summariseNights, mergeNights, nightTable, METRICS } from './wearables.js';
import { retrospectiveShift } from './tempshift.js';
import { HealthAdapter, canReadHealth, cycleTempNights, storeName as healthStoreName } from '../health.js';
import { openCycleRepo, indexedDbKeys, indexedDbStorage, migrateLegacyLocalStorage, webLock, resetCycleStorage, localUserId } from './store.js';
import { today as localToday, localMinutes, addDays, diffDays, human, deviceTimeZone } from './dates.js';
import { readFlags, setFlag, FLAG_DEFS, forPerson, researchState, RESEARCH_FLAGS } from './flags.js';
import { previewScenario } from '../ownerpreview.js';
import { clinicianSummary, SUMMARY_MONTHS, reportPage, reportText, reportPDF } from './summary.js';
import { learningStage } from './learning.js';
import { companionToday, answerCheckIn, dismissCompanion, setCompanionName, companionName } from './companion.js';
import { adjustedEstimate, cardLines } from './adjust.js';
import { periodCheckIn, answerPeriodCheckIn, missedLogQuestion, answerMissedLog, gapReview, confirmGap, dismissGapReview, answerNotYet, answerSpotting } from './checkins.js';
import * as PG from './pregnancy.js';
import { premenstrualPatterns, premenstrualNow, saveQuickLog, dismissPremenstrual, SOURCES as PM_SOURCES } from './premenstrual.js';
import { askLevel, setAskLevel, ASK_LEVELS } from './asks.js';
import { skinCycleTags } from './skintags.js';
import { ZARA_WELCOME } from '../onboarding.js';
import { midlifeObservations, SOURCES as MIDLIFE_SOURCES, INTRO as MIDLIFE_INTRO } from './midlife.js';
import * as SS from './symptom-score.js'; // the monthly symptom check (27 Dec 2026): our own list, never a daily question
import { scoreCardHTML } from './symptom-score-ui.js';
import { doctorCard, doctorChecks, hideDoctorChecks, overdueNextStep, TITLE as DOCTOR_TITLE, SOURCES as DOCTOR_SOURCES } from './doctorchecks.js';
import { comfortSuggestions, pendingComfortQuestions, logComfortTry, logCareTry, tryable, answerComfort, deleteComfort, ANSWERS, REVIEW_STATUS } from './comfort.js';
import { energyToday, markEnergyChoice, clearEnergyChoice, lighterToday, LIGHTER_KEY } from './energy.js';
import { phaseTraining } from './phase-training.js'; // the Low and High guide on the phase strip (1 Jan 2027)
import { todayBlock, homeButton, CAVEAT, openNow } from './todayblock.js';
import { IMPACT_QUESTION, IMPACT_ANCHORS, logImpact, deleteImpact, impactOn, impactProminence } from './impact.js';
// 22 Dec 2026 (docs/roadmap/cycle.md): month calendar, her figures at a glance, plan-ahead windows, restore from her own export.
import { fertileDays, partToday } from './fertile.js';
import { heartWeeks } from './pregnancy-heart.js'; // OFF until a clinician signs it
import { byPhase, usualNow } from './byphase.js'; // her nights by phase: read while drawing, never stored here (1 Jan 2027)
import { share, outsideLevel, safetySaid, safetyOnly, stageAfterNo } from './outside.js'; // the one rule for what other pages may read (29 Dec 2026)
import { foodHold } from './foodhold.js'; // hungry days: her food waits at the everyday level (29 Dec 2026)
import { numbersHTML, fertileLineHTML, phasesHTML, byPhaseHTML, pregnancyHeartHTML, learnHTML, stripHTML, calendarHTML, cyclesHTML, glanceHTML, gridHTML, tickBounds, insightBlockHTML, restoreHTML, restoreConfirmText } from './overview-ui.js';
import { newDraft, toggleTick, planTicks, applyTicks, planKey } from './ticks.js'; // "Edit period dates" on the calendar (29 Dec 2026)
import { likelyFour } from './likely.js';
import { tilesFor, askFor, switchStage } from './stage-tiles.js';
import { cycleInsight, noPeriodState, quietToday } from './insight.js'; // her own history, and a quiet line when no period is expected (23 Dec 2026)
import { aheadWindows } from './ahead.js';
import { shiftMonth, monthOf, monthBounds } from './calendar.js';
import { parseExport, applyRestore, restoreText, LIMITS as RESTORE_LIMITS } from './restore.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MSG = {
  NO_CONSENT: 'Please agree to the terms first.', CATEGORY_OFF: 'Turn this category on in settings first.', FUTURE_DATE: 'That date is in the future.',
  END_BEFORE_START: 'The end can\'t be before the start.', OVERLAP: 'That overlaps a period you already logged. Edit that one instead.', INVALID_DATE: 'Choose a valid date.',
  NOT_VERIFIED: 'This device isn\'t available: its integration is not verified.', CRYPTO_UNAVAILABLE: 'This browser can\'t encrypt data, so cycle tracking is unavailable here.',
  DECRYPT_FAILED: 'Your saved cycle data could not be opened on this device.', CORRUPT: 'Your saved cycle data is damaged.',
  CONFLICT: 'Another tab kept saving at the same moment, so this change was not saved. Please try again.', STORAGE_NOT_ATOMIC: 'This browser can\'t store cycle data safely.',
  LH_OFF: 'Turn on ovulation test logging in settings first.', LMP_BEFORE_LOGGED_PERIOD: 'You logged a period after that date. Check the first day of your last period, or correct your history first.', OUT_OF_RANGE: 'That date doesn\'t look right. Check it and try again.', INVALID_INPUT: 'Please fill in one of the dates.',
  INVALID_FILE: 'That is not a Shred cycle export file. Nothing was changed.', FILE_TOO_BIG: 'That file is too big to be a cycle export. Nothing was changed.', WRONG_VERSION: 'That export was made by a different version of Shred and can\'t be read here. Nothing was changed.', NOT_EMPTY: 'Restore is only possible while this tracker is empty. Nothing was changed.',
  TICKS_CHANGED: 'Your dates changed in another tab. Please check the ticks and save again.',
  STALE_SESSION: 'Your cycle data was changed or deleted in another tab. The screen has been refreshed; nothing was saved.', KEYSTORE_UNAVAILABLE: 'Secure storage is blocked in this browser (private mode?).',
};
let repo = null, root = null, onLifeStage = null, toast = () => {}, openErr = null, notified = new Set(), timer = null;
let ssDraft = null, midlifeWho = null; // taps of the symptom check not saved yet; { adult, age, stage } asked from the app at each draw
let summaryMonths = null; // the doctor summary is shown only after the person asks; it is rebuilt on each render and never stored
let calMonth = null, calPick = null, glanceMonths = 6, gridKey = null; // calendar month and day she is looking at, and the at-a-glance span: view state only, never stored
// 29 Dec 2026, view state too: her unsaved ticks (js/cycle/ticks.js) and the question about them, the open "Log period" row, and a life-stage tile waiting for Yes or No.
let page = null; // the report on screen (summary.js reportPage): sharing, printing and saving use these same lines, never a new reading
let ticks = null, tickAsk = null, ticksSaving = false, logOpen = false, stageAsk = null;
const resetView = () => { endPrint(); delAsk = null; ssDraft = page = null; summaryMonths = calMonth = calPick = gridKey = ticks = tickAsk = stageAsk = null; logOpen = false; }; // another person, or an empty record: nothing of the last view stays
const flags = () => readFlags();
/** "Has your period started?" for this screen. With "Hide estimates" on it is not asked inside the range (asking would give
 *  the range away; the Today button is there to log a start). Once a period is late it is asked as before. */
const checkIn = (s, t) => { const c = periodCheckIn(s, t); return c && M.estimatesHidden(s) && !c.late ? null : c; };
let bodyNow = null; // app hook: { health: nights from Apple Health, held: an illness, injury, pain or doctor check is open }. It is given nothing
let onSaved = null; // app hook: something was saved in Cycle (29 Dec 2026). It carries no data: each page reads what she allowed
let onTracking = null; // app hook: tracking was switched on by her consent here
const now = () => ({ today: localToday(), nowMin: localMinutes(Date.now(), deviceTimeZone()) });

export async function initCycle(opts) {
  root = opts.root; toast = opts.toast; onLifeStage = opts.onLifeStage || null; onTracking = opts.onTracking || null; onSaved = opts.onSaved || null; midlifeWho = opts.midlifeWho || null; bodyNow = opts.body || null;
  root.addEventListener('click', onClick); root.addEventListener('change', onChange);
  // Never swap the page under her finger: a redraw between press and release means the browser fires no click, so
  // her tap was silently lost (found investigating the intermittent Firefox two-tab failures, 2026-11-27). A redraw
  // asked for by another tab waits until the press ends, then runs after the click has been handled.
  root.addEventListener('pointerdown', () => { pressing = true; clearTimeout(pressTimer); pressTimer = setTimeout(release, 5000); }, true);
  for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, release, true);
  // Another tab saved or deleted: re-read instead of overwriting. IndexedDB writes don't fire 'storage' events,
  // so tabs tell each other through a BroadcastChannel; 'storage' still covers a cleared localStorage.
  if (typeof BroadcastChannel !== 'undefined') { channel = new BroadcastChannel('shred-cycle'); channel.onmessage = () => fromOtherTab(); }
  window.addEventListener('storage', e => {
    if (e.key !== null && !/^shred_cycle_/.test(e.key)) return; // null = storage cleared
    if (e.key === null || e.key === 'shred_cycle_uid') reopen();
    fromOtherTab();
  });
}
let pressing = false, pendingRedraw = false, pressTimer = null;
function fromOtherTab() { if (pressing) { pendingRedraw = true; return; } if (root.closest('.screen.on')) renderCycle(); }
function release() {
  clearTimeout(pressTimer);
  if (!pressing) return;
  pressing = false;
  if (pendingRedraw) { pendingRedraw = false; setTimeout(fromOtherTab, 0); } // after this tap's click has run
}
let channel = null;
// Scenario viewer (js/scenarios.js): a simulated person's cycle lives in its own encrypted store, never in the real one.
// Owner preview (js/ownerpreview.js): the persona's demo cycle, in the same separate store a scenario uses.
const SCEN = previewScenario() || (() => { try { return JSON.parse(localStorage.getItem('shred_scenario') || 'null'); } catch { return null; } })();
const SCEN_DB = 'shred_cycle_keys_scenario';
const storage = SCEN ? indexedDbStorage(SCEN_DB) : indexedDbStorage(), keys = SCEN ? indexedDbKeys(SCEN_DB) : indexedDbKeys();
const uidNow = () => (SCEN ? 'scenario' : localStorage.getItem('shred_cycle_uid'));
/** The device's user ID, created atomically in IndexedDB (an existing localStorage ID is kept), mirrored to localStorage. */
async function deviceUserId() {
  if (SCEN) return storage.userId('scenario'); // leaves the real ID in localStorage alone
  const id = await storage.userId(localStorage.getItem('shred_cycle_uid') || undefined);
  if (localStorage.getItem('shred_cycle_uid') !== id) localStorage.setItem('shred_cycle_uid', id);
  return id;
}
const repoOpts = async () => { const userId = await deviceUserId(); return { storage, keys, userId, lock: webLock(`shred-cycle-${userId}`), notify: () => { channel?.postMessage('changed'); try { onSaved?.(); } catch { /* a page that cannot redraw never fails her save */ } } }; };
async function reopen() { repo = null; openErr = null; resetView(); }
async function ensureRepo() {
  if (repo && repo.userId !== uidNow()) { repo = null; resetView(); } // user switched elsewhere
  if (repo || openErr) return;
  try {
    const o = await repoOpts();
    if (!SCEN) await migrateLegacyLocalStorage({ storage, userId: o.userId }); // records from earlier prototype versions
    repo = await openCycleRepo(o);
    // Scenario: replace the scenario store's contents with this person's cycle, once per person and week.
    const mark = SCEN && `${SCEN.id}:${SCEN.week}`;
    if (SCEN && localStorage.getItem('shred_scenario_cycle') !== mark) {
      await repo.update(d => { const owner = d.owner; for (const k of Object.keys(d)) if (k !== 'owner') delete d[k]; Object.assign(d, M.blankState(owner), structuredClone(SCEN.cycle || {})); d.owner = owner; });
      localStorage.setItem('shred_scenario_cycle', mark);
    }
  } catch (e) { openErr = e.code || 'UNKNOWN'; }
}
/** done runs only after the change is really saved, before the redraw. */
async function act(fn, ok, done) {
  try { await repo.update(s => fn(s, now().today)); if (ok) toast(ok); done?.(); }
  catch (e) {
    toast(MSG[e.code] || 'That didn\'t work. Nothing was changed.'); // codes only: no data in messages
    if (e.code === 'STALE_SESSION') { await reopen(); return renderCycle(); }
  }
  render();
}

/** Every read by another page goes through here, and so through js/cycle/outside.js share(). Null when tracking is off,
 *  the store cannot be opened, or she has not allowed it. */
async function forOutside(name, how) {
  if (!flags().cycleTracking) return null;
  await ensureRepo(); if (!repo) return null;
  try { return share(name, repo.read(), how); } catch { return null; }
}

/* ---------- Energy days on the Training screen (js/cycle/energy.js, flag energyTraining) ----------
   Training gets only today's card text and her choice. No cycle data enters the main app store or the coach voice:
   the lighter-day choice is a date in its own localStorage key, read by app.js todayAdjust(). */
export async function energyCard() {
  return flags().energyTraining ? forOutside('energyCard', { full: s => energyToday(s, now().today) }) : null;
}
/** action: 'lighter' | 'rest' | 'keep' | 'undo' | 'energy' (value: 'low'|'usual'|'high'). Returns true when saved. */
export async function energyAnswer(action, value) {
  await ensureRepo(); if (!repo) return false;
  const t = now().today;
  try {
    if (action === 'undo') { // the lighter day she chose, taken back (1 Jan 2027)
      await repo.update(s => { clearEnergyChoice(s, t); });
      try { localStorage.removeItem(LIGHTER_KEY); if (localStorage.getItem('shred_cycle_offer_done') === t) localStorage.removeItem('shred_cycle_offer_done'); } catch { /* blocked storage: there was no lighter day */ }
    } else if (action === 'energy') await repo.update(s => { M.logDay(s, t, { energy: value }, { today: t }); });
    else {
      await repo.update(s => { markEnergyChoice(s, t, action); });
      try { action === 'lighter' ? localStorage.setItem(LIGHTER_KEY, t) : localStorage.removeItem(LIGHTER_KEY); } catch { /* blocked storage: no lighter day */ }
      if (action === 'rest') { try { const k = 'shred_rest_ok', l = JSON.parse(localStorage.getItem(k) || '[]').filter(d => d !== t).slice(-60); l.push(t); localStorage.setItem(k, JSON.stringify(l)); } catch { /* the count simply treats today as any rest day */ } } // a chosen rest day never ends "days on plan" (js/reward-loop.js REST_OK_KEY): a date, no reason
      try { localStorage.setItem('shred_cycle_offer_done', t); } catch { /* the brain's cramps card simply stays */ } // one offer a day (js/cycle-care.js DONE_KEY)
    }
    return true;
  } catch { return false; }
}
export { lighterToday }; // moved to energy.js; kept here for older callers

/* ---------- Cycle care (js/cycle-care.js, 23 Dec 2026) ----------
   Training's one card for a hard day. Like the energy card, the app gets only what the card needs for TODAY, in
   memory: today's own entry, the last 5 weeks' flow and energy marks (for the blood-count prompt), whether the doctor
   card has anything open, and how long since a period when that check applies. Nothing is copied into the app store. */
/** For js/cycle-care-ui.js when careToday() gave nothing: 'off' (tracking off, or she has not agreed or has withdrawn:
 *  a definite no), 'on', or 'unknown' (the store could not be read just now, which is not a withdrawal). */
export async function careAccess() {
  if (!flags().cycleTracking) return 'off';
  try { await ensureRepo(); if (!repo) return 'unknown'; return share('careAccess', repo.read(), { full: () => 'on' }) || 'off'; } catch { return 'unknown'; }
}
export async function careToday({ hungry = [] } = {}) {
  const f = flags();
  return forOutside('careToday', { full: s => {
    const { today } = now(), d = s.days?.[today] || {};
    const pick = (o, ks) => Object.fromEntries(ks.filter(k => o[k] != null).map(k => [k, o[k]]));
    const from = addDays(today, -35);
    const recent = Object.fromEntries(Object.entries(s.days || {}).filter(([k]) => k > from && k <= today).map(([k, v]) => [k, pick(v, ['flow', 'energy'])]));
    const dc = (() => { try { return doctorChecks(s, today); } catch { return null; } })();
    const lastStart = (s.periods || []).map(p => p.start).filter(x => x && x <= today).sort().at(-1) || null;
    // 25 Dec 2026 (Twin brief 08): the gap leaves Cycle only when BOTH hold: she answered here, privately, that she had
    // no period in that time (a missing log never establishes a missed one), and she gave the named permission to use
    // it for her calorie target (M.setGapUse). The older "use Cycle for my plan" yes does not cover it. Before this
    // the 95-day figure went out for every member whatever she had been asked.
    const gapOk = M.gapUse(s) === 'yes' && M.gapAnswer(s, today) === 'none';
    const noPeriod = gapOk && dc?.applicable && dc.checks.some(c => c.id === 'noPeriod') && lastStart ? diffDays(lastStart, today) : null;
    // Hungry days (foodhold.js), only with her named permission. A date on its own never changes her food.
    const link = M.linkUse(s) === 'yes' && whoNow().adult === true, st = CS.statusFor(s, today), est = link && ['natural', 'thyroid', 'pmos', 'irregular', 'perimenopause'].includes(st.status) && !st.paused ? estimateNext(s, today) : null;
    return { today, link, hold: link ? foodHold(s, today, { est, paused: !!st.paused, also: hungry }) : null, gapUse: gapOk, day: pick(d, ['flow', 'flowImpact', 'pain', 'painImpact', 'energy', 'mood', 'cravings', 'appetite']),
      energy: f.energyTraining ? (() => { try { return energyToday(s, today); } catch { return null; } })() : null,
      done: !!s.energyDays?.done?.[today], situation: { pregnant: !!(s.situation?.pregnant || s.pregnancy), postpartum: !!(s.situation?.postpartum || s.postpartum) },
      recent, doctorChecks: (() => { try { return doctorCard(s, today)?.checks.length || 0; } catch { return 0; } })(), noPeriodDays: noPeriod,
      // "What helped" (js/cycle/insight.js): which ideas she may mark as tried, which she marked today, and any
      // "Did it help?" still open. Ids, a date and a label only; her answers never leave the Cycle store.
      tryable: tryable(s), tried: (s.comfort?.tries || []).filter(x => x.date === today).map(x => x.option),
      pending: (() => { try { return pendingComfortQuestions(s, today).map(x => ({ id: x.id, label: x.label, date: x.date, today: x.date === today })); } catch { return []; } })() };
  } });
}

/* ---------- Pregnancy week for Training (build 2, 23 Dec 2026) ----------
   Training's condition guards did not know the week. This gives it today's week and trimester, in memory only, and only
   when she has turned pregnancy mode on and given a due date here. Nothing is copied into the app store. */
export async function pregnancyWeekToday() {
  return forOutside('pregnancyWeekToday', { full: s => { const p = PG.pregnancyToday(s, now().today); return p ? { week: p.week, trimester: p.trimester } : null; } });
}
/** Training's card: she tapped "I tried this" on one idea. Saved in the encrypted Cycle store only. True when saved. */
export async function helpTry(option) {
  await ensureRepo(); if (!repo) return false;
  const t = now().today;
  try { await repo.update(s => { logCareTry(s, t, option, { today: t }); }); return true; } catch { return false; }
}
/** Training's card: her answer to "Did it help?" (yes / a_little / no). True when saved. */
export async function helpAnswer(id, ans) {
  await ensureRepo(); if (!repo) return false;
  try { await repo.update(s => { answerComfort(s, id, ans); }); return true; } catch { return false; }
}

/* ---------- Home's Cycle card (QK, 13 Dec 2026) ----------
   The same "Today" line as the Cycle screen (js/cycle/todayblock.js) and its one button. Only that text and her own tap
   cross into the app; the record stays encrypted here. */
export async function homeSummary() {
  const closed = { line: 'Open Cycle', button: null };
  const out = await forOutside('homeSummary', { off: () => ({ line: 'Finish setting up Cycle', button: null }), safety: () => closed, full: s => {
    const { today } = now(), est = estimateNext(s, today);
    // No period expected (js/cycle/insight.js): Home shows the same kind line as the Cycle screen (23 Dec 2026). A period
    // left without an end date months ago is not counted as "day 401 of your period" then; it stays in her history.
    const np = (() => { try { return noPeriodState(s, today); } catch { return null; } })();
    const open = np ? null : openNow(s, today, diffDays);
    const b = todayBlock({ est, today, human, hide: M.estimatesHidden(s), openPeriod: open ? { start: open.start, day: diffDays(open.start, today) + 1 } : null, startedToday: !!open && open.start === today,
      asking: !!checkIn(s, today) || M.pendingPrompts(s, today).length > 0, pregnancy: !!s.situation?.pregnant });
    const q = quietToday(b, np, { estStatus: est.status, openPeriod: !!open });
    // short: the same facts for Home's row (1 Jan 2027): the day, and the next period when the line above gives it.
    const next = !open && !est.overdue && /Next period expected/.test(q?.line || ''), count = !np && !s.situation?.pregnant && est.cycleDay && !/paused/.test(q?.line || '');
    const short = count ? { day: est.cycleDay, length: next ? Math.round(est.median) || null : null, text: open ? 'Period' : est.overdue ? 'Later than usual' : next ? `Next period ${span([est.rangeStart, est.rangeEnd || est.rangeStart])}` : 'Open' } : null;
    return q ? { line: q.line, sub: q.sub || '', button: homeButton(q.button, est.cycleDay), short } : closed;
  } });
  return out || (repo && outsideLevel(repo.read()) === 'safety' ? closed : null); // after a no Home always shows the same words
}
/** Home's button: only today's start or end, on her tap. Returns true when saved. */
export async function homeAct(a) {
  await ensureRepo(); if (!repo) return false;
  const t = now().today;
  try {
    if (a === 'logStartToday') await repo.update(s => M.logPeriodStart(s, t, { today: t }));
    else if (a === 'logEndToday') await repo.update(s => { const p = [...s.periods].reverse().find(x => x.start <= t && !x.end); if (!p) throw new M.CycleError('NOT_FOUND'); M.logPeriodEnd(s, p.id, t, { today: t }); });
    else return false;
    toast(a === 'logStartToday' ? 'Period start saved' : 'Period end saved'); return true;
  } catch (e) { toast(MSG[e.code] || 'That didn\'t work. Nothing was changed.'); return false; }
}
/* ---------- The one morning flow (js/morning-flow-ui.js, 23 Dec 2026) ----------
   On a day inside a period she logged and has not ended, the morning sheet may ask today's flow and pain once. It gets
   only today's two answers and the option lists; it saves through logDay, the same day entry as the Log card.
   [J] A period left open for more than OPEN_DAYS days is treated as "forgot to end it": the flow asks nothing. */
const MORNING_OPEN_DAYS = 10;
export async function morningInfo() {
  return forOutside('morningInfo', { full: s => {
    if (s.situation?.pregnant) return null;
    const { today } = now(), open = openNow(s, today, diffDays);
    if (!open || diffDays(open.start, today) >= MORNING_OPEN_DAYS) return null;
    const d = s.days?.[today] || {}, painOn = M.categoryOn(s, 'pain');
    return { flow: d.flow || null, pain: painOn ? d.pain || null : null, painOn, flowOptions: Object.entries(M.FLOW), painOptions: M.CATEGORIES.pain.options };
  } });
}
/** fields: { flow } or { pain }; a value of null clears it. Returns true when saved. */
export async function morningLog(fields) {
  await ensureRepo(); if (!repo) return false;
  const t = now().today, f = {};
  for (const k of ['flow', 'pain']) if (k in (fields || {})) f[k] = fields[k] || null;
  if (!Object.keys(f).length) return false;
  try { await repo.update(s => { M.logDay(s, t, f, { today: t }); }); return true; }
  catch (e) { toast(MSG[e.code] || 'That didn\'t work. Nothing was changed.'); return false; }
}
/** For the skin check's patterns: cycle labels for these dates ('period' | 'premenstrual' | 'other'), or null when
 *  cycle tracking is off, she has not consented, or the store can't be opened. Labels only; nothing is stored. */
export async function cycleTagsFor(keys) {
  try { return await forOutside('cycleTagsFor', { full: s => skinCycleTags(s, keys) }); } catch { return null; }
}

/* ---------- Hair patterns (js/hair.js) ----------
   Hair gets only the start dates of the periods she logged, to place each weekly comb count on a cycle day. Only when
   cycle tracking is on and she has consented here; not in pregnancy or after a birth. The hair screen uses them while
   drawing and never stores them. Returns null when not allowed. */
/** For the Hormones section (js/hormones-ui.js): period starts, LH results logged here, and her symptom and training
 *  logs, only with consent and never in pregnancy or postpartum mode. */
export async function hormoneInputs() {
  return forOutside('hormoneInputs', { safety: s => safetyOnly(s, localToday()), full: s => {
    const starts = (s.periods || []).map(p => p.start).filter(Boolean).sort(), status = CS.statusFor(s, localToday()); // statusFor: periods from before a birth never count as "back" (23 Dec 2026)
    const ph = (() => { try { const x = phaseInfo(s, localToday()); return { status: x.status, label: x.label }; } catch { return null; } })(); // the existing, cautious phase rules (js/cycle/phase.js)
    // 25 Dec 2026 (Twin brief 08): `status` may say "irregular" from her LOGS (a long or uneven gap). That stays on the
    // private screens. `declared` is the same rule fed only what she herself said at set-up or ticked as a situation:
    // it is what other screens (food, supplements, the Bloods plan, the daily brain) may read. No permission she has
    // given names a log-derived irregularity, so none carries it out.
    const declared = (() => { try { return CS.statusOf(s.setup, { starts: [], today: localToday(), situation: s.situation || {} }); } catch { return null; } })();
    if (['pregnant', 'postpartum'].some(k => s.situation?.[k])) return { starts: [], lh: {}, symptoms: {}, training: {}, status, declared, setup: s.setup || null, phase: null };
    const days = Object.entries(s.days || {}), on = (k, test) => Object.fromEntries(days.filter(([, d]) => d[k] != null && test(d[k])).map(([k2]) => [k2, true]));
    return { starts: (s.periods || []).map(p => p.start).filter(Boolean).sort(),
      lh: lhOn(s) ? Object.fromEntries(days.filter(([, d]) => d.lh).map(([k, d]) => [k, d.lh])) : {},
      symptoms: { pain: on('pain', v => ['moderate', 'severe'].includes(v)), mood: on('mood', v => ['low', 'anxious', 'irritable'].includes(v)), cravings: on('cravings', v => v === 'strong') },
      training: Object.fromEntries(days.filter(([, d]) => d.training).map(([k, d]) => [k, { easier: 1, usual: 0, harder: -1 }[d.training] ?? 0])), status, declared, gapConfirmed: M.gapAnswer(s, localToday()) === 'none', setup: s.setup || null, phase: status.show.phaseCards ? ph : null,
      nextStart: M.estimatesHidden(s) ? null : (() => { try { const e = estimateNext(s, localToday()); return e.singleDate || e.rangeStart || null; } catch { return null; } })() }; // same estimate the cycle page shows
  } });
}
/** PMOS and thyroid as she ticked them, whatever else she ticked (js/health-profile.js setCycleConditions). */
export async function conditionsSaid() {
  return forOutside('conditionsSaid', { full: s => { const a = new Set(s.setup?.affects || []); return [a.has('pmos') || a.has('pcos') ? 'pmos' : null, a.has('thyroid') ? 'thyroid' : null].filter(Boolean); } });
}
export async function periodStartsForHair() {
  return forOutside('periodStartsForHair', { full: s => (['pregnant', 'postpartum'].some(k => s.situation?.[k]) ? null : (s.periods || []).map(p => p.start).filter(Boolean).sort()) });
}

// Private tools › Cycle (complete brief, stage 7): opening it shows the consent screen even before tracking is on.
// Nothing is saved until she agrees there; agreeing is what switches tracking on.
let exploring = false;
export function exploreCycle() { exploring = true; }
export async function renderCycle() {
  if (!root) return;
  // Tracking off (ux audit 18 Dec 2026): who may use Cycle is decided in js/app.js drawMeCycle (an adult woman who has
  // not hidden it), which shows Me's "Private tools: Cycle" button. She gets the same way in here: one button to this
  // screen's own consent step, where nothing is saved until she agrees. Anyone else is no longer told to "turn it on
  // in Profile", where the switch is hidden (men) or locked (under 18).
  if (!flags().cycleTracking && !exploring) {
    const may = document.getElementById('meCycle') && !document.getElementById('meCycle').hidden;
    root.innerHTML = may ? '<div class="stack"><p class="muted small" style="margin:0">Period tracking is off. Nothing about your cycle is saved.</p><button type="button" class="ghost" data-cyexplore>See how it works, then choose</button></div>'
      : '<p class="muted small">Period tracking is off.</p>';
    return;
  }
  await ensureRepo();
  if (repo && !(await repo.refresh().catch(e => { openErr = e.code || 'UNKNOWN'; repo = null; return true; }))) { await reopen(); await ensureRepo(); }
  if (openErr) {
    const canReset = ['DECRYPT_FAILED', 'CORRUPT'].includes(openErr);
    root.innerHTML = `<div class="card stack" id="cyUnavailable"><b>Cycle tracking is unavailable</b><p class="muted small">${esc(MSG[openErr] || 'Secure storage could not be opened.')}</p>
      ${canReset ? '<p class="muted small">You can reset cycle tracking on this device. This deletes the unreadable data and its key; it can\'t be recovered.</p><button class="stop" type="button" data-act="resetStorage">Reset cycle data on this device</button>' : ''}</div>`;
    return;
  }
  // The re-read above may have finished while her finger is down (it started just before the press): wait for it.
  if (pressing) { pendingRedraw = true; return; }
  render();
  clearInterval(timer); timer = setInterval(() => { if (root.closest('.screen.on')) notifyDue(); }, 60e3);
}

let drawnFor = null, toldLevel = null; // whose page is on screen; what other pages were last allowed (js/cycle/outside.js)
function render() {
  const s = repo.read(), { today, nowMin } = now(), f = forPerson(flags(), s), level = outsideLevel(s);
  if (toldLevel !== null && toldLevel !== level) try { globalThis.dispatchEvent?.(new Event('cycle:access')); } catch { /* pages read again on their next visit */ } // no data in it: a page holding an earlier answer forgets it
  toldLevel = level; // research features need her own research permission (21 Dec 2026)
  try { syncCycleNative(s); } catch (e) { console.warn('cycle reminders', e); }
  if (!M.hasConsent(s)) { try { onLifeStage?.({ linkOnly: true, link: false }); onLifeStage?.({ deleted: true, old: true }); } catch { /* nothing to withdraw */ } resetView(); root.innerHTML = keptHTML() + consentHTML(f); return; }
  // Answers from sign-up wait (unencrypted, on this phone only) until she has agreed here; then they move into the encrypted store.
  const pending = takePending((() => { try { return localUserId(); } catch { return null; } })());
  if (pending) { act(st => CS.applySetup(st, { ...(st.setup || {}), ...pending }, M.setSituation)); return; }
  const open = [...root.querySelectorAll('details[id][open]')].map(d => d.id); // keep sections the user opened
  const unsaved = drawnFor === repo.userId ? unsavedInputs() : {}; drawnFor = repo.userId; // another person's typing is never carried over; a redraw (e.g. another tab saved) must never change what the person typed
  let est = estimateNext(s, today);
  let cst = CS.statusFor(s, today); // statusFor: periods from before a birth never count as "back" (23 Dec 2026)
  const np = (() => { try { return noPeriodState(s, today); } catch { return null; } })(); // no period expected: a quiet line, no "log your first period"
  // Breastfeeding ticked here holds the calorie cut in Food (js/lifestage.js): only that yes/no goes out, no cycle data.
  // stage: pregnant / breastfeeding / recent birth as separate answers (js/lifestage.js setLifeStage), so pregnancy said
  // here holds the cut and blocks products on every screen too (13 Dec 2026 review, recovery.md R2). Yes/no only.
  // 23 Dec 2026 (QK female brief; reproduced defect, docs/founder/2026-12-23-female/repro-before.txt): only the set-up
  // chips were passed on, so "Start pregnancy mode" with a due date, or "Start postpartum mode" with a birth date,
  // changed Cycle and nothing else. Now, WITH her plan permission (M.planPermission 'yes'), what goes out is the same
  // yes/no whichever way she said it: a chip, a direct date or a situation tick. Still never a date or a log.
  //   'yes' → chips and situations;  'no' → only pregnant, breastfeeding, after a birth (QK, 29 Dec 2026; js/cycle/outside.js); the rest is withdrawn;
  //   'new' (never asked) → the same three answers (29 Dec 2026). Before, only the set-up chips went out, so "Start
  //   pregnancy mode" protected her after a no but not while the question was still waiting. The question is shown below.
  const planPerm = M.planPermission(s);
  if (onLifeStage) try { onLifeStage({ linkOnly: true, link: planPerm !== 'no' && M.linkUse(s) === 'yes' }); } catch { /* the cycle screen still draws */ }
  if (onLifeStage) try { onLifeStage({ gapOnly: true, gapUse: planPerm !== 'no' && M.gapUse(s) === 'yes' && M.gapAnswer(s, today) === 'none' }); } catch { /* the cycle screen still draws */ }
  if (onLifeStage) try {
    if (planPerm === 'no') onLifeStage({ ...stageAfterNo(s), answered: !!s.setup });
    else if (planPerm === 'yes') { const said = safetySaid(s); onLifeStage({ permission: 'yes', breastfeeding: said.breastfeeding, urgent: (() => { try { return PG.urgentFindingOpen(s, today); } catch { return false; } })(), stage: said }); }
    else { const said = safetySaid(s); onLifeStage({ permission: null, breastfeeding: said.breastfeeding, stage: said, answered: !!s.setup }); }
  } catch { /* the cycle screen still draws */ }
  const hide = M.estimatesHidden(s); // "Hide estimates": nothing predicted is drawn; late wording, help and doctor lines stay
  const hideTopics = M.topicsHidden(s); // "Hide sex and pregnancy topics": the same cards without that wording; warnings and doctor lines stay
  if (hideTopics) { cst = CS.withoutTopics(cst); if (/^After a pregnancy/.test(est.detail || '')) est = { ...est, detail: 'Your estimate starts again from your newer periods.' }; }
  const tempShift = f.temperatureResearch && est.lastStart ? retrospectiveShift(s, est.lastStart, addDays(today, 1)) : null;
  // One check-in a day (product owner, 2026-11-27): on a day she gets "Has your period started?" or her premenstrual
  // questions, Zara does not ask as well.
  const pmNow = f.premenstrualPatterns && !hide ? premenstrualNow(s, today, est) : null;
  const askedToday = !!pmNow || !!checkIn(s, today);
  // The estimate's own card repeats what Today says, so it waits behind its name. A late period, or no range yet, stays in view.
  const nextBits = [cst.paused && est.status !== 'paused' ? `<div class="card stack" id="cyEstimate"><span class="eyebrow">Next period · paused</span><p class="small" style="margin:0">${esc(cst.lines[0])}</p></div>` : np && ['none', 'stale'].includes(est.status) ? '' : cst.show.periodPrediction || cst.paused ? estimateHTML(s, est, today) : '', f.temperatureEstimate && !hide ? adjustHTML(s, today) : '', np || hide ? '' : learningHTML(s, today)].join('');
  const late = est.overdue || !!overdueNextStep(s, today, est) || /cy-alert/.test(nextBits); // late, or months with nothing logged: that card and its next step stay open
  const status = HMUI.statusCardHTML(cst, { starts: s.periods.map(p => p.start).filter(Boolean), today, setup: s.setup, gapConfirmed: M.gapAnswer(s, today) === 'none', lh: Object.fromEntries(Object.entries(s.days || {}).filter(([, d]) => d.lh).map(([k, d]) => [k, d.lh])), share: planPerm !== 'no' });
  const mid = f.midlifeMode && s.situation?.perimenopause ? midlifeHTML(s, today) : '', score = f.midlifeMode ? scoreCardHTML(s, today, whoNow(), ssDraft) : '', pm = f.premenstrualPatterns ? premenstrualHTML(s, today, pmNow) : '';
  // 29 Dec 2026 (QK): the front is one line and two buttons. A card stays on the page when it warns, points to a doctor,
  // asks her something or is due; otherwise it waits in the fold it belongs to. keep(…): which of the two.
  const front = { status: SAYS_DOCTOR.test(status), score: !!ssDraft || (!!score && (SS.isDue(s, today) || SS.openSigns(s).length > 0)), pm: !!pmNow || (!!pm && !!premenstrualPatterns(s, today)?.note) };
  const keep = (html, on, here) => (on === here ? html : '');
  const shown = cst.show.periodPrediction && !cst.paused && !hide ? est : null;
  const who = whoNow(), adult = who.adult === true, elsewhere = !!(who.blocked || who.stage || who.pmos), openNow = [...s.periods].reverse().find(p => p.start <= today && !p.end && diffDays(p.start, today) < 8);
  const fert = fertileDays(s, today, cst, { adult, hide: hide || HMUI.phasePaused(), elsewhere }), lens = est.lengths || [], typicalPeriod = typicalPeriodLength(s);
  const learn = cst.paused ? '' : learnHTML({ adult, hideTopics, hormonal: cst.status === 'hormonal', midlife: cst.status === 'perimenopause' || !!who.stage, fertile: fert.status !== 'off' && fert.status !== 'other', own: { typical: cst.status !== 'hormonal' && lens.length >= 2 ? Math.round(est.median) : null, min: est.min ?? null, max: est.max ?? null, period: cst.status !== 'hormonal' && typicalPeriod ? Math.round(typicalPeriod) : null } });
  const bleeding = !!openNow || M.observedBleeding(s, today) === 'period', body = (() => { try { return bodyNow?.() || null; } catch { return null; } })();
  const phases = np ? '' : phasesHTML(fert, { period: typicalPeriod, today, bleeding, training: phaseTraining(s, fert, body, today, { part: partToday(fert, today, bleeding), lighter: lighterToday(), can: f.energyTraining }) });
  const own = np || cst.paused ? '' : byPhaseHTML(byPhase(s, fert, body, today), usualNow(s, fert, body, today, { part: partToday(fert, today, bleeding) }));
  // 1 Jan 2027 (QK): the ring leads when there is an estimate to draw; the banner then sits under it. Otherwise nothing moved.
  const ring = simple() && !np && !est.overdue ? dialHTML(dial(fert, { period: typicalPeriod, today, bleeding, est: shown })) : '';
  const short = simple(), rest = (id, label, ...html) => (short ? group(id, label, html.join('')) : html.join('')); // short: the ring, two buttons, the training guide, then three rows (QK: "way too long")
  root.classList.toggle('cy-ring', !!ring); // the ring is drawn above the banner (css order); the banner itself is always on the page
  root.innerHTML = [banner(), delAskHTML(), keptHTML(), np || short ? '' : numbersHTML(s, today), phases, planUseHTML(s, planPerm), gapAskHTML(s, today), todayHTML(s, est, today, cst, f, np, fert, ring), f.companion ? zaraFirstHTML(s, today) : '', f.companion && !askedToday ? companionHTML(s, today, est, f) : '', keep(pm, front.pm, true), impactSupportHTML(s, today), f.pregnancyMode ? pregnancyCardsHTML(s, today) + pregnancyHeartHTML(heartWeeks(s, body, today)) : '', summaryMonths ? summaryHTML(s, today) : '', promptsHTML(s, est, today), dueHTML(s, est, today, nowMin), keep(status, front.status, true), late ? nextBits : '', doctorHTML(s, today), linkAskHTML(s, today, adult, planPerm, cst, who.cut === true), mid, keep(score, front.score, true), short ? '' : own,
    short && f.comfortSuggestions ? comfortHTML(s, today) : '', // after logged pain: ideas and when to see a doctor. It warns, so it is never behind a row
    group('cyHistoryBox', short ? 'Calendar' : 'Calendar and history', [calendarHTML(s, today, { ym: calMonth, pick: calPick, est: shown, ahead: f.planAhead && shown ? aheadWindows(shown) : [], lh: lhOn(s), ticks, ask: tickAsk, fertile: fert }), cyclesHTML(s, today, fert), '<button class="ghost" type="button" id="cyReportBtn" data-act="summary">Report for a doctor</button>', gridHTML(s, today, gridKey), f.phaseEducation && !hideTopics && cst.show.phaseCards && !HMUI.phasePaused() && !(fert.current && !tempShift?.detected) ? phaseHTML(s, today, hide ? null : tempShift, est) : '', glanceHTML(s, today, { months: glanceMonths, lead: insightBlockHTML((() => { try { return cycleInsight(s, today, { irregular: cst.status === 'irregular', premenstrual: !!f.premenstrualPatterns }); } catch { return null; } })()) }), historyHTML(s), hideTopics ? '' : HMUI.cycleCardHTML(lhOn(s) ? Object.fromEntries(Object.entries(s.days).filter(([, d]) => d.lh).map(([k, d]) => [k, d.lh])) : {}, hide ? { ...cst, paused: true } : cst), f.patternInsights ? patternsHTML(s, today, f) : '', keep(pm, front.pm, false), keep(score, front.score, false)].join('')),
    short ? group('cyNumBox', 'My numbers', (np ? '' : numbersHTML(s, today)) + own) : '',
    rest('cyRest', 'More', group('cyNextBox', 'About your next period', [nextStripHTML(s, est, today, cst, np), late ? '' : nextBits, keep(status, front.status, false)].join('')),
    group('cyLogBox', 'Log a day', logHTML(s, today)), !short && f.comfortSuggestions ? comfortHTML(s, today) : '', f.patternInsights ? insightHTML(s, today) : '',
    group('cyLearnBox', simple() ? 'When to see a doctor' : 'About the menstrual cycle', learn),
    group('cyMoreBox', 'Reminders, band and your situation', [stageHTML(s, f), remindersHTML(s, est, today, nowMin),
    wearableHTML(s, today, f, tempShift), `<details class="card" id="cyYourCycle"><summary><span class="eyebrow">Your cycle: contraception and situation</span></summary><div style="margin-top:10px">${setupHTML(s.setup || {}, { id: 'cySetup', hideTopics })}${statedHTML(statedTiming(s))}</div></details>`, situationHTML(s, f)].join(''))), settingsHTML(s, f)].join(''); // settings, export and delete keep their own row: deleting is never further away
  for (const id of open) { const d = root.querySelector('#' + id); if (d) d.open = true; }
  restoreInputs(unsaved);
  if (simple()) plain(root, open);
  drawPicks();
  checkPickedDate(unsaved);
  showCheckDateNote();
  notifyDue();
}
/* 27 Dec 2026 (QK: "way too crowded", "menstrual cycle as well"): the page waits behind four names. 29 Dec 2026 (QK): the
   calendar too; "Log period" on the front opens it. Never folded: anything that asks her something, a warning, a pregnancy card, a late period, "talk to a doctor".
   Settings, export and delete keep their own row, so delete is no further away. An open section stays open on a redraw. */
/** Words of the "your status" card that send her to a doctor: such a card stays on the page. */
const SAYS_DOCTOR = /id="cyIrregular"|(talk to|check with|ask) your doctor/i;
const group = (id, label, html) => (html.trim() ? `<details class="card fold cy-group" id="${id}"${testOpen() ? ' open' : ''}><summary><b>${esc(label)}</b></summary><div class="stack cy-group-in">${html}</div></details>` : '');
/** Open whatever this sits in, so a button that goes to it never lands on a closed row. */
const reveal = el => { for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; return el; };

/* An unsaved "Another day" date (check-in) survives a redraw, but if it is no longer possible (for example her last
   start was corrected to a later day) it is cleared with a visible note, never kept or silently dropped
   (reported against a531ff2). */
let checkDateNote = null; // stays through later redraws until she picks a new day or the question closes
function checkPickedDate(saved) {
  const v = saved.cyCheckDate?.value; if (!v) return;
  const el = root.querySelector('#cyCheckDate');
  if (!el) { if (!repo.read().periods.some(p => p.start === v)) toast(`The day you picked (${human(v)}) was not saved: the question has closed. Check your history if you need to.`); return; }
  const why = el.min && v < el.min ? 'it is on or before your last logged start' : el.max && v > el.max ? 'it is in the future' : null;
  if (!why) return;
  el.value = '';
  checkDateNote = `The day you picked (${human(v)}) was not saved and can't be used now: ${why}. Please pick the day again.`;
}
function showCheckDateNote() {
  const el = root.querySelector('#cyCheckDate');
  if (!el) { checkDateNote = null; return; }
  if (checkDateNote && !root.querySelector('#cyCheckDateNote')) el.closest('.btn-row').insertAdjacentHTML('afterend', `<p class="small" id="cyCheckDateNote" role="status">${esc(checkDateNote)}</p>`);
}

/* Unsaved form input survives redraws (defect found by the simultaneous-save browser test on this fix: a redraw
   triggered by another tab reset the date field to today, so the person's click saved today instead of their date). */
const FORM = '#cyDate, #cyCalDate, #cyFlow, #cyFlowImpact, #cyPainImpact, #cyKeepFluids, #cyCheckDate, #cyZaraLast, #cyZaraBefore, #cyUnwell, #cyTravel, #cyAlcohol, #cyLateNight, #cyRoomTemp, #cyRemKind, #cyRemTime, #cyLh, #cySumMonths, [data-sym], input[name="cyImpact"]';
const inputKey = el => el.id || (el.name === 'cyImpact' ? `impact:${el.value}` : `sym:${el.dataset.sym}`);
function unsavedInputs() {
  const out = {}, d = root.querySelector('#cyDate'), other = !!d && d.value !== d.defaultValue;
  for (const el of root.querySelectorAll(FORM)) {
    // The form is on another day: the redraw starts from today's answers, so everything it shows is carried over.
    if (other && el !== d && el.closest('#cyLog')) out[inputKey(el)] = el.type === 'checkbox' || el.type === 'radio' ? { checked: el.checked } : { value: el.value };
    else if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked !== el.defaultChecked) out[inputKey(el)] = { checked: el.checked }; }
    else if (el.tagName === 'SELECT') { const def = [...el.options].find(o => o.defaultSelected)?.value ?? el.options[0]?.value; if (el.value !== def) out[inputKey(el)] = { value: el.value }; }
    else if (el.value !== el.defaultValue) out[inputKey(el)] = { value: el.value };
  }
  return out;
}
function restoreInputs(saved) {
  for (const el of root.querySelectorAll(FORM)) { const v = saved[inputKey(el)]; if (!v) continue; if ('checked' in v) el.checked = v.checked; else el.value = v.value; }
}

/* ---------- Sections ---------- */
const banner = () => `<p class="cy-banner">These are estimates, not medical advice. Don't use them for contraception.</p>`;

/* What she chose at sign-up when it was "Not right now" (js/onboarding.js): opens that mode after consent. */
const onboardIntent = () => { try { return localStorage.getItem('shred_onboard_intent'); } catch { return null; } };
/* "Delete all cycle data" (QK, 1 Jan 2027). When only Cycle had said pregnant, breastfeeding or a recent birth, she chooses first
   what happens to that answer; closing the question deletes nothing. Once kept, one line with Remove stays here. */
let delAsk = null;
const askDelete = () => { try { return onLifeStage?.({ ask: true }) || []; } catch { return []; } };
const KEPT = { pregnant: 'pregnant', breastfeeding: 'breastfeeding', postpartum: 'recent birth', trying: 'trying for a baby' }, keptWords = k => `"${k.map(x => KEPT[x]).join(', ')}"`;
const delAskHTML = () => !delAsk?.length ? '' : `<div class="card stack cy-ask" id="cyDelAsk" role="group" aria-label="Delete all cycle data"><b>Delete all cycle data. Keep ${keptWords(delAsk)}?</b>
  <button class="cta" type="button" data-act="delKeep">Keep it, delete the rest</button><p class="muted small" style="margin:0">Your safety limits stay.</p>
  <button class="ghost" type="button" data-act="delDrop">Delete it too</button><p class="muted small" style="margin:0">Then the safety limits on training and food stop.</p>
  <button class="linkbtn" type="button" data-act="delCancel">Cancel</button></div>`;
function keptHTML() {
  let k = []; try { k = onLifeStage?.({ kept: true }) || []; } catch { /* nothing kept */ }
  return k.length ? `<div class="card stack" id="cyKept"><p class="small" style="margin:0">Your training and food still use ${keptWords(k)}. <button class="linkbtn" type="button" data-act="dropStage">Remove</button></p></div>` : '';
}
async function deleteCycle(drop) {
  const r = await repo.deleteAll(); resetView(); onLifeStage?.({ deleted: true, drop }); toast(`Deleted. Not reachable: ${r.notReached.length} items (see settings).`); render();
}
function consentHTML(f = {}) {
  const hello = f.companion ? `<div class="card stack" id="cyZaraHello"><span class="eyebrow">Your cycle companion</span><p>${esc(ZARA_WELCOME)}</p><p class="muted small">First, please read how your cycle data is kept.</p></div>` : '';
  return `${banner() /* always, above the tick (lost on the short page until 1 Jan 2027) */}${simple() ? '' : hello}<div class="card stack" id="cyConsent">
  <span class="eyebrow">Before you start</span><h2 class="display h2">Cycle tracking</h2>
  <ul class="issues">
    <li><b>What we keep:</b> the period dates you log, spotting, and only the symptom categories you switch on, one by one.</li>
    <li><b>Where:</b> on this device only, encrypted. Nothing is uploaded, shared, sent by SMS or used for ads. Nothing is shared with a partner, coach or anyone else.</li>
    <li><b>Your plan:</b> separate. If you say you are pregnant, recovering after a birth or breastfeeding, the app asks once whether your plan should use your cycle, on this phone. If you say no, only those answers are used, to keep you safe.</li>
    <li><b>What it is:</b> estimates from your own logged dates. Not medical advice, not clinically validated, not contraception, and it can't detect pregnancy or diagnose conditions.</li>
    <li><b>A watch can't detect bleeding.</b> Periods are only ever what you log or confirm.</li>
    <li><b>Your control:</b> edit or delete any entry, export everything, or delete it all at any time.</li>
  </ul>
  <label class="check"><input type="checkbox" id="cyAgree"> I understand and want to start</label>
  <button class="cta" type="button" data-act="consent">Agree and start</button></div>`;
}

/* Her premenstrual pattern (js/cycle/premenstrual.js; flag premenstrualPatterns). In the days before her expected
   period, at most 3 one-tap questions about her own pattern symptoms; otherwise a short summary. In the app only. */
function premenstrualHTML(s, today, now) {
  const r = premenstrualPatterns(s, today); if (!r) return '';
  const list = r.patterns.length ? `<ul class="issues">${r.patterns.map(p => `<li>${esc(p.text)}</li>`).join('')}</ul>` : '';
  const qs = now ? `<p class="small">${esc(now.text)}</p><div class="stack">${now.questions.map(q => `<label class="field">${esc(q.label)} today<select data-pmq="${q.category}"><option value="">—</option>${q.options.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="btn-row"><button class="cta" type="button" data-act="pmSave">Save</button><button class="ghost" type="button" data-act="pmNotNow">Not now</button></div>` : '';
  return `<div class="card stack" id="cyPremenstrual"><span class="eyebrow">Your premenstrual pattern · research</span>
    ${now ? '' : `<p class="small">${esc(r.text)}</p>`}${qs}${list}
    ${r.note ? `<p class="small"><b>${esc(r.note)}</b></p>` : ''}
    <details><summary class="linkbtn">How this works</summary><p class="muted small">A symptom counts only if, in each of your last 3 cycles where you logged it, it was clearly stronger in the 7 days before your period than in the week after it (days 4 to 10 of your cycle). This is adapted from published research methods, which used longer daily rating scales than this app (${PM_SOURCES.map(x => esc(x.title.split('.')[0])).join('; ')}). It comes only from your own logs, has not been tested on real people yet, and is not a diagnosis. Shown in the app only, never in a notification.</p></details></div>`;
}

/* Zara's first question after sign-up: when did her last period start (and the one before, if she remembers)?
   Only what she enters is saved. Not shown in pregnancy or after a birth, or once she has logged a period. */
function zaraFirstHTML(s, today) {
  const intent = onboardIntent();
  if (s.periods.length || s.situation?.pregnant || s.pregnancy || s.postpartum || (s.pregnancies || []).length || intent === 'pregnant' || intent === 'postpartum' || s.promptsDismissed?.zaraFirst) return '';
  const name = esc(companionName(s));
  return `<div class="card stack" id="cyZaraFirst"><span class="eyebrow">${name}</span><b>Let's get started. When did your last period start?</b>
    <label class="field">First day of your last period<input type="date" id="cyZaraLast" max="${today}"></label>
    <label class="field">And the one before, if you remember (optional)<input type="date" id="cyZaraBefore" max="${today}"></label>
    <p class="muted small">Only the dates you enter are saved. With two dates, you get a first, rough estimate straight away.</p>
    <div class="btn-row"><button class="cta" type="button" data-act="zaraFirstSave">Save</button><button class="ghost" type="button" data-act="zaraFirstSkip">I'll log it later</button></div></div>`;
}

function promptsHTML(s, est, today) {
  const out = M.pendingPrompts(s, today).map(p => `<div class="card cy-ask" data-key="${esc(p.key)}"><b>${esc(p.kind === 'confirmStart' ? `Did a period start on ${human(p.date)}?` : 'Has your period ended?')}</b>
    <p class="muted small">${p.kind === 'confirmStart' ? 'You logged bleeding that day. We won\'t assume it was a period.' : 'Your period is still open. We won\'t close it for you.'}</p>
    <div class="btn-row">${p.kind === 'confirmStart' ? `<button class="ghost" type="button" data-act="confirmStart" data-date="${p.date}">Yes, it started</button><button class="ghost" type="button" data-act="wasSpotting" data-date="${p.date}">It was spotting</button>`
      : `<label class="field">Last day<input type="date" id="endFor-${esc(p.id)}" max="${today}" value="${today}"></label><button class="ghost" type="button" data-act="endPeriod" data-id="${esc(p.id)}">Save end</button>`}
    <button class="ghost" type="button" data-act="dismissPrompt" data-key="${esc(p.key)}">Not now</button></div></div>`);
  // Smarter period-start check-in (js/cycle/checkins.js): she says the REAL start day; nothing is logged for her.
  const ci = checkIn(s, today);
  if (ci) out.unshift(`<div class="card cy-ask" id="cyCheck"><b>${esc(ci.title)}</b><p class="muted small">${esc(ci.text)} Only you can tell us; a missing entry is never read as "no bleeding".</p>
    <div class="btn-row">${ci.options.filter(o => o.date).map(o => `<button class="ghost" type="button" data-act="logStartOn" data-date="${o.date}">${esc(o.label)}</button>`).join('')}</div>
    <div class="btn-row"><label class="field">Another day<input type="date" id="cyCheckDate" min="${ci.pick.min}" max="${ci.pick.max}"></label><button class="ghost" type="button" data-act="logStartPicked">Save that day</button></div>
    <div class="btn-row"><button class="ghost" type="button" data-act="spottingToday">Spotting only</button><button class="ghost" type="button" data-act="notYet">Not yet</button></div></div>`);
  const mq = missedLogQuestion(s, today);
  if (mq) out.push(`<div class="card cy-ask" id="cyMissed"><b>Did you miss logging a period?</b><p class="muted small">${esc(mq.text)} If yes, that gap won't be used as one long cycle in your estimate.</p>
    <div class="btn-row"><button class="ghost" type="button" data-act="missedYes" data-id="${esc(mq.periodId)}">Yes, I missed one</button><button class="ghost" type="button" data-act="missedNo" data-id="${esc(mq.periodId)}">No, it was one long cycle</button></div></div>`);
  // After "No, it was one long cycle" for a gap outside the app's 15-90 day check: say so, and let her review or confirm.
  const g = gapReview(s, today);
  if (g) out.push(`<div class="card cy-ask" id="cyGap"><b>This long gap isn't used in your estimate</b><p class="muted small">${esc(g.text)}</p>
    <div class="btn-row"><button class="ghost" type="button" data-act="gapReview" data-id="${esc(g.periodId)}">Review dates</button><button class="ghost" type="button" data-act="gapConfirm" data-id="${esc(g.periodId)}">Use this gap in my estimate</button><button class="ghost" type="button" data-act="gapKeep" data-id="${esc(g.periodId)}">Keep it out</button></div></div>`);
  return out.join('');
}

const dueFiltered = (s, o) => dueNow(s, o).filter(d => d.reminder.kind !== 'companion' || flags().companion);
function dueHTML(s, est, today, nowMin) {
  const due = dueFiltered(s, { today, nowMin, estimate: est }); if (!due.length) return '';
  return `<div class="card" id="cyDue"><span class="eyebrow">Check-ins due</span>${due.map(d => `<div class="row cy-row"><div><b>${esc(kindLabel(d.reminder.kind, s.settings))}</b><details><summary class="linkbtn">Why am I seeing this?</summary><p class="muted small">${esc(d.why)}</p></details></div><button class="ghost" type="button" data-act="ackDue" data-id="${d.reminder.id}">Done</button></div>`).join('')}</div>`;
}

/* Band-adjusted estimate (js/cycle/adjust.js, research flag temperatureEstimate). Shown next to the dates-only estimate,
   never instead of it, and labelled as research with the evidence stated (synthetic only). */
function adjustHTML(s, today) {
  const l = cardLines(adjustedEstimate(s, today));
  return `<div class="card stack" id="cyAdjusted"><span class="eyebrow">Band-adjusted estimate · research</span>${l.range ? `<div class="num cy-range">${esc(l.range)}</div>` : ''}
    ${l.overdue ? `<p class="small cy-alert" id="cyAdjustedOverdue"><b>${esc(l.overdue)}</b></p>` : ''}
    <p class="small">${esc(l.text)}</p>${l.fallback ? `<p class="small" id="cyAdjustedFallback"><b>${esc(l.fallback)}</b></p>` : ''}
    ${l.askToLog ? '<button class="ghost" type="button" data-act="goLog">Log my period</button>' : ''}
    ${l.lastReading ? `<p class="muted small" id="cyAdjustedLastReading">${esc(l.lastReading)}</p>` : ''}<p class="muted small">${esc(l.why)}</p></div>`;
}

/* "Worth talking to a doctor" (js/cycle/doctorchecks.js): a calm card with what was seen in her own logs, as figures.
   Never a diagnosis and never a condition name. Wording awaiting clinician review. */
function doctorHTML(s, today) {
  const r = doctorCard(s, today); if (!r) return '';
  return `<div class="card stack" id="cyDoctor"><span class="eyebrow">From your own logs</span><b>${esc(DOCTOR_TITLE)}</b>
    <ul class="issues" id="cyDoctorList">${r.checks.map(c => `<li data-check="${esc(c.id)}">${esc(c.seen)}</li>`).join('')}</ul>
    <p class="small">${esc(r.note)}</p><p class="muted small">${esc(r.urgent)}</p>
    <div class="btn-row"><button class="ghost" type="button" data-act="doctorSummary">Make my summary for a doctor</button><button class="linkbtn" type="button" data-act="doctorHide">Hide for now</button></div>
    <details><summary class="linkbtn">Where this comes from</summary><p class="muted small">Wording awaiting clinician review.</p><ul class="issues small">${DOCTOR_SOURCES.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a> <span class="muted">${esc(x.used)}</span></li>`).join('')}</ul></details></div>`;
}

function estimateHTML(s, est, today) {
  const next = today ? overdueNextStep(s, today, est) : null;
  // "Hide estimates": no range and no reasoning about one. A late period keeps its headline and its next step in full.
  if (M.estimatesHidden(s)) return next || est.overdue ? `<div class="card stack" id="cyEstimate"><h2 class="display h2" id="cyHeadline">${esc(est.headline)}</h2>
    ${next ? `<p class="small" id="cyOverdueNext" data-level="${next.level}">${esc(next.text)}</p>` : ''}
    ${est.cycleDay ? `<p class="muted small">Today is day ${est.cycleDay} since your last logged start (${human(est.lastStart)}).</p>` : ''}</div>` : '';
  const range = est.rangeStart ? `<div class="num cy-range">${est.singleDate ? human(est.rangeStart) : `${human(est.rangeStart)} – ${human(est.rangeEnd)}`}</div><p class="small" id="cyOutside"><b>Most likely around ${human(est.typicalDate)}. In a research group of women with fairly regular cycles, about 8 in 10 periods started inside a range like this. Yours may come earlier or later.</b>${est.status === 'variable' ? ' <span id="cyOutsideVariable">Your cycles vary more than that group\'s did, so we don\'t know how often it holds for you.</span>' : ''}</p>${est.live ? `<p class="small cy-live" id="cyLive"><b>${est.live.text}</b> The range above is from the start of this cycle; this line updates every day.</p>` : ''}` : '';
  const pl = typicalPeriodLength(s);
  return `<div class="card stack" id="cyEstimate"><div><span class="eyebrow">Next period · ${esc(est.overdue ? 'past your usual range' : est.status === 'estimate' ? 'past cycles' : est.status.replace('_', ' '))}</span><h2 class="display h2" id="cyHeadline">${esc(est.headline)}</h2></div>
    ${range}
    ${next ? `<p class="small" id="cyOverdueNext" data-level="${next.level}">${esc(next.text)}</p>` : ''}
    ${est.cycleDay ? `<p class="muted small">Today is day ${est.cycleDay} since your last logged start (${human(est.lastStart)}).${pl ? ` Your logged periods usually last ${pl} days.` : ''}</p>` : ''}
    ${est.notes.map(n => `<p class="muted small">${esc(n)}</p>`).join('')}
    <details><summary class="linkbtn">Why this estimate?</summary><div class="stack small" style="margin-top:8px">
      <p id="cyDetail">${esc(est.detail)}</p>
      <p>Used: ${est.lengths?.length ? est.lengths.map(l => `${l} days`).join(', ') : 'nothing yet'}.</p>
      ${est.excluded.length ? `<p>Left out:</p><ul class="issues">${est.excluded.map(c => `<li>${human(c.start)} – ${human(c.nextStart)} (${c.length} d): ${esc(c.reason)}</li>`).join('')}</ul>` : ''}
      <p class="muted">Method: the date is your last start plus the typical length (median) of your last 6 usable cycles. The range around it depends on how much your cycles vary, steadied by a typical figure from research data when you have few cycles; it was set so that, in a research dataset of real cycles (Marquette, 1,637 cycles, from US women with fairly regular cycles), about 8 in 10 next periods started inside it. It has not been validated for you or in a clinical study. No 28-day default and no assumed ovulation day. Wearable data is not used.</p>
      <p class="muted">${esc(DISCLAIMER)}</p></div></details></div>`;
}

/* The front (js/cycle/todayblock.js for the words): one line, then two round buttons (QK, 29 Dec 2026). "Log period" opens
   one row: today in one tap, or the calendar to tick any days. Nothing is saved until she taps one of those. */
const ROUND = { period: '<path d="M12 3.5c3.4 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.1-6 5.5-10z"/>', symptoms: '<path d="M4.5 7h8M4.5 12h11M4.5 17h6"/><path d="M18.5 5v4M16.5 7h4"/>' };
const roundIcon = k => `<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ROUND[k]}</svg></i>`;
/** Bleeding in the first 6 weeks after a birth is not a period (js/cycle/pregnancy.js bleedingNote), so logging one is not offered on the front then. */
const LOCHIA_DAYS = 42;
function todayHTML(s, est, today, cst, f, np = null, fert = null, ring = '') {
  // np: no period is expected (months since the last one, or a birth since). A period left without an end date back
  // then is not shown as "day 401 of your period"; it is not closed either, and stays editable in her history.
  const open = np ? null : openNow(s, today, diffDays);
  const hide = M.estimatesHidden(s), pp = f.pregnancyMode ? PG.postpartumToday(s, today) : null, pregnant = cst.pregnant || !!s.situation?.pregnant;
  const b = pregnant ? { line: `Pregnant${f.pregnancyMode && PG.pregnancyToday(s, today) ? `, ${PG.pregnancyToday(s, today).weeksText}` : ''}.`, sub: 'Period estimates are paused.' }
    : quietToday(todayBlock({ est, today, human, hide, openPeriod: open ? { start: open.start, day: diffDays(open.start, today) + 1 } : null, startedToday: !!open && open.start === today,
      asking: !!checkIn(s, today) || M.pendingPrompts(s, today).length > 0, pregnancy: false, paused: !!cst.paused, pausedLine: cst.paused ? cst.lines?.[0] || '' : '' }), np, { estStatus: est.status, openPeriod: !!open });
  // One line. A second, quiet one only when the first cannot stand alone: paused, hidden, or no period expected.
  const sub = pregnant || np || cst.paused || est.status === 'paused' || (hide && !est.overdue && !open) ? b.sub : '';
  const period = !pregnant && !(pp && pp.daysSinceBirth < LOCHIA_DAYS && !open), show = logOpen || testOpen();
  return `<div class="card stack cy-today" id="cyToday"${np ? ` data-noperiod="${esc(np.reason)}"` : ''}>${ring || `<b class="cy-today-line" id="cyTodayLine">${esc(b.line)}</b>`}
    ${sub ? `<p class="small muted" style="margin:0">${esc(sub)}</p>` : ''}${np || ring ? '' : fertileLineHTML(fert, today)}
    <div class="cy-rounds">${period ? `<button class="cy-round main" type="button" data-act="logPeriod"${b.button ? ` aria-expanded="${show}" aria-controls="cyLogChoice"` : ''}>${roundIcon('period')}Log period</button>` : ''}
      <button class="cy-round" type="button" data-act="goLog">${roundIcon('symptoms')}Symptoms</button></div>
    ${period && b.button ? `<div class="btn-row" id="cyLogChoice"${show ? '' : ' hidden'}><button class="cta" type="button" id="cyTodayBtn" data-act="${b.button.act}">${esc(b.button.label)}</button><button class="ghost" type="button" data-act="tickOpen">Pick days</button></div>` : ''}</div>`;
}
/** Top of "About your next period": the strip (js/cycle/strip.js) and what an estimate is. */
function nextStripHTML(s, est, today, cst, np) {
  if (np || cst.paused || est.status === 'paused' || est.status === 'stale') return '';
  const shown = cst.show.periodPrediction && !M.estimatesHidden(s) ? est : null, strip = stripHTML({ periods: s.periods, today, est: shown });
  return strip && `<div class="card stack">${strip}${shown?.rangeStart ? `<p class="muted small" style="margin:0">${esc(CAVEAT)}</p>` : ''}</div>`;
}

/* Life stage (js/cycle/stage-tiles.js; QK, 29 Dec 2026): four tiles over the answers below, one Yes or No before anything changes. */
function stageHTML(s, f) {
  const tiles = tilesFor(s, whoNow(), f), ask = tiles.some(t => t.id === stageAsk) && askFor(s, stageAsk, f, whoNow());
  const yes = ask && (ask.kind === 'health' ? 'data-act="stageHealth" data-go="me" data-scrollto="#hpCard"' : `data-act="stageYes" data-to="${stageAsk}"`);
  return `<div class="card stack" id="cyStage"><span class="eyebrow">Life stage</span><div class="cy-tiles" role="group" aria-label="Life stage">${tiles.map(t => `<button type="button" class="cy-tile${t.on ? ' on' : ''}" aria-pressed="${t.on}" data-act="stageAsk" data-to="${t.id}">${esc(t.label)}</button>`).join('')}</div>
    ${ask ? `<div class="stack cy-cal-detail" id="cyStageAsk" role="alert"><b class="small">${esc(ask.text)}</b><div class="btn-row"><button class="cta" type="button" ${yes}>${esc(ask.yes)}</button><button class="ghost" type="button" data-act="stageNo">No</button></div></div>` : ''}</div>`;
}

/* 29 Dec 2026 (QK: as few taps as possible): each dropdown in the day log is drawn as one-tap answers. The select stays
   the one place the answer is held, so saving, redraws and "Not logged" work exactly as before. Tapping the chosen
   answer again clears it back to not logged. */
function drawPicks() {
  drawLikely();
  for (const sel of root.querySelectorAll('#cyLog select')) {
    const label = sel.closest('label'); let row = label.nextElementSibling;
    if (!row?.classList.contains('cy-picks')) {
      label.classList.add('cy-picked'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
      row = document.createElement('div'); row.className = 'chip-wrap cy-picks'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', label.firstChild.textContent.trim());
      row.innerHTML = [...sel.options].filter(o => o.value).map(o => `<button type="button" class="chip" data-cypick="${esc(o.value)}">${esc(o.textContent)}</button>`).join('');
      label.after(row);
    }
    for (const b of row.children) { const on = b.dataset.cypick === sel.value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  }
  if (simple()) askWhenNeeded(root);
}
/* Four quick answers on top (js/cycle/likely.js; QK, 29 Dec 2026). Each is a second button for an answer further down: it
   sets the same select, so nothing is held twice. */
const pickSel = k => root.querySelector(k === 'flow' ? '#cyFlow' : `#cyLog [data-sym="${k}"]`);
function drawLikely() {
  const box = root.querySelector('#cyLikely'), date = root.querySelector('#cyDate')?.value; if (!box) return;
  if (box.dataset.date !== date) {
    const l = date ? likelyFour(repo.read(), date) : [];
    box.dataset.date = date || ''; box.hidden = !l.length;
    box.querySelector('.chip-wrap').innerHTML = l.map(x => `<button type="button" class="chip" data-cylikely="${x.key}" data-val="${x.value}">${esc(x.label)}</button>`).join('');
  }
  let any = false;
  for (const b of box.querySelectorAll('[data-cylikely]')) { const on = pickSel(b.dataset.cylikely)?.value === b.dataset.val; any ||= on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  box.querySelector('[data-act=saveDay]').hidden = !any;
}
function logHTML(s, today) {
  const cats = Object.entries(M.CATEGORIES).filter(([k]) => M.categoryOn(s, k));
  const d = s.days[today] || {};
  return `<div class="card stack" id="cyLog">${simple() ? '<button class="linkbtn cy-logback" type="button" data-act="logBack">‹ Cycle</button>' : '<span class="eyebrow">Log</span>'}
    <label class="field">Date<input type="date" id="cyDate" max="${today}" value="${today}"></label>
    <div class="stack" id="cyLikely" hidden><b class="small">Quick answers</b><div class="chip-wrap" role="group" aria-label="Quick answers"></div><button class="cta" type="button" data-act="saveDay" hidden>Save this day</button></div>
    <div class="btn-row"><button class="ghost" type="button" data-act="logStart">Period started</button><button class="ghost" type="button" data-act="logEnd">Period ended</button><button class="ghost" type="button" data-act="logSpotting">Spotting</button></div>
    <div class="grid2" id="cyFlowRow"><label class="field">${simple() ? 'Flow' : 'Flow, if you are on your period'}<select id="cyFlow"><option value="">Not logged</option>${Object.entries(M.FLOW).map(([v, l]) => `<option value="${v}" ${d.flow === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field">${esc(M.IMPACT_QUESTIONS.flowImpact)}<select id="cyFlowImpact"><option value="">Not logged</option>${Object.entries(M.IMPACT).map(([v, l]) => `<option value="${v}" ${d.flowImpact === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${cats.length ? `<div class="grid2">${cats.map(([k, c]) => `<label class="field">${c.label}<select data-sym="${k}"><option value="">Not logged</option>${c.options.map(([v, l]) => `<option value="${v}" ${d[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}${M.categoryOn(s, 'pain') ? `<label class="field">${esc(M.IMPACT_QUESTIONS.painImpact)}<select id="cyPainImpact"><option value="">Not logged</option>${Object.entries(M.IMPACT).map(([v, l]) => `<option value="${v}" ${d.painImpact === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}${M.categoryOn(s, 'nausea') ? `<label class="field">${esc(PG.FLUIDS_QUESTION)}<select id="cyKeepFluids"><option value="">Not logged</option>${Object.entries(M.KEEP_FLUIDS).map(([v, l]) => `<option value="${v}" ${d.keepFluids === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}</div>` : ''}
    ${cats.length ? `<details class="fold" id="cyPick"${symPick ? ' open' : ''}><summary class="small">${simple() ? 'Add a symptom' : 'Choose symptoms'}</summary>${pickRows(s)}</details>` : `<b class="small" id="cyPickFirst" style="scroll-margin-top:72px">${simple() ? 'Symptoms' : 'Which symptoms do you want to log?'}</b>${pickRows(s)}`}
    ${impactHTML(impactOn(s, today))}
    ${lhOn(s) ? `<label class="field">Ovulation test (LH), as you read it<select id="cyLh"><option value="">Not logged</option>${Object.entries(M.LH_RESULTS).map(([v, l]) => `<option value="${v}" ${d.lh === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
    <div class="btn-row"><label class="check"><input type="checkbox" id="cyUnwell" ${d.unwell ? 'checked' : ''}> Unwell</label><label class="check"><input type="checkbox" id="cyTravel" ${d.travel ? 'checked' : ''}> Travelling</label></div>
    ${s.consent.wearable ? `<div class="stack" id="cyNight"><b class="small">The night of this date (optional)</b><div class="btn-row"><label class="check"><input type="checkbox" id="cyAlcohol" ${d.alcohol ? 'checked' : ''}> Alcohol</label><label class="check"><input type="checkbox" id="cyLateNight" ${d.lateNight ? 'checked' : ''}> Late night</label><label class="check"><input type="checkbox" id="cyRoomTemp" ${d.hotOrColdRoom ? 'checked' : ''}> Very hot or cold room</label></div>
      <p class="muted small">These can change skin temperature, so the temperature research leaves those nights out. Nothing else uses them.</p></div>` : ''}
    <button class="cta" type="button" data-act="saveDay">Save this day</button>
    <button class="linkbtn" type="button" data-act="goTop">Back to the top</button>
    <p class="muted small">Days you don't log stay blank. Blank never means "no bleeding" or "no symptoms".</p></div>`;
}

const lhOn = s => forPerson(flags(), s).lhTests && !!s.consent.lhTests;

/* Cycle Impact (js/cycle/impact.js): optional, no default, 0–10 as plain radio buttons so every value can be chosen
   and changed with a keyboard or screen reader. "Not logged" clears it. */
function impactHTML(v) {
  const opt = (val, text, aria) => `<label class="check"><input type="radio" name="cyImpact" value="${val}" ${String(v ?? '') === String(val) ? 'checked' : ''} aria-label="${esc(aria)}"> ${esc(text)}</label>`;
  return `<fieldset class="stack" id="cyImpactRow"><legend class="small"><b>${esc(IMPACT_QUESTION)}</b> (optional)</legend>
    <p class="muted small" id="cyImpactHelp">0 = ${esc(IMPACT_ANCHORS[0].toLowerCase())}, 5 = ${esc(IMPACT_ANCHORS[5].toLowerCase())}, 10 = ${esc(IMPACT_ANCHORS[10].toLowerCase())}.</p>
    <div class="btn-row" role="radiogroup" aria-describedby="cyImpactHelp">${opt('', 'Not logged', 'Not logged')}${Array.from({ length: 11 }, (_, i) => opt(i, String(i), IMPACT_ANCHORS[i] ? `${i}: ${IMPACT_ANCHORS[i]}` : String(i))).join('')}</div></fieldset>`;
}
/* A 7–10 answer today moves help higher on this private screen only. No score, streak or ranking. */
function impactSupportHTML(s, today) {
  if (impactProminence(s, today) !== 'raised') return '';
  return `<div class="card stack" id="cyImpactSupport"><span class="eyebrow">Today</span><p class="small">You said cycle symptoms got in the way of a lot today. Go easy on yourself. If this happens often, or something is new or severe, it is worth talking to a doctor or nurse. Your doctor summary and comfort ideas are below.</p></div>`;
}

/* Learning stage (js/cycle/learning.js): how much the app has learned from her own logs, and, with a band, how many
   nights were recorded and whether last night was. Missing nights are never filled in. */
function learningHTML(s, today) {
  const l = learningStage(s, today);
  return `<div class="card stack" id="cyLearning"><span class="eyebrow">Learning your cycle${l.stage === 'learning' ? ` · ${l.usableCycles} of ${l.needed}` : ''}</span><p class="small">${esc(l.text)}</p>
    ${l.band ? `<p class="small${l.band.lastNight === 'recorded' ? ' muted' : ''}">${esc(l.band.text)}</p>` : ''}</div>`;
}

/* Companion check-in, "Zara" by default (js/cycle/companion.js, flag companion): one caring question on the days that matter for her. It asks;
   nothing is saved until she taps. Shown first on the screen. */
function companionHTML(s, today, est, f) {
  const m = companionToday(s, today, { estimate: est, patternsOn: !!f.patternInsights, patterns: f.patternInsights ? findPatterns(s) : [] });
  if (!m) return '';
  const cr = m.quick.find(q => q.id === 'cramps');
  return `<div class="card stack cy-companion" id="cyCompanion"><span class="eyebrow">${esc(m.from)} · check-in</span><b>${esc(m.title)}</b><p class="small">${esc(m.text)}</p>
    <div class="btn-row">${m.quick.map(q => `<button class="ghost" type="button" data-act="companionAnswer" data-ans="${esc(q.id)}">${esc(q.label)}</button>`).join('')}</div>
    ${m.quick.some(q => q.id === 'periodStarted') ? `<div class="btn-row" id="cyCompanionStart" hidden><span class="small">Which day did it start?</span>${[['Today', 0], ['Yesterday', 1], ['2 days ago', 2]].map(([l, n]) => addDays(today, -n)).map((d, i) => d > (est.lastStart || '') ? `<button class="ghost" type="button" data-act="companionStartOn" data-date="${d}">${['Today', 'Yesterday', '2 days ago'][i]}</button>` : '').join('')}</div>` : ''}
    ${cr ? `<div class="btn-row" id="cyCompanionSev" hidden><span class="small">How strong?</span>${cr.severities.map(([v, l]) => `<button class="ghost" type="button" data-act="companionSeverity" data-sev="${v}">${esc(l)}</button>`).join('')}</div>` : ''}
    <div class="row"><details><summary class="linkbtn">Why am I seeing this?</summary><p class="muted small">${esc(m.why)} Wording awaiting clinician review.</p></details><button class="linkbtn" type="button" data-act="companionDismiss">Not now</button></div>
    <p class="muted small" id="cyCompanionPrivacy">${esc(m.privacy)}</p></div>`;
}

/* Perimenopause and menopause mode (js/cycle/midlife.js, flag midlifeMode, only when she marked the situation).
   Describes her own entries against published criteria; never diagnoses; awaiting clinician review. */
/* Pregnancy and postpartum modes (js/cycle/pregnancy.js, flag pregnancyMode). Prototype; wording awaiting clinician
   review. Warning signs are always one tap away; sources are shown. */
const srcList = xs => `<details><summary class="linkbtn">Where this comes from</summary><p class="muted small">Wording awaiting clinician review.</p><ul class="issues small">${xs.map(x => `<li>${x.doi ? `<a href="https://doi.org/${esc(x.doi)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>`}</li>`).join('')}</ul></details>`;
/* An alert line (js/cycle/pregnancy.js). An urgent finding is drawn first and loudest; the fluids question is answered
   with one tap, here, privately (25 Dec 2026, Twin brief 06). */
const alertHTML = a => (a.ask === 'keepFluids'
  ? `<div class="stack cy-alert" id="cyFluidsAsk" style="gap:6px"><b class="small">${esc(a.text)}</b><div class="btn-row"><button class="ghost" type="button" data-act="fluidsYes">Yes</button><button class="stop" type="button" data-act="fluidsNo">No</button></div></div>`
  : `<p class="small cy-alert${a.finding ? ' cy-urgent' : ''}" role="alert"${a.finding ? ' data-urgent="1"' : ''}><b>${esc(a.text)}</b></p>`);
const warnList = (id, intro, signs) => `<details id="${id}"><summary class="linkbtn"><b>Urgent warning signs</b></summary><div class="stack small" style="margin-top:6px"><p class="cy-alert"><b>${esc(intro)}</b></p><ul class="issues">${signs.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div></details>`;
function pregnancyCardsHTML(s, today) {
  const out = [], p = PG.pregnancyToday(s, today), pp = PG.postpartumToday(s, today), day = s.days[today] || {};
  if (p) out.push(`<div class="card stack" id="cyPregnancy"><span class="eyebrow">Pregnancy</span>
    <h2 class="display h2">${esc(p.weeksText)}</h2><p class="small">Trimester ${p.trimester} · due date ${esc(human(p.dueDate))} (${p.daysToDue >= 0 ? `${p.daysToDue} days to go` : `${-p.daysToDue} days ago`})</p>
    ${p.stageNote ? `<p class="small"><b>${esc(p.stageNote)}</b></p>` : ''}
    ${PG.pregnancyAlerts(s, day).map(alertHTML).join('')}
    <p class="muted small">${esc(p.dueNote)}</p>
    ${warnList('cyPregWarn', p.warningIntro, p.warningSigns)}
    <div class="grid2"><label class="field">Birth date<input type="date" id="cyBirthDate" value="${today}" max="${today}"></label><button class="ghost" type="button" data-act="pregBirth">My baby was born</button></div>
    <div class="grid2"><label class="field">Date<input type="date" id="cyEndDate" value="${today}" max="${today}"></label><button class="ghost" type="button" data-act="pregEnded">My pregnancy ended</button></div>
    <details><summary class="linkbtn">Change due date or delete</summary><div class="stack" style="margin-top:8px">
      <div class="grid2"><label class="field">New due date from your midwife or doctor<input type="date" id="cyPregNewDue"></label><button class="ghost" type="button" data-act="pregDue">Save due date</button></div>
      <button class="linkbtn" type="button" data-act="pregDelete">Delete my pregnancy records</button></div></details>
    ${srcList(p.sources)}</div>`);
  if (pp) out.push(`<div class="card stack" id="cyPostpartum"><span class="eyebrow">After the birth</span>
    <h2 class="display h2">${esc(pp.weeksText)} since the birth</h2>
    ${PG.postpartumAlerts(s, day).map(alertHTML).join('')}
    ${[pp.bleedingNote, pp.moodNote, pp.checkNote, pp.periodsNote, pp.yearNote].filter(Boolean).map(t => `<p class="small">${esc(t)}</p>`).join('')}
    <p class="muted small">Switch on "Bleeding after birth" and "Pain where you are healing" in settings to log them.</p>
    ${warnList('cyPpWarn', pp.warningIntro, pp.warningSigns)}
    <div class="btn-row"><button class="linkbtn" type="button" data-act="ppEnd">Turn off postpartum mode</button><button class="linkbtn" type="button" data-act="pregDelete">Delete my pregnancy records</button></div>
    ${srcList(pp.sources)}</div>`);
  const last = s.pregnancies?.at(-1);
  if (!p && !pp && last?.outcome === 'ended' && !last.ackd && diffDays(last.endDate, today) <= 14) out.push(`<div class="card stack" id="cyPregEnded" role="status"><p class="small">We're so sorry. Pregnancy mode is off. If you'd like support, your midwife or doctor can help, as can a pregnancy loss support charity, or someone you trust. Your period estimates will start again from your next period, and Zara's check-ins are paused until then.</p><button class="ghost" type="button" data-act="pregEndedAck">OK</button></div>`);
  return out.join('');
}

const whoNow = () => { try { return midlifeWho?.() || {}; } catch { return {}; } }; // unknown: not offered
/** Redraw only the check while she taps, so the page never jumps. */
function drawScore() { const el = root.querySelector('#cyScore'); if (el) el.outerHTML = scoreCardHTML(repo.read(), now().today, whoNow(), ssDraft); }
function midlifeHTML(s, today) {
  const o = midlifeObservations(s, today); if (!o) return '';
  const rows = o.applicable ? [o.variability.text, o.longGap.text, o.sinceLastPeriod?.text].filter(Boolean) : [o.why];
  return `<div class="card stack" id="cyMidlife"><span class="eyebrow">Perimenopause and menopause</span>
    <p class="small">${esc(MIDLIFE_INTRO)}</p>
    ${o.alerts.map(a => `<p class="small cy-alert" role="alert"><b>${esc(a)}</b></p>`).join('')}
    <div class="list">${rows.map(r => `<p class="small">${esc(r)}</p>`).join('')}</div>
    <p class="muted small">Track symptoms such as hot flushes, sleep, concentration or aches by switching them on in settings below. The doctor summary includes them.</p>
    <div class="stack" id="cyMidlifeFlags"><b class="small">See a doctor if you notice</b><ul class="issues">${o.redFlags.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <details><summary class="linkbtn">Where this comes from</summary><p class="muted small">Wording awaiting clinician review.</p><ul class="issues small">${MIDLIFE_SOURCES.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.authors)} ${esc(x.title)}. ${esc(x.journal)}.</a> <span class="muted">${esc(x.used)}</span></li>`).join('')}</ul></details></div>`;
}

/* Comfort suggestions that learn what helps her (js/cycle/comfort.js, flag comfortSuggestions). Wording is a
   placeholder awaiting clinician review; warning signs come first when pain is severe. */
function comfortHTML(s, today) {
  const g = comfortSuggestions(s, today), pend = pendingComfortQuestions(s, today);
  if (!g && !pend.length) return '';
  const flagsHTML = `<div class="stack" id="cyComfortFlags"><b class="small">See a doctor if you notice</b><ul class="issues">${(g?.redFlags || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  const ask = pend.length ? `<div class="stack" id="cyComfortAsk">${pend.map(t => `<div class="row cy-row"><b class="small">Did ${esc(t.label.toLowerCase())} help? <span class="muted">(${human(t.date)})</span></b><div class="btn-row">${Object.entries(ANSWERS).map(([k, l]) => `<button class="ghost" type="button" data-act="comfortAnswer" data-id="${esc(t.id)}" data-ans="${k}">${l}</button>`).join('')}</div></div>`).join('')}</div>` : '';
  const opts = g ? g.options.map(o => `<div class="row cy-row"><div><b>${esc(o.label)}</b><p class="small">${esc(o.text)}</p>${o.own.answered ? `<p class="muted small">Your record: ${esc(o.own.text)}</p>` : ''}</div>
      <button class="ghost" type="button" data-act="comfortTry" data-opt="${esc(o.id)}">I'll try this</button></div>`).join('') : '';
  return `<div class="card stack" id="cyComfort"><span class="eyebrow">Comfort</span>
    ${g?.severe ? flagsHTML : ''}${ask}${opts ? `<div class="list">${opts}</div>` : ''}${g && !g.severe ? flagsHTML : ''}
    ${g ? `<p class="muted small">${esc(g.note)}</p><details><summary class="linkbtn">Where this comes from</summary>${REVIEW_STATUS === 'awaiting_clinician_review' ? '<p class="muted small">Wording awaiting clinician review.</p>' : ''}<ul class="issues small">${g.options.map(o => `<li><b>${esc(o.label)}:</b> ${o.evidence.map(e => `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.label)}</a>`).join('; ')}</li>`).join('')}</ul></details>` : ''}</div>`;
}

/* Summary for a doctor: built from the person's own entries on request (js/cycle/summary.js). Shown here, printable,
   or saved as a local text file. Nothing is sent or stored; a printed or saved copy is not encrypted. */
/* One page for a doctor (js/cycle/summary.js reportPage). What she sees here, line for line, is what Share, Print and Save give out. */
function summaryHTML(s, today) {
  page = reportPage(clinicianSummary(s, { today, months: summaryMonths })); const tag = { title: 'h3', h: 'h4', p: 'p', row: 'p' };
  return `<div class="card stack" id="cySummary"><span class="eyebrow cy-noprint">Report for a doctor</span>
    <article class="cy-page" id="cyPage" aria-label="Preview of the page">${page.lines.map(l => `<${tag[l.k]} class="${l.k}">${esc(l.t)}</${tag[l.k]}>`).join('')}</article>
    <div class="btn-row cy-noprint"><button class="cta" type="button" data-act="shareSummary">Share</button><button class="ghost" type="button" data-act="printSummary">Print</button><button class="ghost" type="button" data-act="downloadSummary">Save as text file</button><button class="ghost" type="button" data-act="closeSummary">Close</button></div>
    <p class="muted small cy-noprint" style="margin:0">Nothing leaves this phone until you share it. A copy you share or save isn't encrypted.</p></div>`;
}

function insightHTML(s, today) {
  const p = insightForToday(s, today); if (!p) return '';
  return `<div class="card" id="cyInsight"><span class="eyebrow">From your own logs</span><p>${esc(p.text)} Would a check-in reminder help?</p>
    <div class="btn-row"><button class="ghost" type="button" data-act="patternReminder" data-key="${esc(p.key)}">Remind me next cycle</button><button class="ghost" type="button" data-act="dismissInsight" data-key="${esc(p.key)}">Dismiss</button></div></div>`;
}

function phaseHTML(s, today, tempShift, est) {
  const p = phaseInfo(s, today, { tempShift, estimate: est });
  return `<div class="card" id="cyPhase"><span class="eyebrow">Phase${p.status === 'estimate' ? ' · estimate' : ''}</span><h2 class="display h2">${esc(p.label)}</h2><p class="small">${esc(p.text)}</p></div>`;
}

function historyHTML(s) {
  const cs = M.cycles(s);
  const periods = [...s.periods].reverse().map(p => `<div class="row cy-row" data-pid="${esc(p.id)}"><div class="grid2">
      <label class="field">Start<input type="date" data-edit="start" value="${p.start}"></label><label class="field">End<input type="date" data-edit="end" value="${p.end || ''}"></label></div>
      <div class="stack" style="flex:0 0 auto"><label class="check small"><input type="checkbox" data-edit="missedBefore" ${p.missedBefore ? 'checked' : ''}> Missed a log before this</label>
      ${cs.find(c => c.nextStart === p.start && !c.usable && !p.missedBefore) ? `<label class="check small"><input type="checkbox" data-edit="lengthConfirmed" ${p.lengthConfirmed ? 'checked' : ''}> Gap before is correct</label>` : ''}
      <button class="linkbtn" type="button" data-act="deletePeriod">Delete</button></div></div>`).join('');
  const cyc = cs.slice(-8).reverse().map(c => `<div class="row"><div>${human(c.start)} → ${human(c.nextStart)}</div><span class="r">${c.length} days${c.usable ? '' : ' · not used'}</span></div>`).join('');
  const lastStart = s.periods.at(-1)?.start, t = localToday();
  const current = lastStart && (!cs.length || cs.at(-1).nextStart === lastStart) ? [{ start: lastStart, length: diffDays(lastStart, t) + 1, current: true }] : [];
  const syms = [...cs.slice(-4), ...current].reverse().map(c => {
    const e = []; for (let i = 0; i < c.length; i++) { const day = s.days[addDays(c.start, i)]; if (!day) continue; const parts = Object.entries(day).filter(([k]) => k in M.CATEGORIES || k === 'bleeding' || M.EXTRA_FIELDS.includes(k) || (k === 'lh' && forPerson(flags(), s).lhTests)).map(([k, v]) => `${k === 'bleeding' ? v : k === 'flow' ? `flow ${M.FLOW[v].toLowerCase()}` : k === 'flowImpact' ? `bleeding got in the way: ${v}` : k === 'painImpact' ? `pain stopped usual things: ${v}` : k === 'keepFluids' ? `can keep drinks down: ${v}` : k === 'lh' ? `LH test ${M.LH_RESULTS[v].toLowerCase()}` : M.CATEGORIES[k].label.toLowerCase() + ' ' + v}`); if (parts.length) e.push(`d${i + 1}: ${parts.join(', ')}`); }
    return `<div class="row"><div><b>${human(c.start)}${c.current ? ' (current)' : ''}</b><div class="muted small">${e.length ? esc(e.join(' · ')) : 'No day logs in this cycle'}</div></div></div>`;
  }).join('');
  return `<details class="card" id="cyHistory"><summary><span class="eyebrow">Your history</span></summary><div class="stack" style="margin-top:10px">
    <b class="small">Periods (edit to correct)</b><div class="list">${periods || '<p class="empty">No periods logged yet.</p>'}</div>
    <b class="small">Cycles</b><div class="list">${cyc || '<p class="empty">A cycle appears once two starts are logged.</p>'}</div>
    <b class="small">Day logs by cycle</b><div class="list">${syms || '<p class="empty">Nothing yet.</p>'}</div></div></details>`;
}

function patternsHTML(s, today, f) {
  const st = patternStatus(s); if (!st.length) return '';
  const rows = st.map(x => x.status === 'found' ? x.patterns.map(p => `<div class="row cy-row"><div><b>${esc(p.text)}</b><p class="muted small">${esc(evidenceText(p))}</p>${s.dismissed[p.key] ? '<span class="muted small">Dismissed</span>' : `<div class="btn-row"><button class="linkbtn" type="button" data-act="patternReminder" data-key="${esc(p.key)}">Remind me</button><button class="linkbtn" type="button" data-act="dismissInsight" data-key="${esc(p.key)}">Dismiss</button></div>`}</div></div>`).join('')
    : `<div class="row cy-row"><div><b>${esc(M.CATEGORIES[x.category].label)}: ${x.status === 'insufficient' ? 'not enough data' : 'no consistent pattern'}</b><p class="muted small">${esc(x.why)}</p></div><button class="linkbtn" type="button" data-act="checkinReminder">Daily check-in</button></div>`).join('');
  const fcOn = f.symptomForecast && !M.estimatesHidden(s), fc = fcOn ? forecastCheckins(s, today) : [];
  return `<div class="card" id="cyPatterns"><span class="eyebrow">Your patterns · research, unvalidated</span><div class="list">${rows}</div>
    <p class="muted small">Observations from your own complete cycles only, never a prediction of how you will feel. This is an unvalidated research feature: in synthetic tests, about 1 in 4 people with no real pattern still got one, so a finding may be chance.</p>
    ${fcOn ? `<p class="small"><b>Experimental:</b> ${fc.length ? esc(`past logs suggest a check-in about ${[...new Set(fc.map(x => M.CATEGORIES[x.category].label.toLowerCase()))].join(', ')} around ${human(fc[0].date)}.`) : 'nothing to suggest this week.'}</p>` : ''}</div>`;
}

function remindersHTML(s, est, today, nowMin) {
  if (!s.consent.reminders) return `<div class="card stack" id="cyReminders"><span class="eyebrow">Reminders · off</span><p class="small">Optional. Neutral wording by default. Nothing is sent or shared.</p><button class="ghost" type="button" data-act="remindersOn">Turn on reminders</button></div>`;
  const list = s.reminders.map(r => { const n = nextFire(r, s, { today, nowMin, estimate: est });
    return `<div class="row cy-row" data-rid="${r.id}"><div><b>${esc(kindLabel(r.kind, s.settings))}</b><div class="muted small">${n.next ? `Next: ${human(n.next.date)} ${n.next.time}${n.next.shiftedForQuietHours ? ' (moved for quiet hours)' : ''}` : esc(n.why)}</div><div class="muted small">${esc(n.why === 'Paused.' ? '' : n.why)}</div></div>
      <div class="stack" style="flex:0 0 auto"><input type="time" data-rtime value="${r.time}"><button class="linkbtn" type="button" data-act="pauseRem">${r.pausedUntil && r.pausedUntil >= today ? 'Resume' : 'Pause 7 days'}</button><button class="linkbtn" type="button" data-act="delRem">Delete</button></div></div>`; }).join('');
  const q = s.settings.quietHours;
  return `<div class="card stack" id="cyReminders"><span class="eyebrow">Reminders</span><div class="list">${list || '<p class="empty">No reminders.</p>'}</div>
    <div class="grid2"><label class="field">Add<select id="cyRemKind"><option value="dailyLog">Daily log</option><option value="weeklyLog">Weekly check-in (Mondays)</option><option value="periodCheck">${M.estimatesHidden(s) ? 'If my period is late' : 'When my range begins'}</option>${flags().companion ? `<option value="companion">${esc(companionName(s))} check-in on my period days</option>` : ''}</select></label><label class="field">Time<input type="time" id="cyRemTime" value="09:00"></label></div>
    <button class="ghost" type="button" data-act="addRem">Add reminder</button>
    <div class="grid2"><label class="field">Quiet from<input type="time" id="cyQs" value="${q.start}"></label><label class="field">Quiet until<input type="time" id="cyQe" value="${q.end}"></label></div>
    <label class="check"><input type="checkbox" id="cyLockDetail" ${s.settings.lockScreenDetail ? 'checked' : ''}> Show what the reminder is about on the lock screen (off = "You have a check-in")</label>
    <div class="btn-row"><button class="ghost" type="button" data-act="pauseAll">${s.settings.remindersPausedUntil && s.settings.remindersPausedUntil >= today ? 'Resume all' : 'Pause all 7 days'}</button><button class="ghost" type="button" data-act="notifPerm">Allow notifications</button><button class="ghost" type="button" data-act="remindersOff">Turn off &amp; delete reminders</button></div>
    <p class="muted small">Times follow your phone's current time zone. With no server, reminders can't arrive while the app is closed.</p></div>`;
}

function wearableHTML(s, today, f, tempShift) {
  const ds07 = new SwlDs07Adapter(), hume = new HumeBandAdapter();
  if (!s.consent.wearable) return `<div class="card stack" id="cyWearable"><span class="eyebrow">Wearable · off</span><p class="small">Optional. Keeps nightly wrist temperature and heart summaries. Can't detect a period or change your estimate.</p>
    <button class="ghost" type="button" data-act="wearableOn">${canReadHealth() ? `Turn on and read wrist temperature from ${esc(healthStoreName())}` : 'Turn on and connect demo device (synthetic data)'}</button><details><summary class="linkbtn small">Other devices</summary><p class="muted small"><b>${esc(ds07.displayName)}:</b> ${esc(ds07.status)}</p><p class="muted small"><b>${esc(hume.displayName)}:</b> ${esc(hume.status)}</p></details></div>`;
  const dev = s.wearable.devices[0], from = addDays(today, -7), tbl = nightTable(s.wearable.nights, from, addDays(today, -1));
  const hr = new Map(s.wearable.nights.filter(n => n.metric === 'heart_rate').map(n => [n.night, n]));
  return `<div class="card stack" id="cyWearable"><span class="eyebrow">Wearable · last 7 nights</span>
    ${dev ? `<p class="small"><b>${esc(dev.model)}</b> · firmware ${esc(dev.firmware)} · ${dev.verified ? 'verified' : dev.adapter === 'health' ? '<b>worked out by your band, ring or watch (vendor-derived); not checked against a reference device</b>' : '<b>synthetic demo, not your measurements</b>'}</p>` : '<p class="small">No device connected.</p>'}
    <div class="kv" id="cyNights">${tbl.map(n => `<span>${human(n.night)}</span><span>${n.status === 'ok' ? `${n.value.toFixed(2)} °C${hr.get(n.night)?.value ? ` · ${Math.round(hr.get(n.night).value)} bpm` : ''}` : n.status === 'no_data' ? 'No data' : n.status === 'insufficient_wear' ? 'Too little wear' : 'No usable data'}${n.rejected ? ` · ${n.rejected} rejected` : ''}${(n.flags || []).filter(x => ['tz_change', 'device_change', 'firmware_change'].includes(x)).map(x => ' · ' + ({ tz_change: 'time zone changed', device_change: 'new device', firmware_change: 'new firmware' })[x]).join('')}</span>`).join('')}</div>
    <p class="muted small">${esc(METRICS.skin_temp.note)} Raw values as reported by the device; heart-rate variability is vendor-derived. Gaps are never filled in.</p>
    ${f.temperatureResearch && !M.topicsHidden(s) ? `<p class="small" id="cyShift"><b>Research:</b> ${esc(tempShift?.detected ? `A sustained rise in wrist skin temperature was seen from ${human(tempShift.firstHighNight)}. This may be consistent with ovulation having already happened. It is not proof, it is not a warning in advance, and it is not used for your period estimate.` : tempShift?.why || 'No data.')}</p>` : ''}
    <div class="btn-row"><button class="ghost" type="button" data-act="syncWearable">${dev?.adapter === 'health' ? 'Read again' : 'Sync demo data'}</button><button class="ghost" type="button" data-act="wearableOff">Disconnect &amp; delete wearable data</button></div>
    <p class="muted small"><b>${esc(ds07.displayName)}:</b> ${esc(ds07.status)}</p><p class="muted small"><b>${esc(hume.displayName)}:</b> ${esc(hume.status)}</p></div>`;
}

// "Use this for my plan?" (23 Dec 2026). Shown at the top once she has said something the plan could work around
// (pregnant, recovering after a birth, breastfeeding) and has not answered yet. Two plain buttons, neither chosen for
// her. Afterwards the choice lives in Settings below, where she can change it.
const planRelevant = s => !!(s.situation?.pregnant || s.situation?.postpartum || (s.setup?.affects || []).some(k => ['pregnant', 'breastfeeding', 'recentBaby'].includes(k)));
function planUseHTML(s, perm) {
  if (perm !== 'new' || !planRelevant(s)) return '';
  return `<div class="card stack cy-ask" id="cyPlanUse" role="group" aria-label="Use this for my plan?"><b>Should your plan work around this?</b>
    <p class="muted small">If yes, your training, food, supplement and test suggestions use your cycle, on this phone. An urgent warning sign you log there pauses exercise. If no, only pregnancy, birth and breastfeeding are used, to keep you safe. Your coach does not see your cycle.</p>
    <div class="btn-row"><button class="cta" type="button" data-act="planYes">Yes, adapt my plan</button><button class="ghost" type="button" data-act="planNo">No, only for safety</button></div></div>`;
}
/* ---------- A long gap: ask, never assume (25 Dec 2026, Twin brief 08) ----------
   Shown when the Cycle log's own check finds 90 days or more since the last logged start (js/cycle/doctorchecks.js,
   which already leaves out pregnancy, after a birth, hormonal contraception and perimenopause). First her private
   answer; then, only after her "No", the named permission. The doctor card below keeps its own line either way. */
function gapOpen(s, today) { try { const dc = doctorChecks(s, today); return !!dc?.applicable && dc.checks.some(c => c.id === 'noPeriod'); } catch { return false; } }
function gapAskHTML(s, today) {
  if (!gapOpen(s, today)) return '';
  const ans = M.gapAnswer(s, today), use = M.gapUse(s);
  if (ans == null) return `<div class="card stack cy-ask" id="cyGapAsk" role="group" aria-label="Did you have a period?"><b>No period has been logged for 3 months or more. Did you have one in that time?</b>
    <p class="muted small">A day without an entry only means nothing was logged. Your answer stays in Cycle.</p>
    <div class="btn-row"><button class="ghost" type="button" data-act="gapHad">Yes, I had a period</button><button class="ghost" type="button" data-act="gapNone">No, I have not</button></div></div>`;
  if (ans === 'had') return `<div class="card stack" id="cyGapAsk"><p class="small" style="margin:0">You said you had a period that is not logged yet. Add its first day in the Log card when you can. Nothing else changes.</p>
    <button class="linkbtn" type="button" data-act="gapClear">Change my answer</button></div>`;
  if (M.planPermission(s) === 'no') return ''; // she said no to using Cycle for her plan: not asked again here. The doctor card keeps its line
  return `<div class="card stack cy-ask" id="cyGapAsk" role="group" aria-label="Use this for my calorie target?"><p class="small" style="margin:0">You said no period has come for 3 months or more. That is worth a doctor's check. Eating enough for your training matters too.</p>
    ${use === 'new' ? `<b>Should your calorie target take this into account?</b>
    <p class="muted small">If yes, a calorie cut is paused and your target moves to your everyday level until a period is logged or you change this. Only that yes or no is used for this. Your coach sees your target, not the reason.</p>
    <div class="btn-row"><button class="cta" type="button" data-act="gapUseYes">Yes, pause my calorie cut</button><button class="ghost" type="button" data-act="gapUseNo">No, keep it private</button></div>`
    : `<p class="muted small" style="margin:0">${use === 'yes' ? 'Your calorie target takes this into account.' : 'Kept private. Your calorie target does not use this.'}</p>
    <div class="btn-row">${use === 'yes' ? '<button class="ghost" type="button" data-act="gapUseNo">Stop using this for my calorie target</button>' : '<button class="ghost" type="button" data-act="gapUseYes">Use this for my calorie target</button>'}</div>`}
    <button class="linkbtn" type="button" data-act="gapClear">Change my answer</button></div>`;
}
/* ---------- Food, training and the Twin (29 Dec 2026, QK) ----------
   Asked once, on the first day she logs something it would act on. One yes, then it runs by itself. */
function linkAskHTML(s, today, adult, planPerm, cst, cut) {
  const d = s.days[today] || {}; if (!adult || cst.paused || planPerm === 'no' || M.linkUse(s) !== 'new' || (planPerm === 'new' && planRelevant(s))) return '';
  if (!((cut && (d.cravings === 'strong' || d.appetite === 'more')) || d.energy === 'low' || d.pain === 'moderate')) return '';
  return `<div class="card stack cy-ask" id="cyLinkAsk" role="group" aria-label="Join Cycle to your plan?"><b>Join Cycle to your food and your Twin?</b>
    <p class="muted small">On hungry days around your period, a calorie cut waits. Then your usual plan comes back. Your Twin hears only that today is a harder day or that food is held. No dates or logs. Your coach sees your usual target.</p>
    <div class="btn-row"><button class="cta" type="button" data-act="linkYes">Yes, join them</button><button class="ghost" type="button" data-act="linkNo">No, keep it private</button></div></div>`;
}
const linkSettingHTML = s => { if (whoNow().adult !== true || M.planPermission(s) === 'no') return ''; const on = M.linkUse(s) === 'yes'; return `<div class="stack" id="cyLinkSetting"><b class="small">Join Cycle to food and your Twin</b><p class="muted small">${on ? 'On. On hungry days around your period, a calorie cut waits, then your usual plan comes back.' : 'Off. Hungry days do not change your calories.'}</p>
    <button class="ghost" type="button" data-act="${on ? 'linkNo' : 'linkYes'}">${on ? 'Stop joining them' : 'Join them'}</button></div>`; };
function planSettingHTML(s) {
  const perm = M.planPermission(s), only = onlyWords(s);
  return `<div class="stack" id="cyPlanSetting"><b class="small">Use Cycle for my plan</b><p class="muted small">${perm === 'yes' ? 'On. Your plan and other pages use your cycle, on this phone. An urgent warning sign you log there pauses exercise.' : perm === 'no' ? `Off. ${only}` : `Not answered yet. Your plan and other pages use your cycle, on this phone. If you say no: ${only.charAt(0).toLowerCase()}${only.slice(1)}`}</p>
    <div class="btn-row">${perm === 'yes' ? '' : '<button class="ghost" type="button" data-act="planYes">Use Cycle for my plan</button>'}${perm === 'no' ? '' : '<button class="ghost" type="button" data-act="planNo">Stop using Cycle for my plan</button>'}</div></div>`;
}
/** After a no (QK, 29 Dec 2026). With "Hide sex and pregnancy topics" on, the same promise without the word. */
const onlyWords = s => (M.topicsHidden(s) ? 'Only your safety answers are used, to keep you safe.' : 'Only pregnancy, birth and breastfeeding are used, to keep you safe.');

function situationHTML(s, f = {}) {
  const pm = !!f.pregnancyMode, off = M.topicsHidden(s), hide = k => (pm || off) && (k === 'pregnant' || k === 'postpartum'); // pregnancy mode replaces the two ticks
  const form = pm && !off && !s.pregnancy && !s.situation.pregnant ? `<div class="stack" id="cyPregStart"><b class="small">Pregnancy mode</b>
      <p class="muted small">Pregnant? Use the due date from your midwife or doctor if you have one. If not, enter the first day of your last period and the app adds 280 days (ACOG). Period estimates pause while you're pregnant.</p>
      <div class="grid2"><label class="field">Due date<input type="date" id="cyPregDue"></label><label class="field">Or first day of last period<input type="date" id="cyPregLmp"></label></div>
      <button class="ghost" type="button" data-act="pregStart">Start pregnancy mode</button>
      ${s.postpartum ? '' : `<p class="muted small">Already had your baby?</p><div class="grid2"><label class="field">Birth date<input type="date" id="cyPpBirth"></label><button class="ghost" type="button" data-act="ppStart">Start postpartum mode</button></div>`}</div>` : '';
  return `<details class="card" id="cySituation"><summary><span class="eyebrow">Situations that change how cycles work</span></summary><div class="stack" style="margin-top:10px">${form}
    <p class="muted small">Optional. ${off ? 'Used only to add caveats and pause estimates.' : 'Used only to add caveats, pause estimates in pregnancy and hide phase information.'}</p>
    ${Object.entries(M.SITUATIONS).filter(([k]) => !hide(k)).map(([k, v]) => `<div class="btn-row" style="align-items:center"><label class="check"><input type="checkbox" data-sit="${k}" ${s.situation[k] ? 'checked' : ''}> ${esc(v.label)}</label>${(s.situationLog || []).some(e => e.key === k) ? `<button class="linkbtn" type="button" data-act="eraseSit" data-key="${k}">Delete (entered by mistake)</button>` : ''}</div>`).join('')}
    <p class="muted small">Unticking records a change from that day. "Delete" removes the entry and its history, as if it was never entered.</p></div></details>`;
}

function settingsHTML(s, f) {
  return `<details class="card" id="cySettings"><summary><span class="eyebrow">Settings, export &amp; delete</span></summary><div class="stack" style="margin-top:10px">
    <label class="field">How often may ${esc(companionName(s))} ask you questions?<select id="cyAskLevel">${ASK_LEVELS.map(l => `<option value="${l}" ${askLevel(s) === l ? 'selected' : ''}>${l === 'light' ? 'Light: only before my period and on its first day' : 'Normal'}</option>`).join('')}</select></label>
    ${simple() ? '' : '<p class="muted small">At most one check-in a day. After a few "Not now" taps in a row, questions come less often until you answer again.</p>'}
    <label class="check"><input type="checkbox" id="cyHideEst" ${M.estimatesHidden(s) ? 'checked' : ''}> <span><b>Hide estimates</b> <span class="muted small">${simple() ? '' : 'Show only what you logged. '}No expected dates here or in reminders.</span></span></label>
    <label class="check"><input type="checkbox" id="cyHideTopics" ${s.settings?.hideTopics === true ? 'checked' : ''}> <span><b>Hide sex and pregnancy topics</b> <span class="muted small">${M.topicsPaused(s) ? 'Waits while you are pregnant or after a birth, so your warnings stay.' : 'Warnings always stay. Turn this off to add a pregnancy.'}</span></span></label>
    ${planSettingHTML(s)}${linkSettingHTML(s)}
    <b class="small">Symptom categories (each is optional)</b>
    ${catRows(s, Object.entries(M.CATEGORIES).filter(([, c]) => !c.group))}
    ${[['pregnancy', 'Pregnancy symptoms', s.situation?.pregnant], ['postpartum', 'After the birth', s.postpartum]].map(([g, title, active]) => { if (M.topicsHidden(s)) title = 'Switched on earlier'; const cs = Object.entries(M.CATEGORIES).filter(([k, c]) => c.group === g && ((f.pregnancyMode && active) || M.categoryOn(s, k))); return cs.length ? `<b class="small">${title}</b>${catRows(s, cs)}` : ''; }).join('')}
    ${(() => { const mid = Object.entries(M.CATEGORIES).filter(([k, c]) => c.group === 'midlife' && ((f.midlifeMode && s.situation?.perimenopause) || M.categoryOn(s, k))); return mid.length ? `<b class="small">Perimenopause and menopause symptoms</b>${catRows(s, mid)}` : ''; })()}
    <p class="muted small">Turning a category off stops collecting it. You'll be asked whether to delete what you logged.</p>
    <b class="small">Optional features</b>
    ${['phaseEducation', ...(M.topicsHidden(s) ? [] : ['pregnancyMode']), 'midlifeMode', 'comfortSuggestions', ...(researchState(s) === 'yes' ? ['patternInsights', 'symptomForecast', 'temperatureResearch', 'temperatureEstimate', ...(M.topicsHidden(s) ? [] : ['lhTests']), 'planAhead'] : [])].map(k => `<label class="check"><input type="checkbox" data-flag="${k}" ${f[k] ? 'checked' : ''}> <span><b>${esc(FLAG_DEFS[k].label)}</b> <span class="muted small">${esc(simple() ? flagText(FLAG_DEFS[k]) : FLAG_DEFS[k].desc)}</span></span></label>`).join('')}
    ${researchHTML(s)}
    ${f.companion ? `<div class="stack" id="cyCompanionNameRow"><label class="field">Your companion's name<input id="cyCompanionName" maxlength="20" autocomplete="off" value="${esc(companionName(s))}"></label><button class="ghost" type="button" data-act="companionName">Save name</button><p class="muted small">${simple() ? '' : 'Letters, spaces, apostrophes and hyphens, up to 20. '}Leave empty to go back to Zara.</p></div>` : ''}
    ${f.lhTests && !s.consent.lhTests && !M.topicsHidden(s) ? `<div class="stack" id="cyLhConsent"><b class="small">Ovulation test (LH) results · research</b><p class="muted small">Optional. Record home ovulation test results exactly as you read them. The app doesn't interpret them, doesn't use them for your estimate and doesn't give fertility advice. Not contraception.</p><button class="ghost" type="button" data-act="lhOn">Turn on ovulation test logging</button></div>` : ''}
    ${s.consent.lhTests ? '<button class="ghost" type="button" data-act="lhOff">Turn off &amp; delete ovulation test results</button>' : ''}
    <b class="small">Report for a doctor</b>
    <p class="muted small">${simple() ? '' : 'Your logged periods, flow, cycle lengths and the symptoms you switched on, as plain figures, plus anything in them worth raising with a doctor. '}No estimates. Made only when you ask; nothing is sent.</p>
    <div class="btn-row"><label class="field">Covering<select id="cySumMonths">${SUMMARY_MONTHS.map(m => `<option value="${m}" ${m === 12 ? 'selected' : ''}>Last ${m} months</option>`).join('')}</select></label><button class="ghost" type="button" data-act="summary">Make report</button></div>
    ${s.comfort?.tries?.length ? '<button class="ghost" type="button" data-act="deleteComfort">Delete my comfort records</button>' : ''}
    <div class="btn-row"><button class="ghost" type="button" data-act="export">Export my data</button><button class="ghost" type="button" data-act="deleteAll">Delete all cycle data</button></div>
    ${restoreHTML(s)}
    <p class="muted small">Deleting removes your records and destroys the encryption key on this device. It can't reach files you exported or device backups made earlier (they hold encrypted data, but may also hold the key).</p>
    <details><summary class="linkbtn">Consent record</summary><ul class="issues">${s.consent.log.map(l => `<li>${esc(l.at.slice(0, 10))}: ${esc(l.change)}</li>`).join('')}</ul></details></div></details>`;
}

/* Research permission, apart from tracking (21 Dec 2026, QK 4.7 brief Batch 1 item 2). */
function researchHTML(s) {
  const st = researchState(s), names = RESEARCH_FLAGS.map(k => FLAG_DEFS[k].label.replace(/ \((research|experimental)\)/i, '')).join(', ');
  const head = `<b class="small">Research features · ${st === 'yes' ? 'allowed' : st === 'new' ? 'not asked yet' : st === 'withdrawn' ? 'you withdrew' : 'you said no'}</b>`;
  const what = `<p class="muted small">${esc(names)}. They are unvalidated and run only on this phone, on your own logs. Tracking your periods does not need this, and saying no changes nothing else.</p>`;
  return `<div class="stack" id="cyResearch">${head}${what}${st === 'yes'
    ? '<button class="ghost" type="button" data-act="researchNo">Withdraw research permission</button><p class="muted small">Withdrawing turns these off. Your period and symptom logs are kept.</p>'
    : '<button class="ghost" type="button" data-act="researchYes">Allow research features</button>'}</div>`;
}
let symPick = false; // the picker stays open while she is choosing (30 Dec 2026: the Symptoms button led to "off, see settings")
const pickRows = s => `<div class="grid2">${Object.entries(M.CATEGORIES).filter(([, c]) => !c.group).map(([k, c]) => `<label class="check"><input type="checkbox" data-cat="${k}" ${M.categoryOn(s, k) ? 'checked' : ''}> ${esc(c.label)}</label>`).join('')}</div>`;
const catRows = (s, list) => list.map(([k, c]) => `<label class="check"><input type="checkbox" data-cat="${k}" ${M.categoryOn(s, k) ? 'checked' : ''}> <span><b>${c.label}</b> <span class="muted small">${esc(simple() ? mustStay(c.why) : c.why)}</span></span></label>`).join('');

/* ---------- iPhone: her reminders as local notifications, so they arrive with the app closed (js/localnotify.js) ---------- */
// The next 7 days of every reminder she switched on, after quiet hours and pauses, re-planned after every change. The lock
// screen shows the same neutral text as below unless she chose more detail. Turning tracking off cancels them (app.js).
function syncCycleNative(s) {
  const f = flags(); let items = [];
  if (f.cycleTracking && s && M.hasConsent(s) && s.consent.reminders) {
    const { today } = now(), est = estimateNext(s, today), to = addDays(today, 7);
    const occ = s.reminders.filter(r => r.kind !== 'companion' || f.companion).flatMap(r => reminderSchedule(r, s, today, to, est));
    items = cyclePlan(occ, o => notificationContent(s.reminders.find(r => r.id === o.id), s.settings));
  }
  syncChannel('cycle', items);
}

/* ---------- Local notifications (only while the app is open) ---------- */
async function notifyDue() {
  if (!repo || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const s = repo.read(); if (!M.hasConsent(s)) return;
  const { today, nowMin } = now();
  for (const d of dueFiltered(s, { today, nowMin, estimate: estimateNext(s, today) })) {
    const tag = `${d.reminder.id}:${today}`; if (notified.has(tag)) continue; notified.add(tag);
    const c = lockText(notificationContent(d.reminder, s.settings)); // generic on the lock screen unless she chose detail (decision H)
    try { const reg = await navigator.serviceWorker?.getRegistration?.(); reg ? reg.showNotification(c.title, { body: c.body, tag }) : new Notification(c.title, { body: c.body, tag }); } catch { /* ignore */ }
  }
}

/* ---------- Events ---------- */
const val = sel => root.querySelector(sel)?.value;
/** Take the printed copy off the page again. */
function endPrint() { document.body.classList.remove('cy-printing'); for (const q of ['#cyPrint', '#cyPrintCss']) document.querySelector(q)?.remove(); }
const fileName = ext => `${page.title.toLowerCase().replace(/ /g, '-')}.${ext}`;
function saveFile(blob, name) { const url = URL.createObjectURL(blob), l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); setTimeout(() => { URL.revokeObjectURL(url); l.remove(); }, 1000); }
/** The month on screen (the calendar shows this month when the one she was looking at is out of reach). */
const shownMonth = () => { const t = now().today, b = (ticks ? tickBounds : monthBounds)(repo.read(), t); return calMonth && calMonth >= b.min && calMonth <= b.max ? calMonth : monthOf(t); };
/** A redraw replaces the button she was on: put the keyboard and the screen reader back where she was working. */
const focusOn = q => root.querySelector(q)?.focus?.({ preventScroll: true });
/** Start ticking. stay: keep the month she is looking at. */
const pageTop = () => { (root.closest('.screen') || root).scrollIntoView?.({ block: 'start' }); globalThis.scrollTo?.(0, 0); };
function openLog() { if (!reveal(root.querySelector('#cyLog'))) return; logPage(root, true); pageTop(); root.querySelector('.cy-logback')?.focus?.({ preventScroll: true }); }
function closeLog() { logPage(root, false); const b = root.querySelector('#cyRest'); if (b) b.open = false; pageTop(); root.querySelector('[data-act="goLog"]')?.focus?.({ preventScroll: true }); }
function openTicks(stay = false) {
  ticks = newDraft(); tickAsk = null; calPick = null; if (!stay) calMonth = null;
  render(); reveal(root.querySelector('#cyCalendar'))?.scrollIntoView?.({ block: 'start' });
  root.querySelector('#cyCalendar [data-act=tickCancel]')?.focus?.({ preventScroll: true });
}
async function onClick(e) {
  if (e.target.closest('[data-cyexplore]')) { exploring = true; return renderCycle(); }
  const pick = e.target.closest('[data-cypick]');
  if (pick) { const sel = pick.parentElement.previousElementSibling.querySelector('select'); sel.value = sel.value === pick.dataset.cypick ? '' : pick.dataset.cypick; return drawPicks(); }
  const quick = e.target.closest('[data-cylikely]');
  if (quick) { const sel = pickSel(quick.dataset.cylikely); if (sel) sel.value = sel.value === quick.dataset.val ? '' : quick.dataset.val; return drawPicks(); }
  const cs = e.target.closest('[data-cysetup]');
  const cst2 = e.target.closest('[data-cystated]');
  if (cst2 && repo) { const k = cst2.dataset.cystated, span = STATED_SPANS[k]; // read now, not inside the transaction
    return act(s => { if (s.stated?.sleepBefore?.nights && `${s.stated.sleepBefore.nights.min}-${s.stated.sleepBefore.nights.max}` === k) clearStatedTiming(s, 'sleepBefore');
      else setStatedTiming(s, 'sleepBefore', { nights: { min: span.min, max: span.max } }, { tz: deviceTimeZone() }); }, 'Saved'); }
  if (cs && repo) { const q = cs.dataset.cysetup, v = cs.dataset.val; return act(s => CS.applySetup(s, nextSetup(s.setup || {}, q, v), M.setSituation), 'Saved'); }
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'resetStorage') { // recovery path (audit 1.4): works without an open repository
    if (!confirm('Reset cycle tracking on this device? Unreadable data and its key are deleted.')) return;
    await resetCycleStorage(await repoOpts()); channel?.postMessage('changed'); await reopen(); onLifeStage?.({ deleted: true }); toast('Cycle data reset'); return renderCycle();
  }
  if (!repo) return;
  // Snapshot EVERYTHING the action needs now, synchronously, when the person acts (finding 2b reported against 21317c5).
  // The repository transaction may wait for another tab's lock or be retried after a conflict; it must never read the
  // page again, because by then the person may have changed the date or the fields.
  const a = b.dataset.act, ds = { ...b.dataset }, snapDate = val('#cyDate'), date = () => snapDate;
  const pid = b.closest('[data-pid]')?.dataset.pid, rid = b.closest('[data-rid]')?.dataset.rid;
  const endFor = ds.id && root.querySelector(`#endFor-${CSS.escape(ds.id)}`) ? val(`#endFor-${CSS.escape(ds.id)}`) : undefined;
  const dayForm = a === 'saveDay' ? daySnapshot() : null, remKind = val('#cyRemKind'), remTime = val('#cyRemTime'), sumMonths = val('#cySumMonths');
  const run = {
    consent: async () => {
      if (!root.querySelector('#cyAgree')?.checked) return toast('Tick the box to agree first.');
      await act(s => M.giveConsent(s), 'Cycle tracking is on');
      if (!flags().cycleTracking) { setFlag('cycleTracking', true); exploring = false; onTracking?.(); } // her own agreement, in Cycle
      // "Not right now" at sign-up: open the mode she chose, ready to fill in (she still fills it in herself).
      const intent = onboardIntent(), sit = root.querySelector('#cySituation');
      if (sit && ['pregnant', 'postpartum', 'menopause'].includes(intent)) { reveal(sit); // opens the group it waits in too, only for her
        (root.querySelector('#cyPregStart') || sit).scrollIntoView?.({ block: 'center' }); }
    },
    zaraFirstSave: () => {
      const last = root.querySelector('#cyZaraLast')?.value, before = root.querySelector('#cyZaraBefore')?.value; // read now (finding 2b)
      if (!last) return toast('Pick the day your last period started.');
      return act((s, t) => { if (before && before >= last) throw new M.CycleError('INVALID_DATE');
        if (before) M.logPeriodStart(s, before, { today: t, source: 'companion' }); M.logPeriodStart(s, last, { today: t, source: 'companion' }); }, 'Saved. Thank you.');
    },
    zaraFirstSkip: () => act((s, t) => M.dismissPrompt(s, 'zaraFirst', t), 'No problem. Log your next period when it starts.'),
    logStart: () => act((s, t) => M.logPeriodStart(s, date(), { today: t }), 'Period start saved'),
    logStartToday: () => act((s, t) => M.logPeriodStart(s, t, { today: t }), 'Period start saved', () => { logOpen = false; }),
    logEndToday: () => act((s, t) => { const p = [...s.periods].reverse().find(x => x.start <= t && !x.end); if (!p) throw new M.CycleError('NOT_FOUND'); M.logPeriodEnd(s, p.id, t, { today: t }); }, 'Period end saved', () => { logOpen = false; }),
    // The front's "Log period": one row with today's button, or straight to the calendar when there is no such button (a question about it is already open, or it started today).
    logPeriod: () => { const row = root.querySelector('#cyLogChoice'); if (!row) return openTicks(); logOpen = row.hidden; row.hidden = !logOpen; b.setAttribute('aria-expanded', String(logOpen)); },
    // Ticking period days (js/cycle/ticks.js). Taps stay on the screen only; Save writes them in one go.
    tickOpen: () => openTicks(!!ds.stay),
    tickDay: () => { if (!ticks || tickAsk || ticksSaving) return; ticks = toggleTick(repo.read(), ticks, ds.date, now().today); b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); },
    tickBack: () => { if (ticksSaving) return; tickAsk = null; render(); focusOn('#cyCalendar [data-act=tickSave]'); },
    tickCancel: () => { if (ticksSaving) return; ticks = tickAsk = null; render(); reveal(root.querySelector('#cyCalendar')); focusOn('#cyCalendar [data-act=tickOpen]'); },
    tickSave: async () => { if (!ticks || ticksSaving) return;
      const draft = ticks, plan = planTicks(repo.read(), draft, now().today), key = planKey(plan);
      if (!plan.changed) { ticks = tickAsk = null; logOpen = false; render(); return focusOn('#cyCalendar [data-act=tickOpen]'); }
      if (plan.joins.length && !(ds.agreed && JSON.stringify(tickAsk) === JSON.stringify(plan.joins))) { tickAsk = plan.joins; render(); root.querySelector('#cyTickAsk')?.scrollIntoView?.({ block: 'nearest' }); return focusOn('#cyTickAsk button'); }
      ticksSaving = true; // a second tap, Cancel or another tick waits until this one is written
      try { await act((s, t) => { applyTicks(s, draft, { today: t, agreed: key }); }, 'Period dates saved', () => { ticks = tickAsk = null; logOpen = false; }); }
      finally { ticksSaving = false; }
      if (tickAsk) { tickAsk = null; render(); } // not saved: back to her ticks
      focusOn(ticks ? '#cyCalendar [data-act=tickSave]' : '#cyCalendar [data-act=tickOpen]'); },
    gridSym: () => { gridKey = ds.key; render(); root.querySelector(`#cyGrid [data-key="${CSS.escape(ds.key)}"]`)?.focus?.({ preventScroll: true }); },
    stageAsk: () => { stageAsk = stageAsk === ds.to || !askFor(repo.read(), ds.to, forPerson(flags(), repo.read()), whoNow()) ? null : ds.to; render(); root.querySelector(`#cyStage [data-to="${ds.to}"]`)?.focus?.({ preventScroll: true }); },
    stageNo: () => { stageAsk = null; render(); focusOn('#cyStage .cy-tile.on'); },
    stageHealth: () => { stageAsk = null; reveal(document.querySelector('#hpCard')); }, // the app's own data-go opens the page
    stageYes: () => { const f = forPerson(flags(), repo.read()), to = ds.to, ask = tilesFor(repo.read(), whoNow(), f).some(t => t.id === to) ? askFor(repo.read(), to, f, whoNow()) : null; stageAsk = null; if (!ask) return render();
      if (ask.kind === 'switch') return act(s => { switchStage(s, to); }, 'Saved. Your past logs are kept.').then(() => focusOn('#cyStage .cy-tile.on'));
      render(); const el = root.querySelector(ask.kind === 'card' ? '#cyPregnancy, #cyPostpartum, #cyMoreBox' : '#cyPregStart'); reveal(el)?.scrollIntoView?.({ block: 'center' }); el?.querySelector('input')?.focus?.({ preventScroll: true }); },
    logStartOn: () => act((s, t) => answerPeriodCheckIn(s, t, ds.date), 'Period start saved'),
    logStartPicked: () => { const d = root.querySelector('#cyCheckDate')?.value; if (!d) return; return act((s, t) => answerPeriodCheckIn(s, t, d), 'Period start saved'); },
    missedYes: () => act((s, t) => answerMissedLog(s, ds.id, true, { today: t }), 'Thanks. That gap won\'t be used as one cycle.'),
    missedNo: () => act((s, t) => answerMissedLog(s, ds.id, false, { today: t }), 'Thanks, noted. Your dates are saved as you entered them.'),
    gapReview: () => { const h = reveal(root.querySelector('#cyHistory')); if (!h) return; h.open = true; const row = h.querySelector(`[data-pid="${CSS.escape(ds.id)}"]`) || h; row.scrollIntoView?.({ block: 'center' }); row.querySelector?.('input[data-edit=start]')?.focus(); },
    gapConfirm: () => act((s, t) => confirmGap(s, ds.id, { today: t }), 'Confirmed. That gap is now used in your estimate.'),
    gapKeep: () => act((s, t) => dismissGapReview(s, ds.id, { today: t }), 'Kept out of your estimate. Your dates are unchanged.'),
    companionStartOn: () => act((s, t) => answerCheckIn(s, t, 'periodStarted', { date: ds.date, today: t }), 'Period start saved'),
    confirmStart: () => act((s, t) => M.logPeriodStart(s, ds.date, { today: t }), 'Period start saved'),
    wasSpotting: () => act((s, t) => M.logDay(s, ds.date, { bleeding: 'spotting' }, { today: t }), 'Saved as spotting'),
    logEnd: () => act((s, t) => { const p = [...s.periods].reverse().find(x => x.start <= date()); if (!p) throw new M.CycleError('NOT_FOUND'); M.logPeriodEnd(s, p.id, date(), { today: t }); }, 'Period end saved'),
    endPeriod: () => act((s, t) => M.logPeriodEnd(s, ds.id, endFor, { today: t }), 'Period end saved'),
    logSpotting: () => act((s, t) => M.logDay(s, date(), { bleeding: 'spotting' }, { today: t }), 'Spotting saved'),
    spottingToday: () => act((s, t) => answerSpotting(s, t), 'Spotting saved'),
    notYet: () => act((s, t) => answerNotYet(s, t), 'Noted for today'),
    dismissPrompt: () => act((s, t) => M.dismissPrompt(s, ds.key, t)),
    logBack: () => closeLog(),
    saveDay: () => act((s, t) => { const { impact, ...fields } = dayForm; M.logDay(s, snapDate, fields, { today: t });
      if (impact === undefined) return; // question not shown
      if (impact === null) { if (impactOn(s, snapDate) != null) deleteImpact(s, snapDate); }
      else if (impactOn(s, snapDate) !== impact) logImpact(s, snapDate, impact, { today: t, tz: deviceTimeZone(), source: 'typed' }); }, 'Saved', () => { if (simple()) closeLog(); }), // back to her page, where anything that matters about today is shown
    deletePeriod: () => act(s => M.deletePeriod(s, pid), 'Period deleted'),
    eraseSit: () => act(s => M.eraseSituation(s, ds.key), 'Deleted'),
    companionAnswer: () => {
      if (ds.ans === 'cramps') { const sev = root.querySelector('#cyCompanionSev'); if (sev) sev.hidden = false; return; }
      if (ds.ans === 'periodStarted') { const row = root.querySelector('#cyCompanionStart'); if (row) { row.hidden = false; return; } }
      if (ds.ans === 'other') { act((s, t) => answerCheckIn(s, t, 'other', { today: t })); reveal(root.querySelector('#cyLog'))?.scrollIntoView?.({ block: 'start' }); return; }
      return act((s, t) => answerCheckIn(s, t, ds.ans, { today: t }), ds.ans === 'fine' ? 'Glad to hear it' : ds.ans === 'periodStarted' ? 'Period start saved' : 'Saved. Take care of yourself today.');
    },
    companionSeverity: () => act((s, t) => answerCheckIn(s, t, 'cramps', { severity: ds.sev, today: t }), 'Saved. Take care of yourself today.'),
    companionDismiss: () => act((s, t) => dismissCompanion(s, t)),
    pmSave: () => { const vals = Object.fromEntries([...root.querySelectorAll('#cyPremenstrual [data-pmq]')].map(x => [x.dataset.pmq, x.value]).filter(([, v]) => v)); // read now
      if (!Object.keys(vals).length) return toast('Choose at least one answer, or tap Not now.');
      return act((s, t) => saveQuickLog(s, t, vals), 'Saved. Thank you.'); },
    pmNotNow: () => act((s, t) => dismissPremenstrual(s, t), 'No problem.'),
    pregStart: () => { const due = root.querySelector('#cyPregDue')?.value || undefined, lmp = root.querySelector('#cyPregLmp')?.value || undefined; return act((s, t) => PG.startPregnancy(s, { dueDate: due, lmp, today: t }), 'Pregnancy mode is on'); },
    ppStart: () => { const b = root.querySelector('#cyPpBirth')?.value; return act((s, t) => PG.startPostpartum(s, { birthDate: b, today: t }), 'Postpartum mode is on'); },
    pregDue: () => { const d = root.querySelector('#cyPregNewDue')?.value; return act((s, t) => PG.setDueDate(s, d, { today: t }), 'Due date saved'); },
    pregBirth: () => { const d = root.querySelector('#cyBirthDate')?.value; return act((s, t) => PG.endPregnancy(s, { outcome: 'birth', date: d, today: t }), 'Postpartum mode is on'); },
    pregEnded: () => { const d = root.querySelector('#cyEndDate')?.value; if (!confirm('Turn off pregnancy mode? You won\'t be asked why.')) return; return act((s, t) => PG.endPregnancy(s, { outcome: 'ended', date: d, today: t })); },
    pregEndedAck: () => act(s => { const l = s.pregnancies?.at(-1); if (l) l.ackd = true; }),
    ppEnd: () => act(s => PG.finishPostpartum(s), 'Postpartum mode is off'),
    pregDelete: () => { if (!confirm('Delete all your pregnancy and postpartum records, including those symptoms? This can\'t be undone.')) return; return act(s => PG.deletePregnancyRecords(s), 'Pregnancy records deleted'); },
    goLog: () => { // she logs it; nothing is logged for her. Nothing switched on yet: she lands on the choice of symptoms, not on the date. The date box takes no focus: on an iPhone that opens the date wheel over the form (31 Dec 2026)
      if (simple()) return openLog();
      const el = reveal(root.querySelector('#cyLog')), at = el?.querySelector('[data-sym]') ? el : el?.querySelector('#cyPickFirst') || el; if (!at) return;
      at.scrollIntoView?.({ block: 'start' }); at.tabIndex = -1; at.focus?.({ preventScroll: true }); },
    companionName: () => { const v = root.querySelector('#cyCompanionName')?.value ?? ''; return act(s => setCompanionName(s, v), 'Name saved'); },
    comfortTry: () => act((s, t) => logComfortTry(s, t, ds.opt, { today: t }), 'Noted. You can tell us later whether it helped.'),
    ssOpen: () => { ssDraft = { answers: {}, signs: [], none: false }; drawScore(); root.querySelector('#cyScore')?.scrollIntoView?.({ block: 'start' }); },
    ssClose: () => { ssDraft = null; drawScore(); },
    ssPick: () => { if (!ssDraft) return; ssDraft.answers[ds.item] = Number(ds.v); drawScore(); root.querySelector(`[data-act=ssPick][data-item="${ds.item}"][data-v="${ds.v}"]`)?.focus({ preventScroll: true }); },
    ssSign: () => { if (!ssDraft) return;
      if (ds.sign === 'none') { ssDraft.none = !ssDraft.none; if (ssDraft.none) ssDraft.signs = []; }
      else { ssDraft.signs = ssDraft.signs.includes(ds.sign) ? ssDraft.signs.filter(x => x !== ds.sign) : [...ssDraft.signs, ds.sign]; ssDraft.none = false; }
      drawScore(); root.querySelector(`[data-act=ssSign][data-sign="${ds.sign}"]`)?.focus({ preventScroll: true }); },
    ssSave: () => { if (!SS.complete(ssDraft)) return; const d = structuredClone(ssDraft); return act((s, t) => { SS.saveCheck(s, d, { today: t }); ssDraft = null; }, 'Saved').then(() => { if (repo && repo.read().symptomChecks?.at(-1)?.date !== now().today) { ssDraft = d; drawScore(); } }); }, // a failed save keeps her taps
    ssUndo: () => act(s => SS.undoLast(s), 'Undone'),
    ssChecked: () => act(s => SS.markChecked(s), 'Saved'),
    comfortAnswer: () => act(s => answerComfort(s, ds.id, ds.ans), 'Thanks, noted'),
    deleteComfort: () => { if (!confirm('Delete everything you recorded about what you tried and whether it helped?')) return; return act(s => deleteComfort(s), 'Comfort records deleted'); },
    dismissInsight: () => act((s, t) => { s.dismissed[ds.key] = t; }, 'Dismissed'),
    patternReminder: () => act(s => { if (!s.consent.reminders) M.setScopeConsent(s, 'reminders', true); const p = findPatterns(s).find(x => x.key === ds.key); addReminder(s, { kind: 'pattern', time: '09:00', cycleDay: p.from, category: p.category, origin: p.text }); }, 'Reminder set for next cycle'),
    checkinReminder: () => act(s => { if (!s.consent.reminders) M.setScopeConsent(s, 'reminders', true); addReminder(s, { kind: 'dailyLog', time: '20:00' }); }, 'Daily check-in set for 20:00'),
    remindersOn: () => act(s => M.setScopeConsent(s, 'reminders', true)),
    remindersOff: () => act(s => M.setScopeConsent(s, 'reminders', false), 'Reminders deleted'),
    addRem: () => act(s => addReminder(s, { kind: remKind, time: remTime, weekday: 1 }), 'Reminder added'),
    delRem: () => act(s => deleteReminder(s, rid), 'Reminder deleted'),
    pauseRem: () => act((s, t) => { const r = s.reminders.find(x => x.id === rid); updateReminder(s, r.id, { pausedUntil: r.pausedUntil && r.pausedUntil >= t ? null : addDays(t, 6) }); }),
    pauseAll: () => act((s, t) => { s.settings.remindersPausedUntil = s.settings.remindersPausedUntil && s.settings.remindersPausedUntil >= t ? null : addDays(t, 6); }),
    ackDue: () => act((s, t) => markDelivered(s, ds.id, t)),
    notifPerm: async () => { if (typeof Notification === 'undefined') return toast('Notifications aren\'t supported here.'); toast((await Notification.requestPermission()) === 'granted' ? 'Notifications allowed' : 'Notifications not allowed'); },
    fluidsYes: () => act((s, t) => M.logDay(s, t, { keepFluids: 'yes' }, { today: t }), 'Saved'),
    fluidsNo: () => act((s, t) => M.logDay(s, t, { keepFluids: 'no' }, { today: t }), 'Saved. Please get help now'),
    gapHad: () => act((s, t) => M.answerGap(s, 'had', { today: t }), 'Saved. Log its first day when you can'),
    gapNone: () => act((s, t) => M.answerGap(s, 'none', { today: t }), 'Saved. This stays in Cycle'),
    gapClear: () => act((s, t) => M.answerGap(s, null, { today: t }), 'Answer cleared'),
    linkYes: () => act(s => M.setLinkUse(s, true), 'Joined. Your food follows your hungry days'),
    linkNo: () => act(s => M.setLinkUse(s, false), 'Kept private'),
    gapUseYes: () => act(s => M.setGapUse(s, true), 'Your calorie cut is paused'),
    gapUseNo: () => act(s => M.setGapUse(s, false), 'Kept private. Your calorie target does not use this'),
    planYes: () => act(s => M.setPlanPermission(s, true), 'Your plan now works around this'),
    planNo: () => act(s => M.setPlanPermission(s, false), `Saved. ${onlyWords(repo.read())}`),
    researchYes: () => act(s => M.setResearchPermission(s, true), 'Research features allowed'),
    researchNo: () => act(s => M.setResearchPermission(s, false), 'Research features off. Your logs are kept'),
    fertileAsk: () => reveal(root.querySelector('#cySetup'))?.scrollIntoView({ block: 'start' }),
    lhOn: () => act(s => M.setScopeConsent(s, 'lhTests', true), 'Ovulation test logging on'),
    lhOff: () => { if (!confirm('Turn off ovulation test logging and delete the results you recorded?')) return; return act(s => M.setScopeConsent(s, 'lhTests', false), 'Ovulation test results deleted'); },
    doctorHide: () => act((s, t) => hideDoctorChecks(s, t), 'Hidden for now. Your summary for a doctor still lists it.'),
    doctorSummary: () => { summaryMonths = Number(sumMonths) || 12; render(); root.querySelector('#cySummary')?.scrollIntoView?.({ block: 'start' }); },
    summary: () => { summaryMonths = Number(sumMonths) || 12; render(); root.querySelector('#cySummary')?.scrollIntoView?.({ block: 'start' }); },
    closeSummary: () => { endPrint(); summaryMonths = page = null; render(); },
    printSummary: () => { const pg = root.querySelector('#cyPage'); if (!pg || !page) return; endPrint();
      const c = pg.cloneNode(true); c.id = 'cyPrint'; c.style.setProperty('--page-pt', `${page.size}pt`);
      const m = document.createElement('style'); m.id = 'cyPrintCss'; m.textContent = '@page { size: A4; margin: 14mm; }'; document.body.append(c, m); document.body.classList.add('cy-printing');
      window.addEventListener('afterprint', endPrint, { once: true }); window.print(); },
    downloadSummary: () => { if (page) saveFile(new Blob([reportText(page)], { type: 'text/plain' }), fileName('txt')); },
    // Her own tap, then the phone's own share sheet: the app sends nothing itself. No share sheet here: the PDF is saved instead.
    shareSummary: () => { if (!page) return;
      const name = fileName('pdf'), blob = new Blob([reportPDF(page).bytes], { type: 'application/pdf' }), file = typeof File === 'function' ? new File([blob], name, { type: 'application/pdf' }) : null;
      const save = () => { saveFile(blob, name); toast('PDF saved to this phone. Nothing was sent.'); };
      if (!file || !navigator.share || !navigator.canShare?.({ files: [file] })) return save();
      navigator.share({ files: [file], title: 'Cycle summary' }).catch(err => { if (!/abort|cancel/i.test(String(err?.name || err))) save(); }); },
    wearableOn: async () => { await act(s => M.setScopeConsent(s, 'wearable', true)); await sync(); },
    syncWearable: () => sync(),
    wearableOff: () => act(s => M.setScopeConsent(s, 'wearable', false), 'Wearable data deleted'),
    export: () => { const data = repo.exportData(); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const l = document.createElement('a'); l.href = url; l.download = `shred-cycle-export-${now().today}.json`; document.body.appendChild(l); l.click(); setTimeout(() => { URL.revokeObjectURL(url); l.remove(); }, 1000); },
    // Calendar (js/cycle/calendar.js): turning the month or picking a day changes the view only; nothing is saved.
    calPrev: () => { calMonth = shiftMonth(shownMonth(), -1); calPick = null; tickAsk = null; render(); },
    calNext: () => { calMonth = shiftMonth(shownMonth(), 1); calPick = null; tickAsk = null; render(); },
    calToday: () => { calMonth = null; calPick = null; render(); },
    calDay: () => { calPick = calPick === ds.date ? null : ds.date; render(); root.querySelector('.cy-cal-pick')?.focus?.(); },
    // 26 Dec 2026 (audit U04): the same day chosen from a full-size date field, for narrow phones where a week of cells is under 44 px each.
    calGo: () => { const v = root.querySelector('#cyCalDate')?.value || '', b = monthBounds(repo.read(), now().today), m = v.slice(0, 7);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return toast('Choose a date first.');
      if (m < b.min || m > b.max) return toast('That date is outside this calendar.');
      calMonth = m; calPick = v; render(); const d = root.querySelector('#cyCalDay'); if (d) { d.tabIndex = -1; d.focus({ preventScroll: true }); d.scrollIntoView?.({ block: 'nearest' }); } },
    // 26 Dec 2026 (audit U06): the way back from the log (goLog, above, goes to it). It only moves the page; nothing is saved.
    goTop: () => { (root.closest('.screen') || root).scrollIntoView({ block: 'start' }); globalThis.scrollTo?.(0, 0); (root.querySelector('[data-act="goLog"]') || root.querySelector('button'))?.focus?.({ preventScroll: true }); },
    calEdit: () => { const el = root.querySelector('#cyDate'); if (!el || !ds.date || ds.date > now().today) return; el.value = ds.date; loadDayForm(ds.date); if (simple()) return openLog(); reveal(root.querySelector('#cyLog'))?.scrollIntoView?.({ block: 'start' }); el.focus?.(); },
    deleteAll: async () => { const k = askDelete(); if (k.length) { delAsk = k; render(); const el = root.querySelector('#cyDelAsk'); el?.scrollIntoView?.({ block: 'center' }); el?.querySelector('button')?.focus?.({ preventScroll: true }); return; }
      if (!confirm('Delete all cycle data on this device? This can\'t be undone.')) return; await deleteCycle(false); },
    delKeep: () => deleteCycle(false),
    delDrop: () => deleteCycle(true),
    delCancel: () => { delAsk = null; render(); },
    dropStage: () => { onLifeStage?.({ removeKept: true }); render(); toast('Removed.'); },
  }[a];
  if (run) await run();
}
async function sync() {
  const { today } = now();
  // In the phone app: wrist temperature from Apple Health / Health Connect, one vendor-derived value per night
  // (js/health.js cycleTempNights). Shown in the night table; only the research switches ever use it.
  if (canReadHealth()) {
    const dev = new HealthAdapter();
    let info, samples;
    try { info = await dev.connect(); samples = await dev.fetchSamples({ from: addDays(today, -45), to: today }); }
    catch { toast('Couldn\'t read wrist temperature from your health app just now.'); return; }
    await act(s => { if (!s.consent.wearable) throw new M.CycleError('NO_CONSENT'); s.wearable.devices = [{ ...info, adapter: dev.id, verified: dev.verified, connectedAt: today }]; s.wearable.nights = mergeNights(s.wearable.nights, cycleTempNights(samples)); }, 'Wrist temperature read');
    return;
  }
  const dev = new MockWearable({ seed: 7, highFrom: n => { const s = repo.read(); const st = s.periods.map(p => p.start).filter(x => x <= n).at(-1); return !!st && diffDays(st, n) >= 15; } });
  const info = await dev.connect();
  const { readings } = normalise(await dev.fetchPackets({ from: addDays(today, -21), to: addDays(today, -1) }));
  await act(s => { if (!s.consent.wearable) throw new M.CycleError('NO_CONSENT'); s.wearable.devices = [{ ...info, adapter: dev.id, verified: dev.verified, connectedAt: today }]; s.wearable.nights = mergeNights(s.wearable.nights, summariseNights(readings)); }, 'Demo data synced (synthetic)');
}
/** The day form's values, read once when Save is pressed (finding 2b). */
function daySnapshot() {
  const f = { unwell: !!root.querySelector('#cyUnwell')?.checked, travel: !!root.querySelector('#cyTravel')?.checked };
  for (const [id, k] of [['#cyAlcohol', 'alcohol'], ['#cyLateNight', 'lateNight'], ['#cyRoomTemp', 'hotOrColdRoom']]) { const el = root.querySelector(id); if (el) f[k] = el.checked; } // only when shown
  root.querySelectorAll('[data-sym]').forEach(x => { f[x.dataset.sym] = x.value || null; });
  const lh = root.querySelector('#cyLh'); if (lh) f.lh = lh.value || null;
  for (const [id, k] of [['#cyFlow', 'flow'], ['#cyFlowImpact', 'flowImpact'], ['#cyPainImpact', 'painImpact'], ['#cyKeepFluids', 'keepFluids']]) { const el = root.querySelector(id); if (el) f[k] = el.value || null; } // only when shown
  if (root.querySelector('#cyImpactRow')) { const r = root.querySelector('input[name="cyImpact"]:checked'); f.impact = r && r.value !== '' ? Number(r.value) : null; } // kept out of logDay (impact.js)
  return f;
}
/* Picking another date shows what is already saved for THAT date (2026-11-29). Before, the form kept showing today's
   (or the last typed) answers, so saving another date could overwrite or clear that date's entries, flow included. */
function loadDayForm(date) {
  if (!date) return;
  const d = repo.read().days[date] || {};
  root.querySelectorAll('#cyLog [data-sym]').forEach(x => { x.value = d[x.dataset.sym] || ''; });
  for (const [id, k] of [['#cyLh', 'lh'], ['#cyFlow', 'flow'], ['#cyFlowImpact', 'flowImpact'], ['#cyPainImpact', 'painImpact'], ['#cyKeepFluids', 'keepFluids']]) { const el = root.querySelector(id); if (el) el.value = d[k] || ''; }
  for (const [id, k] of [['#cyUnwell', 'unwell'], ['#cyTravel', 'travel'], ['#cyAlcohol', 'alcohol'], ['#cyLateNight', 'lateNight'], ['#cyRoomTemp', 'hotOrColdRoom']]) { const el = root.querySelector(id); if (el) el.checked = !!d[k]; }
  const iv = impactOn(repo.read(), date); root.querySelectorAll('input[name="cyImpact"]').forEach(x => { x.checked = x.value === String(iv ?? ''); });
  drawPicks();
}
async function onChange(e) {
  const t = e.target; if (!repo) return;
  if (t.id === 'cyDate') return loadDayForm(t.value);
  if (t.matches('#cyLog select')) return drawPicks();
  if (t.id === 'cyGlanceMonths') { glanceMonths = Number(t.value) || 6; return render(); }
  // Restore from her own export (js/cycle/restore.js): the file is read here, on this phone, and re-entered through the
  // model's own rules. Nothing is uploaded and nothing of the file is logged; errors show a code-based message only.
  if (t.id === 'cyRestoreFile') {
    const file = t.files?.[0]; if (!file) return;
    let parsed, result = null;
    try { if (file.size > RESTORE_LIMITS.BYTES) throw new M.CycleError('FILE_TOO_BIG'); parsed = parseExport(await file.text()); }
    catch (err) { t.value = ''; return toast(MSG[err.code] || MSG.INVALID_FILE); }
    t.value = ''; // a chosen file must not survive a redraw (restoreInputs cannot set a file input)
    if (!confirm(restoreConfirmText(parsed))) return;
    await act((s, d) => { result = applyRestore(s, parsed, { today: d }); });
    if (result) { calMonth = calPick = null; toast(restoreText(result)); }
    return;
  }
  if (t.id === 'cyCheckDate' && t.value) { checkDateNote = null; root.querySelector('#cyCheckDateNote')?.remove(); return; }
  // As in onClick: read the changed control now, never inside the (possibly delayed or retried) transaction.
  const checked = t.checked, value = t.value, data = { ...t.dataset }, rowRid = t.closest('[data-rid]')?.dataset.rid;
  if (t.dataset.edit) {
    const id = t.closest('[data-pid]').dataset.pid, k = t.dataset.edit;
    const patch = k === 'missedBefore' || k === 'lengthConfirmed' ? { [k]: t.checked } : { [k]: t.value || (k === 'end' ? null : undefined) };
    return act((s, d) => M.editPeriod(s, id, patch, { today: d }), 'Corrected');
  }
  if (t.dataset.cat) {
    const k = t.dataset.cat;
    if (t.closest('#cyLog')) symPick = true;
    if (t.checked) return act(s => M.setCategory(s, k, true), `${M.CATEGORIES[k].label} logging on`);
    const purge = confirm(`Stop logging ${M.CATEGORIES[k].label.toLowerCase()}. Also delete what you already logged?`);
    return act(s => M.setCategory(s, k, false, { purge }), purge ? 'Turned off and deleted' : 'Turned off');
  }
  if (data.sit) return act(s => M.setSituation(s, data.sit, checked)); // versioned (issue 4)
  if (t.dataset.flag) { setFlag(t.dataset.flag, t.checked); return render(); }
  if (data.rtime != null) return act(s => updateReminder(s, rowRid, { time: value }), 'Time changed');
  if (t.id === 'cyQs' || t.id === 'cyQe') { const qh = { start: val('#cyQs'), end: val('#cyQe') }; return act(s => { s.settings.quietHours = qh; }, 'Quiet hours saved'); }
  if (t.id === 'cyLockDetail') return act(s => { s.settings.lockScreenDetail = checked; });
  if (t.id === 'cyHideTopics') return act(s => { (s.settings ||= {}).hideTopics = checked; }, checked ? 'Topics hidden' : 'Topics shown', () => { stageAsk = null; });
  if (t.id === 'cyHideEst') return act(s => { (s.settings ||= {}).hideEstimates = checked; }, checked ? 'Estimates hidden' : 'Estimates shown');
  if (t.id === 'cyAskLevel') return act(s => setAskLevel(s, value), 'Saved');
}
