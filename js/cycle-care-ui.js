// Cycle care on screen (23 Dec 2026, fixes-mind-cycle.md §3, §11): Training's one card for a hard cycle day, and the glue
// that reads today's entry from the encrypted Cycle store. Rules: js/cycle-care.js. Nothing read here is written to S.
import * as CC from './cycle-care.js';
import * as CS from './cycle/status.js';
import { healthFlagsOf, setCycleConditions, cycleConditions } from './health-profile.js';
import { fuelHeld, setFuelHold, fuelPaused, recordFuelPause, restoreFuelHold, setHungerHold, hungerUntilNow, hungerHeld } from './nutrition-targets.js';
import { targets } from './nutrition.js';
import { trainingTimes } from './workouts.js';
import { decideToday } from './brain-today.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X = null, answered = { day: null, skip: [] };
/** Scales the mood check-in need not ask again today, because she answered them in the Cycle log (memory only). */
export const answeredToday = (now = Date.now()) => (answered.day === localDay(now) ? answered.skip : []);
/** x: { S(): state, cycle(): Promise<js/cycle/ui.js>, flags(): cycle flags, deficit(): boolean, dayKey(t): 'YYYY-MM-DD',
 *       changed?(): save and redraw after the calorie pause was recorded or removed }
 *  25 Dec 2026 (Twin brief 08): the pause she authorised is restored here, synchronously, before the first draw. */
export function initCycleCare(x) { X = x; try { restoreFuelHold(X.S()); } catch { /* no state yet */ } restoreHunger(); watchDay(); }
/* Hungry days (29 Dec 2026, js/cycle/foodhold.js): the hold's last day, on this phone only, so the first number shown
   after a start is already the settled one. For the same person only: another account on this phone never gets it. */
export const HOLD_KEY = 'shred_cycle_food_hold';
let link = null, gen = 0; // today's plain facts for the Twin, in memory only: { day, who, hard }. gen: moves on when she withdraws
const whoseHold = () => { try { return String(X?.S?.()?.ownerUid || 'local'); } catch { return 'local'; } };
const readHold = () => { try { const h = JSON.parse(localStorage.getItem(HOLD_KEY) || 'null'); return h?.who === whoseHold() ? h : null; } catch { return null; } };
const holdFor = (until, who) => setHungerHold(until, () => whoseHold() === who);
function restoreHunger() { const h = readHold(); holdFor(h?.until || null, whoseHold()); }
/** until: the hold's last day, or null. keep: "Keep my usual target" was tapped; no hold up to and including that day. */
function applyHunger(until, { keep = readHold()?.keep || null } = {}) {
  const who = whoseHold(), day = localDay(Date.now()); if (keep && keep < day) keep = null;
  const was = hungerUntilNow(), next = keep ? null : until || null; holdFor(next, who);
  try { if (next || keep) localStorage.setItem(HOLD_KEY, JSON.stringify({ who, ...(next ? { until: next } : {}), ...(keep ? { keep } : {}) })); else localStorage.removeItem(HOLD_KEY); } catch { /* memory holds it until the app closes */ }
  if (was !== next) { try { X.changed?.(); } catch { /* the screens redraw on their next visit */ } }
}
/** "Keep my usual target" (js/food.js, beside the reason): her own numbers for the rest of this period, two weeks at most. */
export function keepUsual(now = Date.now()) { applyHunger(null, { keep: localDay(now + 13 * 864e5) }); }
/** The app left open past midnight: the hold is read by date, so the numbers on screen are drawn again on her return. */
let watching = false;
function watchDay() {
  if (watching || typeof document === 'undefined' || !document.addEventListener) return; watching = true;
  let seen = localDay(Date.now());
  document.addEventListener('visibilitychange', () => { const d = localDay(Date.now()); if (document.hidden || d === seen) return; seen = d; if (hungerUntilNow()) { try { X.changed?.(); } catch { /* next visit */ } } Promise.resolve(today()).catch(() => {}); });
  document.addEventListener('click', e => { if (e.target?.closest?.('[data-hungerkeep]')) keepUsual(); });
}
/** Cycle says on each draw whether her permission is on. Off: everything drawn from it goes at once. On: read today again. */
export function linkSaid(on, now = Date.now()) {
  if (!X) return;
  if (on !== true) { gen++; link = null; applyHunger(null, { keep: null }); return; }
  Promise.resolve(today(now)).catch(() => {});
}
/** For the Twin (js/twin-adapters.js): null without her permission. No date, no symptom, no log. */
export function twinSays(now = Date.now()) {
  if (link?.day !== localDay(now) || link.who !== whoseHold()) return null;
  let held = false; try { held = hungerHeld(now) && targets(X.S().profile)?.held === 'hunger'; } catch { /* no numbers yet */ } // only when her target really is held
  return { held, hard: link.hard };
}
const hungryDays = (S, now) => (S.moodLog || []).filter(e => +e?.x?.cravings >= 2 && e.day > localDay(now - 14 * 864e5)).map(e => e.day);

