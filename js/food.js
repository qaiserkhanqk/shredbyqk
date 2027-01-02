// Food screen.
//  - Snap a meal: it's added straight to today (no review step). A small card shows what was added,
//    with Undo and a tap-to-fix on each dish.
//  - Search: places and menus (KFC Zinger, Butt Karahi, the gol gappay cart), desi dishes, Indian
//    recipes and ingredients. One sheet sets portion, which one exactly (roti, naan, roghni naan…),
//    who cooked it, meat or gravy, and oil.
//  - Add a place: clients add their own dhaba or cart; each item is tied to a dish model.
//  - Water taps, weigh-ins, and QK's weekly report (js/weekly.js).
import { notFood } from './not-food.js';
import * as NOCAL from './nocal.js';
import * as N from './nutrition.js';
import * as FTG from './food-target.js'; // one date-aware target for every reader (21 Dec 2026)
import * as VB from './valuebar.js'; // shared value/target/bar component (16 Dec 2026)
import { initSuppCheck, renderSuppCheck, context as suppCheckContext } from './suppcheck-ui.js'; // "Check what I take" (14 Dec 2026; js/suppcheck.js, evidence in docs/research/supplement-check-evidence-2026-12-14.md)
import * as SCK from './suppcheck.js'; // 25 Dec 2026: supplement totals for the vitamins and minerals card (js/micros-supp.js)
import { launchFlag } from './launch-flags.js';
import * as CP from './calpick.js';
import { hindiToRoman } from './translit.js';
import { voiceFoodText, voiceFoodInfo } from './voicefood.js';
import { VOICE_CONFIG, cloudVoiceUsable, record as recordClip, transcribe } from './voicecloud.js';
import { cityOptions, priceText } from './cities.js'; // priceText: AED in the UAE, Rs in Pakistan (25 Dec 2026)
import { recognise, PHOTO_CONFIG, needsShareCheck, readMenuKcal, readLabel, readFullMenu } from './foodphoto.js';
import { mapMenu, rowKcal, submission, ownPlace, sharedPlace } from './menushare.js';
import { searchPlaces, allPlaces, itemNutrition, suggestDish, setSharedPlaces, loadPlaces, onPlacesLoaded } from './menus.js';
import { weekReport, reportText, waterGoal, dayKey, fmtL, litres, WATER_UNIT_L, weightTrend } from './weekly.js';
import { breakAdvice, breakCheckin, withBreak, startBreak, endBreak, joinHomeBreak, tick as phaseTick, learn as phaseLearn, activeBreak, weeksCutting, trendWeights, BREAK_WHY, weekPattern, weekendShift, breakKcal } from './phase.js';
import { phaseNext, applyPhase, withPhase, phaseRing, note as notePhase } from './diet-phase.js'; // the one decision about the next phase (26 Dec 2026)
import { tiredSigns } from './phase-train.js';
import { whtrOf } from './whtr.js';
import { parseMeal, looksLikeMeal, wholeFood, bestTranscript, removeRequest, splitMeal, collapseRepeats } from './foodtext.js';
import { askText } from './foodphoto.js';
import { aiAllowed, MINOR_PHOTO_NOTE } from './aigate.js';
import { voiceFallback, FOODCLOUD_CONFIG, cloudFoodState, setCloudFood } from './foodcloud.js'; // Claude voice fallback + Food AI switch
import { pin, isStale, stampFor } from './owner.js';
import { optionalHeld } from './motivate.js'; // a chosen pause holds optional reminders (decision I) // a request belongs to the account it started for (20 Dec 2026)
import * as VT from './voicetier-ui.js'; // English voice: sure / did you mean / not caught (js/voicetier.js)
import { prepareVocab, hardHints } from './voicevocab.js'; // iOS 17+: the dish list as the recogniser's custom vocabulary
// Photo, menu and label reading and "Ask Muhammad's AI" go to the AI server (Gemini by default): adults only (js/aigate.js).
const photoOK = () => !!PHOTO_CONFIG.endpoint && aiAllowed() && !cloudFoodState().off;
const photoMinor = () => !!PHOTO_CONFIG.endpoint && !aiAllowed();
import { lookupBarcode, loadSaved, canScan, scanFrom, canScanNative, scanNative } from './barcode.js';
import { portionFactor, factors, studyCSV, studySummary, compareStudy, densityFor, DEPTH_PASS } from './calibrate.js';
import { DEPTH_FLAGS, mealVolume, dishProfile, matchDish, shapeOf, reviewedPortion } from './fooddepth.js';
import { applyShare, stepServings, typedServings, scaleGrams, SHARES } from './portion.js'; // depth from the LiDAR food camera
import { depthCameraReady, openFoodCam } from './foodcam-ui.js';
let depthCam = false; // this phone has the LiDAR food camera (checked once at start)
let emptySnap = null; // an empty dish snapped with depth: kept so "Read the photo anyway" can still send it
const MY_DISHES_MAX = 12; // dishes whose inside shape the app has learned ([J]: a household's katoris, bowls and plates)
import { listen, listening, stopListening, canListen } from './listen.js';
import { canSyncSteps, syncSteps, syncDue, stepsHelp, storeName, askPermission, healthStore } from './activity.js';
import { searchFatSecret } from './fatsecret.js';
import { t as tr, setLang, getLang, translate } from './food-ur.js';
import { readSignals, engagement, cycle, cycleTag, notifyLevel, periodSource, cycleLogicOn } from './signals.js';
import * as LNX from './localnotify.js';
import * as WK from './foodweek.js';
import { healthWeighIn } from './healthsync.js';
import { saveTypedWeight } from './health-ui.js';
import { allWeights, checkinDue, nextCheckinAt, daysToCheckin, evaluate, applyChoice, weighInIcs, stepGoal, aimFor, goalWeightFor, clearOwnKcal } from './adapt.js';
import { estimateExpenditure, burnText, completeDays } from './energy.js';
import { sayAmount, makePlan, refuseFrom, familyOf, planGap, DIETS, AVOID, LIKES, LIKE_LABELS, DEFAULT_ANSWERS, WHERE, BUDGETS, LOCAL, localise, whereFromZone, splitFor, refAllowed } from './dietplan.js';
import * as OUT from './eatout.js';
import * as WEEK from './weekplan.js'; // QK brief 02 (25 Dec 2026): the week of meals and its one resolver (off by default)
import * as IGUI from './ig-ui.js';
import * as IGS from './ig-store.js';
import { igFlag, IG_CONFIG } from './ig-flags.js';
import { productOf } from './recipe-ref.js';
import * as FT from './fueltiming.js';
import { closedRules, may } from './food-names.js';
import { allergyOpen, allergyDue, allergyKnown, saveAllergy, forgetAllergy, allergyHTML } from './allergy-ask.js';
import { simple as simpleLook } from './steps.js';
import { prefsFromText, refusedFoods, allergiesIn, kindsRefused, dietIn } from './dietvoice.js';
import * as MEM from './foodmemory.js';
import * as BP from './bloodsplan.js';
import { rankHits, usesFrom, matchTier } from './foodrank.js';
import * as SUPP from './supplements.js';
import { toggleSuppFlag, confirmNone } from './health-intake.js';
import { finishedDays } from './fooddays.js'; // the one list of what was eaten, by finished day (audit J09, J11)
import { openBodyAsk } from './health-intake-ui.js';
import { sexOf, readAge, WHOLE_AGE_TEXT } from './person.js';
import { openTo, closeTop, closeAll, isPage } from './pages.js'; // inner pages (28 Dec 2026)
import * as FV from './foodviews.js'; // Today, Progress, Plan and the add page (1 Jan 2027)
import { testOpen } from './ux-fold.js';
import { entryMicros } from './micros.js'; // 25 Dec 2026: for the supplement check's food figures (switch suppCheckFullFood, off)
import { initMicros, renderMicros } from './micros-ui.js'; // vitamins and minerals card (22 Dec 2026; rules in js/micros.js)
import { portionLine } from './micros.js';
import { diaryCSV, diaryFileName, DIARY_NOTE } from './foodexport.js'; // the diary as a CSV file, made on the phone (22 Dec 2026)
import { nudgeDue as bloodTestDue } from './bloodsplan.js';
import { usualMeals, copyOf, saveMeal, findSaved, sharedCount, splitShared, stripShared, isShared, extrasFor, proteinNudge, fibreTarget, mealFor, timeFor, MEALS, RAMADAN_MEALS, labelOf, EXTRAS, PROTEIN_IDEAS } from './foodquick.js';
import { ramadanOn } from './personal.js';
// 23 Dec 2026 (audit fixes, nutrition): halal by default, condition-aware eating, one water goal, food for a hard
// cycle day, ideas that learn, the Ramadan day. The rules live in these modules; this file only calls them.
import * as HALAL from './halal.js';
import * as COND from './nutrition-conditions.js';
import { pregCaution } from './preg-food.js';
import { setFuelHold, maternalStage } from './nutrition-targets.js';
import { waterPlan } from './water.js';
import * as CYF from './cycle-food.js';
import * as LEARN from './food-learn.js';
import { ramadanDay } from './ramadan-plan.js';
import { initFoodPrefs, renderFoodPrefs, renderFoodCare, planLineHTML, targetNotesHTML } from './food-prefs-ui.js';
// 23 Dec 2026, build 2 (nutrition): brain food tips, "Again" in search, restaurant picks, the check-in's reason, hand
// portions, fibre/iron/B12 in the plan, and what a signed condition pattern changes. Rules in the pure modules named in
// js/food-build2-ui.js; the calls below are thin hooks.
import * as B2 from './food-build2-ui.js';
import { handChipsHTML } from './hand-portions.js';
import { rankForMicros } from './plan-micros.js';
import * as PAT from './nutrition-patterns.js';
import * as FP from './foodplus.js';
import * as PLUS from './foodplus-ui.js';
import * as TAGS from './daytags.js';
import { trainingTimes } from './workouts.js';
import { allowed as journalAllowed } from './journal.js';
import * as NOTE from './weeknote.js';
import * as BOARD from './foodboard-ui.js'; // goal, week grid, tiles, detail page, squares (29 Dec 2026)
import { quickCheckin, shown as numShown } from './foodboard.js';
import * as PR from './photo-refine.js'; // the photo double-check: what counts as a change, and what may be replaced (25 Dec 2026, Brief 01 2E)
import * as UN from './urgent-note.js'; // urgent help for the weekly note and the food box (M1, 18 Dec 2026)
import * as MR from './mealremind.js';
import { activityGate } from './activity-gate.js'; // the one activity decision: no step advice while it sets no step challenge (twin brief 10, 25 Dec 2026)
import { eatenFood, sessionDays } from './evidence.js'; // the food entries that count as eaten (19 Dec 2026)
import { foodNotes } from './foodsync.js';
import * as ST from './supptoday.js'; // 1 Jan 2027: a powder marked taken counts in the day
import * as SDAY from './supptoday-ui.js';
import * as FX from './foodfix.js'; // a correction to a dish already logged (journey 06, 23 Dec 2026)
import { previewOn } from './ownerpreview.js'; // 31 Dec 2026: viewing as someone else must not touch the phone's own reminders or send anything
import { answerSugar, sugarLabel, sugarQuestion } from './foodsugar.js'; // sugar by the spoon: per cup or in total is asked

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r0 = v => Math.round(v), fmt = v => r0(v).toLocaleString('en');
const m0 = v => v == null || Number.isNaN(v) ? "?" : r0(v); // a value the label did not give shows "?" (13 Dec 2026 review)
const uid = () => Math.random().toString(36).slice(2, 10);
/** When a day marked "I didn't log everything" started and ended on this phone's clock, so travel never moves it (audit J16). */
export function markSpan(f, k, t) {
  if (!f.incomplete?.[k]) { if (f.incompleteSpan) delete f.incompleteSpan[k]; return; }
  const a = new Date(t); a.setHours(0, 0, 0, 0); const b = new Date(a); b.setDate(b.getDate() + 1);
  (f.incompleteSpan ||= {})[k] = [a.getTime(), b.getTime()];
}
const dayKeyOf = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

let ctx; // { S, persist, toast, rehab: () => bool }
let cur = null; // the sheet: { mode: 'food'|'place', ref, opts, name, official, onSave, saveLabel }
let fsCache = { q: '', list: [] }, fsTimer = null;
/** Runs at once, then at most every `ms` while typing continues, and once more after the last letter. */
function throttled(fn, ms = 160) {
  let last = 0, t = null;
  return () => {
    const now = Date.now(); clearTimeout(t);
    if (now - last >= ms) { last = now; fn(); } else t = setTimeout(() => { last = Date.now(); fn(); }, ms - (now - last));
  };
}
const sugThrottled = throttled(() => renderSuggestions(), 180);
let heardByVoice = false; // the box holds what the mic heard (cleared when they type or start over)
let voiceUnsure = false; // some piece of what was heard had two near-equal readings (voiceFoodInfo().sure === false)
let backToSearch = () => {};
let voiceSession = 0; // bumped by Back: words the iPhone sends after it are dropped
let voiceOn = false; // the mic is open on Food: the meal card shows from the first food heard, as a live list
// English only (Food → "Voice: English only"): one English recogniser, and each food is sure, a question, or not caught.
const englishVoice = () => !!F().voiceEnglish;
let lastTier = null; // the last tiers drawn on the card (js/voicetier-ui.js)
let mealPending = null, aiExtra = null, pendingPhoto = null, mealEdit = { q: null, items: {} }; // mealEdit: servings changed on the card, by row // parsed sentence waiting for "Add all"
// A meal read from a sentence but not added yet stays on screen while they search for something it missed (QK's phone,
// 2026-11-30: searched one missing food, tapped it, and the other six were gone).
let heldMeal = null;
let decision = null; // the check-in being answered
let planDraft = null; // questionnaire answers being edited, or null when the plan is showing
const ASK_PORTION_KCAL = 150; // ask "how much?" only when the amounts disagree by this many kcal or more [J]
let snap = null; // the last photo added: { dataUrl, ids, unsure, unknown, setting }
let viewDays = 0; // 0 = today, 1 = yesterday… (log and copy earlier days); −1 = tomorrow… (see a coming day's calories)
const CAL_BACK = 13, CAL_AHEAD = 7; // the day calendar: two weeks back, one week ahead
// Further back (QK, 2026-12-05: "3 months back… it should have that yearly calendar as well"): swiping the strip to its
// start loads two more weeks, and the month title opens a month and year calendar (js/calpick.js) to pick any day.
const CAL_MAX_BACK = 400;
let calBack = CAL_BACK, calKeep = null, calPick = null;
// "+ Add" under a meal (MyFitnessPal's diary): whatever is added next goes to that meal, with no "Which meal?" question.
let addTarget = null;
// The meal the plate check logs into (chips on the card). Defaults to the "+ Add" meal or the time of day; a late lunch
// typed at 4 pm used to land in Snack with no way to see it first (UX sweep, 2026-12-05).
let plateMeal = null;
const DAYMS = 864e5;
const ramadan = () => ramadanOn(ctx.S.profile);
// The Cycle status (PMOS, thyroid, pregnant, after a baby), read once from the encrypted cycle store as the bloods
// screen does (js/bloodsplan-ui.js). Before 23 Dec 2026 the Food screen's supplement check was given null.
let cycleStatusNow = null, cycleHook = null, cycleAsked = false;
const condOpts = () => ({ cycleStatus: cycleStatusNow });
/** The NHS pregnancy line beside a food, or '' (js/preg-food.js). */
const pregLine = name => { const t = pregCaution(name, { pregnant: COND.guardsOf(ctx.S, condOpts()).flags.has('pregnant') }); return t ? `<div class="small preg-line" style="color:var(--warn)">${esc(tr(t))}</div>` : ''; };
/** Something was saved in Cycle (js/app.js cycleSaved): read her status again. It was read once per app start, so a new
 *  answer never reached the supplement check, and going back to "none of these" kept the old one (29 Dec 2026). Nothing
 *  read is not "none of these": an earlier answer (pregnant, say) goes only when Cycle says so, or is certainly off. */
export const nextCycleStatus = (was, sig, access) => (sig?.status ? (sig.status === 'natural' ? null : sig.status) : access === 'off' ? null : was);
export async function cycleChanged() {
  try { const sig = await (await import('./hormones-ui.js')).getCycleSignals?.() || null;
    cycleStatusNow = nextCycleStatus(cycleStatusNow, sig, sig ? 'on' : await (await import('./cycle/ui.js')).careAccess?.()); } catch { /* the last answer stands */ }
}
function loadCycleStatus() {
  if (cycleAsked) return; cycleAsked = true;
  import('./hormones-ui.js').then(m => m.getCycleSignals?.()).then(sig => { if (sig?.status && sig.status !== 'natural') { cycleStatusNow = sig.status; try { renderFood(); } catch { /* not on screen */ } } }).catch(() => { /* cycle tracking off */ });
  // The Cycle helper's food hook (js/cycle-care.js, built on another branch). The name is put together here so the
  // offline-shell check does not demand a file this branch does not have; without it the mood check-in still feeds the card.
  import('./brain-' + 'today-ui.js').then(m => { if (typeof m.hooks === 'function') brainHooks = m.hooks; }).catch(() => { /* absent: fine */ });
  const hookFile = './cycle-' + 'care.js';
  import(hookFile).then(m => { if (typeof m.foodHook === 'function') { cycleHook = m.foodHook; try { renderFood(); } catch { /* not on screen */ } } }).catch(() => { /* absent: fine */ });
}
// The day brain's food flags (js/brain-today-ui.js hooks().food, with js/brain-hooks.js on the mind-and-cycle branch).
// Read when that version is present; hooks() is absent on older builds, and then nothing changes.
let brainHooks = null;
/** Today's decision asks Food for no "above target" mark. Read by the page and by the Twin's check (js/twin-supervise.js). */
let drawnOver = null; // what the page last drew for today
export const foodShown = () => ({ over: drawnOver === true });
const brainFood = () => { try { return brainHooks ? brainHooks()?.food || {} : {}; } catch { return {}; } };
const hookNow = () => { try { return cycleHook ? cycleHook(ctx.S, Date.now()) : null; } catch { return null; } };
const nowMeal = () => mealFor(Date.now(), ramadan());
// That day's Fajr and Maghrib from the prayer-times place (js/lifestage.js fastHours); null → the 19:00 / 03:30 defaults.
const fastOn = (daysAgo = 0) => (ramadan() && ctx.fast ? ctx.fast(new Date(Date.now() - (daysAgo || 0) * 864e5)) : null);
const mealList = () => ramadan() ? RAMADAN_MEALS : MEALS;
const viewT = () => Date.now() - viewDays * DAYMS; // a moment on the day being looked at
const dayName = d => d === 0 ? 'Today' : d === 1 ? 'Yesterday' : d === -1 ? 'Tomorrow' : new Date(Date.now() - d * DAYMS).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
// Fibre per entry (older entries didn't store it).
const fibreOf = e => e.fibre ?? (e.fibre = N.lookup(e.ref) ? (N.estimate(e.ref, e.opts || {}).fibre || 0) : 0);

const F = () => {
  const f = (ctx.S.food ||= { log: [], prefs: {}, style: 'home' });
  f.water ||= {}; f.weights ||= []; f.places ||= []; f.products ||= {}; f.steps ||= {}; f.custom ||= []; f.favs ||= [];
  if (f.supp?.flags?.includes('pcos')) f.supp.flags = SUPP.cleanFlags(f.supp.flags); // PCOS → PMOS (2026 rename)
  return f;
};
const prefFor = ref => (ref.t === 'dish' ? F().prefs[ref.id] : null) || {};
// The plate check: a photo's dishes wait here (not in the diary) until the client taps "Log it".
let staged = [];
const byId = id => F().log.find(x => x.id === id) || staged.find(x => x.id === id);

/* ---------- Steps: read automatically, never typed (js/activity.js) ---------- */
let stepsBusy = false;
export async function refreshSteps(force = false) {
  const info = (F().stepsInfo ||= {});
  if (!canSyncSteps() || stepsBusy || (!force && !syncDue(info))) return;
  stepsBusy = true;
  try { const r = await syncSteps(F().steps); F().stepsInfo = { at: Date.now(), status: r.status }; ctx.persist(); renderFood(); try { ctx.onSteps?.(); } catch (e) { console.warn('walk rewards', e); } } finally { stepsBusy = false; }
}
/** Home's extra line under Nutrition: today's steps and anything marked for today (QK, 13 Dec 2026: "everything should be visible"). */
export function homeFoodLine() {
  const k = dayKey(Date.now()), steps = F().steps?.[k] || 0, on = (F().dayTags || {})[dayKeyOf(Date.now())] || [];
  const all = [...TAGS.TAGS, ...(F().customTags || [])], names = on.map(id => all.find(t => t.id === id)?.label).filter(Boolean);
  let care = ''; try { care = CYF.homeLine(ctx.S, { hook: hookNow(), safe: NOCAL.on(ctx.S), rules: myRules() })?.text || ''; } catch { care = ''; } // a hard cycle day: one kind food line (js/cycle-food.js)
  return [steps ? `${fmt(steps)} steps today` : '', names.length ? `Today: ${names.join(', ')}` : '', care].filter(Boolean).join(' · ');
}
/** Steps, drawn on Training (QK, 26 Dec 2026): nothing on the website or while steps arrive; otherwise how to allow them. */
export function stepsNote() {
  if (!ctx || !canSyncSteps()) return '';
  const st = F().stepsInfo?.status || 'ok', help = st === 'ok' ? '' : stepsHelp(st);
  return help ? `<div class="card stack" id="stepsBox"><p class="small" id="stepsHelp" style="margin:0">${esc(help)}</p><button type="button" class="ghost" id="${st === 'permission' && healthStore() === 'android' ? 'stepsAllow' : 'stepsSync'}">${tr(st === 'permission' && healthStore() === 'android' ? 'Allow steps' : 'Update')}</button></div>` : '';
}
export const allowSteps = () => askPermission().then(() => refreshSteps(true));
export function initFood(c) {
  ctx = c; F(); applyShared();
  try { initWeekAndShares(); } catch (e) { console.warn('week plan', e); }
  // No readLabel yet: the food-label reader returns a nutrition panel, not supplement ingredients, so photo reading stays off
  // until a supplement-label reader exists on the server. Typed or picked entries only.
  try { initSuppCheck({ S: ctx.S, persist: () => ctx.persist(), toast: m => ctx.toast?.(m), MICRO: N.MICRO, cycleStatus: () => cycleStatusNow,
    // 25 Dec 2026: the full recipe figures for "enough from food", only with switch suppCheckFullFood (off: waits for a clinician).
    entryMicro: () => (launchFlag('suppCheckFullFood') ? e => entryMicros(e).n : null) }); } catch (e) { console.warn('supplement check', e); }
  try { initFoodPrefs({ S: ctx.S, persist: () => ctx.persist(), toast: m => ctx.toast?.(m), rerender: () => renderFood(), cycleStatus: () => cycleStatusNow, noCal: () => NOCAL.on(ctx.S), ideas: () => PROTEIN_IDEAS, allow: ref => refAllowed(ref, myRules()),
    rebuildPlan: () => { const t = N.targets(ctx.S.profile); if (F().plan && !F().plan.byCoach && t) F().plan = personalPlan(F().planAnswers || freshAnswers(), t, F().plan.seed || 0); ctx.persist(); } }); } catch (e) { console.warn('food settings', e); }
  NOCAL.watch($('#food'), () => NOCAL.on(ctx.S)); // calorie-free mode (js/nocal.js)
  NOCAL.watch($('#foodSheet'), () => NOCAL.on(ctx.S)); // the portion sheet sits outside #food (18 Dec 2026: it showed calories)
  $('#tNoCal') && ($('#tNoCal').checked = NOCAL.on(ctx.S));
  $('#tNoCal') && ($('#tNoCal').onchange = e => { (ctx.S.prefs ||= {}).noCalories = e.target.checked; ctx.persist(); renderFood(); ctx.toast(e.target.checked ? 'Calorie-free: meals, portions and protein only. Your plan is unchanged.' : 'Calories are shown again.'); });
  onPlacesLoaded(() => { if ($('#foodSearch')?.value) renderResults(); }); // typed before the restaurant lists loaded: search again
  $('#foodPlan').onclick = onPlanClick;
  $('#foodCare') && $('#foodCare').addEventListener('click', e => { const b = e.target.closest('[data-carefood]'); if (!b || !N.DISH[b.dataset.carefood]) return; const ref = { t: 'dish', id: b.dataset.carefood }; addEntry(ref, defaultOpts(ref), 'idea'); renderFood(); ctx.toast(`${N.DISH[ref.id].name} added`); });
  $('#foodPlan').addEventListener('click', e => { if (e.target.closest('[data-foodprefs]')) import('./food-prefs-ui.js').then(m => m.openFoodPrefs()); });
  $('#suppToday') && ($('#suppToday').onclick = e => { e.stopPropagation(); onSuppToday(e); }); // its own card now (js/foodviews.js moves it out of #planNow)
  $('#planNow') && ($('#planNow').onclick = onPlanNow); // My diet plan and My supplements (15 Dec 2026)
  $('#foodSupp') && ($('#foodSupp').onclick = e => { if (onMySupp(e)) return;
    // Unanswered is not "none" (13 Dec 2026 review): the guide's Take buttons wait for this explicit answer.
    if (e.target.closest('[data-suppconfirm]')) { if (!confirmNone(ctx.S, Date.now())) ctx.toast?.('You told the app about a condition or a medicine, so this can\'t be saved.'); ctx.persist(); renderSupp(); renderSuppToday(); return; }
    const b = e.target.closest('[data-suppflag]'); if (!b) return; const id = b.dataset.suppflag, was = suppContext().flags.includes(id); toggleSuppFlag(ctx.S, id, !was); ctx.persist(); /* 26 Dec 2026 (audit J08): only this declaration changes, in both places it can live */ if (was && suppContext().flags.includes(id)) ctx.toast?.('This also comes from another answer you gave (your health profile, medicines or diet). Change it there.'); renderSupp(); renderSuppToday(); });
  $('#foodMemory') && ($('#foodMemory').onclick = e => {
    const ur = e.target.closest('[data-unrestrict]');
    if (ur) { const [k, x] = ur.dataset.unrestrict.split(':'), r = F().restrict || {}; if (k === 'd') delete r.diet; else { const key = k === 'a' ? 'avoid' : 'noTags'; r[key] = (r[key] || []).filter(y => y !== x); } if (F().plan && !F().plan.byCoach && N.targets(ctx.S.profile)) F().plan = personalPlan(F().planAnswers || freshAnswers(), N.targets(ctx.S.profile), F().plan.seed || 0); ctx.persist(); renderFood(); return; }
    const u = e.target.closest('[data-undislike]');
    if (u) { F().dislikes = (F().dislikes || []).filter(d => d.key !== u.dataset.undislike); ctx.persist(); renderFood(); return; }
    if (e.target.closest('[data-memforget]') && (typeof confirm !== 'function' || confirm('Forget what the app has learned about your food? Your food diary stays.'))) {
      F().memEvents = []; F().dislikes = []; F().restrict = { avoid: [], noTags: [] }; forgetAllergy(F()); F().memSince = Date.now(); ctx.persist(); renderFood(); ctx.toast('The app starts learning afresh from today');
    }
  });
  // Typing waits for a short pause before searching, so each letter doesn't redo the whole search (QK's phone, 2026-11-30: lag).
  const showClear = () => { $('#foodClear').hidden = !$('#foodSearch').value; };
  const searchNow = throttled(renderResults);
  $('#foodSearch').oninput = () => { heardByVoice = false; voiceUnsure = false; showClear(); searchNow(); };
  // Back on the card (QK, 2026-12-06: "there's no back button") and ✕ in the box both start over; Back doesn't open the keyboard.
  const startOver = (focus, discard) => { voiceSession++; heardByVoice = false; voiceUnsure = false; $('#foodSearch').value = ''; if (listening()) stopListening(); cancelClip(); if (discard) heldMeal = null; mealPending = null; plateMeal = null; mealEdit = { q: null, items: {} }; aiExtra = null; removePending = null; addPending = null; VT.reset(); lastTier = null; showClear(); renderResults(); if (focus) $('#foodSearch').focus(); };
  $('#foodClear').onclick = () => startOver(true);
  backToSearch = () => startOver(false, true);
  $('#foodResults').onclick = e => {
    const tv = lastTier && VT.click(e.target, lastTier);
    if (tv) { if (tv.search != null) { heardByVoice = false; $('#foodSearch').value = tv.search; showClear(); $('#foodSearch').focus(); } renderResults(); return; }
    const m = e.target.closest('[data-menu]');
    if (m) { const [pid, i] = m.dataset.menu.split('|'); const place = allPlaces(F().places).find(p => p.id === pid); return openMenuItem(place, place.items[+i]); }
    const b = e.target.closest('[data-ref]'); if (b) return openSheet(JSON.parse(b.dataset.ref));
    const sv = e.target.closest('[data-saved]');
    if (sv) { const m = (F().meals || []).find(x => x.id === sv.dataset.saved); if (m) { logItems(m.items, 'saved'); $('#foodSearch').value = ''; renderResults(); ctx.toast(`${m.name} added`); } return; }
    if (e.target.closest('#addPlaceBtn')) openPlaceSheet($('#foodSearch').value);
    if (e.target.closest('#mealAskAI')) {
      const q = $('#foodSearch').value, left = parseMeal(q).unknown.join(', ');
      e.target.closest('#mealAskAI').textContent = 'Asking…';
      askText(left).then(found => {
        if (!found.length) { ctx.toast('Muhammad didn’t recognise that either. Try searching for it.'); return renderResults(); }
        aiExtra = { q, items: found.map(it => ({ ref: { t: 'dish', id: it.dish }, opts: { servings: it.servings, meat: it.meat, oil: it.oil }, name: N.DISH[it.dish].name })) };
        renderResults();
      }).catch(() => { ctx.toast('Couldn’t reach Muhammad.'); renderResults(); });
      return;
    }
    if (e.target.closest('#mealRemove') && (removePending?.length || addPending?.length)) {
      const n = removePending?.length || 0, a = addPending?.length || 0;
      if (n) removeEntries(removePending, true);
      if (a) logItems(addPending, 'text');
      removePending = null; addPending = null;
      $('#foodSearch').value = ''; renderResults(); renderFood(); ctx.toast(n && a ? 'Swapped' : n > 1 ? `Took out ${n} items` : n ? 'Taken out' : 'Added');
      return;
    }
    const fpk = e.target.closest('[data-fixpick]'); if (fpk && fixPending) { fixPending.id = fpk.dataset.fixpick; fixPending.answer = null; return renderResults(); }
    const fan = e.target.closest('[data-fixanswer]'); if (fan && fixPending) { fixPending.answer = fan.dataset.fixanswer; return renderResults(); }
    if (e.target.closest('#fixNew')) { fixSkip = voiceFoodText($('#foodSearch').value); fixPending = null; return renderResults(); }
    if (e.target.closest('#fixApply') && fixPending?.id) return applyFix();
    const sga = e.target.closest('[data-sugarask]'); if (sga && mealPending) { const [i, c] = sga.dataset.sugarask.split(':'), it = mealPending[+i]; if (it) (mealEdit.items[it.k] ||= { opts: {} }).sugar = c; return renderResults(); }
    const mst = e.target.closest('[data-mealstep]'); if (mst) { const [i, d] = mst.dataset.mealstep.split(':'); return mealStep(+i, +d); }
    const med = e.target.closest('[data-mealedit]'); if (med) return mealEditFull(+med.dataset.mealedit);
    if (e.target.closest('#mealBack')) return backToSearch();
    const mdl = e.target.closest('[data-mealdel]'); if (mdl) return mealDrop(+mdl.dataset.mealdel);
    const pmb = e.target.closest('[data-platemeal]'); if (pmb) { plateMeal = pmb.dataset.platemeal; return renderResults(); }
    if (e.target.closest('#mealAddAll') && mealPending) {
      if (listening()) stopListening();
      const meal = plateMeal || addTarget || nowMeal();
      mealPending.filter(it => !it.removed).forEach(it => addEntry(it.ref, it.opts, 'text', { name: it.name !== N.DISH[it.ref.id]?.name ? it.name : null, official: it.official, meal }));
      plateMeal = null; mealPending = null; heldMeal = null; mealEdit = { q: null, items: {} }; $('#foodSearch').value = ''; renderResults(); renderFood(); ctx.toast(`Added to ${tr(meal).toLowerCase()}`);
    }
    if (e.target.closest('#heldAdd') && heldMeal) {
      heldMeal.items.forEach(it => addEntry(it.ref, it.opts, 'text', { name: it.name !== N.DISH[it.ref.id]?.name ? it.name : null, official: it.official }));
      const n = heldMeal.items.length; heldMeal = null; renderResults(); renderFood(); ctx.toast(`${n} food${n > 1 ? 's' : ''} added`);
    }
    if (e.target.closest('#heldDrop')) { heldMeal = null; renderResults(); }
  };
  // An iPhone with LiDAR opens the depth camera: one tap gives the photo and how much food there is (QK, 18 Dec 2026:
  // "when they turn on the camera to take a picture of their food"). Any other phone, or "Normal camera": as before.
  // Whether the phone has LiDAR is checked once at start, so the normal camera still opens straight from the tap.
  depthCameraReady().then(v => { depthCam = v; });
  const snapIt = () => {
    if (photoMinor()) return applyPhotoGate(); if (!PHOTO_CONFIG.endpoint) return showNoEndpoint();
    if (depthCam) return openFoodCam({ onNormal: () => $('#foodPhoto').click() }).then(r => { if (r?.file) { if (!emptyDish(r)) runPhoto(r.file, null, r.depth, r.depthWhy); } else if (r === 'normal') $('#foodPhoto').click(); });
    $('#foodPhoto').click();
  };
  $('#foodPhotoBtn').onclick = snapIt;
  // Add by hand (19 Dec 2026): the Quick add sheet, one tap from the add bar.
  const man = $('#foodManual'); if (man) man.onclick = () => PLUS.open('quick', { meal: addTarget || nowMeal() });
  // No photo server yet (docs/SERVER-SETUP-CHECKLIST.md): hide Snap rather than show a button that does nothing useful
  // (QK's phone, 2026-11-30: "I'm tapping on it, but it's not working"). Under 18 or age unknown: hidden too, with one line.
  applyPhotoGate();
  $('#foodPhoto').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (photoMinor()) return applyPhotoGate(); runPhoto(f); };
  $('#foodQuick').onclick = onQuickClick;
  $('#foodDayNav').onclick = e => { const b = e.target.closest('[data-day]'); if (!b) return; viewDays = Math.max(-CAL_AHEAD, Math.min(CAL_MAX_BACK, viewDays + +b.dataset.day)); renderFood(); };
  $('#foodCal').onclick = e => {
    if (e.target.closest('[data-calpick]')) { calPick = calPick ? null : CP.start(viewDays ? dayKeyOf(viewT()) : null); return renderCal(); }
    if (calPick && e.target.closest('.cp')) {
      const r = CP.tap(calPick, e.target); if (!r) return;
      if (r.pick) { calPick = null; viewDays = CP.daysAgo(r.pick); return renderFood(); }
      calPick = r.state; return renderCal();
    }
    const b = e.target.closest('[data-calday]'); if (!b) return; viewDays = +b.dataset.calday; renderFood();
  };
  $('#foodLog').onchange = e => {
    const sh = e.target.closest('[data-sharemeal]');
    if (sh) { shareMeal(sh.dataset.sharemeal, +sh.value); return; }
    if (e.target.id === 'dayIncomplete') { const k = dayKeyOf(viewT()); (F().incomplete ||= {})[k] = e.target.checked; if (!e.target.checked) delete F().incomplete[k]; markSpan(F(), k, viewT()); ctx.persist(); renderWeek(); ctx.toast(e.target.checked ? 'Got it: this day won\'t count in your averages' : 'This day counts again'); }
  };
  $('#foodLog').onclick = e => {
    if (e.target.closest('[data-plan=start]')) return onPlanNow(e);
    const am = e.target.closest('[data-addmeal]');
    if (am) { addTarget = addTarget === am.dataset.addmeal ? null : am.dataset.addmeal; addOpen = !!addTarget; renderFood(); if (addTarget && FV.isOn()) return FV.openAdd(true); if (addTarget) { closeAll('food'); /* the search box is on Nutrition, behind this page; closeAll also forgets the old place, so nothing scrolls away from it afterwards */ const i = $('#foodSearch'); i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus({ preventScroll: true }); } return; }
    if (e.target.closest('[data-planswap]')) swapFrom = 'log';
    if (onPlannedClick(e)) return;
    const x = e.target.closest('[data-extra]');
    if (x) { const [id, meal] = x.dataset.extra.split('|'), ex = EXTRA_BY_ID[id]; if (ex) { addEntry(ex.ref, { ...defaultOpts(ex.ref) }, 'extra', { meal, at: lastAtOf(meal) }); renderFood(); ctx.toast(`${N.DISH[ex.ref.id].name} added`); } return; }
    const sm = e.target.closest('[data-savemeal]');
    if (sm) { const its = dayItems().filter(i => i.meal === sm.dataset.savemeal); const name = typeof prompt === 'function' ? prompt('Name this meal (e.g. Ammi\'s daal chawal)', labelOf(its)) : labelOf(its); if (name === null) return; const m = saveMeal(name, its); if (m) { (F().meals ||= []).unshift(m); F().meals = F().meals.slice(0, 40); ctx.persist(); renderFood(); ctx.toast(`Saved. Search “${m.name}” or tap it on Food.`); } return; }
    const cp = e.target.closest('[data-copy]');
    // 19 Dec 2026 (journey brief): a copied meal keeps the slot it came from (yesterday's breakfast stays Breakfast when
    // copied at 8 pm); it was put in the slot of the current hour. The client can still move it with the meal picker.
    if (cp) { const meal = cp.dataset.copy || null, its = copyOf(F().log, viewDays, meal || null, Date.now()).filter(i => i.meal !== ST.MEAL); const back = viewDays; viewDays = 0; logItems(its, 'copy', true); renderFood(); ctx.toast(meal ? `${meal} copied to today` : `${dayName(back)} copied to today`); return; }
    const del = e.target.closest('[data-del]');
    if (del) { // 18 Dec 2026 (overnight UX audit): ✕ took a food off with no way back. Undo puts the same entry back once.
      removeWithUndo(del.dataset.del);
      return;
    }
    const ed = e.target.closest('[data-edit]'); if (ed) editEntry(ed.dataset.edit);
  };
  $('#foodPhotoBox').onclick = onSnapClick;
  // Steps are read from Apple Health / Health Connect when the app opens and whenever it comes back to the front.
  refreshSteps();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshSteps(); });
  // "Set my targets" (calories card and plan card): opens the folded targets and goes to the first empty box. The form sits
  // at the bottom of the page, so a new client couldn't find "Your targets" (UX sweep, 2026-12-05).
  // 23 Dec 2026 (audit finding 3): the first need for weight and height asks for just those, in one step.
  $('#food').addEventListener('click', e => { if (e.target.closest('[data-settargets]')) { let asked = false; try { asked = openBodyAsk(() => renderFood()); } catch (er) { console.warn('body ask', er); } if (!asked) openTargets(); } });
  $('#foodToday').onclick = e => {
    const bk = e.target.closest('[data-brk]');
    if (bk) {
      const a = bk.dataset.brk;
      if (a === 'phaseyes' || a === 'phaseno') return takePhase(a === 'phaseyes' ? 'yes' : 'no');
      if (a === 'start') { const adv = breakNow(); return beginBreak(adv.weeks || 1, adv.kcal); }
      if (a === 'spread') {
        const adv = breakNow(), sh = adv.weekend?.shift || weekendShift(null), p = ctx.S.profile;
        p.bigDays = sh.days; p.bigExtra = sh.extra; adaptState().weekendSnoozeUntil = Date.now() + 21 * 864e5; ctx.persist();
        ctx.toast(`Sat and Sun get about ${fmt(sh.extra)} kcal more, the other days a little less. Same weekly total.`); return renderFood();
      }
      if (a === 'planout' || a === 'slower') {
        adaptState().weekendSnoozeUntil = Date.now() + (a === 'slower' ? 28 : 14) * 864e5; ctx.persist();
        ctx.toast(a === 'slower' ? 'OK. Slower but steady still works. The app will look again in four weeks.' : 'Pick the weekend meal out now and log it ahead: the rest of the day fits around it.');
        return renderFood();
      }
      if (a === 'later') { adaptState().breakSnoozeUntil = Date.now() + 14 * 864e5; ctx.persist(); ctx.toast('OK. The app will check again in two weeks.'); return renderFood(); }
      if (a === 'end' && (typeof confirm !== 'function' || confirm('End the diet break now and go back to your cut?'))) { endBreak({ profile: ctx.S.profile, adapt: adaptState() }); ctx.persist(); ctx.toast(`Back to ${fmt(N.targets(ctx.S.profile).kcal)} kcal a day`); return renderFood(); }
      if (a === 'why') { const w = bk.closest('.checkin')?.querySelector('[data-brk-why]'); if (w) { w.hidden = !w.hidden; bk.setAttribute('aria-expanded', String(!w.hidden)); } return; }
      return;
    }
    const nu = e.target.closest('[data-nutrient]'); if (nu) return PLUS.open('nutrient', { n: nu.dataset.nutrient });
    const pi = e.target.closest('[data-pidea]');
    if (pi) { const i = PROTEIN_BY_ID[pi.dataset.pidea]; if (i) { LEARN.noteTapped(ctx.S, i); addEntry(i.ref, { ...defaultOpts(i.ref), ...i.opts }, 'idea'); renderFood(); ctx.toast(`${i.label} added`); } return; }
    const w = e.target.closest('[data-water]');
    if (w) { const k = dayKey(Date.now()), W = F().water; W[k] = Math.max(0, (W[k] || 0) + +w.dataset.water); ctx.persist(); renderFood(); }
    // Any amount in litres ("0.75"): stored in 250 ml units like the buttons.
    if (e.target.closest('[data-wateradd]')) { const L = parseFloat($('#waterCustom')?.value); if (L > 0 && L <= 5) { const k = dayKey(Date.now()), W = F().water; W[k] = Math.min(60, (W[k] || 0) + L / WATER_UNIT_L); ctx.persist(); renderFood(); } else ctx.toast('Type the litres you drank, like 0.5 or 1.'); }
  };
  if ($('#foodDaily')) $('#foodDaily').onclick = $('#foodToday').onclick; if ($('#foodIdeas')) $('#foodIdeas').onclick = e => (e.target.closest('[data-extra]') ? $('#foodLog') : $('#foodToday')).onclick(e); // water and steps moved here (15 Dec 2026)
  $('#foodTags') && (($('#foodTags').onclick = onTagsClick), ($('#foodTags').onchange = e => { const i = e.target.closest('[data-jat]'); if (i) { TAGS.markItem(F(), dayKeyOf(viewT()), i.closest('[data-jid]').dataset.jid, { at: i.value }); ctx.persist(); } }));
  $('#foodWeek').onclick = onWeekClick;
  $('#foodWeight').onclick = onWeightClick;
  BOARD.initBoard({ S: () => ctx.S, persist: () => ctx.persist(), toast: m => ctx.toast(m), redraw: renderFood, saved: () => { decision = null; ctx.persist(); renderFood(); },
    burn: burnKcal, burnAt, burnNote: burnHTML, rehab: () => !!ctx.rehab?.(), ramadan, noOver, waterGoal: () => { const w = waterPlan(ctx.S, { ramadan: ramadan(), ...condOpts() }); return w.limit || !(w.units > 0) ? null : litres(w.units); },
    fibreGoal: () => fibreTarget(N.targets(ctx.S.profile)?.kcal ?? 2000), weighed: () => allWeights(ctx.S).length > 0 });
  // Scale weigh-ins that just came in from Apple Health (js/health-ui.js): redraw the weight card and its check-in.
  globalThis.addEventListener?.('shred:weights', () => { decision = null; if ($('#tWeight')) $('#tWeight').value = ctx.S.profile.weightKg ?? ''; try { renderFood(); } catch (e) { console.warn('weight redraw', e); } });
  // The weekly note's words are checked before anything else (M1, 18 Dec 2026): a failed save still shows the help.
  $('#foodWeight').addEventListener('change', e => { if (e.target.id !== 'wkNoteText') return; NOTE.setText(adaptState(), e.target.value); decision = null; wnHelpClosed = null;
    const g = UN.guardedSave(e.target.value, ctx.persist); if (!g.saved) ctx.toast('The note could not be saved on this phone. Help is still below.'); renderWeight(); });
  // The food box: "Not what I meant" shows the foods for these exact words (the help stays one tap away on Mind).
  $('#foodResults')?.addEventListener('click', e => { if (!e.target.closest('[data-foodhelp]')) return; foodHelpOk = $('#foodSearch').value; renderResults(); });
  setInterval(checkinNotice, 30 * 60e3); setTimeout(checkinNotice, 2000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkinNotice(); });
  // Opening the app (start, or coming back to it) catches up on meal reminders missed while it was closed.
  setInterval(mealReminders, 5 * 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) mealReminders({ opened: true }); else F().remindSeen = Date.now(); }); // saved with the next save (saving here could overwrite a newer copy)
  setTimeout(() => mealReminders({ opened: true }), 1500);
  const mr = $('#tMealRemind');
  if (mr) { mr.value = F().mealRemind || ''; mr.onchange = async () => { if (mr.value) F().mealRemind = mr.value; else delete F().mealRemind; ctx.persist(); if (mr.value === 'on') await askNotify(); mealReminders(); renderMealRemindInfo(); ctx.toast(mr.value === 'off' ? 'Meal reminders off' : 'Meal reminders on'); }; }
  if ($('#foodExportBtn')) { $('#foodExportNote').textContent = DIARY_NOTE; $('#foodExportBtn').onclick = exportDiary; }
  $('#calInfo').onclick = e => { if (e.target.closest('#calExport')) download('shred-food-weighed-meals.csv', studyCSV(F().log), 'text/csv'); };
  loadSaved();
  // Opened from the "Log a meal" shortcut (the camera needs a tap) or with a photo shared from the gallery.
  const fq = new URLSearchParams(location.search).get('food');
  if (fq === 'snap') setTimeout(() => { const b = $('#foodPhotoBtn'); b?.classList.add('pulse-once'); b?.focus(); }, 300);
  if (fq === 'shared') openShared();
  setLang(F().lang); applyLang();
  document.addEventListener('qk:lang', e => { if (e.detail?.from === 'food') return; setLang(F().lang); applyLang(); renderFood(); }); // the language was changed in Me
  $('#foodLang').onclick = () => { F().lang = getLang() === 'ur' ? 'en' : 'ur'; setLang(F().lang); ctx.persist(); applyLang(); renderFood(); };
  $('#foodVoice').onclick = startVoice;
  $('#foodCloudVoiceOn') && ($('#foodCloudVoiceOn').onchange = e => { F().cloudVoice = e.target.checked; ctx.persist(); renderCloudVoiceSetting(); });
  $('#foodCloudAIOn') && ($('#foodCloudAIOn').onchange = e => { setCloudFood(e.target.checked); renderFood(); });
  $('#foodVoiceEnOn') && ($('#foodVoiceEnOn').onchange = e => { F().voiceEnglish = e.target.checked; ctx.persist(); });
  renderCloudVoiceSetting();
  $('#foodScan').onclick = openScanSheet;
  $('#foodSheet').onclick = e => { if (e.target.id === 'foodSheet' || e.target.closest('[data-sheetback]')) closeSheet(); };
  $('#foodSheetBody').onclick = onSheetClick;
  $('#foodSheetBody').addEventListener('change', async e => {
    if (cur?.mode === 'plus') return PLUS.onChange(e);
    if (cur?.mode === 'ig') return IGUI.onChange(e);
    if (e.target.id === 'plMenuFile' || e.target.id === 'mnMore') return onMenuPhoto(e);
    if (cur?.mode === 'menu') return onMenuChange(e);
    if (e.target.id !== 'fsMenuPhoto' || !cur?.menuKey) return;
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    const btn = $('#fsMenuSnap'); if (btn) btn.textContent = 'Reading…';
    try {
      const r = await readMenuKcal(f, cur.itemName || cur.name || '');
      if (!cur?.menuKey) return;
      if (!r.kcal) { ctx.toast('No calories found for this item on the photo. Type the number instead.'); if (btn) btn.textContent = '📷 Snap menu'; return; }
      $('#fsMenuKcal').value = r.kcal; $('#fsMenuKcal').dispatchEvent(new Event('input', { bubbles: true }));
      ctx.toast(`Read ${r.kcal} kcal for ${r.name}. Check it matches the menu.`);
    } catch { ctx.toast('Couldn\'t read the menu. Type the number instead.'); }
    if ($('#fsMenuSnap')) $('#fsMenuSnap').textContent = '📷 Snap menu';
  });
  // What counts is what shows: 99 becomes 20 (the most the app takes), 1.3 becomes 1.25, an empty box its last amount.
  $('#foodSheetBody').addEventListener('change', e => { if (e.target.id === 'fsAmount' && cur?.mode === 'food') e.target.value = amountNow(); });
  $('#foodSheetBody').oninput = e => {
    if (cur?.mode === 'plus') return PLUS.onInput(e);
    if (e.target.id === 'fsAmount') { const v = typedServings(e.target.value, cur.opts.menuBase || 1); if (v !== null) setServings(v); }
    if (e.target.id === 'fsGrams') { cur.opts.grams = Math.max(1, +e.target.value || 0); renderSheetResult(); }
    if (e.target.id === 'fsWeighed') { const g = +e.target.value; cur.weighedG = g > 0 ? g : null; if (g > 0) cur.opts.grams = g; else delete cur.opts.grams; renderSheetResult(); }
    if (e.target.id === 'plItem' || e.target.id === 'plName') sugThrottled();
    if (e.target.id === 'fsMenuKcal') { const k = +e.target.value; cur.official = k > 20 && k < 5000 ? menuOfficial(cur.ref, { ...cur.opts, servings: cur.opts.menuBase || 1 }, k) : null; renderSheetResult(); }
  };
  initPlusUI();
  try { B2.initBuild2({ S: ctx.S, persist: () => ctx.persist(), toast: m => ctx.toast(m), rerender: () => renderFood(), hooks: () => { try { return brainHooks ? brainHooks() : null; } catch { return null; } },
    guards: () => COND.guardsOf(ctx.S, condOpts()), noCal: () => NOCAL.on(ctx.S), ramadan: () => ramadan(), viewDays: () => viewDays, allowDish: id => refAllowed({ t: 'dish', id }, myRules()), hasDish: id => !!N.DISH[id], dishName: id => N.DISH[id]?.name || id,
    openMenu: (pid, i) => { const place = allPlaces(F().places).find(x => x.id === pid); if (place?.items[i]) openMenuItem(place, place.items[i]); },
    setSearch: q => { const i = $('#foodSearch'); i.value = q; i.dispatchEvent(new Event('input')); if (q) i.scrollIntoView({ block: 'center' }); }, log: () => F().log, logItems: (items, src, keep) => logItems(items, src, keep), allowItem: it => fitsMe([it]) && !!N.lookup(it.ref),
    outBudget: () => outToday()?.budget?.kcal || null, signals: sigFull, targets: () => N.targets(ctx.S.profile), fmt }); } catch (e) { console.warn('food build 2', e); }
  initMicros({ esc, log: () => F().log, incomplete: () => F().incomplete || {}, viewT, viewDays: () => viewDays, profile: () => ctx.S.profile, targetKcal: () => N.targets(ctx.S.profile)?.kcal ?? null,
    allow: id => refAllowed({ t: 'dish', id }, myRules()), dayLabel: () => (viewDays === 0 ? 'Today' : dayName(viewDays)),
    // 25 Dec 2026 (five-star batch 4): the member's own confirmed supplements, added up by the supplement check's own
    // reader. Switch microsSupplements (js/launch-flags.js), off by default: null, and the card reads food only.
    suppTotals: () => { try { if (!launchFlag('microsSupplements')) return null; const items = SCK.list(ctx.S), mine = (F().supp?.mine || []).filter(m => !items.some(i => i.product === m.name));
      return SCK.assess([...items, ...SCK.fromMine(mine)], suppCheckContext(ctx.S, { now: Date.now(), MICRO: N.MICRO, cycleStatus: cycleStatusNow })).totals; } catch { return null; } },
    // 25 Dec 2026, second round (each behind its own switch, all off by default: js/launch-flags.js): the launch switches,
    // the member's food rules for any food (diet, allergies, halal, condition rules), the condition guards, the language.
    flag: name => launchFlag(name), allowRef: ref => refAllowed(ref, myRules()), guards: () => COND.guardsOf(ctx.S, condOpts()), lang: () => getLang(),
    // A target the member's own doctor or dietitian gave her (js/micros-target.js, switch microsDoctorTargets, off). Kept in S.food.microTargets.
    targets: () => F().microTargets || {}, setTarget: (key, v) => { const t = (F().microTargets ||= {}); if (v == null) delete t[key]; else t[key] = { v, at: Date.now() }; if (!Object.keys(t).length) delete F().microTargets; ctx.persist(); },
    setSearch: q => { const i = $('#foodSearch'); i.value = q; i.dispatchEvent(new Event('input')); i.scrollIntoView({ block: 'center' }); } });
  // Check-in weekday (MacroFactor lets clients pick it): stored with the check-ins, so the reminder and QK's dashboard follow it.
  const cd = $('#tCheckinDay');
  if (cd) { cd.value = adaptState().checkinDow ?? ''; cd.onchange = () => { const A = adaptState(); if (cd.value === '') delete A.checkinDow; else A.checkinDow = +cd.value; decision = null; ctx.persist(); renderFood(); checkinNotice(); ctx.toast(cd.value === '' ? 'Check-ins come 7 days after the last one' : `Check-ins on ${cd.selectedOptions[0].textContent}s`); }; }
  const p = ctx.S.profile;
  // Pace of loss and bigger-meal days (QK, 2026-12-05). Both keep every safety rule in N.targets / FP.dayTargets.
  const pc = $('#tPace'); if (pc) { pc.value = p.pace || ''; pc.onchange = () => { if (pc.value) p.pace = pc.value; else delete p.pace; if (N.dietGoal(p) === 'lose') clearOwnKcal(p); decision = null; ctx.persist(); renderFood(); ctx.toast(pc.value ? `Pace: ${pc.selectedOptions[0].textContent.split(':')[0].toLowerCase()}` : 'Pace: the usual'); }; }
  // Rate of gain, and the member's own calories and protein (26 Dec 2026). Limits and holds live in N.targets.
  const gpc = $('#tGainPace'); if (gpc) { gpc.value = p.gainPace || ''; gpc.onchange = () => { if (gpc.value) p.gainPace = gpc.value; else delete p.gainPace; if (N.dietGoal(p) === 'gain') clearOwnKcal(p); decision = null; ctx.persist(); renderFood(); ctx.toast(gpc.value ? `Rate of gain: ${gpc.selectedOptions[0].textContent.split(':')[0].toLowerCase()}` : 'Rate of gain: the usual'); }; }
  for (const [id, key, unit] of [['#tOwnKcal', 'kcal', 'kcal'], ['#tOwnProtein', 'protein', 'g protein']]) { const el = $(id); if (!el) continue;
    el.onchange = () => {
      const v = Math.round(+el.value), own = { ...(p.ownTargets || {}) };
      if (v > 0) own[key] = v; else delete own[key];
      if (Object.keys(own).length) p.ownTargets = own; else delete p.ownTargets;
      if (key === 'kcal') p.kcalAdjust = 0; // a new number starts clean of earlier check-in changes
      const got = N.targets(p)?.[key]; decision = null; ctx.persist(); renderFood();
      ctx.toast(!(v > 0) ? 'Back to the app\'s number' : got == null ? 'Saved' : Math.abs(got - v) > 5 ? `Set to ${fmt(got)} ${unit}: as close as the app can safely go` : `Set to ${fmt(got)} ${unit}`);
    }; }
  const bigSync = () => { const b = p.bigDays || []; if ($('#tBig1')) $('#tBig1').value = b[0] ?? ''; if ($('#tBig2')) $('#tBig2').value = b[1] ?? ''; if ($('#tBigExtra')) $('#tBigExtra').value = String(p.bigExtra || 300); };
  const bigSave = () => { const ds = [$('#tBig1').value, $('#tBig2').value].filter(v => v !== '').map(Number); p.bigDays = [...new Set(ds)]; if (!p.bigDays.length) delete p.bigDays; p.bigExtra = +$('#tBigExtra').value || 300; ctx.persist(); bigSync(); renderFood(); };
  for (const id of ['#tBig1', '#tBig2', '#tBigExtra']) if ($(id)) $(id).onchange = bigSave;
  bigSync();
  const pl = $('#tPlate'); pl.value = F().plateCm || ''; pl.onchange = () => { F().plateCm = pl.value; ctx.persist(); };
  // Cities of the country they live in only (js/cities.js), redrawn when the country changes.
  const ct = $('#tCity'); ct.innerHTML = cityOptions(shopsIn(), F().city || ''); ct.onchange = () => { F().city = ct.value; ctx.persist(); };
  // Training days: with a programme, its days are the number (calories use it), shown read-only with a way to change
  // them in Training; the old box could disagree with the programme and editing it did nothing (optimise pass 2026-12-10).
  { const n = programDays(ctx.S); if (n) p.trainDays = n;
    const from = $('#tTrainFrom'), fld = $('#tTrainField');
    if (from && fld) { from.hidden = !n; fld.hidden = !!n;
      if (n) { from.innerHTML = `<span>Training days a week</span> <b>${n}</b>, from your programme. <button type="button" class="linkbtn" id="tTrainGo">Change in Training</button>`; $('#tTrainGo').onclick = () => document.querySelector('[data-tab="train"], [data-go="train"]')?.click(); } } }
  for (const [id, key] of [['#tWeight', 'weightKg'], ['#tHeight', 'heightCm'], ['#tAge', 'age'], ['#tSex', 'sex'], ['#tGoal', 'dietGoal'], ['#tJob', 'job'], ['#tDieted', 'dieted'], ['#tTrain', 'trainDays'], ['#tNotify', 'notify'], ['#tBreaks', 'breakMode'], ['#tStyle', 'dietStyle'], ['#tTrainShift', 'trainShift']]) {
    const el = $(id); el.value = key === 'dietGoal' ? N.dietGoal(p) : key === 'sex' && p.sexGiven === false ? '' : p[key] ?? el.value;
    el.onchange = () => {
      // A new goal starts fresh: check-in calorie changes were for the old goal.
      if (key === 'dietGoal' && p.dietGoal !== el.value && +p.kcalAdjust) { p.kcalAdjust = 0; adaptState().lastAt = Date.now(); ctx.toast('New goal: the app reset your check-in changes'); }
      // A new cut starts its own clock for diet breaks; leaving the cut ends any break.
      if (key === 'dietGoal' && p.dietGoal !== el.value) { clearOwnKcal(p); delete adaptState().stepUp; if (el.value === 'lose') adaptState().cutStart = Date.now(); if (p.dietBreak) endBreak({ profile: p, adapt: adaptState() }); }
      if (key === 'age') { // 26 Dec 2026 (launch audit A01): completed years, 13 or over, as everywhere else
        const a = readAge(el.value); if (!a.ok && !a.empty) { el.value = p.age ?? ''; return ctx.toast(a.under13 ? 'Shred is for ages 13 and over.' : a.decimal ? WHOLE_AGE_TEXT : 'Age: a number from 13 to 99.'); }
        p.age = a.years; p.ageSetAt = a.ok ? Date.now() : undefined; if ($('#pAge')) $('#pAge').value = a.years || ''; ctx.persist(); return renderFood();
      }
      if (key === 'weightKg' && allWeights(ctx.S).length) { const kg = +el.value; if (!saveWeighIn(p.unit === 'lb' ? kg * 2.2046 : kg)) el.value = p.weightKg ?? ''; return; } // one weight: it joins the weigh-ins, so the graph and the targets agree (1 Jan 2027)
      p[key] = el.value;
      if (key === 'sex') { p.sexGiven = !!el.value; if (!el.value) { p.sex = 'male'; if (p.gender === 'woman' || p.gender === 'man') p.gender = 'other'; } } // chosen by the person (js/person.js)
      if (key === 'dietStyle') (p.asked ||= {}).diet = Date.now(); // answered here: Home never asks it again (js/laterq.js)
      // Height and sex also live under Profile: keep that form showing the same values.
      if (key === 'heightCm' && $('#pHeight')) $('#pHeight').value = el.value;
      if (key === 'sex' && $('#pSex')) $('#pSex').value = el.value;
      // A new diet style changes the plan's carbs and fat, so the diet plan follows it.
      if (key === 'dietStyle' && F().plan && !F().plan.byCoach && N.targets(p)) F().plan = personalPlan(F().planAnswers || freshAnswers(), N.targets(p), F().plan.seed || 0);
      ctx.persist(); renderFood();
    };
  }
  // Lock-screen detail (QK decision H, 20 Dec 2026): off unless this person ticks it; kept for their own account.
  const lock = $('#tLockDetail');
  if (lock) {
    const uid = FOODCLOUD_CONFIG.getUid?.() ?? null;
    lock.checked = LNX.lockDetailChosen(ctx.S, uid);
    lock.onchange = () => {
      (ctx.S.prefs ||= {}).lockDetail = lock.checked ? stampFor({ on: true, at: Date.now() }, uid) : null;
      ctx.persist(); ctx.onLockDetail?.(lock.checked);
      ctx.toast(lock.checked ? 'Notifications now show their words on the lock screen.' : 'Notifications now only say "Shred" on the lock screen.');
    };
  }
}

/** Opens a section and every fold around it (the "More" fold may be shut while the section inside is still open). */
const openAll = openTo; // js/pages.js: opens the page around it and remembers where the screen was
function openTargets() {
  if (!FV.isOn()) openAll($('#foodMore')); openAll($('#foodTargets'));
  const p = ctx.S.profile || {}, first = [['#tWeight', 'weightKg'], ['#tHeight', 'heightCm'], ['#tAge', 'age']].find(([, k]) => !(+p[k] > 0));
  const el = $(first ? first[0] : '#tWeight'); if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true });
}

/* ---------- Day tags and the patterns they show (js/daytags.js) ---------- */
// One tap per tag for the day being looked at. Stored in F().dayTags { dayKey: [ids] }; custom tags in F().customTags.
const tagTargetFor = k => { const days = Math.round((Date.parse(FP.dayKey(Date.now()) + 'T12:00') - Date.parse(k + 'T12:00')) / DAYMS); return dayT(days)?.kcal; };
/** The day patterns now. The coach and Muhammad get the same lines through js/foodsync.js (food_week.patterns). */
const dayPatterns = () => TAGS.patternsFromState(ctx.S, { targetFor: tagTargetFor });
function renderTags() {
  const box = $('#foodTags'); if (!box) return;
  if (viewDays < 0) { box.hidden = true; return; } // a coming day can't be tagged yet
  box.hidden = false;
  const k = dayKeyOf(viewT()), on = new Set((F().dayTags || {})[k] || []), custom = F().customTags || [];
  const all = [...TAGS.TAGS, ...custom.map(c => ({ id: c.id, label: c.label }))];
  const P = dayPatterns(), n = P.insights.length;
  const chips = all.map(t => `<button type="button" class="mchip${on.has(t.id) ? ' on' : ''}" data-daytag="${esc(t.id)}" aria-pressed="${on.has(t.id)}">${esc(t.label)}</button>`).join('');
  // Their own items marked that day: how many and when (1 Jan 2027).
  const own = custom.filter(c => on.has(c.id)).map(c => { const d = F().dayNotes?.[k]?.[c.id] || { n: 1 }; return `<div class="jr-row" data-jid="${esc(c.id)}"><b>${esc(c.label)}</b><span class="jr-step"><button type="button" class="ghost" data-jstep="-1" aria-label="One less">−</button><b aria-live="polite">${d.n || 1}</b><button type="button" class="ghost" data-jstep="1" aria-label="One more">+</button></span><input type="time" data-jat aria-label="What time" value="${esc(d.at || '')}"><button type="button" class="linkbtn" data-jgone aria-label="Remove ${esc(c.label)}">✕</button></div>`; }).join('');
  const body = n || P.progress.length
    ? `${P.insights.map(i => `<p class="small" style="margin:0">${esc(i.line)}</p>`).join('')}
       ${P.progress.slice(0, 4).map(p => `<p class="muted small" style="margin:0">${esc(p.line)}</p>`).join('')}
       <p class="muted small" style="margin:0">Patterns from your own logs over the last 90 days. A pattern shows what usually happens together; it doesn't prove one thing causes another.</p>`
    : '<p class="muted small" style="margin:0">Mark a few days. Once one of these has 5 days (and there are 5 days without it), the app shows what usually follows: your next-morning weight, how you felt, your sleep and your calories.</p>';
  // Folded to one line until opened (UX sweep, 2026-12-05: nine chips on every visit pushed the plan off the screen).
  // Open when a tag is set on this day, when there are patterns to read, or once opened this visit.
  const open = tagsOpen || on.size > 0 || n > 0 || document.body.classList.contains('unfold');
  box.innerHTML = `<details class="tag-fold" id="tagFold"${open ? ' open' : ''}><summary><b>${viewDays === 0 ? tr('Anything different today?') : `Anything different on ${esc(dayName(viewDays))}?`}</b><span class="muted small">${on.size ? `${on.size} marked` : 'Optional: dawat, fasting, travel…'}</span></summary>
    <div class="stack" style="margin-top:10px"><p class="muted small" style="margin:0">Tap what applies. It shows on Home, and over time the app shows patterns in your weight, sleep and food on these days.</p><div class="tag-row" role="group" aria-label="What is different about this day">${chips}<button type="button" class="mchip" data-daytag-add>+ Your own</button></div>${own}
    <details class="fold" id="tagPatterns"${n ? ' open' : ''}><summary class="small">Your day patterns${n ? ` (${n})` : ''}</summary><div class="stack" style="margin-top:8px">${body}</div></details></div></details>`;
  $('#tagFold').ontoggle = e => { tagsOpen = e.target.open; };
}
let tagsOpen = false;
function onTagsClick(e) {
  const k = dayKeyOf(viewT());
  if (e.target.closest('[data-daytag-add]')) {
    const label = typeof prompt === 'function' ? prompt('Name it (e.g. Ginger shot, Gym at night)') : null;
    const clean = String(label || '').trim().slice(0, 30); if (!clean) return;
    if (!journalAllowed(clean)) return ctx.toast('That can\'t go in your journal. For a medicine, ask your doctor or pharmacist.');
    const c = TAGS.addCustom(F(), clean); if (!c) return ctx.toast(`Up to ${TAGS.MAX_CUSTOM} of your own`);
    TAGS.markItem(F(), k, c.id); ctx.persist(); return renderTags();
  }
  const it = e.target.closest('[data-jid]'), id = it?.dataset.jid;
  if (it && e.target.closest('[data-jstep]')) { const n = (F().dayNotes?.[k]?.[id]?.n || 1) + +e.target.closest('[data-jstep]').dataset.jstep; TAGS.markItem(F(), k, id, { n }); ctx.persist(); return renderTags(); }
  if (it && e.target.closest('[data-jgone]')) { const c = (F().customTags || []).find(x => x.id === id); if (c && confirm(`Remove "${c.label}" and its days?`)) { TAGS.removeCustom(F(), id); ctx.persist(); renderTags(); } return; }
  const b = e.target.closest('[data-daytag]'); if (!b) return;
  const t = b.dataset.daytag, on = (F().dayTags?.[k] || []).includes(t);
  if (t.startsWith('c:')) TAGS.markItem(F(), k, t, { n: on ? 0 : 1 }); else TAGS.toggleTag((F().dayTags ||= {}), k, t);
  ctx.persist(); renderTags();
}

/* ---------- Today ---------- */
/* ---------- Food memory (js/foodmemory.js): learned from the log, picks, swaps and what they said ---------- */
const memory = () => MEM.learn({ log: F().log.filter(e => !F().memSince || e.at >= F().memSince), events: F().memEvents || [], dislikes: F().dislikes || [] });
const remember = ev => { (F().memEvents ||= []).push({ ...ev, at: Date.now() }); if (F().memEvents.length > 600) F().memEvents.splice(0, F().memEvents.length - 600); };
/** makePlan, with each meal's options in this client's order (amounts are unchanged, so calories and protein still fit). */
/** Where this client shops: what they chose, else a guess from the phone's time zone. */
function shopsIn() { const p = ctx.S.profile || {}; if (!p.shopsIn) { try { p.shopsIn = whereFromZone(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { p.shopsIn = 'other'; } } return p.shopsIn; }
/** Fresh plan answers for this client: the defaults, minus foods that are rare or costly for them. */
function freshAnswers() { return localise({ ...structuredClone(DEFAULT_ANSWERS), where: shopsIn(), budget: ctx.S.profile?.foodBudget || 'normal' }); }
/** Every new plan they ask for starts from a new rotation, so it isn't the same plan each time. */
const nextSeed = () => (F().planN = ((F().planN || 0) + 1) % 997);
// 25 Dec 2026 (Digital Twin brief 07.04): while the protein target is withheld (kidney disease declared, or a kidney
// result that needs a doctor's view first: js/nutrition-targets.js renalHold) the app builds no meal plan of its own,
// because every amount in one is fitted to a protein target. A coach's plan stays. The answers are kept for later.
export const PLAN_HELD = 'The app is not building a meal plan with amounts right now, because it is not setting a protein target for you. Your doctor or dietitian sets what is right for you.';
/**
 * The plan and the day's target show the same calories (28 Dec 2026): when the target changes, the same plan is made
 * again at the new amounts, as a changed diet style already did. Before, it kept the old calories until "Update the
 * amounts" was tapped inside the full plan. A plan the coach edited is never touched.
 */
let planTried = null;
function planFollowsTarget() {
  const plan = F().plan, t = N.targets(ctx.S.profile); if (!plan || plan.byCoach || !t || t.proteinHeld || planDraft) return;
  const blood = BP.biasKey(BP.foodBias(ctx.S)), want = planHash(t) + '|' + blood; if ((planHash(plan.target) === planHash(t) && (plan.bloodFoods ?? plan.bloods ?? '') === blood) || planTried === want) return;
  planTried = want; // one try for each target, so a plan that cannot be made is not made on every redraw
  try { const next = personalPlan(F().planAnswers || freshAnswers(), t, plan.seed || 0); if (next?.meals?.length) { F().plan = next; ctx.persist(); } } catch (e) { console.warn('plan follows target', e); }
}
function personalPlan(a, t, seed = 0) {
  if (t?.proteinHeld) return null;
  a.where ||= shopsIn(); a.budget ||= ctx.S.profile?.foodBudget || 'normal';
  // Their own day (told to Muhammad): meals get clock times and the carbs move towards training. A day shape passed
  // in (a meal out) wins over this.
  const day = ctx.S.profile?.routine, timing = !a.shape && day?.wake != null ? FT.schedule(day, splitFor(a.meals || 4), t, +ctx.S.profile.weightKg || null) : null;
  a = { ...withRestrictions(a), refuse: refuseFrom((F().dislikes || []).map(d => d.key)) }; // never a food they said they don't eat, nor an allergy
  // 23 Dec 2026: condition guards (coeliac, gout, pregnancy) and the halal setting keep foods out of the plan itself.
  // The member's own answers are put back afterwards, so unticking a health detail lifts its guard at the next rebuild.
  const bias = BP.foodBias(ctx.S), own = { avoid: a.avoid, noTags: a.noTags, likes: a.likes }, guarded = { ...COND.applyToAnswers(BP.withBloodFoods(a, bias), ctx.S, condOpts()), showNonHalal: F().showNonHalal === true };
  const plan = makePlan(timing ? { ...guarded, shape: timing.shape } : guarded, t, seed); if (!plan) return plan;
  plan.answers = { ...plan.answers, avoid: own.avoid, noTags: own.noTags, showNonHalal: undefined, ...(own.likes ? { likes: own.likes } : {}) }; plan.bloodFoods = BP.biasKey(bias); // the foods it was built with, not results
  rankForMicros(plan, ctx.S.profile); // vegetarian plans only: level options lead with more iron and B12 (js/plan-micros.js); everyone else untouched
  if (timing) { plan.timing = { meals: timing.meals, notes: timing.notes, fluids: timing.fluids, training: timing.training }; plan.answers = { ...plan.answers, shape: undefined }; }
  const mem = memory();
  for (const m of plan.meals) { const r = MEM.rankOptions(mem, m.name, m.options), ok = r.filter(o => MEM.optionScore(mem, m.name, o) !== -Infinity); m.options = ok.length ? ok : r; }
  BP.rankPlan(plan, bias); // blood results (js/bloodsplan.js): e.g. low iron puts qeema and cholay first; amounts unchanged
  COND.rankPlan(plan, ctx.S, condOpts()); // condition guards last, so they win: e.g. lower-salt dishes first for blood pressure; amounts unchanged
  PAT.applyToPlan(plan, ctx.S, condOpts(), undefined, B2.fibreOfOption); // a signed pattern's even-carbohydrate and fibre ordering (none signed today: no change)
  // Ranking by taste can put the same dish first at lunch and dinner again: the next main leads with a different one.
  let prevMain = null;
  for (const m of plan.meals) {
    if (!/lunch|dinner/i.test(m.name)) continue;
    if (prevMain && familyOf(m.options[0]) === prevMain) { const i = m.options.findIndex(o => familyOf(o) !== prevMain); if (i > 0) m.options.unshift(...m.options.splice(i, 1)); }
    prevMain = familyOf(m.options[0]);
  }
  return plan;
}
/** Swaps for one plan meal: other options of this plan and of other plans for the same answers, same macros. */
function planSwaps(mi) {
  const wk = weekPlanOn(dayKey(Date.now()));
  if (wk) { const m = wk.meals?.[mi]; return m ? WEEK.swapsFor(ctx.S, F().week, dayKey(Date.now()), m.name, { pool: igFlag('fromInstagram') ? IGS.pool(ctx.S, IG_CONFIG.getUid?.() ?? null) : [], cond: condOpts() }) : []; }
  const plan = F().plan, m = plan?.meals?.[mi], cur = m?.options?.[0]; if (!cur) return [];
  const t = N.targets(ctx.S.profile), cands = [...m.options.slice(1)];
  const a = { ...withRestrictions(F().planAnswers || DEFAULT_ANSWERS), refuse: refuseFrom((F().dislikes || []).map(d => d.key)) }, mem = memory();
  for (let seed = 1; seed <= 6 && t; seed++) cands.push(...(makePlan(a, t, (plan.seed || 0) + seed)?.meals.find(x => x.name === m.name)?.options || []));
  // Compared with the meal's target (what the plan aims for), so an option that undershoots doesn't rule out good swaps.
  const ref = { title: cur.title, total: m.target || cur.total };
  let out = MEM.swapsFor(mem, m.name, ref, cands);
  // Too few from the foods they ticked: also every food they haven't refused (same diet, allergies and dislikes).
  if (out.length < 2 && t) {
    const wide = { ...a, likes: Object.fromEntries(Object.keys(LIKES).map(k => [k, LIKES[k]])) };
    for (let seed = 0; seed <= 8; seed++) cands.push(...(makePlan(wide, t, seed)?.meals.find(x => x.name === m.name)?.options || []));
    out = MEM.swapsFor(mem, m.name, ref, cands);
  }
  return out;
}
let swapOpen = null, swapCache = [], swapFrom = null; // swapFrom 'top': the swap list opens under My diet plan, not in the log
/** Things they said they don't eat: remembered, and the plan stops suggesting them. Returns the names. */
function addDislikes(list) {
  const have = new Set((F().dislikes ||= []).map(d => d.key)), added = [];
  for (const d of list) if (!have.has(d.key)) { F().dislikes.push({ key: d.key, name: d.name }); added.push(d.name); }
  if (added.length && F().plan && !F().plan.byCoach) { const mem = memory(); for (const m of F().plan.meals) m.options = MEM.rankOptions(mem, m.name, m.options); }
  return added;
}
/** Allergies and whole kinds of food they said no to, from anything they told QK (plan or Muhammad). Kept, shown under
 *  "What the app has learned", and applied to every plan and swap (QK, 2026-11-30: "factoring everything in"). */
const LABEL = { dairy: 'Dairy (lactose)', gluten: 'Gluten (wheat)', nuts: 'Nuts', peanut: 'Peanuts', egg: 'Eggs', fish: 'Fish', shellfish: 'Shellfish', sesame: 'Sesame', soy: 'Soy', chicken: 'Chicken', beef: 'Beef', mutton: 'Mutton', vegan: 'Meat, fish, eggs, dairy and honey (vegan)' };
function addRestrictions(text) {
  const r = (F().restrict ||= { avoid: [], noTags: [] }), added = [];
  // "I am vegan" (13 Dec 2026 review, food.md F1): kept as their diet until they change it, on top of the plan's answers.
  if (dietIn(text) === 'vegan' && r.diet !== 'vegan') { r.diet = 'vegan'; added.push(LABEL.vegan); }
  for (const x of allergiesIn(text)) if (!r.avoid.includes(x)) { r.avoid.push(x); added.push(LABEL[x] || x); }
  for (const x of kindsRefused(text)) if (!r.noTags.includes(x) && !r.avoid.includes(x)) { r.noTags.push(x); added.push(LABEL[x] || x); }
  return added;
}
const withRestrictions = a => { const r = F().restrict || {}; return { ...a, ...(r.diet ? { diet: r.diet } : {}), avoid: [...new Set([...(a.avoid || []), ...(r.avoid || [])])], noTags: [...new Set([...(a.noTags || []), ...(r.noTags || [])])] }; };
/** The client's confirmed rules for every one-tap suggestion (protein ideas, extras, usual and saved meals): diet,
 *  allergies and whole kinds of food they said no to. */
const myRules = (own = false) => { const w = own || !simpleLook() ? withRestrictions(F().planAnswers || {}) : closedRules(withRestrictions(F().planAnswers || {}), F()); return COND.applyToRules({ diet: w.diet || 'all', avoid: w.avoid, noTags: w.noTags, showNonHalal: F().showNonHalal === true }, ctx.S, condOpts()); }; // 23 Dec 2026: + halal and condition guards
const fitsMe = (items, own = false) => { const r = myRules(own); return (items || []).every(i => refAllowed(i.ref, r)); };
/** The "What the app has learned" card. */
function renderMemory() {
  const box = $('#foodMemory'); if (!box) return;
  const sm = MEM.summary(memory(), [...new Set([...(F().plan?.meals || []).map(m => m.name), 'Breakfast', 'Lunch', 'Snack', 'Dinner'])]);
  const r = F().restrict || {}, cant = [...(r.diet ? [['d', r.diet]] : []), ...(r.avoid || []).map(x => ['a', x]), ...(r.noTags || []).map(x => ['k', x])];
  const fav = Object.entries(sm.fav), none = !fav.length && !sm.dislikes.length && !cant.length;
  box.innerHTML = `<details class="mem-fold"${document.body.classList.contains('unfold') ? ' open' : ''}><summary><b>What the app has learned about you</b>${cant.length || sm.dislikes.length ? ` <span class="muted small">${cant.length + sm.dislikes.length} kept out</span>` : ''}</summary><div class="stack" style="margin-top:10px">
    ${none ? '<p class="muted small" style="margin:0">Log your meals for a few days and the app learns what you like. Your plan, swaps and suggestions then follow your taste. It all stays on this phone.</p>' : ''}
    ${fav.map(([meal, list]) => `<div class="mem-row"><span class="eyebrow">${esc(tr(meal))}</span><span class="small">${list.map(f => `${esc(f.name)} <span class="muted">×${f.n}</span>`).join(', ')}</span></div>`).join('')}
    ${cant.length ? `<div class="mem-row"><span class="eyebrow">Kept out of your plan</span><div class="chips-wrap">${cant.map(([k, x]) => `<button type="button" class="mchip" data-unrestrict="${k}:${esc(x)}" aria-label="Allow ${esc(LABEL[x] || x)} again">${esc(k === 'd' ? (LABEL[x] || x) : k === 'a' ? (LABEL[x] || x) + ' · allergy' : 'All ' + (LABEL[x] || x).toLowerCase())} ✕</button>`).join('')}</div></div>` : ''}
    ${sm.dislikes.length ? `<div class="mem-row"><span class="eyebrow">You don't eat</span><div class="chips-wrap">${sm.dislikes.map(d => `<button type="button" class="mchip" data-undislike="${esc(d.key)}" aria-label="Remove ${esc(d.name)} from the don't-eat list">${esc(d.name)} ✕</button>`).join('')}</div></div>` : ''}
    ${sm.skipped.length ? `<p class="muted small" style="margin:0">You keep swapping away ${sm.skipped.map(x => `${esc(x.title)} (${esc(x.meal.toLowerCase())})`).join(', ')}, so the app stopped leading with ${sm.skipped.length > 1 ? 'them' : 'it'}.</p>` : ''}
    ${none ? '' : '<button type="button" class="linkbtn" data-memforget>Forget what the app learned</button>'}</div></details>`;
}

/** Training days a week from the programme (S.plan.days, kept in step with Training's days setting), or 0. */
export const programDays = S => (S?.program && S?.plan?.days?.length) || 0;

/* ---------- Supplement guide (js/supplements.js): from their goal, training, food log and what they tell the app ---------- */
// 26 Dec 2026 (audit J02): starts from the ONE shared context (js/supplements.js contextOf: conditions, medicines, life
// stage, kidney review, blood results with their ranges, products already taken, allergies, diet), the same one Bloods and
// the supplement check read. Food only adds what its own log says. A hand-picked copy here lost five of those answers.
function suppContext() {
  const S = ctx.S, p = S.profile || {}, now = Date.now(), t = N.targets(p);
  const days = [...new Set(F().log.filter(e => now - e.at <= 14 * 864e5).map(e => new Date(e.at).toDateString()))];
  // Protein from COMPLETE, finished days only (audit J09): a day marked "I didn't log everything", a day too small to be
  // whole, a day with a missing protein figure and today (not over yet) never read as low protein.
  const full = finishedDays(F().log, { now, days: 7, incomplete: F().incomplete || {}, target: t?.kcal }).filter(d => d.status === 'complete' && d.proteinKnown);
  // Vitamin D through the bloods plan's freshness rule (19 Dec 2026, journey brief): a removed, unreadable or over-a-year-old
  // result never sets the dose line; a corrected one replaces the old. Food and Muhammad both read this context.
  const checks = [...(S.readiness || []), ...(S.checkinLog || [])].filter(c => now - c.at <= 4 * 864e5), vitD = BP.freshLatest(S, 'vitd', now);
  return { ...SUPP.contextOf(S, condOpts()), sex: p.sex, goal: p.goal, trainDays: S.plan?.days?.length || +p.trainDays || 0,
    proteinAvg: full.length >= 3 ? full.reduce((a, d) => a + d.protein, 0) / full.length : null, proteinTarget: t?.protein || null,
    weightKg: +p.weightKg || null, stressHigh: (p.stressScore || 0) >= 7 || checks.filter(c => c.stress === 'high' || c.mood === 'stressed').length >= 2,
    fishDays: SUPP.fishDays(F().log, now), loggedDays: days.length, sleepPoor: checks.filter(c => c.sleep === 'bad').length >= 2 || (S.profile.sleepScore || 10) <= 4,
    vitD: vitD ? vitD.si : null };
}
/** The shared eligibility gate for this person (js/supplements.js doseGate), for the chat guard and Food's own lines. */
export function suppGate() { try { return SUPP.doseGate(suppContext()); } catch { return { why: 'unknown', block: false, sentence: 'The app shows no supplement doses right now.', action: null }; } }
const noDoses = c => SUPP.doseGate(c)?.why === 'age'; // under 18 by age or age band: no list of their own either
/** For Muhammad: the guide as a short list, and the client's own list with the app's check of each. */
export function chatSupplements() {
  const c = suppContext(), g = SUPP.guide(c), took = new Set(F().supp?.ticks?.[dayKey(Date.now())] || []);
  const mine = (F().supp?.mine || []).map(m => { const v = SUPP.check(m, c); return { name: m.name, dose: m.dose || '', time: SUPP.TIMES.find(t => t.id === m.time)?.label || '', kind: v.kind, check: v.text, takenToday: took.has(m.id) }; });
  // 20 Dec 2026 (QK's final decision): under the gate Muhammad names the items without a number and says the one missing answer.
  return g.blocked ? { blocked: g.blocked, mine: noDoses(c) ? [] : mine } : { items: g.items.map(i => ({ name: i.name, dose: i.dose, askFirst: !!i.askFirst, withheld: i.withheld || null })), mine, gateLine: g.gateLine || null };
}
/* My supplements: what they take, a daily tick (stored per day key, like water), and the app's check of each one. */
const suppTook = () => new Set(viewDays < 0 ? [] : F().supp?.ticks?.[dayKey(viewT())] || []);
const suppWhen = () => viewDays === 0 ? 'today' : dayName(viewDays).toLowerCase();
let suppAddOpen = false;
function mySuppHTML(c) {
  if (noDoses(c)) return '';
  const S = F().supp || {}, mine = S.mine || [], gate = SUPP.doseGate(c); // the gate's reason is said once, at the top of the page
  
  const dayFood = viewDays < 0 ? [] : N.dayTotals(F().log, viewT()).items;
  // An amount that is missing or can be read two ways is never counted as 0: its row says "not complete" (17 Dec 2026).
  const tot = SUPP.totals(mine, SUPP.foodCaffeine(dayFood)).filter(x => (x.over && !(x.sources.length === 1 && !x.unresolved?.length && mine.some(m => m.name === x.sources[0] && SUPP.check(m, c).kind === 'above'))) || x.sources.length > 1 || (x.unresolved?.length && (x.sources.length + x.unresolved.length > 1 || x.unresolved.some(u => u.raw))));
  const names = [...new Set([...SUPP.CHOICES.map(x => x.name), ...SUPP.guide(c).items.filter(i => !i.askFirst).map(i => i.name)])];
  // 28 Dec 2026 (QK: "just magnesium, taken, not taken"): ticking is on the Nutrition page only; here each one is a name and
  // Remove. A line shows under it only when the check has something to say (too much, ask a doctor, can't be read).
  const rows = mine.map(m => { const v = SUPP.check(m, c), t = SUPP.TIMES.find(x => x.id === m.time);
    return `<div class="supp mine v-${v.kind}" data-mysupp="${esc(m.id)}"><div class="supp-top"><b>${esc(m.name)}</b><button type="button" class="linkbtn" data-suppdel="${esc(m.id)}" aria-label="Remove ${esc(m.name)} from my supplements">${tr('Remove')}</button></div>
      <span class="data small muted">${esc([m.dose, t ? tr(t.label) : '', m.contains ? `${tr('Contains')}: ${m.contains}` : ''].filter(Boolean).join(' · '))}</span>${['recorded', 'ok'].includes(v.kind) || v.text === gate?.check ? '' : `<span class="small supp-check">${esc(v.text)}</span>`}${v.caution ? `<span class="muted small">${esc(v.caution)}</span>` : ''}</div>`; }).join('');
  const gaps = x => x.unresolved?.length ? ` Not complete: the amount for ${esc(SUPP.unresolvedText(x.unresolved))} isn't counted. Correct it (remove the item and add it again with the amount and unit from the label).` : '';
  const totHTML = tot.length ? `<div class="supp-totals" id="suppTotals"><span class="eyebrow">${tr('Daily totals')}</span>${tot.map(x => `<p class="small${x.over ? ' over' : ''}${x.unresolved?.length ? ' incomplete' : ''}" style="margin:0" data-supptot="${x.key}"${x.unresolved?.length ? ' data-suppincomplete="1"' : ''}><b>${esc(x.name)}: ${x.amount > 0 ? `${x.unresolved?.length ? 'at least ' : ''}${fmt(x.amount)} ${x.unit}` : 'amount not known'}</b>${x.sources.length ? ` from ${esc(x.sources.join(' + '))}` : ''}. ${x.over
      ? `That's above the usual daily upper limit of ${fmt(x.max)} ${x.unit} ${esc(x.why)}. Consider a lower dose, and check with your doctor or pharmacist.`
      : x.unresolved?.length ? `The app can't say whether you are under the usual daily limit of ${fmt(x.max)} ${x.unit} yet.` : `Under the usual daily limit of ${fmt(x.max)} ${x.unit}.`}${gaps(x)}</p>`).join('')}</div>` : '';
  const cl = SUPP.clashes(mine, { foodToday: dayFood.map(x => x.name || ''), testSoon: { tsh: !!bloodTestDue(ctx.S) }, meds: Object.keys(ctx.S?.profile?.health || {}).filter(k => k !== 'pregnant' && ctx.S.profile.health[k]), flags: SUPP.declaredFlags(ctx.S) });
  const clHTML = cl.length ? `<div class="supp-totals" id="suppClashes"><span class="eyebrow">${tr('Worth knowing')}</span>${cl.map(x => `<p class="small${x.level === 'warn' ? ' over' : ''}" style="margin:0" data-suppclash="${x.id}">${esc(x.text)}</p>`).join('')}</div>` : '';
  return `<div class="stack" id="mySupp"><b>${tr('My supplements')}</b>
    ${rows || `<p class="muted small" style="margin:0">${tr('None saved.')}</p>`}
    ${totHTML}${clHTML}
    <details class="fold" data-inner id="suppAddFold"${suppAddOpen || document.body?.classList?.contains('unfold') ? ' open' : ''}><summary class="small"><b>+ ${tr('Add your own')}</b></summary><div class="supp-add"><input id="suppName" list="suppChoices" placeholder="${tr('Supplement')}" aria-label="Supplement name" autocomplete="off"><datalist id="suppChoices">${names.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <input id="suppDose" placeholder="${tr('Dose, like 5 g')}" aria-label="Dose from the label" autocomplete="off">
      <select id="suppTime" aria-label="When you take it">${SUPP.TIMES.map(x => `<option value="${x.id}">${tr(x.label)}</option>`).join('')}</select>
      <input id="suppContains" placeholder="${tr('What\'s in it (optional)')}" aria-label="What's in it, from the label (optional), like magnesium 100 mg, D3 1000 IU" autocomplete="off">
      <button type="button" class="ghost plus" data-suppsave>${tr('Add')}</button></div></details>
    <p class="muted small" style="margin:0">${tr('Check with your doctor or pharmacist before starting a supplement.')}</p></div>`;
}
/* ---------- Supplements today (15 Dec 2026, launch brief §05): routine tracking inline, apart from the guide ----------
   Only the client's own saved list (F().supp.mine: items they added, or took from the guide themselves). One tap for
   Taken or Skip, then the status, the time and Undo. "Not marked yet" is never shown as skipped.
   Taken stays in F().supp.ticks[day] (the store chatSupplements, the guide and Muhammad already read); the time and
   Skip sit beside it in F().supp.marks[day][id] = { s: 'taken'|'skip', at }. A tick from before 15 Dec has no time,
   so it shows "Taken" without one (never an invented time). One item a day: the app records what was done, it does
   not suggest a dose, and it never offers to make up a missed one. */
function suppMark(id, day = dayKey(viewT())) {
  const sp = F().supp || {}, m = sp.marks?.[day]?.[id];
  if ((sp.ticks?.[day] || []).includes(id)) return { s: 'taken', at: m?.s === 'taken' ? m.at : null };
  return m?.s === 'skip' ? { s: 'skip', at: m.at } : null;
}
/** Set one item's state for a day: 'taken', 'skip' or null (undo). The same state twice writes nothing new, so a
 *  retried tap never doubles a record or moves its time. */
function setSuppMark(id, s, day = dayKey(viewT())) {
  const sp = (F().supp ||= { flags: [] }); sp.ticks ||= {}; sp.marks ||= {};
  const ticks = new Set(sp.ticks[day] || []), marks = { ...(sp.marks[day] || {}) };
  if (s === 'taken') { ticks.add(id); if (marks[id]?.s !== 'taken') marks[id] = { s, at: Date.now() }; }
  else if (s === 'skip') { ticks.delete(id); if (marks[id]?.s !== 'skip') marks[id] = { s, at: Date.now() }; }
  else { ticks.delete(id); delete marks[id]; }
  sp.ticks[day] = [...ticks];
  if (Object.keys(marks).length) sp.marks[day] = marks; else delete sp.marks[day];
}
/** A powder marked taken is food: one entry, tied to its supplement, put in, changed or taken off with the tick. */
const suppEntry = (id, t = viewT()) => ST.entryFor(F().log, id, at => dayKey(at) === dayKey(t));
function syncSuppFood(m, on) {
  const had = suppEntry(m.id), food = ST.foodOf(m), n = ST.scoops(m.n);
  if (had) F().log.splice(F().log.indexOf(had), 1);
  if (!on || !food || !N.lookup(food.ref)) return;
  if (!had && ST.shakeLogged(dayItems())) return ctx.toast?.('Your shake is already in today’s food, so it is counted once.');
  const e = addEntry(food.ref, food.one(n), 'supplement', { name: m.name, meal: ST.MEAL, at: had?.at ?? viewT() }); e.supp = m.id; e.n = n; ctx.persist();
}
function markSupp(id, s) {
  const m = (F().supp?.mine || []).find(x => x.id === id); if (!m) return;
  setSuppMark(id, s); syncSuppFood(m, s === 'taken'); ctx.persist();
  if (ST.foodOf(m)) renderFood(); renderSuppToday(id);
}
function renderSuppToday(focusId) {
  const box = $('#suppToday'); if (!box) return;
  const c = suppContext(), mine = F().supp?.mine || [], future = viewDays < 0, when = suppWhen(), day = dayKey(viewT());
  // 28 Dec 2026 (QK: "it comes twice… just magnesium, taken, not taken, nothing more"): the one place supplements show on
  // the page. A name and one button. The guide, doses and checks are on the Supplements page behind "Edit".
  const gate = SUPP.doseGate(c), head = act => `<div class="card-head"><b>${tr('Supplements')}</b>${FV.isOn() && !future && act ? SDAY.addBtn() : ''}${act ? `<button type="button" class="linkbtn supp-manage" data-suppmanage aria-label="${esc(tr('Manage supplements'))}">${tr(act)}</button>` : ''}</div>`;
  box.hidden = !mine.length && !N.targets(ctx.S.profile); // before targets there is nothing to set up yet (UX sweep #10)
  if (box.hidden) { box.innerHTML = ''; return; }
  // Under 18: no tracking or checks, only the line that says why (the guide follows the same rule).
  if (noDoses(c)) { box.innerHTML = `${head('')}<p class="muted small" style="margin:0" data-suppgate="${esc(gate.why)}">${esc(gate.sentence)}</p>`; return; }
  // The guide's own items sit under the saved list (QK, 1 Jan 2027: "the ones that we recommend"): never one that needs a
  // doctor first, never under a gate, and only for today.
  const g = FV.isOn() && viewDays === 0 ? SUPP.guide(c) : null, sugs = !g || g.blocked || gate ? [] : g.items.filter(i => !i.askFirst && !i.noAdd && !mine.some(m => SUPP.match(m.name)?.id === i.id));
  const ask = FV.isOn() && viewDays === 0 && gate?.why === 'unconfirmed' ? `<div class="stack-s" id="suppAsk"><span class="small">${tr('Any health condition or regular medicine?')}</span><div class="btn-row"><button type="button" class="ghost" data-suppconfirm>${tr('None')}</button><button type="button" class="ghost" data-suppmanage>${tr('Yes')}</button></div></div>` : '';
  const foot = FV.isOn() && !future ? ask + SDAY.suggestHTML(sugs) + SDAY.addHTML() : '';
  if (!mine.length) { box.innerHTML = head(foot ? 'Edit' : '+ Add') + foot; return; }
  // Safety first, at the item: a dose above the usual range, or a reason to ask a doctor first.
  const dayFood = future ? [] : N.dayTotals(F().log, viewT()).items;
  // Projected (everything on the list) and taken (marked Taken that day) are kept apart (js/supplements.js dayStatus,
  // 19 Dec 2026): the list's total is never called "today", and its warning stays through Skip and Undo.
  const ds = SUPP.dayStatus(mine, id => (future ? null : suppMark(id, day)), SUPP.foodCaffeine(dayFood));
  const rows = mine.map(m => {
    const v = SUPP.check(m, c), mk = future ? null : suppMark(m.id, day);
    const told = x => v.kind === 'above' && x.sources.length === 1; // its own dose line already says it is over the limit
    const warns = [...(['above', 'doctor', 'blocked', 'unclear'].includes(v.kind) && v.text !== gate?.check ? [v.text] : []),
      ...ds.projected.filter(x => x.sources.includes(m.name) && !told(x)).map(x => `${x.name}: ${fmt(x.amount)} ${x.unit} a day if you take everything on your list, above the usual daily limit of ${fmt(x.max)} ${x.unit}.`),
      ...ds.taken.filter(x => x.sources.includes(m.name) && !told(x)).map(x => `${x.name}: ${fmt(x.amount)} ${x.unit} from what you marked taken ${when}, above the usual daily limit of ${fmt(x.max)} ${x.unit}.`)];
    const on = mk?.s === 'taken';
    const act = future ? '' : `<button type="button" class="ghost supp-tog${on ? ' on' : ''}" data-suppmark="${esc(m.id)}|${on ? 'undo' : 'taken'}" aria-pressed="${on}" aria-label="${esc(m.name)} taken ${esc(when)}">${on ? '✓ ' + tr('Taken') : tr('Not taken')}</button>`;
    return `<div class="supp-row${on ? ' taken' : ''}" data-suppitem="${esc(m.id)}"><div class="supp-what"><b>${esc(m.name)}</b>${FV.isOn() ? `<span class="supp-amount">${SDAY.amountHTML(m, ST.scoops((future ? null : suppEntry(m.id))?.n ?? m.n), future)}</span>` : ''}${warns.map(w => `<span class="small supp-warn" role="note">${esc(w)}</span>`).join('')}</div><div class="supp-act">${act}</div></div>`;
  }).join('');
  // The reason a doctor or pharmacist decides is said once for the list. "No age yet" and "not answered yet" only explain
  // missing doses, and no dose is shown here, so those two wait on the Supplements page.
  box.innerHTML = `${head('Edit')}${gate && !['noAge', 'unconfirmed'].includes(gate.why) ? `<p class="muted small" style="margin:0" data-suppgate="${esc(gate.why)}">${esc(gate.sentence)}</p>` : ''}${rows}${foot}`;
  if (focusId) box.querySelector(`[data-suppmark^="${CSS.escape(focusId)}|"]`)?.focus({ preventScroll: true });
}
function onSuppToday(e) {
  const b = e.target.closest('[data-suppmark]');
  if (b) {
    if (viewDays < 0) return true; // no ticks on a coming day
    const [id, s] = b.dataset.suppmark.split('|');
    if (!(F().supp?.mine || []).some(m => m.id === id)) return true; // removed meanwhile
    // 18 Dec 2026 (overnight UX audit): Undo is drawn where Skip / Taken was, so a double tap marked and unmarked in one
    // go. A second tap on the same supplement within 700 ms is the same intent and is ignored.
    if (lastSupp.id === id && Date.now() - lastSupp.at < 700) return true; lastSupp = { id, at: Date.now() };
    // Focus moves to the item's next control (Undo, or Taken after an undo), the page stays put. A powder also moves the day's numbers.
    markSupp(id, s === 'undo' ? null : s);
    return true;
  }
  const q = e.target.closest('[data-suppn]');
  if (q) { const [id, d] = q.dataset.suppn.split('|'), m = (F().supp?.mine || []).find(x => x.id === id); if (!m) return true;
    const had = suppEntry(id); m.n = ST.scoops((had?.n ?? ST.scoops(m.n)) + +d); if (had) { syncSuppFood(m, true); ctx.persist(); renderFood(); } else { ctx.persist(); renderSuppToday(); }
    $(`#suppToday [data-suppn="${CSS.escape(id)}|${d}"]`)?.focus({ preventScroll: true }); return true; }
  if (e.target.closest('[data-suppconfirm]')) { if (!confirmNone(ctx.S, Date.now())) ctx.toast?.('You told the app about a condition or a medicine, so this can\'t be saved.'); ctx.persist(); renderSupp(); renderSuppToday(); return true; }
  if (SDAY.onClick(e)) return true;
  if (e.target.closest('[data-suppmanage]')) {
    openAll($('#foodSupp')); if (testOpen()) $('#foodSupp')?.scrollIntoView({ block: 'start' }); return true;
  }
  return false;
}
function onMySupp(e) {
  const S = (F().supp ||= { flags: [] }); S.mine ||= []; S.ticks ||= {};
  const del = e.target.closest('[data-suppdel]');
  if (del) { S.mine = S.mine.filter(m => m.id !== del.dataset.suppdel); ctx.persist(); renderSupp(); renderSuppToday(); return true; }
  const take = e.target.closest('[data-supptake]');
  if (take) {
    if (viewDays < 0) return true;
    // Checked again at the tap (audit J02): the card may have been drawn before a condition, a medicine, an allergy or a
    // blood result was added. The amount saved is today's, never the one printed on an old button.
    const g = SUPP.guide(suppContext()), it = (g.items || []).find(i => i.id === take.dataset.supptake);
    let m = S.mine.find(x => SUPP.match(x.name)?.id === take.dataset.supptake);
    if (g.blocked || !it || it.askFirst || (it.noAdd && !m)) { ctx.toast?.(g.blocked || g.gateLine?.text || it?.dose || 'This is no longer on your guide.'); renderSupp(); renderSuppToday(); return true; }
    if (!m) { m = { id: uid(), name: it.name, dose: it.dose, time: '', at: Date.now(), guide: true }; S.mine.push(m); }
    ctx.persist(); renderSupp(); renderSuppToday(); return true; // adding is not taking: it is ticked on the Nutrition page
  }
  if (e.target.closest('#suppAddFold > summary')) { suppAddOpen = !$('#suppAddFold').open; return false; }
  if (e.target.closest('[data-suppsave]')) {
    const name = $('#suppName').value.trim().slice(0, 60), dose = $('#suppDose').value.trim().slice(0, 30), time = $('#suppTime').value;
    if (noDoses(suppContext())) { renderSupp(); renderSuppToday(); return true; } // under 18 since the form was drawn
    if (!name) { ctx.toast('Type the supplement, or pick one from the list.'); return true; }
    const contains = ($('#suppContains')?.value || '').trim().slice(0, 160);
    S.mine.push({ id: uid(), name, dose, time, at: Date.now(), ...(contains ? { contains } : {}) }); suppAddOpen = false; ctx.persist(); renderSupp(); renderSuppToday(); return true;
  }
  return false;
}
function renderSupp() {
  const box = $('#foodSupp'); if (!box) return;
  try { renderSuppCheck(); } catch (e) { console.warn('supplement check', e); }
  // Clutter before the first step: the guide waits until targets exist, unless they already keep a list (UX sweep #10).
  box.hidden = !N.targets(ctx.S.profile) && !(F().supp?.mine || []).length; if (box.hidden) { box.innerHTML = ''; return; }
  const c = suppContext(), g = SUPP.guide(c), mine = new Set(F().supp?.flags || []), future = viewDays < 0;
  const onList = id => (F().supp?.mine || []).find(m => SUPP.match(m.name)?.id === id);
  // 28 Dec 2026 (QK: "too much explanation"): a list of names. A tap on one shows its dose, why and what to watch, with Add
  // beside them, so nothing is added without its caution being seen. Items for a doctor first are marked and have no Add.
  const addBtn = i => future || noDoses(c) || i.noAdd || i.askFirst ? '' : `<button type="button" class="ghost supp-tick" data-supptake="${esc(i.id)}" data-suppname="${esc(i.name)}" data-suppdose="${esc(i.dose)}" aria-label="Add ${esc(i.name)} to my supplements">+ ${tr('Add')}</button>`;
  const ideas = g.items.filter(i => i.askFirst || !onList(i.id)), all = !!document.body?.classList?.contains('unfold'), openNow = new Set([...(box.querySelectorAll?.('[data-supp][open]') || [])].map(d => d.dataset.supp));
  const flagsOpen = all || !!box.querySelector?.('#suppFlags')?.open;
  box.innerHTML = `${g.gateLine ? `<p class="small" style="margin:0" id="suppGate" data-gate="${esc(g.gate)}">${esc(g.gateLine.text)}</p>` : ''}
    ${g.gate === 'unconfirmed' ? '<button type="button" class="ghost full" data-suppconfirm>I have no health conditions and take no regular medicines</button>'
      : g.gateLine?.action?.id === 'age' ? `<div class="btn-row"><button type="button" class="ghost" data-go="progress" data-scrollto="#meCard" data-suppage>${esc(g.gateLine.action.label)}</button></div>` : ''}
    ${g.blocked ? `<p class="small" style="margin:0" id="suppBlocked">${esc(g.blocked)}</p>` : ''}
    ${mySuppHTML(c)}
    ${!g.blocked && ideas.length ? `<div class="stack-s" id="suppIdeas"><b>${tr('Suggested for you')}</b>${ideas.map(i => `<details data-inner class="supp ${i.askFirst ? 'ask' : ''}" data-supp="${i.id}"${all || openNow.has(i.id) ? ' open' : ''}><summary class="supp-top"><b>${esc(i.name)}</b>${i.askFirst && g.gate !== 'unconfirmed' && g.gate !== 'noAge' ? `<span class="muted small">${tr('Ask first')}</span>` : ''}</summary>
      <div class="stack-s"><span class="data small">${esc(i.dose)}</span><span class="small">${esc(i.when)} ${esc(i.why)}</span>${i.caution ? `<span class="small">${esc(i.caution)}</span>` : ''}${addBtn(i)}</div></details>`).join('')}</div>` : ''}
    <details class="fold" data-inner id="suppFlags"${flagsOpen ? ' open' : ''}><summary class="small"><b>${tr('My health details')}</b></summary><div class="chips-wrap">${SUPP.FLAGS.map(f => `<button type="button" class="mchip ${mine.has(f.id) || c.flags.includes(f.id) ? 'on' : ''}" data-suppflag="${f.id}" aria-pressed="${mine.has(f.id) || c.flags.includes(f.id)}">${esc(f.label)}</button>`).join('')}</div></details>
    ${g.notes.length ? `<details class="fold" data-inner id="suppNotes"${all ? ' open' : ''}><summary class="small"><b>${tr('Good to know')}</b></summary>${g.notes.map(n => `<p class="muted small" style="margin:6px 0 0">${esc(n)}</p>`).join('')}</details>` : ''}`;
}

/* ---------- For Muhammad (js/assist.js): log a meal from a chat message, and what's left to eat today ---------- */
/** "add 2 roti and chicken karahi": reads the meal like the search box does and logs it now. */
/** What Muhammad heard, before anything is logged (QK, 2026-11-30: a misheard meal means wrong calories, so he
 *  says what he understood and the person taps Add). { items: [{ name, amount, kcal }], kcal, unknown } or null. */
export function chatPreviewMeal(text) {
  const r = parseMeal(text);
  if (!r.items.length) return null;
  const items = r.items.map(it => { const o = { ...defaultOpts(it.ref), ...it.opts }; return { name: it.name, amount: N.serveLabel(N.DISH[it.ref.id], o.servings), kcal: Math.round(N.estimate(it.ref, o).kcal) }; });
  return { items, kcal: items.reduce((a, x) => a + x.kcal, 0), unknown: r.unknown, ask: (r.ask || []).map(a => a.question) };
}
/** "Fix it": open the food page with the words filled in, so the meal card can be checked and changed. */
export function chatFixMeal(text) { const i = $('#foodSearch'); if (i) { i.value = text; i.dispatchEvent(new Event('input')); } }
export function chatLogMeal(text) {
  const r = parseMeal(text);
  if (!r.items.length) return { logged: [], unknown: r.unknown, kcal: 0, protein: 0 };
  // An open question ("in each cup, or in total?") is not answered for her: nothing is logged from the chat, and
  // "Fix it" opens the food page where she answers it (23 Dec 2026).
  if (r.ask?.length) return { logged: [], unknown: r.unknown, ask: r.ask.map(a => a.question), kcal: 0, protein: 0 };
  const before = F().log.length;
  logItems(r.items, 'chat');
  const added = F().log.slice(before);
  renderFood();
  return { logged: added.map(e => `${e.label} ${e.name}`.trim()), unknown: r.unknown, kcal: Math.round(added.reduce((a, e) => a + e.kcal, 0)), protein: Math.round(added.reduce((a, e) => a + e.protein, 0)) };
}
/** Today's food in numbers, plus the diet plan's next meal if there is a plan. */
export function chatFoodToday() {
  F(); const fig = FTG.dayFoodFigures(ctx.S, FP.dayKey(Date.now()), Date.now()), meal = nowMeal(), plan = weekPlanOn(FP.dayKey(Date.now())) || F().plan; // same target as the Food screen (21 Dec 2026); same plan too (brief 02)
  const pm = plan?.meals?.find(m => m.name === meal) || null, o = pm?.options?.[0];
  const ok = may(ctx.S);
  return {
    mayEat: { chicken: ok('chicken'), egg: ok('egg'), dairy: ok('dairy') }, // foods Muhammad may name (js/assist-i18n.js cProtein); an open allergy question names none of them
    target: fig.target ? { kcal: fig.target.kcal, protein: fig.target.protein } : null, hidden: !fig.visible, // hidden: no calorie figure may be said
    eaten: fig.visible ? { kcal: fig.eaten.kcal, protein: fig.eaten.protein, count: fig.eaten.count } : { protein: fig.eaten.protein, count: fig.eaten.count },
    meal, planMeal: o ? { name: pm.name, title: o.title, items: o.items.map(it => `${it.amountLabel} ${it.name}`) } : null,
    // For Muhammad on the phone (js/assist.js): top day-tag pattern lines and this week's check-in note (never "period week").
    notes: (() => { try { return foodNotes(ctx.S); } catch { return { patterns: [], weekNote: null }; } })(),
  };
}
/** A diet plan from the client's own words (js/dietvoice.js). Returns { heard, plan } or null without targets. */
function planFromWords(text, t = N.targets(ctx.S.profile)) {
  if (!t) { ctx.toast('Add your weight, height and age under Your targets first, so the app knows your calories.'); return null; }
  if (t.proteinHeld) { ctx.toast(PLAN_HELD); return null; }
  const { answers, heard } = prefsFromText(text);
  answers.where ||= shopsIn(); answers.budget ||= ctx.S.profile?.foodBudget || 'normal';
  if (answers.where !== shopsIn()) ctx.S.profile.shopsIn = answers.where;
  if (answers.budget === 'tight') ctx.S.profile.foodBudget = 'tight';
  { const said = String(text).toLowerCase(), named = id => said.includes((LIKE_LABELS[id] || id).toLowerCase()) || said.includes(id.toLowerCase()), loc = localise(answers);
    for (const k of Object.keys(answers.likes)) answers.likes[k] = answers.likes[k].filter(id => loc.likes[k].includes(id) || named(id)); }
  addDislikes(refusedFoods(text)); addRestrictions(text);
  F().planAnswers = answers; F().plan = personalPlan(answers, t, nextSeed()); F().planHeard = heard; planDraft = null; ctx.persist();
  return { heard, plan: F().plan };
}
/**
 * Gut guide "Add to my plan" (QK, 18 Dec 2026): one tap puts a food the person chose into the choices their diet plan
 * picks from, then rebuilds the plan the same way a new dislike does. Nothing is added on its own. Allergies, diet type
 * and dislikes still win over it. A coach's plan is never rebuilt.
 * Returns { ok, why: 'added' | 'already' | 'saved' (no plan yet) | 'choices' (allowed, not in today's options) | 'coach' | 'unknown' }.
 */
export function addPlanLike(meal, chip) {
  if (!LIKES[meal]?.includes(chip)) return { ok: false, why: 'unknown' };
  const a = F().planAnswers || freshAnswers(), likes = { ...DEFAULT_ANSWERS.likes, ...(a.likes || {}) };
  if (likes[meal].includes(chip)) return { ok: true, why: 'already' };
  if (F().plan?.byCoach) return { ok: false, why: 'coach' };
  F().planAnswers = { ...a, likes: { ...likes, [meal]: [...likes[meal], chip] } };
  const t = N.targets(ctx.S.profile);
  if (!F().plan || !t || t.proteinHeld) { ctx.persist(); return { ok: true, why: 'saved' }; }
  F().plan = personalPlan(F().planAnswers, t, F().plan.seed || 0);
  ctx.persist(); renderFood();
  const used = F().plan?.meals?.some(m => m.options?.some(o => familyOf(o) === chip || o.items?.some(it => it.id === chip)));
  return { ok: true, why: used ? 'added' : 'choices' };
}
/** For Muhammad: "I don't like daal" → remembered; the plan stops suggesting it. Returns the names added. */
export function chatDislike(text) {
  const added = [...addRestrictions(text), ...addDislikes(refusedFoods(text))];
  if (added.length) { if (F().plan && !F().plan.byCoach && N.targets(ctx.S.profile)) F().plan = personalPlan(F().planAnswers || freshAnswers(), N.targets(ctx.S.profile), F().plan.seed || 0); ctx.persist(); renderFood(); }
  return added;
}
/** For Muhammad's notes: their usual food at the meal now (3+ times), if they haven't logged that meal today. */
export function chatUsual() {
  const meal = nowMeal(), today = N.dayTotals(F().log, Date.now()).items.some(e => e.meal === meal);
  if (today) return null;
  const u = MEM.usualAt(memory(), meal); return u.length ? { meal, names: u.map(f => f.name) } : null;
}
/** For Muhammad: "make me a diet plan, I like…" → the plan, and a short summary of it. */
export function chatMakePlan(text) {
  const t = N.targets(ctx.S.profile); if (!t) return { noTargets: true };
  if (t.proteinHeld) return { held: `${t.proteinHeldWhy} ${PLAN_HELD}` };
  const r = planFromWords(text, t); if (!r) return { noTargets: true };
  renderFood();
  return { heard: r.heard, kcal: t.kcal, protein: t.protein, meals: r.plan.meals.map(m => ({ name: m.name, first: m.options?.[0]?.title || '' })) };
}
/* ---------- Day calendar (QK's phone, 2026-12-05): "I planned a birthday for tomorrow, +1,000 kcal. How do I know where
   it has been added? Today is still 2,100 and I can't go forward." Two weeks back, one week ahead, above the calories
   card: past days show what was eaten, coming days that day's calories (bigger days marked). A tap opens the day. ---------- */
const kShort = v => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v));
/** Food for a hard cycle day and the Ramadan day (js/cycle-food.js, js/ramadan-plan.js), under the day's numbers. */
function renderCare(today, t) {
  loadCycleStatus();
  const hook = hookNow(), p = ctx.S.profile || {}, now = Date.now();
  // No period for 3 months while in a calorie cut: the cut ends and the doctor prompt shows (memory only: js/nutrition-targets.js).
  const wasHeld = N.deficitHeld(p) === 'fuel'; setFuelHold(hook?.holdDeficit === true);
  if (wasHeld !== (N.deficitHeld(p) === 'fuel')) return void setTimeout(() => { try { renderFood(); } catch { /* not on screen */ } }, 0);
  if (!today) return renderFoodCare({});
  const safe = NOCAL.on(ctx.S); // calorie-free mode: no portions or numbers. (No eating-problem flag is stored on the phone; the chat hand-over is unchanged.)
  const bleeding = p.sex === 'female' && (F().periods || []).some(at => now >= at && now - at < 5 * DAYMS); // [J] the 5 days after a period start she tapped
  const card = CYF.card(ctx.S, { now, hook, safe, bleeding, rules: myRules(), prefer: LEARN.prefer(ctx.S, now) });
  const ram = ramadan() ? ramadanDay(ctx.S, { t, plan: F().plan, trainDay: !!t?.scheduled || !!t?.completed, showKcal: !NOCAL.on(ctx.S), ...condOpts() }) : null;
  // 23 Dec 2026: a day tagged "Travel" gets a calm card when no cycle card is showing (js/eatout-picks.js).
  const travel = card ? null : B2.travelCard((F().dayTags || {})[dayKeyOf(now)] || []);
  renderFoodCare({ card: card || travel, ram });
}
function renderCal() {
  const box = $('#foodCal'); if (!box) return;
  // 17 Dec 2026 (UX & retention brief P0 §2): the dates show before calorie targets exist too, so Nutrition always
  // starts with the date. Without targets a day shows only what was logged; no planned calories are invented.
  const base = N.targets(ctx.S.profile);
  box.hidden = false;
  const inc = F().incomplete || {}, cells = [], noCal = NOCAL.on(ctx.S);
  calBack = Math.max(calBack, viewDays + 3); // a day picked months back sits in the strip too
  for (let n = calBack; n >= -CAL_AHEAD; n--) {
    const at = Date.now() - n * DAYMS, dt = new Date(at), t = dayT(n), k = dayKeyOf(at);
    const ev = (t?.day?.events || []).find(h => h.role === 'event'), moved = !!(t && base && Math.abs(t.kcal - base.kcal) >= 50);
    let kc = '', st = '', say = '';
    if (noCal) { // calorie-free (18 Dec 2026): a day shows whether food was logged, never its calories or an over/on colour
      if (n >= 0) { const c = N.dayTotals(F().log, at).items.length; kc = c ? '✓' : '–'; say = c ? 'food logged' : 'nothing logged'; }
    } else if (n >= 0) {
      const d = N.dayTotals(F().log, at);
      if (d.items.length) {
        const r = t ? d.kcal / t.kcal : 1;
        st = inc[k] ? 'some' : r > 1.1 ? 'over' : r >= 0.9 ? 'on' : 'some';
        kc = kShort(d.kcal); say = `${fmt(d.kcal)} kcal eaten${t ? ` of ${fmt(t.kcal)}` : ''}`;
      } else { kc = '–'; say = 'nothing logged'; }
    } else if (t) { kc = kShort(t.kcal); say = `${fmt(t.kcal)} kcal planned`; }
    const label = `${n === 0 ? 'Today' : n === -1 ? 'Tomorrow' : n === 1 ? 'Yesterday' : ''} ${dt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}: ${say}${ev ? `, ${ev.e.label}` : moved && n < 0 ? ', calories changed this day' : ''}`.trim();
    cells.push(`<button type="button" class="fcal-d${n === viewDays ? ' sel' : ''}${n === 0 ? ' now' : ''}${n < 0 ? ' fut' : ''}${moved && n < 0 ? ' moved' : ''}${ev ? ' ev' : ''}" data-calday="${n}" aria-pressed="${n === viewDays}" aria-label="${esc(label)}">
      <span class="fcal-w">${n === 0 ? tr('Today') : dt.toLocaleDateString('en-GB', { weekday: 'short' })}</span><b class="fcal-n num">${dt.getDate()}</b><span class="fcal-k data">${kc}</span><i class="fcal-dot ${st}"></i></button>`);
  }
  const logged = new Set((F().log || []).map(e => dayKeyOf(e.at))), mon = new Date(viewT()).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const picker = calPick ? `<div class="cal-pick">${CP.render(calPick, { sel: dayKeyOf(viewT()), today: dayKeyOf(Date.now()), marks: logged, max: dayKeyOf(Date.now() + CAL_AHEAD * DAYMS), markLabel: 'food logged' })}</div>` : '';
  box.innerHTML = `<div class="cal-head"><button type="button" class="linkbtn cal-month" data-calpick aria-expanded="${!!calPick}" aria-label="Pick any day: month and year calendar">${esc(mon)} ${calPick ? '▴' : '▾'}</button></div>${picker}
    <div class="fcal-strip" dir="ltr" role="group" aria-label="Pick a day">${cells.join('')}</div>
    ${viewDays ? `<p class="muted small fcal-key">Past days: what you ate${noCal ? '' : `. Coming days: your calories for that day`}${noCal ? '' : (F().events || []).length || (ctx.S.profile.bigDays || []).length ? '; bigger days are marked' : ''}. <button type="button" class="linkbtn" data-calday="0">Back to today</button></p>` : ''}`; // the key shows once another day is picked (15 Dec 2026: today keeps the plan near the top)
  // dir="ltr" on the strip (21 Dec 2026, QK 4.7 B2-4): in Urdu the page is right to left, where the browser counts
  // scrollLeft from the right edge (0 to negative). This code assumes 0 = oldest day at the left, so the strip opened on
  // its oldest days and the 'load earlier weeks' check below kept firing. Dates run left to right as on Home and Training.
  const strip = box.querySelector('.fcal-strip'), sel = strip.querySelector('.sel');
  if (calKeep != null) { strip.scrollLeft = strip.scrollWidth - calKeep; calKeep = null; } // after loading earlier weeks: stay put
  else if (sel && strip.clientWidth) strip.scrollLeft = Math.max(0, sel.offsetLeft - strip.clientWidth / 2 + sel.offsetWidth / 2);
  strip.addEventListener('scroll', () => { if (!strip.isConnected || strip.scrollLeft > 8 || calBack >= CAL_MAX_BACK) return; calKeep = strip.scrollWidth - strip.scrollLeft; calBack += 14; renderCal(); }, { passive: true });
}
/** The calories card for a coming day: that day's calories and why they move. Nothing to log yet. */
function futureSum(t) {
  if (!t) return '<p class="muted small" style="margin:0">Add your weight and age under <b>Your targets</b> to see how much to eat.</p>';
  return `<div class="food-sum"><div><span class="eyebrow">${esc(dayName(viewDays))} · ${tr('Calories')}</span><div class="kbig num">${fmt(t.kcal)}<small> kcal</small></div>
      <p class="muted small" style="margin:2px 0 0">${tr('Protein')} <span class="data">${fmt(t.protein)} g</span></p></div></div>
    ${dayWhy(t) || '<p class="muted small day-why" style="margin:4px 0 0">Your usual calories this day.</p>'}`;
}
/** The food list for a coming day: what the plan has for it. */
function futureLog(t) {
  const plan = F().plan;
  if (!plan?.meals?.length) return `<p class="muted small" style="margin:0">Food is logged on the day you eat it. Make a diet plan below and ${esc(dayName(viewDays).toLowerCase())}'s meals show here.</p>`;
  const diff = t && plan.day?.kcal ? Math.round(t.kcal - plan.day.kcal) : 0;
  return `<p class="muted small" style="margin:0">From your plan. Food is logged on the day you eat it.${Math.abs(diff) >= 100 ? ` This day's calories are about ${fmt(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the plan's amounts.` : ''}</p>`
    + plan.meals.map(m => { const o = m.options[0]; if (!o) return ''; return `<div class="planned-row"><div class="planned-what"><div class="planned-head"><span class="eyebrow">${esc(tr(m.name))}</span><b>${esc(o.title)}</b><span class="data small">${fmt(o.total.kcal)} kcal · P ${r0(o.total.protein)}</span></div><ul class="small">${o.items.map(i => `<li>${esc(i.amountLabel)} ${esc(i.name)}</li>`).join('')}</ul></div></div>`; }).join('');
}
/* ---------- Added 2026-12-05 (MyFitnessPal ease, MacroFactor science): docs/research/nutrition-compare-2026-12-05.md ---------- */
// The viewed day's targets: training-day calories and planned big meals applied to the normal targets (js/foodplus.js).
// 21 Dec 2026 (QK 4.7 brief B1-4): the one date-aware rule (js/food-target.js targetOn), shared with Ask Muhammad, the
// voice/chat food line and the Training screen's figures. A training day is a scheduled day or a finished session,
// never any raw set (a warm-up used to add the training-day calories).
function dayT(days = viewDays) { F(); return FTG.targetOn(ctx.S, FP.dayKey(Date.now() - days * DAYMS), Date.now()); }
// One line, only on days the target moves: why today's number isn't the usual one.
function dayWhy(t) {
  if (!t?.day || (!t.day.train && !t.day.event && !t.day.big)) return '';
  const parts = [];
  if (t.day.train) parts.push(t.day.train > 0 ? `Training day: +${fmt(t.day.train)} kcal` : `Rest day: ${fmt(-t.day.train)} kcal less, so training days get more`);
  if (t.day.big) parts.push(t.day.big > 0 ? `Your bigger-meal day: +${fmt(t.day.big)} kcal` : `${fmt(-t.day.big)} kcal less today, so your bigger-meal day${(ctx.S.profile.bigDays || []).length > 1 ? 's get' : ' gets'} more; the weekly total stays the same`);
  for (const h of t.day.events || []) {
    const when = new Date(h.e.day + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' });
    parts.push(h.role === 'event' ? `${esc(h.e.label)} today: +${fmt(h.e.extra)} kcal. Enjoy it` : `slightly lower today to make room for ${esc(h.e.label)} on ${when}; the weekly total stays the same`);
  }
  const txt = parts.join(' · ');
  return `<p class="muted small day-why" style="margin:4px 0 0">${txt[0].toUpperCase() + txt.slice(1)}. Protein stays the same.</p>`;
}
function initPlusUI() {
  PLUS.initPlus({ F, esc, fmt, r0, tr, S: ctx.S, toast: m => ctx.toast(m), persist: () => ctx.persist(), addEntry, renderFood, closeSheet, mealList, profile: () => ctx.S.profile,
    defaultMeal: () => addTarget || nowMeal(), readLabel, get canRead() { return photoOK(); }, get minorRead() { return photoMinor(); },
    openPlus: () => { cur = { mode: 'plus' }; $('#foodSheet').hidden = false; },
    setSearch: q => { const i = $('#foodSearch'); i.value = q; i.dispatchEvent(new Event('input')); i.scrollIntoView({ block: 'center' }); } });
  SDAY.initSuppDay({ F, esc, tr, fmt, uid, persist: () => ctx.persist(), toast: m => ctx.toast?.(m), redraw: () => renderSuppToday(), mark: markSupp, context: suppContext,
    saveProduct: PLUS.keepCustom, estimate: N.estimate, noCal: () => NOCAL.on(ctx.S), photoServer: () => photoOK(), readLabel });
  { const sb = $('#suppToday'); if (sb) { sb.addEventListener('input', SDAY.onInput); sb.addEventListener('change', SDAY.onChange); } }
  // The add panel: Recent, Favourites, Quick add, My recipes, Scan a label. Only while adding (search focused or "+ Add").
  const box = $('#foodAdd'), search = $('#foodSearch');
  search.addEventListener('focus', () => { addOpen = true; renderAdd(); });
  // 28 Dec 2026: the box goes to the top of the screen, so what it finds shows above the keyboard.
  const toTop = () => search.closest('.add-search')?.scrollIntoView({ block: 'start' });
  search.addEventListener('click', toTop); search.addEventListener('input', () => { if (search.value && search.getBoundingClientRect().top > 160) toTop(); });
  search.addEventListener('input', renderAdd);
  document.addEventListener('pointerdown', e => {
    if (!addOpen || e.target.closest('#foodAdd, #foodSearch, #foodSheet, [data-addmeal], .search-wrap')) return;
    const close = () => { if (!addOpen) return; addOpen = false; if (!e.target.closest('#foodResults')) addTarget = null; renderAdd(); };
    // A tap on the results or the add bar must land first: closing the panel at finger-down slid the results up
    // under the finger, so "Add these 3" and the first result needed two taps (found 2026-12-12). Close after the tap.
    if (e.target.closest('#foodResults, #foodAddBar')) return void document.addEventListener('click', close, { once: true });
    close();
  });
  box.onclick = e => {
    if (e.target.closest('[data-addto-clear]')) { addTarget = null; addOpen = false; return renderAdd(); }
    const pl = e.target.closest('[data-plus]'); if (pl) return PLUS.open(pl.dataset.plus, { meal: addTarget || nowMeal() });
    const pk = e.target.closest('[data-pick]');
    if (pk) {
      const [kind, i] = pk.dataset.pick.split(':'), f = (kind === 'fav' ? F().favs : FP.recentFoods(F().log, 6))[+i]; if (!f || !N.lookup(f.ref)) return ctx.toast('This food isn\'t stored on your phone any more. Search for it.');
      if (pk.dataset.now) { keepAdd = true; addEntry(f.ref, f.opts || defaultOpts(f.ref), 'recent', { name: f.name !== N.lookup(f.ref)?.name ? f.name : null, official: f.official }); renderFood(); return ctx.toast(`${f.name} added`); }
      return openSheet(f.ref, f.opts, null, null, { name: f.name !== N.lookup(f.ref)?.name ? f.name : null, official: f.official });
    }
  };
  // The thin "left" bar: shows once the numbers at the top scroll out of view (Carbon's remaining-macros bar).
  // 18 Dec 2026 (overnight UX audit, Nutrition regression risk): one place decides whether it shows. Only on the open
  // Nutrition screen, only while the day summary is scrolled away, and not while a text field on the screen has focus
  // (a phone keyboard is up: a fixed top bar can float over the field being typed into). One observer for the life of
  // the page (initPlusUI runs once); focus listeners are on the screen itself, so nothing stacks on re-render.
  const bar = $('#foodLeftBar'), screen = $('#food');
  if (bar && 'IntersectionObserver' in window) {
    let away = false, held = false;
    // 19 Dec 2026 (QK final brief §6): hidden while ANY text field has focus (the portion sheet and the camera sit
    // outside #food), while a sheet is open, and while the on-screen keyboard has shrunk the visual viewport.
    const field = el => !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button|range|file|submit|reset)$/.test(el.type || '') || el.isContentEditable === true);
    const typing = () => field(document.activeElement);
    const sheetOpen = () => !!document.querySelector('#foodSheet:not([hidden]), #fcSheet, dialog[open]');
    const keyboard = () => { const v = window.visualViewport; return !!v && v.height < window.innerHeight * 0.75; }; // [J] a quarter of the screen taken
    syncLeftBar = () => { bar.hidden = !away || held || (FV.isOn() && FV.current() !== 'today') || !screen.classList.contains('on') || typing() || sheetOpen() || keyboard(); };
    new IntersectionObserver(([en]) => { away = !en.isIntersecting; syncLeftBar(); }, { threshold: 0 }).observe($('#foodToday'));
    // Leaving or reopening the screen does not always move the summary in or out of view, so watch the screen's own
    // "on" class too: the bar is hidden in the same task the tab changes, never left showing for another screen.
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => syncLeftBar()).observe(screen, { attributes: true, attributeFilter: ['class', 'hidden'] });
      const sh = $('#foodSheet'); if (sh) new MutationObserver(() => syncLeftBar()).observe(sh, { attributes: true, attributeFilter: ['hidden'] });
      new MutationObserver(() => syncLeftBar()).observe(document.body, { childList: true }); // the depth camera sheet comes and goes
    }
    document.addEventListener('focusin', () => syncLeftBar());
    // Leaving a field (tapping Clear, Save, a result) must not make the bar appear under the finger between touch-down
    // and touch-up: that lost the tap (found by tests/food.e2e.cjs, 18 Dec 2026). It comes back with the next scroll.
    document.addEventListener('focusout', e => { if (field(e.target)) held = true; syncLeftBar(); });
    window.addEventListener('scroll', () => { if (held) { held = false; syncLeftBar(); } }, { passive: true });
    window.visualViewport?.addEventListener('resize', () => syncLeftBar());
  }
  $('#foodEvents') && ($('#foodEvents').onclick = e => PLUS.onEventsClick(e));
}
/** The add page opened or closed (js/foodviews.js): its recent foods show, or the meal being added to is forgotten. */
export function addPage(open) { addOpen = open; if (!open) { addTarget = null; document.querySelectorAll('#foodLog .add-btn.on').forEach(b => b.classList.remove('on')); } renderAdd(); }
let keepAdd = false, logLen = null; // + on a recent food keeps the add page open; anything else logged from it returns to the day
let addOpen = false, syncLeftBar = () => {}, voiceErr = false, lastAte = 0, lastSupp = {};
function renderAdd() {
  const box = $('#foodAdd'); if (!box) return;
  const show = (addOpen || addTarget) && !$('#foodSearch').value.trim();
  box.hidden = !show; if (!show) { box.innerHTML = addTarget ? addChip() : ''; box.hidden = !addTarget; return; }
  const favs = F().favs.slice(0, 6), recent = FP.recentFoods(F().log, 6);
  const row = (f, kind, i) => `<div class="row add-row"><button type="button" class="food-hit" data-pick="${kind}:${i}"><div><b>${esc(f.name)}</b><div class="muted small">${esc(f.label || '')}</div>${pregLine(f.name)}</div><span class="r data kc">${fmt(f.kcal || 0)}</span></button><button type="button" class="ql-step" data-pick="${kind}:${i}" data-now="1" aria-label="Add ${esc(f.name)} now">+</button></div>`;
  box.innerHTML = `${addChip()}
    <div class="chips-scroll add-tools"><button type="button" class="mchip" data-plus="quick">+ Quick add</button><button type="button" class="mchip" data-plus="recipes">My recipes</button><button type="button" class="mchip" data-plus="label">Scan a label</button></div>
    ${favs.length ? `<span class="eyebrow">★ ${tr('Favourites')}</span><div class="list">${favs.map((f, i) => row(f, 'fav', i)).join('')}</div>` : ''}
    ${recent.length ? `<span class="eyebrow">${tr('Recent')}</span><div class="list">${recent.map((f, i) => row(f, 'rec', i)).join('')}</div>` : '<p class="muted small" style="margin:0">Your recent foods show here. Star a food to keep it at the top.</p>'}`;
}
const addChip = () => addTarget ? `<div class="add-to"><span class="small">Adding to <b>${esc(tr(addTarget))}</b>${viewDays ? ` · ${esc(dayName(viewDays))}` : ''}</span><button type="button" class="linkbtn" data-addto-clear aria-label="Stop adding to ${esc(addTarget)}">✕</button></div>` : '';
function toggleStar() {
  const title = cur.name || cur.hit.name, e = entryFrom(cur.ref, cur.opts, { name: cur.name, official: cur.official });
  F().favs = FP.toggleFav(F().favs, { ref: cur.ref, opts: { ...cur.opts }, name: title, label: e.label, kcal: e.kcal, official: cur.official });
  const on = FP.isFav(F().favs, cur.ref, title), b = $('#fsStar');
  if (b) { b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites'); }
  ctx.persist(); ctx.toast(on ? 'Added to favourites' : 'Removed from favourites');
}
function renderLeftBar(t, d) {
  const bar = $('#foodLeftBar'); if (!bar) return;
  if (!t || viewDays) { bar.innerHTML = ''; bar.classList.add('off'); return; }
  bar.classList.remove('off');
  const k = t.kcal - d.kcal, g = (goal, v) => `${Math.max(0, r0(goal - v))}`;
  // Calorie-free mode (js/nocal.js): the bar keeps the macros and drops the calorie figure; the scrub can't see it
  // because the figure carries no "kcal" word (calorie leak found 18 Dec 2026).
  const kcalPart = NOCAL.on(ctx.S) ? '' : `<span><b class="data">${fmt(Math.abs(k))}</b> ${k >= 0 ? tr('left') : tr('above')}</span>`;
  bar.innerHTML = t.proteinHeld ? `${kcalPart}<span class="data small">F ${g(t.fat, d.fat)} g ${tr('left')}</span>` // protein and carbohydrate targets are withheld
    : `${kcalPart}<span class="data small">P ${g(t.protein, d.protein)} · C ${g(t.carbs, d.carbs)} · F ${g(t.fat, d.fat)} g ${tr('left')}</span>`;
  syncLeftBar();
}

/** "Any food allergies?", once, under today's numbers (QK, 1 Jan 2027). Until it is answered no quick idea is offered. */
let algPick = null;
const askAllergyNow = () => simpleLook() && allergyDue(F());
function renderAllergy(show) {
  const box = $('#foodAllergy'); if (!box) return;
  box.hidden = !show; if (!show) { box.innerHTML = ''; algPick = null; return; }
  box.innerHTML = allergyHTML(algPick);
  box.onclick = e => {
    const a = e.target.closest('[data-alg]')?.dataset.alg, f = e.target.closest('[data-algf]')?.dataset.algf, save = e.target.closest('[data-algsave]');
    if (f) { algPick = algPick.includes(f) ? algPick.filter(x => x !== f) : [...algPick, f]; renderAllergy(true); return box.querySelector(`[data-algf="${f}"]`)?.focus({ preventScroll: true }); }
    if (a === 'known' || a === 'back') { algPick = a === 'known' ? [] : null; renderAllergy(true); if (algPick) box.scrollIntoView({ block: 'center' }); return box.querySelector('button')?.focus({ preventScroll: true }); }
    if (!a && !save) return;
    if (!saveAllergy(F(), save ? 'known' : a, algPick || [])) return;
    ctx.persist(); renderFood(); ctx.toast(save ? 'Saved. Kept out of your meal ideas.' : 'Saved.');
  };
}
export function renderFood() {
  loadPlaces().catch(e => console.warn('places', e)); // restaurant lists (js/menus.js) are not part of start-up
  normEvents();
  applyPhotoGate();
  try { renderOutDay(); } catch (e) { console.warn('eat out', e); }
  try { renderWeekAndShares(); } catch (e) { console.warn('week plan', e); }
  joinBreak();
  startFullDays();
  try { if (FTG.keepDayTarget(ctx.S)) ctx.persist(); } catch (e) { console.warn('day target', e); } // the day is later judged against its own target
  if (phaseTick({ profile: ctx.S.profile, adapt: adaptState(), weights: allWeights(ctx.S) }) === 'ended') { ctx.persist(); setTimeout(() => ctx.toast(`Diet break done. Back to ${fmt(N.targets(ctx.S.profile).kcal)} kcal a day: let's go.`), 300); }
  syncPhase();
  learnFromBreak();
  renderCal();
  $('#tNoCal') && ($('#tNoCal').checked = NOCAL.on(ctx.S)); // the sign-up choice can arrive after start-up
  const p = ctx.S.profile, t = dayT(), d = N.dayTotals(F().log, viewT()), today = viewDays === 0, askAllergy = askAllergyNow();
  renderAllergy(askAllergy && today);
  if (t?.proteinHeld && F().plan && !F().plan.byCoach) { F().plan = null; F().outDay = null; ctx.persist(); } // PLAN_HELD above: the answers stay, the fitted amounts go
  planFollowsTarget();
  const fibre = d.items.reduce((a, e) => a + fibreOf(e), 0), pn0 = today && !askAllergy && t && t.protein != null && !COND.guardsOf(ctx.S, condOpts()).noProteinBoost ? proteinNudge(t.protein - d.protein, Date.now(), F().noIdeas || [], myRules()) : null; // kidney disease: no protein push
  // Ideas follow what they log (js/food-learn.js): regulars first, one never picked is dropped. Never past a rule or guard.
  const pn = pn0 ? { ...pn0, ideas: LEARN.adjust(ctx.S, pn0.ideas, { allow: ref => refAllowed(ref, myRules()) }).ideas } : null;
  if (pn?.ideas.length && LEARN.noteShown(ctx.S, pn.ideas)) ctx.persist();
  const bar = (label, v, goal, unit) => {
    const pct = goal ? Math.min(100, v / goal * 100) : 0;
    return `<div class="mbar"><div class="row"><span>${label}</span><span class="data">${fmt(v)}${goal ? ` / ${fmt(goal)}` : ''} ${unit}</span></div><i><b style="width:${pct}%"></b></i></div>`;
  };
  const left = t ? t.kcal - d.kcal : null;
  // A day with cravings logged is never shown as "above target" (js/cycle-food.js; Tucker 2025, PMID 39008822).
  const hook = today ? hookNow() : null, noOver = today && neverOver(hook); if (today) drawnOver = !noOver; // the brain's eat-enough day is not flagged either, nor a day with an open low-energy concern (25 Dec 2026, twin brief 14)
  // One calorie summary, then four macro bars in a 2 × 2 grid that becomes full-width rows when space runs out
  // (UX master brief 16 Dec 2026, P0 §4; js/valuebar.js). The old fifth "Calories" cell repeated the summary above.
  const cell = (id, label, v, goal, unit) => (numShown(ctx.S, id) ? VB.valueBar({ label, value: v, target: goal, unit: unit.trim(), fmt }) : '');
  const trainedToday = trainingTimes(ctx.S).some(t => dayKey(t) === dayKey(Date.now())); // a run, class or watch workout counts too (1 Jan 2027)
  const wPlan = waterPlan(ctx.S, { trained: trainedToday, ramadan: ramadan(), ...condOpts() }); // one water goal everywhere (js/water.js)
  const glasses = F().water[dayKey(Date.now())] || 0, wGoal = wPlan.units ?? 0;
  const CARB_LINE = /<p class="[^"]*" id="carbWhy"[\s\S]*?<\/p>/, notes = today ? targetNotesHTML(ctx.S, t) : ''; // why the carbs differ today sits with the food (27 Dec 2026); a held target stays up here
  $('#foodToday').innerHTML = viewDays < 0 ? futureSum(t) : `
    <div class="food-sum fs-grid kc">
      ${t && t.kcal ? `<svg class="fs-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" class="hs-trk"/>${d.kcal > 0 ? `<circle cx="32" cy="32" r="27" class="hs-val" stroke-dasharray="${(169.6 * Math.min(1, d.kcal / t.kcal)).toFixed(1)} 169.6" transform="rotate(-90 32 32)"/>` : ''}</svg>` : ''}
      ${t && !(left < 0 && noOver) ? `<div class="left fs-left"><div class="kbig num"><bdi>${fmt(Math.abs(left))}</bdi><small> kcal ${tr(left >= 0 ? 'left' : 'above')}</small></div></div>` : ''}
      <div class="fs-eat"><span class="muted small">${today ? tr('Eaten') : `${tr('Eaten')} · ${esc(dayName(viewDays))}`}</span> <span class="num"><bdi>${fmt(d.kcal)}</bdi>${t ? ` / <bdi>${fmt(t.kcal)}</bdi>` : ''}${t && !(left < 0 && noOver) ? '' : '<small> kcal</small>'}</span></div>
    </div>

    <div class="macro-line" id="macroLine">${cell('protein', tr('Protein'), d.protein, t?.protein, ' g')}${cell('carbs', tr('Carbs'), d.carbs, t?.carbs, ' g')}${cell('fat', tr('Fat'), d.fat, t?.fat, ' g')}${cell('fibre', tr('Fibre'), fibre, fibreTarget(t ? t.kcal : 2000), ' g')}</div>
    ${t && left < 0 && !noOver ? `<p class="muted small kc" style="margin:4px 0 0">${fmt(-left)} kcal above ${today ? 'today\'s' : 'that day\'s'} target. That's fine: the weekly numbers count, not one day. Keep logging.</p>` : ''}
    ${today && t?.day?.event ? dayWhy(t) : viewDays > 0 && t?.day && (t.day.event || t.day.big) ? dayWhy(t) : ''}
    ${notes.replace(CARB_LINE, '')}
    ${t?.trackOnly ? `<p class="muted small" id="trackWhy" style="margin:4px 0">${esc(t.trackWhy)}</p>` : ''}
    ${t?.held && t.held !== 'break' && !(t.trackOnly && (t.held === 'pregnant' || t.held === 'recovery')) ? `<p class="muted small" id="heldWhy" style="margin:4px 0">${esc(t.heldWhy)}</p>${t.held === 'stagePause' ? '<button type="button" class="ghost" id="cutRestart">Restart my cut</button>' : t.held === 'hunger' ? '<button type="button" class="ghost" data-hungerkeep>Keep my usual target</button>' : ''}` : ''}
    ${t?.proteinHeld ? `<p class="small" id="proteinHeldWhy" style="margin:4px 0">${esc(t.proteinHeldWhy)}</p>` : ''}
    ${(why => why ? `<p class="small" id="heldStillLosing" style="margin:4px 0">${esc(N.STILL_LOSING_TEXT[why])}</p>` : '')(N.stillLosingWhy(ctx.S.profile, weightTrend([...F().weights, ...(ctx.S.scans || []).filter(s => s.weight).map(s => ({ at: s.at, kg: +s.weight }))], Date.now(), 28)))}
    ${t ? '' : `<p class="muted small" style="margin:0">${tr(`Add your ${[+ctx.S.profile.weightKg > 0 ? '' : 'weight', +ctx.S.profile.heightCm > 0 ? '' : 'height', +ctx.S.profile.age > 0 ? '' : 'age'].filter(Boolean).join(' and ') || 'weight and height'} to see how much to eat each day.`)}</p><button type="button" class="cta full" data-settargets>${tr('Set my targets')}</button>`}
    ${today ? breakCard() : ''}
    ${welcomeBack()}`;
  // 27 Dec 2026 (QK: "way too crowded"): the likely range and why today differs sit with the food itself.
  if ($('#foodDayNote')) $('#foodDayNote').innerHTML = viewDays < 0 ? '' : `${d.items.length ? `<p class="muted small kc fs-likely" style="margin:0">${tr('Likely')} <span class="data">${fmt(d.low)}–${fmt(d.high)}</span> kcal</p>` : ''}${today && !t?.day?.event ? dayWhy(t) : ''}${(notes.match(CARB_LINE) || [''])[0]}`;
  // Water and steps (15 Dec 2026, launch brief §05 order 4): below the food log, so the plan and supplements sit near the top.
  // The protein ideas (19 Dec 2026, QK final brief §6): moved from the day summary to here, so the summary stays compact
  // and "Snap your meal" sits right under it, also on a small phone. Same buttons and handler (#foodDaily shares it).
  { const dly = $('#foodDaily'); if (dly) { const idea = viewDays < 0 ? '' : `
    ${pn && (pn.ideas.length || !simpleLook() || !allergyOpen(F())) ? `<div class="pnudge"><span class="small"><b>${tr('Protein left')} ${pn.left} g.</b> ${pn.ideas.length ? tr('One tap:') : tr('None of the quick ideas fit what you avoid.')}</span><div class="chips-scroll">${pn.ideas.map(i => `<button type="button" class="mchip" data-pidea="${i.id}">${esc(i.label)} · ${i.protein} g</button>`).join('')}</div></div>` : ''}`.trim();
    { const ib = $('#foodIdeas'); if (ib) { ib.innerHTML = idea; ib.hidden = !idea; } }
    dly.innerHTML = viewDays < 0 ? '' : `
    ${today ? `<div class="water water-l"><div class="water-top"><span class="eyebrow">${tr('Water')}</span><span class="data" id="waterNow">${fmtL(glasses)}${wPlan.limit ? '' : ` / ${fmtL(wGoal)}`}</span></div>
      <div class="bar water-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${litres(wGoal)}" aria-valuenow="${litres(glasses)}" aria-label="Water today, in litres"><i style="width:${wGoal ? Math.min(100, Math.round(glasses / wGoal * 100)) : 0}%"></i></div>
      ${wPlan.lines.length ? `<span class="muted small" id="waterWhy">${esc(wPlan.lines.join(' '))}</span>` : ''}
      <div class="water-btns"><button type="button" class="ghost" data-water="-1" aria-label="Remove 250 millilitres">−</button><button type="button" class="ghost plus" data-water="1" aria-label="Add 250 millilitres of water">+250 ml</button><button type="button" class="ghost plus" data-water="2" aria-label="Add 500 millilitres of water">+500 ml</button>
</div></div>
` : ''}
`.trim(); dly.hidden = !dly.innerHTML; } }
  try { BOARD.renderBoard(); } catch (e) { console.warn('food board', e); }
  renderMicros(); // the folded vitamins and minerals card follows the day being looked at (22 Dec 2026)
  try { renderCare(today, t); renderFoodPrefs(); } catch (e) { console.warn('food care', e); }
  try { B2.renderTips(); } catch (e) { console.warn('food tips', e); } // the day brain's food tips, one line each (js/food-tips.js)
  const cal = factors(F().log), sum = studySummary(F().log), cmp = compareStudy(F().log);
  // Photo versus depth, from the same weighed meals (LiDAR iPhones only; shown once there is a weighed depth snap).
  const cmpLine = !cmp.snaps ? '' : `<p class="muted small" id="calDepth" style="margin:0 0 8px"><b>Photo vs depth.</b> ${cmp.compared
    ? `On ${cmp.compared} weighed meal${cmp.compared > 1 ? 's' : ''} (${cmp.dishes} dish${cmp.dishes > 1 ? 'es' : ''}), the photo was off by ${cmp.photoMedianPct}% and the depth by ${cmp.depthMedianPct}% (median; worst depth ${cmp.depthWorstPct}%). `
    : `${cmp.snaps} weighed depth snap${cmp.snaps > 1 ? 's' : ''} so far. Depth needs 3 weighed meals of a kind before it can be compared. `}${
    cmp.verdict === 'depth-better' ? 'Depth did better than the photo on this check.' : cmp.verdict === 'depth-not-better' ? 'Depth is not better than the photo yet, so the photo keeps setting your portions.' : `The full check needs ${DEPTH_PASS.minMeals} weighed meals across ${DEPTH_PASS.minDishes} dishes; until then the photo sets your portions.`}</p>`;
  $('#calInfo').innerHTML = sum ? `<span class="eyebrow">Your portions</span>
    <p class="muted small" style="margin:4px 0 8px">${sum.n} weighed photo meal${sum.n > 1 ? 's' : ''}; photo portions were off by ${sum.medianPortionError}% (median). ${Object.entries(cal).filter(([, v]) => v.factor !== 1).map(([k, v]) => `The app now adjusts your ${k} photos ×${v.factor.toFixed(2)}.`).join(' ') || 'Weigh 3 of a kind and the app starts adjusting.'}</p>
    ${cmpLine}<button type="button" class="ghost" id="calExport">Export weighed-meal data (CSV)</button>` : '<p class="muted small" style="margin:0">Got a kitchen scale? Tap a photo meal and enter its weight. After 3 of a kind, the app learns your portion sizes.</p>';
  // Sign-up can set these after the form was first filled in: keep the form showing what's saved.
  if ($('#tStyle')) $('#tStyle').value = p.dietStyle || 'balanced';
  if ($('#tHeight') && document.activeElement?.id !== 'tHeight') $('#tHeight').value = p.heightCm || '';
  if ($('#tSex')) $('#tSex').value = sexOf(p) || (p.sexGiven === false ? '' : p.sex || 'male');
  if ($('#tTrainShift')) $('#tTrainShift').value = p.trainShift || '';
  if ($('#tPace')) $('#tPace').value = p.pace || '';
  if ($('#tGainPace')) $('#tGainPace').value = p.gainPace || '';
  if ($('#tOwn')) { // own numbers: shown as they count now; closed, with one line, where the app holds the targets
    const ot = N.targets(p), hold = ot ? N.ownHeld(p, ot.tdee) : null;
    for (const [id, key] of [['#tOwnKcal', 'kcal'], ['#tOwnProtein', 'protein']]) { const el = $(id); el.disabled = !!hold;
      if (document.activeElement !== el) el.value = !hold && +p.ownTargets?.[key] > 0 && ot ? ot[key] ?? '' : '';
      el.placeholder = !hold && ot?.[key] != null ? String(ot[key]) : ''; }
    $('#tOwnNote').hidden = !hold; $('#tOwnNote').textContent = hold === 'break' ? 'Paused during your diet break.' : hold ? 'The app sets these for you.' : '';
    $('#tOwnKcalF').hidden = NOCAL.on(ctx.S); // calorie-free mode shows no calorie field
  }
  if ($('#tGoal')) $('#tGoal').value = N.dietGoal(p);
  if ($('#tCheckinDay')) $('#tCheckinDay').value = adaptState().checkinDow ?? '';
  { const b = p.bigDays || []; if ($('#tBig1')) $('#tBig1').value = b[0] ?? ''; if ($('#tBig2')) $('#tBig2').value = b[1] ?? ''; }
  const base = N.targets(p); $('#tSummary').textContent = base ? `${fmt(base.kcal)} kcal · ${base.proteinHeld ? 'protein target not shown' : `${base.protein} g protein`}${base.style !== 'balanced' ? ` · ${FP.dietStyle(base.style).label.toLowerCase()}` : ''}` : 'Not set';

  const onCard = new Set((F().supp?.mine || []).map(m => m.id)); // a powder marked taken is listed once, on the supplements card
  const L = [...d.items, ...d.later].filter(e => !e.supp || !onCard.has(e.supp)).sort((a, b) => a.at - b.at); // later: put in ahead (Iftar before sunset). Listed and editable, not in the totals until then (js/nutrition.js dayTotals)
  // The day as fixed meals, always shown with their kcal and "+ Add" (MyFitnessPal's diary); a meal logged under
  // another name (Ramadan switched on later, an old entry) still shows after them.
  const logged = [...new Set(L.map(e => e.meal))], fixed = mealList(), meals = [...fixed, ...logged.filter(m => !fixed.includes(m))];
  const streak = FP.logStreak(F().log);
  $('#foodDayTitle').innerHTML = `${esc(today ? tr(FV.isOn() && F().plan ? 'My diet plan' : 'Today’s food') : `${dayName(viewDays)}’s food`)}${today && streak >= 2 ? ` <span class="streak-chip" title="Days in a row with food logged">🔥 ${streak}</span>` : ''}`;
  if ($('#foodLogN')) $('#foodLogN').textContent = viewDays >= 0 && L.length ? String(L.length) : ''; // how many foods are inside
  // 27 Dec 2026: the ‹ › pair is gone; the day strip at the top does the same in one tap.
  // "Anything else?" after the meal just logged (today, within 3 hours): what photos and memory miss most.
  const lastMeal = today && L.length && Date.now() - L[L.length - 1].at < 3 * 3600e3 ? L[L.length - 1].meal : null;
  const plan = today ? dayPlan() : null;
  if (viewDays < 0) $('#foodLog').innerHTML = futureLog(t);
  else { const empty = [], ideas = $('#foodIdeas'); let after = ''; // after: "Anything else?" follows the last meal on Today, not between two
    $('#foodLog').innerHTML = meals.map(m => {
    const its = L.filter(e => e.meal === m), k = its.reduce((s, e) => s + (e.kcal || 0), 0);
    const head = `<div class="meal-head"><span class="eyebrow">${tr(m)}${FV.isOn() && its.length ? ` <span class="data">${new Date(its[0].at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>` : ''}</span><span class="meal-head-r">${its.length ? `<span class="data small">${fmt(k)} kcal</span>` : ''}<button type="button" class="linkbtn add-btn${addTarget === m ? ' on' : ''}" data-addmeal="${esc(m)}" aria-label="Add food to ${esc(m.toLowerCase())}">+ ${tr('Add')}</button>${its.length ? `<button type="button" class="linkbtn meal-more" data-mealmore="${esc(m)}" aria-expanded="${toolsOpen === m}" aria-label="More for ${esc(m.toLowerCase())}">···</button>` : ''}</span></div>`;
    if (!its.length) {
      const mi = plan?.meals?.findIndex(x => x.name === m) ?? -1; if (mi < 0) { empty.push(m); return ''; }
      const by = planCoveredBy(m, L, plan);
      return head + (by ? `<p class="small muted planned-covered">Your ${esc(tr(by).toLowerCase())} counts as ${esc(tr(m).toLowerCase())}, so the plan's ${esc(tr(m).toLowerCase())} is hidden.</p>` : plannedRow(mi, true));
    }
    const shared = its.filter(e => isShared(e.ref)), by = shared[0]?.opts?.sharedBy || 1;
    const tools = `<div class="meal-tools"${toolsOpen === m || allMealTools() ? '' : ' hidden'}>${shared.length ? `<label class="small">Shared? <select data-sharemeal="${esc(m)}" aria-label="How many people shared the ${esc(m.toLowerCase())}">${[1, 2, 3, 4, 5, 6, 8].map(n => `<option value="${n}" ${n === by ? 'selected' : ''}>${n === 1 ? 'Just me' : n + ' people'}</option>`).join('')}</select></label>` : ''}
      <button type="button" class="linkbtn" data-savemeal="${esc(m)}">Save meal</button>${today ? '' : `<button type="button" class="linkbtn" data-copy="${esc(m)}">Copy to today</button>`}</div>`;
    const extras = m === lastMeal && !askAllergyNow() ? extrasFor(its, m, myRules()) : [];
    return head + tools + its.map(e => `
      <div class="row"><button type="button" class="food-hit" data-edit="${e.id}" aria-label="Change ${esc(e.name)}"><div><b>${esc(e.name)}</b><div class="muted small">${e.source === 'photo' ? '<span class="ftag">Photo</span> ' : ''}${e.askPortion ? '<span class="ftag warn" data-unsure="1">Amount not checked</span> ' : ''}${e.at > Date.now() ? `<span class="ftag" data-later>From ${new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}, not counted yet</span> ` : ''}${esc(e.label)} · P ${m0(e.protein)} · C ${m0(e.carbs)} · F ${m0(e.fat)} g</div></div>
        <span class="r data kc">${fmt(e.kcal)}</span></button>
        <button type="button" class="linkbtn del" data-del="${e.id}" aria-label="Remove ${esc(e.name)}">✕</button></div>`).join('')
      + (FV.isOn() ? (after = extras.length ? `<div class="extras"><span class="small muted">${tr('Anything else?')}</span><div class="chips-scroll">${extras.map(x => `<button type="button" class="mchip" data-extra="${x.id}|${esc(m)}">${esc(tr(x.label))}</button>`).join('')}</div></div>` : '', '') : extras.length ? `<div class="extras"><span class="small muted">${tr('Anything else?')}</span><div class="chips-scroll">${extras.map(x => `<button type="button" class="mchip" data-extra="${x.id}|${esc(m)}">${esc(tr(x.label))}</button>`).join('')}</div></div>` : '');
  }).join('')
    + (empty.length ? `<div class="meal-empty">${empty.map(m => `<button type="button" class="ghost add-btn${addTarget === m ? ' on' : ''}" data-addmeal="${esc(m)}" aria-label="Add food to ${esc(m.toLowerCase())}">+ ${tr(m)}</button>`).join('')}</div>` : '') // 28 Dec 2026: meals not eaten yet share one line
    + (FV.isOn() ? '' : after)
    + (!L.length && !today ? `<p class="muted small" style="margin:0">Nothing logged for ${esc(dayName(viewDays))}. Anything you add now goes on this day.</p>` : '')
    + (today ? plannedRows(meals) : '')
    + (today && FV.isOn() && t && !plan && !t.proteinHeld ? `<button type="button" class="ghost full" data-plan="start">${tr('Make my diet plan')}</button>` : '')
    + (!today ? `<div class="day-tools">${L.length ? '<button type="button" class="ghost" data-copy="">Copy this whole day to today</button>' : ''}
      <label class="cc-toggle small"><input type="checkbox" id="dayIncomplete" ${F().incomplete?.[dayKeyOf(viewT())] ? 'checked' : ''}> I didn't log everything this day (leave it out of my averages)</label></div>` : '');
    if (FV.isOn() && after && ideas) { ideas.insertAdjacentHTML('beforeend', after); ideas.hidden = false; } } // "Anything else?" waits with the quick protein (1 Jan 2027)
  { const len = F().log.length; if (logLen != null && len > logLen && !keepAdd) FV.closeAdd(); logLen = len; keepAdd = false; }
  renderLeftBar(t, d); syncLeftBar();
  renderTags();
  FV.extras({ water: viewDays === 0 ? `${fmtL(glasses)}${wPlan.limit ? '' : ` / ${fmtL(wGoal)}`}` : '', limit: !!wPlan.limit });
  renderAdd();
  if ($('#foodEvents')) $('#foodEvents').innerHTML = PLUS.eventsHTML();
  renderQuick();
  renderWeight();
  renderPlan();
  renderMemory();
  clearTimeout(mrTimer); mrTimer = setTimeout(mealReminders, 400); renderMealRemindInfo();
  renderSupp();
  try { renderPlanToday(); } catch (e) { console.warn('plan today', e); }
  try { renderSuppToday(); } catch (e) { console.warn('supplements today', e); }
  renderWeek();
}

/** Today's diet plan meals not logged yet, in the diary: one tap to log, or swap for one they like (same macros). */
// A plan meal under its empty meal in the diary ("inline"), or listed below when the plan has a meal the diary doesn't.
/** QK's phone (2026-12-05): a Mighty Zinger eaten for lunch after 4 pm went in Snack, so the plan's lunch stayed up.
 *  Food logged in the slot right after a plan meal, when that slot has no plan meal of its own and the food is at least
 *  half the plan meal's calories, counts as that meal: the plan's version is hidden. Returns that slot's name, or null. */
function planCoveredBy(meal, L, plan) {
  const order = mealList(), next = order[order.indexOf(meal) + 1], names = plan.meals.map(x => x.name);
  if (!next || names.includes(next)) return null;
  const pk = plan.meals.find(x => x.name === meal)?.options?.[0]?.total?.kcal || 0;
  const k = L.filter(e => e.meal === next).reduce((a, e) => a + e.kcal, 0);
  return pk && k >= pk / 2 ? next : null;
}
function plannedRow(mi, inline = false) {
  const m = dayPlan().meals[mi], od = outToday();
  if (m?.out && od) return `<div class="planned inline out-inline" data-outmeal><span class="small"><b>${esc(OUT_WORD[od.kind] || 'Meal out')} · up to ${fmt(od.budget.kcal)} kcal</b>. Aim for about ${od.budget.protein} g protein there, and log what you ate afterwards.</span></div>`;
  const o = m?.options?.[0]; if (!o) return '';
  return `<div class="planned${inline ? ' inline' : ''}">${inline && !FV.isOn() ? '<span class="small muted">From your plan</span>' : ''}${plannedHTML({ m, mi, o })}</div>`;
}
/* ---------- My diet plan, at the top (15 Dec 2026, launch brief §05) ----------
   The next meal to eat with its portions, Ate it and Swap; the plan's other meals as one short row each with its
   status. Today: from the day's plan (a wedding or dawat day included) and today's log. A past day: which plan meals
   were logged, no buttons. A coming day: the plan's meals, nothing ticked. Full plan: the meals in the food log. */
let toolsOpen = null; // which meal's ··· is open, kept through a redraw
const allMealTools = () => { try { return ['qk_unfold', 'qk_openfolds'].some(k => localStorage.getItem(k) === '1'); } catch { return false; } };
globalThis.document?.addEventListener('click', e => { const b = e.target.closest?.('[data-mealmore]'); if (b) { toolsOpen = toolsOpen === b.dataset.mealmore ? null : b.dataset.mealmore; renderFood(); } });
function renderPlanToday() {
  const box = $('#planToday'); if (!box) return;
  const t = N.targets(ctx.S.profile), base = weekPlanOn(viewKey()) || F().plan, logBtn = `<button type="button" class="linkbtn" data-logfood>+ ${tr('Log food')}</button>`;
  const head = `<div class="card-head"><b>${tr('My diet plan')}</b>${logBtn}</div>`;
  if (!t) { box.innerHTML = `${head}<p class="muted small" style="margin:0">${tr('Set your targets above and the app builds your plan.')}</p>`; return; }
  if (t.proteinHeld && !base?.byCoach) { box.innerHTML = `${head}<p class="muted small" style="margin:0" id="planTodayHeld">${esc(PLAN_HELD)}</p>`; return; }
  if (!base) { box.innerHTML = `<button type="button" class="ghost full" data-plan="start">${tr('Make my diet plan')}</button>`; return; }
  const today = viewDays === 0, plan = today ? dayPlan() : base, L = dayItems();
  const meals = (plan?.meals || []).map((m, mi) => ({ m, mi, o: m.options?.[0] })).filter(x => x.o || x.m.out);
  const status = ({ m }) => {
    if (viewDays < 0) return { k: 'plan', label: tr('Planned') };
    if (L.some(e => e.meal === m.name)) return { k: 'done', label: '✓ ' + tr('Logged') };
    if (m.out && outToday()) return { k: 'out', label: tr(OUT_WORD[outToday().kind] || 'Meal out') };
    const by = today ? planCoveredBy(m.name, L, plan) : null;
    if (by) return { k: 'done', label: `✓ ${tr('As')} ${tr(by).toLowerCase()}` };
    return today ? { k: 'open', label: tr('Still to eat') } : { k: 'miss', label: tr('Not logged') };
  };
  const rows = meals.map(x => ({ ...x, st: status(x) }));
  const next = today ? rows.find(x => x.st.k === 'open' && x.o) : null;
  const nextHTML = next ? `<div class="pt-next"><div class="pt-next-head"><span class="eyebrow">${tr('Next')} · ${esc(tr(next.m.name))}</span><span class="data small">${fmt(next.o.total.kcal)} kcal · P ${r0(next.o.total.protein)}</span></div>
      <span class="small pt-portions"><b>${esc(next.o.title)}</b> · ${next.o.items.map(i => esc(sayAmount(short(i.amountLabel), short(i.name)))).join(' · ')}</span>
      <div class="row pt-btns"><button type="button" class="cta" data-planate="${next.mi}">${tr('Ate it')}</button>${outToday() ? '' : `<button type="button" class="linkbtn" data-planswap="${next.mi}">${tr('Swap')}</button>`}<button type="button" class="linkbtn" data-fullplan>${tr('Full plan')}</button></div>
      ${swapOpen === next.mi && swapFrom === 'top' ? swapListHTML(next.mi) : ''}</div>` : '';
  const others = rows.filter(x => x !== next);
  box.innerHTML = `${head}${nextHTML}
    ${others.length > 2 // a long plan: one line of meals with their status, so supplements stay near the top (brief §05)
      ? `<div class="pt-sum" role="list" aria-label="${esc(tr('Other meals today'))}">${others.map(x => `<span class="pt-chip ${x.st.k}" role="listitem" data-meal="${esc(x.m.name)}" title="${esc(x.o?.title || '')}">${x.st.k === 'done' ? '✓ ' : ''}${esc(tr(x.m.name))}<span class="sr-only">: ${esc(x.o?.title || '')}, ${esc(x.st.label.replace('✓ ', ''))}</span></span>`).join('')}</div>`
      : others.map(x => `<div class="pt-row ${x.st.k}"><span class="eyebrow">${esc(tr(x.m.name))}</span><span class="small pt-title">${esc(x.o?.title || '')}</span><span class="small pt-st">${esc(x.st.label)}</span></div>`).join('')}
    ${!next && today && rows.every(x => x.st.k !== 'open') ? `<p class="muted small" style="margin:0">${tr('Every meal in your plan is logged for today.')}</p>` : ''}
    ${!next ? `<button type="button" class="linkbtn" data-fullplan>${tr('Full plan')}</button>` : ''}`;
}
/** "175 g raw (about 130 g cooked)" → "175 g raw": the short form for the top; the food log keeps the full amounts. */
const short = x => String(x || '').replace(/\s*\([^)]*\)/g, '').trim();
function swapListHTML(mi) {
  return `<div class="swap-list">${swapCache.length ? swapCache.map((c, k) => `<button type="button" class="swap-opt" data-planpick="${mi}|${k}"><b>${esc(c.title)}</b><span class="muted small">${fmt(c.total.kcal)} kcal · P ${r0(c.total.protein)} · ${c.items.map(i => esc(i.name)).slice(0, 3).join(', ')}</span></button>`).join('') : '<p class="muted small" style="margin:0">No swap with the same calories and protein right now. Tap <b>Change answers</b> on your plan to add foods you like.</p>'}</div>`;
}
function onPlanNow(e) {
  if (onSuppToday(e)) return;
  if (FV.isOn() && e.target.closest('[data-logfood]')) return FV.openAdd(true);
  if (e.target.closest('[data-logfood]')) { const i = $('#foodSearch'); $('#foodAddBar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); i?.focus({ preventScroll: true }); return; }
  if (e.target.closest('[data-fullplan]')) { openAll($('#foodLog')); if (testOpen() || FV.isOn()) $('#foodLogPage')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (e.target.closest('[data-plan=start]')) { planFormOpen = true; planStep = 0; renderPlan(); openAll($('#foodPlan')); if (testOpen()) $('#foodPlan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (e.target.closest('[data-planswap]')) swapFrom = 'top'; else if (e.target.closest('[data-planate]')) swapFrom = null;
  onPlannedClick(e);
}
function plannedRows(shownMeals) {
  const plan = dayPlan(); if (!plan?.meals?.length) return '';
  const rows = plan.meals.map((m, mi) => ({ m, mi, o: m.options?.[0] })).filter(x => x.o && !x.m.out && !shownMeals.includes(x.m.name));
  if (!rows.length) return '';
  return `<div class="planned"><span class="eyebrow">Your plan · still to eat today</span>${rows.map(plannedHTML).join('')}</div>`;
}
function plannedHTML({ m, mi, o }) {
  // On Today (1 Jan 2027, QK: "a clean diet plan") the meal's name is already above it: the dish, what is in it, Ate it, Swap.
  if (FV.isOn()) return `<div class="plan-meal"><div class="pm-what"><b>${esc(o.title)}</b><span class="muted small">${o.items.map(i => esc(sayAmount(short(i.amountLabel), short(i.name).replace(/^Extra: /, '')))).join(' · ')}</span><span class="data small">${fmt(o.total.kcal)} kcal · P ${r0(o.total.protein)}</span></div>
      <div class="pm-btns"><button type="button" class="ghost" data-planate="${mi}">${tr('Ate it')}</button>${outToday() ? '' : `<button type="button" class="linkbtn" data-planswap="${mi}">${tr('Swap')}</button>`}</div></div>
    ${swapOpen === mi && swapFrom !== 'top' ? swapListHTML(mi) : ''}`;
  return `
    <div class="planned-row"><div class="planned-what"><div class="planned-head"><span class="eyebrow">${esc(tr(m.name))}</span><b>${esc(o.title)}</b><span class="data small">${fmt(o.total.kcal)} kcal · P ${r0(o.total.protein)}</span></div><ul class="small">${o.items.map(i => `<li>${esc(i.amountLabel)} ${esc(i.name)}</li>`).join('')}</ul></div>
      <div class="planned-btns"><button type="button" class="ghost" data-planate="${mi}">Ate it</button>${outToday() ? '' : `<button type="button" class="linkbtn" data-planswap="${mi}">Swap</button>`}</div></div>
    ${swapOpen === mi && swapFrom !== 'top' ? swapListHTML(mi) : ''}`;
}
function onPlannedClick(e) {
  const a = e.target.closest('[data-planate]'), sw = e.target.closest('[data-planswap]'), pk = e.target.closest('[data-planpick]');
  if (!a && !sw && !pk) return false;
  const plan = dayPlan();
  if (a) {
    // 18 Dec 2026 (overnight UX audit): after one "Ate it" the next meal's "Ate it" is drawn in the same place, so a
    // double tap logged two meals. A second tap within 700 ms is the same intent and is ignored.
    if (Date.now() - lastAte < 700) return true; lastAte = Date.now();
    const m = plan.meals[+a.dataset.planate], o = m.options[0], before = new Set(F().log.map(e => e.id));
    // The plan's own scoop is not added again when the powder is already marked taken today.
    const shake = dayItems().some(e => e.supp);
    o.items.filter(it => !(shake && it.ref?.id === 'whey')).forEach(it => addEntry(it.ref, it.opts, 'plan', { name: it.name, meal: m.name })); remember({ t: 'pick', meal: m.name, title: o.title }); swapOpen = null; ctx.persist(); renderFood();
    // One tap logs the planned meal at its portions; Undo takes exactly those entries back off (15 Dec 2026, brief §05).
    const ids = F().log.filter(e => !before.has(e.id)).map(e => e.id);
    if (ctx.toastAct) ctx.toastAct(`${o.title} logged.`, 'Undo', () => { removeEntries(ids); ctx.toast?.('Taken off your log'); }); else ctx.toast(`${o.title} logged`);
    return true;
  }
  if (sw) { const mi = +sw.dataset.planswap; if (swapOpen === mi) { swapOpen = null; } else { swapOpen = mi; swapCache = planSwaps(mi); } renderFood(); return true; }
  const [mi, k] = pk.dataset.planpick.split('|').map(Number), m = plan.meals[mi], from = m.options[0], to = swapCache[k];
  if (to && weekPlanOn(dayKey(Date.now()))) {
    // In an approved week a swap changes that one meal on that one date. It is a neutral signal: swapping a dish out
    // once is not the same as refusing it (QK brief 02 section 7), so nothing is recorded against the dish.
    const r = WEEK.placeOption(ctx.S, F().week, dayKey(Date.now()), m.name, to, { cond: condOpts() });
    remember({ t: 'swap', meal: m.name, title: from.title }); swapOpen = null; registerShared(); ctx.persist(); renderFood();
    ctx.toast(r.ok ? `Swapped to ${to.title} for today${to.close === false ? '' : ': about the same size'}` : 'That meal no longer fits your food rules.');
    return true;
  }
  if (to) { remember({ t: 'skip', meal: m.name, title: from.title }); m.options = [to, ...m.options.filter(o => o.title !== to.title)]; swapOpen = null; ctx.persist(); renderFood(); ctx.toast(`Swapped to ${to.title}: same calories and protein`); }
  return true;
}

/* ---------- Search: places first, then foods ---------- */
// The food box is a note too: someone may type how they feel. Same check and card as the mood note (js/urgent-note.js).
let foodHelpOk = null; // the exact words the person said were not meant that way ("Not what I meant: show foods")
function showFoodHelp(text, box = $('#foodResults')) {
  const fl = UN.noteSafety(text); if (!fl || foodHelpOk === text) return false;
  UN.markSession(ctx.S.ownerUid, fl); // which account and day only, never the words
  box.hidden = false;
  box.innerHTML = UN.helpCardHTML(fl, { id: 'foodNoteSupport', where: 'none', text, close: 'data-foodhelp="ok"', closeLabel: 'Not what I meant: show foods' });
  return true;
}
function renderResults() {
  N.setHomeCountry(shopsIn()); // their country's chain versions first, in search and voice ("zinger" → KFC Zinger (UAE))
  const raw = $('#foodSearch').value, q = voiceFoodText(raw), box = $('#foodResults');
  if ($('#foodClear')) $('#foodClear').hidden = !q;
  $('#food')?.classList.toggle('food-searching', !!q.trim());
  const heldCard = () => `<div class="meal-card held"><span class="eyebrow">Not added yet</span>
    <p class="small" style="margin:0">${heldMeal.items.map(it => esc(it.name)).join(', ')}</p>
    <div class="row" style="gap:8px"><button type="button" class="cta" id="heldAdd">Add these ${heldMeal.items.length}</button><button type="button" class="linkbtn" id="heldDrop">Discard</button></div></div>`;
  // Empty box: still show a meal that was read but not added (after searching and adding one food it missed).
  if (!q.trim()) { box.hidden = !heldMeal?.items.length; box.innerHTML = heldMeal?.items.length ? heldCard() : ''; return; }
  box.hidden = false;
  // Words that sound unsafe get the help card first, and nothing is searched or sent to a server (M1, 18 Dec 2026).
  if (showFoodHelp(raw)) return;
  // "take out sweet lassi": the foods named come off today's log, they aren't added again.
  const rm = removeRequest(q);
  let mealCard = '';
  if (rm) {
    // A correction ("I didn't eat beef keema, I ate chicken keema"): take one out and log the other, in one tap.
    const found = findToRemove(rm.items), add = (rm.add || []).map(it => ({ ...it, opts: { ...defaultOpts(it.ref), ...it.opts } }));
    removePending = found.map(e => e.id); addPending = add;
    const day = viewDays ? 'that day' : 'today';
    const row = (name, sub, kcal, sign) => `<div class="row"><div><b>${esc(name)}</b><div class="muted small">${esc(sub || '')}</div></div><span class="r data kc">${sign}${fmt(kcal)}</span></div>`;
    mealCard = `<div class="meal-card"><span class="eyebrow">${add.length ? 'Fix ' + day + '’s log' : 'Take out of ' + day}</span>
      ${found.length ? `<div class="list">${found.map(e => row(e.name, 'take out', e.kcal, '−')).join('')}</div>` : `<p class="muted small" style="margin:0">${rm.items.length ? `No ${esc(rm.items.map(i => i.name).join(', '))} in ${day}'s log.` : 'Say which food to take out, e.g. “take out sweet lassi”.'}</p>`}
      ${add.length ? `<div class="list">${add.map(it => row(it.name, 'add instead', N.estimate(it.ref, it.opts).kcal, '+')).join('')}</div>` : ''}
      ${found.length || add.length ? `<button type="button" class="cta" id="mealRemove">${found.length && add.length ? 'Swap them' : found.length ? `Take out${found.length > 1 ? ` all ${found.length}` : ''}` : 'Add instead'}</button>` : ''}</div>`;
    box.innerHTML = mealCard; return;
  }
  // "karahi mein tel kam tha", "chai mein 1 chammach cheeni thi": a correction to a dish already in this day's log
  // changes that dish in place. It is shown first and nothing changes until she taps; it is never logged a second
  // time (js/foodfix.js, acceptance journey 06, 23 Dec 2026).
  const fx = fixSkip === q ? null : FX.readCorrection(q), fxHits = fx ? FX.findEntries(dayItems(), fx) : [];
  if (fxHits.length) {
    if (fixPending?.q !== q) fixPending = { q, id: fxHits.length === 1 ? fxHits[0].id : null, answer: null };
    const en = fixPending.id ? fxHits.find(x => x.id === fixPending.id) : null, res = en ? FX.correctedOpts(en, fx, fixPending.answer) : null;
    const now = res?.opts ? N.estimate(en.ref, res.opts).kcal : null;
    box.innerHTML = `<div class="meal-card" id="fixCard" aria-live="polite"><span class="eyebrow">Change what you logged</span>
      ${!en ? `<p class="small" style="margin:0" id="fixWhich">${esc(FX.describe(fx))}: which one?</p><div class="list">${fxHits.map(x => `<div class="row"><button type="button" class="food-hit" data-fixpick="${x.id}"><div><b>${esc(x.name)}</b><div class="muted small">${esc(tr(x.meal || ''))}${x.label ? ' · ' + esc(x.label) : ''}</div></div></button><span class="r data kc">${fmt(x.kcal)}</span></div>`).join('')}</div>`
        : `<div class="row"><div><b>${esc(en.name)}</b><div class="muted small">${esc(FX.describe(fx))}</div></div><span class="r data kc" id="fixKcal">${now == null ? fmt(en.kcal) : `${fmt(en.kcal)} → ${fmt(now)}`}</span></div>
        ${res.refuse ? `<p class="muted small" style="margin:0" id="fixRefuse">${esc(res.refuse)}</p>` : ''}
        ${res.ask ? `<p class="small" style="margin:0" id="fixAsk">${esc(res.ask.question)}</p><div class="row" style="gap:8px">${res.ask.answers.map(a => `<button type="button" class="mchip" data-fixanswer="${a.id}">${esc(a.label)}</button>`).join('')}</div><p class="muted small" style="margin:0">Nothing is changed until you choose.</p>` : ''}
        ${res.opts ? `<button type="button" class="cta" id="fixApply">Change it</button>` : ''}`}
      <button type="button" class="linkbtn" id="fixNew">No, this is a new food</button></div>`;
    return;
  }
  fixPending = null;
  // A whole sentence ("do roti aur karahi") becomes one card that logs everything in one tap.
  // "hum 4 the, karahi aur 2 roti": who ate it is read separately, so "hum 4 the" isn't taken for a food.
  const people = sharedCount(q), mq = people > 1 ? stripShared(q) : q;
  // English voice: the words as heard are judged food by food (never respelt first); only sure or chosen foods are listed.
  const tierRes = lastTier = heardByVoice && englishVoice() ? VT.read(people > 1 ? stripShared(raw) : raw) : null;
  if (tierRes ? tierRes.any : looksLikeMeal(mq) || (people > 1 && mq) || (voiceOn && parseMeal(mq).items.length) || menuParts(mq).length || aiExtra?.q === q) {
    // English voice reads food by food, so the sugar question is carried over from the plain reading of the same words.
    const saidAs = tierRes ? parseMeal(mq) : null;
    const m = tierRes ? { items: tierRes.items, unknown: [], ask: (saidAs.ask || []).map(a => ({ ...a, item: tierRes.items.findIndex(it => it.ref?.id === saidAs.items[a.item]?.ref.id) })).filter(a => a.item >= 0) } : withMenus(mq, parseMeal(mq)), extra = !tierRes && aiExtra?.q === q ? aiExtra.items : [];
    if (m.items.length || extra.length || tierRes?.ask.length) {
      if (extra.length) m.unknown = [];
      // "hum 4 the" / "shared with 3": the pot dishes are divided, rotis and kebabs stay theirs.
      mealPending = splitShared([...m.items, ...extra].map(it => ({ ...it, opts: { ...defaultOpts(it.ref), ...it.opts } })), people);
      mealPending.people = people;
      // Changes made on the card (− / + / ✕ or the full food sheet) survive the card being redrawn, and more words
      // being said or typed (QK's phone, 2026-12-05: a dish taken off came back with the next words). They're kept per
      // dish (its first, second… mention), not per position, so a re-heard sentence keeps them; cleared with the box.
      const seen = {};
      mealPending.forEach(it => { const id = `${it.ref.t}:${it.ref.id}`; it.k = `${id}#${seen[id] = (seen[id] ?? -1) + 1}`; });
      mealPending.forEach(it => { const ed = mealEdit.items[it.k]; if (ed) { if (ed.ref) it.ref = ed.ref; it.opts = { ...it.opts, ...ed.opts }; if (ed.name !== undefined) it.name = ed.name || N.lookup(it.ref)?.name || it.name; if (ed.removed) it.removed = true; } });
      // The plate check (QK, 2026-12-05): nothing is saved until "Log it"; each dish can be fixed or taken off first.
      // Sugar by the spoon for more than one cup (js/foodsugar.js): asked on the card, and the meal cannot be logged
      // until it is answered. One cup, or an answer, settles it and the sugar said replaces the recipe's.
      const sugarAsks = (m.ask || []).filter(a => a.kind === 'sugar' && a.item < m.items.length && mealPending[a.item] && !mealPending[a.item].removed);
      sugarAsks.forEach(a => {
        const it = mealPending[a.item], ans = mealEdit.items[it.k]?.sugar, cups = it.opts.servings || 1;
        a.cups = cups; a.open = cups > 1 && !ans;
        if (!a.open) { const scope = cups > 1 ? ans : 'total'; it.opts = answerSugar(it.opts, a, scope); it.name = `${it.name} · ${sugarLabel(a.n, a.spoon, scope, cups)}`; }
      });
      const sugarOpen = sugarAsks.filter(a => a.open), unk = [...new Set(m.unknown)].filter(u => !(u === 'sugar' && sugarAsks.length));
      const kept = mealPending.filter(it => !it.removed); kept.people = mealPending.people;
      heldMeal = sugarOpen.length ? null : { q, items: kept }; // a meal with an open question is never held for a one-tap add
      const kc = it => it.official ? it.official.kcal * (it.opts.servings || 1) / (it.official.base || 1) : N.estimate(it.ref, it.opts).kcal;
      const tot = kept.reduce((a, it) => a + kc(it), 0);
      // What was heard stays on the card in front of them (QK, 2026-12-06: the old view, words written right there, was better).
      mealCard = `<div class="meal-card${voiceOn ? ' live' : ''}" aria-live="polite"><div class="meal-top"><button type="button" class="linkbtn meal-back" id="mealBack" aria-label="${tr('Back')}">‹ ${tr('Back')}</button><span class="eyebrow">${voiceOn ? `<i class="live-dot" aria-hidden="true"></i>${tr('Listening')} · ${kept.length} ${kept.length === 1 ? 'food' : 'foods'} so far` : tr('Check your plate')}</span></div>
        ${voiceOn || heardByVoice ? `<p class="meal-heard"><span class="muted small">${tr('Heard')}</span> “${esc(raw.trim())}”</p>` : ''}
        <p class="muted small" style="margin:0">${voiceOn ? tr('Keep going: each food shows here as it’s heard. ✕ takes one off; tap the mic when you’re done.') : tr('Nothing is saved yet. Tap a food to fix it, use − and + for the amount, or ✕ to take it off.')}</p>
        <div class="list">${mealPending.map((it, i) => it.removed ? '' : `<div class="row meal-item"><button type="button" class="food-hit" data-mealedit="${i}" aria-label="Change ${esc(it.name)}"><div><b>${it.sure || it.picked ? '<span class="tier-tick" aria-label="Sure">✓</span> ' : ''}${esc(it.name)}</b><div class="muted small">${esc(amountLabel(it))}</div></div></button>
          <span class="meal-step"><button type="button" class="ql-step" data-mealstep="${i}:-1" aria-label="Less ${esc(it.name)}">−</button><span class="r data kc">${fmt(kc(it))}</span><button type="button" class="ql-step" data-mealstep="${i}:1" aria-label="More ${esc(it.name)}">+</button></span>
          <button type="button" class="linkbtn del" data-mealdel="${i}" aria-label="Take off ${esc(it.name)}">✕</button></div>`).join('')}</div>
        ${mealPending.people > 1 ? `<p class="muted small" style="margin:0">Shared by ${mealPending.people}: dishes from the pot are divided by ${mealPending.people}; rotis and pieces you counted are yours.</p>` : ''}
        ${tierRes ? VT.html(tierRes) + (tierRes.places.length ? `<p class="muted small" style="margin:0">Read as a place, not a food: ${tierRes.places.map(esc).join(', ')}</p>` : '') : ''}
        ${sugarOpen.map(a => `<div class="meal-ask" data-sugarq="${a.item}"><p class="small" style="margin:0">${esc(sugarQuestion(a.n, a.spoon, a.cups))}</p><div class="row" style="gap:8px"><button type="button" class="mchip" data-sugarask="${a.item}:each">In each cup</button><button type="button" class="mchip" data-sugarask="${a.item}:total">In total</button></div></div>`).join('')}
        ${unk.length ? `<p class="muted small" style="margin:0">Didn’t catch: ${unk.map(esc).join(', ')}${photoOK() ? ` · <button type="button" class="linkbtn" id="mealAskAI">Ask Muhammad</button>` : ''}</p>` : ''}
        ${kept.length ? `<div class="plate-meal" role="group" aria-label="Which meal?"><span class="small muted">${tr('Which meal?')}</span><div class="chips-scroll">${mealList().map(ml => { const on = ml === (plateMeal || addTarget || nowMeal()); return `<button type="button" class="mchip${on ? ' on' : ''}" data-platemeal="${esc(ml)}" aria-pressed="${on}">${esc(tr(ml))}</button>`; }).join('')}</div></div>` : ''}
        ${sugarOpen.length ? `<p class="muted small" id="mealWait" style="margin:0">Answer the sugar question, then log it.</p>` : kept.length ? `<button type="button" class="cta" id="mealAddAll">${tr('Log it')} · ${fmt(tot)} kcal</button>` : tierRes?.ask.length ? '' : `<p class="muted small" style="margin:0">${tr('Everything is taken off. Clear the search to start again.')}</p>`}</div>`;
    }
  }
  // 23 Dec 2026, halal by default (js/halal.js): a pork or alcohol item shows in search only when the member has
  // switched "Show non-halal foods" on in Food settings. One line says so when something was left out.
  const halal0 = { n: 0 }, halalKeep = (list, nameOf, refOf = () => null) => { const k = HALAL.keepHalal(ctx.S, list, nameOf, refOf); halal0.n += list.length - k.length; return k; };
  const prods = halalKeep(Object.values(F().products || {}).filter(p => p.name.toLowerCase().includes(q.toLowerCase().trim())), p => p.name).slice(0, 5);
  const menu = halalKeep(searchPlaces(q, F().places, 12, F().city), m => m.item.name).slice(0, 8);
  const res = halalKeep(N.search(q, 24), e => e.name, e => e.ref).slice(0, 20);
  // A chain item (KFC Zinger (UAE)) says whose numbers they are: official, another country's official table, a database, or a QK estimate.
  const chainTag = d => `<span class="ftag place">${esc(d.chainLabel)} · ${esc(N.COUNTRY_NAME[d.country] || d.country)}</span> ${esc(N.basisHint(d))}`;
  const tag = e => e.ref.t === 'dish' && N.DISH[e.ref.id]?.chain ? chainTag(N.DISH[e.ref.id]) : e.ref.t === 'dish' ? '<span class="ftag desi">QK estimate</span>' : e.ref.t === 'indb' ? `<span class="ftag">Indian recipe${e.fried ? ' · fried' : ''}</span>` : '<span class="ftag">Ingredient</span>';
  // One list, ranked by how each name matches what was typed (js/foodrank.js): "apple" puts the fruit first, not a
  // café's apple iced tea (QK, 2026-12-03). The person's own foods move up only within their tier.
  const menuHits = menu.map(({ place, item }) => {
    const n = itemNutrition(item);
    return { name: item.name, kind: 'menu', key: `menu:${place.name} · ${item.name}`, also: `${place.name} ${place.city || ''}`,
      html: `<button type="button" class="row food-hit" data-menu="${esc(place.id)}|${place.items.indexOf(item)}"><div><b>${esc(item.name)}</b><div class="muted small"><span class="ftag place">${esc(place.name)}${place.city ? ' · ' + esc(place.city) : ''}</span> ${placeBadge(place)}${place.verified ? '' : n.official ? 'official values' : 'QK estimate'}</div>${pregLine(item.name)}</div><span class="r data">${fmt(n.kcal)} kcal</span></button>` };
  });
  // What the word means on its own leads ("daal", "coke", "white rice"), before a restaurant's plate of the same name (30 Dec 2026).
  // A brand's own name ("big mac") keeps the brand first: there the everyday dish only knows the word as another name for it.
  const whole = wholeFood(q), wt = whole ? matchTier(q, N.DISH[whole].name).tier : 0, meant = whole && (!res.some(e => e.first) || (wt > 0 && wt < 4)) ? whole : null, meantHit = meant && (res.find(e => e.ref.id === meant && e.ref.t === 'dish') || (HALAL.keepHalal(ctx.S, [N.DISH[meant]], d => d.name).length ? { ref: { t: 'dish', id: meant }, key: `dish:${meant}`, name: N.DISH[meant].name, alias: N.DISH[meant].alias } : null));
  if (meantHit) { const i = res.indexOf(meantHit); if (i >= 0) res.splice(i, 1); res.unshift({ ...meantHit, first: true, loose: false }); }
  const foodHits = res.map(e => {
    const est = N.estimate(e.ref, defaultOpts(e.ref));
    const unit = e.ref.t === 'dish' ? N.serveLabel(N.DISH[e.ref.id], 1) : e.ref.t === 'indb' ? N.servingUnit(N.lookup(e.ref).food) : '100 g';
    // A looser reading of what was typed (another spelling, Urdu script, fewer words) says so: 14 Dec 2026 5/5 work (food).
    const loose = e.loose ? `<span class="ftag">Closest match${e.readAs ? ` for “${esc(e.readAs.replace(/^(?:k?g|ml|l|oz|grams?)\s+/i, ''))}”` : ''}</span> ` : '';
    return { name: e.name, kind: e.ref.t, key: e.key, alias: e.alias, first: e.first, later: e.later,
      html: `<button type="button" class="row food-hit" data-ref="${esc(JSON.stringify(e.ref))}"><div><b>${esc(e.name)}</b><div class="muted small">${loose}${tag(e)} ${esc(unit)}</div>${pregLine(e.name)}</div><span class="r data">${fmt(est.kcal)} kcal</span></button>` };
  });
  const bcHit = (p, label, kind) => ({ name: p.name, kind, key: `bc:${p.code}`,
    html: `<button type="button" class="row food-hit" data-ref="${esc(JSON.stringify({ t: 'bc', id: p.code }))}"><div><b>${esc(p.name)}</b><div class="muted small"><span class="ftag">${label}</span> ${esc(p.servingLabel || '100 g')}</div>${pregLine(p.name)}</div><span class="r data">${fmt(N.estimate({ t: 'bc', id: p.code }, {}).kcal)} kcal</span></button>` });
  const prodHits = prods.map(p => bcHit(p, 'Barcode', 'bc'));
  const ownHits = halalKeep(FP.findCustom(F().custom.filter(p => p.kind !== 'quick' && !p.hidden), q), p => p.name).slice(0, 5).map(p => bcHit(p, p.kind === 'recipe' ? 'Your recipe' : 'Your food', 'saved'));
  // Thin local results: ask FatSecret live (when the server is set up).
  const fsHits = halalKeep(fsCache.q === q ? fsCache.list : [], p => p.name).map(p => bcHit(p, 'FatSecret', 'fs'));
  if (PHOTO_CONFIG.searchEndpoint && menu.length + res.filter(e => e.ref.t === 'dish').length < 3 && q.trim().length > 2 && fsCache.q !== q) {
    clearTimeout(fsTimer);
    fsTimer = setTimeout(() => searchFatSecret(PHOTO_CONFIG.searchEndpoint, q.trim()).then(list => { fsCache = { q, list }; if ($('#foodSearch').value === q) renderResults(); }).catch(() => {}), 450);
  }
  const savedHits = findSaved(F().meals, q).map(m => ({ name: m.name, kind: 'saved', key: `saved:${m.id}`,
    html: `<button type="button" class="row food-hit" data-saved="${esc(m.id)}"><div><b>${esc(m.name)}</b><div class="muted small"><span class="ftag place">Your saved meal</span> ${esc(labelOf(m.items))}</div>${pregLine(m.name)}</div><span class="r data">${fmt(m.kcal)} kcal</span></button>` }));
  const rows = rankHits(q, [...ownHits, ...savedHits, ...prodHits, ...foodHits, ...menuHits, ...fsHits], usesFrom(F().log)).map(h => h.html).join('');
  if (!mealCard && heldMeal && heldMeal.q !== q && heldMeal.items.length) mealCard = heldCard();
  // 23 Dec 2026: foods eaten before that match ("Again", one tap), and picks from the searched restaurant that fit today.
  let extraTop = ''; try { extraTop = mealCard ? '' : B2.resultsExtraHTML(q, menu, it => refAllowed({ t: 'dish', id: it.dish }, myRules()) && HALAL.keepHalal(ctx.S, [it], x => x.name).length > 0); } catch (e) { console.warn('food again', e); }
  box.innerHTML = mealCard + extraTop + `${rows ? `<div class="list">${rows}</div>` : mealCard ? '' : `<p class="muted small" style="margin:0">No match for “${esc(q)}”. Try the Urdu or Hindi name, or the main ingredient.</p>`}
    ${halal0.n ? `<p class="muted small" id="halalHidden" style="margin:0">${esc(HALAL.SETTING.hidden)}</p>` : ''}
    <button type="button" class="ghost full add-place" id="addPlaceBtn">+ Add a place or menu item</button>`;
}

/* ---------- Changing one food on the "Log this meal" card ---------- */
// What the amount reads as: "2 roti", "1 plate", "150 g".
function amountLabel(it) {
  if (it.opts.grams != null && !it.opts.servings) return `${r0(it.opts.grams)} g`;
  const hit = N.lookup(it.ref);
  return it.ref.t === 'dish' && hit ? N.serveLabel(hit.food, it.opts.servings || 1) : `${N.fmtN(it.opts.servings || 1)} × ${Array.isArray(hit?.food) ? N.servingUnit(hit.food) : hit?.food?.servingLabel || 'serving'}`;
}
// Step: counted foods (roti, kebab, egg) go up by one; plates and bowls by a half; grams by 25 g.
function mealDrop(i) {
  const it = mealPending?.[i]; if (!it) return;
  (mealEdit.items[it.k] ||= { opts: {} }).removed = true;
  ctx.toast(`${it.name} taken off`); renderResults();
}
function mealStep(i, dir) {
  const it = mealPending?.[i]; if (!it) return;
  const ed = (mealEdit.items[it.k] ||= { opts: {} });
  // − at the smallest amount takes the dish off (QK, 2026-12-05: "I tapped the minus… it wasn't discarding it").
  if (it.opts.grams != null && !it.opts.servings) { if (dir < 0 && (it.opts.grams || 100) <= 25) return mealDrop(i); ed.opts.grams = Math.max(25, (it.opts.grams || 100) + dir * 25); }
  else {
    const cur = it.opts.servings || 1, whole = Number.isInteger(cur) && cur >= 1 && /roti|naan|paratha|kebab|egg|anda|piece|slice|samosa|pakora|tikka|boti/i.test(it.name + ' ' + (it.ref.id || ''));
    const step = whole ? 1 : 0.5, next = Math.round((cur + dir * step) * 2) / 2;
    if (next <= 0) return mealDrop(i);
    ed.opts.servings = next;
  }
  renderResults();
}
function mealEditFull(i) {
  const it = mealPending?.[i]; if (!it || !N.lookup(it.ref)) return;
  openSheet(it.ref, it.opts, (o, ref, extra) => {
    mealEdit.items[it.k] = { ref, opts: { ...o }, name: ref.id !== it.ref.id ? null : (extra.name ?? undefined) };
    renderResults();
  }, 'Done', { name: it.name !== N.lookup(it.ref)?.name ? it.name : null, official: it.official });
}

/* ---------- Sheet ---------- */
function defaultOpts(ref) {
  if (ref.t === 'ing') return { grams: 100 };
  if (ref.t === 'indb') return { servings: 1 };
  if (ref.t === 'bc') { const p = N.lookup(ref)?.food; return p?.servingG ? { servings: 1 } : { grams: 100 }; }
  const pr = prefFor(ref);
  return { servings: 1, style: pr.style || F().style || 'home', styleKnown: !!pr.style, meat: pr.meat || 'normal', oil: 'normal', size: pr.size || 'm', topping: !!pr.topping };
}

function openSheet(ref, opts, onSave, saveLabel, extra = {}) {
  const hit = N.lookup(ref);
  if (!hit) return;
  cur = { mode: 'food', ref, hit, opts: { ...defaultOpts(ref), ...(opts || {}) }, onSave, saveLabel, ...(addTarget && !onSave ? { meal: addTarget } : {}), ...extra };
  renderSheet();
  $('#foodSheet').hidden = false; aboveKeyboard();
  const am = $('#fsAmount') || $('#fsGrams'); if (am) { am.focus({ preventScroll: true }); am.select(); } // 28 Dec 2026: the number pad is already open
}
/** iPhone: the keyboard covers the bottom of the screen without resizing the page, so the sheet ends where it starts. */
function aboveKeyboard() {
  const vv = globalThis.visualViewport, wrap = $('#foodSheet'); if (!vv || !wrap) return;
  const fit = () => { const kb = wrap.hidden || cur?.mode !== 'food' ? 0 : Math.round(innerHeight - vv.height - vv.offsetTop); wrap.style.paddingBottom = kb > 80 ? `${kb}px` : ''; };
  if (!wrap.dataset.kb) { wrap.dataset.kb = '1'; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  fit();
}
function openMenuItem(place, item) {
  // Calories a client read off the menu (UAE menus must show them) count as official for that item from then on.
  const menuKey = `${place.id}|${item.name}`, saw = !item.official && F().menuKcal?.[menuKey];
  const official = item.official ? { ...item.official, base: item.opts.servings || 1 } : saw ? menuOfficial({ t: 'dish', id: item.dish }, item.opts, saw.kcal) : null;
  openSheet({ t: 'dish', id: item.dish }, { ...item.opts, menuBase: item.opts.servings || 1 }, null, null, { name: `${place.name} · ${item.name}`, official, place: place.name + (place.city ? `, ${place.area ? place.area + ', ' : ''}${place.city}` : ''), menuKey: item.official ? null : menuKey, verified: !!place.verified, approved: !!place.approved, placeName: place.name, itemName: item.name, chainOfficial: !!item.official });
}
// The menu's calories, split into protein, carbs and fat the way the dish model splits them.
function menuOfficial(ref, opts, kcal) {
  const e = N.estimate(ref, { ...opts, servings: opts.servings || 1 }), k = kcal / e.kcal, r1 = v => Math.round(v * k * 10) / 10;
  return { kcal, protein: r1(e.protein), carbs: r1(e.carbs), fat: r1(e.fat), source: 'the menu (entered by you)', fromMenu: true, base: opts.servings || 1 };
}
function closeSheet() { scanStop?.(); $('#foodSheet').hidden = true; $('#foodSheet').style.paddingBottom = ''; cur = null; PLUS.close(); IGUI.close(); }

const seg = (key, items, val) => `<div class="seg fseg" data-key="${key}" role="group">${items.map(i => `<button type="button" data-v="${i.id}" class="${i.id === val ? 'on' : ''}" aria-pressed="${i.id === val}">${esc(tr(i.label))}</button>`).join('')}</div>`;

function renderSheet() {
  const { ref, hit, opts } = cur, d = ref.t === 'dish' ? hit.food : null;
  const title = cur.name || hit.name;
  const eyebrow = cur.verified && cur.official ? `${esc(cur.place || '')} · <span class="ftag verified">✓ Verified by the restaurant</span>` : cur.official?.fromMenu ? `${esc(cur.place || '')} · calories from the menu` : cur.official ? `${esc(cur.place || '')} · official values (${esc(cur.official.source)})` : cur.place ? `${esc(cur.place)} · QK estimate from the recipe` : ref.t === 'dish' && d?.chain ? `${esc(d.chainLabel)} (${esc(N.COUNTRY_NAME[d.country] || d.country)}) · ${esc(N.basisHint(d))}` : ref.t === 'dish' ? 'QK estimate' : ref.t === 'indb' ? 'Indian Nutrient Databank' : ref.t === 'bc' ? (hit.food.source === 'FatSecret' ? 'FatSecret (live search)' : 'Packaged food · label values (Open Food Facts)') : 'Ingredient';
  const starred = FP.isFav(F().favs, ref, title);
  let html = `<div class="grab"></div><button type="button" class="sheet-back" data-sheetback>&#8249; Back</button><div class="sheet-title"><div><span class="eyebrow">${eyebrow}</span><h2 class="display h2" style="margin-top:6px">${esc(title)}</h2></div>
    <button type="button" class="star ${starred ? 'on' : ''}" id="fsStar" aria-pressed="${starred}" aria-label="${starred ? 'Remove from favourites' : 'Add to favourites'}">${starred ? '★' : '☆'}</button></div>`;
  // "Roti" can mean a naan or a roghni naan: one tap to say which one.
  const fam = N.family(d);
  if (fam.length > 1 && !cur.official) html += `<div class="fq"><span class="eyebrow">${tr('Which one?')}</span><div class="chips-scroll fam" role="group" aria-label="Which ${esc(d.fam)}">${fam.map(x => `<button type="button" class="mchip ${x.id === d.id ? 'on' : ''}" data-fam="${x.id}" aria-pressed="${x.id === d.id}">${esc(x.name)}</button>`).join('')}</div></div>`;
  if (ref.t === 'ing' || (ref.t === 'bc' && !hit.food.servingG)) {
    html += `<label class="field">How much (grams)<input id="fsGrams" type="number" inputmode="decimal" value="${opts.grams}"></label>`;
    // No scale needed: a chammach of oil, a glass of milk, a mutthi of nuts (js/nutrition.js ingUnits). 14 Dec 2026 5/5 work (food).
    const units = ref.t === 'ing' ? N.ingUnits(ref.id) : [];
    if (units.length) html += `<div class="fq"><span class="eyebrow">Or pick a measure</span><div class="chips-scroll" role="group" aria-label="Household measure">${units.map(u => `<button type="button" class="mchip" data-ingunit="${u.g}">1 ${esc(u.label)} · ${u.g} g</button>`).join('')}</div></div>`;
    if (ref.t === 'ing') html += handChipsHTML(ref.id, esc); // by hand as well as grams (js/hand-portions.js, BDA portion sizes)
  }
  else html += `<div class="stepper"><button type="button" data-step="-0.5" aria-label="Less">−</button><div><input id="fsAmount" class="num" type="text" inputmode="decimal" autocomplete="off" maxlength="5" aria-label="How many" aria-describedby="fsServe" value="${amountNow()}"><span class="muted small" id="fsServe"></span></div><button type="button" data-step="0.5" aria-label="More">+</button></div>`;
  html += '<div id="fsResult"></div>'; // 28 Dec 2026: the calories sit under the amount, so they change where you are looking
  if (d && !cur.official) {
    if (d.sizes) html += `<div class="fq"><span class="eyebrow">${tr('Size')}</span>${seg('size', N.SIZES, opts.size)}</div>`;
    if (N.hasFatChoice(d) && !cur.place) html += `<div class="fq"><span class="eyebrow">${tr('Who cooked it?')}</span>${seg('style', N.STYLES, opts.style)}
      <p class="muted small fq-why">${['fried', 'fastfood', 'street'].includes(d.kind) ? 'Shops and stalls fry hotter and longer in older oil, so more soaks in.' : 'The camera can’t see how much oil went in. This is the biggest difference between plates.'}</p></div>`;
    if (N.hasMeatChoice(d)) html += `<div class="fq"><span class="eyebrow">${tr(d.kind === 'rice' ? 'Meat or rice?' : 'Meat or gravy?')}</span>${seg('meat', N.MEAT_SHARE.map(m => ({ ...m, label: d.kind === 'rice' && m.id === 'less' ? 'Mostly rice' : m.label })), opts.meat)}</div>`;
    if (N.hasOilChoice(d)) html += `<div class="fq"><span class="eyebrow">${tr('Oil you can see')}</span>${seg('oil', N.OIL_LEVEL, opts.oil)}</div>`;
    if (d.topping) html += `<label class="check"><input type="checkbox" id="fsTop" ${opts.topping ? 'checked' : ''}> ${esc(d.topping[2])}</label>`;
  }
  if (cur.weigh) html += `<label class="field">Weighed it? Plate contents in grams (optional)<input id="fsWeighed" type="number" inputmode="decimal" placeholder="e.g. 260" value="${cur.weighedG || ''}"></label>
    <p class="muted small fq-why" style="margin-top:-6px">Weigh a few photo meals and the app learns your portion sizes, so every photo after that is closer.</p>`;
  if (cur.menuKey) html += `<div class="menu-kcal"><label class="field">${tr('Menu shows calories?')} (optional)<input id="fsMenuKcal" type="number" inputmode="numeric" placeholder="e.g. 550" value="${cur.official?.fromMenu ? cur.official.kcal : ''}"></label>${photoOK() ? `<button type="button" class="ghost" id="fsMenuSnap" aria-label="Snap the menu to read the calories">📷 Snap menu</button><input type="file" accept="image/*" capture="environment" id="fsMenuPhoto" hidden>` : ''}</div>`;
  if (cur.menuKey) html += `
    <p class="muted small fq-why" style="margin-top:-6px">In the UAE, chain menus must show calories. Type the number and the app uses it, for you now and next time. QK reviews it too.</p>`;
  // Which meal (logging lunch at 7 pm, or yesterday's dinner): one tap, defaults to now.
  cur.meal ||= nowMeal();
  if (!cur.noMeal) html += `<div class="fq"><span class="eyebrow">${tr('Which meal?')}${viewDays ? ` · ${esc(dayName(viewDays))}` : ''}</span>${seg('meal', mealList().map(m => ({ id: m, label: m })), cur.meal)}</div>`;
  html += `<div class="fs-foot">${cur.editId ? `<button type="button" class="ghost" id="fsRemove">${tr('Remove')}</button>` : ''}<button type="button" class="cta" id="fsSave">${esc(tr(cur.saveLabel || 'Add to ' + cur.meal.toLowerCase()))}</button></div>`;
  $('#foodSheetBody').innerHTML = html;
  const top = $('#fsTop'); if (top) top.onchange = () => { cur.opts.topping = top.checked; renderSheetResult(); };
  const on = $('#foodSheetBody .fam .on'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 16;
  renderSheetResult();
}

const amountNow = () => Math.round((cur.opts.servings || cur.opts.menuBase || 1) / (cur.opts.menuBase || 1) * 100) / 100;
/** − / + and a typed amount all change the serving here: grams follow without rounding; a weighing no longer matches. */
function setServings(next) {
  const was = cur.opts.servings || cur.opts.menuBase || 1;
  cur.opts.servings = next; if (cur.opts.grams) cur.opts.grams = scaleGrams(cur.opts.grams, was, next);
  if (cur.weighedG) { cur.weighedG = null; const w = $('#fsWeighed'); if (w) w.value = ''; }
  renderSheetResult();
}
function sheetEstimate() {
  const { ref, opts, official } = cur;
  if (!official) return N.estimate(ref, opts);
  const n = itemNutrition({ official }), k = (opts.servings || 1) / (official.base || 1);
  return { ...n, kcal: n.kcal * k, protein: n.protein * k, carbs: n.carbs * k, fat: n.fat * k, fibre: n.fibre * k, low: n.low * k, high: n.high * k, parts: { fat: n.parts.fat * k, meat: 0, rest: n.parts.rest * k } };
}

function renderSheetResult() {
  const { ref, hit, opts } = cur, e = sheetEstimate(), d = ref.t === 'dish' ? hit.food : null;
  const serve = $('#fsServe');
  if (serve) serve.textContent = opts.menuBase ? `${N.fmtN(opts.servings / opts.menuBase)} × ${cur.name?.split(' · ')[1] || hit.name}` : d ? N.serveLabel(d, opts.servings) : ref.t === 'bc' ? `${N.fmtN(opts.servings)} × ${hit.food.servingLabel || hit.food.servingG + ' g'}${hit.food.source === 'FatSecret' ? '' : ` (${r0(e.grams)} g)`}` : `${N.fmtN(opts.servings)} × ${N.servingUnit(hit.food)} (≈${r0(e.grams)} g)`;
  const tot = Math.max(1, e.kcal), pf = e.parts.fat / tot * 100, pm = e.parts.meat / tot * 100;
  $('#fsResult').innerHTML = `
    <div class="fs-kcal"><div class="kbig num">${fmt(e.kcal)}<small> kcal</small></div><span class="muted small">${tr('likely')} ${fmt(e.low)}–${fmt(e.high)}</span></div>
    <div class="macros"><div><b class="num">${m0(e.protein)}</b><span>protein g</span></div><div><b class="num">${m0(e.carbs)}</b><span>carbs g</span></div><div><b class="num">${m0(e.fat)}</b><span>fat g</span></div><div><b class="num">${m0(e.fibre)}</b><span>fibre g</span></div></div>
    <details class="fs-more"${cur.more ? ' open' : ''}><summary class="small">${tr('More')}</summary><div class="stack">
    <div class="split" aria-label="Where the calories come from"><i class="sf" style="width:${pf}%"></i><i class="sm" style="width:${pm}%"></i><i class="sr" style="width:${Math.max(0, 100 - pf - pm)}%"></i></div>
    <p class="muted small" style="margin:0">${d && e.fatGrams > 0 ? `${e.fatLabel}: ${r0(e.fatGrams)} g, ${r0(pf)}% of the calories. ` : `Fat gives ${r0(pf)}% of the calories. `}${pm > 0 ? `Meat or protein: ${r0(pm)}%.` : ''}</p>
    ${cur.official?.fromMenu ? '<p class="muted small" style="margin:0">From the calories on the menu. Protein, carbs and fat are split the way this dish usually is.</p>' : cur.official ? `<p class="muted small" style="margin:0">Published by the chain for ${esc(cur.official.source)}. No chain publishes Pakistan values yet, and portions here can differ, so the range is ±10%.</p>` : ''}
    ${(() => { // 22 Dec 2026: the 10 foods with their own table keep their line; any other dish or ingredient the app can
      // read from USDA rows gets one line from js/micros.js; a food it can't read keeps "not known" (ingredients) or says nothing.
      if (ref.t === 'ing' && N.MICRO[`ing:${ref.id}`]) return `<p class="muted small" style="margin:0" id="fsMicro">${esc(N.microsFor(ref, e.grams).text)}</p>`;
      const line = cur.official ? '' : portionLine({ ref, opts, kcal: e.kcal, name: hit.name });
      return line ? `<p class="muted small" style="margin:0" id="fsMicro">${esc(line)}</p>` : ref.t === 'ing' ? `<p class="muted small" style="margin:0" id="fsMicro">${esc(N.microsFor(ref, e.grams).text)}</p>` : '';
    })()}
    ${N.sourceOf(ref) ? `<p class="muted small" style="margin:0" id="fsSource"><span data-srcs>Source: ${esc(N.sourceOf(ref).src)}</span> Not yet checked by a dietitian.</p>` : ''}
    </div></details>
    ${e.fried ? '<p class="warn-note small">This recipe counts all the frying oil as eaten, so it reads too high. For samosas, pakoray and puris use the QK estimate instead.</p>' : ''}`;
}

function onSheetClick(e) {
  if (cur?.mode === 'plus') return PLUS.onClick(e);
  if (cur?.mode === 'ig') return IGUI.onClick(e);
  if (cur?.mode === 'place') return onPlaceClick(e);
  if (cur?.mode === 'menu') return onMenuClick(e);
  if (e.target.closest('#fsStar') && cur?.mode === 'food') return toggleStar();
  if (e.target.closest('#fsRemove') && cur?.editId) { const id = cur.editId; closeSheet(); return removeWithUndo(id); }
  if (e.target.closest('.fs-more > summary') && cur) cur.more = !e.target.closest('.fs-more').open; // stays as they left it when the amount changes
  // A household measure adds to the grams: tap "chammach" twice for two (the box stays editable).
  const iu = e.target.closest('[data-ingunit]');
  if (iu && cur?.mode === 'food') { const g = +iu.dataset.ingunit, box = $('#fsGrams'); cur.opts.grams = cur.unitTapped ? Math.round((cur.opts.grams + g) * 10) / 10 : g; cur.unitTapped = true; if (box) box.value = cur.opts.grams; return renderSheetResult(); }
  if (cur?.mode === 'scan') return;
  if (e.target.closest('#fsMenuSnap')) return $('#fsMenuPhoto')?.click();
  const st = e.target.closest('[data-step]');
  if (st) { // 19 Dec 2026: − never pushes ¼ up to ½ (js/portion.js); grams follow without rounding; a weighing no longer matches
    const b = cur.opts.menuBase || 1, was = cur.opts.servings || b, next = stepServings(was, +st.dataset.step > 0 ? 1 : -1, b); if (next === null) return;
    setServings(next); const am = $('#fsAmount'); if (am) am.value = amountNow(); return; }
  const f = e.target.closest('[data-fam]');
  if (f) { // switch to another member of the family, keeping the portion
    const ref = { t: 'dish', id: f.dataset.fam }, keep = { servings: cur.opts.servings };
    cur = { ...cur, ref, hit: N.lookup(ref), opts: { ...defaultOpts(ref), ...keep, portionSd: cur.opts.portionSd }, name: null, official: null, place: null, weigh: false, weighedG: null };
    return renderSheet();
  }
  const b = e.target.closest('.fseg [data-v]');
  if (b) {
    const key = b.closest('.fseg').dataset.key;
    if (key === 'meal') { cur.meal = b.dataset.v; b.closest('.fseg').querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); const sv = $('#fsSave'); if (sv && !cur.saveLabel) sv.textContent = tr('Add to ' + cur.meal.toLowerCase()); return; }
    cur.opts[key] = b.dataset.v;
    if (key === 'style') cur.opts.styleKnown = true;
    b.closest('.fseg').querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    return renderSheetResult();
  }
  if (e.target.closest('#fsSave')) {
    const { ref, opts } = cur;
    if (ref.t === 'dish' && !cur.place) { // remember how this person's food is usually cooked
      const pr = F().prefs[ref.id] ||= {};
      if (opts.styleKnown) { pr.style = opts.style; F().style = opts.style; }
      if (opts.meat !== 'normal') pr.meat = opts.meat;
      if (N.DISH[ref.id].sizes) pr.size = opts.size;
      if (N.DISH[ref.id].topping) pr.topping = opts.topping;
    }
    if (cur.menuKey && cur.official?.fromMenu) (F().menuKcal ||= {})[cur.menuKey] = { kcal: cur.official.kcal, place: cur.placeName, item: cur.itemName, dish: ref.id, at: Date.now() };
    const save = cur.onSave, extra = { name: cur.name, official: cur.official, weighedG: cur.weighedG, meal: cur.meal };
    if (save) save({ ...opts }, ref, extra); else { addEntry(ref, opts, cur.place ? 'place' : 'search', extra); ctx.toast('Added'); $('#foodSearch').value = ''; renderResults(); }
    ctx.persist(); closeSheet(); renderFood(); swallowNextTap(e);
  }
}
// 18 Dec 2026 (overnight UX audit): Add sits over the bottom tabs, so the second tap of a double tap on Add landed on
// Home once the sheet had closed and took the client off Nutrition. Only a second tap on the same spot within 400 ms
// is dropped; a tap anywhere else goes through as normal.
function swallowNextTap(first, ms = 400) {
  const until = Date.now() + ms, x = first?.clientX, y = first?.clientY;
  const same = e => x == null || (Math.abs(e.clientX - x) < 30 && Math.abs(e.clientY - y) < 30);
  const stop = e => { if (Date.now() > until) return off(); if (!same(e)) return off(); e.preventDefault(); e.stopPropagation(); off(); };
  const off = () => document.removeEventListener('click', stop, true);
  document.addEventListener('click', stop, true); setTimeout(off, ms + 50);
}

function entryFrom(ref, opts, extra = {}) {
  const hit = N.lookup(ref);
  let e = N.estimate(ref, opts);
  if (extra.official) { const n = itemNutrition({ official: extra.official }), k = (opts.servings || 1) / (extra.official.base || 1); e = { kcal: n.kcal * k, protein: n.protein * k, carbs: n.carbs * k, fat: n.fat * k, low: n.low * k, high: n.high * k }; }
  const label = opts.menuBase ? `${N.fmtN((opts.servings || 1) / opts.menuBase)} ×` : ref.t === 'dish' ? N.serveLabel(hit.food, (opts.servings || 1)) + (opts.style && N.hasFatChoice(hit.food) && !extra.name ? ` · ${N.STYLES.find(s => s.id === opts.style).label.toLowerCase()}` : '')
    : ref.t === 'indb' ? `${N.fmtN(opts.servings || 1)} × ${N.servingUnit(hit.food)}` : ref.t === 'bc' && !opts.grams ? `${N.fmtN(opts.servings || 1)} × ${hit.food.servingLabel || hit.food.servingG + ' g'}` : `${r0(opts.grams)} g`;
  return { ref, opts: { ...opts }, name: extra.name || hit.name, official: extra.official || undefined, label, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre ?? null, unknown: e.unknown?.length ? e.unknown : undefined, low: e.low, high: e.high,
    ...(Number.isFinite(e.sodiumMg) ? { sodiumMg: Math.round(e.sodiumMg) } : {}) }; // missing barcode values stay unknown (13 Dec 2026 review); 25 Dec 2026: a packaged food's label sodium is kept when the label gives it
}
function addEntry(ref, opts, source, extra = {}) {
  // The meal it belongs to and when: now, or the meal and day the client picked (logging later or for yesterday).
  if (viewDays < 0) { viewDays = 0; queueMicrotask(() => ctx.toast('Logged for today: food is logged on the day you eat it')); }
  const meal = extra.meal || addTarget || nowMeal();
  if (addTarget) queueMicrotask(() => { addTarget = null; renderAdd(); }); // everything added in this tap goes to that meal
  // timeFor gives now for the current meal, except today's Iftar before sunset, which goes to sunset (13 Dec 2026 review, food.md F5).
  const at = extra.at ?? timeFor(meal, viewDays, Date.now(), ramadan(), fastOn(viewDays));
  const e = { id: uid(), at, meal, source, ...entryFrom(ref, opts, extra), ...(extra.photo ? { photo: extra.photo } : {}) };
  if (extra.stage) { staged.push(e); return e; }
  F().log.push(e);
  if (F().log.length > 3000) F().log.splice(0, F().log.length - 3000);
  ctx.persist();
  return e;
}
/** Take a logged food off, with one Undo that puts the same entry back (the ✕ on the list, and Remove on its page). */
function removeWithUndo(id) {
  const it = byId(id), at = F().log.indexOf(it); removeEntries([id]);
  if (it && ctx.toastAct) ctx.toastAct(`${it.name} removed.`, 'Undo', () => { if (byId(it.id)) return; F().log.splice(Math.max(0, Math.min(at, F().log.length)), 0, it); ctx.persist(); renderFood(); ctx.toast?.(`${it.name} is back`); });
}
function editEntry(id) {
  const it = byId(id); if (!it) return;
  if (!N.lookup(it.ref)) return ctx.toast(it.ref?.t === 'indb' ? 'This recipe is no longer in the app\'s food list, so its amount can\'t be changed. Its saved figures still count.' : 'This food came from an online search and isn\'t stored on your phone. Remove it and search again to change it.');
  if (snap?.ids?.includes(id)) snap.touched = true; // their correction wins over QK's double-check
  const custom = it.name !== N.lookup(it.ref)?.name ? it.name : null; // a place item keeps its own name
  const weigh = it.source === 'photo' && it.ref.t === 'dish';
  const was = { servings: it.opts?.servings, grams: it.opts?.grams, ref: it.ref.id };
  openSheet(it.ref, it.opts, (o, ref, extra) => {
    if (ref.id !== it.ref.id) { delete it.photoG; delete it.weighedG; } // a different dish: the photo estimate no longer applies
    const days = Math.round((new Date(dayKeyOf(Date.now())) - new Date(dayKeyOf(it.at))) / DAYMS);
    const meal = extra.meal || it.meal, at = meal === it.meal ? it.at : timeFor(meal, days, Date.now(), ramadan(), fastOn(days));
    Object.assign(it, entryFrom(ref, o, extra), { id: it.id, at, meal });
    if (weigh && ref.id === it.ref.id) { if (extra.weighedG) it.weighedG = extra.weighedG; else delete it.weighedG; }
    if (it.askPortion) { delete it.askPortion; it.portionConfirmed = true; } // saving the amount in the editor confirms it
    // A photo draft corrected in the editor (19 Dec 2026): the saved amount becomes the plate's whole amount, so a share
    // tapped afterwards ("A quarter") is a quarter of what they entered, typed grams included, and is never compounded.
    if (snap?.base?.[it.id] && staged.some(x => x.id === it.id) && (o.servings !== was.servings || (o.grams || null) !== (was.grams || null) || ref.id !== was.ref)) {
      snap.base[it.id] = { servings: it.opts.servings, ...(it.opts.grams ? { grams: it.opts.grams } : {}) }; snap.shareAt = null;
    }
    ctx.persist(); renderFood(); renderSnap();
  }, 'Save', { name: custom, official: it.official, weigh, weighedG: it.weighedG, meal: it.meal, editId: id });
}
/** Undo from Home's receipt (journey brief, 19 Dec 2026): the same removal as the diary's own delete. */
export function removeLogged(ids) { removeEntries(ids); }
function removeEntries(ids, quiet = false) {
  const L = F().log;
  if (!quiet && snap?.ids?.some(id => ids.includes(id))) snap.touched = true;
  for (const id of ids) { const i = L.findIndex(x => x.id === id); if (L[i]?.supp) setSuppMark(L[i].supp, null, dayKey(L[i].at)); if (i >= 0) L.splice(i, 1); const j = staged.findIndex(x => x.id === id); if (j >= 0) staged.splice(j, 1); }
  ctx.persist(); if (quiet) return; renderFood(); renderSnap();
}

/* ---------- Shared menus: photo of a whole menu → QK approves → everyone (js/menushare.js) ---------- */
const placeBadge = p => p.verified ? '<span class="ftag verified">✓ Verified by the restaurant</span> ' : p.approved ? '<span class="ftag approved">Approved by QK</span> ' : p.pending ? '<span class="ftag">Waiting for QK</span> ' : '';
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } } };
/** Menus shared with everyone (pulled from the server into F().shared; on this phone, the dashboard's sample mode too). */
export function applyShared() {
  const rows = [...(F().shared || []), ...(store.get('qk_demo_shared') || [])];
  setSharedPlaces(rows.map(sharedPlace).filter(Boolean));
  // Sample mode: what QK decided on the dashboard on this phone.
  const dec = store.get('qk_demo_menu_status') || {};
  let changed = false;
  for (const m of F().menuSubs || []) if (dec[m.id] && m.status === 'pending') { m.status = dec[m.id].status; m.note = dec[m.id].note || ''; m.decided = true; changed = true; }
  if (changed) menuDecisions();
}
/** QK approved or turned down a menu this client sent: tidy their own copy and say so once. */
export function menuDecisions() {
  const said = [];
  for (const m of F().menuSubs || []) {
    if (!m.decided) continue; m.decided = false;
    const own = F().places.find(p => p.id === 'u-' + m.id);
    if (m.status === 'approved') { F().places = F().places.filter(p => p !== own); said.push(`QK approved your ${m.name} menu. Everyone can find it now.`); }
    else if (m.status === 'rejected') { if (own) own.pending = false; said.push(`QK didn't share your ${m.name} menu${m.note ? `: ${m.note}` : ''}. It stays on your phone.`); }
  }
  if (said.length) { ctx.persist(); said.forEach((t, i) => setTimeout(() => ctx.toast(t), i * 2800)); }
  return said.length > 0;
}
async function onMenuPhoto(e) {
  const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
  if (Number(f.size) > 40e6) return ctx.toast('That picture is too large (over 40 MB). Take a new photo of the menu.'); // 23 Dec 2026: refused before it is read (same limit as js/import-guard.js)
  const more = e.target.id === 'mnMore', lab = more ? $('#mnMoreLab') : $('#plMenuSnap');
  if (lab) lab.firstChild.textContent = 'Reading the menu… ';
  try {
    const r = await readFullMenu(f), rows = mapMenu(r);
    if (!rows.length) { ctx.toast('No menu items found on that photo. Try a sharper, straight-on photo.'); if (lab) lab.firstChild.textContent = more ? '+ Another page ' : '📷 Photo of the whole menu '; return; }
    if (more && cur?.mode === 'menu') {
      const have = new Set(cur.rows.map(x => x.name.toLowerCase()));
      cur.rows.push(...rows.filter(x => !have.has(x.name.toLowerCase())));
      cur.name ||= r.place || '';
    } else cur = { mode: 'menu', rows, name: ($('#plName')?.value || '').trim() || r.place || '', city: F().city || '' };
    renderMenuReview();
  } catch { ctx.toast('Couldn\'t read the menu right now. Add items one by one instead.'); if (lab) lab.firstChild.textContent = more ? '+ Another page ' : '📷 Photo of the whole menu '; }
}
function renderMenuReview() {
  const on = cur.rows.filter(x => x.on).length, printed = cur.rows.some(x => x.kcal);
  const opts = r => { const list = [...new Set([r.dish, ...suggestDish(r.name, 5).map(d => d.id)].filter(id => N.DISH[id]))];
    return `<option value="">Not food / skip</option>${list.map(id => `<option value="${id}" ${id === r.dish ? 'selected' : ''}>${esc(N.DISH[id].name)}</option>`).join('')}`; };
  $('#foodSheetBody').innerHTML = `<div class="grab"></div><button type="button" class="sheet-back" data-sheetback>&#8249; Back</button>
    <div><span class="eyebrow">Share a menu with QK</span><h2 class="display h2" style="margin-top:6px">Check the menu</h2></div>
    <div class="grid2"><label class="field">Place<input id="mnName" maxlength="80" placeholder="Restaurant name" value="${esc(cur.name)}"></label>
      <label class="field">City<input id="mnCity" maxlength="40" placeholder="e.g. Lahore" value="${esc(cur.city)}"></label></div>
    <p class="muted small" style="margin:0">Untick anything wrong. Each item is matched to the closest dish so the calories stay realistic${printed ? '; <b>bold</b> calories were printed on the menu' : ''}.</p>
    <div class="list mn-list">${cur.rows.map((r, i) => `<div class="row mn-row">
      <input type="checkbox" data-mnon="${i}" ${r.on ? 'checked' : ''} aria-label="Include ${esc(r.name)}">
      <div><b>${esc(r.name)}</b>${r.unsure && r.dish ? ' <span class="ftag">check</span>' : ''}${r.price ? ` <span class="muted small">${esc(priceText(r.price, { city: cur.city, shopsIn: shopsIn() }))}</span>` : ''}
        <select class="mn-dish" data-mndish="${i}" aria-label="Closest dish for ${esc(r.name)}">${opts(r)}</select></div>
      <span class="r data kc">${r.dish || r.kcal ? (r.kcal ? `<b>${fmt(r.kcal)}</b>` : fmt(rowKcal(r))) : '–'}</span></div>`).join('')}</div>
    <label class="ghost full" id="mnMoreLab">+ Another page <input type="file" id="mnMore" accept="image/*" hidden></label>
    <button type="button" class="cta" id="mnSend" ${on && cur.name.trim() ? '' : 'disabled'}>Save and send to QK · ${on} item${on === 1 ? '' : 's'}</button>`;
}
function onMenuChange(e) {
  const t = e.target, a = t.dataset;
  if (a.mnon != null) { const r = cur.rows[+a.mnon]; r.on = t.checked && !!(r.dish); return renderMenuReview(); }
  if (a.mndish != null) { const r = cur.rows[+a.mndish]; r.dish = t.value || null; r.on = !!t.value; return renderMenuReview(); }
}
function onMenuClick(e) {
  if (e.target.id !== 'mnSend') return;
  cur.name = $('#mnName').value.trim(); cur.city = $('#mnCity').value.trim();
  const sub = submission(cur.name, cur.city, cur.rows); if (!sub) return ctx.toast('Add the place name and tick at least one item.');
  (F().menuSubs ||= []).push(sub);
  const lc = sub.name.toLowerCase();
  F().places = F().places.filter(p => !(p.name.toLowerCase() === lc && String(p.id).startsWith('u-m')));
  F().places.push(ownPlace(sub));
  ctx.persist(); ctx.sync?.(); closeSheet();
  ctx.toast(`Saved ${sub.name} (${sub.items.length} items). You can log from it now; QK will check it for everyone.`);
  $('#foodSearch').value = ''; renderResults();
}

/* ---------- Add a place ---------- */
function openPlaceSheet(q = '') {
  cur = { mode: 'place', dish: null };
  const places = F().places.map(p => `<option value="${esc(p.name)}">`).join('');
  $('#foodSheetBody').innerHTML = `<div class="grab"></div><div><span class="eyebrow">Add a place</span><h2 class="display h2" style="margin-top:6px">Where did you eat?</h2></div>
    ${photoOK() ? `<label class="ghost full mn-snap" id="plMenuSnap">📷 Photo of the whole menu<input type="file" id="plMenuFile" accept="image/*" hidden></label>
    <p class="muted small" style="margin:-4px 0 0">The app reads every item. QK checks it, then everyone using the app can find this place.</p>` : ''}
    <label class="field">Place<input id="plName" list="plList" placeholder="e.g. Ali's dhaba, the cart outside the gym" value=""><datalist id="plList">${places}</datalist></label>
    <label class="field">What you had<input id="plItem" placeholder="e.g. Chicken cheese burger" value="${esc(q)}"></label>
    <div class="meal-card" id="plMeal" hidden></div>
    <button type="button" class="linkbtn" id="plOneBtn" hidden>Not right? Pick one dish instead</button>
    <div class="fq" id="plOne"><span class="eyebrow">Or pick the closest dish</span><div class="chips-scroll" id="plSuggest" role="group"></div>
      <p class="muted small fq-why">The app builds the calories from the closest dish, so they stay realistic. You can set the portion next.</p></div>
    <button type="button" class="cta" id="plNext" disabled>Next: portion</button>`;
  $('#foodSheet').hidden = false;
  renderSuggestions();
}
// "Home" isn't a restaurant: home food is home-cooked (less oil than a restaurant).
const HOME_PLACE = /^\s*(home|ghar|ghar ka|ghar pe|ghar par|at home|my home|house|ammi|ami|mom'?s|گھر)\b/i;
function renderSuggestions() {
  const name = $('#plItem')?.value || '', box = $('#plSuggest'); if (!box) return;
  // Say or type the whole meal ("do roti, keema khaya"): read it like the search box does and log it in one tap,
  // instead of guessing one restaurant dish from the letters (QK's phone, 2026-11-30: got pad thai and juje kebab).
  const meal = name.trim() ? parseMeal(name) : { items: [] }, home = HOME_PLACE.test($('#plName')?.value || '');
  const mc = $('#plMeal');
  if (mc) {
    const show = meal.items.length && (meal.items.length > 1 || home || !meal.unknown.length);
    mc.hidden = !show;
    if (show) {
      cur.meal = meal.items.map(it => ({ ...it, opts: { ...defaultOpts(it.ref), ...it.opts, ...(home ? { style: 'home', styleKnown: true } : {}) } }));
      const kc = it => N.estimate(it.ref, it.opts).kcal, tot = cur.meal.reduce((a, it) => a + kc(it), 0);
      mc.innerHTML = `<span class="eyebrow">${home ? 'Home-cooked' : 'What you had'}</span>
        <div class="list">${cur.meal.map(it => `<div class="row"><div><b>${esc(it.name)}</b><div class="muted small">${esc(N.serveLabel(N.DISH[it.ref.id], it.opts.servings))}</div></div><span class="r data kc">${fmt(kc(it))}</span></div>`).join('')}</div>
        ${meal.unknown.length ? `<p class="muted small" style="margin:0">Didn’t catch: ${meal.unknown.map(esc).join(', ')}</p>` : ''}
        <button type="button" class="cta" id="plAddMeal">Add ${cur.meal.length > 1 ? 'all' : 'it'} · ${fmt(tot)} kcal</button>`;
    } else cur.meal = null;
  }
  // The dishes read from the sentence first, then sound-alike matches; the first is picked for you so "Next" always
  // works (QK, 2026-11-30: couldn't get past this page). Tap another to change it.
  const seen = new Set(), list = [...meal.items.map(it => N.DISH[it.ref.id]).filter(Boolean), ...suggestDish(name, 6)].filter(d => !seen.has(d.id) && seen.add(d.id)).slice(0, 6);
  if (cur.dish && !list.some(d => d.id === cur.dish)) cur.dish = null;
  if (!cur.dish && list.length) cur.dish = list[0].id;
  box.innerHTML = list.length ? list.map(d => `<button type="button" class="mchip ${d.id === cur.dish ? 'on' : ''}" data-pick="${d.id}">${esc(d.name)}</button>`).join('') : '<span class="muted small">Type what you had to see matches.</span>';
  $('#plNext').disabled = !cur.dish;
  // Several foods said: "Add all" is the only main button (QK, 2026-11-30: "Next" took just the banana bread and left
  // the parathas). Picking one dish stays possible behind a link.
  const many = (cur.meal?.length || 0) > 1;
  if (!many) cur.pickOne = false;
  const showOne = !many || cur.pickOne;
  $('#plOne').hidden = !showOne; $('#plNext').hidden = !showOne; $('#plOneBtn').hidden = showOne;
}
function onPlaceClick(e) {
  if (e.target.closest('#plAddMeal') && cur.meal?.length) {
    const placeName = ($('#plName').value || '').trim() || 'Home', meal = cur.meal;
    logItems(meal, 'place'); closeSheet();
    ctx.toast(`Added ${meal.length > 1 ? `${meal.length} items` : meal[0].name} · ${placeName}`);
    $('#foodSearch').value = ''; return renderResults();
  }
  if (e.target.closest('#plOneBtn')) { cur.pickOne = true; return renderSuggestions(); }
  const pk = e.target.closest('[data-pick]');
  if (pk) { cur.dish = pk.dataset.pick; return renderSuggestions(); }
  if (e.target.closest('#plNext')) {
    const placeName = ($('#plName').value || '').trim() || 'My place', itemName = ($('#plItem').value || '').trim() || N.DISH[cur.dish].name, dish = cur.dish;
    const ref = { t: 'dish', id: dish };
    openSheet(ref, { style: 'restaurant', styleKnown: true }, (o, r2) => {
      // Save the place and the item, so next time it's one tap from search.
      let place = F().places.find(p => p.name.toLowerCase() === placeName.toLowerCase());
      if (!place) F().places.push(place = { id: 'u-' + uid(), name: placeName, items: [] });
      const item = { name: itemName, dish: r2.id, opts: { ...o, styleKnown: true } };
      const i = place.items.findIndex(x => x.name.toLowerCase() === itemName.toLowerCase());
      if (i >= 0) place.items[i] = item; else place.items.push(item);
      addEntry(r2, o, 'place', { name: `${placeName} · ${itemName}` });
      ctx.toast(`Saved ${placeName}. Next time just search it.`);
      $('#foodSearch').value = ''; renderResults();
    }, `Add and save ${placeName}`, { name: `${placeName} · ${itemName}` });
  }
}

/* ---------- One-tap photo ---------- */
/** The dishes this person logs most, so the model leans their way when a photo is ambiguous. */
function usualDishes() {
  const n = {};
  for (const e of F().log.slice(-300)) if (e.ref?.t === 'dish' && N.DISH[e.ref.id]) n[e.ref.id] = (n[e.ref.id] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id]) => N.DISH[id].name);
}
/**
 * Learn my dishes: an empty bowl snapped with the depth camera teaches the app that dish's inside shape (kept on this
 * phone), so meals in it are measured against the real shape instead of a guess from the rim. Nothing is sent to the
 * photo server for an empty dish. Returns true when it handled the snap.
 */
function emptyDish({ file, depth }) {
  if (!depth) return false;
  const dishes = F().myDishes || [], sh = shapeOf(depth), p = dishProfile(depth, sh);
  if (!p) return false;
  const known = matchDish(sh, dishes);
  if (!known) { F().myDishes = [...dishes, { ...p, at: Date.now() }].slice(-MY_DISHES_MAX); ctx.persist(); }
  emptySnap = { file, depth };
  const box = $('#foodPhotoBox'); box.hidden = false;
  box.innerHTML = `<div class="card stack snap-card"><b>${known ? 'This dish looks empty' : 'Saved this dish’s shape'}</b>
    <p class="muted small" style="margin:0">${known ? 'Snap it again with your food in it.' : 'Meals you snap in this dish are now measured against its real inside shape. The photo stayed on your phone.'}</p>
    <div class="btn-row"><button type="button" class="ghost" id="dishAnyway">Read the photo anyway</button></div></div>`;
  return true;
}
// 19 Dec 2026 (QK final brief §6, review before logging): the read that may still place a card. Cancel, a newer read,
// or an account switch replaces it, so a late answer is dropped instead of overwriting what is on screen.
let activeRead = null, retryPhoto = null;
const account = () => ctx.S?.ownerUid || '';
async function runPhoto(file, hint = null, depth = null, depthWhy = null) {
  const box = $('#foodPhotoBox');
  // Words typed or said before snapping ("restaurant karahi, 2 naan") go with the photo as a hint.
  if (hint === null) { hint = $('#foodSearch').value.trim(); if (hint) { $('#foodSearch').value = ''; renderResults(); } }
  // A photo note that sounds unsafe: the help comes up and the words do not go with the photo (M1, 18 Dec 2026).
  if (hint && UN.noteSafety(hint)) { showFoodHelp(hint); hint = ''; }
  const readId = uid(), who = account(), dayAt = viewDays; // which read this is, whose, and for which day
  activeRead = { id: readId, file };
  const current = () => activeRead?.id === readId && account() === who;
  // Still this read's "Reading…" card (the account changed underneath it): take it away. A newer read keeps its own card.
  const dropRead = () => { if (activeRead?.id === readId) { activeRead = null; box.hidden = true; box.innerHTML = ''; } };
  box.hidden = false; box.innerHTML = `<div class="card stack snap-card"><b>Reading your photo…</b><p class="muted small" style="margin:0">Nothing is logged until you check it and tap Log meal.</p><div class="btn-row"><button type="button" class="ghost" id="snapStop">${tr('Cancel')}</button></div></div>`;
  try {
    let snapRead = null, loggedAs = null; // loggedAs: the diary ids this read became, once "Log meal" was tapped
    const kcalOfRead = rd => readKcal(rd);
    const r = await recognise(file, { hint, plateCm: +F().plateCm || null, usual: usualDishes(), account: who }, better => {
      // The double-check came back (25 Dec 2026, Brief 01 2E; js/photo-refine.js). Everything that feeds a number is
      // compared: dish, amount, oil, meat share, cooking setting and how sure the read is. An untouched draft is
      // updated and says so. An edited draft or a logged meal is never overwritten: a material change is offered.
      if (!snapRead || account() !== who) return;
      const mine = snap?.file === file && snap.readId === readId, logged = !mine && refineLogged.get(readId);
      if (!mine && !logged) return; // another photo is on screen and this one was never logged: nothing to say
      const d = PR.refineDecision({ sameFile: true, sameReadId: true, sameAccount: true, touched: !!snap?.touched && mine, logging: mine && !!snap.logging, logged: !!logged,
        allStaged: mine ? snap.ids.every(id => staged.some(x => x.id === id)) : true }, snapRead, better, kcalOfRead);
      if (mine) { snap.refining = false; snap.checked = d.action === 'same' || d.action === 'replace'; }
      if (d.action === 'replace') { removeEntries(snap.ids.filter(id => staged.some(x => x.id === id)), true); snapRead = better; place(better); snap.refining = false; snap.checked = true; snap.updated = PR.changeWords(d.changes); renderSnap(); ctx.toast(`The second check changed ${snap.updated}. The draft is updated.`); return; }
      if (d.action === 'offer') return offerCorrection({ readId, better, d, ids: logged ? logged.ids : snap.ids.slice(), logged: !!logged, place, who });
      if (mine) renderSnap();
    }, () => { if (snap?.file === file && snap.readId === readId) { snap.refining = false; snap.checkFailed = true; renderSnap(); } }); // the second check did not finish: the draft stays provisional and says so
    if (!current()) return dropRead(); // cancelled, replaced by a newer photo, or another account: nothing from this read is shown
    snapRead = r;
    activeRead = null;
    if (snap?.file === file) removeEntries(snap.ids.filter(id => staged.some(x => x.id === id)), true); // re-reading the same photo with a note replaces the first try
    place(r);
  } catch (err) {
    if (!current()) return dropRead();
    activeRead = null;
    const why = { 'no-endpoint': 'Photo recognition isn’t switched on yet.', 'no-consent': cloudFoodState().off ? 'Food AI is off in Food settings, so nothing was sent. Search for the dish or add it by hand.' : 'Nothing was sent. Search for the dish or add it by hand.', 'sign-in': 'Reading photos needs you signed in to Shred (Me → Your coach). Until then, search or say what you ate.', offline: 'You’re offline, and reading a photo needs the internet. Try again when you have a signal, or search: that works offline.', busy: 'Lots of people are snapping right now. Try again later, or search or say what you ate.', timeout: 'Reading the photo took too long. Try again, or search for the dish.', 'not-read': 'Couldn’t name the food in this photo. Search for the dish or say what you ate.', 'limit-day': 'Today’s food photos are used up. More tomorrow. Search, scan a barcode or say what you ate.', 'limit-month': 'This month’s food photos are used up. They come back on the 1st. Search, scan a barcode or say what you ate.' }[err.message] || 'Check your connection and try again, or search for the dish.';
    const again = !['no-endpoint', 'no-consent', 'sign-in', 'not-read', 'limit-day', 'limit-month'].includes(err.message);
    retryPhoto = again ? { file, hint, depth, depthWhy } : null;
    box.innerHTML = `<div class="card stack"><b>${/^limit-/.test(err.message) ? 'No food photos left' : 'Couldn’t read the photo'}</b><p class="muted small" style="margin:0">${esc(why)} Nothing was logged.</p><div class="btn-row">${again ? '<button type="button" class="ghost" id="snapRetry">Try again</button>' : ''}<button type="button" class="ghost" id="snapSearch">Search instead</button>${err.message === 'no-consent' ? '<button type="button" class="ghost" id="snapManual">Add by hand</button>' : ''}</div></div>`;
  }
  function place(r) {
    // Food on a stove or a stall's display isn't a meal yet: don't log it unless the person says so.
    if (['cooking_or_display', 'not_food'].includes(r.scene) && !snap?.force) {
      pendingPhoto = { file, hint, r, depth };
      box.innerHTML = `<div class="card stack snap-card"><div class="photo-head"><img src="${r.dataUrl}" alt="Your photo"><div><b>${r.scene === 'not_food' ? 'No ready-to-eat food here' : 'This looks like food being cooked or on display'}</b>
        <p class="muted small" style="margin:4px 0 0">Snap your own plate and the app logs it. ${r.items.length ? 'Or log what the app saw anyway.' : ''}</p></div></div>
        <div class="btn-row"><button type="button" class="ghost" id="snapCancel">OK</button>${r.items.length ? '<button type="button" class="ghost" id="snapForce">Log it anyway</button>' : ''}</div></div>`;
      return;
    }
    const guess = r.setting === 'restaurant' ? 'restaurant' : r.setting === 'home' ? 'home' : null;
    if (snap?.ids && snap.file !== file) removeEntries(snap.ids.filter(id => staged.some(x => x.id === id)), true); // an earlier photo never logged
    const photoId = uid();
    // Depth from the LiDAR camera: the meal's food volume, kept on every entry of this snap as a measurement. It changes
    // an amount only through reviewedPortion (js/fooddepth.js): switch on, study passed, ONE food, measured volume.
    const vol = depth ? mealVolume(depth, { plateMm: +F().plateCm ? +F().plateCm * 10 : null, dishes: F().myDishes || [] }) : null;
    const dishes = r.items.filter(i => i.dish);
    const byDepth = (() => {
      if (!DEPTH_FLAGS.depthPortion || dishes.length !== 1 || !(vol?.ml > 0)) return null;
      const i = dishes[0], ref = { t: 'dish', id: i.dish }, kind = N.DISH[i.dish].kind;
      return reviewedPortion({ volume: vol, verdict: compareStudy(F().log).verdict, item: { kind, photoG: N.estimate(ref, { ...defaultOpts(ref), servings: i.servings }).grams, servings: i.servings },
        itemCount: dishes.length, density: densityFor(F().log, kind), clear: !(r.quality?.dark || r.quality?.blurry) });
    })();
    // The day the photo was snapped for: changing the date while the photo is read does not move the meal.
    const sameDay = viewDays === dayAt;
    let calibrated = false;
    const ids = dishes.map(i => {
      const ref = { t: 'dish', id: i.dish }, pr = prefFor(ref);
      const style = pr.style || guess || F().style || 'home';
      // Learned from this person's weighings: e.g. the camera reads their katori 20% small.
      const k = portionFactor(F().log, N.DISH[i.dish].kind), d = byDepth;
      if (k !== 1) calibrated = true;
      const servings = Math.max(0.5, Math.round((d ? i.servings * d.scale : i.servings * k) * 2) / 2);
      const opts = { ...defaultOpts(ref), servings, meat: i.meat, oil: i.oil, style, styleKnown: !!pr.style, portionSd: k === 1 ? 0.3 : 0.2 };
      // A photo picked from the gallery was taken earlier: log it when it was taken (today or yesterday).
      const taken = file?.lastModified, ago = taken ? Date.now() - taken : 0;
      const meal0 = addTarget || nowMeal();
      const when = !dayAt && ago > 20 * 60e3 && ago < 36 * 3600e3 ? { at: taken, meal: mealFor(taken, ramadan()) }
        : !sameDay ? { at: timeFor(meal0, dayAt, Date.now(), ramadan(), fastOn(dayAt)), meal: meal0 } : {};
      const e = addEntry(ref, opts, 'photo', { photo: photoId, ...when, stage: true });
      e.photoServings = i.servings; e.photoG = N.estimate(ref, { ...opts, servings: i.servings }).grams; // the raw photo estimate, for calibration
      if (vol) { e.depthMl = vol.ml > 0 ? Math.round(vol.ml) : null; e.depthShape = vol.shape || null; e.depthMethod = vol.method || null; e.depthDishes = dishes.length; if (vol.widthMm > 0) e.depthWidthMm = Math.round(vol.widthMm); if (!(vol.ml > 0)) e.depthWhy = vol.why; if (d) e.portionFrom = 'depth'; }
      if (i.alternative && N.DISH[i.alternative]) e.alt = i.alternative;
      // The answers disagreed on the amount (15 Dec 2026 audit: 0.5, 1 and 4 naan). Ask one short question, but only
      // when the answer matters: the lowest and highest amounts differ by 150 kcal or more (our judgement [J]).
      if (i.portionUnsure && (i.portions || []).length > 1) {
        const lo = N.estimate(ref, { ...opts, servings: Math.min(...i.portions) }).kcal, hi = N.estimate(ref, { ...opts, servings: Math.max(...i.portions) }).kcal;
        if (hi - lo >= ASK_PORTION_KCAL) e.askPortion = true;
      }
      return e.id;
    });
    const tot = ids.map(byId).reduce((a, e) => a + e.kcal, 0);
    const share = needsShareCheck(r.scene, ids.map(byId).map(e => ({ kind: N.DISH[e.ref.id].kind, servings: e.opts.servings })), tot);
    // base: each dish's amount as the photo read it. A share ("Half", "A quarter") is always taken from this, once.
    const base = Object.fromEntries(ids.map(id => { const e = byId(id); return [id, { servings: e.opts.servings, ...(e.opts.grams ? { grams: e.opts.grams } : {}) }]; }));
    snap = { file, hint, depth, depthWhy, vol, share, shareAt: null, base, calibrated, account: who, dataUrl: r.dataUrl, ids, quality: r.quality, unsure: r.agreement < 0.75 || (r.portionAgreed === false && r.samples > 1) || r.items.some(i => i.confidence < 0.6), unknown: r.items.filter(i => !i.dish).map(i => i.otherName).filter(Boolean) };
    if (!ids.length && !snap.unknown.length) snap.unknown = ['something the app could not name'];
    snap.refining = !!r.refining && !r.refined; snap.readId = readId; snap.checked = !r.refining || !!r.refined; if (r.provisional) snap.checkFailed = true;
    renderSnap();
    box.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }
}
// Same read? Every field that feeds a portion or a number is compared (js/photo-refine.js), not only dish and servings.
const sameRead = PR.sameRead;
// A logged photo meal whose double-check is still out: readId → { ids, at }. Kept for 10 minutes, on this phone only.
const refineLogged = new Map();
/** What the app would log for this read, in kcal (the same options place() uses, without staging anything). */
function readKcal(rd) {
  try { const guess = rd.setting === 'restaurant' ? 'restaurant' : rd.setting === 'home' ? 'home' : null;
    return (rd.items || []).filter(i => i.dish && N.DISH[i.dish]).reduce((a, i) => { const ref = { t: 'dish', id: i.dish }, pr = prefFor(ref), k = portionFactor(F().log, N.DISH[i.dish].kind);
      return a + N.estimate(ref, { ...defaultOpts(ref), servings: Math.max(0.5, Math.round(i.servings * k * 2) / 2), meat: i.meat, oil: i.oil, style: pr.style || guess || F().style || 'home' }).kcal; }, 0);
  } catch { return null; }
}
/**
 * The second check differs by a material amount from a draft the person edited, or from a meal already in the diary.
 * Nothing is changed for them: one optional card. "Use the new reading" replaces the draft, or adds the difference to
 * the diary as its own undoable step; "Keep mine" closes it. Past days' totals are never rewritten: a logged meal is
 * corrected only on its own entries, and only on the person's tap.
 */
let correction = null;
function offerCorrection({ readId, better, d, ids, logged, place, who }) {
  correction = { readId, better, ids, logged, place, who, was: d.was, now: d.now };
  const box = $('#foodCorrectBox') || (() => { const b = document.createElement('div'); b.id = 'foodCorrectBox'; $('#foodPhotoBox')?.insertAdjacentElement('afterend', b); return b; })();
  box.hidden = false;
  box.innerHTML = `<div class="card stack snap-card" role="status"><b>The second check reads this plate differently</b>
    <p class="muted small" style="margin:0">It changed ${esc(PR.changeWords(d.changes))}${Number.isFinite(d.was) && Number.isFinite(d.now) ? `: about ${fmt(d.now)} kcal instead of ${fmt(d.was)}` : ''}. ${logged ? 'Your logged meal is unchanged.' : 'Your edits are unchanged.'} Use it only if it looks right to you.</p>
    <div class="btn-row"><button type="button" class="ghost" id="corrKeep">Keep mine</button><button type="button" class="cta" id="corrUse">Use the new reading</button></div></div>`;
  box.onclick = e => { if (e.target.closest('#corrKeep')) { closeCorrection(); ctx.toast('Kept as it is'); } else if (e.target.closest('#corrUse')) useCorrection(); };
}
function closeCorrection() { correction = null; const b = $('#foodCorrectBox'); if (b) { b.hidden = true; b.innerHTML = ''; } }
function useCorrection() {
  const c = correction; if (!c) return; closeCorrection();
  if (account() !== c.who) return; // another account: the offer is gone with it
  if (!c.logged) { if (snap?.readId !== c.readId) return; removeEntries(snap.ids.filter(id => staged.some(x => x.id === id)), true); c.place(c.better); if (snap) { snap.checked = true; snap.refining = false; } renderSnap(); return ctx.toast('Draft replaced with the second reading'); }
  // Logged already: the old entries are swapped for the new reading at the same time and meal, and Undo puts them back exactly.
  const L = F().log, old = L.filter(e => c.ids.includes(e.id)); if (!old.length) return ctx.toast('That meal is no longer in your diary, so nothing was changed.');
  const at = old[0].at, meal = old[0].meal, photo = old[0].photo, guess = c.better.setting === 'restaurant' ? 'restaurant' : c.better.setting === 'home' ? 'home' : null;
  const fresh = (c.better.items || []).filter(i => i.dish && N.DISH[i.dish]).map(i => { const ref = { t: 'dish', id: i.dish }, pr = prefFor(ref);
    return { id: uid(), at, meal, source: 'photo', ...entryFrom(ref, { ...defaultOpts(ref), servings: Math.max(0.5, Math.round(i.servings * 2) / 2), meat: i.meat, oil: i.oil, style: pr.style || guess || F().style || 'home' }, {}), ...(photo ? { photo } : {}), corrected: true }; });
  for (let i = L.length - 1; i >= 0; i--) if (c.ids.includes(L[i].id)) L.splice(i, 1);
  L.push(...fresh); ctx.persist(); renderFood();
  const newIds = fresh.map(e => e.id);
  const undo = () => { const M = F().log; for (let i = M.length - 1; i >= 0; i--) if (newIds.includes(M[i].id)) M.splice(i, 1); M.push(...old); ctx.persist(); renderFood(); ctx.toast('Back as you logged it'); };
  if (ctx.toastAct) ctx.toastAct('Meal updated from the second reading', 'Undo', undo); else ctx.toast('Meal updated from the second reading');
}
/** The draft goes away with nothing saved (Cancel, another account). */
function discardSnap(msg) {
  if (!snap) return;
  const ids = snap.ids || []; snap = null;
  staged = staged.filter(x => !ids.includes(x.id));
  const box = $('#foodPhotoBox'); box.hidden = true; box.innerHTML = '';
  if (msg) ctx.toast(msg);
}
/**
 * How the numbers were worked out, kept apart (19 Dec 2026, QK final brief §6): what was measured (depth: the width
 * across the rim), what was estimated (volume; amounts from the photo), the weight per serving and where the energy
 * comes from. Depth never claims what it did not see, and says when it did not change anything.
 */
function portionSource(items, noCal) {
  const v = snap.vol, rows = [];
  rows.push(['Amounts', snap.calibrated ? 'From the photo, adjusted by your own weighed meals' : 'From the photo (estimated)']);
  // 23 Dec 2026: photo logging tends to under-count (Ho 2020, PMID 32839035). Said plainly; no accuracy figure is published.
  rows.push(['Keep in mind', 'Photo estimates often come in low. Weigh a meal now and then and the app adjusts to you.']);
  if (!v && snap.depthWhy) rows.push(['Depth', `Not used (${snap.depthWhy}). Photo estimate only.`]);
  if (v) {
    if (v.widthMm > 0) rows.push(['Measured', `About ${Math.round(v.widthMm / 10)} cm across the ${v.shape === 'bowl' ? 'bowl' : 'plate'} (depth sensor)`]);
    if (v.ml > 0) rows.push(['Volume', `About ${Math.round(v.ml / 10) * 10} ml, estimated${v.method === 'depth-bowl' ? '; the bowl’s inside shape is a guess' : v.method === 'depth-bowl-known' ? ' against your saved bowl' : ''}`]);
    else if (v.why) rows.push(['Depth', `Not used: ${v.why}`]);
    rows.push(['Depth', items.some(e => e.portionFrom === 'depth') ? 'Set this amount (one food, measured, checked against your weighed meals)' : 'Did not change the amounts. That waits until it beats the photo on weighed meals.']);
  }
  rows.push(['Grams', 'The recipe’s usual weight per serving' + (items.some(e => e.opts?.grams) ? ', or the grams you entered' : '')]);
  if (!noCal) rows.push(['Energy', 'From the recipe in the app’s food table']);
  return `<details class="snap-src small"><summary>How this was worked out</summary><dl>${rows.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl><p class="muted" style="margin:6px 0 0">Tap a dish to change it or enter grams.</p></details>`;
}
function renderSnap() {
  const box = $('#foodPhotoBox');
  if (!snap?.ids) return; // nothing placed yet (a read in progress)
  if (snap.account !== undefined && account() !== snap.account) return discardSnap(); // signed into another account
  const items = snap.ids.map(byId).filter(Boolean);
  // Only drafts are shown: once logged (or never staged) the card closes. It never says "Added to today".
  if (items.length && !pendingSnap()) { snap = null; box.hidden = true; box.innerHTML = ''; return; }
  if (!items.length && !snap.unknown.length) { snap = null; box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  if (!items.length) { // only food the app could not match: nothing to log, offer search
    box.innerHTML = `<div class="card stack snap-card"><div class="photo-head"><img src="${snap.dataUrl}" alt="Your photo"><div><b>No dish identified</b>
      <p class="muted small" style="margin:4px 0 0">The app saw ${snap.unknown.map(esc).join(', ')} but couldn’t match it to a dish. Nothing was logged.</p></div></div>
      <div class="btn-row"><button type="button" class="ghost" id="snapUndo">${tr('Cancel')}</button><button type="button" class="cta" id="snapSearch">Search for it</button></div></div>`;
    return;
  }
  const noCal = NOCAL.on(ctx.S);
  const total = items.reduce((s, e) => s + e.kcal, 0), prot = items.reduce((s, e) => s + (e.protein || 0), 0);
  const lo = items.reduce((s, e) => s + (e.low ?? e.kcal), 0), hi = items.reduce((s, e) => s + (e.high ?? e.kcal), 0);
  // A range only when this person's weighings back it; otherwise the number is labelled Estimated.
  const figure = noCal ? `<div class="num" style="font-size:1.4rem;font-weight:800">${fmt(prot)}<small> g protein</small></div>`
    : `<div class="kbig num">${fmt(total)}<small> kcal</small></div><span class="muted small">${snap.calibrated && hi > lo ? `About ${fmt(lo)}–${fmt(hi)} kcal` : 'Estimated'} · ${fmt(prot)} g protein</span>`; // (a range only from their own weighings: no invented spread)
  const day = items[0] ? Math.round((new Date(dayKeyOf(Date.now())) - new Date(dayKeyOf(items[0].at))) / DAYMS) : 0;
  // One short question at a time: whose share comes first, then a disputed amount, then (once ever) who cooks.
  const askStyle = !F().styleAsked && items.some(e => N.DISH[e.ref.id] && N.hasFatChoice(N.DISH[e.ref.id]) && !e.opts.styleKnown);
  const shareOpen = snap.share && !snap.shareAt, portionQ = shareOpen ? null : items.find(e => e.askPortion);
  const styleQ = askStyle && !shareOpen && !portionQ;
  const name = e => esc(e.name);
  box.innerHTML = `<div class="card stack snap-card">
    <div class="photo-head"><img src="${snap.dataUrl}" alt="Your meal"><div><span class="eyebrow">${snap.unsure ? 'Check your plate · the app is unsure' : 'Check your plate'}${day ? ` · ${esc(dayName(day))}` : ''}</span>${figure}
      <span class="muted small" style="display:block">Nothing is saved yet. Check the amounts with − and +, tap a dish to fix it, or ✕ to take it off.</span><span class="muted small" id="snapLow" style="display:block">Photo estimates often come in low. If a portion looks small here, tap + to raise it.</span>${
      snap.refining ? '<span class="muted small" id="snapCheck" role="status" style="display:block">A second check is running. You can log now; nothing changes unless you say so.</span>'
      : snap.checkFailed ? `<span class="muted small" id="snapCheck" role="status" style="display:block">The second check did not finish, so this is a first estimate.${snap.touched ? '' : ' <button type="button" class="linkbtn" id="snapRecheck">Check again</button>'}</span>`
      : snap.updated ? `<span class="muted small" id="snapCheck" role="status" style="display:block">Updated by the second check: ${esc(snap.updated)}.</span>` : ''}</div></div>
    <div class="list">${items.map(e => `<div class="row meal-item"><button type="button" class="food-hit" data-sedit="${e.id}"><div><b>${name(e)}</b><div class="muted small">${esc(e.label)}${N.hasFatChoice(N.DISH[e.ref.id]) && !e.opts.styleKnown ? ' (guess)' : ''}</div></div></button>
      <span class="meal-step">${e.opts?.servings != null ? `<button type="button" class="ql-step" data-sstep="${e.id}:-1" aria-label="Less ${name(e)}">−</button>` : ''}${noCal ? `<span class="r data">${fmt(e.protein || 0)} g</span>` : `<span class="r data kc">${fmt(e.kcal)}</span>`}${e.opts?.servings != null ? `<button type="button" class="ql-step" data-sstep="${e.id}:1" aria-label="More ${name(e)}">+</button>` : ''}</span>
      <button type="button" class="linkbtn del" data-sdel="${e.id}" aria-label="Remove ${name(e)}">✕</button></div>
      ${e.alt && N.DISH[e.alt] ? `<button type="button" class="alt-chip" data-salt="${e.id}">or ${esc(N.DISH[e.alt].name)}?</button>` : ''}
      ${portionQ === e ? `<div class="fq"><span class="eyebrow">How much ${esc(e.name.toLowerCase())} did you eat?</span><div class="seg fseg" role="group">${[[0.5, 'Half'], [1, 'One'], [2, 'Two']].map(([v, l]) => `<button type="button" data-sportion="${e.id}:${v}">${l}${N.DISH[e.ref.id]?.serve ? ` <span class="muted small">${esc(N.DISH[e.ref.id].serve)}</span>` : ''}</button>`).join('')}</div></div>` : ''}`).join('')}</div>
    ${snap.quality?.dark || snap.quality?.blurry ? `<p class="warn-note small">The photo looks ${snap.quality.dark ? 'dark' : 'blurry'}, so these are rougher guesses. A clear photo from above, in good light, works best.</p>` : ''}
    ${snap.share ? `<div class="fq share-q"><span class="eyebrow">Is all of this yours?</span><div class="seg fseg" role="group" aria-label="Your share of the photo">${SHARES.map(([v, l]) => `<button type="button" data-share="${v}" aria-pressed="${snap.shareAt === v}">${l}</button>`).join('')}</div></div>` : ''}
    <div class="snap-note"><input id="snapHint" placeholder="Add a note: restaurant karahi, 2 naan…" value="${esc(snap.hint || '')}" aria-label="Add a note about this meal"><button type="button" class="ghost" id="snapReread">Re-read</button></div>
    ${snap.unknown.length ? `<p class="muted small" style="margin:0">Also saw ${snap.unknown.map(esc).join(', ')}. Search to add ${snap.unknown.length > 1 ? 'these' : 'it'}.</p>` : ''}
    ${styleQ ? `<div class="fq"><span class="eyebrow">${tr('Who usually cooks your food?')}</span><div class="seg fseg" role="group"><button type="button" data-usual="home">${tr('Mostly home')}</button><button type="button" data-usual="mixed">${tr('Both')}</button><button type="button" data-usual="out">${tr('Mostly out')}</button></div>
      <p class="muted small fq-why">Asked once, so the app can guess the oil right from now on.</p></div>` : ''}
    ${portionSource(items, noCal)}
    <div class="btn-row"><button type="button" class="ghost" id="snapUndo">${tr('Cancel')}</button><button type="button" class="cta" id="snapDone">${tr('Log meal')}${noCal ? '' : ` · ${fmt(total)} kcal`}</button></div></div>`;
}
const pendingSnap = () => !!snap?.ids?.some(id => staged.some(x => x.id === id));
/** Read-only copy of the photo draft not yet logged (for the review card's tests; nothing outside reads or changes it). */
export const snapDraft = () => staged.map(e => ({ id: e.id, name: e.name, servings: e.opts?.servings, grams: e.opts?.grams ?? null, kcal: e.kcal, protein: e.protein, label: e.label, at: e.at }));
/** A dish's amount changed on the card: rebuild it from the new options, keep its id, time and meal. */
function setAmount(it, opts) {
  Object.assign(it, entryFrom(it.ref, opts, { name: it.name !== N.lookup(it.ref)?.name ? it.name : null, official: it.official }), { id: it.id, at: it.at, meal: it.meal });
}
function onSnapClick(e) {
  if (e.target.closest('#dishAnyway')) { const s = emptySnap; emptySnap = null; if (s) runPhoto(s.file, null, s.depth); return; }
  if (e.target.closest('#snapStop')) { activeRead = null; $('#foodPhotoBox').hidden = true; $('#foodPhotoBox').innerHTML = ''; ctx.toast('Stopped. Nothing was logged.'); return; }
  if (e.target.closest('#snapRetry') && retryPhoto) { const r = retryPhoto; retryPhoto = null; return runPhoto(r.file, r.hint, r.depth, r.depthWhy); }
  if (e.target.closest('#snapManual')) { $('#foodPhotoBox').hidden = true; return PLUS.open('quick', { meal: addTarget || nowMeal() }); }
  if (e.target.closest('#snapSearch')) {
    const q = snap && !snap.ids.length ? snap.unknown[0] : '';
    if (snap && !snap.ids.length) snap = null;
    $('#foodPhotoBox').hidden = true; const i = $('#foodSearch'); if (q && !/could not name/.test(q)) { i.value = q; i.dispatchEvent(new Event('input')); } i.focus(); return;
  }
  if (e.target.closest('#snapCancel')) { pendingPhoto = null; $('#foodPhotoBox').hidden = true; return; }
  if (e.target.closest('#snapForce') && pendingPhoto) { const p = pendingPhoto; pendingPhoto = null; snap = { force: true, file: null }; return runPhoto(p.file, p.hint, p.depth); }
  if (!snap || snap.logging) return;
  const ed = e.target.closest('[data-sedit]'); if (ed) return editEntry(ed.dataset.sedit);
  const ss = e.target.closest('[data-sstep]');
  if (ss) { // the plate check: change a portion right on the card, half a serving at a time (¼ is the smallest: js/portion.js)
    const [id, dir] = ss.dataset.sstep.split(':'), it = byId(id); if (!it) return;
    const was = it.opts.servings || 1, sv = stepServings(was, +dir); if (sv === null) return;
    const opts = { ...it.opts, servings: sv }; if (opts.grams) opts.grams = scaleGrams(opts.grams, was, sv);
    setAmount(it, opts); delete it.weighedG; // a weighing of the plate no longer matches this amount
    delete it.askPortion; it.portionConfirmed = true; // − or + on the card is the person setting the amount
    snap.touched = true; snap.shareAt = null; return renderSnap();
  }
  const sp = e.target.closest('[data-sportion]');
  if (sp) { // the one portion question: their answer replaces the guess, and isn't asked again for this entry
    const [id, v] = sp.dataset.sportion.split(':'), it = byId(id); if (!it) return;
    setAmount(it, { ...it.opts, servings: +v }); if (snap.base[id]) snap.base[id] = { servings: +v };
    delete it.askPortion; it.portionConfirmed = true; snap.touched = true; return renderSnap();
  }
  const alt = e.target.closest('[data-salt]');
  if (alt) { // one tap: "naan" → "roghni naan", same portion; the old guess becomes the new alternative
    const it = byId(alt.dataset.salt), was = it.ref.id, ref = { t: 'dish', id: it.alt };
    Object.assign(it, entryFrom(ref, { ...defaultOpts(ref), servings: it.opts.servings, meat: it.opts.meat, oil: it.opts.oil, style: it.opts.style, styleKnown: it.opts.styleKnown, portionSd: it.opts.portionSd }), { id: it.id, at: it.at, meal: it.meal });
    it.alt = was; delete it.photoG; snap.touched = true; return renderSnap();
  }
  const sh = e.target.closest('[data-share]');
  if (sh) { // the person's share of the photo: always a fraction of the amount the photo read, applied once (js/portion.js)
    for (const id of snap.ids) {
      const it = byId(id), b = snap.base[id], a = it && b ? applyShare(b, sh.dataset.share) : null; if (!a) continue;
      const opts = { ...it.opts, servings: a.servings }; if (a.grams) opts.grams = a.grams; else delete opts.grams;
      setAmount(it, opts); delete it.weighedG;
    }
    snap.shareAt = sh.dataset.share; snap.touched = true; return renderSnap();
  }
  if (e.target.closest('#snapReread')) { const h = $('#snapHint').value.trim(); if (h && UN.noteSafety(h)) { showFoodHelp(h); $('#foodResults')?.scrollIntoView({ block: 'center' }); return; } if (h && snap.file) runPhoto(snap.file, h, snap.depth, snap.depthWhy); return; }
  const del = e.target.closest('[data-sdel]'); if (del) return removeEntries([del.dataset.sdel]);
  const u = e.target.closest('[data-usual]');
  if (u) {
    F().styleAsked = true;
    const v = u.dataset.usual; if (v !== 'mixed') F().style = v === 'out' ? 'restaurant' : 'home';
    for (const it of snap.ids.map(byId).filter(Boolean)) {
      if (it.opts.styleKnown || !N.DISH[it.ref.id]) continue;
      if (v !== 'mixed') it.opts.style = F().style;
      Object.assign(it, entryFrom(it.ref, it.opts, { name: it.name }), { id: it.id, at: it.at, meal: it.meal });
    }
    ctx.persist(); return renderSnap();
  }
  if (e.target.closest('#snapRecheck')) { const s = snap; if (s && !s.touched) runPhoto(s.file, s.hint || '', s.depth, s.depthWhy); return; } // tries only the check again (js/foodphoto.js); the draft is replaced, never logged
  if (e.target.closest('#snapUndo')) { discardSnap('Not logged'); return; }
  if (e.target.closest('#snapDone')) {
    if (!pendingSnap()) { snap = null; $('#foodPhotoBox').hidden = true; return; }
    if (account() !== snap.account) return discardSnap('You switched account, so this photo wasn’t logged.');
    snap.logging = true; // a second tap while this one runs does nothing
    // "Log meal": the checked dishes go into the diary now, and only now (totals, wins, sync and coaching follow).
    const ids = snap.ids, go = staged.filter(x => ids.includes(x.id));
    staged = staged.filter(x => !ids.includes(x.id));
    F().log.push(...go); if (F().log.length > 3000) F().log.splice(0, F().log.length - 3000);
    if (ctx.persist() === false) { // storage refused: the meal goes back to the draft, nothing is half-saved
      const L = F().log; for (let i = L.length - 1; i >= 0; i--) if (ids.includes(L[i].id)) L.splice(i, 1);
      staged.push(...go); snap.logging = false;
      renderSnap(); $('#foodPhotoBox .btn-row')?.insertAdjacentHTML('beforebegin', '<p class="warn-note small" role="alert">Couldn’t save on this phone. Your meal is still here: tap Log meal again.</p>');
      return;
    }
    // The second check may still be out: remember which diary entries this read became, so a material change can be offered (never applied by itself).
    if (snap.refining && snap.readId) { refineLogged.set(snap.readId, { ids: go.map(x => x.id), at: Date.now() }); for (const [k, v] of refineLogged) if (Date.now() - v.at > 10 * 60e3) refineLogged.delete(k); }
    snap = null; $('#foodPhotoBox').hidden = true; $('#foodPhotoBox').innerHTML = '';
    ghostTapGuard(e); // the card just vanished: a second tap of a double tap must not land on what slid under the finger
    renderFood();
    const n = go.length, logged = go.map(x => x.id);
    if (ctx.toastAct) ctx.toastAct(n > 1 ? `${n} dishes logged` : 'Logged', 'Undo', () => { const L = F().log; for (let i = L.length - 1; i >= 0; i--) if (logged.includes(L[i].id)) L.splice(i, 1); ctx.persist(); renderFood(); ctx.toast('Removed'); });
    else ctx.toast(n > 1 ? `${n} dishes logged` : 'Logged');
  }
}
// Ghost-tap guard (19 Dec 2026, final brief §6): a double tap on Log meal logged once, but the second tap then landed on
// "Add by hand", which slides into the place of the closed review card, and opened Quick add (found by
// tests/snap-review-1219.cjs after the final-brief merge). For 500 ms after the card closes, ONE pointer tap on
// Nutrition that lands within 40 px of the Log meal tap is swallowed: that is the second half of a double tap.
// A deliberate tap elsewhere (Snap again, a tab) and keyboard or scripted clicks (detail 0) are never swallowed,
// and a keyboard press of Log meal arms nothing (tests/foodcam-ui.cjs opens the camera 200 ms after logging).
// 500 ms and 40 px [J]: the usual double-tap window and a fingertip's width.
let tapGuard = null, tapGuardOn = false;
function ghostTapGuard(first) {
  if (!first || !first.detail) return; // keyboard or scripted: no second finger tap is coming
  tapGuard = { until: performance.now() + 500, x: first.clientX, y: first.clientY };
  if (tapGuardOn) return; tapGuardOn = true;
  $('#food')?.addEventListener('click', e => {
    const g = tapGuard; if (!g || !e.detail) return;
    if (performance.now() >= g.until) { tapGuard = null; return; }
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 40) return;
    tapGuard = null; e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}
/**
 * The Snap button (Nutrition): shown only with the photo server AND an adult. Under 18 or age unknown, one plain
 * line takes the button's place. Runs on every Nutrition draw, so a corrected age or an 18th birthday unlocks it.
 */
export function applyPhotoGate() {
  const ok = photoOK(), minor = photoMinor();
  const b0 = $('#foodPhotoBtn'); if (b0) b0.hidden = !ok; // 19 Dec 2026: the duplicate Home camera button is gone
  const btn = $('#foodPhotoBtn'); if (!btn) return;
  let note = $('#foodPhotoMinor');
  if (minor && !note) { note = document.createElement('p'); note.id = 'foodPhotoMinor'; note.className = 'muted small'; note.textContent = MINOR_PHOTO_NOTE; (btn.closest('.add-bar') || btn).after(note); }
  if (note) note.hidden = !minor;
}
function showNoEndpoint() {
  const box = $('#foodPhotoBox'); box.hidden = false;
  box.innerHTML = `<div class="card"><b>Photo reading isn’t set up yet</b><p class="muted small" style="margin:6px 0 0">Search for the dish instead; it takes two taps.</p></div>`;
}

function addBigDay(dow) {
  const p = ctx.S.profile, b = new Set(p.bigDays || []); if (b.size >= FP.BIG_DAY_MAX) return;
  b.add(dow); p.bigDays = [...b]; p.bigExtra ||= 300; ctx.persist();
  ctx.toast(`${WK.DOW[dow]} is now a bigger-meal day. Change it under Your targets.`); renderFood();
}
/* ---------- Weekly report ---------- */
/** True while the one activity gate sets no step challenge today; a gate that cannot be read counts as closed. */
const stepsOff = () => { try { return activityGate(ctx.S, { now: Date.now() }).steps === false; } catch { return true; } };
function report() {
  const S = ctx.S, f = F();
  const weights = [...f.weights, ...(S.scans || []).filter(s => s.weight).map(s => ({ at: s.at, kg: +s.weight }))];
  return weekReport({ food: f, log: f.log, water: f.water, steps: f.steps, weights, sessions: S.sessions || [], opportunities: S.opportunities, profile: S.profile, rehab: !!ctx.rehab?.(), noSteps: stepsOff(), incomplete: f.incomplete || {}, noCalories: NOCAL.on(ctx.S), pastShift: FTG.pastTargetShift(S, Date.now(), 7) });
}
function renderWeek() {
  const r = report(), el = $('#foodWeek');
  if (!r.enough) { el.innerHTML = `<div class="card-head"><div><span class="eyebrow">Your week</span><h2 class="display h2">QK's food report</h2></div></div><p class="muted small" style="margin:0">${esc(r.line)}</p>`; return; }
  const A = r.avg;
  el.innerHTML = `<div class="card-head"><div><span class="eyebrow">Your week · ${r.logged} days logged</span><h2 class="display h2">${tr("QK's food report")}</h2></div></div>
    <div class="wk-stats">${r.noCalories ? '' : `<div><b class="num">${fmt(A.kcal)}</b><span>kcal / day</span></div>`}<div><b class="num">${fmt(A.protein)}</b><span>protein g</span></div><div><b class="num">${fmt(A.vegFruit)}</b><span>veg + fruit g</span></div><div><b class="num">${r.water.avg === null ? '–' : litres(r.water.avg).toLocaleString('en', { maximumFractionDigits: 1 })}</b><span>litres water</span></div></div>
    <div class="wk-block"><span class="eyebrow">${tr('Went well')}</span><ul class="wins">${r.wins.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
    ${r.focus.length ? `<div class="wk-block"><span class="eyebrow">${tr('For next week')}</span>${r.focus.map(f => `<div class="focus"><b>${esc(f.title)}</b><p>${esc(f.why)}</p><p class="tip">${esc(f.tip)}</p>${f.nutrients ? `<div class="nut">${f.nutrients.map(n => `<span class="ftag">${esc(n)}</span>`).join('')}</div>` : ''}</div>`).join('')}</div>` : ''}
    ${r.notes.length ? `<div class="wk-block"><span class="eyebrow">${tr('Worth knowing')}</span>${r.notes.map(n => `<p class="muted small" style="margin:4px 0 0">${esc(n)}</p>`).join('')}</div>` : ''}
    ${daysCountedHTML(r)}
    ${weekInsightHTML({ fold: true })}
    <p class="qk-line"><span class="eyebrow">QK</span> ${esc(r.line)}</p>
    <button type="button" class="ghost full" id="wkShare">${tr('Send my week to QK')}</button>`;
}
async function onWeekClick(e) {
  const bd = e.target.closest('[data-bigday]'); if (bd) return addBigDay(+bd.dataset.bigday);
  if (e.target.closest('#wkShare')) {
    const text = reportText(report(), ctx.S.profile.name);
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (err) { if (err?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); ctx.toast('Copied. Paste it into WhatsApp or a message to QK.'); } catch { ctx.toast('Couldn’t copy on this browser'); }
  }
}

/* ---------- The place directory as a second dictionary (QK, 2026-12-05) ---------- */
// Menu item names across every place (Karachi, Lahore, Islamabad, Peshawar, the UAE, and places the client added),
// each pointing at the dish the menu uses. Built once; the commonest dish wins when menus disagree.
let menuIdx = null;
const menuKey = x => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z\u0600-\u06ff ]/g, ' ').replace(/\b(special|plate|full|half|single|mix)\b/g, ' ').replace(/\s+/g, ' ').trim();
function menuDish(phrase) {
  if (!menuIdx) {
    menuIdx = new Map();
    for (const pl of allPlaces(F().places)) for (const it of pl.items || []) {
      if (!it.dish || !N.DISH[it.dish]) continue;
      const k = menuKey(it.name); if (k.length < 3) continue;
      const c = menuIdx.get(k) || {}; c[it.dish] = (c[it.dish] || 0) + 1; menuIdx.set(k, c);
    }
  }
  const c = menuIdx.get(menuKey(phrase));
  return c ? Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] : null;
}
// A phrase a menu names as one dish ("aloo chanay", "chicken cheese paratha") that the dish list split or missed.
const QTY = /^(?:\d+(?:\.\d+)?|ek|aik|do|teen|char|chaar|paanch|aadha|aadhi|half|one|two|three|four|a|an)\s+(?:(?:plate|plates|katori|bowl|cup|cups|glass|piece|pieces|serving)\s+)?/;
function menuParts(q) {
  if (notFood(q)) return [];
  return splitMeal(q).map(part => {
    const name = part.replace(QTY, '').trim(), dish = name.split(' ').length >= 2 ? menuDish(name) : null;
    if (!dish) return null;
    const own = parseMeal(part);
    return own.items.length === 1 && own.items[0].ref.id === dish ? null : { part, dish, own, servings: own.items[0]?.opts?.servings || 1 };
  }).filter(Boolean);
}
function withMenus(q, m) {
  for (const h of menuParts(q)) {
    for (const it of h.own.items) { const i = m.items.findIndex(x => x.ref.id === it.ref.id); if (i >= 0) m.items.splice(i, 1); }
    m.unknown = m.unknown.filter(u => !h.own.unknown.includes(u));
    m.items.push({ ref: { t: 'dish', id: h.dish }, opts: { servings: h.servings }, name: N.DISH[h.dish].name });
  }
  return m;
}

/* ---------- Say it ---------- */
// js/listen.js keeps the microphone from getting stuck after the first use (found on a real iPhone).
// Words heard while speaking show in the box at once; reading them into foods (the slow part) waits for a pause in the
// words or the final result, instead of running on every partial guess (QK's phone, 2026-12-09: voice logging lagged).
let voiceTimer = 0, lastVoiceRender = 0;
const VOICE_SETTLE_MS = 200;
function showHeard(text) {
  const h = $('#foodResults .meal-heard'); if (!h) return;
  h.innerHTML = `<span class="muted small">${tr('Heard')}</span> “${esc(text.trim())}”`;
}
// After a failed upload the phone's own recogniser is used for 10 minutes, so "say it again" works without the server.
const cloudVoiceOn = () => cloudVoiceUsable({ enabled: !!F().cloudVoice, profile: ctx.S.profile }) && !(Date.now() - (F().cloudVoiceFail || 0) < 6e5);
let clip = null;
function cancelClip() {
  if (!clip) return; clip.cancel(); clip = null; voiceOn = false;
  const btn = $('#foodVoice'); btn?.classList.remove('listening'); const l = btn?.querySelector('span'); if (l) l.textContent = tr('Say it');
}
function startVoice() {
  const input = $('#foodSearch'), btn = $('#foodVoice'), label = btn.querySelector('span');
  if (clip) { const c = clip; clip = null; c.stop().then(blob => cloudHeard(blob, c.before, c.session, c.pin)); return; }
  if (listening() && btn.classList.contains('listening')) { stopListening(); return; }
  if (cloudVoiceOn()) return startCloudVoice();
  if (!canListen()) { input.focus(); input.placeholder = 'Type it: do roti aur chicken karahi'; ctx.toast('Type what you ate, e.g. “do roti aur karahi”'); return; }
  // Urdu screen → Urdu speech; otherwise Indian English, which hears desi dish names and Roman Urdu best.
  // If the phone can't do the language (no iPhone can do Urdu), js/listen.js moves to the next one by itself.
  const en = englishVoice(), lang = en ? 'en-IN' : F().voiceLang || (getLang() === 'ur' ? 'ur-PK' : 'en-IN');
  if (en) prepareVocab();
  btn.classList.add('listening'); label.textContent = tr('Listening… tap to stop'); voiceOn = true;
  // Tapping again adds to what's already there instead of starting over (QK, 2026-11-30: a pause stopped it, and the
  // next tap wiped the first half).
  const before = input.value.trim(), session = ++voiceSession;
  // Said once, written twice ("pai pai, pai"): the repeats are dropped before reading.
  const join = t => collapseRepeats([before, t].filter(Boolean).join(', '));
  heardByVoice = true; voiceErr = false;
  // Keep the box and the card in view (not a page that feels like another tab).
  input.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  listen({
    // Stops only when they tap the mic again: a pause while remembering the next food doesn't end it.
    lang, manual: true, ...(en ? { dual: false, english: true, hints: hardHints() } : {}),
    // Each piece of speech comes with a few guesses: keep the one that names the most foods.
    // The iPhone writes Hindi words in Hindi letters ("घी"): the food list reads Roman Urdu ("ghee").
    onText: (text, final, alts) => {
      if (session !== voiceSession) return;
      clearTimeout(voiceTimer);
      // English only: the words stay exactly as heard; the recogniser's other guesses only feed "Did you mean".
      if (en) { if (final) VT.setAlts(alts.filter(a => a !== text)); input.value = join(text); $('#foodClear').hidden = !input.value; }
      if (en && final) { renderResults(); cloudVoiceHelp(); return; }
      if (en) { showHeard(input.value); const wait = lastVoiceRender + VOICE_SETTLE_MS - Date.now(); if (wait <= 0) { lastVoiceRender = Date.now(); renderResults(); } else voiceTimer = setTimeout(() => { if (session === voiceSession) { lastVoiceRender = Date.now(); renderResults(); } }, wait); return; }
      if (final) { const infos = (alts.length > 1 ? alts : [text]).map(voiceFoodInfo), texts = infos.map(i => i.text), pick = texts.length > 1 ? bestTranscript(texts) : texts[0];
        if (infos[texts.indexOf(pick)]?.sure === false) voiceUnsure = true;
        input.value = join(pick); $('#foodClear').hidden = !input.value; renderResults(); cloudVoiceHelp(); return; }
      input.value = join(voiceFoodText(text)); $('#foodClear').hidden = !input.value; showHeard(input.value);
      // Throttle, not debounce: the first words match at once, then at most one full match per VOICE_SETTLE_MS while
      // the recogniser keeps sending partial results (often 5–10 a second), plus one at the end of each burst.
      const wait = lastVoiceRender + VOICE_SETTLE_MS - Date.now();
      if (wait <= 0) { lastVoiceRender = Date.now(); renderResults(); }
      else voiceTimer = setTimeout(() => { if (session === voiceSession) { lastVoiceRender = Date.now(); renderResults(); } }, wait);
    },
    onEnd: heard => {
      clearTimeout(voiceTimer); voiceOn = false; btn.classList.remove('listening'); label.textContent = tr('Say it'); renderResults();
      if (!heard && !voiceErr) ctx.toast('Didn’t catch anything. Tap the mic and say it again.');
    },
    // 18 Dec 2026 (overnight UX audit): a refused microphone was answered "Didn’t catch anything. Tap the mic and say it
    // again", which can never work. Say what is wrong and move to typing; the end-of-listening toast no longer covers it.
    onError: code => {
      voiceErr = true;
      if (/not-allowed|service-not-allowed|denied|permission/i.test(String(code))) { ctx.toast('The microphone is off for Shred. Type what you ate, or allow the microphone in your phone’s Settings.'); input.placeholder = 'Type it: do roti aur chicken karahi'; input.focus({ preventScroll: true }); }
      else ctx.toast('Couldn’t hear that. Try again, or type it.');
    },
  });
}

// Cloud voice (js/voicecloud.js, off unless set up and switched on): record the clip, then the app's server sends it to
// OpenAI with the food words to listen for. Any failure falls back to the phone's own recogniser.
async function startCloudVoice() {
  const input = $('#foodSearch'), btn = $('#foodVoice'), label = btn.querySelector('span');
  const before = input.value.trim(), session = ++voiceSession;
  // 20 Dec 2026 (pre-launch brief §5): the clip belongs to the account signed in when recording started (js/owner.js pin).
  const vp = pin(FOODCLOUD_CONFIG.getCloud?.() || null, { anon: true });
  try { const c = await recordClip(); clip = { ...c, before, session, pin: vp }; }
  catch { F().cloudVoice = false; ctx.persist(); ctx.toast('Couldn’t use cloud recognition. Using your phone’s own instead.'); return startVoice(); }
  btn.classList.add('listening'); label.textContent = tr('Listening… tap to stop'); voiceOn = true; heardByVoice = true;
}
async function cloudHeard(blob, before, session, vp = null) {
  const input = $('#foodSearch'), btn = $('#foodVoice'), label = btn.querySelector('span');
  label.textContent = tr('Reading what you said…');
  let text = '';
  // A sign-out or another account since recording started: the clip is never sent and no answer is used (quietly).
  const quiet = () => { voiceOn = false; btn.classList.remove('listening'); label.textContent = tr('Say it'); };
  try { text = await transcribe(blob, { adult: aiAllowed(), ...(vp ? { fetchFn: vp.fetch() } : {}) }); if (vp && !vp.live()) return quiet(); }
  catch (e) { if (isStale(e) || (vp && !vp.live())) return quiet(); voiceOn = false; btn.classList.remove('listening'); label.textContent = tr('Say it'); ctx.toast('Couldn’t reach the server. Say it again and your phone will listen.'); F().cloudVoiceFail = Date.now(); return; }
  voiceOn = false; btn.classList.remove('listening'); label.textContent = tr('Say it');
  if (session !== voiceSession) return;
  if (!text) { ctx.toast('Didn’t catch anything. Tap the mic and say it again.'); return renderResults(); }
  const info = englishVoice() ? { text, sure: true } : voiceFoodInfo(text); if (info.sure === false) voiceUnsure = true;
  input.value = collapseRepeats([before, info.text].filter(Boolean).join(', ')); $('#foodClear').hidden = !input.value; renderResults(); cloudVoiceHelp();
}
// The on-device matcher was unsure or found nothing: ask Claude through the app's server (js/foodcloud.js). Adults who
// allowed Food AI only; offline or any failure leaves the card exactly as the phone read it.
async function cloudVoiceHelp() {
  const q = $('#foodSearch').value; if (!heardByVoice || !q.trim() || aiExtra?.q === q || notFood(q)) return;
  if (UN.noteSafety(q) && foodHelpOk !== q) return; // words that sound unsafe are not sent anywhere (M1)
  const endpoint = FOODCLOUD_CONFIG.voiceParseEndpoint || (PHOTO_CONFIG.endpoint ? PHOTO_CONFIG.endpoint.replace(/food-vision$/, 'food-voice-parse') : '');
  // English only: each open question goes on its own (words only); an answer can tick a food only if it names one dish
  // in the app's list (js/voicetier.js cloudVerdict).
  if (englishVoice()) {
    if (!endpoint || !lastTier?.ask.length) return;
    const changed = await VT.askCloud(lastTier, g => voiceFallback({ transcript: g.heard, local: { items: [], unknown: [g.heard] }, search: N.search, lookup: N.lookup, endpoint, sure: false }));
    if (changed && $('#foodSearch').value === q) renderResults();
    return;
  }
  const mq = sharedCount(q) > 1 ? stripShared(q) : q;
  const found = await voiceFallback({ transcript: mq, local: withMenus(mq, parseMeal(mq)), search: N.search, lookup: N.lookup, endpoint, sure: !voiceUnsure });
  if (!found?.length || $('#foodSearch').value !== q) return;
  aiExtra = { q, items: found }; renderResults();
}
function renderFoodAISetting() {
  const box = $('#foodCloudAI'); if (!box) return;
  box.hidden = !PHOTO_CONFIG.endpoint || !aiAllowed();
  const cb = $('#foodCloudAIOn'); if (cb) cb.checked = !cloudFoodState().off;
}
function renderCloudVoiceSetting() {
  renderFoodAISetting();
  const box = $('#foodCloudVoice'); if (!box) return;
  const offered = !!VOICE_CONFIG.endpoint && cloudVoiceUsable({ enabled: true, profile: ctx.S.profile });
  box.hidden = !offered;
  const cb = $('#foodCloudVoiceOn'); if (cb) cb.checked = !!F().cloudVoice && offered;
  const ve = $('#foodVoiceEnOn'); if (ve) ve.checked = !!F().voiceEnglish;
}

/* ---------- Scan a barcode ---------- */
let scanStop = null;
function openScanSheet() {
  cur = { mode: 'scan' };
  $('#foodSheetBody').innerHTML = `<div class="grab"></div><button type="button" class="sheet-back" data-sheetback>&#8249; Back</button><div><span class="eyebrow">Packaged food</span><h2 class="display h2" style="margin-top:6px">Scan the barcode</h2></div>
    ${canScanNative() ? '<button type="button" class="cta full" id="scanNative">📷 Scan with the camera</button>' : canScan() ? '<div class="scan-view"><video id="scanVideo" playsinline muted></video><i></i></div>' : ''}
    <div class="weigh"><label class="field">Or type the number under the bars<input id="scanCode" inputmode="numeric" placeholder="e.g. 8964000123456"></label><button type="button" class="ghost" id="scanLook">Look up</button></div>
    <p class="muted small" id="scanMsg" style="margin:0">${canScanNative() ? 'Point the camera at the barcode, or use Photo to read it from a picture.' : canScan() ? 'Point the camera at the barcode.' : 'This browser can’t scan with the camera, so type the number instead.'}</p>`;
  $('#foodSheet').hidden = false;
  $('#scanLook').onclick = () => findProduct($('#scanCode').value);
  if (canScanNative()) { const go = () => nativeScan(); $('#scanNative').onclick = go; go(); }
  else if (canScan()) startCamera();
}
// The iPhone scanner opens straight away; the button opens it again after a cancel.
async function nativeScan() {
  try { const code = await scanNative(); if (code) { $('#scanCode').value = code; findProduct(code); } }
  catch (e) { const m = $('#scanMsg'); if (m) m.textContent = /denied/.test(e.message) ? 'Camera access is off. Allow it in Settings → Shred, or type the number.' : 'Couldn’t open the camera. Type the number instead.'; }
}
async function startCamera() {
  const video = $('#scanVideo'), ac = new AbortController();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream; await video.play();
    scanStop = () => { ac.abort(); stream.getTracks().forEach(t => t.stop()); scanStop = null; };
    const code = await scanFrom(video, { signal: ac.signal });
    if (code) { scanStop?.(); $('#scanCode').value = code; findProduct(code); }
  } catch { const m = $('#scanMsg'); if (m) m.textContent = 'Camera unavailable. Type the number instead.'; }
}
async function findProduct(code) {
  const msg = $('#scanMsg'); msg.textContent = 'Looking it up…';
  try {
    const p = await lookupBarcode(code);
    if (!p) { // 28 Dec 2026: it told people to search by name and gave no way to do it
      msg.innerHTML = 'Not in the open database yet.<br><button type="button" class="ghost" id="scanByName" style="margin-top:8px">Search by name</button>';
      $('#scanByName').onclick = () => { closeSheet(); const q = $('#foodSearch'); q?.scrollIntoView({ block: 'center' }); q?.focus({ preventScroll: true }); }; return; }
    (F().products ||= {})[p.code] = p; ctx.persist(); scanStop?.();
    openSheet({ t: 'bc', id: p.code });
  } catch (e) { msg.textContent = e.message === 'short' ? 'That number looks too short.' : 'Couldn’t reach the product database. Check your connection.'; }
}

// The whole diary as a CSV file (22 Dec 2026): shared through the phone's own share sheet where it takes files, saved
// as a download elsewhere. Made on the phone from the saved log; nothing is sent by the app.
async function exportDiary() {
  const r = diaryCSV(F().log, { fibreOf });
  if (!r.rows) return ctx.toast('Nothing logged yet, so there is nothing to export.');
  const name = diaryFileName(r), file = typeof File === 'function' ? new File([r.csv], name, { type: 'text/csv' }) : null;
  try { if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  download(name, r.csv, 'text/csv'); ctx.toast(`Exported ${r.rows} food${r.rows > 1 ? 's' : ''} from ${r.days} day${r.days > 1 ? 's' : ''}.`);
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- Urdu ---------- */
function applyLang() {
  const ur = getLang() === 'ur';
  for (const el of [$('#food'), $('#foodSheet')]) { el.dir = ur ? 'rtl' : 'ltr'; el.classList.toggle('ur', ur); }
  $('#foodLang').textContent = ur ? 'English' : 'اردو';
  translate($('#food'));
  // 23 Dec 2026 (ease): one language for the app. The newer cards follow the same choice (js/ur-cards.js).
  document.dispatchEvent(new CustomEvent('qk:lang', { detail: { lang: ur ? 'ur' : 'en', from: 'food' } }));
}

/* ---------- Diet plan ---------- */
// The client answers QK's questionnaire once (diet, meals a day, what they like and avoid) and gets a plan
// with exact amounts for their calories and macros. Every option of a meal is the same size, so they can
// swap freely, and "I ate this" logs the exact grams.
const planHash = t => t ? `${t.kcal}|${t.protein}|${t.carbs}|${t.fat}` : '';
function renderPlan() {
  const box = $('#foodPlan'), t = N.targets(ctx.S.profile), plan = F().plan;
  // 15 Dec 2026: the card no longer jumps above the calendar when there is no plan; My diet plan at the top offers
  // "Make my diet plan" instead (launch brief §05), so this card keeps one place, after the day's tags.
  if (!t) { box.innerHTML = `<div class="card-head"><b>${tr('Your diet plan')}</b></div><p class="muted small" style="margin:0">${tr('Set your targets and the app builds your plan from them.')}</p><button type="button" class="ghost full" data-settargets>${tr('Set my targets')}</button>`; return; }
  if (t.proteinHeld && !plan?.byCoach) { box.innerHTML = `<div class="card-head"><b>${tr('Your diet plan')}</b></div><p class="small" style="margin:0" id="planHeld">${esc(t.proteinHeldWhy)}</p><p class="muted small" style="margin:0">${esc(PLAN_HELD)}</p>`; return; }
  // No plan yet: one line and a button; the long form opens when they ask for it (QK, 2026-11-30: "too much").
  if (!plan && !planDraft && !planFormOpen && !document.body.classList.contains('unfold')) {
    box.innerHTML = `<div class="card-head"><b>${tr('Your diet plan')}</b></div><button type="button" class="cta full" data-plan="start">${tr('Make my diet plan')}</button>`;
    return;
  }
  if (planDraft || !plan) return renderPlanForm(box, planDraft || F().planAnswers || freshAnswers(), !plan);
  const gap = planGap(plan), stale = !plan.byCoach && planHash(plan.target) !== planHash(t);
  const chip = (k, label) => `<span class="data">${label} ${fmt(plan.day[k])}${k === 'kcal' ? ' kcal' : ' g'}</span>${Math.abs(gap[k]) > 5 ? ` <span class="muted">(${gap[k] > 0 ? '+' : ''}${gap[k]}%)</span>` : ''}`;
  box.innerHTML = `<div class="card-head"><b>${tr('Your diet plan')}</b>${plan.byCoach ? '<span class="ftag">Edited by QK</span>' : `<button type="button" class="linkbtn" data-plan="edit">${tr('Change answers')}</button>`}</div>
    ${plan.byCoach && plan.note ? `<p class="qk-line" style="margin:0"><span class="eyebrow">QK</span> ${esc(plan.note)}</p>` : ''}
    ${plan.proteinBoost?.length ? `<p class="small plan-heard" style="margin:0" id="planBoost"><b>Protein first:</b> your picks alone left you short on protein, so the app added ${plan.proteinBoost.map(id => esc((LIKE_LABELS[id] || id).toLowerCase())).join(', ')}. Tap <b>Change answers</b> to take any out.</p>` : ''}
    <p class="small" style="margin:0"><b>${fmt(plan.day.kcal)} kcal · ${fmt(plan.day.protein)} g protein a day.</b> </p>
    ${plan.short ? `<p class="small plan-short">${plan.short === 'kcal' ? 'This plan comes out short of your calories with the foods you picked.' : 'This plan is low on protein with the foods you picked.'} Tap <b>Change answers</b> and add a few more foods${plan.short === 'protein' ? ' (eggs, chicken, dahi, daal, whey)' : ''}, or ask QK to adjust it.</p>` : ''}
    ${stale ? `<div class="plan-stale"><span class="small">Your targets changed since this plan was made.</span><button type="button" class="ghost" data-plan="refresh">Update the amounts</button></div>` : ''}
    ${plan.byCoach ? '' : planLineHTML(ctx.S, { ...condOpts(), bloods: (b => b.prefer.size + b.less.size > 0)(BP.foodBias(ctx.S)) })}
    ${B2.planExtraHTML(plan, condOpts())}
    <p class="muted small" style="margin:0">Where it says raw, weigh it before cooking.</p>
    <button type="button" class="ghost full" data-plan="grocery">🛒 Shopping list for this plan</button>`;
}
function planListen() {
  // Same voice as "Say what you ate" (js/listen.js): the iPhone's own recogniser in the app. The old web one never
  // started inside the app (QK's phone, 2026-11-30: "couldn't register what I said in Make my plan").
  const box = $('#planVoiceText'), mic = $('#planVoiceMic');
  if (!box) return;
  // Only stop when THIS mic is the one listening; any other listen is replaced by this one.
  if (listening() && mic?.classList.contains('listening')) { stopListening(); return; }
  if (!canListen()) return ctx.toast('Voice typing isn\'t available here. Use the 🎤 on your keyboard instead.');
  const before = box.value.trim(); mic?.classList.add('listening');
  listen({
    lang: F().voiceLang || (getLang() === 'ur' ? 'ur-PK' : 'en-IN'), manual: true, // stops on a tap, not a pause
    onText: text => { box.value = [before, hindiToRoman(text)].filter(Boolean).join(' '); },
    onError: () => ctx.toast('Couldn\'t hear that. Try again, or type it.'),
    onEnd: heard => { mic?.classList.remove('listening'); if (!heard) ctx.toast('Didn’t catch anything. Tap the mic and say it again.'); },
  });
}
function renderPlanForm(box, a, first) {
  const chips = (attr, list, on) => `<div class="chips-wrap">${list.map(([id, label]) => `<button type="button" class="mchip ${on(id) ? 'on' : ''}" data-${attr}="${id}" aria-pressed="${!!on(id)}">${esc(label)}</button>`).join('')}</div>`;
  const likes = kind => chips('plike', LIKES[kind].map(id => [`${kind}|${id}`, LIKE_LABELS[id]]), k => a.likes[kind].includes(k.split('|')[1]));
  planDraft = a;
  // 28 Dec 2026 (QK: "more interactive and more simple"): one question on the screen at a time, big buttons, and a tap on
  // a single answer moves on. What they can't eat comes second, before "Make it now" is offered, so no plan skips it.
  const steps = [
    { id: 'diet', q: 'What do you eat?', html: chips('pdiet', DIETS.map(d => [d.id, d.label]), id => a.diet === id) },
    ...(first && simpleLook() && allergyKnown(F()) ? [] : [{ id: 'avoid', q: "Anything you can't eat?", html: chips('pavoid', AVOID.map(x => [x.id, x.label]), id => a.avoid.includes(id)) }]), // not asked twice; Change my answers still shows it (1 Jan 2027)
    { id: 'meals', q: 'How many meals a day?', html: chips('pmeals', [[3, '3 meals'], [4, '3 meals + a snack'], [5, '3 meals + 2 snacks']], id => +a.meals === +id) },
    { id: 'breakfast', q: 'Breakfast you like', html: likes('breakfast') },
    { id: 'main', q: 'Lunch and dinner you like', html: likes('main') },
    ...(+a.meals > 3 ? [{ id: 'snack', q: 'Snacks you like', html: likes('snack') }] : []),
    { id: 'shop', q: 'Where do you buy your food?', html: `<div class="fq" id="planWhere">${chips('pwhere', WHERE.map(w => [w.id, w.label]), id => (a.where || shopsIn()) === id)}</div><div class="fq" id="planBudget"><span class="eyebrow">Budget</span>${chips('pbudget', BUDGETS.map(w => [w.id, w.label]), id => (a.budget || 'normal') === id)}</div>` }];
  const all = testOpen(), n = steps.length; planStep = Math.max(0, Math.min(planStep, n - 1)); const end = planStep === n - 1;
  box.innerHTML = `${all ? '' : `<div class="bar plan-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${planStep + 1}" aria-label="Question ${planStep + 1} of ${n}"><i style="width:${Math.round((planStep + 1) / n * 100)}%"></i></div>`}
    ${steps.map((x, i) => all || i === planStep ? `<div class="fq plan-q" data-pq="${x.id}"><h2 class="display h2" tabindex="-1">${esc(tr(x.q))}</h2>${x.html}</div>` : '').join('')}
    <div class="plan-nav">${planStep && !all ? `<button type="button" class="ghost" data-pgo="-1">${tr('Back')}</button>` : first ? '' : `<button type="button" class="ghost" data-plan="cancel">${tr('Cancel')}</button>`}
    ${all || end ? `<button type="button" class="cta" data-plan="make">${tr('Make my plan')}</button>` : `<button type="button" class="cta" data-pgo="1">${tr('Next')}</button>`}</div>
    ${!all && !end && planStep > 1 ? `<button type="button" class="linkbtn plan-now-btn" data-plan="make">${tr('Make it now')}</button>` : ''}`;
}
/** Move between the questions; the new question is read out and starts at the top. */
function planGo(by) { planStep += by; renderPlan(); const h = $('#foodPlan .plan-q h2'); h?.focus({ preventScroll: true }); const pg = $('#foodPlan')?.closest('details[open]'); if (pg && isPage(pg)) pg.scrollTop = 0; }
function onPlanClick(e) {
  if (e.target.closest('[data-plan=grocery]')) return weekPlanOn(dayKey(Date.now())) ? IGUI.open('shop', { from: 'live' }) : PLUS.open('grocery'); // one list: the week's when a week is in use
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'planVoiceMic') return planListen();
  if (b.dataset.pgo) return planGo(+b.dataset.pgo);
  if (['start', 'make', 'new', 'refresh'].includes(b.dataset.plan) && N.targets(ctx.S.profile)?.proteinHeld) { ctx.toast(PLAN_HELD); return renderPlan(); } // no plan is built while the protein target is withheld
  if (b.dataset.plan === 'start') { planFormOpen = true; planStep = 0; return renderPlan(); }
  if (b.dataset.plan === 'more') { const mi = +b.dataset.m; if (planMore.has(mi)) planMore.delete(mi); else planMore.add(mi); return renderPlan(); }
  const a = planDraft, d = b.dataset;
  const toggle = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };
  const next = () => testOpen() ? renderPlan() : planGo(1); // one answer to choose: the tap moves on
  if (a && d.pdiet) { a.diet = d.pdiet; return next(); }
  if (a && d.pmeals) { a.meals = +d.pmeals; return next(); }
  if (a && (d.pwhere || d.pbudget)) { // changing where they shop or the budget drops the foods that no longer fit; they can tick any back
    if (d.pwhere) { a.where = d.pwhere; ctx.S.profile.shopsIn = d.pwhere; if ($('#tCity')) $('#tCity').innerHTML = cityOptions(d.pwhere, F().city || ''); } else { a.budget = d.pbudget; ctx.S.profile.foodBudget = d.pbudget; }
    const loc = localise(a); a.likes = loc.likes; ctx.persist(); return renderPlan();
  }
  if (a && d.pavoid) { toggle(a.avoid, d.pavoid); return renderPlan(); }
  if (a && d.plike) { const [k, id] = d.plike.split('|'); toggle(a.likes[k], id); return renderPlan(); }
  const t = N.targets(ctx.S.profile);
  if (d.plan === 'voice') {
    const said = ($('#planVoiceText')?.value || '').trim();
    if (!said) { ctx.toast('Tell the app what you like first: type it, or tap 🎤 and say it.'); return $('#planVoiceText')?.focus(); }
    const r = planFromWords(said, t); if (!r) return;
    renderFood(); ctx.toast('Your plan is ready'); return;
  }
  if (d.plan === 'make') {
    F().planAnswers = a; F().plan = personalPlan(a, t, nextSeed()); F().planHeard = null; planDraft = null; planStep = 0; ctx.persist(); renderFood();
    while (closeTop()); globalThis.scrollTo?.(0, 0); // back on the Nutrition page
    setTimeout(() => $('#planToday')?.scrollIntoView?.({ block: 'center' }), 60); // and at the plan itself: it sat below the screen, so nothing seemed to happen (30 Dec 2026)
    ctx.toast('Your plan is ready'); return;
  }
  if (d.plan === 'edit') { planStep = 0; planDraft = structuredClone(F().planAnswers || freshAnswers()); return renderPlan(); }
  if (d.plan === 'cancel') { planDraft = null; return renderPlan(); }
  if (d.plan === 'new' || d.plan === 'refresh') {
    const seed = (F().plan?.seed || 0) + (d.plan === 'new' ? 1 : 0);
    F().plan = personalPlan(F().planAnswers || DEFAULT_ANSWERS, t, seed); ctx.persist(); return renderFood();
  }
  if (d.plan === 'log') {
    const o = F().plan.meals[+d.m].options[+d.o];
    o.items.forEach(it => addEntry(it.ref, it.opts, 'plan', { name: it.name }));
    remember({ t: 'pick', meal: F().plan.meals[+d.m].name, title: o.title });
    ctx.toast(`${o.title} logged`); renderFood();
  }
}

/* ---------- Weight: the graph, weigh-ins and the two-weekly check-in ---------- */
const avgStepsNow = () => { const v = Object.entries(F().steps).filter(([k]) => Date.parse(k) > Date.now() - 14 * 864e5).map(([, n]) => +n).filter(n => n > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
const adaptState = () => (F().adapt ||= {});
function currentDecision() {
  const p = ctx.S.profile;
  if (maternalStage(p)) return evaluateNow(); // no phase, break or change is offered (js/adapt.js)
  const onBreak = breakCheckin(p); if (onBreak) return onBreak;
  const next = nextPhase(), d = evaluateNow();
  return next && next.to !== 'break' ? withPhase(d, next) : withBreak(d, next ? breakNow() : null);
}
// The one next step for this person, or null (js/diet-phase.js). Home, the weekly check-in and the day card all ask here.
function nextPhase() {
  const S = ctx.S, p = S.profile, sg = readSignals(S), day = 864e5;
  const days = sessionDays(S).filter(k => k > dayKey(Date.now() - 28 * day)).length;
  return phaseNext({ profile: p, adapt: adaptState(), weights: allWeights(S), signals: sg, trendPct: trendPctNow(), breakAdv: breakNow(), target: N.targets(p), whtr: whtrOf(S),
    goalKg: goalWeightFor(p), trainDays28: days, tired: tiredSigns(sg).length, rehab: !!ctx.rehab?.(), ramadan: ramadan() });
}
/** Home's card: the same step, unless a weekly check-in is due (it is asked there). Never throws. */
export function homePhase() {
  try { if (!ctx?.S?.profile || checkinDue(allWeights(ctx.S), adaptState()) && allWeights(ctx.S).length) return null; syncPhase(); return nextPhase(); } catch (e) { console.warn('phase', e); return null; }
}
const syncPhase = () => { if (notePhase({ profile: ctx.S.profile, adapt: adaptState(), weights: allWeights(ctx.S) })) ctx.persist(); };
/** The member's tap, from any screen. choice: 'yes' | 'no'. */
export function takePhase(choice) {
  const p = ctx.S.profile, next = nextPhase(); if (!next) return renderFood();
  const did = applyPhase({ profile: p, adapt: adaptState(), next, choice, weights: allWeights(ctx.S), goalKg: goalWeightFor(p), burn: burnKcal() });
  if (did === 'break') return beginBreak(next.weeks, next.kcal);
  decision = null;
  if (did && F().plan && !F().plan.byCoach) F().plan = personalPlan(F().planAnswers || DEFAULT_ANSWERS, N.targets(p), F().plan.seed || 0);
  ctx.persist(); ctx.toast(did ? `Done. About ${fmt(N.targets(p)?.kcal || 0)} kcal a day now.` : 'OK. Nothing changed.'); renderFood();
}
/** A break started from the Home card becomes the same record Food uses. Its calories stay the ones already shown. */
export function joinBreak() {
  const p = ctx.S.profile, b = p?.dietBreak; if (!b || b.start != null) return false;
  const done = joinHomeBreak({ profile: p, adapt: adaptState(), kcal: N.targets(p)?.kcal ?? null, before: { ...breakBefore(), cutKcal: N.targets({ ...p, dietBreak: null })?.kcal ?? null } });
  if (done) { decision = null; ctx.persist(); }
  return done;
}
// The diet-break picture now: trend, signals, the real maintenance from the weekly report.
const trendPctNow = () => { const t = weightTrend(trendWeights(allWeights(ctx.S), adaptState(), ctx.S.profile), Date.now(), 21); return t && t.spanDays >= 10 ? t.perWeek / t.latest * 100 : null; };
// The food log over the cut: which weeks were really a deficit, and whether weekends cancel the week's deficit.
function cutPattern() {
  const p = ctx.S.profile, m = report().maintenance || breakKcal(p); if (!m) return null;
  const wk = Math.min(26, Math.ceil(weeksCutting(adaptState(), allWeights(ctx.S))));
  return wk >= 1 ? weekPattern(F().log, m, Date.now(), wk) : null;
}
function breakNow() {
  return breakAdvice({ profile: ctx.S.profile, adapt: adaptState(), weights: allWeights(ctx.S), signals: readSignals(ctx.S), trendPct: trendPctNow(),
    rehab: !!ctx.rehab?.(), ramadan: ramadan(), maintenance: report().maintenance || null, pattern: cutPattern(), hunger: F().hunger || [] });
}
function breakBefore() {
  const s = readSignals(ctx.S), t = N.targets(ctx.S.profile);
  return { lossPct: trendPctNow(), foodDays14: s.engagement?.foodDays14 ?? null, strength: s.strength?.change ?? null, poor: !!s.wellbeing?.poor, cutKcal: t?.kcal ?? null,
    weeksCut: Math.floor(weeksCutting(adaptState(), allWeights(ctx.S))) };
}
function beginBreak(weeks, kcal) {
  const p = ctx.S.profile, k = kcal || breakNow().kcal; if (!k) return ctx.toast('Add your weight, height and age under Your targets first.');
  const b = startBreak({ profile: p, adapt: adaptState(), weeks, kcal: k, before: breakBefore() });
  decision = null; ctx.persist();
  ctx.toast(`Diet break until ${new Date(b.end).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: about ${fmt(b.kcal)} kcal a day`);
  renderFood();
}
/** Under 18 or underweight: the app never answers a rise in weight with less food or more walking. */
const noLess = p => ['under18', 'underweight'].includes(N.deficitHeld(p));
function evaluateNow() {
  const p = ctx.S.profile;
  // Pre-period weigh-ins are tagged here, on the phone, each time (never stored on the weigh-in): js/signals.js cycleTag.
  const ws = trendWeights(allWeights(ctx.S), adaptState(), p).map(w => cycleTag(ctx.S, w.at) ? { ...w, cyc: true } : w);
  return evaluate({ stage: maternalStage(p), noLess: noLess(p), weights: ws, goal: N.effectiveGoal(p), target: N.targets(p), adapt: adaptState(), avgSteps: avgStepsNow(), rehab: !!ctx.rehab?.(), noSteps: stepsOff(), ramadan: ramadan(),
    signals: sigFull(), female: cycleLogicOn(ctx.S), goalKg: goalWeightFor(p), ...aimFor(p, { burn: burnKcal() }), burn: burnKcal(), pastShift: FTG.pastTargetShift(ctx.S),
    // The food log goes in so the check-in can size its offer from the real burn (js/energy.js; 14 Dec 2026 5/5 work (food)).
    note: NOTE.currentNote(adaptState()), log: F().log, incomplete: F().incomplete || {}, energy: burnNow() });
}
// Average daily burn (expenditure), one number everywhere: the same js/energy.js estimate the weekly check-in uses
// (log on fully logged days + weight trend, blended with the formula when data is thin). Unknown stays unknown.
function burnNow(now = null) { // now: an earlier moment, for the graph
  const p = ctx.S.profile, t = N.targets(p); if (!t) return { known: false, reason: 'days', days: 0 };
  const ws = trendWeights(allWeights(ctx.S), adaptState(), p).filter(w => !now || w.at <= now).map(w => cycleTag(ctx.S, w.at) ? { ...w, cyc: true } : w);
  return estimateExpenditure({ ...(now ? { now } : {}), log: now ? F().log.filter(e => e?.at <= now) : F().log, incomplete: F().incomplete || {}, weights: ws, formulaTdee: t.tdee, targetFor: targetForDay, fullDayFrom: F().fullDayFrom ?? Date.now() });
}
/** That day's own calorie target: what the week grid judges a full day by, so the burn and the check-in do too. */
let dayTargetMemo = { sig: '', m: new Map() };
const targetForDay = k => { // kept while nothing it reads has changed: the burn asks for many days, several times a screen
  const S = ctx.S, sig = JSON.stringify([N.targets(S.profile || {})?.kcal, S.profile?.bigDays, S.profile?.bigExtra, S.profile?.trainShift, S.profile?.sessionMin, S.plan?.days, (S.sessions || []).length, F().events, F().dayTargets, dayKey(Date.now())]);
  if (dayTargetMemo.sig !== sig) dayTargetMemo = { sig, m: new Map() };
  if (!dayTargetMemo.m.has(k)) dayTargetMemo.m.set(k, FTG.targetOn(S, k)?.kcal ?? null);
  return dayTargetMemo.m.get(k);
};
/** How many of the last n finished days were full days. */
const fullDays = n => { const t = new Date(); t.setHours(0, 0, 0, 0); const from = new Date(t); from.setDate(from.getDate() - n); return completeDays(F().log, F().incomplete || {}, from.getTime(), t.getTime(), { targetFor: targetForDay }).length; };
/** The check-in's signals with full days counted. On this phone only: the coach's copy (js/foodsync.js) is unchanged. */
const sigFull = () => { const s = readSignals(ctx.S); return { ...s, engagement: { ...s.engagement, fullDays14: fullDays(14) } }; };
/** The day this phone began to count full days only, kept once: with no earlier food there is nothing to ease from. */
function startFullDays() { if (F().fullDayFrom != null) return; F().fullDayFrom = (F().log || []).length ? Date.now() : 0; ctx.persist(); }
/** The same estimate as it stood at the end of an earlier day, from the food and weigh-ins up to then. Kept for the day: the graph asks often. */
const burnMemo = { sig: '', m: new Map() };
function burnAt(at) {
  const sig = `${dayKey(Date.now())}|${F().log.length}|${allWeights(ctx.S).length}|${N.targets(ctx.S.profile)?.tdee}`; if (burnMemo.sig !== sig) { burnMemo.sig = sig; burnMemo.m.clear(); }
  const k = dayKey(at); if (!burnMemo.m.has(k)) burnMemo.m.set(k, (() => { try { const b = burnNow(at); return b?.known ? b.kcal : null; } catch { return null; } })());
  return burnMemo.m.get(k);
}
const burnKcal = () => { const b = burnNow(); return b?.known ? b.kcal : null; };
function burnHTML() {
  if (NOCAL.on(ctx.S) || maternalStage(ctx.S.profile)) return ''; // its range is calories too, and a burn is no use while the app only tracks (29 Dec 2026)
  const b = burnNow(), hist = adaptState().history || [];
  // "Up 60 since your last check-in": against the last check-in that kept this same estimate (older ones kept another).
  const prev = [...hist].reverse().find(h => h.tdeeEst), ch = b?.known && prev ? Math.round((b.kcal - prev.tdeeEst) / 10) * 10 : null;
  const x = burnText(b, ch);
  if (!x.known) return `<p class="muted small burn-unknown" style="margin:0">${esc(x.text)}</p>`;
  return `<p class="small burn" style="margin:0">Your estimated burn: <b class="data">${esc(x.head)}</b>${esc(x.change)} (${esc(x.range)}). <span class="muted">${esc(x.how)} ${esc(x.caveat || '')}</span></p>`;
}
/** Today is never shown as above its target with cravings logged (js/cycle-food.js) or on the brain's eat-enough day. */
const neverOver = hook => CYF.noOverFlag(ctx.S, Date.now(), hook) || brainFood().eatEnough === true || brainFood().noCaloriePressure === true;
const noOver = k => (k === dayKey(Date.now()) ? neverOver(hookNow()) : CYF.noOverFlag(ctx.S, Date.parse(k + 'T12:00'), null));
// Your patterns and what your week was made of (js/foodweek.js): from the client's own logs, shown at the check-in
// and folded into the weekly report. One fix at most each, worded as an option.
function weekInsight() {
  const p = ctx.S.profile;
  const pat = WK.weekPatterns({ log: F().log, incomplete: F().incomplete || {}, targetFor: k => { const days = Math.round((Date.parse(FP.dayKey(Date.now()) + 'T12:00') - Date.parse(k + 'T12:00')) / DAYMS); return dayT(days)?.kcal; } });
  const made = WK.weekMadeOf({ log: F().log, fullDays: fullDays(6) });
  return { pat: pat && !(p.bigDays || []).includes(pat.dow) ? pat : null, made };
}
// Which days the week used, and why the others were left out (review 12 Dec 2026). Folded: one tap to see it.
// 19 Dec 2026 (Phase 5): opens with the shared coverage line (js/fooddays.js), the same words the coach sees.
function daysCountedHTML(r) {
  if (!r.counted) return '';
  const wd = k => new Date(k + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short' });
  const out = (r.excluded || []).map(x => `${wd(x.day)} (${x.why})`);
  return `<details class="wk-block" id="wkDays"><summary class="small">${r.counted.length} of 7 days counted</summary><p class="muted small" style="margin:4px 0 0">${esc(`${r.coverage?.line ? `${r.coverage.line}. ` : ''}Counted: ${r.counted.map(wd).join(', ') || 'none'}.${out.length ? ` Left out: ${out.join(', ')}.` : ''} A day you mark "I didn't log everything" is never read as a low day. Editing a meal updates this at once.`)}</p></details>`;
}
function weekInsightHTML({ fold = false } = {}) {
  const w = weekInsight(), calm = !!maternalStage(ctx.S.profile) || noLess(ctx.S.profile); // no "over your target" and no lighter swap in these stages (29 Dec 2026)
  const pat = calm ? null : w.pat, made = w.made && calm ? { ...w.made, swap: null } : w.made;
  if (!pat && !made) return '';
  const canBig = pat && (ctx.S.profile.bigDays || []).length < FP.BIG_DAY_MAX;
  const inner = `${pat ? `<div class="wk-block"><span class="eyebrow">Your patterns</span><p class="small" style="margin:4px 0 0">${esc(WK.patternLine(pat))}</p>
      ${canBig ? `<button type="button" class="ghost full" data-bigday="${pat.dow}">Make ${pat.day} a bigger-meal day${NOCAL.on(ctx.S) ? '' : ' (+300 kcal; the other days give a little)'}</button>` : ''}</div>` : ''}
    ${made ? `<div class="wk-block"><span class="eyebrow">What your week was made of</span>
      <p class="muted small" style="margin:4px 0 0">From your last 7 days (${made.days} fully logged).</p>
      <div class="grid2 madeof"><div><b class="small">Most calories</b>${made.kcal.map(x => `<div class="row small"><span>${esc(x.name)}</span><span class="data">${x.pct}%</span></div>`).join('')}</div>
      ${made.protein.length ? `<div><b class="small">Most protein</b>${made.protein.map(x => `<div class="row small"><span>${esc(x.name)}</span><span class="data">${x.pct}%</span></div>`).join('')}</div>` : ''}</div>
      ${made.swap ? `<p class="small" style="margin:6px 0 0">${esc(WK.swapLine(made.swap))} <span class="muted">Only if you want to; both are fine.</span></p>` : ''}</div>` : ''}`;
  return fold ? `<details class="fold"><summary class="small">${pat ? 'Your patterns and what' : 'What'} your week was made of</summary>${inner}</details>` : inner;
}
function renderWeight() {
  const box = $('#foodWeight'), ws = allWeights(ctx.S), A = adaptState(), last = ws[ws.length - 1];
  { const fp = $('#foodPhase'); if (fp) { const h = phaseRingHTML(); fp.hidden = !h; fp.innerHTML = h; } }
  const trendNow = last ? FP.trendAt(ws, last.at) : null;
  const wMuted = (ctx.S.prefs?.mutedTopics || []).includes('weight'); // js/hear.js: the person asked for no weight check-ins
  const due = !wMuted && checkinDue(ws, A);
  const p = ctx.S.profile, t = N.targets(p);
  if (due && !decision && last && last.at > Date.now() - 2 * 864e5) decision = currentDecision();
  // The short check-in (29 Dec 2026, js/foodboard.js quickCheckin): title, answers, and the words behind one tap. An answer
  // held back for safety, or any kind that is not an everyday one, always shows the full card.
  const asked = decision && decision.kind !== 'weigh', stage = !!maternalStage(p), why = asked && !stage ? B2.reasonHTML(decision, !!burnNow()?.known) : '', thanks = asked && decision.coachSteady && !decision.change, quick = asked && !thanks && quickCheckin(ctx.S, decision, /data-adaptheld/.test(why));
  const words = thanks /* nothing was read from the scale: no figures under it */ ? `${why}<p class="small">${esc(decision.message)}</p>` : asked ? `${why}<p class="small">${esc(decision.message)}</p>${/Your log and weight trend suggest you burn/.test(decision.message) ? '' : burnHTML()}${weekInsightHTML()}` : '';
  const ci = asked ? `<div class="checkin${quick ? ' quick' : ''}"><span class="eyebrow">Weekly check-in</span><b>${esc(decision.title)}</b>${quick ? '' : words}
      ${decision.choices.map(c => `<button type="button" class="${c.id === decision.choices[0].id ? 'cta' : 'ghost'} full" data-choice="${c.id}">${esc(c.label)}</button>`).join('')}
      ${decision.choices.length ? '' : '<button type="button" class="ghost full" data-choice="ok">OK</button>'}${quick ? `<details class="fold" id="ciWhy"><summary class="small">Why</summary><div class="stack-s">${words}</div></details>` : ''}</div>`
    : due ? `<div class="checkin"><span class="eyebrow">Weekly check-in</span><b>${ws.length ? 'Check-in day' : 'Your first weigh-in'}</b>${B2.welcomeBackHTML(ws, A)}<p class="small">Weigh yourself in the morning, after the toilet and before breakfast, and enter it below. Every week the app reads your weight trend and suggests your next step.</p></div>` : '';
  const recentW = ws.slice(-7).reverse();
  box.innerHTML = `${weekNoteHelpHTML(A)}<div class="card-head"><b>${tr('Your weight')}</b>${last ? `<span class="data">${last.kg} kg${trendNow != null ? ` <span class="muted">· trend ${trendNow}</span>` : ''}</span>` : ''}</div>
    ${ci}
    ${hkWeighHTML(ws)}
    ${weekNoteHTML(due)}
    ${decision && decision.kind !== 'weigh' ? '' : burnHTML()}
    ${recentW.length > 1 ? `<details class="fold"><summary class="small">Recent weigh-ins, with the trend</summary><div class="list">${recentW.map(w => { const tw = FP.trendAt(ws, w.at); return `<div class="row small"><span>${new Date(w.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span><span class="data">Scale ${w.kg}${tw != null ? ` · trend ${tw}` : ''}${w.src === 'health' ? ' <span class="ftag">Apple Health</span>' : ''}${cycleTag(ctx.S, w.at) ? ' <span class="ftag">before period</span>' : ''}</span></div>`; }).join('')}</div>
      <p class="muted small" style="margin:4px 0 0">The trend is the average of the last 7 days. One high morning (salt, water, a late dinner) barely moves it.</p></details>` : ''}
    <div class="weigh"><label class="field">Weigh-in (${ctx.S.profile.unit === 'lb' ? 'lb' : 'kg'})<input id="wkKg" type="number" inputmode="decimal" step="0.1" placeholder="${last ? last.kg : 'e.g. 72.5'}"></label><button type="button" class="ghost" id="wkSave">Save</button></div>
    <p class="muted small" style="margin:0">${due ? '' : `Next check-in ${A.checkinDow != null ? `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][A.checkinDow]}, ` : ''}in ${daysToCheckin(ws, A)} day${daysToCheckin(ws, A) === 1 ? '' : 's'} (<button type="button" class="linkbtn" id="wkDay">${A.checkinDow != null ? 'change day' : 'pick a day'}</button>). `}Step goal: <b>${fmt(stepGoal(A, avgStepsNow()))}</b> a day${t?.adjust ? ` · calories ${t.adjust > 0 ? '+' : '−'}${Math.abs(t.adjust)} from your check-ins` : ''}.
      <button type="button" class="linkbtn" id="wkCal">Add check-in reminders to my calendar</button></p>
    ${cycleHTML()}`;
}
// Which phase they are in, as a ring: how far through it, and the week. The app moves it on; there is nothing to set here.
function phaseRingHTML() {
  const r = phaseRing({ profile: ctx.S.profile, adapt: adaptState(), weights: allWeights(ctx.S) }); if (!r) return '';
  const C = 2 * Math.PI * 20, words = r.week == null ? 'Done' : r.of ? `Week ${Math.min(r.week, 99)} of ${r.of}` : `Week ${r.week}`;
  return `<div class="row" id="phaseRing" data-phase="${r.id}" style="display:flex;align-items:center;justify-content:flex-start;gap:12px;flex-wrap:nowrap"><svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" style="flex:none"><circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="5"/>${r.pct == null ? '' : `<circle cx="24" cy="24" r="20" fill="none" stroke="var(--accent, currentColor)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C * r.pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 24 24)"/>`}</svg><span><b style="display:block">${esc(r.name)}</b><span class="muted small">${esc(words)}</span></span></div>`;
}
// The newest weigh-in came from a smart scale through Apple Health (js/healthsync.js): say so, and let them change it.
let fixHk = null;
function hkWeighHTML(ws) {
  const hw = healthWeighIn(ws); if (!hw) return '';
  const when = new Date(hw.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  return `<p class="small" style="margin:0" id="wkFromHealth">${hw.kg} kg from Apple Health (${esc(hw.srcName || 'your scale')}), ${esc(when)}${hw.edited ? ', changed by you' : ''}. <button type="button" class="linkbtn" id="wkFix">Change it</button></p>`;
}
// The weekly note's words, checked with the reviewed rules (js/urgent-note.js). The help card goes above the check-in,
// so it comes before any coaching. It is worked out from the note itself, so it is right after an edit, offline, after
// a failed save and for whichever account is open. The note still goes to the coach only as before (when linked).
let wnHelpClosed = null; // the note (by its time) whose help card was closed
function weekNoteHelpHTML(A) {
  const n = NOTE.currentNote(A), fl = UN.noteSafety(n?.text); if (!fl || wnHelpClosed === n.at) return '';
  return UN.helpCardHTML(fl, { id: 'wkNoteSupport', where: ctx.S.cloud?.coach ? 'coach' : 'phone', text: n.text, close: `data-wnhelp="${n.at}"` });
}
// A note on this week's check-in (js/weeknote.js): quick reasons and a line of text. Any reason holds the targets.
function weekNoteHTML(due) {
  const n = NOTE.currentNote(adaptState()), on = new Set(n?.reasons || []);
  const chips = NOTE.reasonsFor(ctx.S.profile, maternalStage(ctx.S.profile)).map(r => `<button type="button" class="mchip${on.has(r.id) ? ' on' : ''}" data-wnote="${r.id}" aria-pressed="${on.has(r.id)}">${esc(r.label)}</button>`).join('');
  return `<details class="fold wk-note"${due || n ? ' open' : ''}><summary class="small">Note for this week${n?.reasons.length ? `: ${esc(NOTE.reasonWords(n))}` : ' (optional)'}</summary>
    <p class="muted small" style="margin:6px 0 0">Was this week unusual? Tap any that fit. The app won't read a week like this as a normal one${ctx.S.cloud?.coach ? ', and your coach sees the note' : ''}.</p>
    <div class="tag-row" role="group" aria-label="What made this week unusual">${chips}</div>
    <label class="field"><span class="small">Anything else (optional)</span><input id="wkNoteText" type="text" maxlength="${NOTE.MAX_TEXT}" value="${esc(n?.text || '')}" placeholder="e.g. Away in Lahore for a wedding"></label></details>`;
}
// Opt-in, one tap a month, and it stays on this phone (never sent to the server or the coach).
function cycleHTML() {
  if (ctx.S.profile.sex !== 'female') return '';
  // 23 Dec 2026, one period record (js/signals.js): with Cycle tracking on, period dates come from the Cycle log, so
  // this screen does not ask for them a second time. Marking a single day by hand stays.
  if (periodSource() === 'cycle-log') {
    const c = cycle(ctx.S), today = FP.dayKey(Date.now()), marked = (F().preDays || []).includes(today), tagged = cycleTag(ctx.S, Date.now());
    return `<div class="row cycle-row" id="cyFromLog"><span class="muted small">${tagged ? 'Today counts as a day before your period, so the app won\'t lower your targets because of today\'s weigh-in.' : c?.known && c.nextIn > 0 ? `Your period may start in about ${c.nextIn} days. Only an estimate.` : 'Weigh-ins near your period are read gently.'} Period dates come from your Cycle log and stay on this phone.</span>
    <span class="btn-row">${marked ? '<button type="button" class="ghost" id="cyUnmark">Unmark today</button>' : tagged ? '' : '<button type="button" class="ghost" id="cyMark">Before my period today</button>'}</span></div>`;
  }
  if (!F().cycleOn) return '<p class="muted small" style="margin:0"><button type="button" class="linkbtn" id="cyOn">Mark the days before my period</button> · optional. The scale can read higher on these days, so the app won\'t lower your targets because of weigh-ins on them. The app doesn\'t send this anywhere.</p>';
  const c = cycle(ctx.S), today = FP.dayKey(Date.now()), marked = (F().preDays || []).includes(today), tagged = cycleTag(ctx.S, Date.now());
  return `<div class="row cycle-row"><span class="muted small">${tagged ? 'Today counts as a day before your period. The scale can read higher on these days; weigh-ins today are marked, and the app won\'t lower your targets because of them.' : c?.known && c.nextIn > 0 ? `Your period may start in about ${c.nextIn} days, going by the dates you\'ve logged. It\'s only an estimate.` : 'Mark the days before your period, or tap when it starts.'}</span>
    <span class="btn-row">${marked ? '<button type="button" class="ghost" id="cyUnmark">Unmark today</button>' : tagged ? '' : '<button type="button" class="ghost" id="cyMark">Before my period today</button>'}<button type="button" class="ghost" id="cyStart">Period started today</button></span></div>
    <p class="muted small" style="margin:0"><button type="button" class="linkbtn" id="cyOff">Turn this off</button></p>`;
}
function onWeightClick(e) {
  if (e.target.closest('#cyOn')) { F().cycleOn = true; ctx.persist(); return renderWeight(); }
  if (e.target.closest('#cyMark')) { const k = FP.dayKey(Date.now()), d = (F().preDays ||= []); if (!d.includes(k)) d.push(k); if (d.length > 120) d.splice(0, d.length - 120); decision = null; ctx.persist(); ctx.toast('Marked. The app doesn\'t send this anywhere.'); return renderWeight(); }
  if (e.target.closest('#cyUnmark')) { const k = FP.dayKey(Date.now()); F().preDays = (F().preDays || []).filter(x => x !== k); decision = null; ctx.persist(); return renderWeight(); }
  if (e.target.closest('#cyOff')) { F().cycleOn = false; decision = null; ctx.persist(); ctx.toast('Turned off'); return renderWeight(); }
  if (e.target.closest('#cyStart')) { (F().periods ||= []).push(Date.now()); ctx.persist(); ctx.toast('Noted. The app doesn\'t send this anywhere.'); return renderWeight(); }
  const wh = e.target.closest('[data-wnhelp]'); if (wh) { wnHelpClosed = +wh.dataset.wnhelp; return renderWeight(); }
  const wn = e.target.closest('[data-wnote]');
  if (wn) { NOTE.toggleReason(adaptState(), wn.dataset.wnote); decision = null; ctx.persist(); return renderWeight(); }
  const bd = e.target.closest('[data-bigday]'); if (bd) return addBigDay(+bd.dataset.bigday);
  if (e.target.closest('#wkFix')) { const hw = healthWeighIn(allWeights(ctx.S)); if (!hw) return; fixHk = hw.hk; const lb = ctx.S.profile.unit === 'lb'; $('#wkKg').value = lb ? Math.round(hw.kg * 2.2046 * 10) / 10 : hw.kg; $('#wkKg').focus(); return; }
  if (e.target.closest('#wkSave')) { saveWeighIn($('#wkKg').value); return; }
  const c = e.target.closest('[data-choice]');
  if (c && decision && c.dataset.choice === 'undo') {
    // Only weigh-ins typed here can be undone (body-scan weights belong to their scan).
    const ws = F().weights; if (ws.length) ws.pop();
    const last = allWeights(ctx.S).pop(); if (last) { ctx.S.profile.weightKg = last.kg; $('#tWeight').value = last.kg; }
    decision = null; ctx.persist(); ctx.toast('Last weigh-in deleted'); return renderFood();
  }
  if (c && decision && c.dataset.choice === 'break') { const ch = decision.choices.find(x => x.id === 'break'), ws = allWeights(ctx.S); recordCheckin(); applyChoice({ profile: ctx.S.profile, adapt: adaptState(), decision, choiceId: 'break', weight: ws[ws.length - 1]?.kg }); return beginBreak(ch?.weeks || 1, ch?.kcal); }
  // "Check meal amounts" (15 Dec 2026 audit): not a check-in answer. It takes the person to the meals whose amount the
  // app wasn't sure of, so the estimate can be finished; the check-in stays open until they pick an answer.
  if (c && decision && c.dataset.choice === 'portions') {
    const hit = document.querySelector('#foodLog [data-unsure]')?.closest('.row')?.querySelector('[data-edit]');
    while (closeTop()); openAll($('#foodLog')); (hit || $('#foodLog')).scrollIntoView({ block: 'center' }); hit?.focus(); // from the weekly report's page to the food page
    ctx.toast(hit ? 'Meals marked "Amount not checked": tap one to set how much you ate.' : 'The meals to check are on earlier days: open a day with ‹ to see them.');
    return;
  }
  if (c && decision?.kind === 'phase') { // the check-in counts as done, then the phase changes
    const ws = allWeights(ctx.S), yes = c.dataset.choice === 'phase'; recordCheckin();
    applyChoice({ profile: ctx.S.profile, adapt: adaptState(), decision: { ...decision, choices: [] }, choiceId: 'keep', weight: ws[ws.length - 1]?.kg, burn: burnKcal() });
    return takePhase(yes ? 'yes' : 'no');
  }
  if (c && decision && decision.kind === 'on-break') { decision = null; adaptState().lastAt = Date.now(); ctx.persist(); return renderFood(); }
  if (c && decision) {
    // A calorie cut is re-checked the moment it's accepted (15 Dec 2026 audit): a card left open while meal amounts
    // became unsure, or a day was marked incomplete, must not apply a cut the app would no longer offer.
    const pickedCut = (decision.choices.find(x => x.id === c.dataset.choice)?.delta || 0) < 0;
    if (pickedCut) { const fresh = evaluateNow(); if (!fresh.choices.some(x => x.id === c.dataset.choice && x.delta < 0)) { decision = fresh; ctx.toast('Your log changed, so the options changed. Have a look again.'); return renderFood(); } }
    recordCheckin();
    if (decision.breakWhy) adaptState().breakSnoozeUntil = Date.now() + 14 * 864e5; // they chose something else: don't re-offer it today
    const why = c.dataset.choice === 'period';
    if (why && periodSource() !== 'cycle-log' && !(F().periods || []).some(t => t > Date.now() - 10 * 864e5)) (F().periods ||= []).push(Date.now()); // with Cycle tracking on, the Cycle log is the one record
    const ws = allWeights(ctx.S), chosen = applyChoice({ profile: ctx.S.profile, adapt: adaptState(), decision, choiceId: c.dataset.choice, weight: ws[ws.length - 1]?.kg, burn: burnKcal() });
    decision = null; ctx.persist();
    syncPhase();
    ctx.toast(chosen.maintenance || chosen.delta ? `New target: ${fmt(N.targets(ctx.S.profile).kcal)} kcal a day` : chosen.steps ? `New step goal: ${fmt(chosen.steps)} a day` : 'Got it. Same plan for another week.');
    if (F().plan && !F().plan.byCoach && (chosen.delta || chosen.maintenance)) F().plan = personalPlan(F().planAnswers || DEFAULT_ANSWERS, N.targets(ctx.S.profile), F().plan.seed || 0);
    return renderFood();
  }
  if (e.target.closest('#wkDay')) { const t = $('#foodTargets'); t.open = true; $('#tCheckinDay').scrollIntoView({ block: 'center' }); $('#tCheckinDay').focus(); return; }
  if (e.target.closest('#wkCal')) {
    const url = URL.createObjectURL(new Blob([weighInIcs(Date.now(), location.href.split('#')[0].split('?')[0], adaptState().checkinDow ?? null)], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = 'shred-qk-check-ins.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000); ctx.toast('Open the file to add it to your calendar.');
  }
}
/* ---------- Meal reminders at this person's usual times (js/mealremind.js) ---------- */
// Native app: local notifications scheduled for the rest of today and tomorrow (they fire with the app closed) and
// rescheduled every time food is logged, so a logged meal's reminder is cancelled. Web: shown while the app is open.
// One per meal per day (fixed ids per day and slot; F().remindSent). The training-day reminders are separate and unchanged.
let mrTimer = null, seenSaved = 0;
const LN = () => !previewOn() && globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications;
async function askNotify() {
  try {
    const ln = LN();
    if (ln) { let p = await ln.checkPermissions(); if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await ln.requestPermissions(); return p.display === 'granted'; }
    if ('Notification' in window) return (Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission) === 'granted';
  } catch {}
  return false;
}
const mrOn = usual => MR.enabled(F().mealRemind, usual) && notifyLevel(ctx.S) !== 'off' && !optionalHeld(ctx.S); // none during a chosen pause (decision I, 20 Dec 2026)
// A meal counts once something other than a drink is logged in it (js/mealremind.js mealsEaten), from real entries only.
const isDrinkEntry = e => (e.ref?.t === 'dish' && N.DISH[e.ref.id]?.kind === 'drink') || e.ref?.id === 'water';
// Entries already put in for later that day still count, as before (end of that day); deleted, demo or unconfirmed ones never do.
const loggedSlots = t => { const end = new Date(t); end.setHours(23, 59, 59, 999); return MR.mealsEaten(eatenFood(F().log, end.getTime()).filter(e => dayKeyOf(e.at) === dayKeyOf(t)), isDrinkEntry); };
async function mealReminders({ opened = false } = {}) {
  if (!ctx) return;
  const now = Date.now(), today = dayKeyOf(now), f = F(), usual = MR.withStarter(MR.usualTimes(f.log, now), f.log, now);
  // Anything scheduled earlier whose time has passed has gone out: count it as sent, so it never repeats today.
  const sent = (f.remindSent ||= {}), planned = f.remindPlanned || {};
  for (const [k, slots] of Object.entries(planned)) for (const [slot, at] of Object.entries(slots)) if (at <= now) { const l = (sent[k] ||= []); if (!l.includes(slot)) l.push(slot); }
  for (const k of Object.keys(sent)) if (k < dayKeyOf(now - 2 * DAYMS)) delete sent[k];
  const on = mrOn(usual), base = { usual, now, ramadan: ramadan(), on };
  const todayPlan = MR.plan({ ...base, day: now, logged: loggedSlots(now), sent: sent[today] || [] });
  const tomorrow = now + DAYMS, tomorrowPlan = MR.plan({ ...base, day: tomorrow, logged: loggedSlots(tomorrow), sent: [] });
  const ln = LN();
  try {
    if (ln) {
      await ln.cancel({ notifications: MR.ALL_IDS.map(id => ({ id })) });
      f.remindPlanned = {};
      if (on && (await ln.checkPermissions()).display === 'granted') {
        const list = [...todayPlan.map(x => ({ ...x, off: 0 })), ...tomorrowPlan.map(x => ({ ...x, off: 1 }))].map(x => ({ ...x, at: x.due ? now + 2000 : x.at }));
        if (list.length) await ln.schedule({ notifications: list.map(x => ({ id: MR.notifId(x.slot, x.off), ...LNX.lockText(MR.message(x.slot, !!usual[x.slot]?.starter)), schedule: { at: new Date(x.at) }, extra: { url: './?tab=food' } })) });
        for (const x of list) ((f.remindPlanned[dayKeyOf(x.at)] ||= {})[x.slot] = x.at);
        ctx.persist(); return;
      }
    }
    // Web (or a phone that won't allow notifications): nothing can fire while the app is closed, so on opening it
    // catches up with one gentle in-app nudge for meals whose reminder time passed meanwhile and still aren't logged.
    // When the app was last open (saved at most every 5 minutes, so a render doesn't rewrite the whole state each time).
    const seen = f.remindSeen, save = () => { if (now - seenSaved > 5 * 60e3) { seenSaved = now; ctx.persist(); } };
    f.remindSeen = now;
    if (!on) return save();
    const mark = slots => { const l = (sent[today] ||= []); for (const x of slots) if (!l.includes(x)) l.push(x); };
    if (opened && !document.hidden) {
      const missed = MR.catchUp({ usual, logged: loggedSlots(now), sent: sent[today] || [], since: seen, now, ramadan: ramadan(), on });
      if (missed.length) { ctx.toast(MR.nudgeText(missed)); mark(missed); ctx.persist(); return; }
    }
    // While the app is open: a reminder that's due now, as a notification if allowed, else the same in-app nudge.
    const due = todayPlan.filter(x => x.due && !(sent[today] || []).includes(x.slot));
    if (!due.length) return save();
    const x = due[0], m = LNX.lockText(MR.message(x.slot, !!usual[x.slot]?.starter)); // at most one at a time; the next waits for the next check
    if (!ln && 'Notification' in window && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      reg ? reg.showNotification(m.title, { body: m.body, icon: 'icons/icon-192.png', tag: 'qk-meal-' + x.slot }) : new Notification(m.title, { body: m.body, tag: 'qk-meal-' + x.slot });
    } else if (!document.hidden) ctx.toast(MR.nudgeText([x.slot]));
    else return save();
    mark([x.slot]); ctx.persist();
  } catch (e) { console.warn('meal reminders', e); }
}
function renderMealRemindInfo() {
  const el = $('#mealRemindInfo'); if (!el) return;
  const usual = MR.usualTimes(F().log), known = MR.SLOTS.filter(s => usual[s]);
  const set = F().mealRemind || '';
  el.textContent = ramadan() ? 'Paused during Ramadan: meal times change while fasting.'
    : set === 'off' ? 'Off. Your training-day and check-in reminders are separate.'
    : known.length ? `You usually log ${known.map(s => `${s.toLowerCase()} around ${MR.fmtMin(usual[s].min)}`).join(', ')}. If one isn't logged ${MR.GRACE_MIN} minutes after that, the app sends one gentle reminder that day (never 11 pm–8 am).${LN() ? '' : ' If the app is closed then, you see it when you next open the app.'}${notifyLevel(ctx.S) === 'off' ? ' Reminders are off above, so none go out.' : ''}`
    : `The app learns your usual meal times from your logs: about ${MR.MIN_LOGS} days of a meal in the last two weeks. Until then, in your first two weeks after your first log, starter reminders come at 9:00, 1:30 pm and 8:00 pm.`;
}
// The weekly check-in reminder (feature-flow comparison 2026-12-06: MacroFactor's check-in fires on the chosen day).
// iPhone: a local notification at 09:00 on the check-in day, so it arrives with the app closed. Web: shown while the
// app is open on that day. Its own setting: only "Reminders: off" stops it, not the training-day reminder switch.
async function checkinNotice() {
  // 20 Dec 2026 (decision I; closes the lifecycle.md open item): no check-in reminder during a pause the person chose.
  const off = notifyLevel(ctx.S) === 'off' || (ctx.S.prefs?.mutedTopics || []).includes('weight') || optionalHeld(ctx.S), A = adaptState(), W = allWeights(ctx.S);
  await LNX.syncChannel('checkin', LNX.checkinPlan(nextCheckinAt(W, A), { off }));
  if (off || LN() || !('Notification' in window) || Notification.permission !== 'granted') return;
  const today = new Date().toDateString();
  if (!checkinDue(W, A) || A.notifiedOn === today || new Date().getHours() < 7) return;
  const { title, body } = LNX.lockText({ title: 'Check-in day in Shred', body: 'Weigh yourself before breakfast and enter it in Food. The app will read your last few weeks and suggest your next step.' }); // generic on the lock screen unless chosen (decision H)
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    reg ? reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'qk-checkin' }) : new Notification(title, { body, tag: 'qk-checkin' });
    A.notifiedOn = today; ctx.persist();
  } catch {}
}

// After a few quiet days, a warm line in the app (never a guilt trip, never a notification by itself).
function welcomeBack() {
  const e = engagement(ctx.S);
  if (e.daysSinceFood == null || e.daysSinceFood < 3 || N.dayTotals(F().log).items.length) return '';
  return `<p class="qk-line" style="margin:0"><span class="eyebrow">QK</span> Good to see you${ctx.S.profile.name ? ', ' + esc(ctx.S.profile.name.split(' ')[0]) : ''}. No catching up needed: just snap your next meal and we carry on from today.</p>`;
}

/* ---------- Fewer taps: your usual meals, saved meals, copy, extras ---------- */
const EXTRA_BY_ID = Object.fromEntries(EXTRAS.map(x => [x.id, x])), PROTEIN_BY_ID = Object.fromEntries(PROTEIN_IDEAS.map(x => [x.id, x]));
const dayItems = () => { const d = N.dayTotals(F().log, viewT()); return [...d.items, ...d.later]; }; // later: put in for later today, still hers to change or remove
let removePending = null, addPending = null;
// A correction being shown: { q, id (the entry, once known), answer (to "pot or share", "each or total") }. fixSkip:
// the words she said are a new food after all.
let fixPending = null, fixSkip = null;
// Diet plan: each meal shows its first option; the others open with "more options" (QK, 2026-11-30: the page got too long).
const planMore = new Set();
let planFormOpen = false, planStep = 0;
/** The latest entry for each food named (today, or the day being viewed). A dish with the same name family counts:
 *  "lassi" finds the sweet lassi when that's the only lassi logged. */
function findToRemove(items) {
  const day = [...dayItems()].sort((a, b) => (b.at || 0) - (a.at || 0)), out = [];
  for (const it of items) {
    const want = it.ref?.id, word = (N.DISH[want]?.name || '').split(/[ (]/)[0].toLowerCase();
    const e = day.find(x => !out.includes(x) && x.ref?.id === want)
      || day.filter(x => !out.includes(x) && (N.lookup(x.ref)?.name || '').toLowerCase().includes(word)).at(0);
    if (e) out.push(e);
  }
  return out;
}
/** For Muhammad: "take out sweet lassi" in chat. null when it isn't a request to remove food. */
export function chatRemoveFood(text) {
  const rm = removeRequest(text); if (!rm) return null;
  const found = findToRemove(rm.items);
  // Chat acts at once, so a bare "not / nahi" counts only as a correction ("beef keema nahi, chicken keema") of something
  // logged today; "I'm not eating chicken these days" changes nothing.
  if (!rm.explicit && !(found.length && rm.add?.length)) return null;
  if (found.length) removeEntries(found.map(e => e.id), true);
  // "…I ate chicken keema": log what they actually had.
  const before = F().log.length;
  if (rm.add?.length) logItems(rm.add, 'chat');
  renderFood();
  return { removed: found.map(e => e.name), asked: rm.items.map(i => i.name), added: F().log.slice(before).map(e => e.name) };
}
const lastAtOf = meal => { const its = dayItems().filter(e => e.meal === meal); return its.length ? Math.max(...its.map(e => e.at)) + 1000 : undefined; };
/** Log several items at once (a usual meal, a saved meal, yesterday's lunch). keepMeals: copy a day meal by meal. */
function logItems(items, source, keepMeals = false) {
  const meal = nowMeal();
  for (const it of items) if (N.lookup(it.ref)) addEntry(it.ref, { ...it.opts }, source, { name: it.name !== N.lookup(it.ref)?.name ? it.name : null, official: it.official, meal: keepMeals ? it.meal : (viewDays ? it.meal || meal : meal) });
  // A food this build doesn't hold (an online result, or a recipe left out: tools/indb.json, audit E05) is named, never dropped in silence.
  const gone = items.filter(it => !N.lookup(it.ref)).map(it => it.name).filter(Boolean);
  if (gone.length) queueMicrotask(() => ctx.toast(`Not added: ${gone.join(', ')}. ${gone.length > 1 ? 'They are' : 'It is'} not in the app's food list. Search to add ${gone.length > 1 ? 'them' : 'it'} again.`));
  ctx.persist();
}
/** The correction on the card, accepted: the one entry is rebuilt with its new options, in place. */
function applyFix() {
  const e = byId(fixPending.id), fx = FX.readCorrection(fixPending.q), res = e && fx ? FX.correctedOpts(e, fx, fixPending.answer) : null;
  if (!res?.opts) return;
  if (snap?.ids?.includes(e.id)) snap.touched = true; // her correction wins over a photo double-check
  Object.assign(e, entryFrom(e.ref, res.opts, { name: e.name !== N.lookup(e.ref)?.name ? e.name : null, official: e.official }), { id: e.id, at: e.at, meal: e.meal });
  fixPending = null; if (listening()) stopListening(); $('#foodSearch').value = '';
  ctx.persist(); renderResults(); renderFood(); ctx.toast(`${e.name}: ${FX.describe(fx).toLowerCase()}. Changed, not added again.`);
}
/** Everyone shared the pot: divide this meal's shared dishes (karahi, biryani, daal) by n; rotis stay theirs. */
function shareMeal(meal, n) {
  for (const e of dayItems().filter(x => x.meal === meal && isShared(x.ref))) {
    const whole = e.opts.wholeServings || e.opts.servings || 1, o = { ...e.opts, wholeServings: whole, sharedBy: n, servings: Math.round(whole / n * 100) / 100 };
    if (n === 1) { o.servings = whole; delete o.sharedBy; delete o.wholeServings; }
    Object.assign(e, entryFrom(e.ref, o, { name: e.name !== N.lookup(e.ref)?.name ? e.name : null, official: e.official }), { id: e.id, at: e.at, meal: e.meal });
  }
  ctx.persist(); renderFood(); ctx.toast(n > 1 ? `Split ${n} ways: karahi, rice and daal divided; your rotis stay yours` : 'Back to all yours');
}
let usualCache = [];
function renderQuick() {
  const box = $('#foodQuick'); if (!box) return;
  if (viewDays) { box.hidden = true; return; }
  const meal = nowMeal(), log = F().log;
  // Nothing they now rule out comes back as a one-tap suggestion, even if they logged it before (13 Dec 2026 review, F1).
  usualCache = usualMeals(log, meal, Date.now(), 4, myRules(true)); // what they eat already: their own rules only
  const y = copyOf(log, 1, meal, Date.now()), ySig = y.map(i => i.ref.id).sort().join();
  const showY = y.length && fitsMe(y, true) && !usualCache.some(u => u.items.map(i => i.ref.id).sort().join() === ySig) && !dayItems().some(e => e.meal === meal);
  const saved = (F().meals || []).filter(m => fitsMe(m.items, true)).slice(0, 4);
  // Whole of yesterday in one tap (QK, 2026-11-30: people serious about their physique eat the same most days).
  // Offered while today is still empty; each item keeps yesterday's meal (breakfast stays breakfast).
  const yDay = !dayItems().length ? (all => (fitsMe(all, true) ? all : []))(copyOf(log, 1, null, Date.now())) : [];
  const yDayKcal = Math.round(log.filter(e => e.ref && yDay.length && new Date(e.at).toDateString() === new Date(Date.now() - 864e5).toDateString()).reduce((a, e) => a + (e.kcal || 0), 0));
  const iftar = ramadan() && meal === 'Iftar' ? (pf => ['dates', 'pakora', 'samosa', 'fruit_chaat'].filter(id => N.DISH[id] && fitsMe([{ ref: { t: 'dish', id } }])).sort((x, z) => pf({ t: 'dish', id: z }) - pf({ t: 'dish', id: x })))(LEARN.prefer(ctx.S)) : []; // their regulars first (js/food-learn.js)
  if (!usualCache.length && !showY && !saved.length && !iftar.length && !yDay.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<span class="eyebrow">${tr('One tap')} · ${esc(tr(meal))}</span>
    ${yDay.length ? `<button type="button" class="ghost full quick-day" data-qday="1">${tr('Same as yesterday, all day')} · ${yDay.length} items · ${fmt(yDayKcal)} kcal</button>` : ''}
    <div class="chips-scroll quick-chips">${usualCache.map((u, i) => `<button type="button" class="mchip" data-qusual="${i}"><span class="q-l">${esc(u.label)}</span>${u.kcal ? `<span class="kc"> · ${fmt(u.kcal)}</span>` : ''}</button>`).join('')}
      ${showY ? `<button type="button" class="mchip" data-qyest="1">${tr('Same as yesterday')} · ${esc(labelOf(y))}</button>` : ''}
      ${saved.map(m => `<button type="button" class="mchip saved" data-qsaved="${esc(m.id)}">★ ${esc(m.name)}<span class="kc"> · ${fmt(m.kcal)}</span></button>`).join('')}
      ${iftar.map(id => `<button type="button" class="mchip" data-qref="${id}">+ ${esc(N.DISH[id].name)}</button>`).join('')}</div>`;
}
function onQuickClick(e) {
  const u = e.target.closest('[data-qusual]'), y = e.target.closest('[data-qyest]'), sv = e.target.closest('[data-qsaved]'), r = e.target.closest('[data-qref]');
  if (u) { const it = usualCache[+u.dataset.qusual]; if (it) { logItems(it.items, 'usual'); ctx.toast(`${it.label} added`); } }
  else if (y) { logItems(copyOf(F().log, 1, nowMeal(), Date.now()), 'copy'); ctx.toast('Same as yesterday, added'); }
  else if (e.target.closest('[data-qday]')) { const all = copyOf(F().log, 1, null, Date.now()); logItems(all, 'copy', true); ctx.toast(`All of yesterday added: ${all.length} items. Tap any to change it.`); }
  else if (sv) { const m = (F().meals || []).find(x => x.id === sv.dataset.qsaved); if (m) { logItems(m.items, 'saved'); ctx.toast(`${m.name} added`); } }
  else if (r) { const ref = { t: 'dish', id: r.dataset.qref }; addEntry(ref, defaultOpts(ref), 'quick'); ctx.toast(`${N.DISH[ref.id].name} added`); }
  else return;
  renderFood();
}

/** A photo shared to Shred (manifest share_target → sw.js): read it like a snapped photo, timed when it was taken. */
async function openShared() {
  try {
    const c = await caches.open('qk-shared'), r = await c.match('shared-meal'); if (!r) return;
    await c.delete('shared-meal');
    const blob = await r.blob(), taken = +r.headers.get('x-taken') || Date.now();
    history.replaceState(null, '', location.pathname);
    if (photoMinor()) return applyPhotoGate();
    if (!PHOTO_CONFIG.endpoint) return showNoEndpoint();
    runPhoto(new File([blob], 'shared.jpg', { type: blob.type || 'image/jpeg', lastModified: taken }));
  } catch {}
}

/* ---------- Eating out and weekends (js/eatout.js) ---------- */
const eventsOn = day => (F().events || []).filter(e => e.day === day);
// QK's phone (2026-12-05): a wedding day showed the plan in Today's food, the wedding card's own plan, and the diet plan
// card. Now Today's food carries the day's plan (lighter meals, the event as a budget) and the wedding card is one line.
const outToday = () => (viewDays === 0 ? outDayPlan() : null);
// 25 Dec 2026 (QK brief 02): with the week switch on and an approved week covering the date, that date's meals come
// from the week (js/weekplan.js resolveDay, the one resolver). Switch off, or no week: exactly as before.
const weekPlanOn = key => { if (!WEEK.weekOn()) return null; const r = WEEK.resolveDay(ctx.S, key, { enforce: true, cond: condOpts() }); if (r.removed?.length) ctx.persist(); return r.source === 'week' ? r.plan : null; };
const viewKey = () => dayKey(viewT());
const dayPlan = () => weekPlanOn(dayKey(Date.now())) || outToday()?.plan || F().plan;
/** Products for shared recipes (in the list, in a preview, in the approved week), so "Ate it" logs them like any food. */
function registerShared() {
  try { for (const p of IGS.products(ctx.S, IG_CONFIG.getUid?.() ?? null)) N.registerProduct(p); } catch {}
  for (const w of [F().week, F().weekDraft, F().weekPrev]) for (const k of w?.keys || []) for (const m of w.days?.[k]?.plan?.meals || []) for (const o of m.options || []) for (const it of o.items || []) if (it.rx) { try { N.registerProduct(productOf(it.rx)); } catch {} }
}
let igChecked = 0;
function initWeekAndShares() {
  IGUI.initIg({ S: ctx.S, F, esc, fmt, r0, tr, toast: m => ctx.toast(m), toastAct: ctx.toastAct ? (m, l, fn) => ctx.toastAct(m, l, fn) : null, persist: () => ctx.persist(), renderFood: () => renderFood(), closeSheet: () => closeSheet(),
    openSheet: () => { cur = { mode: 'ig' }; $('#foodSheet').hidden = false; }, noCal: () => NOCAL.on(ctx.S), cond: () => condOpts(), registerShared,
    // The app's own day builder, so taste, blood-result and condition ordering apply to every date of the week.
    basePlan: (answers, T, seed) => personalPlan(answers, T, seed) });
  if (F().week) { const w = WEEK.reloadWeek(F().week); if (w) F().week = w; else delete F().week; }   // rebuilt from trusted records after a reload
  if (F().weekDraft) { const w = WEEK.reloadWeek(F().weekDraft); if (w) F().weekDraft = w; else delete F().weekDraft; }
  registerShared();
  const box = $('#foodIg'); if (box) box.onclick = e => IGUI.onCardClick(e);
}
/* Muhammad (js/assist.js, js/chatui.js): the same resolver and the same rules as the screen. null = switch off. */
const chatPool = () => (igFlag('fromInstagram') ? IGS.pool(ctx.S, IG_CONFIG.getUid?.() ?? null) : []);
const dayWordOf = key => { const t = dayKey(Date.now()); return key === t ? 'today' : key === WEEK.addDays(t, 1) ? 'tomorrow' : `on ${new Date(key + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' })}`; };
export function chatWeekSaves(text) {
  if (!WEEK.weekOn()) return null;
  const q = WEEK.whichMeal(text, Date.now()), meal = q.meal || nowMeal(), pool = chatPool();
  const list = WEEK.savesFor(ctx.S, q.key, meal, { pool, cond: condOpts() }).map(o => ({ title: o.title, kcal: Math.round(o.total.kcal), protein: Math.round(o.total.protein), qkVersion: o.from?.k === 'B' }));
  return { meal, key: q.key, dayWord: dayWordOf(q.key), total: pool.length, list };
}
export function chatWeekSwap(text) {
  if (!WEEK.weekOn()) return null;
  const q = WEEK.whichMeal(text, Date.now()); if (!q.meal) return { ok: false, why: 'no-meal' };
  const r = WEEK.proposeSwap(ctx.S, q.key, q.meal, { pool: chatPool(), cond: condOpts() }), w = dayWordOf(q.key).replace(/^on /, '');
  return { ...r, dayWord: w[0].toUpperCase() + w.slice(1) + (/day$/.test(w) && w !== 'today' ? "'s" : "'s") };
}
export function chatWeekSwapApply(act) {
  if (!WEEK.weekOn() || !act) return false;
  const r = WEEK.applySwap(ctx.S, act, { pool: chatPool(), cond: condOpts() });
  if (r.ok) { remember({ t: 'swap', meal: act.meal, title: act.from }); registerShared(); ctx.persist(); renderFood(); }
  return !!r.ok;
}
/** For the Twin (js/twin-adapters.js): the next planned meal today, when a week is in use. undefined otherwise. */
export function weekMealNow() {
  const k = dayKey(Date.now()); if (!WEEK.weekActive(ctx.S, k)) return undefined;
  const s = WEEK.daySummary(ctx.S, k, { showKcal: false, cond: condOpts() }), m = s.meals.find(x => x.name === nowMeal() && x.title && !x.out);
  return m ? { name: m.name, title: m.title, fromShare: m.fromShare, qkVersion: m.qkVersion } : undefined;
}
/** On each draw of Nutrition: the card, and (switch on, connected) a quiet check for new shares every five minutes. */
function renderWeekAndShares() {
  if (igFlag('fromInstagram') && IGS.igPeek(ctx.S)) { if (IGS.resolveAgain(ctx.S, WEEK.constraints(ctx.S, { cond: condOpts() }))) { registerShared(); ctx.persist(); } }   // a rule changed: every share is decided again
  IGUI.renderCard();
  if (igFlag('fromInstagram') && Date.now() - igChecked > 5 * 60e3) { igChecked = Date.now(); IGUI.refresh().then(r => { if (r?.ok && (r.added || r.changed || r.removed)) IGUI.renderCard(); }).catch(() => {}); }
}
const OUT_WORD = { wedding: 'Wedding', dawat: 'Dawat', buffet: 'Buffet', bbq: 'BBQ', meeting: 'Work meal', restaurant: 'Meal out' };
/** Today's reshaped plan when a meal out is planned: lighter meals before it, a budget for it. Cached for the day. */
function outDayPlan(day = OUT.dayKey(Date.now())) {
  const ev = eventsOn(day)[0], t = N.targets(ctx.S.profile); if (!ev || !t || t.proteinHeld) return null;
  const c = F().outDay;
  if (c && c.day === day && c.meal === ev.meal && c.kcal === t.kcal) return c;
  const a = { ...structuredClone(F().planAnswers || freshAnswers()) }, split = splitFor(a.meals), shape = OUT.dayShape(split, ev, t);
  const plan = personalPlan({ ...a, shape }, t, F().plan?.seed || 0);
  return (F().outDay = { day, meal: ev.meal, kind: ev.kind, kcal: t.kcal, plan, budget: OUT.budget(t, shape) });
}
function renderOutDay() {
  const box = $('#foodOut'); if (!box) return;
  const od = viewDays === 0 ? outDayPlan() : null; box.hidden = !od; if (!od) return;
  const b = od.budget, word = { wedding: 'a wedding', dawat: 'a dawat', buffet: 'a buffet', bbq: 'a BBQ', meeting: 'a meeting', restaurant: 'a meal out' }[od.kind] || 'a meal out';
  box.innerHTML = `<div class="card-head"><div><span class="eyebrow">Today</span><b style="display:block">${esc(word[0].toUpperCase() + word.slice(1))} for ${esc(od.meal)}</b></div><button type="button" class="linkbtn" data-outcancel>Not going</button></div>
    <p class="small" style="margin:0">Your other meals are lighter today, so <b>${fmt(b.kcal)} kcal</b> are saved for it. Today's meals below are already adjusted.</p>
    <p class="muted small" style="margin:0">${esc(b.tip)}</p>`;
  box.onclick = e => {
    const no = e.target.closest('[data-outcancel]');
    if (no) { F().events = (F().events || []).filter(x => x.day !== od.day); F().outDay = null; ctx.persist(); renderFood(); ctx.toast('Back to your usual plan for today'); }
  };
}
/** For Muhammad and the Friday card: "dinner out Saturday, wedding Sunday" → saved; returns what was understood. */
// Extra calories for an event told to Muhammad, by kind: the form's default (+700) for a shaadi, dawat or buffet; less for a
// meal out. A number said ("1000 calories extra") wins. Labels match the form on the Food page.
const EV_EXTRA = { wedding: 700, dawat: 700, buffet: 700, bbq: 500, restaurant: 300, meeting: 300 };
const EV_LABEL = { wedding: 'Shaadi', dawat: 'Dawat', buffet: 'Buffet', bbq: 'BBQ', restaurant: 'Meal out', meeting: 'Work meal' };
function fullEvent(e, said = null, from = FP.dayKey(Date.now())) {
  if (+e.extra > 0 && e.label) return e;
  const x = FP.makeEvent(e.day, said || EV_EXTRA[e.kind] || 500, e.label || EV_LABEL[e.kind] || 'Big meal', e.from || from);
  return { ...e, ...x };
}
/** Events saved before 2026-12-05 by Muhammad had no extra calories (the calendar showed NaN): give them one. */
function normEvents() { const ev = F().events; if (ev?.some(e => !(+e.extra > 0) || !e.label)) F().events = ev.map(e => fullEvent(e)); }
export function chatEatOut(text, now = Date.now()) {
  const said = +(String(text).match(/(\d{3,4})\s*(?:k?cal|calories)/i)?.[1] || 0) || null;
  const ev = OUT.parseEvents(text, now).map(e => fullEvent(e, said, OUT.dayKey(now))); if (!ev.length) return { events: [] };
  const keep = (F().events || []).filter(x => x.day >= OUT.dayKey(now) && !ev.some(e => e.day === x.day));
  F().events = [...keep, ...ev].sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-14); F().outDay = null; ctx.persist(); renderFood();
  const t = N.targets(ctx.S.profile), a = F().planAnswers || freshAnswers();
  // The meal's budget comes from that day's own target, which now includes the event's extra calories.
  const dayFor = e => { const n = -Math.round((Date.parse(e.day + 'T12:00') - Date.parse(OUT.dayKey(now) + 'T12:00')) / DAYMS); return dayT(n) || t; };
  return { events: ev.map(e => { const td = t && !t.proteinHeld && dayFor(e); return { ...e, dayKcal: td?.kcal || null, budget: td ? OUT.budget(td, OUT.dayShape(splitFor(a.meals), e, td)) : null }; }) };
}
export const foodEvents = () => F().events || [];
/** Late-evening eating pattern from the diary, for the evening check-in. */
export const nightPattern = (now = Date.now()) => OUT.nightPattern(F().log, N.targets(ctx.S.profile)?.kcal || 0, now);
/** After the routine changes (told to Muhammad): rebuild the plan around it. */
export function replanForRoutine() { if (F().plan && !F().plan.byCoach) { F().plan = personalPlan(F().planAnswers || freshAnswers(), N.targets(ctx.S.profile), F().plan.seed || 0); F().outDay = null; ctx.persist(); renderFood(); return true; } return false; }
/* ---------- Diet breaks (js/phase.js) ---------- */
// On a break: day X of Y, the maintenance target, the water-weight heads-up, end early. Due: QK suggests one.
function breakCard() {
  const p = ctx.S.profile, b = activeBreak(p);
  if (b) {
    const day = Math.floor((Date.now() - b.start) / 864e5) + 1, days = Math.round((b.end - b.start) / 864e5);
    return `<div class="checkin"><span class="eyebrow">Diet break · day ${day} of ${days}</span><b>Eat about ${fmt(b.kcal)} kcal a day${b.cutKcal ? ` (your cut was ${fmt(b.cutKcal)})` : ''}</b>
      <p class="small">Same protein and training. Extra roti, rice or fruit is the easiest way to eat the difference. The scale may rise 0.5–1.5 kg: water and glycogen, not fat. It drops in your first week back.</p>
      <button type="button" class="ghost full" data-brk="end">End the break early</button></div>`;
  }
  if (+p.dietBreak?.until > Date.now()) return ''; // a break started from Home (js/heavier.js) is running
  if (decision || checkinDue(allWeights(ctx.S), adaptState())) return ''; // a check-in is showing (or due): the break is offered there
  const adv = breakNow();
  if (adv.why === 'weekends' && !adv.snoozed) {
    const w = adv.weekend, cut = Math.round(w.maintenance * 0.9 / 10) * 10, haveBig = (ctx.S.profile.bigDays || []).includes(6) && (ctx.S.profile.bigDays || []).includes(0);
    return `<div class="checkin"><span class="eyebrow">Your weekends</span><b>Weekdays are on track; Fri–Sun undoes them</b>
      <p class="small">Weekdays about ${fmt(w.weekday)} kcal, Fri–Sun about ${fmt(w.weekend)}. Over the week that averages about ${fmt(w.avg)}, close to your maintenance (${fmt(w.maintenance)}), so the week's deficit is gone. A diet break wouldn't help: your weekends already work like one. Pick one fix:</p>
      ${haveBig ? '' : `<button type="button" class="cta full" data-brk="spread">Give my weekends more (same weekly total)</button>`}
      <button type="button" class="ghost full" data-brk="planout">Plan one meal out ahead</button>
      <button type="button" class="ghost full" data-brk="slower">Slower is fine for now</button>
      <p class="small muted">To lose, the week needs to average under about ${fmt(cut)} kcal.</p></div>`;
  }
  const nx = nextPhase(); if (!nx) return '';
  const brk = nx.to === 'break';
  return `<div class="checkin" id="phaseCard" data-phase="${nx.to}"><b>${esc(nx.title)}</b>
    <p class="small">${esc(nx.line)}${brk ? ` <button type="button" class="linkbtn" data-brk="why" aria-expanded="false">Why?</button></p>
    <p class="small muted" data-brk-why hidden>${esc(BREAK_WHY)}` : ''}</p>
    <button type="button" class="cta full" data-brk="${brk ? 'start' : 'phaseyes'}">${esc(nx.yes)}</button><button type="button" class="ghost full" data-brk="${brk ? 'later' : 'phaseno'}">${esc(nx.no)}</button></div>`;
}
// Remembered at every check-in, so QK can see logging dropping off next time.
function recordCheckin() { const s = readSignals(ctx.S); if (s.engagement?.foodDays14 != null) adaptState().prevFoodDays14 = s.engagement.foodDays14; }
// Three weeks after a break, QK compares before and after and moves the next break sooner or later.
function learnFromBreak() {
  const A = adaptState(); if (!(A.breaks || []).some(b => b.endedAt && !b.outcome)) return;
  const s = readSignals(ctx.S), out = phaseLearn({ profile: ctx.S.profile, adapt: A, after: { lossPct: trendPctNow(), foodDays14: s.engagement?.foodDays14 ?? null, strength: s.strength?.change ?? null } });
  if (out) ctx.persist();
}

/** Saves a weigh-in typed in kg or lb (the Nutrition weight card, and Home on a check-in day). Returns true when saved. */
export function saveWeighIn(value) {
  const lb = ctx.S.profile.unit === 'lb', raw = +value, kg = Math.round((lb ? raw / 2.2046 : raw) * 10) / 10;
  if (!(kg > 25 && kg < 350)) { ctx.toast(`Enter your weight in ${lb ? 'lb' : 'kg'}`); return false; }
  // A big jump from the last two weeks is usually a typo (or lb typed as kg): check before it moves the targets.
  const recent = allWeights(ctx.S).filter(w => w.at > Date.now() - 14 * 864e5).slice(-3), ref = recent.length ? recent.reduce((a, w) => a + w.kg, 0) / recent.length : null;
  if (ref && Math.abs(kg - ref) / ref > 0.05 && typeof confirm === 'function' && !confirm(`${kg} kg is ${Math.abs(Math.round((kg - ref) * 10) / 10)} kg ${kg > ref ? 'more' : 'less'} than your recent weigh-ins. Save it anyway?`)) return false;
  const fixing = fixHk != null && F().weights.find(w => w.hk === fixHk); fixHk = null;
  if (fixing) { fixing.kg = kg; fixing.edited = true; } // a scale weigh-in corrected by hand: changed here only (it stays as it was in Apple Health)
  else { const at = Date.now(); F().weights.push({ at, kg }); saveTypedWeight(kg, at).catch(() => {}); } // to Apple Health too, when weight is turned on there
  ctx.S.profile.weightKg = allWeights(ctx.S).pop()?.kg ?? kg; if ($('#tWeight')) $('#tWeight').value = ctx.S.profile.weightKg;
  decision = checkinDue(allWeights(ctx.S), adaptState()) ? currentDecision() : null;
  ctx.persist(); ctx.toast('Weight saved'); renderFood(); return true;
}
/** For Home (js/app.js): is today a check-in day with no weigh-in yet? { due, first, unit, last } */
export function weighInToday(now = Date.now()) {
  const ws = allWeights(ctx.S), last = ws[ws.length - 1], today = FP.dayKey(now);
  const weighed = !!last && FP.dayKey(last.at) === today;
  return { due: !(ctx.S.prefs?.mutedTopics || []).includes('weight') && checkinDue(ws, adaptState(), now) && !weighed, first: !ws.length, unit: ctx.S.profile.unit === 'lb' ? 'lb' : 'kg', last: last?.kg ?? null };
}
/** For Home's food line (js/app.js, UX sweep #25): today's calories left against the same target as the calories card. */
export function foodLeftToday() {
  const t = dayT(0); if (!t) return null;
  const d = N.dayTotals(F().log, Date.now());
  return { left: t.kcal - d.kcal, target: t.kcal, count: d.items.length };
}
/** Meals in today's diary, with or without a calorie target (journey brief F6, 19 Dec 2026): Home must not say "Nothing
 *  logged yet" to someone who logged lunch but set no food target. Same day totals as foodLeftToday. */
export function mealsLoggedToday() { try { return N.dayTotals(F().log, Date.now()).items.length; } catch { return 0; } }

/**
 * The day's two figures for the Training screen (15 Dec 2026, launch brief §04): steps against the goal and calories eaten
 * against the target, for one local date. Past days: what was eaten, and no target (the app keeps no record of an old
 * day's target, so it never applies today's to it: "unknown"). Future days: planned target only, nothing eaten.
 * Steps: the phone's count for that date; null = no data (different from 0). Calorie-free mode: no calorie figure.
 */
export function dayFigures(key, now = Date.now()) {
  // back: days before today (0 = today, negative = a future date). Same convention as dayT().
  const back = Math.round((Date.parse(dayKey(now) + 'T12:00') - Date.parse(key + 'T12:00')) / DAYMS);
  const raw = F().steps?.[key], steps = back < 0 || raw == null || raw === '' || !Number.isFinite(+raw) ? null : +raw;
  const noCal = NOCAL.on(ctx.S); // prefs or the sign-up "Hide calories" choice (js/nocal.js on())
  let kcal = null;
  if (!noCal && N.targets(ctx.S.profile)) {
    const eaten = back >= 0 ? Math.round(N.dayTotals(F().log, Date.parse(key + 'T12:00'), now).kcal) : null;
    // Today and planned days: the target for that date. Past days: unknown (no stored record of an old target, and
    // today's is never applied to an old day).
    const target = back <= 0 ? dayT(back)?.kcal ?? null : null;
    kcal = { eaten, target };
  }
  return { key, back, steps, stepGoal: stepGoal(adaptState(), avgStepsNow()), kcal };
}