/** The pause follows the decision: memory and the stored record together. Calls changed() only on a real change. */
function applyPause(S, on, now) {
  const was = fuelHeld(); setFuelHold(on);
  const stored = recordFuelPause(S, on, now);
  if (stored || was !== on) { try { X.changed?.(); } catch { /* the screens redraw on their next visit */ } }
  return stored || was !== on;
}
/**
 * The Cycle screen says, on each draw, whether a confirmed gap may be used for her calorie target (one boolean).
 * false: the pause is removed at once (permission withdrawn, answer changed, or a period logged).
 * true:  today's read decides (it also needs a calorie cut or a high training load), unless the pause is already on.
 */
export function gapSaid(on, now = Date.now()) {
  if (!X) return false;
  if (on !== true) { CC.clearFuel(); return applyPause(X.S(), false, now); }
  if (!fuelPaused(X.S())) Promise.resolve(today(now)).catch(() => {});
  return false;
}

const pad = n => String(n).padStart(2, '0');
function localDay(t) { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function loadAndEnergy(S, now) {
  const trainingDays = trainingTimes(S, now);
  return { load: CS.trainingLoad({ trainingDays, now }), energy: CS.energyAvailability({ food: S.food?.log || [], trainingDays, weightKg: +S.profile?.weightKg, bodyFat: +S.profile?.bodyFat || undefined, now }) };
}
/** Is she logging too little food for her training (the same reading as the card above)? For Cycle's training guide (1 Jan 2027). */
export const lowFuel = (S, now = Date.now()) => loadAndEnergy(S, now).energy?.low === true;
// One offer a day (23 Dec 2026, acceptance journey 04): any choice she already answered on Home today counts as asked,
// and so does a choice Home is showing now (the check-in offer). Training's card then does not offer a second one.
const brainAnswered = (S, day) => Object.keys(S?.dayBrain?.offers?.[day] || {}).length > 0;
const brainAsking = (S, now) => { try { return decideToday({ ...S, dayBrain: S.dayBrain ? structuredClone(S.dayBrain) : undefined } /* a read: the brain's bookkeeping lands on this copy, never on her state */, { now }).cards.some(c => c.offer && c.id !== CC.BRAIN_OFFER_ID); } catch { return false; } };

/** Everything today's card needs, or null. Also refreshes the in-memory hook the Food screens read. */
export async function today(now = Date.now()) {
  if (!X) return null;
  const S = X.S(), f = X.flags?.() || {}, day = localDay(now);
  if (!f.cycleTracking) { setCycleConditions([]); linkSaid(false); CC.clearSnapshot(); applyPause(S, false, now); return null; } // tracking off: nothing from Cycle steers food, and nothing is kept
  const mine = gen, who = whoseHold();
  let c = null; try { c = await (await X.cycle()).careToday({ hungry: hungryDays(S, now) }); } catch { c = null; }
  let said = null; try { said = await (await X.cycle()).conditionsSaid?.(); } catch { said = null; }
  if (who === whoseHold()) { const was = cycleConditions().join(); setCycleConditions(said || [], () => whoseHold() === who); if (was !== cycleConditions().join()) { try { X.changed?.(); } catch { /* the screens redraw on their next visit */ } } }
  if (who !== whoseHold()) return null; // another account came in while this was being read: nothing of it is used
  if (!c) {
    // Nothing came back. If that is because she has not agreed to Cycle (or withdrew), the pause goes with it. If the
    // store simply could not be read just now, that is not a withdrawal: a recorded pause stands.
    CC.clearSnapshot();
    let access = 'unknown'; try { access = (await (await X.cycle()).careAccess?.()) || 'unknown'; } catch { access = 'unknown'; }
    if (access === 'off') { linkSaid(false); applyPause(S, false, now); }
    return null;
  }
  answered = { day, skip: [c.day.pain ? 'cramps' : null, c.day.cravings ? 'cravings' : null, c.day.mood ? 'irritability' : null].filter(Boolean) };
  const m = (S.moodLog || []).find(e => e.day === day) || null;
  // One flow (§11): an answer she already gave this morning is not asked for again. Low energy on the mood check-in or
  // the morning check-in counts here, so the "How's your energy today?" question is skipped on those days.
  const morning = (S.readiness || []).find(r => localDay(r.at) === day) || null;
  const energySaid = m?.energy ?? (morning?.energy === 'low' ? 1 : morning?.energy ? 2 : null);
  if (c.energy?.kind === 'ask' && energySaid != null) c.energy = null;
  const hard = CC.hardDay({ day: c.day, extras: m?.x || {}, mood: m?.mood ?? null, energy: energySaid, flags: healthFlagsOf(S), situation: c.situation });
  const blood = CC.bloodTestPrompt(c.recent, c.today);
  // 23 Dec 2026 (master brief section 12 C): the hold must not switch itself off. Once Food has ended the cut because
  // of this signal, deficit() reads false (the target now sits at the everyday level), so the next read here dropped the
  // signal and Food put the cut back: the day's calories swapped between the two numbers on every tab visit. A cut that
  // is only absent because of this hold still counts as a cut. It ends when a period is logged or tracking stops.
  let fuel = null; try { const le = loadAndEnergy(S, now); fuel = CC.fuelCheck({ noPeriodDays: c.noPeriodDays, deficit: !!X.deficit?.() || fuelHeld(), loadHigh: !!le.load?.high, energyLow: !!le.energy?.low }); } catch { fuel = null; }
  CC.setSnapshot({ day, kinds: hard?.kinds || [], fuel, blood: !!blood });
  if (mine === gen) { link = c.link ? { day, who, hard: !!hard } : null; applyHunger(c.link ? c.hold?.until || null : null); } // withdrawn while this was being read: it stays off
  // The calorie hold follows the snapshot at once, so Home shows the held number after the quiet boot read without
  // Food or Training being opened (master brief 12 C, C08). Memory only: no cycle hold is written to app state.
  // 25 Dec 2026 (Twin brief 08): c.gapUse is true only with her answer and her named permission; without both
  // careToday sends no gap, fuel is null and any earlier pause is removed here.
  try { applyPause(S, CC.foodHook(S, now)?.holdDeficit === true && c.gapUse === true, now); } catch { /* targets not ready */ }
  const offerAnswered = brainAnswered(S, day) || brainAsking(S, now) || c.done || CC.offerDoneToday(day);
  const card = CC.careCard({ energy: c.done ? null : c.energy, hard: c.done && !hard?.doctorNow ? null : hard, blood, fuel, doctorChecks: c.doctorChecks, brainAnswered: offerAnswered });
  // What helped (js/cycle/insight.js, 23 Dec 2026): she can mark an idea as tried and say later whether it helped. Ids
  // and labels only reach this card; the record stays in the encrypted Cycle store and changes nothing in training or food.
  const help = { tryable: c.tryable || [], tried: c.tried || [], pending: (c.pending || []).filter(q => !q.today) };
  // The question shows only inside a card that is already there, so Training never grows a card for it. The Cycle
  // screen's comfort card asks it on the other days.
  return card ? { ...card, offer: card.offer && !!f.energyTraining, help } : null;
}

/** For the daily brain (js/app.js setBrainProviders): its cramps offer stands down when Training's card owns today's
 *  offer or she has already answered one. Adds one boolean to the brain's cycle signal; no cycle data. */
export async function withOffer(sig, now = Date.now()) {
  if (!sig || !X) return sig;
  const day = localDay(now), f = X.flags?.() || {};
  let c = null; try { c = f.cycleTracking && f.energyTraining ? await (await X.cycle()).careToday() : null; } catch { c = null; }
  // Training's card offers a lighter session for a logged energy or pattern reason, and for pain or heavy flow logged today.
  const hardOffer = c ? !!CC.hardDay({ day: c.day, situation: c.situation })?.ease.offer : false;
  const o = CC.oneOffer({ energyOffer: !!c?.energy?.offer || hardOffer, energyDone: !!c?.done || CC.offerDoneToday(day), brainAnswered: false });
  return { ...sig, offerElsewhere: !o.brain };
}

/** Care-card help ids → the option ids the private record uses (js/cycle/comfort.js). Medicines are never recorded. */
export const HELP_OPTION = Object.freeze({ heat: 'heat', movement: 'movement', heavyRest: 'rest', sleep: 'sleep', meal: 'meal', breathing: 'breathing' });
const ANS = [['yes', 'Yes'], ['a_little', 'A little'], ['no', 'No']];
function askHTML(help) {
  return (help?.pending || []).slice(0, 2).map(q => `<div class="stack" data-care="helped" style="gap:6px"><b class="small">Did ${esc(String(q.label).toLowerCase())} help?</b>
    <div class="row" style="gap:8px;flex-wrap:wrap">${ANS.map(([k, l]) => `<button type="button" class="ghost small" style="min-height:44px" data-carehelp="answer" data-id="${esc(q.id)}" data-ans="${k}">${l}</button>`).join('')}</div></div>`).join('');
}
function helpLi(h, help) {
  const opt = HELP_OPTION[h.id], can = opt && help?.tryable?.includes(opt), tried = can && help.tried.includes(opt);
  return `<li>${esc(h.text)}${tried ? ' <span class="muted" data-care="tried">Noted. We will ask if it helped.</span>' : can ? ` <button type="button" class="linkbtn" style="min-height:44px" data-carehelp="try" data-opt="${esc(opt)}">I tried this</button>` : ''}</li>`;
}
/** One listener for the whole page: "I tried this" and "Did it help?" on the card. The card is updated in place. */
let wired = false;
function wire() {
  if (wired || typeof document === 'undefined') return; wired = true;
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('[data-carehelp]'); if (!b || !X) return;
    const kind = b.dataset.carehelp; b.disabled = true;
    let ok = false;
    try { const m = await X.cycle(); ok = kind === 'try' ? await m.helpTry(b.dataset.opt) : await m.helpAnswer(b.dataset.id, b.dataset.ans); } catch { ok = false; }
    if (!ok) { b.disabled = false; return; } // nothing was saved, so nothing on screen claims it was
    const note = document.createElement('span'); note.className = 'muted small';
    if (kind === 'try') { note.dataset.care = 'tried'; note.textContent = 'Noted. We will ask if it helped.'; b.replaceWith(note); }
    else { note.dataset.care = 'thanks'; note.textContent = 'Thanks, noted. Your list is in Cycle.'; b.closest('[data-care="helped"]')?.replaceWith(note); }
  });
}

/** The card. One filled button; rest and keep have the same weight as each other. Detail sits behind a fold. */
export function cardHTML(c) {
  wire();
  const btns = c.offer
    ? `<button type="button" class="cta small" data-energy="lighter">Lighter session</button>${c.rest ? '<button type="button" class="ghost small" data-energy="rest">Rest today</button>' : ''}<button type="button" class="ghost small" data-energy="keep">Keep the plan</button>`
    : c.ask ? [['low', 'Lower than usual'], ['usual', 'Usual'], ['high', 'Higher than usual']].map(([v, l]) => `<button type="button" class="ghost small" data-energy="energy" data-v="${v}">${l}</button>`).join('') : '';
  return `<span class="eyebrow">Today</span><b>${esc(c.title)}</b><p class="small" style="margin:0">${esc(c.text)}</p>
    ${c.doctor.map(d => `<p class="small" style="margin:0" data-care="doctor"><b>${esc(d)}</b></p>`).join('')}
    ${btns ? `<div class="row" style="gap:8px;flex-wrap:wrap">${btns}</div>` : ''}
    ${askHTML(c.help)}
    ${c.helps.length ? `<details class="small" id="careHelps"><summary>What can help</summary><ul style="margin:6px 0 0;padding-left:18px">${c.helps.map(h => helpLi(h, c.help)).join('')}</ul>${c.why ? `<p class="muted" style="margin:6px 0 0">${esc(c.why)} Comfort ideas, not medical advice.</p>` : ''}</details>` : ''}`;
}
